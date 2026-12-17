// SoftBit Optimizer — Electron main process
// Serves the web UI and exposes real OS-level capabilities via IPC.
const { app, BrowserWindow, ipcMain, shell, dialog, safeStorage } = require("electron");
const { spawn, execFile } = require("child_process");
const path = require("path");
const fs = require("fs");
const http = require("http");
const os = require("os");

const { startLocalServer } = require('./local-server.cjs');
const { scanScript, runWindowsScript, parsePresentMonCsv, quote } = require('./windows-tools.cjs');
const { createProfileManager } = require('./profiles.cjs');
const { setupUpdates } = require('./updates.cjs');
const { createLicense } = require('./license.cjs');
const isDev = process.argv.includes('--dev');
const PORT = 8080;
let mainWindow = null, localServer = null, profileManager = null, updates = null;
let trustedOrigin = isDev ? 'http://localhost:8080' : 'http://127.0.0.1:47631';
const logFile = () => path.join(app.getPath('userData'), 'logs', 'softbit.log');
function log(message) {
 try { const file=logFile(); fs.mkdirSync(path.dirname(file),{recursive:true}); if(fs.existsSync(file) && fs.statSync(file).size>2000000) fs.renameSync(file,file+'.previous'); fs.appendFileSync(file,`${new Date().toISOString()} ${String(message?.stack || message)}\n`); } catch {}
}
process.on('uncaughtException', error => { log(error); dialog.showErrorBox('SoftBit Optimizer', 'Wystąpił błąd programu. Szczegóły: ' + logFile()); });
process.on('unhandledRejection', log);
app.setAppUserModelId('com.softbit.optimizer');
app.setName('SoftBit Optimizer');
if (!app.requestSingleInstanceLock()) app.exit(0);
app.on('second-instance',()=>{if(mainWindow){if(mainWindow.isMinimized())mainWindow.restore();mainWindow.show();mainWindow.focus();}});

// Every privileged bridge request must originate in this app's own window.
const registerHandle = ipcMain.handle.bind(ipcMain);
ipcMain.handle = (channel, callback) => registerHandle(channel, (event, ...args) => {
 const frame=event.senderFrame;
 let origin=''; try{origin=new globalThis.URL(frame?.url || '').origin;}catch{}
 if(!mainWindow || event.sender!==mainWindow.webContents || frame!==event.sender.mainFrame || origin!==trustedOrigin) throw new Error('Untrusted IPC caller');
 return callback(event,...args);
});

// ------------------------------------------------------------------
// PowerShell helper — returns parsed JSON or raw text
// ------------------------------------------------------------------
function psJson(script, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const tmp = path.join(
      app.getPath("temp"),
      `pco-${Date.now()}-${Math.random().toString(36).slice(2)}.ps1`,
    );
    fs.writeFileSync(tmp, "\uFEFF" + script, "utf8");
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", tmp],
      { windowsHide: true },
    );
    let out = "";
    let err = "";
    const killer = setTimeout(() => {
      try {
        child.kill();
      } catch {}
      reject(new Error("timeout"));
    }, timeoutMs);
    child.stdout.on("data", (d) => (out += d.toString()));
    child.stderr.on("data", (d) => (err += d.toString()));
    child.on("close", (code) => {
      clearTimeout(killer);
      try {
        fs.unlinkSync(tmp);
      } catch {}
      if (code !== 0) return reject(new Error(err.trim() || `exit ${code}`));
      resolve(out);
    });
    child.on("error", (e) => {
      clearTimeout(killer);
      reject(e);
    });
  });
}

async function psJsonParsed(script, timeoutMs) {
  const raw = await psJson(script, timeoutMs);
  const clean = raw.replace(/^\uFEFF/, '').trim();
  try { return JSON.parse(clean); } catch { return { raw: clean }; }
}

function psArray(script, timeoutMs) {
  return psJsonParsed(`& { ${script} } | ConvertTo-Json -Depth 4 -Compress`, timeoutMs);
}

