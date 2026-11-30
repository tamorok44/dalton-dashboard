import assert from 'node:assert/strict';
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
const candidate='557cd85c3e4b9e2a444aba495d4bd0aea9ac2d0b',slug='cole-dalton',day='2026-11-26',generatedAt=day+'T05:00:00.000Z';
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

async function call(handler,body,authorization=null){
 const reply={statusCode:0,value:null,setHeader(){},status(v){this.statusCode=v;return this},json(v){this.value=v;return this}};
 const headers={'content-type':'application/json',...(authorization?{authorization}:{})};
 await handler({method:'POST',headers,body},reply);
 return {status:reply.statusCode,body:reply.value};
}
try{
 const db=await provision();owned.push(db);const src=adapter(db,'scratch-http');
 assert.deepEqual(await src.keys(),[]);bind(db);
 const master='synthetic-'+randomBytes(32).toString('base64url');process.env.DALTON_SYNC_TOKEN=master;
 const now=new Date().toISOString(),roster={generatedAt:now,characters:[{slug,blizzardCharacterId:900001,name:'Cole Dalton',classId:8,level:12,realm:'synthetic'}]};
 await cmd(db,['SET',CHARACTER_KEY,JSON.stringify(roster)]);
 await cmd(db,['SET',CORE_COMPACT_KEY,JSON.stringify({characters:{generatedAt:now,slugs:[slug]}})]);
 stage='scope-and-master-denial';const scope=await call(enrollment,{action:'scope'});assert.equal(scope.status,200);assert.equal(scope.body.scope,'production');assert.match(scope.body.binding,/^[a-f0-9]{64}$/);
 assert.equal((await call(enrollment,{action:'create',characterSlug:slug})).status,401);group(stage);
 stage='new-device-pairing';const invite=await call(enrollment,{action:'create',characterSlug:slug},'Bearer '+master);assert.equal(invite.status,200);
 const proposed='ddv1_'+randomBytes(32).toString('base64url');
 const enrollBody={code:invite.body.code,character:slug,proposedDeviceToken:proposed,expectedScope:'production',expectedBinding:scope.body.binding};
 const enrolled=await call(enrollment,enrollBody);assert.equal(enrolled.status,200);assert.equal(enrolled.body.deviceToken,proposed);
 const device='Device '+proposed;const verified=await call(enrollment,{action:'verify',expectedScope:'production',expectedBinding:scope.body.binding},device);assert.equal(verified.status,200);assert.equal(verified.body.deviceId,enrolled.body.deviceId);group(stage);
 stage='wrong-binding-denied';assert.equal((await call(enrollment,{action:'revoke',expectedScope:'production',expectedBinding:'0'.repeat(64)},device)).status,409);
 assert.equal((await call(enrollment,{action:'verify',expectedScope:'preview'},device)).status,409);
 assert.ok(await authorizeDeviceToken(proposed));group(stage);
 stage='sync-original-api';const payload={schemaVersion:1,syncId:'synthetic-http-sync-1',addon:{version:'0.1.0',build:'12345',locale:'deDE'},sections:{character:{name:'Cole Dalton',classID:8,level:12,realm:'synthetic',capturedAt:now}},client:{transport:'dalton-sync-companion'}};
 const first=await call(sync,payload,device);if(first.status!==200){console.log(JSON.stringify({diagnostic:'sync-status',status:first.status,code:first.body?.code??null}));throw Error('sync unsuccessful')}
 assert.equal(first.body.acceptedSyncId,payload.syncId);assert.equal((await loadAddonSyncState(slug)).payload.syncId,payload.syncId);group(stage);
 stage='replay-and-sensitive-domain-denial';const replay=await call(sync,payload,device);assert.equal(replay.status,200);assert.equal(replay.body.duplicate,true);
 assert.equal((await call(sync,{...payload,sections:{...payload.sections,inventory:{}}},device)).status,400);group(stage);
 stage='revoke-and-replay-denial';const revoked=await call(enrollment,{action:'revoke',expectedScope:'production',expectedBinding:scope.body.binding},device);assert.equal(revoked.status,200);assert.equal(revoked.body.revoked,true);
 assert.equal((await call(sync,payload,device)).status,401);assert.equal((await call(enrollment,{action:'verify'},device)).status,401);
 assert.ok((await call(enrollment,enrollBody)).status!==200);assert.equal((await call(promote,{},device)).status,410);
 assert.equal((await loadAddonSyncState(slug)).payload.syncId,payload.syncId);group(stage);
}catch(e){failed=true;console.log(JSON.stringify({stage,errorType:e.name,line:e.stack?.match(/test-real-bridge-api\.mjs:(\d+):/)?.[1]??null}))}
finally{try{for(const db of owned){const a=adapter(db,'cleanup');const keys=await a.keys();if(keys.length)await cmd(db,['DEL',...keys]);assert.equal(await cmd(db,['DBSIZE']),0)}clean=owned.length===1}catch{failed=true}
 console.log(JSON.stringify({scope:'original bridge HTTP handlers with real scratch Redis, in-process request harness',candidate,passed,requests,clean,releaseAuthorized:false}));if(failed||!clean||passed!==6)process.exitCode=1}
