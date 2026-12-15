const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {startLocalServer}=require('./local-server.cjs');
function fixture(){const root=fs.mkdtempSync(path.join(os.tmpdir(),'softbit-server-check-'));fs.mkdirSync(path.join(root,'dist','server'),{recursive:true});fs.mkdirSync(path.join(root,'dist','client'),{recursive:true});fs.writeFileSync(path.join(root,'dist','server','index.mjs'),`export default {fetch:async request=>new Response('route:'+new URL(request.url).pathname,{headers:{'content-type':'text/plain','content-encoding':'gzip'}})}`);fs.writeFileSync(path.join(root,'dist','client','app.css'),'body{display:block}');return root;}
test('missing bundle is an explicit launch failure',async()=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),'softbit-empty-'));try{await assert.rejects(startLocalServer(root,()=>{}),/Brak plików/);}finally{fs.rmSync(root,{recursive:true,force:true});}});
test('loopback server serves actual assets and nested routes, refuses cross-site requests and reports port conflicts',async()=>{
 const root=fixture();const logs=[];let running;
 try{
  running=await startLocalServer(root,e=>logs.push(String(e)));
  const asset=await fetch(running.url+'/app.css');assert.equal(asset.status,200);assert.equal(await asset.text(),'body{display:block}');assert.equal(asset.headers.get('content-type'),'text/css');
  const route=await fetch(running.url+'/settings');assert.equal(await route.text(),'route:/settings');assert.equal(route.headers.get('content-encoding'),null);
  const remote=await fetch(running.url+'/',{headers:{'sec-fetch-site':'cross-site'}});assert.equal(remote.status,403);
  await assert.rejects(startLocalServer(root,()=>{}),error=>error.code==='EADDRINUSE');
  assert.deepEqual(logs,[]);
 }finally{if(running)await new Promise(resolve=>running.server.close(resolve));fs.rmSync(root,{recursive:true,force:true});}
});