// License lease: account sign-in happens against the license API, this process
// only owns the encrypted on-disk copy and the machine fingerprint.
const licenseStore = createLicense({ app, safeStorage, psJson, log });

// ------------------------------------------------------------------
// IPC: system stats
// ------------------------------------------------------------------
const STATS_SCRIPT = `
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$os = Get-CimInstance Win32_OperatingSystem
$gpu = Get-CimInstance Win32_VideoController | Where-Object { $_.Name -notmatch 'Remote|Basic' } | Select-Object -First 1
$disks = Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | Select-Object DeviceID, @{n='Size';e={[math]::Round($_.Size/1GB,1)}}, @{n='Free';e={[math]::Round($_.FreeSpace/1GB,1)}}
$batt = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1
$net = Get-NetAdapter -Physical -ErrorAction SilentlyContinue | Where-Object Status -eq 'Up' | Select-Object -First 1 Name, InterfaceDescription, LinkSpeed
$diskPerf = Get-CimInstance Win32_PerfFormattedData_PerfDisk_PhysicalDisk -Filter "Name='_Total'" -ErrorAction SilentlyContinue | Select-Object -First 1
$up = (Get-Date) - $os.LastBootUpTime
[pscustomobject]@{
  cpuName = $cpu.Name.Trim()
  cpuCores = $cpu.NumberOfCores
  cpuThreads = $cpu.NumberOfLogicalProcessors
  cpuLoad = $cpu.LoadPercentage
  ramTotalGB = [math]::Round($os.TotalVisibleMemorySize/1MB,1)
  ramFreeGB = [math]::Round($os.FreePhysicalMemory/1MB,1)
  osCaption = $os.Caption.Trim()
  osVersion = $os.Version
  osBuild = $os.BuildNumber
  gpuName = if ($gpu) { $gpu.Name.Trim() } else { $null }
  gpuDriver = if ($gpu) { $gpu.DriverVersion } else { $null }
  gpuVramGB = if ($gpu) { [math]::Round($gpu.AdapterRAM/1GB,1) } else { $null }
  disks = $disks
  battery = if ($batt) { @{ charging = ($batt.BatteryStatus -eq 2); level = [math]::Round($batt.EstimatedChargeRemaining/100,2) } } else { $null }
  network = if ($net) { @{ name = $net.Name; desc = $net.InterfaceDescription; speed = "$($net.LinkSpeed)" } } else { $null }
  diskBusy = if ($diskPerf) { [math]::Round($diskPerf.PercentDiskTime,1) } else { $null }
  uptimeSec = [math]::Floor($up.TotalSeconds)
  hostname = $os.CSName
  user = $os.CSName
} | ConvertTo-Json -Depth 4 -Compress
`;

// Live CPU/RAM come from Node (zero cost). The heavy CIM query (GPU, disks,
// battery, network, disk busy) is cached and refreshed in the background so the
// optimizer itself never eats CPU while you game.
let cpuPrev = os.cpus();
function liveCpuLoad() {
  const cur = os.cpus();
  let idle = 0;
  let total = 0;
  for (let i = 0; i < cur.length; i++) {
    const a = cpuPrev[i] ? cpuPrev[i].times : cur[i].times;
    const b = cur[i].times;
    idle += b.idle - a.idle;
    total += b.user + b.nice + b.sys + b.idle + b.irq - (a.user + a.nice + a.sys + a.idle + a.irq);
  }
  cpuPrev = cur;
  return total > 0 ? Math.round(((total - idle) / total) * 100) : 0;
}

let statsCache = null;
let statsCacheAt = 0;
let statsInflight = null;
const STATS_TTL = 20000;

async function refreshHeavyStats() {
  if (statsInflight) return statsInflight;
  statsInflight = psJsonParsed(STATS_SCRIPT, 25000)
    .then((r) => {
      if (r && !r.error) {
        statsCache = r;
        statsCacheAt = Date.now();
      }
      return r;
    })
    .finally(() => {
      statsInflight = null;
    });
  return statsInflight;
}

