import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {join,resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve(process.argv[2]);
const pw=await import(pathToFileURL(resolve(process.env.DALTON_PLAYWRIGHT_MODULE)).href);
const meta=JSON.parse(await readFile(join(root,'inventory.json'),'utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
let active=meta[0],outside=0,apiCalls=0,offline=false;
const server=createServer(async(req,res)=>{
 try{
  if(offline){req.socket.destroy();return}
  const u=new URL(req.url,'http://127.0.0.1');
  const dir=join(root,active.label),path=u.pathname;
  if(path.startsWith('/api/')){
   const name=path.slice(5);
   if(!['characters','data-version','workshop'].includes(name)){res.writeHead(404);res.end();return}
   apiCalls++;
   const handler=(await import(pathToFileURL(join(dir,'api',name+'.js')).href)).default;
   const reply={code:200,setHeader:(k,v)=>res.setHeader(k,v),status(code){this.code=code;return this},json(body){res.writeHead(this.code,{'Content-Type':'application/json'});res.end(JSON.stringify(body))}};
   return handler({method:req.method,query:Object.fromEntries(u.searchParams)},reply);
  }
  if(path==='/qa-sw-shell'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end('<!doctype html><title>Isolated PWA control</title>');return}
  const name=path==='/'?'index.html':path.slice(1);
  if(!Object.hasOwn(active.hashes,name)){res.writeHead(404);res.end();return}
  const bytes=await readFile(join(dir,name));assert.equal(sha(bytes),active.hashes[name]);
  const cfg=JSON.parse(await readFile(join(dir,'vercel.json'),'utf8'));
  const headers=Object.fromEntries(cfg.headers[0].headers.map(x=>[x.key,x.value]));
  res.writeHead(200,{...headers,'Content-Type':types[extname(name)]||'application/octet-stream'});res.end(bytes);
 }catch{if(!res.headersSent)res.writeHead(500);res.end()}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await pw.chromium.launch({headless:true});
try{
 const ctx=await browser.newContext({...pw.devices['Pixel 7'],serviceWorkers:'allow'});
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():(outside++,r.abort()));
 const page=await ctx.newPage();
 const waitCache=async current=>page.evaluate(async ({cache,assets})=>{
   const deadline=performance.now()+15000;
   let last=null;
   while(performance.now()<deadline){
     const registration=await navigator.serviceWorker.getRegistration();
     const controller=navigator.serviceWorker.controller;
     const keys=await caches.keys();
     const paths=keys.includes(cache)?(await (await caches.open(cache)).keys()).map(x=>new URL(x.url).pathname+new URL(x.url).search).sort():[];
     last={controller:controller?.state,active:registration?.active?.state,installing:registration?.installing?.state,keys,paths};
     if(controller?.state==='activated'&&registration?.active?.state==='activated'&&!registration.installing&&
       JSON.stringify(paths)===JSON.stringify([...assets].sort())&&keys.filter(x=>x.startsWith('daltons-audit-')).join(',')===cache)return paths;
     await new Promise(r=>setTimeout(r,100));
   }
   throw Error('Cache activation incomplete: '+JSON.stringify(last));
 },{cache:current.cache,assets:current.assets});
 await page.goto(origin+'/qa-sw-shell');
 await page.evaluate(async()=>{await navigator.serviceWorker.register('/sw.js');});
 await waitCache(active);
 const initial=await page.evaluate(()=>fetch('/api/characters').then(r=>r.json()));
 assert.equal(initial.data.characters.length,9);assert.ok(initial.data.characters.every(c=>c.slug.startsWith('qa-class-')));
 const denied=await page.evaluate(()=>fetch('/api/refresh',{method:'POST'}).then(r=>r.status));assert.equal(denied,404);
 const workshop=await page.evaluate(()=>fetch('/api/workshop').then(r=>r.json()));assert.equal(workshop.synthetic,true);
 const catalog=await page.evaluate(()=>fetch('/api/characters?view=talents').then(r=>r.json()));assert.ok(Object.keys(catalog.classes).length);
 active=meta[1];await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()});
 const cachePaths=await waitCache(active);
 const version=await page.evaluate(()=>fetch('/api/data-version').then(r=>r.json()));assert.equal(version.version,'synthetic-'+active.commit.slice(0,12));
 assert.deepEqual(cachePaths.sort(),[...active.assets].sort());
 assert.ok(cachePaths.every(x=>!x.startsWith('/api/')));
 const css=active.assets.find(x=>x.startsWith('/styles.css?'));
 await page.close();offline=true;
 const reopened=await ctx.newPage();await reopened.goto(origin);
 const offlineCss=await reopened.evaluate(path=>fetch(path).then(r=>r.text()),css);
 assert.equal(sha(offlineCss),active.hashes['styles.css']);
 const noLive=await reopened.evaluate(()=>fetch('/api/data-version').then(r=>!r.ok,()=>true));assert.ok(noLive);
 assert.equal(outside,0);
 console.log(JSON.stringify({status:'passed',scope:'prepared mobile fixture, Chromium emulation only',previous:meta[0].commit,candidate:active.commit,apiCalls,exactCachedCss:true,offlineApiUnavailable:true,externalRequests:outside,releaseAuthorized:false}));
}finally{await browser.close();await new Promise(ok=>server.close(ok))}
