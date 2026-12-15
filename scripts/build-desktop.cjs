// The bundled fetch-handler is served in process by electron/local-server.cjs.
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const result=spawnSync(process.platform==='win32'?'bun.exe':'bun',['run','build'],{stdio:'inherit',cwd:path.join(__dirname,'..'),env:{...process.env}});
process.exit(result.status??1);
