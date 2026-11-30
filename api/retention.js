import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {syntheticRetentionPlan,applySyntheticRetention,syntheticPrivacySummary,syntheticReadableIds} from '../scripts/synthetic-retention.mjs';
const endpoint='https://secure-chimp-230245.upstash.io',candidate='a78cae924d07e4022f334806a92e35b1f20e97ce';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');const start=performance.now(),rw=process.env.UPSTASH_REDIS_REST_TOKEN,ro=process.env.KV_REST_API_READ_ONLY_TOKEN;
 const scope={candidate,scope:'permanent-isolated-redis-synthetic-retention',releaseAuthorized:false};
 if(req.method!=='GET'||Date.now()>Date.parse('2026-12-01T20:00:00Z')||process.env.VERCEL_ENV!=='production'||process.env.UPSTASH_REDIS_REST_URL!==endpoint||!rw||!ro||rw===ro||process.env.KV_REST_API_URL||process.env.KV_REST_API_TOKEN||process.env.BLIZZARD_CLIENT_SECRET)return res.status(403).json({...scope,error:'isolation guard'});
 const now=Date.now(),day=86400000,prefix='dalton-qa:retention:'+randomUUID()+':';
 const rec=(id,subject,kind,age,refs=[],hold=false)=>({id:'fixture-'+id,subject:'fixture-'+subject,kind,originMs:now-age*day,references:refs.map(r=>'fixture-'+r),hold});
 const records=[rec('old-raw','a','blizzard-raw',31),rec('old-derived','a','blizzard-derived',40),rec('young','a','blizzard-raw',1),rec('held','b','blizzard-raw',40,[],true),rec('referenced','b','blizzard-raw',40),rec('reference','c','reference',1,['referenced']),rec('observation','a','dalton-observation',50),rec('independent','b','dalton-observation',50)];
 const keys=records.map(r=>prefix+r.id),ttlKey=prefix+'ttl';const all=[...keys,ttlKey];
 let requests=0,stage='initial',failed=false,clean=false;const checks=[];
 const pass=(name,detail={})=>checks.push({name,passed:true,...detail});
 async function cmd(args,role='rw'){
  assert.ok(++requests<=75&&performance.now()-start<20000);
  const op=args[0],used=op==='EVAL'?args.slice(3,3+Number(args[2])):['MGET','DEL','EXISTS'].includes(op)?args.slice(1):[args[1]];
  assert.ok(['GET','SET','MGET','EVAL','DEL','EXISTS','PTTL'].includes(op)&&used.every(k=>all.includes(k)));
  const r=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+(role==='ro'?ro:rw),'Content-Type':'application/json'},body:JSON.stringify(args),redirect:'error',signal:AbortSignal.timeout(4000)});
  assert.equal(r.status,200);const j=await r.json();assert.ok(Object.hasOwn(j,'result')&&!j.error);return j.result;
 }
 async function snapshot(){return await cmd(['MGET',...keys],'ro')}
 const lua="local n=tonumber(ARGV[1]); for i=1,n do if redis.call('GET',KEYS[i])~=ARGV[i+1] then return 0 end end; for i=n+2,#ARGV do redis.call('DEL',KEYS[tonumber(ARGV[i])]) end; return 1";
 const apply=async(plan,expected)=>{const wanted=plan.deletions.map(id=>records.findIndex(x=>x.id===id)+1);assert.ok(wanted.every(n=>n>0));return cmd(['EVAL',lua,String(keys.length),...keys,String(keys.length),...expected,...wanted.map(String)])};
 try{
  assert.equal(await cmd(['EXISTS',...all]),0);
  for(let i=0;i<keys.length;i++)assert.equal(await cmd(['SET',keys[i],JSON.stringify(records[i]),'NX','EX','600']),'OK');
  const before=await snapshot();assert.deepEqual(before,records.map(r=>JSON.stringify(r)));pass('synthetic-inventory-real-redis');
  stage='retention-plan';const plan=syntheticRetentionPlan(records,now);assert.deepEqual(plan.deletions,['fixture-old-derived','fixture-old-raw']);assert.deepEqual(plan.blocked,['fixture-referenced']);
  const readable=syntheticReadableIds(records,now);assert.ok(!readable.includes('fixture-held')&&!readable.includes('fixture-referenced')&&!readable.includes('fixture-old-raw'));pass(stage,{expiredNotReadableEvenIfHeld:true,blockedReferences:plan.blocked.length});
  stage='privacy-summary-and-erasure-plan';const summary=syntheticPrivacySummary(records,'fixture-a');assert.equal(summary.counts['blizzard-raw'],2);
  const erase=syntheticRetentionPlan(records,now,{removeSubject:'fixture-a'});assert.deepEqual(erase.deletions,['fixture-observation','fixture-old-derived','fixture-old-raw','fixture-young']);pass(stage,{subjectEraseCount:erase.deletions.length});
  stage='stale-plan-denial';const changed={...records[3],hold:false};await cmd(['SET',keys[3],JSON.stringify(changed),'KEEPTTL']);
  assert.equal(await apply(plan,before),0);assert.equal(await cmd(['EXISTS',...keys]),keys.length);await cmd(['SET',keys[3],before[3],'KEEPTTL']);pass(stage);
  stage='atomic-real-erase';const expectedRemaining=applySyntheticRetention(records,erase).map(r=>r.id);assert.equal(await apply(erase,before),1);
  const after=await snapshot();for(let i=0;i<keys.length;i++)assert.equal(after[i],expectedRemaining.includes(records[i].id)?before[i]:null);
  assert.equal(await apply(erase,before),0);pass(stage,{deleted:erase.deletions.length,retained:expectedRemaining.length,independentSubjectPreserved:true});
  stage='physical-ttl';await cmd(['SET',ttlKey,'synthetic-expiring','NX','PX','500']);assert.ok(await cmd(['PTTL',ttlKey],'ro')>0);await delay(850);assert.equal(await cmd(['GET',ttlKey],'ro'),null);pass(stage);
 }catch(e){failed=true;checks.push({name:stage,passed:false,errorType:e.name})}
 finally{try{await cmd(['DEL',...all]);clean=await cmd(['EXISTS',...all])===0}catch{failed=true}}
 return res.status(!failed&&clean&&checks.length===6?200:503).json({...scope,checks,requests,elapsedMs:Math.round(performance.now()-start),clean,fullProviderAcceptance:false});
}