import {withLocalDumpVerifier} from './local-dump-verifier.mjs';
import assert from 'node:assert/strict';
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
const isAuth=k=>/^dalton-dashboard:addon-device:v1:production:(invite|token):[0-9a-f]{64}$/.test(k);
const allowed=k=>fixed.has(k)||isAuth(k);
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
 return originalFetch(db.endpoint,{method:'POST',headers:{Authorization:'Bearer '+db.token,'Content-Type':'application/json',...(encoding?{'Upstash-Encoding':encoding}:{})},body:JSON.stringify(args),redirect:'error',signal:AbortSignal.timeout(7000)});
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
await withLocalDumpVerifier(async dumpVerifier=>{
try{
 const source=await provision();owned.push(source);const target=await provision();assert.notEqual(source.endpoint,target.endpoint);owned.push(target);
 const src=adapter(source,'scratch-source'),dst=adapter(target,'scratch-target');
 assert.deepEqual(await src.keys(),[]);assert.deepEqual(await dst.keys(),[]);
 bind(source);stage='seed-product';
 const roster={generatedAt,characters:[{slug,blizzardCharacterId:900001,name:'Synthetic QA',level:12}]};
 const raw=JSON.stringify(roster);await cmd(source,['SET',CHARACTER_KEY,raw]);
 await cmd(source,['SET',CORE_COMPACT_KEY,JSON.stringify({characters:{generatedAt,slugs:[slug]}})]);
 await cmd(source,['HSET',VERSION_METADATA_KEY,'characters',JSON.stringify({generatedAt,slugs:[slug]}),'pet','null']);
 const token=await acquireRefreshLock();assert.ok(token);
 const next={...roster,generatedAt:new Date(Date.parse(generatedAt)+1000).toISOString()};
 const receipt={date:day,source:'daily',generatedAt:next.generatedAt,roster:[{slug,id:900001}],success:1,total:1,persisted:true};
 const actualRaw=await saveCharacters(next,token,{expectedRoster:raw,dailyReceipt:receipt});
 const payload={syncId:'synthetic-sync-1',sections:{},addon:{version:'fixture'}};
 const state=await saveAddonSyncState(slug,payload,{lockToken:token,expectedRoster:actualRaw,expectedState:null});
 await releaseRefreshLock(token);
 const oldInvite=await createDeviceEnrollment(slug);
 const oldToken='ddv1_'+randomBytes(32).toString('base64url');
 await redeemDeviceEnrollment(oldInvite.code,{expectedCharacter:slug,proposedDeviceToken:oldToken});
 assert.ok(await authorizeDeviceToken(oldToken));group(stage);
 stage='archive-and-index';const sourceBlobs=new Map(),targetBlobs=new Map();
 const srcBlob=blob('store_SourceFixture',sourceBlobs),dstBlob=blob('store_TargetFixture',targetBlobs);
 const snapshot={snapshotAt:next.generatedAt,characters:{[slug]:Object.fromEntries(Object.keys(FOREVER_CHARACTER_ENDPOINTS).map(key=>[key,{status:200,ok:true,data:key==='profile'?{id:900001,name:'Cole',surname:'Dalton',level:12}:{id:900001,entries:[]}}]))}};
 const meta=await saveDailySnapshot(snapshot,day,{expectedRoster:[{slug,id:900001}],putImpl:async(path,body)=>{sourceBlobs.set(path,Buffer.from(body));return {pathname:path,url:'https://sourcefixture.private.blob.vercel-storage.com/'+path}}});
 const lock=await acquireDailySnapshotLock(day);await registerDailySnapshot(meta,lock,{expectedRoster:actualRaw});await releaseDailySnapshotLock(day,lock);
 assert.equal((await getLastDailySnapshot()).sha256,meta.sha256);
 const version=await readCompactVersion();assert.equal(version.generatedAt,next.generatedAt);group(stage);
 stage='encrypted-capture';const policy=Object.fromEntries((await src.keys()).map(k=>[k,isAuth(k)?'quarantine':'restore']));
 assert.equal(Object.values(policy).filter(x=>x==='quarantine').length,2);
 const {bundle,expected}=await captureBackup({redis:src,blob:srcBlob,policy,commit:candidate,freezeAttested:true});
 const key=randomBytes(32),recovered=openBackup(sealBackup(bundle,key),key,expected);
 const exportData={roster:JSON.parse(actualRaw),addonStates:[state],knowledgePairs:[],dailyRows:[meta],quarantineRecords:[],petMetadata:null,modernReceipt:receipt,legacyReceipt:null,date:day,scope:'production',modernProfileRaw:await cmd(source,['GET',CORE_COMPACT_KEY]),legacyProfileRaw:await cmd(source,['HGET',VERSION_METADATA_KEY,'characters'])};
 exportData.inventory=summarizeRestoreInventory(exportData);
 group(stage,{redisKeys:bundle.rows.length,blobs:bundle.blobs.length});
 stage='resume-product-restore';const args={bundle:recovered,expected,redis:dst,blob:dstBlob,approvedTarget:{redisId:dst.id,blobId:dstBlob.id},productionIds:['prod-redis-placeholder','prod-blob-placeholder'],readersClosed:true,writerCredentialsRevoked:true,dumpVerifier};
 let count=0;await assert.rejects(restoreBackup({...args,onProgress:async()=>{if(++count===3)throw Error('interrupted fixture')}}));
 const restore=await restoreBackup(args);assert.equal(restore.quarantined,2);
 group(stage,{restored:restore.redisVerified,quarantined:restore.quarantined});
 stage='relocate-and-read';const relocation=await planArchiveRelocation({bundle:exportData,independentInventory:exportData.inventory,sourceStoreId:srcBlob.id,targetStoreId:dstBlob.id,productionStoreIds:['store_ProductionFixture'],sourceRead:async hash=>hash===meta.sha256?sourceBlobs.get(meta.pathname):null,targetRead:async p=>targetBlobs.get(p)});
 for(const command of [...relocation.indexCommands,...relocation.pointerCommands])await cmd(target,command);
 bind(target);assert.equal((await loadPublishedCharacters()).data.generatedAt,next.generatedAt);
 assert.deepEqual(await readCompactVersion(),version);assert.equal((await loadAddonSyncState(slug)).payload.syncId,payload.syncId);
 assert.equal((await loadPublicAddonSyncStates([slug]))[slug].syncId,payload.syncId);
 const restoredMeta=await getLastDailySnapshot();assert.equal(restoredMeta.url,relocation.copies[0].targetUrl);await verifyDailySnapshotBytes(restoredMeta,targetBlobs.get(meta.pathname));group(stage);
 stage='old-auth-denied-new-enrollment';assert.equal(await authorizeDeviceToken(oldToken),null);
 await assert.rejects(redeemDeviceEnrollment(oldInvite.code,{expectedCharacter:slug,proposedDeviceToken:oldToken}));
 const fresh=await createDeviceEnrollment(slug),freshToken='ddv1_'+randomBytes(32).toString('base64url');
 await redeemDeviceEnrollment(fresh.code,{expectedCharacter:slug,proposedDeviceToken:freshToken});assert.ok(await authorizeDeviceToken(freshToken));assert.equal(await authorizeDeviceToken(oldToken),null);assert.equal(await revokeDeviceToken(freshToken),true);assert.equal(await authorizeDeviceToken(freshToken),null);group(stage);
 stage='monotonic-follow-writer';const lock2=await acquireRefreshLock(),base=await loadCharactersForWrite();
 await assert.rejects(saveCharacters(roster,lock2,{expectedRoster:base.raw}));
 const newer={...base.data,generatedAt:new Date(Date.parse(next.generatedAt)+1000).toISOString()};
 await saveCharacters(newer,lock2,{expectedRoster:base.raw});await releaseRefreshLock(lock2);
 assert.equal((await loadPublishedCharacters()).data.generatedAt,newer.generatedAt);assert.equal((await readCompactVersion()).generatedAt,newer.generatedAt);
 bind(source);assert.equal((await loadPublishedCharacters()).data.generatedAt,next.generatedAt);assert.ok(await authorizeDeviceToken(oldToken));group(stage);
}catch(e){failed=true;console.log(JSON.stringify({stage,errorType:e.name,line:e.stack?.match(/test-product-recovery\.mjs:(\d+):/)?.[1]??null}))}
finally{try{for(const db of owned){const a=adapter(db,'cleanup');const keys=await a.keys();if(keys.length)await cmd(db,['DEL',...keys]);assert.equal(await cmd(db,['DBSIZE']),0)}clean=owned.length===2}catch{failed=true}
 console.log(JSON.stringify({scope:'candidate product recovery real Redis and local archive adapter',candidate,passed,requests,clean,releaseAuthorized:false}));if(failed||!clean||passed!==7)process.exitCode=1}

});
