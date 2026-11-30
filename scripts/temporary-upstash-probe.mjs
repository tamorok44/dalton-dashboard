import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const agent='ChatGPT-Dalton-isolated-synthetic-probe/1.0';
const candidate='b3334865adae95b647118fb74a1b99d307226b36';
const prefix='dalton-synthetic:'+randomUUID()+':';
const keys=['string','hash','cas','a','b'].map(k=>prefix+k);
let endpoint,token,requests=0,passed=0,stage='provision',failure=false,clean=false;
const report=(group)=>{passed++;console.log(JSON.stringify({group,status:'passed'}))};
const http=(url,options)=>fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(12000)});
async function cmd(args,auth=true){
  if(++requests>40)throw Error('request budget');
  const response=await http(endpoint,{method:'POST',headers:{'User-Agent':agent,'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(args)});
  if(!auth){assert.ok([401,403].includes(response.status));return}
  assert.equal(response.status,200);
  const j=await response.json();assert.ok(!j.error);return j.result;
}
try{
  const res=await http('https://upstash.com/start-redis',{method:'POST',headers:{'User-Agent':agent}});
  assert.equal(res.status,200);
  const body=await res.text();
  const url=body.match(/\*\*Endpoint:\*\*\s*[\x60]?(https:\/\/[a-z0-9-]+\.upstash\.io)[\x60]?/i)?.[1];
  token=body.match(/\*\*Token:\*\*\s*[\x60]?([A-Za-z0-9_+=/-]+)[\x60]?/i)?.[1];
  assert.ok(url&&token&&token.length>20);
  const u=new URL(url);assert.equal(u.origin,url);assert.ok(u.hostname.endsWith('.upstash.io'));
  endpoint=url;report('fresh-temporary-provider');
  stage='time';const time=await cmd(['TIME']);assert.equal(time.length,2);assert.ok(Number(time[0])>0);report(stage);
  stage='unauthenticated-denial';await cmd(['GET',keys[0]],false);report(stage);
  stage='set-nx-and-exact-bytes';const value='synthetic ü Δ {"x":1}';
  assert.equal(await cmd(['SET',keys[0],value,'NX','PX','120000']),'OK');
  assert.equal(await cmd(['SET',keys[0],'other','NX','PX','120000']),null);
  assert.equal(await cmd(['GET',keys[0]]),value);
  assert.equal(await cmd(['TYPE',keys[0]]),'string');
  assert.equal(await cmd(['GET',prefix+'absent']),null);
  const ttl=await cmd(['PTTL',keys[0]]);assert.ok(ttl>0&&ttl<=120000);report(stage);
  stage='hash-nx';assert.equal(await cmd(['HSETNX',keys[1],'generation','1']),1);
  assert.equal(await cmd(['HSETNX',keys[1],'generation','2']),0);
  assert.equal(await cmd(['HGET',keys[1],'generation']),'1');
  assert.equal(await cmd(['EXPIRE',keys[1],'120']),1);report(stage);
  stage='lua-compare-and-set';assert.equal(await cmd(['SET',keys[2],'v1','EX','120']),'OK');
  const lua="if redis.call('GET',KEYS[1]) ~= ARGV[1] then return 0 end redis.call('SET',KEYS[1],ARGV[2],'EX',120) return 1";
  assert.equal(await cmd(['EVAL',lua,'1',keys[2],'v1','v2']),1);
  assert.equal(await cmd(['EVAL',lua,'1',keys[2],'v1','wrong']),0);
  assert.equal(await cmd(['GET',keys[2]]),'v2');report(stage);
  stage='multi-key-read';assert.equal(await cmd(['MSET',keys[3],'x',keys[4],'y']),'OK');
  assert.deepEqual(await cmd(['MGET',keys[3],keys[4]]),['x','y']);
  await cmd(['EXPIRE',keys[3],'120']);await cmd(['EXPIRE',keys[4],'120']);report(stage);
}catch{failure=true;console.log(JSON.stringify({stage,status:'failed-or-unavailable',details:'redacted'}))}
finally{
  if(endpoint&&token){try{await cmd(['DEL',...keys]);assert.deepEqual(await cmd(['MGET',keys[0],keys[2],keys[3],keys[4]]),[null,null,null,null]);assert.equal(await cmd(['EXISTS',keys[1]]),0);clean=true}catch{failure=true}}
  console.log(JSON.stringify({candidate,scope:'temporary-redis-rest-only',passed,requests,clean,fullProviderAcceptance:false,releaseAuthorized:false}));
  if(failure||!clean||passed!==7)process.exitCode=1;
}
