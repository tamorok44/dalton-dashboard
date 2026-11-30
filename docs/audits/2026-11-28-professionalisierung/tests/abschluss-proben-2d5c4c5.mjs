import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {access,copyFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';

const [tree,historical]=process.argv.slice(2).map(path=>resolve(path));
const expected=process.env.AUDIT_EXPECT_REV??'2d5c4c504c5ee804131b450dc259e275df15ba96';
const commands=process.env;
const hash=value=>createHash('sha256').update(value).digest('hex');
const app=(file,root=tree)=>import(pathToFileURL(join(root,file)).href);
const fixture=await mkdtemp(join(tmpdir(),'dalton-review-9151535-'));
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
Object.assign(process.env,{VERCEL_ENV:scope,KV_REST_API_URL:url,KV_REST_API_TOKEN:'fictional-test-only',CRON_SECRET:'fixture-cron-only',DALTON_PRIVATE_ARCHIVE_TOKEN:'fictional-archive-only'});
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
  const {saveDailySnapshot,recoverDailySnapshot}=await app('scripts/daily-snapshot-store.mjs');
  const {registerDailySnapshot,acquireDailySnapshotLock,releaseDailySnapshotLock}=await app('scripts/history-store.mjs');
  cmd('SET',rosterKey,JSON.stringify(roster));
  cmd('SET',coreKey,JSON.stringify(coreMeta(nextAt)));
  cmd('SET',durablePermitKey,'fixture-expiring','PXAT',tokenExpiry);
  cmd('RPUSH',legacyTypeKey,'legacy-left','legacy-right');
  cmd('HSET',qKey,qField,rawFixture);
  const archivedProfiles={snapshotAt:prevAt,characters:{'qa-one':{profile:{ok:true,status:200,data:{id:12045,name:'QA',surname:'One',level:12}}}}};
  let archiveBytes,archiveBlob;
  const indexProof=await saveDailySnapshot(archivedProfiles,day,{expectedRoster:receiptRoster,putImpl:async (pathname,bytes,options)=>{
    assert.equal(options.access,'private');
    assert.equal(options.allowOverwrite,false);
    archiveBytes=Buffer.from(bytes);
    archiveBlob={pathname,url:'https://fixture.private.blob.vercel-storage.com/'+pathname};
    return archiveBlob;
  }});
  const meta={...indexProof,refresh:receipt};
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
  assert.equal(seenCharacters.code,503);
  assert.equal(Object.hasOwn(seenCharacters.value,'data'),false);
  assert.equal(seenVersion.code,200);
  assert.equal(seenVersion.value.generatedAt,nextAt);
  for(const [type,restore] of [
    ['missingRoster',()=>clone.execute('DEL',rosterKey)],
    ['differentSlugs',()=>clone.execute('MSET',rosterKey,JSON.stringify(roster),coreKey,JSON.stringify({
      characters:{generatedAt:prevAt,slugs:['another-fixture']}
    }))]
  ]){
    restore();
    const publicResponse=response();
    await characters({method:'GET',query:{}},publicResponse);
    assert.equal(publicResponse.code,503,type);
    assert.equal(Object.hasOwn(publicResponse.value,'data'),false,type);
    clone.execute('MSET',rosterKey,JSON.stringify(roster),coreKey,JSON.stringify(coreMeta(nextAt)));
  }
  const before=(await loadCharactersForWrite()).raw;
  const proposed={...roster,generatedAt:higherAt};
  const writer=await acquireRefreshLock();
  try{await assert.rejects(saveCharacters(proposed,writer,{expectedRoster:before}),/PROFILE_METADATA_CONFLICT/);}
  finally{await releaseRefreshLock(writer);}
  assert.equal(clone.execute('GET',rosterKey),before);
  report('TEILRESTORE-LESER-WRITER',{charactersHttp:seenCharacters.code,currentVersionHint:seenVersion.value.generatedAt,
    olderRosterDenied:true,missingRosterDenied:true,wrongSlugsDenied:true,writerFenced:true,originalRosterPreserved:true});

  const unknownCompact=await startRedis('unknown-compact');active=unknownCompact;
  unknownCompact.execute('SET',rosterKey,JSON.stringify(roster));
  const readBoth=async()=>{
    const currentProfiles=response(),currentVersion=response();
    await characters({method:'GET',query:{}},currentProfiles);
    await dataVersion({method:'GET'},currentVersion);
    return {charactersHttp:currentProfiles.code,charactersGeneration:currentProfiles.value?.data?.generatedAt??null,
      dataVersionHttp:currentVersion.code,dataVersionGeneration:currentVersion.value?.generatedAt??null};
  };
  const unversionedHistorical=await readBoth();
  assert.equal(unversionedHistorical.charactersHttp,200);
  assert.equal(unversionedHistorical.charactersGeneration,prevAt);
  assert.equal(unversionedHistorical.dataVersionGeneration,prevAt);
  unknownCompact.execute('HSET',coreKey,'characters',JSON.stringify(coreMeta(nextAt).characters));
  const wrongCompactType=await readBoth();
  unknownCompact.execute('DEL',coreKey);
  unknownCompact.execute('HSET',v1Key,'characters',JSON.stringify(coreMeta(nextAt).characters));
  const legacyAhead=await readBoth();
  assert.equal(wrongCompactType.charactersHttp,503);
  assert.equal(wrongCompactType.charactersGeneration,null);
  assert.equal(legacyAhead.charactersHttp,503);
  assert.equal(legacyAhead.charactersGeneration,null);
  unknownCompact.execute('HSET',v1Key,'characters',JSON.stringify(coreMeta(prevAt).characters));
  const matchingLegacy=await readBoth();
  assert.equal(matchingLegacy.charactersHttp,200);
  assert.equal(matchingLegacy.charactersGeneration,prevAt);
  assert.equal(matchingLegacy.dataVersionGeneration,prevAt);
  report('CANDIDATE-PUBLIC-LEGACY-FALLBACK',{unversionedHistorical,wrongCompactType,legacyAhead,matchingLegacy});
  active=clone;

  const {createDailySnapshotHandler}=await app('api/daily-snapshot.js');
  let requestedBlob=0,requestedFetch=0,archiveMode='missing',dailyProof=receipt;
  const actualArchiveRead=async (date,options)=>recoverDailySnapshot(date,{...options,getImpl:async(path,providerOptions)=>{
    requestedBlob++;
    assert.equal(path,indexProof.pathname);
    assert.equal(providerOptions.access,'private');
    assert.equal(providerOptions.useCache,false);
    if(archiveMode==='denied')throw Error('synthetic role denial');
    if(archiveMode==='missing')return null;
    const changed=structuredClone(archivedProfiles);
    changed.characters['qa-one'].profile.data.level++;
    const bytes=archiveMode==='different'?gzipSync(JSON.stringify(changed)):archiveMode==='unreadable'?Buffer.from('bad gzip'):archiveBytes;
    return {statusCode:200,blob:archiveBlob,stream:new Response(bytes).body};
  }});
  const handler=createDailySnapshotHandler({configured:()=>true,blizzardApiConfigured:()=>true,dailySnapshotStoreConfigured:()=>true,
    berlinClock:()=>({date:day,hour:5,minute:37}),recoverDailySnapshot:actualArchiveRead,ensurePetRuleState:async()=>({}),
    loadDailyProfileReceipt:async()=>dailyProof,refreshDailyCharacters:async()=>dailyProof,
    fetchForeverSnapshot:async()=>{requestedFetch++;throw Error('unexpected game data attempt');}});
  const runDaily=async mode=>{
    archiveMode=mode;
    const beforeReads=requestedBlob;
    const dailyResponse=response();
    await handler({method:'GET',headers:{authorization:'Bearer fixture-cron-only'}},dailyResponse);
    assert.equal(requestedBlob-beforeReads,1);
    return {http:dailyResponse.code,reason:dailyResponse.value.reason};
  };
  const archiveCases={};
  for(const mode of ['missing','different','unreadable','denied','matching']){
    archiveCases[mode]=await runDaily(mode);
    assert.deepEqual(archiveCases[mode],mode==='matching'?{http:200,reason:'already_completed'}:{http:503,reason:'indexed_archive_unverified'});
    assert.deepEqual(JSON.parse(clone.execute('HGET',daily,day)),JSON.parse(source.execute('HGET',daily,day)));
  }
  assert.equal(requestedFetch,0);
  report('A381-01',{archiveCases,indexUnchanged:true,archiveReadRequests:requestedBlob,rawProfileFetches:requestedFetch});

  // Confirm a verified archive remains attached to the day even if its receipt needs remediation.
  const noReceipt={...meta};delete noReceipt.refresh;
  clone.execute('HSET',daily,day,JSON.stringify(noReceipt));
  dailyProof={pending:true,reason:'refresh_lock_unavailable',persisted:false};
  const retry=await runDaily('matching');
  const afterRetry=JSON.parse(clone.execute('HGET',daily,day));
  assert.equal(retry.http,503);
  assert.deepEqual(afterRetry,noReceipt);
  report('FOLLOWUP-PENDING-ARCHIVE',{http:retry.http,statusAfter:afterRetry.archiveStatus,shaStillBound:afterRetry.sha256===indexProof.sha256,
    retainedReference:afterRetry.previousArchives?.some(row=>row.sha256===indexProof.sha256)??false,rawProfileFetches:requestedFetch});

  // Preserve the existing valid index before the independent stale-generation test.
  clone.execute('HSET',daily,day,JSON.stringify({...meta,refresh:{...receipt,generatedAt:nextAt}}));
  const staleReceipt=await runDaily('matching');
  assert.equal(staleReceipt.http,503);
  assert.equal(JSON.parse(clone.execute('HGET',daily,day)).refresh.generatedAt,nextAt);
  report('FOLLOWUP-RECEIPT-AHEAD',{http:staleReceipt.http,reason:staleReceipt.reason,receiptGeneration:nextAt,restoredRosterGeneration:prevAt});

  // In a real handler request, simulate a supported writer changing the raw
  // Roster between the private read and the index commit. The HSET must still
  // compare the byte-exact Roster used by the verified receipt.
  clone.execute('HSET',daily,day,JSON.stringify(meta));
  const beforeRace=clone.execute('HGETALL',daily);
  const racing=createDailySnapshotHandler({configured:()=>true,blizzardApiConfigured:()=>true,dailySnapshotStoreConfigured:()=>true,
    berlinClock:()=>({date:day,hour:5,minute:37}),
    recoverDailySnapshot:async(date,options)=>{
      assert.equal(date,day);
      await actualArchiveRead(date,options);
      clone.execute('SET',rosterKey,JSON.stringify({...roster,generatedAt:nextAt}));
      return indexProof;
    }});
  const raceResponse=response();
  await racing({method:'GET',headers:{authorization:'Bearer fixture-cron-only'}},raceResponse);
  assert.equal(raceResponse.code,503);
  assert.deepEqual(clone.execute('HGETALL',daily),beforeRace);
  const recoveredRace=await runDaily('matching');
  assert.deepEqual(recoveredRace,{http:200,reason:'already_completed'});
  clone.execute('SET',rosterKey,JSON.stringify(roster));
  report('CANDIDATE-DAILY-ROSTER-CAS',{http:raceResponse.code,indexAndPointerUnchanged:true,
    olderReceiptStillMatchesAfterLaterCharacterWrite:recoveredRace.http});

  const wrongQuality={...meta,quality:{...meta.quality,status:'complete',successful:meta.endpoints}};
  assert.equal(meta.quality.status,'partial');
  clone.execute('HSET',daily,day,JSON.stringify(wrongQuality));
  const wrongQualityResult=await runDaily('matching');
  const qualityPersisted=JSON.parse(clone.execute('HGET',daily,day)).quality;
  assert.deepEqual(wrongQualityResult,{http:200,reason:'already_completed'});
  assert.deepEqual(qualityPersisted,meta.quality);
  report('FOLLOWUP-INDEX-QUALITY',{trueBlobQuality:meta.quality.status,indexClaim:qualityPersisted.status,http:wrongQualityResult.http});

  const fresh=await startRedis('fresh');active=fresh;
  fresh.execute('MSET',rosterKey,JSON.stringify(roster),coreKey,JSON.stringify({...coreMeta(prevAt),dailyReceipt:receipt}));
  let putAttempts=0,archiveReads=0,providerMode='missing',uploadedCopy,uploadedPointer;
  const changedProfile=structuredClone(archivedProfiles);
  changedProfile.characters['qa-one'].profile.data.level++;
  const freshlyMissingHandler=createDailySnapshotHandler({configured:()=>true,blizzardApiConfigured:()=>true,dailySnapshotStoreConfigured:()=>true,
    berlinClock:()=>({date:day,hour:5,minute:37}),ensurePetRuleState:async()=>({}),
    recoverDailySnapshot:async(date,options)=>recoverDailySnapshot(date,{...options,getImpl:async()=>{
      archiveReads++;
      if(!uploadedCopy||providerMode==='missing')return null;
      const served=providerMode==='changed'?gzipSync(JSON.stringify(changedProfile)):uploadedCopy;
      return {statusCode:200,blob:uploadedPointer,stream:new Response(served).body};
    }}),
    saveDailySnapshot:async(snapshot,date,options)=>saveDailySnapshot(snapshot,date,{...options,putImpl:async(path,bytes,opts)=>{
      assert.equal(opts.access,'private');
      putAttempts++;
      uploadedCopy=Buffer.from(bytes);
      uploadedPointer={url:'https://fixture.private.blob.vercel-storage.com/'+path,pathname:path};
      return uploadedPointer;
    }}),fetchForeverSnapshot:async()=>archivedProfiles});
  const initialUpload=response();
  await freshlyMissingHandler({method:'GET',headers:{authorization:'Bearer fixture-cron-only'}},initialUpload);
  assert.equal(initialUpload.code,503);
  assert.equal(putAttempts,1);
  assert.equal(archiveReads,2);
  const retainedMissingRow=JSON.parse(fresh.execute('HGET',daily,day));
  assert.ok([retainedMissingRow,...retainedMissingRow.previousArchives??[]].some(row=>row.sha256===indexProof.sha256),
    'The exact acknowledged archive must remain traceable for safe recovery');
  providerMode='changed';
  const later=response();
  await freshlyMissingHandler({method:'GET',headers:{authorization:'Bearer fixture-cron-only'}},later);
  assert.equal(later.code,503);
  assert.equal(later.value.reason,'indexed_archive_unverified');
  assert.deepEqual(JSON.parse(fresh.execute('HGET',daily,day)),retainedMissingRow);
  providerMode='matching';
  const repaired=response();
  await freshlyMissingHandler({method:'GET',headers:{authorization:'Bearer fixture-cron-only'}},repaired);
  assert.equal(repaired.code,200);
  assert.equal(JSON.parse(fresh.execute('HGET',daily,day)).sha256,indexProof.sha256);
  assert.equal(putAttempts,1);
  report('CANDIDATE-NEW-BLOB-MISSING',{httpImmediatelyAfterPut:initialUpload.code,providerReads:archiveReads,
    shaRetained:true,changedBytesDenied:later.code,manualReadReopenRecovered:repaired.code,putAttempts});
  const switched=await startRedis('roster-switch');active=switched;
  const otherRoster={generatedAt:nextAt,characters:[{...roster.characters[0],slug:'qa-two',name:'QA Two',blizzardCharacterId:12046}]};
  const establish=selected=>{
    const profile=selected.characters[0];
    switched.execute('MSET',rosterKey,JSON.stringify(selected),coreKey,JSON.stringify({
      characters:{generatedAt:selected.generatedAt,slugs:[profile.slug]},
      dailyReceipt:{...receipt,generatedAt:selected.generatedAt,roster:[{slug:profile.slug,id:profile.blizzardCharacterId}]}
    }));
  };
  const blobs=new Map();
  let renderArchive=archivedProfiles,failSwitchPut=false,switchPuts=0;
  const switchHandler=createDailySnapshotHandler({configured:()=>true,blizzardApiConfigured:()=>true,dailySnapshotStoreConfigured:()=>true,
    berlinClock:()=>({date:day,hour:5,minute:37}),ensurePetRuleState:async()=>({}),
    recoverDailySnapshot:async(date,options)=>recoverDailySnapshot(date,{...options,getImpl:async(path,opts)=>{
      assert.equal(opts.useCache,false);
      const blob=blobs.get(path);
      return blob?{statusCode:200,blob:blob.pointer,stream:new Response(blob.bytes).body}:null;
    }}),
    saveDailySnapshot:async(snapshot,date,options)=>saveDailySnapshot(snapshot,date,{...options,putImpl:async(path,bytes,opts)=>{
      assert.equal(opts.allowOverwrite,false);
      assert.equal(blobs.has(path),false);
      if(failSwitchPut)throw Error('synthetic provider response unavailable');
      switchPuts++;
      const pointer={url:'https://fixture.private.blob.vercel-storage.com/'+path,pathname:path};
      blobs.set(path,{pointer,bytes:Buffer.from(bytes)});
      return pointer;
    }}),fetchForeverSnapshot:async()=>renderArchive});
  const switchDay=async()=>{
    const result=response();
    await switchHandler({method:'GET',headers:{authorization:'Bearer fixture-cron-only'}},result);
    return {http:result.code,index:JSON.parse(switched.execute('HGET',daily,day))};
  };
  establish(roster);
  const first=await switchDay();
  assert.equal(first.http,200);
  establish(otherRoster);
  renderArchive={snapshotAt:nextAt,characters:{'qa-two':{profile:{ok:true,status:200,data:{id:12046,name:'QA',surname:'Two',level:12}}}}};
  failSwitchPut=true;
  const deferred=await switchDay();
  assert.equal(deferred.http,503);
  assert.equal(deferred.index.archiveStatus,'failed');
  assert.equal(deferred.index.previousArchives[0].sha256,first.index.sha256);
  failSwitchPut=false;
  const second=await switchDay();
  assert.equal(second.http,200);
  assert.equal(second.index.previousArchives[0].sha256,first.index.sha256);
  assert.notEqual(second.index.sha256,first.index.sha256);
  establish({...roster,generatedAt:higherAt});
  renderArchive=null;
  const returned=await switchDay();
  assert.equal(returned.http,200);
  assert.equal(returned.index.sha256,first.index.sha256);
  assert.equal(returned.index.previousArchives[0].sha256,second.index.sha256);
  assert.equal(switchPuts,2);
  report('CANDIDATE-ROSTER-RETURN-ARCHIVE',{failedRosterChange:deferred.http,backToOriginalRoster:returned.http,
    bothPrivateReferencesRetained:true,switchPuts});
  active=clone;

  const {buildLegacyReadProjection}=await app('scripts/storage-rollback-projection.mjs');
  function readExport(instance){
    return {roster:JSON.parse(instance.execute('GET',rosterKey)),addonStates:[],knowledgePairs:[],
      dailyRows:[JSON.parse(instance.execute('HGET',daily,day))],quarantineRecords:[],petMetadata:null,modernReceipt:null,legacyReceipt:null,date:day,scope,
      modernProfileRaw:instance.execute('GET',coreKey),legacyProfileRaw:instance.execute('HGET',v1Key,'characters')};
  }
  function canonical(value){
    if(Array.isArray(value))return value.map(canonical);
    if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));
    return value;
  }
  const digest=value=>hash(JSON.stringify(canonical(value)));
  const rawDigest=value=>value===null?null:hash(value);
  function independentInventory(instance){
    return {schemaVersion:2,rosterSha256:digest(JSON.parse(instance.execute('GET',rosterKey))),projectionInputs:{scope,date:day,petMetadataSha256:hash('null'),
      modernReceiptSha256:hash('null'),legacyReceiptSha256:hash('null'),modernProfileSha256:rawDigest(instance.execute('GET',coreKey)),
      legacyProfileSha256:rawDigest(instance.execute('HGET',v1Key,'characters'))},addons:[],knowledge:[],quarantine:[],
      days:[{date:day,sha256:digest(JSON.parse(instance.execute('HGET',daily,day)))}]};
  }
  const migrated=readExport(source),independent=independentInventory(source);
  const without={...migrated};delete without.modernProfileRaw;
  assert.throws(()=>buildLegacyReadProjection({...without,inventory:independent}),/Profilversionsbelege/);
  assert.throws(()=>buildLegacyReadProjection({...migrated,dailyRows:[],inventory:independent}),/Inventurdifferenz/);
  assert.throws(()=>buildLegacyReadProjection({...migrated,modernProfileRaw:null,inventory:independent}),/Inventurdifferenz/);
  assert.throws(()=>buildLegacyReadProjection({...migrated,inventory:independent}),/Metadaten neuer als Roster/);
  source.execute('SET',rosterKey,JSON.stringify({...roster,generatedAt:nextAt}));
  source.execute('HSET',v1Key,'characters',JSON.stringify(coreMeta(higherAt).characters));
  assert.throws(()=>buildLegacyReadProjection({...readExport(source),inventory:independentInventory(source)}),/Metadaten neuer als Roster/);
  source.execute('HDEL',v1Key,'characters');
  const derived=buildLegacyReadProjection({...readExport(source),inventory:independentInventory(source)});
  assert.equal(derived.manifest.inventoryVerified,true);
  assert.equal(derived.manifest.completeForLegacyReaders,true);
  const legacy=await startRedis('legacy'); active=legacy;
  for(const command of derived.commands)legacy.execute(...command);
  const {loadCharacters}=await app('scripts/character-store.mjs',historical);
  const {getDailySnapshot}=await app('scripts/history-store.mjs',historical);
  assert.equal((await loadCharacters()).data.generatedAt,nextAt);
  assert.equal((await getDailySnapshot(day)).date,day);
  assert.equal(legacy.execute('GET',coreKey),null);
  assert.equal(JSON.parse(source.execute('GET',coreKey)).characters.generatedAt,nextAt);
  assert.equal(JSON.parse(legacy.execute('HGET',v1Key,'characters')).generatedAt,nextAt);
  assert.equal(JSON.parse(legacy.execute('GET',dailyLegacy)).url,meta.url);
  report('A381-02',{historicalReaderCommit:legacyCommit,projectionManifest:derived.manifest,sourceCompactGeneration:nextAt,
    oldReaderGeneration:nextAt,missingProofRejected:true,modernNewerRejected:true,legacyNewerRejected:true,missingDayRejected:true});

  // Both independently walked inventories agree on the bytes in Redis.
  // The edit below simulates an incomplete restore assembled out of different
  // generations of otherwise legitimate atomically written source records.
  const aheadReceipt={...receipt,generatedAt:higherAt};
  const compactWithReceipt={...coreMeta(nextAt),dailyReceipt:aheadReceipt};
  source.execute('SET',coreKey,JSON.stringify(compactWithReceipt));
  const drawDailyReceipt=instance=>JSON.parse(instance.execute('GET',coreKey)).dailyReceipt;
  const delivered={...readExport(source),modernReceipt:drawDailyReceipt(source)};
  const observed={...independentInventory(source)};
  observed.projectionInputs.modernReceiptSha256=digest(drawDailyReceipt(source));
  assert.throws(()=>buildLegacyReadProjection({...delivered,inventory:observed}),/Tagesbeleg neuer/);
  assert.throws(()=>buildLegacyReadProjection({...readExport(source),inventory:independentInventory(source)}),/Tagesbeleg weicht/);
  source.execute('SET',coreKey,JSON.stringify({...coreMeta(nextAt),dailyReceipt:receipt}));
  const currentInventory=independentInventory(source);
  currentInventory.projectionInputs.modernReceiptSha256=digest(drawDailyReceipt(source));
  const currentBundle={...readExport(source),modernReceipt:drawDailyReceipt(source)};
  const {verifyRestoreArchives}=await app('scripts/verify-restore-archives.mjs');
  await assert.rejects(verifyRestoreArchives(currentBundle,currentInventory,async()=>null),/Archivbytes/);
  await assert.rejects(verifyRestoreArchives(currentBundle,currentInventory,async()=>gzipSync(JSON.stringify(changedProfile))),/Archivbytes/);
  const good=await verifyRestoreArchives(currentBundle,currentInventory,async digest=>{
    assert.equal(digest,indexProof.sha256);
    return archiveBytes;
  });
  assert.deepEqual(good,{localPrivateCopiesVerified:1,legacyRowsRequiringSeparateReview:0,providerContacted:false});
  report('CANDIDATE-RESTORE-RECEIPT-AND-ARCHIVE',{matchingCopyVerified:good.localPrivateCopiesVerified,
    providerContacted:good.providerContacted,aheadReceiptDenied:true,hiddenReceiptDenied:true,absentAndModifiedBytesDenied:true});

  source.execute('HSET',daily,day,JSON.stringify(wrongQuality));
  const misleadingInventory=independentInventory(source);
  misleadingInventory.projectionInputs.modernReceiptSha256=digest(drawDailyReceipt(source));
  const misleadingBundle={...readExport(source),modernReceipt:drawDailyReceipt(source)};
  await assert.rejects(verifyRestoreArchives(misleadingBundle,misleadingInventory,async()=>archiveBytes),/Archivqualität weicht/);
  const olderFacts={...meta,quality:{...meta.quality}};
  delete olderFacts.quality.content;
  source.execute('HSET',daily,day,JSON.stringify(olderFacts));
  const beforeQualityField=independentInventory(source);
  beforeQualityField.projectionInputs.modernReceiptSha256=digest(drawDailyReceipt(source));
  assert.equal((await verifyRestoreArchives({...readExport(source),modernReceipt:drawDailyReceipt(source)},beforeQualityField,
    async()=>archiveBytes)).localPrivateCopiesVerified,1);
  report('CANDIDATE-RESTORE-ARCHIVE-QUALITY',{falseCompleteRejected:true,historicalQualityFormatAccepted:true});
  source.execute('HSET',daily,day,JSON.stringify(meta));

  const partialDaily={...receipt,roster:[...receipt.roster,{slug:'qa-two',id:12046}],total:2};
  const completeDaily={...partialDaily,success:2};
  source.execute('SET',coreKey,JSON.stringify({...coreMeta(nextAt),dailyReceipt:partialDaily}));
  source.execute('HSET',v1Key,'daily-profile-refresh',JSON.stringify(completeDaily));
  const drawLegacyDailyReceipt=()=>JSON.parse(source.execute('HGET',v1Key,'daily-profile-refresh'));
  const completeExports=()=>{
    const suppliedInventory=independentInventory(source);
    suppliedInventory.projectionInputs.modernReceiptSha256=digest(drawDailyReceipt(source));
    suppliedInventory.projectionInputs.legacyReceiptSha256=digest(drawLegacyDailyReceipt());
    return {...readExport(source),modernReceipt:drawDailyReceipt(source),legacyReceipt:drawLegacyDailyReceipt(),inventory:suppliedInventory};
  };
  assert.throws(()=>buildLegacyReadProjection(completeExports()),/widersprüchliche Tagesbelege/);
  source.execute('HSET',v1Key,'daily-profile-refresh',JSON.stringify({...partialDaily,roster:[...partialDaily.roster].reverse()}));
  assert.equal(buildLegacyReadProjection(completeExports()).manifest.inventoryVerified,true);
  report('CANDIDATE-RESTORE-TWO-RECEIPTS',{conflictingSameGenerationDenied:true,identicalRostersWithDifferentOrderAccepted:true});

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
