import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const sha=x=>createHash('sha256').update(x).digest('hex');
const agent='Dalton-synthetic-logical-restore/1.0';
const candidate='a78cae924d07e4022f334806a92e35b1f20e97ce';
const prefix='dalton-qa:logical:'+randomUUID()+':';
const keys=['profile','compact','index','revoked','absent','lease'].map(k=>prefix+k);
const [profile,compact,index,revoked,absent,lease]=keys;
const expiryMarginMs=1000,expiryBoundMs=2000;
let requests=0,passed=0,stage='provision',failed=false,clean=false,source,target,owned=[];
const group=(name,detail={})=>{passed++;console.log(JSON.stringify({group:name,status:'passed',...detail}))};
async function provision(){
 const r=await fetch('https://upstash.com/start-redis',{method:'POST',headers:{'User-Agent':agent},redirect:'error',signal:AbortSignal.timeout(12000)});
 assert.equal(r.status,200);const body=await r.text();
 const endpoint=body.match(/\*\*Endpoint:\*\*\s*[\x60]?(https:\/\/[a-z0-9-]+\.upstash\.io)[\x60]?/i)?.[1];
 const token=body.match(/\*\*Token:\*\*\s*[\x60]?([A-Za-z0-9_+=/-]+)[\x60]?/i)?.[1];
 assert.ok(endpoint&&token&&token.length>20);assert.equal(new URL(endpoint).origin,endpoint);
 return {endpoint,token};
}
async function cmd(db,args){
 assert.ok(owned.includes(db));assert.ok(++requests<=220);
 const op=args[0],used=['DBSIZE','TIME'].includes(op)?[]:['DEL','EXISTS','MGET'].includes(op)?args.slice(1):[args[1]];
 assert.ok(['DBSIZE','TIME','TYPE','GET','SET','HGETALL','HSET','PEXPIREAT','PEXPIRETIME','PTTL','EXISTS','DEL','MGET'].includes(op)&&used.every(k=>keys.includes(k)));
 const r=await fetch(db.endpoint,{method:'POST',headers:{'User-Agent':agent,'Content-Type':'application/json',Authorization:'Bearer '+db.token},body:JSON.stringify(args),redirect:'error',signal:AbortSignal.timeout(6000)});
 assert.equal(r.status,200);const j=await r.json();assert.ok(Object.hasOwn(j,'result')&&!j.error);return j.result;
}
async function row(db,key){
 const type=await cmd(db,['TYPE',key]);
 if(type==='none'){assert.equal(await cmd(db,['EXISTS',key]),0);return {key,type,expiresAt:-2,value:null}}
 assert.ok(['string','hash'].includes(type),'unsupported data type');
 const expiresAt=await cmd(db,['PEXPIRETIME',key]);
 assert.ok(Number.isSafeInteger(expiresAt)&&(expiresAt===-1||expiresAt>Date.now()+5000));
 let value=await cmd(db,[type==='string'?'GET':'HGETALL',key]);
 if(type==='hash'){assert.ok(Array.isArray(value)&&value.length%2===0);value=Array.from({length:value.length/2},(_,i)=>[value[i*2],value[i*2+1]]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);}
 assert.ok(type==='hash'?value.every(pair=>pair.every(v=>typeof v==='string')):typeof value==='string');
 return {key,type,expiresAt,value};
}
async function inventory(db){const rows=[];for(const k of keys)rows.push(await row(db,k));assert.equal(await cmd(db,['DBSIZE']),rows.filter(r=>r.type!=='none').length);return rows}
function validate(bundle,expectedHash){
 assert.equal(sha(JSON.stringify(bundle)),expectedHash);
 assert.equal(bundle.schema,1);assert.equal(bundle.candidate,candidate);
 assert.deepEqual(bundle.rows.map(r=>r.key),keys);
 for(const r of bundle.rows){
  assert.ok(['none','string','hash'].includes(r.type));
  assert.ok(r.type==='none'?r.value===null&&r.expiresAt===-2:r.expiresAt===-1||Number.isSafeInteger(r.expiresAt)&&r.expiresAt>Date.now()+5000);
 }
}
async function restore(db,bundle,expectedHash){
 validate(bundle,expectedHash);assert.equal(await cmd(db,['DBSIZE']),0,'target is not empty');
 for(const r of bundle.rows){
  if(r.type==='none')continue;
  if(r.type==='string')assert.equal(await cmd(db,['SET',r.key,r.value,'NX']),'OK');
  else assert.equal(await cmd(db,['HSET',r.key,...r.value.flat()]),r.value.length);
  if(r.expiresAt>0){
   // A deny/revocation marker must not expire early; a grant/lease must
   // never be extended. Provider clocks can differ by milliseconds.
   assert.ok(r.key===revoked||r.key===lease,'unknown expiry semantics');
   const requested=r.expiresAt+(r.key===revoked?expiryMarginMs:-expiryMarginMs);
   assert.ok(requested>Date.now()+5000);
   assert.equal(await cmd(db,['PEXPIREAT',r.key,String(requested)]),1);
  }
 }
}
try{
 source=await provision();owned.push(source);target=await provision();assert.notEqual(source.endpoint,target.endpoint);assert.notEqual(source.token,target.token);owned.push(target);
 assert.equal(await cmd(source,['DBSIZE']),0);assert.equal(await cmd(target,['DBSIZE']),0);group('two-empty-distinct-scratch-databases');
 stage='source-seed';const expiry=Date.now()+180000;
 assert.equal(await cmd(source,['SET',profile,'{"generation":1,"synthetic":true,"text":"ü Δ","whitespace":"  "}']),'OK');
 assert.equal(await cmd(source,['SET',compact,'{"characters":{"generatedAt":"2026-11-30T00:00:00.000Z","slugs":["qa"]}}']),'OK');
 assert.equal(await cmd(source,['HSET',index,'day','{"sha256":"synthetic"}','empty','','unicode','ß Δ']),3);
 assert.equal(await cmd(source,['SET',revoked,'synthetic-revocation-marker']),'OK');
 assert.equal(await cmd(source,['PEXPIREAT',revoked,String(expiry)]),1);
 assert.equal(await cmd(source,['SET',lease,'synthetic-grant-lease']),'OK');
 assert.equal(await cmd(source,['PEXPIREAT',lease,String(expiry)]),1);group(stage);
 stage='export-and-independent-source-inventory';const exportStart=performance.now();
 const rows=await inventory(source);const bundle={schema:1,candidate,rows},hash=sha(JSON.stringify(bundle));
 const independent=await inventory(source);assert.deepEqual(rows,independent);
 const exportMs=Math.round(performance.now()-exportStart);group(stage,{keys:rows.length,existing:5,exportMs,hash});
 stage='source-changed-after-export';
 assert.equal(await cmd(source,['SET',profile,'{"generation":2,"synthetic":true}']),'OK');
 assert.notEqual(await cmd(source,['GET',profile]),rows[0].value);group(stage);
 stage='tampered-export-rejected-before-write';const altered=structuredClone(bundle);altered.rows[0].value='tampered';
 await assert.rejects(restore(target,altered,hash));assert.equal(await cmd(target,['DBSIZE']),0);group(stage);
 stage='restore-into-empty-clone';const restoreStart=performance.now();await restore(target,bundle,hash);
 function compareRestore(actual,expected){
  assert.equal(actual.length,expected.length);
  const deviations=[];
  for(let i=0;i<actual.length;i++){
   const a=actual[i],e=expected[i];
   assert.deepEqual({...a,expiresAt:e.expiresAt},e);
   if(e.expiresAt<=0)assert.equal(a.expiresAt,e.expiresAt);
   else {
    const delta=a.expiresAt-e.expiresAt;
    if(e.key===revoked)assert.ok(delta>=0&&delta<=expiryBoundMs,'revocation shortened or excessive extension');
    else if(e.key===lease)assert.ok(delta<=0&&delta>=-expiryBoundMs,'grant extended or excessive shortening');
    else throw Error('unclassified expiry');
    deviations.push({kind:e.key===revoked?'revocation':'grant',deltaMs:delta});
   }
  }
  return deviations;
 }
 const restored=await inventory(target);
 const comparison=restored.map((r,i)=>({slot:i,type:r.type===independent[i].type,value:JSON.stringify(r.value)===JSON.stringify(independent[i].value),sourceExpiry:independent[i].expiresAt,targetExpiry:r.expiresAt}));
 console.log(JSON.stringify({diagnostic:'restore-inventory',comparison,requestedExpiry:expiry}));
 const expiryDeviations=compareRestore(restored,independent);
 assert.ok(await cmd(target,['PTTL',revoked])>0);
 assert.equal(await cmd(target,['EXISTS',absent]),0);
 group(stage,{restoreAndVerifyMs:Math.round(performance.now()-restoreStart),exactTypesAndValues:true,conservativeExpiry:true,expiryDeviations});
 stage='nonempty-target-denied';
 await assert.rejects(restore(target,bundle,hash));compareRestore(await inventory(target),independent);group(stage);
 stage='source-and-target-independent';
 assert.equal(await cmd(source,['GET',profile]),'{"generation":2,"synthetic":true}');
 assert.equal(await cmd(target,['GET',profile]),rows[0].value);group(stage);
}catch(e){failed=true;console.log(JSON.stringify({stage,status:'failed-or-unavailable',errorType:e?.name??'Error',assertionLine:typeof e?.stack==='string'?e.stack.match(/temporary-logical-restore\.mjs:(\d+):\d+/)?.[1]??null:null}))}
finally{
 try{for(const db of owned){await cmd(db,['DEL',...keys]);assert.equal(await cmd(db,['DBSIZE']),0)}clean=owned.length===2}catch{failed=true}
 console.log(JSON.stringify({candidate,scope:'logical-string-hash-restore-two-real-scratch-dbs',passed,requests,clean,fullProviderAcceptance:false,releaseAuthorized:false}));
 if(failed||!clean||passed!==8)process.exitCode=1;
}
