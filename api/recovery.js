import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {captureBackup,sealBackup,openBackup,restoreBackup} from '../scripts/isolated-backup-engine.mjs';
import {list as blobList,get,put,del} from '@vercel/blob';
import {gzipSync} from 'node:zlib';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 const token=process.env.BLOB_READ_WRITE_TOKEN||'';
 const store='store_IPvE7iKkyA7pg4rh'.slice(6).toLowerCase();
 if(req.method!=='GET'||Date.now()>Date.parse('2026-12-01T20:00:00Z')||process.env.VERCEL_ENV!=='production'||process.env.UPSTASH_REDIS_REST_URL!=='https://secure-chimp-230245.upstash.io'||!token.toLowerCase().startsWith('vercel_blob_rw_'+store+'_')||process.env.KV_REST_API_URL||process.env.KV_REST_API_TOKEN||process.env.BLIZZARD_CLIENT_SECRET)return res.status(403).json({error:'isolation guard'});
 const start=performance.now(),checks=[],blobCleanup=[];let blobClean=false;
 const base='qa/backup-engine/'+randomUUID()+'/';
 const allowedPaths=['history/private/synthetic-day.gz','media/synthetic/icon.bin'];
const agent='Dalton-isolated-backup-engine/1.0',prefix='dalton-qa:engine:'+randomUUID()+':';
const keys=['profile','hash','list','set','zset','lease','addon-device:token','refresh:lock'].map(k=>prefix+k);
const [profile,hash,list,set,zset,lease,device,lock]=keys;
const candidate='a78cae924d07e4022f334806a92e35b1f20e97ce';
const policy=Object.fromEntries(keys.map(k=>[k,[device,lock].includes(k)?'quarantine':'restore']));
let requests=0,passed=0,stage='provision',failed=false,clean=false,owned=[];
const group=(name,detail={})=>{passed++;checks.push({group:name,status:'passed',...detail})};
async function provision(){
 const r=await fetch('https://upstash.com/start-redis',{method:'POST',headers:{'User-Agent':agent},redirect:'error',signal:AbortSignal.timeout(12000)});
 assert.equal(r.status,200);const body=await r.text();
 const endpoint=body.match(/\*\*Endpoint:\*\*\s*[\x60]?(https:\/\/[a-z0-9-]+\.upstash\.io)[\x60]?/i)?.[1];
 const token=body.match(/\*\*Token:\*\*\s*[\x60]?([A-Za-z0-9_+=/-]+)[\x60]?/i)?.[1];
 assert.ok(endpoint&&token&&token.length>20);assert.equal(new URL(endpoint).origin,endpoint);
 return {endpoint,token};
}
async function cmd(db,args,encoding){
 assert.ok(owned.includes(db));assert.ok(++requests<=650&&performance.now()-start<50000);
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
function blob(id,namespace){
 const root=base+namespace+'/';
 function full(path){assert.ok(allowedPaths.includes(path));return root+path}
 const opts=()=>({token,access:'private',abortSignal:AbortSignal.timeout(6000)});
 return {id,async paths(){
   const result=await blobList({token,prefix:root,limit:10,abortSignal:AbortSignal.timeout(6000)});
   assert.equal(result.hasMore,false);return result.blobs.map(x=>{assert.ok(x.pathname.startsWith(root));const path=x.pathname.slice(root.length);assert.ok(allowedPaths.includes(path));return path});
 },async read(path){const r=await get(full(path),{...opts(),useCache:false});assert.equal(r.statusCode,200);assert.equal(r.blob.pathname,full(path));return Buffer.from(await new Response(r.stream).arrayBuffer())},
 async putIfAbsent(path,bytes){const pathname=full(path);blobCleanup.push('https://'+store+'.private.blob.vercel-storage.com/'+pathname);const r=await put(pathname,bytes,{...opts(),addRandomSuffix:false,allowOverwrite:false,contentType:'application/octet-stream'});assert.equal(r.pathname,pathname);assert.equal(new URL(r.url).hostname,store+'.private.blob.vercel-storage.com');}
 };
}
try{
 const source=await provision();owned.push(source);const target=await provision();assert.notEqual(source.endpoint,target.endpoint);owned.push(target);
 const src=adapter(source,'scratch-source'),dst=adapter(target,'scratch-target');
 assert.deepEqual(await src.keys(),[]);assert.deepEqual(await dst.keys(),[]);
 const srcBlob=blob('lab-source-prefix','source'),dstBlob=blob('lab-target-prefix','target');
 stage='blob-empty-prefix-inventory';
 assert.deepEqual(await srcBlob.paths(),[]);assert.deepEqual(await dstBlob.paths(),[]);
 stage='blob-synthetic-seed';
 await srcBlob.putIfAbsent(allowedPaths[0],gzipSync(Buffer.from(JSON.stringify({synthetic:true,day:'2026-11-30',generation:1}))));
 await srcBlob.putIfAbsent(allowedPaths[1],Buffer.from([0,255,128,1,2,3]));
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
 const args={bundle,expected,redis:dst,blob:dstBlob,approvedTarget:{redisId:dst.id,blobId:dstBlob.id},productionIds:['prod-redis-placeholder','prod-blob-placeholder'],readersClosed:true,writerCredentialsRevoked:true};
 stage='target-and-auth-guards';await assert.rejects(restoreBackup({...args,readersClosed:false}));await assert.rejects(restoreBackup({...args,approvedTarget:{redisId:src.id,blobId:dstBlob.id}}));
 const corrupt=structuredClone(bundle);corrupt.blobs[0].data=Buffer.from('bad').toString('base64');await assert.rejects(restoreBackup({...args,bundle:corrupt}));
 assert.deepEqual(await dst.keys(),[]);assert.equal((await dstBlob.paths()).length,0);group(stage);
 stage='interrupted-restore';let done=0;await assert.rejects(restoreBackup({...args,onProgress:async()=>{if(++done===3)throw Error('synthetic interruption after acknowledged restore')}}));assert.equal((await dstBlob.paths()).length,2);assert.equal((await dst.keys()).length,1);group(stage);
 stage='resume-and-verify';const restoredAt=performance.now();const result=await restoreBackup(args);
 assert.equal(result.redisVerified,6);assert.equal(result.quarantined,2);assert.equal(result.blobsVerified,2);assert.equal(result.activationAuthorized,false);assert.equal(await cmd(target,['EXISTS',device,lock]),0);group(stage,{ms:Math.round(performance.now()-restoredAt),...result});
 stage='idempotence-and-independent-source';assert.deepEqual(await restoreBackup(args),result);assert.equal((await src.keys()).length,8);assert.equal(await cmd(source,['EXISTS',device,lock]),2);group(stage);
 stage='tampered-target-denial';const before=await dst.keys();await cmd(target,['SET',profile,'tampered']);await assert.rejects(restoreBackup(args));assert.deepEqual(await dst.keys(),before);group(stage);
}catch(e){failed=true;checks.push({stage,status:'failed-or-unavailable',errorType:e.name})}
 finally{
  try{for(const db of owned){await cmd(db,['DEL',...keys]);assert.equal(await cmd(db,['DBSIZE']),0)}clean=owned.length===2}catch{failed=true}
  try{for(const url of [...new Set(blobCleanup)])await del(url,{token,abortSignal:AbortSignal.timeout(5000)});const result=await blobList({token,prefix:base,limit:10,abortSignal:AbortSignal.timeout(5000)});blobClean=result.blobs.length===0&&!result.hasMore}catch{failed=true}
 }
 const elapsedMs=Math.round(performance.now()-start);
 return res.status(!failed&&clean&&blobClean&&passed===9?200:503).json({candidate,scope:'two-real-scratch-redis-dbs-one-private-blob-store-two-isolated-prefixes',passed,requests,clean,blobClean,elapsedMs,checks,fullProviderAcceptance:false,releaseAuthorized:false});
}