ipcMain.handle("sys:stats", async () => {
  try {
    if (!statsCache) await refreshHeavyStats();
    else if (Date.now() - statsCacheAt > STATS_TTL) refreshHeavyStats().catch(() => {});
    const base = statsCache || {};
    const total = os.totalmem() / 1024 ** 3;
    const free = os.freemem() / 1024 ** 3;
    return {
      ...base,
      cpuLoad: liveCpuLoad(),
      ramTotalGB: Math.round(total * 10) / 10,
      ramFreeGB: Math.round(free * 10) / 10,
      uptimeSec: Math.floor(os.uptime()),
    };
  } catch (e) {
    return { error: String(e.message || e) };
  }
});

// ------------------------------------------------------------------
// IPC: processes
// ------------------------------------------------------------------
const PROC_SCRIPT = `
Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 250 |
  Select-Object Id, ProcessName, @{n='MemMB';e={[math]::Round($_.WorkingSet64/1MB,1)}},
    @{n='CpuS';e={[math]::Round($_.CPU,1)}}, Path, Company |
  ConvertTo-Json -Depth 3 -Compress
`;

ipcMain.handle("proc:list", async () => {
  try {
    const r = await psJsonParsed(PROC_SCRIPT, 20000);
    if (Array.isArray(r)) return r;
    if (r && typeof r === "object" && !r.raw) return [r];
    return [];
  } catch (e) {
    return { error: String(e.message || e) };
  }
});

