// Stage only runtime files, never credentials, repository metadata or development dependencies.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const {includeDesktopBundleFile}=require('./desktop-bundle-filter.cjs');
const root=path.join(__dirname,'..');
const output=['dist','.output'].find(d=>['index.mjs','index.js'].some(f=>fs.existsSync(path.join(root,d,'server',f))));
if(!output){console.error('Run bun run build:desktop first. A complete server/client bundle is required.');process.exit(1);}
const stage=fs.mkdtempSync(path.join(os.tmpdir(),'softbit-desktop-'));
fs.cpSync(path.join(root,'electron'),path.join(stage,'electron'),{recursive:true});
const bundleRoot=path.join(root,output);
fs.cpSync(bundleRoot,path.join(stage,output),{recursive:true,filter:file=>includeDesktopBundleFile(bundleRoot,file)});
const source=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
fs.writeFileSync(path.join(stage,'package.json'),JSON.stringify({name:source.name,productName:'SoftBit Optimizer',version:source.version,main:'electron/main.cjs',dependencies:{'electron-updater':source.dependencies['electron-updater']}}));
function run(args){const r=spawnSync(process.platform==='win32'?'bun.exe':'bun',args,{cwd:stage,stdio:'inherit'});if(r.status!==0)process.exit(r.status??1);}
run(['install','--production','--ignore-scripts']);
const args=['x','@electron/packager',stage,'SoftBit Optimizer','--platform=win32','--arch=x64','--electron-version=40.0.0','--out='+path.join(root,'release'),'--overwrite','--icon='+path.join(root,'electron','icon.ico')];
run(args);
fs.rmSync(stage,{recursive:true,force:true});
console.log('Unsigned closed-beta folder is in release. Windows launch/signing tests are still required. Portable folders cannot install NSIS updates.');
