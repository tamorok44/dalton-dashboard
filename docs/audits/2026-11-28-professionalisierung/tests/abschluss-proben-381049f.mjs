import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {access,copyFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';

const [tree,historical]=process.argv.slice(2).map(path=>resolve(path));
const expected='381049f7eb189bddf5057a8d085bde32b1232889';
const commands=process.env;
const hash=value=>createHash('sha256').update(value).digest('hex');
const app=(file,root=tree)=>import(pathToFileURL(join(root,file)).href);
const fixture=await mkdtemp(join(tmpdir(),'dalton-abnahme-381049f-'));
const servers=[];
const report=(id,fields)=>console.log(JSON.stringify({id,commit:expected,...fields}));
const current=spawnSync('git',['-C',tree,'rev-parse','HEAD'],{encoding:'utf8'});
assert.equal(current.status,0);
assert.equal(current.stdout.trim(),expected);
const old=spawnSync('git',['-C',historical,'rev-parse','HEAD'],{encoding:'utf8'});
assert.equal(old.status,0);
const legacyCommit=old.stdout.trim();
assert.equal(legacyCommit,'5a577232d4a07ef8cc032e100fccaed97d77c93d');

async function startRedis(label, backup=null){
  const directory=await mkdtemp(join(fixture,label+'-'));
  const socket=join(directory,'r.sock');
  if(backup)await copyFile(backup,join(directory,'copy.rdb'));
  const process=spawn(commands.AUDIT_REDIS_SERVER??'redis-server',[
    '--port','0','--unixsocket',socket,'--unixsocketperm','700','--protected-mode','yes',
    '--save','','--appendonly','no','--dir',directory,'--dbfilename','copy.rdb'
  ],{stdio:'ignore'});
  const closed=once(process,'close');
  servers.push({process,closed});
  const execute=(...args)=>{
    const response=spawnSync(commands.AUDIT_REDIS_CLI??'redis-cli',['-s',socket,'-2','-e','--json',...args.map(String)],{encoding:'utf8',timeout:4000});
    if(response.error||response.status!==0)throw Error(response.error?.message||response.stdout.trim()||response.stderr.trim());
    return JSON.parse(response.stdout);
  };
  for(let i=0;i<150;i++){
    if(process.exitCode!==null)throw Error('Redis did not start');
    try{await access(socket);assert.equal(execute('PING'),'PONG');return {execute,backup:join(directory,'copy.rdb')};}catch{await delay(15);}
  }
  throw Error('Redis UNIX socket unavailable');
}

const day='2026-11-29';
const prevAt=day+'T04:00:00.000Z',nextAt=day+'T04:00:00.001Z',higherAt=day+'T04:00:00.002Z';
const scope='production';
const rosterKey='dalton-dashboard:characters:v1';
const coreKey='dalton-dashboard:core:compact:v2:production';
const v1Key='dalton-dashboard:data-version:meta:v1';
const daily='dalton-dashboard:history:daily:index:v1';
const dailyLegacy='dalton-dashboard:history:daily:last:v1';
const receiptRoster=[{slug:'qa-one',id:12045}];
const roster={generatedAt:prevAt,characters:[{slug:'qa-one',name:'QA One',classId:3,level:12,blizzardCharacterId:12045}]};
const receipt={source:'daily',date:day,generatedAt:prevAt,persisted:true,success:1,total:1,roster:receiptRoster};
const coreMeta=generatedAt=>({characters:{generatedAt,slugs:['qa-one']}});
const tokenExpiry=Date.now()+300000;
const legacyTypeKey='qa:typed-legacy';
const durablePermitKey='qa:ephemeral-control';
const rawFixture='{"value": "  bytes  "}';
const qKey='qa:quarantine-records';
const qField='raw:fixture';

for(const key of Object.keys(process.env))if(/^(VERCEL_|BLOB_|DALTON_|KV_REST_|UPSTASH_|FOREVERDB_|BLIZZARD_|CRON_SECRET$)/.test(key))delete process.env[key];
const url='https://redis-abnahme-381049f.invalid';
Object.assign(process.env,{VERCEL_ENV:scope,KV_REST_API_URL:url,KV_REST_API_TOKEN:'fictional-test-only',CRON_SECRET:'fixture-cron-only'});
const abortFetch=globalThis.fetch;
let active;
globalThis.fetch=async (target,opts)=>{
  assert.equal(String(target),url,'external request rejected');
  try{return Response.json({result:active.execute(...JSON.parse(opts.body))});}catch(error){return Response.json({error:String(error)});}
};
const response=()=>({code:0,value:null,setHeader(){},status(code){this.code=code;return this;},json(value){this.value=value;}});

try{
  const source=await startRedis('source'); active=source;
  const cmd=source.execute;
  const {archivePath}=await app('scripts/daily-snapshot-store.mjs');
  const {rosterKey:hashRoster}=await app('scripts/daily-roster.mjs');
  const {registerDailySnapshot,acquireDailySnapshotLock,releaseDailySnapshotLock}=await app('scripts/history-store.mjs');
  cmd('SET',rosterKey,JSON.stringify(roster));
  cmd('SET',coreKey,JSON.stringify(coreMeta(nextAt)));
  cmd('SET',durablePermitKey,'fixture-expiring','PXAT',tokenExpiry);
  cmd('RPUSH',legacyTypeKey,'legacy-left','legacy-right');
  cmd('HSET',qKey,qField,rawFixture);
  // Redis records and the registered private reference agree internally.
  // The synthetic provider has no object for this reference after restore.
  const pathname=archivePath(day,receiptRoster);
  const meta={date:day,archiveStatus:'private',url:'https://fixture.private.blob.vercel-storage.com/'+pathname,
    pathname,roster:receiptRoster,rosterKey:hashRoster(receiptRoster),characters:1,sha256:hash('fixture-archive'),
    quality:{status:'complete',identity:'roster_id_and_slug'},refresh:receipt};
  const lock=await acquireDailySnapshotLock(day);
  assert.ok(lock);
  await registerDailySnapshot(meta,lock);
  await releaseDailySnapshotLock(day,lock);
  assert.equal(cmd('ACL','SETUSER','restore-fixture-reader','on','resetkeys','~qa:*','+@read'), 'OK');
  assert.equal(cmd('SAVE'),'OK');
  const clone=await startRedis('clone',source.backup); active=clone;
  function physical(instance){
    const read=instance.execute;
    return read('KEYS','*').sort().map(key=>{
      const type=read('TYPE',key);
      let value;
      if(type==='string')value=read('GET',key);
      else if(type==='hash')value=Object.fromEntries(read('HKEYS',key).sort().map(field=>[field,read('HGET',key,field)]));
      else {assert.equal(type,'list');value=read('LRANGE',key,0,-1);}
      return {key,type,expiresAt:read('PEXPIRETIME',key),value};
    });
  }
  assert.deepEqual(physical(clone),physical(source));
  assert.equal(clone.execute('PEXPIRETIME',durablePermitKey),tokenExpiry);
  assert.equal(clone.execute('ACL','GETUSER','restore-fixture-reader'),null);
  report('RDB-TYP-BYTES-ABLAUF',{restoredKeys:physical(clone).length,typesAndBytes:true,absoluteExpirationMatched:true,aclIsSeparate:true});

  const {loadCharactersForWrite,saveCharacters,acquireRefreshLock,releaseRefreshLock}=await app('scripts/character-store.mjs');
  const {default:characters}=await app('api/characters.js');
  const {default:dataVersion}=await app('api/data-version.js');
  const seenCharacters=response(),seenVersion=response();
  await characters({method:'GET',query:{}},seenCharacters);
  await dataVersion({method:'GET'},seenVersion);
  assert.equal(seenCharacters.code,200);
  assert.equal(seenVersion.code,200);
  assert.equal(seenCharacters.value.data.generatedAt,prevAt);
  assert.equal(seenVersion.value.generatedAt,nextAt);
  const before=(await loadCharactersForWrite()).raw;
  const proposed={...roster,generatedAt:higherAt};
  const writer=await acquireRefreshLock();
  try{await assert.rejects(saveCharacters(proposed,writer,{expectedRoster:before}),/PROFILE_METADATA_CONFLICT/);}
  finally{await releaseRefreshLock(writer);}
  assert.equal(clone.execute('GET',rosterKey),before);
  report('TEILRESTORE-LESER-WRITER',{profiles:seenCharacters.value.data.generatedAt,version:seenVersion.value.generatedAt,
    writerFenced:true,originalRosterPreserved:true});

  const {createDailySnapshotHandler}=await app('api/daily-snapshot.js');
  let requestedBlob=0,requestedFetch=0;
  const handler=createDailySnapshotHandler({configured:()=>true,blizzardApiConfigured:()=>true,dailySnapshotStoreConfigured:()=>true,
    berlinClock:()=>({date:day,hour:5,minute:37}),recoverDailySnapshot:async()=>{requestedBlob++;return null;},
    fetchForeverSnapshot:async()=>{requestedFetch++;throw Error('synthetic archive unavailable');}});
  const dailyResponse=response();
  await handler({method:'GET',headers:{authorization:'Bearer fixture-cron-only'}},dailyResponse);
  assert.equal(dailyResponse.code,200);
  assert.equal(dailyResponse.value.reason,'already_completed');
  assert.equal(requestedBlob,0);
  assert.equal(requestedFetch,0);
  assert.equal(clone.execute('HGET',daily,day),source.execute('HGET',daily,day));
  report('ARCHIV-BELEG-OHNE-OBJEKT',{expectedObjectExists:false,reportedHttp:dailyResponse.code,reportedReason:dailyResponse.value.reason,
    privateArchiveReads:requestedBlob,rawProfileFetches:requestedFetch});

  const {buildLegacyReadProjection}=await app('scripts/storage-rollback-projection.mjs');
  const exportPacket={roster:JSON.parse(source.execute('GET',rosterKey)),addonStates:[],knowledgePairs:[],
    dailyRows:[JSON.parse(source.execute('HGET',daily,day))],quarantineRecords:[],petMetadata:null,modernReceipt:null,legacyReceipt:null,date:day,scope};
  function canonical(value){
    if(Array.isArray(value))return value.map(canonical);
    if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));
    return value;
  }
  const digest=value=>hash(JSON.stringify(canonical(value)));
  const inventory=()=>({rosterSha256:digest(JSON.parse(source.execute('GET',rosterKey))),projectionInputs:{scope,date:day,petMetadataSha256:hash('null'),
    modernReceiptSha256:hash('null'),legacyReceiptSha256:hash('null')},addons:[],knowledge:[],quarantine:[],days:[{date:day,sha256:digest(JSON.parse(source.execute('HGET',daily,day)))}]});
  const independent=inventory();
  assert.throws(()=>buildLegacyReadProjection({...exportPacket,dailyRows:[],inventory:independent}),/Inventurdifferenz/);
  const derived=buildLegacyReadProjection({...exportPacket,inventory:independent});
  assert.equal(derived.manifest.inventoryVerified,true);
  assert.equal(derived.manifest.completeForLegacyReaders,true);
  const legacy=await startRedis('legacy'); active=legacy;
  for(const command of derived.commands)legacy.execute(...command);
  const {loadCharacters}=await app('scripts/character-store.mjs',historical);
  const {getDailySnapshot}=await app('scripts/history-store.mjs',historical);
  assert.equal((await loadCharacters()).data.generatedAt,prevAt);
  assert.equal((await getDailySnapshot(day)).date,day);
  assert.equal(legacy.execute('GET',coreKey),null);
  assert.equal(JSON.parse(source.execute('GET',coreKey)).characters.generatedAt,nextAt);
  assert.equal(JSON.parse(legacy.execute('HGET',v1Key,'characters')).generatedAt,prevAt);
  assert.equal(JSON.parse(legacy.execute('GET',dailyLegacy)).url,meta.url);
  report('PROJEKTIONSUMFANG-KOMPAKTGENERATION',{historicalReaderCommit:legacyCommit,projectionManifest:derived.manifest,
    sourceCompactGeneration:nextAt,oldReaderGeneration:prevAt,omittedDailyRowRejected:true,sourceBytesIntact:true});

  // The operator test restores a consistent pair in the disposable clone.
  active=clone;
  const matching={...roster,generatedAt:nextAt};
  assert.equal(clone.execute('SET',rosterKey,JSON.stringify(matching)),'OK');
  const resumeToken=await acquireRefreshLock();
  try{await saveCharacters(proposed,resumeToken,{expectedRoster:JSON.stringify(matching)});}
  finally{await releaseRefreshLock(resumeToken);}
  const afterCharacters=response(),afterVersion=response();
  await characters({method:'GET',query:{}},afterCharacters);
  await dataVersion({method:'GET'},afterVersion);
  assert.equal(afterCharacters.code,200);assert.equal(afterVersion.code,200);
  assert.equal(afterCharacters.value.data.generatedAt,higherAt);
  assert.equal(afterVersion.value.generatedAt,higherAt);
  report('KONSISTENTER-RESTORE-FOLGEWRITER',{agreedGeneration:higherAt,atomicWriterSucceeded:true});
}finally{
  globalThis.fetch=abortFetch;
  for(const {process,closed} of servers.reverse()){
    if(process.exitCode===null&&process.signalCode===null)process.kill('SIGTERM');
    await closed;
  }
  await rm(fixture,{recursive:true,force:true});
}
