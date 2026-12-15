const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const quote = value => String(value).replace(/'/g, "''");
const encoded = value => Buffer.from(JSON.stringify(value), 'utf8').toString('base64');

function validateSpecs(specs) {
  if (!Array.isArray(specs) || specs.length > 500) throw new Error('Invalid scan request');
  return specs.map(s => {
    if (!s || !/^[\w-]{1,100}$/.test(s.id) || !Array.isArray(s.registry) || !Array.isArray(s.services) || s.registry.length + s.services.length > 100) throw new Error('Invalid scan specification');
    for (const r of s.registry) {
      if (!r || !/^HK(?:LM|CU):\\[^\x00-\x1f]{1,500}$/.test(r.path) || typeof r.name !== 'string' || r.name.length > 200 || /[\x00-\x1f]/.test(r.name) || !['string','number'].includes(typeof r.value) && r.value !== null) throw new Error('Invalid registry probe');
    }
    for (const v of s.services) if (!v || !/^[\w.-]{1,100}$/.test(v.name) || !['Disabled','Automatic','Manual'].includes(v.start)) throw new Error('Invalid service probe');
    return s;
  });
}
function scanScript(specs) {
  validateSpecs(specs);
  return `$specs = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encoded(specs)}')) | ConvertFrom-Json
$out = @(); foreach ($s in $specs) {
 $checks = @(); $details = @()
 foreach ($r in $s.registry) {
  try {
   $key = Get-Item -LiteralPath $r.path -ErrorAction Stop
   $exists = $key.GetValueNames() -contains $r.name
   $actual = if ($exists) { $key.GetValue($r.name) } else { $null }
   $checks += $(if ($r.absent) { -not $exists } else { $exists -and ([string]$actual -ceq [string]$r.value) })
  } catch [System.Management.Automation.ItemNotFoundException] { $checks += [bool]$r.absent }
    catch { $checks += $null; $details += $_.Exception.Message }
 }
 foreach ($v in $s.services) { try { $svc = Get-Service -Name $v.name -ErrorAction Stop; $checks += ($svc.StartType.ToString() -eq $v.start) } catch { $checks += $null; $details += $_.Exception.Message } }
 $state = 'unknown'
 if ($checks.Count -gt 0 -and $checks -notcontains $null) {
   if ($checks -contains $false) { $state = 'not-applied' } elseif ($s.complete) { $state = 'applied' }
 }
 $detail = if ($details.Count) { 'Some settings could not be read (missing service or access denied).' } elseif (-not $checks.Count) { 'No supported read-only probe.' } elseif (-not $s.complete) { 'Partial probe: additional commands are not verified.' } else { 'Registry / service configuration read from Windows. Reboot may still be required.' }
 $out += [pscustomobject]@{ id=$s.id; state=$state; checked=@($checks | Where-Object { $_ -eq $true }).Count; total=$checks.Count; detail=$detail }
}; ConvertTo-Json -InputObject @($out) -Depth 5 -Compress`;
}

function elevatedWrapper(scriptPath, logPath, resultPath, nonce) {
  return `\uFEFF$ErrorActionPreference = 'Continue'
$global:LASTEXITCODE = 0
$Error.Clear()
$failed = $false
try {
 & '${quote(scriptPath)}' *>&1 | Out-File -LiteralPath '${quote(logPath)}' -Encoding UTF8 -Width 240
 if ($Error.Count -gt 0 -or $LASTEXITCODE -ne 0) { $failed = $true }
} catch { $failed = $true; $_ | Out-File -LiteralPath '${quote(logPath)}' -Append -Encoding UTF8 }
[pscustomobject]@{ nonce='${nonce}'; ok=(-not $failed); code=$(if ($failed) { 1 } else { 0 }); errors=$Error.Count } | ConvertTo-Json -Compress | Set-Content -LiteralPath '${quote(resultPath)}' -Encoding UTF8
exit $(if ($failed) { 1 } else { 0 })`;
}
let activeJob = false;
async function runWindowsScript({ directory, script, admin, send, log, timeoutMs = 600000 }) {
  if (process.platform !== 'win32') return { ok:false, error:'Windows required' };
  if (activeJob) return { ok:false, error:'Another operation is running' };
  if (typeof script !== 'string' || !script.trim() || script.length > 1000000) return { ok:false, error:'Invalid script' };
  activeJob = true;
  const nonce = crypto.randomBytes(24).toString('hex');
  const job = path.join(directory, 'jobs', nonce); fs.mkdirSync(job, {recursive:true});
  const source = path.join(job,'task.ps1'), wrapper = path.join(job,'helper.ps1'), output = path.join(job,'output.log'), resultFile = path.join(job,'result.json');
  fs.writeFileSync(source, '\uFEFF' + script);
  fs.writeFileSync(wrapper, elevatedWrapper(source,output,resultFile,nonce));
  let child, poll, killer;
  try {
    const outcome = await new Promise(resolve => {
      let settled = false, previous = '';
      const flush = () => { try { const text = fs.readFileSync(output,'utf8').replace(/^\uFEFF/,''); if (text !== previous) { send(text.slice(previous.length)); previous = text; } } catch {} };
      const finish = r => { if (settled) return; settled = true; clearInterval(poll); clearTimeout(killer); flush(); resolve(r); };
      const args = admin ? ['-NoProfile','-NonInteractive','-Command', `$ErrorActionPreference='Stop'; try { $p=Start-Process powershell.exe -Verb RunAs -Wait -PassThru -ArgumentList '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "${quote(wrapper)}"'; exit $p.ExitCode } catch { exit 1223 }`] : ['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',wrapper];
      child = spawn('powershell.exe',args,{windowsHide:true});
      poll = setInterval(flush,350);
      child.on('error',e => { log(e); finish({ok:false,error:e.message}); });
      child.on('close',code => {
        try {
          const result = JSON.parse(fs.readFileSync(resultFile,'utf8').replace(/^\uFEFF/,''));
          if (result.nonce !== nonce) throw new Error('Result token mismatch');
          finish({ok:result.ok === true && code === 0, code:result.code, elevated:admin, errors:result.errors});
        } catch { finish({ok:false,code, elevated:admin,error:code === 1223 ? 'UAC cancelled' : 'No verified result from helper'}); }
      });
      killer = setTimeout(() => { child.kill(); finish({ok:false,timeout:true,elevated:admin,error:'Timed out; elevated task may still be running. Check Windows before retrying.'}); },timeoutMs);
    });
    log(`operation ${nonce.slice(0,8)}: ${JSON.stringify(outcome)}`);
    return outcome;
  } finally {
    activeJob = false; clearInterval(poll); clearTimeout(killer);
    // Retain transcripts for diagnosis. Never delete an elevated task's files on timeout.
  }
}
function parsePresentMonCsv(text) {
  const lines = text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(Boolean);
  const csv = line => { const out=[]; let value='', inside=false; for(let i=0;i<line.length;i++){ const c=line[i]; if(c==='"'){ if(inside && line[i+1]==='"'){value+='"';i++;}else inside=!inside; } else if(c===',' && !inside){out.push(value.trim());value='';}else value+=c; } out.push(value.trim()); return out; };
  const headers = csv(lines[0] || '');
  const column = headers.findIndex(h => ['MsBetweenPresents','msBetweenPresents','FrameTime','CPUFrameTime'].includes(h));
  const processColumn = headers.findIndex(h => ['Application','ProcessName'].includes(h));
  if(column < 0) throw new Error('PresentMon CSV: missing frame-time column');
  const groups = new Map();
  for(const line of lines.slice(1)){ const row=csv(line); const ms=Number(row[column]); const name=processColumn>=0?row[processColumn]:'capture'; if(Number.isFinite(ms)&&ms>0&&ms<10000){ const data=groups.get(name)||[]; data.push(ms);groups.set(name,data); } }
  if(groups.size !== 1) throw new Error('Capture must contain exactly one game/process. Filter PresentMon by process.');
  const [processName, frames] = [...groups.entries()][0];
  if(frames.length < 60) throw new Error('At least 60 valid frames required');
  const sum = frames.reduce((a,b)=>a+b,0), slow=[...frames].sort((a,b)=>b-a), tail=slow.slice(0,Math.max(1,Math.ceil(frames.length*0.01)));
  return {process:processName,frames:frames.length,durationSec:sum/1000,fps:1000*frames.length/sum,low1:1000/(tail.reduce((a,b)=>a+b,0)/tail.length),frameMs:sum/frames.length,p99Ms:slow[Math.max(0,Math.ceil(frames.length*0.01)-1)]};
}
module.exports = { quote, encoded, validateSpecs, scanScript, elevatedWrapper, runWindowsScript, parsePresentMonCsv };
