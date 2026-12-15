// Independent of the renderer: profiles survive navigation/minimization and restore on app shutdown.
const fs = require('node:fs');
const path = require('node:path');
const { quote, encoded } = require('./windows-tools.cjs');
const PROFILE_MAP = {
 'gaming': {gameMode:1,capture:0,background:1},
 'work': {gameMode:1,capture:1,background:0},
 'silent': {gameMode:1,capture:0,background:1}
};
function validateProfiles(rows) {
 if(!Array.isArray(rows)||rows.length>50) throw new Error('Maximum 50 game profiles');
 const seen = new Set();
 return rows.map(row => { if(!row || !/^[\w .-]{1,120}\.exe$/i.test(row.exe) || !Object.hasOwn(PROFILE_MAP,row.profile) || typeof row.enabled !== 'boolean') throw new Error('Invalid game profile'); const key=row.exe.toLowerCase(); if(seen.has(key)) throw new Error('Duplicate game executable'); seen.add(key); return {exe:row.exe,profile:row.profile,enabled:row.enabled}; });
}
function profileScript(profile, snapshot) {
 const p = Object.hasOwn(PROFILE_MAP,profile) ? PROFILE_MAP[profile] : null; if(!p) throw new Error('Unknown profile');
 const targets=[['HKCU:\\SOFTWARE\\Microsoft\\GameBar','AllowAutoGameMode',p.gameMode],['HKCU:\\SOFTWARE\\Microsoft\\GameBar','AutoGameModeEnabled',p.gameMode],['HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR','AppCaptureEnabled',p.capture],['HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications','GlobalUserDisabled',p.background]];
 return `$ErrorActionPreference='Stop'; $targets=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encoded(targets)}')) | ConvertFrom-Json
 if (-not (Test-Path -LiteralPath '${quote(snapshot)}')) {
 $saved=@(); foreach($t in $targets){$exists=$false;$value=$null;$kind='DWord'; if(Test-Path -LiteralPath $t[0]){$k=Get-Item -LiteralPath $t[0];$exists=$k.GetValueNames() -contains $t[1];if($exists){$value=$k.GetValue($t[1]);$kind=$k.GetValueKind($t[1]).ToString()}};$saved += [pscustomobject]@{path=$t[0];name=$t[1];existed=$exists;value=$value;kind=$kind}}
 ConvertTo-Json -InputObject @($saved) -Depth 5 | Set-Content -LiteralPath '${quote(snapshot)}' -Encoding UTF8
 }; foreach($t in $targets){New-Item -Path $t[0] -Force | Out-Null; New-ItemProperty -LiteralPath $t[0] -Name $t[1] -Value ([int]$t[2]) -PropertyType DWord -Force | Out-Null}`;
}
function restoreProfileScript(snapshot) {
 return `$ErrorActionPreference='Stop'; if(Test-Path -LiteralPath '${quote(snapshot)}'){ $saved=Get-Content -LiteralPath '${quote(snapshot)}' -Raw | ConvertFrom-Json; foreach($t in $saved){if($t.existed){New-ItemProperty -LiteralPath $t.path -Name $t.name -Value $t.value -PropertyType $t.kind -Force | Out-Null}else{if((Test-Path -LiteralPath $t.path) -and ((Get-Item -LiteralPath $t.path).GetValueNames() -contains $t.name)){Remove-ItemProperty -LiteralPath $t.path -Name $t.name -ErrorAction Stop}}};Remove-Item -LiteralPath '${quote(snapshot)}' -Force }`;
}
function createProfileManager(directory, ps, log) {
 const file=path.join(directory,'game-profiles.json'), snapshot=path.join(directory,'active-game-profile.json');
 let rows=[], active=null, running=false, error=null;
 try { rows=validateProfiles(JSON.parse(fs.readFileSync(file,'utf8'))); } catch {}
 const restore=async()=>{if(!fs.existsSync(snapshot)){active=null;return;} await ps(restoreProfileScript(snapshot));active=null;};
 const tick=async()=>{ if(running || process.platform!=='win32') return; running=true; try {
  if(!active && fs.existsSync(snapshot)) await restore();
  const processes=JSON.parse((await ps('ConvertTo-Json -InputObject @(Get-Process | Select-Object -ExpandProperty ProcessName) -Compress')).replace(/^\uFEFF/,''));
  const selected=rows.find(row=>row.enabled && processes.some(name=>`${name}.exe`.toLowerCase()===row.exe.toLowerCase()));
  if(active && (!selected || selected.exe!==active.exe || selected.profile!==active.profile)) await restore();
  if(selected && !active){await ps(profileScript(selected.profile,snapshot));active=selected;}
  error=null;
 }catch(e){error=e.message;log(e);}finally{running=false;} };
 const timer=setInterval(tick,5000); timer.unref();
 return { status:()=>({rows,active,error}), save:async input=>{rows=validateProfiles(input);fs.mkdirSync(directory,{recursive:true});fs.writeFileSync(file,JSON.stringify(rows,null,2));await tick();return {ok:true,...{rows,active,error}};}, stop:async()=>{clearInterval(timer);while(running) await new Promise(r=>setTimeout(r,100));await restore();}, restore, tick };
}
module.exports={validateProfiles,profileScript,restoreProfileScript,createProfileManager};
