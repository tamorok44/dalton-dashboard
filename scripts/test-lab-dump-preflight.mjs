import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {withLocalDumpVerifier} from './local-dump-verifier.mjs';
import {restoreBackup} from './isolated-backup-engine.mjs';

const sha=value=>createHash('sha256').update(value).digest('hex');
const b64=value=>Buffer.from(value).toString('base64');
await withLocalDumpVerifier(async (dumpVerifier,socket)=>{
 const cmd=(...args)=>execFileSync('redis-cli',['-s',socket,'-e','--raw',...args],{encoding:'utf8'}).trim();
 const dump=key=>Buffer.from(cmd('EVAL',`local data=redis.call('DUMP',KEYS[1])
  return (data:gsub('.',function(c) return string.format('%02x',string.byte(c)) end))`,'1',key),'hex');
 const collection=[
  ['string',['EVAL',"return redis.call('SET',KEYS[1],string.char(0,255,1))",'1','fixture:s'],[0,255,1]],
  ['hash',['HSET','fixture:h','field','value'],[[b64('field'),b64('value')]]],
  ['list',['RPUSH','fixture:l','one','two'],[b64('one'),b64('two')]],
  ['set',['SADD','fixture:u','two','one'],[b64('one'),b64('two')].sort()],
  ['zset',['ZADD','fixture:z','2','first','9','second'],['first','2','second','9'].map(b64)]
 ];
 for(const [type,command,value] of collection){
  cmd(...command);
  const read=await dumpVerifier.readDump(dump(command.at(type==='string'?-1:1)));
  assert.deepEqual(read,{type,content:type==='string'?b64(value):value});
 }
 const raw=dump('fixture:s');
 const row={key:'fixture:s',type:'string',expiresAt:-1,content:b64([0,255,1]),disposition:'restore',dump:raw.toString('base64'),dumpSha256:sha(raw)};
 const data=Buffer.from('synthetic archive bytes');
 const bundle={schema:1,scope:'isolated-only',commit:'a'.repeat(40),sourceRedisId:'source-redis',sourceBlobId:'source-blob',capturedAt:Date.now(),
  rows:[row],blobs:[{path:'synthetic/day.gz',bytes:data.length,data:data.toString('base64'),sha256:sha(data)}]};
 const rows=new Map(),files=new Map();
 let writes=0;
 const redis={id:'target-redis',keys:async()=>[...rows.keys()],read:async k=>rows.get(k),
  restoreIfAbsent:async(k,payload)=>{writes++;rows.set(k,{key:k,expiresAt:-1,...await dumpVerifier.readDump(payload)})}};
 const blob={id:'target-blob',paths:async()=>[...files.keys()],read:async k=>files.get(k),
  putIfAbsent:async(k,bytes)=>{writes++;files.set(k,bytes)}};
 const args={bundle,expected:sha(JSON.stringify(bundle)),redis,blob,approvedTarget:{redisId:redis.id,blobId:blob.id},
  productionIds:['real-redis-placeholder','real-blob-placeholder'],readersClosed:true,writerCredentialsRevoked:true,dumpVerifier};
 await assert.rejects(restoreBackup({...args,dumpVerifier:undefined}),/Independent isolated DUMP verifier/);
 await assert.rejects(restoreBackup({...args,dumpVerifier:{...dumpVerifier,id:redis.id}}),/Independent isolated DUMP verifier/);
 const mismatch=structuredClone(bundle);
 mismatch.rows[0].content=b64('different recorded bytes');
 await assert.rejects(restoreBackup({...args,bundle:mismatch,expected:sha(JSON.stringify(mismatch))}));
 assert.equal(writes,0,'Preflight must precede all target writes');
 await assert.rejects(restoreBackup({...args,onProgress:async({kind})=>{if(kind==='blob')throw Error('interrupted fixture')}}),/interrupted fixture/);
 assert.equal(rows.size,0);assert.equal(files.size,1);
 const result=await restoreBackup(args);
 assert.equal(result.activationAuthorized,false);assert.equal(result.redisVerified,1);
 assert.deepEqual(await restoreBackup(args),result);
 assert.equal(writes,2);
});
console.log('Redis DUMP independently checked for five types; mismatch denied before target writes; restart verified.');
