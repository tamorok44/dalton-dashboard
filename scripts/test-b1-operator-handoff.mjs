import assert from 'node:assert/strict';
import {prepareB1,finishB1,liveOperatorIO} from './b1-operator-handoff.mjs';
const approval={candidate:'819dc2fa103f7cae12983f80ee4df5e3d16856f5',labProjectId:'prj_XQktIrkbpxE8nnsfkNHhta5uaL2x',labBlobId:'store_IPvE7iKkyA7pg4rh',labRedisId:'lab-fixture',productionRedisId:'prod-fixture',productionBlobId:'store_prod_fixture',redisEndpoint:'https://secure-chimp-230245.upstash.io',operatorId:'operator-fixture',reviewerId:'reviewer-fixture',independentRoleConfirmed:true,syntheticOnly:true,liveProviderTestApproved:true,budget:{noNewFixedCosts:true,independentAttestation:true,settledAdditionalCostUsdCents:100,reservedAdditionalCostUsdCents:25}};
const r=new Map(),b=new Map(),journals=[];let calls=0;
const io={redisGet:async k=>{calls++;return r.get(k)??null},blobPaths:async p=>{calls++;return b.has(p)?[p]:[]},redisCreate:async(k,v)=>{calls++;assert.ok(!r.has(k));r.set(k,v)},blobCreate:async(p,v)=>{calls++;assert.ok(!b.has(p));b.set(p,v)},blobRead:async p=>{calls++;return b.get(p)},signGet:async p=>{calls++;return 'https://ipve7ikkya7pg4rh.private.blob.vercel-storage.com/'+p+'?vercel-blob-delegation=synthetic&vercel-blob-signature=synthetic'},redisRemoveExact:async(k,v)=>{calls++;assert.equal(r.get(k),v);r.delete(k)},blobRemoveExact:async p=>{calls++;b.delete(p)}};
const now=Date.now(),opts={now:()=>now,nonce:'b'.repeat(32),journal:async j=>journals.push(j)};
let checks=0;
for(const a of [{...approval,liveProviderTestApproved:false},{...approval,reviewerId:approval.operatorId},{...approval,budget:{...approval.budget,reservedAdditionalCostUsdCents:401}}]){
 const before=calls;await assert.rejects(prepareB1(a,io,opts));assert.equal(calls,before);checks++;
}
await assert.rejects(prepareB1(approval,io,{...opts,journal:undefined}));assert.equal(calls,0);checks++;
const m=await prepareB1(approval,io,opts);assert.deepEqual(journals.map(j=>j.state),['planned','prepared']);assert.ok(!journals.some(j=>j.signedGetUrl));assert.equal(r.size,1);assert.equal(b.size,1);checks++;
await assert.rejects(prepareB1(approval,io,opts));assert.equal(r.size,1);assert.equal(b.size,1);checks++;
const report={candidate:m.candidate,reviewerId:m.reviewerId,nonce:m.nonce,blobSha256:m.blobSha256,completedAt:new Date(now).toISOString(),redisRead:true,redisWriteDenied:true,blobSignedRead:true,blobAnonymousDenied:true,blobWriteDenied:true,blobDeleteDenied:true,externalCaseClosed:false,releaseAuthorized:false};
await assert.rejects(finishB1(m,{...report,nonce:'a'.repeat(32)},io,opts));assert.equal(r.size,1);checks++;
await assert.rejects(finishB1(m,{...report,blobWriteDenied:false},io,opts));assert.equal(r.size,1);checks++;
const original=b.get(m.blobPath);b.set(m.blobPath,Buffer.from('bad'));await assert.rejects(finishB1(m,report,io,opts));assert.equal(r.size,1);b.set(m.blobPath,original);checks++;
const done=await finishB1(m,report,io,opts);assert.equal(done.selectiveCleanupVerified,true);assert.equal(done.externalCaseClosed,false);assert.equal(r.size+b.size,0);checks++;
const sdk=await import('@vercel/blob');assert.throws(()=>liveOperatorIO({redisToken:'synthetic-reader-1234567890',blobToken:'vercel_blob_rw_wrong_fixture',sdk}));checks++;
const live=liveOperatorIO({redisToken:'synthetic-reader-1234567890',blobToken:'vercel_blob_rw_ipve7ikkya7pg4rh_fixture',sdk,transport:async()=>{throw Error('Network disabled')}});
await assert.rejects(live.redisGet('other-key'));checks++;
console.log(JSON.stringify({scope:'offline operator handoff, guards, selective cleanup, pinned SDK exports',checks,realProviderRequests:0,releaseAuthorized:false}));
