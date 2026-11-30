import assert from 'node:assert/strict';
import {createServer} from 'node:https';
import {execFile,execFileSync} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,writeFile,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import enrollment from '../api/addon-device-enroll.js';
import sync from '../api/addon-sync.js';
import promote from '../api/addon-device-promote.js';
import {createHash,randomBytes} from 'node:crypto';
import {captureBackup,restoreBackup,sealBackup,openBackup} from './isolated-backup-engine.mjs';
import {CHARACTER_KEY,REFRESH_LOCK_KEY,acquireRefreshLock,releaseRefreshLock,saveCharacters,loadPublishedCharacters,loadCharactersForWrite} from './character-store.mjs';
import {CORE_COMPACT_KEY,VERSION_METADATA_KEY} from './version-metadata.mjs';
import {readCompactVersion} from './data-version.mjs';
import {saveAddonSyncState,loadAddonSyncState,loadPublicAddonSyncStates} from './addon-sync-store.mjs';
import {createDeviceEnrollment,redeemDeviceEnrollment,authorizeDeviceToken,revokeDeviceToken} from './addon-device-auth.mjs';
import {getLastDailySnapshot,registerDailySnapshot,acquireDailySnapshotLock,releaseDailySnapshotLock} from './history-store.mjs';
import {saveDailySnapshot,verifyDailySnapshotBytes} from './daily-snapshot-store.mjs';
import {FOREVER_CHARACTER_ENDPOINTS} from './blizzard-api.mjs';
import {planArchiveRelocation} from './qa-archive-relocation.mjs';
import {summarizeRestoreInventory} from './restore-inventory.mjs';
const candidate='819dc2fa103f7cae12983f80ee4df5e3d16856f5',slug='cole-dalton',day='2026-11-26',generatedAt=day+'T05:00:00.000Z';
const addonKey='dalton-dashboard:addon-sync:v1:production:'+slug,summaryKey='dalton-dashboard:addon-summary:v1:production:'+slug,indexKey='dalton-dashboard:history:daily:index:v1',lastKey='dalton-dashboard:history:daily:last:v1',knowledgePrefix='dalton-dashboard:live-knowledge:v1:production:';
const fixed=new Set([CHARACTER_KEY,CORE_COMPACT_KEY,VERSION_METADATA_KEY,REFRESH_LOCK_KEY,addonKey,summaryKey,indexKey,lastKey,knowledgePrefix+'version',knowledgePrefix+'records:v2','dalton-dashboard:history:daily:lock:'+day]);
const isPermit=k=>/^dalton-dashboard:refresh:lock:permit:[0-9a-f-]{36}$/.test(k);
const isClassCache=k=>/^dalton-dashboard:foreverdb:class-master:v9:[a-zA-Z0-9:_.%-]+$/.test(k);
const isAuth=k=>/^dalton-dashboard:addon-device:v1:production:(invite|token):[0-9a-f]{64}$/.test(k);
const allowed=k=>fixed.has(k)||isAuth(k)||isPermit(k)||isClassCache(k);
const originalFetch=globalThis.fetch;
let owned=[],requests=0,passed=0,clean=false,failed=false,stage='provision';
const group=(name,detail={})=>{passed++;console.log(JSON.stringify({name,passed:true,...detail}))};
for(const name of Object.keys(process.env))if(/^(?:UPSTASH_|KV_|DALTON_|BLIZZARD_|FOREVERDB_|BLOB_|VERCEL)/.test(name))delete process.env[name];
async function provision(){
 const r=await originalFetch('https://upstash.com/start-redis',{method:'POST',headers:{'User-Agent':'Dalton-product-recovery-fixture/1.0'},redirect:'error',signal:AbortSignal.timeout(12000)});assert.equal(r.status,200);
 const body=await r.text(),endpoint=body.match(/\*\*Endpoint:\*\*\s*[\x60]?(https:\/\/[a-z0-9-]+\.upstash\.io)[\x60]?/i)?.[1],token=body.match(/\*\*Token:\*\*\s*[\x60]?([A-Za-z0-9_+=/-]+)[\x60]?/i)?.[1];
 assert.ok(endpoint&&token&&new URL(endpoint).origin===endpoint);return {endpoint,token};
}
function guard(args){
 const op=String(args[0]).toUpperCase();
 const keys=op==='EVAL'?args.slice(3,3+Number(args[2])):['DBSIZE','SCAN','TIME'].includes(op)?[]:['MGET','DEL','EXISTS'].includes(op)?args.slice(1):[args[1]];
 assert.ok(['GET','SET','MGET','HGET','HGETALL','HSET','HSETNX','TYPE','TTL','PTTL','PEXPIRETIME','EXISTS','DEL','DBSIZE','SCAN','DUMP','TIME','EVAL'].includes(op)&&keys.every(allowed),'unexpected command/key');
}
async function request(db,args,encoding){
 assert.ok(owned.includes(db)&&++requests<=600);guard(args);
 const r=await originalFetch(db.endpoint,{method:'POST',headers:{Authorization:'Bearer '+db.token,'Content-Type':'application/json',...(encoding?{'Upstash-Encoding':encoding}:{})},body:JSON.stringify(args),redirect:'error',signal:AbortSignal.timeout(7000)});
 if(!r.ok){const j=await r.clone().json().catch(()=>({}));const raw=String(j.error??'').replaceAll(db.token,'[redacted]').replace(/ddv1_[A-Za-z0-9_-]+|dalton-[A-Za-z0-9_-]{32}|https?:\/\/[^\s]+|[a-f0-9]{32,}/gi,'[redacted]');console.log(JSON.stringify({diagnostic:'provider-http-error',op:args[0],luaLabel:args[0]==='EVAL'?String(args[1]).split('\n')[0].match(/^-- [a-z0-9:-]+$/)?.[0]??'unlabeled':null,status:r.status,error:raw.slice(0,200)}))}
 return r;
}
async function cmd(db,args,encoding){const r=await request(db,args,encoding);assert.equal(r.status,200);const j=await r.json();assert.ok(Object.hasOwn(j,'result')&&!j.error);return j.result;}
globalThis.fetch=async(url,options)=>{
 const db=owned.find(d=>d.endpoint===String(url));assert.ok(db&&options?.method==='POST'&&options.headers.Authorization==='Bearer '+db.token,'network guard');
 return request(db,JSON.parse(options.body));
};
function bind(db){assert.ok(owned.includes(db));process.env.VERCEL_ENV='production';process.env.UPSTASH_REDIS_REST_URL=db.endpoint;process.env.UPSTASH_REDIS_REST_TOKEN=db.token;process.env.DALTON_PRIVATE_ARCHIVE_TOKEN='synthetic-local-archive-adapter';}
const restoreLua="local data=string.gsub(ARGV[1],'..',function(cc) return string.char(tonumber(cc,16)) end); return redis.call('RESTORE',KEYS[1],ARGV[2],data,'ABSTTL')";
function adapter(db,id){return {id,
 async keys(){let cursor='0',seen=new Set(),pages=0;do{assert.ok(++pages<=20);const r=await cmd(db,['SCAN',cursor,'COUNT','100']);cursor=String(r[0]);for(const k of r[1]){assert.ok(allowed(k));seen.add(k)}}while(cursor!=='0');assert.equal(await cmd(db,['DBSIZE']),seen.size);return [...seen]},
 async read(key){const type=await cmd(db,['TYPE',key]),expiresAt=await cmd(db,['PEXPIRETIME',key]);let content;
 if(type==='string')content=await cmd(db,['GET',key],'base64');
 else if(type==='hash'){const a=await cmd(db,['HGETALL',key],'base64');content=Array.from({length:a.length/2},(_,i)=>[a[i*2],a[i*2+1]]).sort((a,b)=>a[0]<b[0]?-1:1)}
 else throw Error('unexpected fixture type');return {key,type,expiresAt,content}},
 dump:key=>cmd(db,['DUMP',key],'base64'),
 async restoreIfAbsent(key,bytes,expiry){assert.equal(await cmd(db,['EVAL',restoreLua,'1',key,bytes.toString('hex'),String(expiry)]),'OK')}
}}
const blob=(id,map)=>({id,paths:async()=>[...map.keys()],read:async p=>Buffer.from(map.get(p)),putIfAbsent:async(p,b)=>{assert.ok(!map.has(p));map.set(p,Buffer.from(b))}});


