import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
const agent='Dalton-isolated-redis-dump-probe/1.0',prefix='dalton-qa:dump:'+randomUUID()+':';
const keys=['string','hash','list','set','zset','lease','absent'].map(k=>prefix+k);
const [str,hash,list,set,zset,lease,absent]=keys;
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
 assert.ok(owned.includes(db));assert.ok(++requests<=160);
 const op=args[0],used=op==='EVAL'?args.slice(3,3+Number(args[2])):['DBSIZE','SCAN'].includes(op)?[]:['DEL','EXISTS'].includes(op)?args.slice(1):[args[1]];
 assert.ok(['DBSIZE','SCAN','TYPE','GET','SET','HGETALL','HSET','RPUSH','LRANGE','SADD','SMEMBERS','ZADD','ZRANGE','PEXPIREAT','PEXPIRETIME','EXISTS','DEL','DUMP','EVAL'].includes(op)&&used.every(k=>keys.includes(k)));
 const r=await fetch(db.endpoint,{method:'POST',headers:{'User-Agent':agent,'Content-Type':'application/json',Authorization:'Bearer '+db.token,...(encoding?{'Upstash-Encoding':encoding}:{})},body:JSON.stringify(args),redirect:'error',signal:AbortSignal.timeout(6000)});
 assert.equal(r.status,200);const j=await r.json();if(j.error)throw Error('REDIS_COMMAND_REJECTED:'+op+':'+(/unknown|unsupported/i.test(j.error)?'unsupported':/syntax/i.test(j.error)?'syntax':'other'));assert.ok(Object.hasOwn(j,'result'));return j.result;
}
const digest=b=>createHash('sha256').update(b).digest('hex');
const bin=x=>{assert.equal(typeof x,'string');const b=Buffer.from(x,'base64');assert.equal(b.toString('base64'),x);return b};
async function inventory(db){
 let cursor='0',seen=new Set(),pages=0;
 do{assert.ok(++pages<=20);const r=await cmd(db,['SCAN',cursor,'COUNT','100']);assert.ok(Array.isArray(r)&&r.length===2);cursor=String(r[0]);for(const k of r[1]){assert.ok(keys.includes(k));seen.add(k)}}while(cursor!=='0');
 assert.equal(await cmd(db,['DBSIZE']),seen.size);
 const rows=[];
 for(const key of [...seen].sort()){
  const type=await cmd(db,['TYPE',key]),expiresAt=await cmd(db,['PEXPIRETIME',key]);
  let value;
  if(type==='string')value=await cmd(db,['GET',key],'base64');
  else if(type==='hash'){const a=await cmd(db,['HGETALL',key],'base64');value=Array.from({length:a.length/2},(_,i)=>[a[i*2],a[i*2+1]]).sort((a,b)=>a[0]<b[0]?-1:1)}
  else if(type==='list')value=await cmd(db,['LRANGE',key,'0','-1'],'base64');
  else if(type==='set')value=(await cmd(db,['SMEMBERS',key],'base64')).sort();
  else if(type==='zset')value=await cmd(db,['ZRANGE',key,'0','-1','WITHSCORES'],'base64');
  else throw Error('unsupported type');
  rows.push({key,type,expiresAt,value});
 }
 return rows;
}
const restoreLua="local data=string.gsub(ARGV[1],'..',function(cc) return string.char(tonumber(cc,16)) end); return redis.call('RESTORE',KEYS[1],ARGV[2],data,'ABSTTL')";
try{
 const source=await provision();owned.push(source);const target=await provision();assert.notEqual(source.endpoint,target.endpoint);owned.push(target);
 assert.equal(await cmd(source,['DBSIZE']),0);assert.equal(await cmd(target,['DBSIZE']),0);group('distinct-empty-databases');
 stage='seed-all-five-types';const expiry=Date.now()+180000;
 assert.equal(await cmd(source,['EVAL',"return redis.call('SET',KEYS[1],string.char(0,255,1,128)..ARGV[1])",'1',str,'ü Δ']),'OK');
 await cmd(source,['HSET',hash,'β',' value ','empty','']);await cmd(source,['RPUSH',list,'one','two','one']);await cmd(source,['SADD',set,'a','β']);await cmd(source,['ZADD',zset,'1.25','a','-2','b']);
 await cmd(source,['SET',lease,'synthetic-lease']);await cmd(source,['PEXPIREAT',lease,String(expiry)]);group(stage);
 stage='scan-and-binary-dump';const original=await inventory(source);assert.equal(original.length,6);assert.equal(bin(original.find(r=>r.key===str).value).subarray(0,4).toString('hex'),'00ff0180');
 const dump=[];
 for(const row of original){const value=bin(await cmd(source,['DUMP',row.key],'base64'));assert.ok(value.length>8);dump.push({...row,dump:value.toString('base64'),sha256:digest(value)})}
 assert.deepEqual(await inventory(source),original);group(stage,{keys:dump.length,bytes:dump.reduce((n,x)=>n+bin(x.dump).length,0)});
 stage='restore-binary-dump';for(const row of dump){const b=bin(row.dump);assert.equal(digest(b),row.sha256);const expires=row.expiresAt===-1?0:row.expiresAt-1000;assert.equal(await cmd(target,['EVAL',restoreLua,'1',row.key,b.toString('hex'),String(expires)]),'OK')}
 const restored=await inventory(target);
 assert.equal(restored.length,original.length);
 for(let i=0;i<original.length;i++){const o=original[i],r=restored[i];assert.deepEqual({...r,expiresAt:o.expiresAt},o);if(o.expiresAt===-1)assert.equal(r.expiresAt,-1);else assert.ok(r.expiresAt<=o.expiresAt&&r.expiresAt>=o.expiresAt-2000)}
 assert.equal(await cmd(target,['EXISTS',absent]),0);group(stage,{exactBinaryContent:true,types:['string','hash','list','set','zset'],conservativeLease:true});
 stage='existing-key-denial';const first=dump[0];await assert.rejects(cmd(target,['EVAL',restoreLua,'1',first.key,bin(first.dump).toString('hex'),'0']));assert.deepEqual(await inventory(target),restored);group(stage);
}catch(e){failed=true;console.log(JSON.stringify({stage,status:'failed-or-unavailable',errorType:e.name,command:e.message?.startsWith('REDIS_COMMAND_REJECTED:')?e.message:null,line:e.stack?.match(/dump-restore-probe\.mjs:(\d+):/)?.[1]??null}))}
finally{try{for(const db of owned){await cmd(db,['DEL',...keys]);assert.equal(await cmd(db,['DBSIZE']),0)}clean=owned.length===2}catch{failed=true}
 console.log(JSON.stringify({scope:'binary-redis-dump-restore-probe',passed,requests,clean,releaseAuthorized:false}));if(failed||!clean||passed!==5)process.exitCode=1}
