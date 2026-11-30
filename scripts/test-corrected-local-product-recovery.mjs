import {withLocalDumpVerifier} from './local-dump-verifier.mjs';
import {captureProductBackup,restoreProductBackup} from './product-recovery-policy.mjs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,writeFile,mkdir,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
const exec=promisify(execFile);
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
const candidate='819dc2fa103f7cae12983f80ee4df5e3d16856f5',slug='cole-dalton',day='2026-11-26',generatedAt=day+'T05:00:00.000Z';
const addonKey='dalton-dashboard:addon-sync:v1:production:'+slug,summaryKey='dalton-dashboard:addon-summary:v1:production:'+slug,indexKey='dalton-dashboard:history:daily:index:v1',lastKey='dalton-dashboard:history:daily:last:v1',knowledgePrefix='dalton-dashboard:live-knowledge:v1:production:';
const fixed=new Set([CHARACTER_KEY,CORE_COMPACT_KEY,VERSION_METADATA_KEY,REFRESH_LOCK_KEY,addonKey,summaryKey,indexKey,lastKey,knowledgePrefix+'version',knowledgePrefix+'records:v2','dalton-dashboard:history:daily:lock:'+day]);
const isAuth=k=>/^dalton-dashboard:addon-device:v1:production:(invite|token):[0-9a-f]{64}$/.test(k);
const allowed=k=>fixed.has(k)||isAuth(k);
// No outbound fetch: all application HTTP is intercepted below.
let owned=[],requests=0,passed=0,clean=false,failed=false,stage='provision';
const group=(name,detail={})=>{passed++;console.log(JSON.stringify({name,passed:true,...detail}))};
for(const name of Object.keys(process.env))if(/^(?:UPSTASH_|KV_|DALTON_|BLIZZARD_|FOREVERDB_|BLOB_|VERCEL)/.test(name))delete process.env[name];
function guard(args){
 const op=String(args[0]).toUpperCase();
 const keys=op==='EVAL'?args.slice(3,3+Number(args[2])):['DBSIZE','SCAN','TIME'].includes(op)?[]:['MGET','DEL','EXISTS'].includes(op)?args.slice(1):[args[1]];
 assert.ok(['GET','SET','MGET','HGET','HGETALL','HSET','HSETNX','TYPE','TTL','PTTL','PEXPIRETIME','EXISTS','DEL','DBSIZE','SCAN','DUMP','TIME','EVAL'].includes(op)&&keys.every(allowed),'unexpected command/key');
}
async function request(db,args,encoding){
 assert.ok(owned.includes(db)&&++requests<=1200);guard(args);
 const raw=async command=>JSON.parse((await exec('redis-cli',['-s',db.socket,'-2','-e','--json',...command.map(String)],{timeout:5000,maxBuffer:40*1024*1024})).stdout);
 try{
  let result;
  if(encoding==='base64'){
   const [op,key]=args;
   assert.ok(['GET','DUMP','HGETALL'].includes(op));
   const lua="local v=redis.call(ARGV[1],KEYS[1]); local function h(x) return (x:gsub('.',function(c) return string.format('%02x',string.byte(c)) end)) end; if type(v)=='table' then for i=1,#v do v[i]=h(v[i]) end; return v end; if not v then return false end; return h(v)";
   const hex=await raw(['EVAL',lua,1,key,op]);
   const base64=x=>Buffer.from(x,'hex').toString('base64');
   result=Array.isArray(hex)?hex.map(base64):hex===null?null:base64(hex);
  }else result=await raw(args);
  return Response.json({result});
 }catch{return Response.json({error:'local Redis command rejected'},{status:400})}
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
const blob=(id,root)=>({
 id,
 async paths(){const paths=[];async function walk(dir,prefix=''){for(const e of await readdir(dir,{withFileTypes:true})){assert.ok(!e.isSymbolicLink());const name=prefix+e.name;if(e.isDirectory())await walk(join(dir,e.name),name+'/');else{assert.ok(e.isFile());paths.push(name)}}}await walk(root);return paths.sort()},
 async read(path){assert.ok(/^history\/private\/v3\/daily\/[0-9/]+\/[a-f0-9]{64}\/daltons-full\.json\.gz$/.test(path));return readFile(join(root,path))},
 async putIfAbsent(path,bytes){assert.ok(/^history\/private\/v3\/daily\/[0-9/]+\/[a-f0-9]{64}\/daltons-full\.json\.gz$/.test(path));const file=join(root,path);await mkdir(dirname(file),{recursive:true,mode:0o700});await writeFile(file,bytes,{flag:'wx',mode:0o600})}
});
await withLocalDumpVerifier(async (sourceProcess,sourceSocket)=>withLocalDumpVerifier(async (targetProcess,targetSocket)=>withLocalDumpVerifier(async dumpVerifier=>{
const root=await mkdtemp(join(tmpdir(),'dalton-product-recovery-'));
try{
 const source={endpoint:'https://source.invalid',token:'synthetic-source-token',socket:sourceSocket},target={endpoint:'https://target.invalid',token:'synthetic-target-token',socket:targetSocket};owned.push(source,target);
 assert.notEqual(sourceSocket,targetSocket);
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
 stage='archive-and-index';const sourceDir=join(root,'source'),targetDir=join(root,'target');await mkdir(sourceDir);await mkdir(targetDir);
 const srcBlob=blob('store_SourceFixture',sourceDir),dstBlob=blob('store_TargetFixture',targetDir);
 const snapshot={snapshotAt:next.generatedAt,characters:{[slug]:Object.fromEntries(Object.keys(FOREVER_CHARACTER_ENDPOINTS).map(key=>[key,{status:200,ok:true,data:key==='profile'?{id:900001,name:'Cole',surname:'Dalton',level:12}:{id:900001,entries:[]}}]))}};
 const meta=await saveDailySnapshot(snapshot,day,{expectedRoster:[{slug,id:900001}],putImpl:async(path,body)=>{await srcBlob.putIfAbsent(path,Buffer.from(body));return {pathname:path,url:'https://sourcefixture.private.blob.vercel-storage.com/'+path}}});
 const lock=await acquireDailySnapshotLock(day);await registerDailySnapshot(meta,lock,{expectedRoster:actualRaw});await releaseDailySnapshotLock(day,lock);
 assert.equal((await getLastDailySnapshot()).sha256,meta.sha256);
 const version=await readCompactVersion();assert.equal(version.generatedAt,next.generatedAt);group(stage);
 stage='encrypted-capture';const policy=Object.fromEntries((await src.keys()).map(k=>[k,isAuth(k)?'quarantine':'restore']));
 assert.equal(Object.values(policy).filter(x=>x==='quarantine').length,2);
 const {bundle,expected}=await captureProductBackup({redis:src,blob:srcBlob,scope:'production',commit:candidate,freezeAttested:true});
 const key=randomBytes(32),recovered=openBackup(sealBackup(bundle,key),key,expected);
 const exportData={roster:JSON.parse(actualRaw),addonStates:[state],knowledgePairs:[],dailyRows:[meta],quarantineRecords:[],petMetadata:null,modernReceipt:receipt,legacyReceipt:null,date:day,scope:'production',modernProfileRaw:await cmd(source,['GET',CORE_COMPACT_KEY]),legacyProfileRaw:await cmd(source,['HGET',VERSION_METADATA_KEY,'characters'])};
 exportData.inventory=summarizeRestoreInventory(exportData);
 group(stage,{redisKeys:bundle.rows.length,blobs:bundle.blobs.length});
 stage='resume-product-restore';const args={bundle:recovered,expected,redis:dst,blob:dstBlob,approvedTarget:{redisId:dst.id,blobId:dstBlob.id},productionIds:['prod-redis-placeholder','prod-blob-placeholder'],readersClosed:true,writerCredentialsRevoked:true,dumpVerifier,scope:'production'};
 let count=0;await assert.rejects(restoreProductBackup({...args,onProgress:async()=>{if(++count===3)throw Error('interrupted fixture')}}));
 const restore=await restoreProductBackup(args);assert.equal(restore.quarantined,2);
 group(stage,{restored:restore.redisVerified,quarantined:restore.quarantined});
 stage='relocate-and-read';const relocation=await planArchiveRelocation({bundle:exportData,independentInventory:exportData.inventory,sourceStoreId:srcBlob.id,targetStoreId:dstBlob.id,productionStoreIds:['store_ProductionFixture'],sourcePaths:await srcBlob.paths(),targetPaths:await dstBlob.paths(),sourceRead:async hash=>hash===meta.sha256?srcBlob.read(meta.pathname):null,targetRead:async p=>dstBlob.read(p)});
 assert.ok(!Object.hasOwn(relocation,'pointerCommands')&&!Object.hasOwn(relocation,'indexCommands')&&!relocation.activationAuthorized);
 bind(target);assert.equal((await loadPublishedCharacters()).data.generatedAt,next.generatedAt);
 assert.deepEqual(await readCompactVersion(),version);assert.equal((await loadAddonSyncState(slug)).payload.syncId,payload.syncId);
 assert.equal((await loadPublicAddonSyncStates([slug]))[slug].syncId,payload.syncId);
 const restoredMeta=await getLastDailySnapshot();
 assert.equal(restoredMeta.url,meta.url); // no automatic mutation of the restored pointer
 const projected=relocation.bundle.dailyRows[0];assert.equal(projected.url,relocation.copies[0].targetUrl);
 await verifyDailySnapshotBytes(projected,await dstBlob.read(meta.pathname));
 group(stage,{originalPointerPreserved:true,projectionReadback:true});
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
 console.log(JSON.stringify({scope:'exact candidate local Redis source/target + independent DUMP verifier + separate filesystem archives, no provider',candidate,passed,requests,clean,releaseAuthorized:false}));if(failed||!clean||passed!==7)process.exitCode=1;await rm(root,{recursive:true,force:true})}

})));
