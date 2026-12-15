const fs = require('node:fs');
const path = require('node:path');
function setupUpdates(app, log) {
 let updater=null;
 let status={state:'unconfigured',message:'Updates are disabled until a signed Windows installer and HTTPS update feed are configured.'};
 const file=path.join(app.getAppPath(),'electron','update-config.json');
 try {
  if(!app.isPackaged || process.platform!=='win32' || process.env.PORTABLE_EXECUTABLE_FILE || !fs.existsSync(path.join(process.resourcesPath,'app-update.yml')) || !fs.existsSync(file)) return {status:()=>status,check:async()=>status,download:async()=>status,install:()=>status};
  const config=JSON.parse(fs.readFileSync(file,'utf8'));
  const url=new URL(config.url);
  if(url.protocol!=='https:' || !Array.isArray(config.publisherName) || !config.publisherName.length) throw new Error('HTTPS feed and signing publisher required');
  const {NsisUpdater}=require('electron-updater');
  updater=new NsisUpdater({provider:'generic',url:url.href,publisherName:config.publisherName});
  // electron-updater otherwise treats missing publisher config as an unsigned success.
  updater.verifySignature = downloadedFile => updater.verifyUpdateCodeSignature(config.publisherName, downloadedFile);
  updater.autoDownload=false; updater.autoInstallOnAppQuit=false; updater.allowDowngrade=false;
  updater.logger={info:log,warn:log,error:log,debug:()=>{}};
  updater.on('checking-for-update',()=>{status={state:'checking',message:'Checking for updates…'};});
  updater.on('update-available',info=>{status={state:'available',message:`Version ${info.version} is available.`};});
  updater.on('update-not-available',()=>{status={state:'current',message:'You have the latest version.'};});
  updater.on('download-progress',p=>{status={state:'downloading',message:`Downloading: ${Math.round(p.percent)}%`};});
  updater.on('update-downloaded',()=>{status={state:'downloaded',message:'Update ready. Restart to install.'};});
  updater.on('error',e=>{log(e);status={state:'error',message:'Update failed. Current version remains installed.'};});
  status={state:'ready',message:'Signed update feed configured.'};
 }catch(e){log(e);status={state:'error',message:'Update configuration is invalid; automatic installation is disabled.'};}
 return {status:()=>status,check:async()=>{if(updater)try{await updater.checkForUpdates();}catch(e){log(e);}return status;},download:async()=>{if(updater && status.state==='available')try{await updater.downloadUpdate();}catch(e){log(e);}return status;},install:()=>{if(updater && status.state==='downloaded') updater.quitAndInstall(false,true);return status;}};
}
module.exports={setupUpdates};
