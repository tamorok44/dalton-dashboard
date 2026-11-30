import {withLocalDumpVerifier} from './local-dump-verifier.mjs';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {captureBackup,sealBackup,openBackup,restoreBackup} from './isolated-backup-engine.mjs';
const agent='Dalton-isolated-backup-engine/1.0',prefix='dalton-qa:engine:'+randomUUID()+':';
const keys=['profile','hash','list','set','zset','lease','addon-device:token','refresh:lock'].map(k=>prefix+k);
const [profile,hash,list,set,zset,lease,device,lock]=keys;
const candidate='a78cae924d07e4022f334806a92e35b1f20e97ce';
const policy=Object.fromEntries(keys.map(k=>[k,[device,lock].includes(k)?'quarantine':'restore']));
let requests=0,passed=0,stage='provision',failed=false,clean=false,owned=[];
const group=(name,detail={})=>{passed++;console.log(JSON.stringify({group:name,status:'passed',...detail}))};
async function provision(){
 const r=await fetch('https://upstash.com/start-redis',{method:'POST',headers:{'User-Agent':agent},redirect:'error',signal:AbortSignal.timeout(12000)});
 assert.equal(r.status,200);const body=await r.text();
 const endpoint=body.match(/\*\*Endpoint:\*\*\s*[\x60]?(https:\/\/[a-z0-9-]+\.upstash\.io)[\x60]?/i)?.[1];
 const token=body.match(/\*\*Token:\*\*\s*[\x60]?([A-Za-z0-9_+=/-]+)[\x60]?/i)?.[1];
 assert.ok(endpoint&&token&&token.length>20);assert.equal(new URL(endpoint).origin,endpoint);
 return {endpoint,token};
}
async function cmd(db,args,encoding){
 assert.ok(owned.includes(db));assert.ok(++requests<=650);
 const op=args[0],used=op==='EVAL'?args.slice(3,3+Number(args[2])):['DBSIZE','SCAN'].includes(op)?[]:['DEL','EXISTS'].includes(op)?args.slice(1):[args[1]];
 assert.ok(['DBSIZE','SCAN','TYPE','GET','SET','HGETALL','HSET','RPUSH','LRANGE','SADD','SMEMBERS','ZADD','ZRANGE','PEXPIREAT','PEXPIRETIME','EXISTS','DEL','DUMP','EVAL'].includes(op)&&used.every(k=>keys.includes(k)));
 const r=await fetch(db.endpoint,{method:'POST',headers:{'User-Agent':agent,'Content-Type':'application/json',Authorization:'Bearer '+db.token,...(encoding?{'Upstash-Encoding':encoding}:{})},body:JSON.stringify(args),redirect:'error',signal:AbortSignal.timeout(6000)});
 assert.equal(r.status,200);const j=await r.json();assert.ok(Object.hasOwn(j,'result')&&!j.error);return j.result;
}
const restoreLua="local data=string.gsub(ARGV[1],'..',function(cc) return string.char(tonumber(cc,16)) end); return redis.call('RESTORE',KEYS[1],ARGV[2],data,'ABSTTL')";
function adapter(db,id){
 return {id,
  async keys(){let cursor='0',seen=new Set(),pages=0;do{assert.ok(++pages<=30);const r=await cmd(db,['SCAN',cursor,'COUNT','100']);cursor=String(r[0]);for(const k of r[1]){assert.ok(keys.includes(k));seen.add(k)}}while(cursor!=='0');assert.equal(await cmd(db,['DBSIZE']),seen.size);return [...seen]},
  async read(key){const type=await cmd(db,['TYPE',key]),expiresAt=await cmd(db,['PEXPIRETIME',key]);let content;
   if(type==='string')content=await cmd(db,['GET',key],'base64');
   else if(type==='hash'){const a=await cmd(db,['HGETALL',key],'base64');content=Array.from({length:a.length/2},(_,i)=>[a[i*2],a[i*2+1]]).sort((a,b)=>a[0]<b[0]?-1:1)}
   else if(type==='list')content=await cmd(db,['LRANGE',key,'0','-1'],'base64');
   else if(type==='set')content=(await cmd(db,['SMEMBERS',key],'base64')).sort();
   else if(type==='zset')content=await cmd(db,['ZRANGE',key,'0','-1','WITHSCORES'],'base64');
   else throw Error('unsupported type');
   return {key,type,expiresAt,content}
  },
  dump:key=>cmd(db,['DUMP',key],'base64'),
  async restoreIfAbsent(key,bytes,expiry){assert.equal(await cmd(db,['EVAL',restoreLua,'1',key,bytes.toString('hex'),String(expiry)]),'OK')}
 };
}
function blob(id,map){return {id,paths:async()=>[...map.keys()],read:async path=>Buffer.from(map.get(path)),putIfAbsent:async(path,bytes)=>{assert.ok(!map.has(path));map.set(path,Buffer.from(bytes))}}}
await withLocalDumpVerifier(async dumpVerifier=>{
try{
 const source=await provision();owned.push(source);const target=await provision();assert.notEqual(source.endpoint,target.endpoint);owned.push(target);
 const src=adapter(source,'scratch-source'),dst=adapter(target,'scratch-target');
 assert.deepEqual(await src.keys(),[]);assert.deepEqual(await dst.keys(),[]);
 const srcMap=new Map([['history/private/synthetic-day.gz',Buffer.from([0,31,139,255,1,128])],['media/synthetic/icon.bin',Buffer.from([1,2,3])]]),dstMap=new Map();
 const srcBlob=blob('fixture-source-blob',srcMap),dstBlob=blob('fixture-target-blob',dstMap);
 stage='seed';await cmd(source,['EVAL',"return redis.call('SET',KEYS[1],string.char(0,255,1,128)..ARGV[1])",'1',profile,'ü Δ']);
 await cmd(source,['HSET',hash,'β',' value ','empty','']);await cmd(source,['RPUSH',list,'one','two','one']);await cmd(source,['SADD',set,'a','β']);await cmd(source,['ZADD',zset,'1.25','a','-2','b']);
 await cmd(source,['SET',lease,'synthetic-expiring-data']);await cmd(source,['PEXPIREAT',lease,String(Date.now()+300000)]);
 await cmd(source,['SET',device,'synthetic-old-grant']);await cmd(source,['SET',lock,'synthetic-old-lock']);group(stage);
 stage='freeze-required';await assert.rejects(captureBackup({redis:src,blob:srcBlob,policy,commit:candidate,freezeAttested:false}));group(stage);
 stage='capture-complete-inventory';const start=performance.now();
 const {bundle,expected}=await captureBackup({redis:src,blob:srcBlob,policy,commit:candidate,freezeAttested:true});
 assert.equal(bundle.rows.length,8);assert.equal(bundle.blobs.length,2);group(stage,{ms:Math.round(performance.now()-start),rows:8,blobs:2,sha256:expected});
 stage='authenticated-encrypted-bundle';const key=randomBytes(32),sealed=sealBackup(bundle,key);assert.deepEqual(openBackup(sealed,key,expected),bundle);
 await assert.rejects(async()=>openBackup({...sealed,tag:randomBytes(16).toString('base64')},key,expected));await assert.rejects(async()=>openBackup(sealed,randomBytes(32),expected));group(stage);
 const args={bundle,expected,redis:dst,blob:dstBlob,approvedTarget:{redisId:dst.id,blobId:dstBlob.id},productionIds:['prod-redis-placeholder','prod-blob-placeholder'],readersClosed:true,writerCredentialsRevoked:true,dumpVerifier};
 stage='target-and-auth-guards';await assert.rejects(restoreBackup({...args,readersClosed:false}));await assert.rejects(restoreBackup({...args,approvedTarget:{redisId:src.id,blobId:dstBlob.id}}));
 const corrupt=structuredClone(bundle);corrupt.blobs[0].data=Buffer.from('bad').toString('base64');await assert.rejects(restoreBackup({...args,bundle:corrupt}));
 assert.deepEqual(await dst.keys(),[]);assert.equal(dstMap.size,0);group(stage);
 stage='interrupted-restore';let done=0;await assert.rejects(restoreBackup({...args,onProgress:async()=>{if(++done===3)throw Error('synthetic interruption after acknowledged restore')}}));assert.equal(dstMap.size,2);assert.equal((await dst.keys()).length,1);group(stage);
 stage='resume-and-verify';const restoredAt=performance.now();const result=await restoreBackup(args);
 assert.equal(result.redisVerified,6);assert.equal(result.quarantined,2);assert.equal(result.blobsVerified,2);assert.equal(result.activationAuthorized,false);assert.equal(await cmd(target,['EXISTS',device,lock]),0);group(stage,{ms:Math.round(performance.now()-restoredAt),...result});
 stage='idempotence-and-independent-source';assert.deepEqual(await restoreBackup(args),result);assert.equal((await src.keys()).length,8);assert.equal(await cmd(source,['EXISTS',device,lock]),2);group(stage);
 stage='tampered-target-denial';const before=await dst.keys();await cmd(target,['SET',profile,'tampered']);await assert.rejects(restoreBackup(args));assert.deepEqual(await dst.keys(),before);group(stage);
}catch(e){failed=true;console.log(JSON.stringify({stage,status:'failed-or-unavailable',errorType:e.name,line:e.stack?.match(/test-isolated-backup-engine\.mjs:(\d+):/)?.[1]??null}))}
finally{try{for(const db of owned){await cmd(db,['DEL',...keys]);assert.equal(await cmd(db,['DBSIZE']),0)}clean=owned.length===2}catch{failed=true}
 console.log(JSON.stringify({candidate,scope:'real-redis-two-dbs-local-blob-adapter',passed,requests,clean,releaseAuthorized:false}));if(failed||!clean||passed!==9)process.exitCode=1}

});