ipcMain.handle("proc:kill", async (_e, pid) => {
  try {
    await psJson(`Stop-Process -Id ${Number(pid)} -Force -ErrorAction Stop; 'killed'`, 10000);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
});

// ------------------------------------------------------------------
// IPC: startup apps (registry Run keys + startup folders + WMI)
// ------------------------------------------------------------------
const STARTUP_LIST_SCRIPT = `
$items = @()
$runKeys = @(
  @{ Path = 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run'; Hive='HKCU'; Loc='Registry (user)' },
  @{ Path = 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run'; Hive='HKLM'; Loc='Registry (machine)' },
  @{ Path = 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\RunOnce'; Hive='HKCU'; Loc='RunOnce (user)' },
  @{ Path = 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\RunOnce'; Hive='HKLM'; Loc='RunOnce (machine)' }
)
foreach ($k in $runKeys) {
  if (Test-Path $k.Path) {
    $p = Get-ItemProperty -Path $k.Path
    $p.PSObject.Properties | Where-Object { $_.Name -notmatch '^PS' } | ForEach-Object {
      $items += [pscustomobject]@{
        name = $_.Name; command = "$($_.Value)"; location = $k.Loc; kind = 'registry'
        regPath = $k.Path; regHive = $k.Hive
      }
    }
  }
}
$startupDirs = @(
  "$env:APPDATA\\Microsoft\\Windows\\Start Menu\\Programs\\Startup",
  "$env:ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Startup"
)
foreach ($d in $startupDirs) {
  if (Test-Path $d) {
    Get-ChildItem $d -File -ErrorAction SilentlyContinue | ForEach-Object {
      $items += [pscustomobject]@{
        name = $_.BaseName; command = $_.FullName; location = 'Startup folder'; kind = 'file'
        filePath = $_.FullName
      }
    }
  }
}
Get-CimInstance Win32_StartupCommand -ErrorAction SilentlyContinue | ForEach-Object {
  $items += [pscustomobject]@{
    name = $_.Name; command = $_.Command; location = $_.Location; kind = 'wmi'
    user = $_.User
  }
}
$items | ConvertTo-Json -Depth 3 -Compress
`;

ipcMain.handle("startup:list", async () => {
  try {
    const r = await psJsonParsed(STARTUP_LIST_SCRIPT, 30000);
    if (Array.isArray(r)) return r;
    if (r && typeof r === "object" && !r.raw) return [r];
    return [];
  } catch (e) {
    return { error: String(e.message || e) };
  }
});

const backupFile = () => path.join(app.getPath("userData"), "startup-backup.json");
function readBackup() {
  try {
    return JSON.parse(fs.readFileSync(backupFile(), "utf8"));
  } catch {
    return {};
  }
}
function writeBackup(b) {
  fs.writeFileSync(backupFile(), JSON.stringify(b, null, 2));
}

// Disable a registry Run value (backup first) or rename a startup-folder file.
ipcMain.handle("startup:disable", async (_e, item) => {
  try {
    if (item.kind === "registry") {
      const name = String(item.name).replace(/'/g, "''");
      const script = `
$p = Get-ItemProperty -Path '${item.regPath}' -Name '${name}' -ErrorAction Stop
$b = @{}
try { $b = Get-Content '${backupFile().replace(/\\/g, "\\\\")}' -Raw | ConvertFrom-Json } catch {}
$b | Add-Member -NotePropertyName '${Buffer.from(JSON.stringify(item)).toString("base64")}' -NotePropertyValue @{ path='${item.regPath}'; name='${name}'; value="$($p.$name)"; hive='${item.regHive}' } -Force
$b | ConvertTo-Json -Depth 5 | Set-Content '${backupFile().replace(/\\/g, "\\\\")}'
Remove-ItemProperty -Path '${item.regPath}' -Name '${name}'
'removed'`;
      // Write backup via node instead — simpler & safer
      const backup = readBackup();
      const cur = await psJson(
        `(Get-ItemProperty -Path '${item.regPath}' -Name '${name}' -ErrorAction Stop).${name}`,
        10000,
      );
      backup[`${item.regPath}::${item.name}`] = {
        path: item.regPath,
        name: item.name,
        value: String(cur).trim().replace(/^"|"$/g, ""),
      };
      writeBackup(backup);
      await psJson(
        `Remove-ItemProperty -Path '${item.regPath}' -Name '${name}' -ErrorAction Stop; 'ok'`,
        10000,
      );
      return { ok: true };
    }
    if (item.kind === "file" && item.filePath) {
      const target = item.filePath + ".disabled";
      fs.renameSync(item.filePath, target);
      return { ok: true };
    }
    return { ok: false, error: "Unsupported startup item kind" };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
});

ipcMain.handle("startup:enable", async (_e, item) => {
  try {
    if (item.kind === "registry") {
      const backup = readBackup();
      const key = `${item.regPath}::${item.name}`;
      const rec = backup[key];
      if (!rec) return { ok: false, error: "No backup found for this entry" };
      await psJson(
        `New-ItemProperty -Path '${rec.path}' -Name '${rec.name.replace(/'/g, "''")}' -Value '${String(rec.value).replace(/'/g, "''")}' -PropertyType String -Force | Out-Null; 'ok'`,
        10000,
      );
      delete backup[key];
      writeBackup(backup);
      return { ok: true };
    }
    if (item.kind === "file" && item.filePath) {
      const disabled = item.filePath + ".disabled";
      if (fs.existsSync(disabled)) fs.renameSync(disabled, item.filePath);
      return { ok: true };
    }
    return { ok: false, error: "Unsupported startup item kind" };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
});

// ------------------------------------------------------------------
// IPC: services (read-only list + control via elevated window)
// ------------------------------------------------------------------
const SERVICE_LIST_SCRIPT = `
Get-Service | Sort-Object Status, Name | Select-Object Name, DisplayName, Status, StartType,
  @{n='CanStop';e={$_.ServiceType -ne 'KernelDriver' -and $_.Name -notmatch 'WinDefend|WdNisSvc|Sense|WdBoot|WdFilter'}} |
  ConvertTo-Json -Depth 3 -Compress
`;

ipcMain.handle("service:list", async () => {
  try {
    const r = await psJsonParsed(SERVICE_LIST_SCRIPT, 30000);
    if (Array.isArray(r)) return r;
    if (r && typeof r === "object" && !r.raw) return [r];
    return [];
  } catch (e) {
    return { error: String(e.message || e) };
  }
});

// ------------------------------------------------------------------
// IPC: run PowerShell — non-admin streams output; admin opens UAC window
// ------------------------------------------------------------------
function sendLog(webContents, chunk) {
  try {
    webContents.send("run:output", chunk);
  } catch {}
}

ipcMain.handle('run:script', async (e, payload) => {
 const result = await runWindowsScript({ directory:app.getPath('userData'), script:payload?.script, admin:payload?.admin === true, send:chunk=>sendLog(e.sender,chunk), log });
 e.sender.send('tweaks:changed');
 return result;
});
ipcMain.handle('tweaks:scan', async (_e, specs) => {
 if(process.platform!=='win32') return {error:'Windows desktop app required'};
 try { const rows = await psJsonParsed(scanScript(specs),60000); return Array.isArray(rows) ? rows : {error:rows.raw || 'Invalid scan result'}; } catch(error){log(error);return {error:error.message};}
});
ipcMain.handle('profiles:status',()=>profileManager?.status() || {rows:[],active:null,error:'Windows required'});
ipcMain.handle('profiles:save',async(_e,rows)=>{try{return await profileManager.save(rows);}catch(e){return {ok:false,error:e.message};}});
ipcMain.handle('diagnostics:open',()=>shell.openPath(path.dirname(logFile())));
ipcMain.handle('updates:status',()=>updates?.status());
ipcMain.handle('updates:check',()=>updates?.check());
ipcMain.handle('updates:download',()=>updates?.download());
ipcMain.handle('updates:install',async()=>{await profileManager?.stop();return updates?.install();});
ipcMain.handle('presentmon:import',async()=>{
 const result=await dialog.showOpenDialog(mainWindow,{title:'Import PresentMon capture',properties:['openFile'],filters:[{name:'PresentMon CSV',extensions:['csv']}]});
 const file=result.filePaths[0];if(result.canceled || !file)return {cancelled:true};
 try { if(fs.statSync(file).size>50*1024*1024)throw new Error('Maximum capture size: 50 MB');return {ok:true,metrics:parsePresentMonCsv(fs.readFileSync(file,'utf8'))}; }catch(e){return {ok:false,error:e.message};}
});
ipcMain.handle('presentmon:capture',async(_e,{pid,seconds,exe})=>{
 if(!Number.isSafeInteger(pid)||pid<=0||!Number.isSafeInteger(seconds)||seconds<10||seconds>120)return {ok:false,error:'Choose a process and 10–120 seconds'};
 const selected=await dialog.showOpenDialog(mainWindow,{title:'Select official PresentMon.exe',properties:['openFile'],filters:[{name:'PresentMon',extensions:['exe']}]});
 const binary=selected.filePaths[0];if(selected.canceled || !binary)return {cancelled:true};
 if(!/^PresentMon(?:[-_.][\w.-]+)?\.exe$/i.test(path.basename(binary)))return {ok:false,error:'Select the official PresentMon executable'};
 const signature=await psJsonParsed(`$s=Get-AuthenticodeSignature -LiteralPath '${quote(binary)}';[pscustomobject]@{valid=($s.Status -eq 'Valid');subject=$s.SignerCertificate.Subject} | ConvertTo-Json -Compress`);
 if(!signature.valid || !/Intel/i.test(signature.subject||''))return {ok:false,error:'PresentMon must have a valid Intel code signature. Alternatively import its CSV.'};
 const folder=path.join(app.getPath('userData'),'captures');fs.mkdirSync(folder,{recursive:true});const file=path.join(folder,`capture-${Date.now()}.csv`);
 return await new Promise(resolve=>{
  let finished=false;const finish=r=>{if(finished)return;finished=true;clearTimeout(timer);resolve(r);};
  const child=spawn(binary,['--process_id',String(pid),'--timed',String(seconds),'--output_file',file,'--terminate_after_timed'],{windowsHide:true});
  const timer=setTimeout(()=>{child.kill();finish({ok:false,error:'PresentMon capture timed out. Import CSV if this version uses different options.'});},(seconds+30)*1000);
  child.on('error',e=>finish({ok:false,error:e.message}));child.on('close',code=>{try{if(code!==0)throw new Error(`PresentMon exit ${code}`);finish({ok:true,metrics:parsePresentMonCsv(fs.readFileSync(file,'utf8'))});}catch(e){finish({ok:false,error:e.message});}});
 });
});
ipcMain.handle('recovery:list',async()=>{
 const script=`$dir=Join-Path $env:ProgramData 'SoftBitOptimizer\\backup';$f=Join-Path $dir 'appx-packages.json';$packages=@();if(Test-Path -LiteralPath $f){$saved=Get-Content -LiteralPath $f -Raw | ConvertFrom-Json;$installed=@(Get-AppxPackage | Select-Object -ExpandProperty PackageFullName);$packages=@($saved | Where-Object {$installed -notcontains $_.PackageFullName})};$q=Join-Path $dir 'quarantine.json';$files=@();if(Test-Path -LiteralPath $q){$files=@(Get-Content -LiteralPath $q -Raw | ConvertFrom-Json | Where-Object {Test-Path -LiteralPath $_.backup})};[pscustomobject]@{packages=@($packages);files=@($files)} | ConvertTo-Json -Depth 5 -Compress`;
 try{return await psJsonParsed(script,30000);}catch(e){return {error:e.message};}
});
ipcMain.handle('recovery:store',(_e,name)=>{if(typeof name!=='string'||! /^[\w.-]{1,200}$/.test(name))return {ok:false};shell.openExternal('ms-windows-store://search/?query='+encodeURIComponent(name));return {ok:true};});
ipcMain.handle('recovery:files',async e=>{
 const script=`$ErrorActionPreference='Stop';$f=Join-Path $env:ProgramData 'SoftBitOptimizer\\backup\\quarantine.json';if(Test-Path -LiteralPath $f){$items=@(Get-Content -LiteralPath $f -Raw | ConvertFrom-Json);$remaining=@();foreach($i in $items){if(-not(Test-Path -LiteralPath $i.backup)){continue};if(Test-Path -LiteralPath $i.original){$remaining+=$i;Write-Warning ('Already exists: '+$i.original);continue};try{New-Item -ItemType Directory -Path (Split-Path $i.original) -Force | Out-Null;Move-Item -LiteralPath $i.backup -Destination $i.original -ErrorAction Stop}catch{$remaining+=$i;Write-Error $_}};ConvertTo-Json -InputObject @($remaining) -Depth 5 | Set-Content -LiteralPath $f -Encoding UTF8}`;
 return runWindowsScript({directory:app.getPath('userData'),script,admin:true,send:chunk=>sendLog(e.sender,chunk),log});
});

// winget helper for Frame Gen installs
ipcMain.handle("winget:install", async (e, id) => {
  const wc = e.sender;
  return await new Promise((resolve) => {
    const child = spawn(
      "winget.exe",
      [
        "install",
        "-e",
        "--id",
        id,
        "--accept-source-agreements",
        "--accept-package-agreements",
        "--silent",
      ],
      { windowsHide: true },
    );
    child.stdout.on("data", (d) => sendLog(wc, d.toString()));
    child.stderr.on("data", (d) => sendLog(wc, d.toString()));
    child.on("close", (code) => resolve({ ok: code === 0, code })); // winget returns 1 on some successes-with-warnings
    child.on("error", (err) => {
      sendLog(
        wc,
        `\n[error] winget failed: ${err.message}\nIs winget installed? (Microsoft Store → "App Installer")\n`,
      );
      resolve({ ok: false });
    });
    setTimeout(
      () => {
        try {
          child.kill();
        } catch {}
        resolve({ ok: false, timeout: true });
      },
      5 * 60 * 1000,
    );
  });
});

ipcMain.handle("shell:openExternal", (_e, url) => {
  if (typeof url === "string" && /^https?:\/\//.test(url)) shell.openExternal(url);
  return { ok: true };
});

// ------------------------------------------------------------------
// IPC: license lease (account sign-in, machine binding)
// ------------------------------------------------------------------
ipcMain.handle("license:device", () => licenseStore.device());
ipcMain.handle("license:read", () => licenseStore.read());
ipcMain.handle("license:write", (_e, payload) => licenseStore.write(payload));
ipcMain.handle("license:clear", () => licenseStore.clear());

ipcMain.handle("app:info", () => ({
  isElectron: true,
  isPackaged: app.isPackaged,
  version: app.getVersion(),
  platform: process.platform,
  arch: process.arch,
  node: process.versions.node,
}));

// ------------------------------------------------------------------
// IPC: window controls (frameless custom titlebar)
// ------------------------------------------------------------------
ipcMain.handle("win:control", (_e, action) => {
  if (!mainWindow) return { ok: false };
  if (action === "minimize") mainWindow.minimize();
  else if (action === "toggle-maximize") {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  } else if (action === "close") mainWindow.close();
  return { ok: true, maximized: mainWindow.isMaximized() };
});

ipcMain.handle("win:isMaximized", () => ({ maximized: mainWindow?.isMaximized() ?? false }));

// ------------------------------------------------------------------
// Window
// ------------------------------------------------------------------
function createWindow(targetUrl) {
  const iconPath = path.join(__dirname, "icon.ico");
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 940,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: "#0b0f14",
    title: "SoftBit Optimizer",
    autoHideMenuBar: true,
    frame: false,
    show: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow.once("ready-to-show", () => mainWindow?.show());
  mainWindow.loadURL(targetUrl).catch(log);
  mainWindow.webContents.on('did-fail-load', (_event, code, description) => {log(`page load: ${code} ${description}`);dialog.showErrorBox('SoftBit Optimizer','Nie udało się załadować okna. Szczegóły: '+logFile());});
  mainWindow.webContents.on('render-process-gone',(_event,details)=>{log(JSON.stringify(details));dialog.showErrorBox('SoftBit Optimizer','Okno programu zostało zatrzymane. Uruchom ponownie aplikację. Dziennik: '+logFile());});
  mainWindow.webContents.setWindowOpenHandler(({url})=>{if(/^https?:/.test(url))shell.openExternal(url);return {action:'deny'};});
  mainWindow.webContents.on('will-navigate',(event,url)=>{if(new globalThis.URL(url).origin!==trustedOrigin){event.preventDefault();if(/^https?:/.test(url))shell.openExternal(url);}});
  mainWindow.on("maximize", () => {
    mainWindow?.webContents.send("win:maximized", true);
  });
  mainWindow.on("unmaximize", () => {
    mainWindow?.webContents.send("win:maximized", false);
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

let quitting = false;
app.whenReady().then(async()=>{
 try {
  log('Starting '+app.getVersion()+' on '+process.platform+' '+process.arch);
  let url;
  if(isDev) {url='http://localhost:8080';} else {const running=await startLocalServer(app.getAppPath(),log);localServer=running.server;url=running.url;}
  trustedOrigin=new globalThis.URL(url).origin;
  if(process.platform==='win32') profileManager=createProfileManager(app.getPath('userData'),psJson,log);
  updates=setupUpdates(app,log);
  // The public site owns "/", so the desktop shell opens the app route directly.
  createWindow(url + '/aplikacja');
 }catch(error){log(error);dialog.showErrorBox('SoftBit Optimizer',String(error.message)+'\nDziennik: '+logFile());app.quit();}
});
app.on('window-all-closed',()=>app.quit());
app.on('before-quit',event=>{
 if(quitting)return;event.preventDefault();quitting=true;
 Promise.race([profileManager?.stop(),new Promise((_,reject)=>setTimeout(()=>reject(new Error('Profile restore timeout; retained snapshot will retry at next launch')),30000))]).catch(log).finally(()=>{localServer?.close();app.quit();});
});