let server,root;
const events=[];
const run=promisify(execFile);
try{
 const db=await provision();owned.push(db);const src=adapter(db,'scratch-https');
 assert.deepEqual(await src.keys(),[]);bind(db);
 const master='synthetic-'+randomBytes(32).toString('base64url');process.env.DALTON_SYNC_TOKEN=master;
 const now=new Date().toISOString(),roster={generatedAt:now,characters:[{slug,blizzardCharacterId:900001,name:'Cole Dalton',classId:8,level:12,realm:'synthetic'}]};
 await cmd(db,['SET',CHARACTER_KEY,JSON.stringify(roster)]);
 await cmd(db,['SET',CORE_COMPACT_KEY,JSON.stringify({characters:{generatedAt:now,slugs:[slug]}})]);
 root=await mkdtemp(join(tmpdir(),'dalton-wire-'));
 const cert=join(root,'tls-cert.pem'),key=join(root,'tls-key.pem');
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-sha256','-nodes','-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout',key,'-out',cert],{stdio:'ignore'});
 server=createServer({key:await readFile(key),cert:await readFile(cert),minVersion:'TLSv1.2'},async(req,res)=>{
  const path=req.url,handler=path==='/api/addon-device-enroll'?enrollment:path==='/api/addon-sync'?sync:null;
  if(!handler||req.method!=='POST'){res.writeHead(404);res.end();return}
  let action=null;
  try{
   const chunks=[];let total=0;
   for await(const part of req){total+=part.length;assert.ok(total<=900000);chunks.push(part)}
   const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));action=path.endsWith('enroll')?body.action??'enroll':'sync';
   const reply={statusCode:0,value:null,setHeader(name,value){res.setHeader(name,value)},status(v){this.statusCode=v;return this},json(v){this.value=v;return this}};
   await handler({method:'POST',headers:req.headers,body},reply);
   events.push({action,status:reply.statusCode,duplicate:reply.value?.duplicate??null,tls:req.socket.encrypted===true});
   res.writeHead(reply.statusCode,{'Content-Type':'application/json'});res.end(JSON.stringify(reply.value));
  }catch{events.push({action,status:500});res.writeHead(500);res.end('{"error":"fixture failure"}')}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 const origin='https://127.0.0.1:'+server.address().port,endpoint=origin+'/api/addon-sync';
 const home=join(root,'home');await mkdir(home);
 const env={PATH:process.env.PATH,HOME:home,XDG_CONFIG_HOME:join(home,'.config'),DALTON_WOW_ROOT:home,NODE_EXTRA_CA_CERTS:cert};
 const client=join(import.meta.dirname,'dalton-sync-client.mjs');
 async function cli(args,ok=true,overrides={}){
  let result;try{result=await run(process.execPath,[client,...args],{env:{...env,...overrides},timeout:60000,maxBuffer:500000})}catch(e){if(ok){console.log(JSON.stringify({diagnostic:'cli-failure',exitCode:typeof e.code==='number'?e.code:null,stderr:String(e.stderr||'').replace(/ddv1_[A-Za-z0-9_-]+|dalton-[A-Za-z0-9_-]{32}|https?:\/\/[^\s]+/g,'[redacted]').slice(-250)}));throw Error('CLI unexpectedly failed')}return false}
  assert.ok(ok,'unexpected CLI success');return result;
 }
 stage='untrusted-tls-denied';
 await assert.rejects(originalFetch(origin+'/api/addon-device-enroll',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"action":"scope"}',signal:AbortSignal.timeout(3000)}));assert.equal(events.length,0);group(stage);
 stage='pairing-over-real-tls';const invitation=await createDeviceEnrollment(slug);
 await cli(['--enroll',invitation.code,'--character',slug,'--endpoint',endpoint]);
 const configFile=join(home,'.config','dalton-dashboard-bridge','config.json');
 const config=JSON.parse(await readFile(configFile,'utf8'));assert.equal(config.endpoint,endpoint);assert.equal(config.characterSlug,slug);assert.ok(await authorizeDeviceToken(config.deviceToken));
 assert.ok(events.some(e=>e.action==='enroll'&&e.status===200&&e.tls));group(stage);
 stage='savedvariables-real-wire';const fixture=join(root,'DaltonDashboard.lua'),stamp=Math.floor(Date.now()/1000);
 await writeFile(fixture,'DaltonDashboardCharDB = { ["schemaVersion"] = 1, ["meta"] = { ["addonVersion"] = "0.1.0-beta.3", ["build"] = "12345", ["locale"] = "deDE", ["lastUpdatedAt"] = '+stamp+' }, ["character"] = { ["name"] = "Cole Dalton", ["classID"] = 8, ["level"] = 12, ["realm"] = "synthetic", ["capturedAt"] = '+stamp+' }, ["economy"] = { ["moneyCopper"] = 999999 }, ["inventory"] = { ["bags"] = { ["totalSlots"] = 56 } } }');
 await cli(['--file',fixture,'--endpoint',endpoint]);
 const state=await loadAddonSyncState(slug);assert.ok(state.payload.syncId);assert.ok(!Object.hasOwn(state.payload.sections,'economy')&&!Object.hasOwn(state.payload.sections,'inventory'));
 assert.ok(events.some(e=>e.action==='sync'&&e.status===200&&e.duplicate===false&&e.tls));group(stage);
 stage='repeat-and-reader';await cli(['--file',fixture,'--endpoint',endpoint]);assert.ok(events.some(e=>e.action==='sync'&&e.status===200&&e.duplicate===true));
 assert.equal((await loadPublicAddonSyncStates([slug]))[slug].syncId,state.payload.syncId);group(stage);
 stage='revoke-real-wire';await cli(['--revoke-device','--endpoint',endpoint]);assert.equal(await authorizeDeviceToken(config.deviceToken),null);
 assert.ok(events.some(e=>e.action==='revoke'&&e.status===200&&e.tls));
 await cli(['--file',fixture,'--endpoint',endpoint],false);assert.equal((await loadAddonSyncState(slug)).payload.syncId,state.payload.syncId);group(stage);
 assert.ok(events.every(e=>e.tls===true));group('all-successful-wire-requests-tls',{wireRequests:events.length});
}catch(e){failed=true;console.log(JSON.stringify({stage,errorType:e.name,line:e.stack?.match(/test-bridge-https-wire\.mjs:(\d+):/)?.[1]??null}))}
finally{
 try{if(server){server.closeAllConnections();await new Promise(r=>server.close(r))}if(root)await rm(root,{recursive:true,force:true})}catch{failed=true}
 try{for(const db of owned){const a=adapter(db,'cleanup');const keys=await a.keys();if(keys.length)await cmd(db,['DEL',...keys]);assert.equal(await cmd(db,['DBSIZE']),0)}clean=owned.length===1}catch{failed=true}
 console.log(JSON.stringify({scope:'original Node bridge CLI over real loopback TLS and actual candidate handlers with real scratch Redis',candidate,passed,requests,clean,releaseAuthorized:false}));if(failed||!clean||passed!==6)process.exitCode=1
}
