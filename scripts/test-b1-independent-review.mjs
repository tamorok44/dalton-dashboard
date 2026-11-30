import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {reviewFixture,validateReviewerInputs} from './b1-independent-review.mjs';
const now=Date.now(),nonce='a'.repeat(32),bytes=Buffer.from('synthetic only');
const blobPath='qa/b1/'+nonce+'/review.bin',url='https://ipve7ikkya7pg4rh.private.blob.vercel-storage.com/'+blobPath;
const m={schema:1,candidate:'819dc2fa103f7cae12983f80ee4df5e3d16856f5',labProjectId:'prj_XQktIrkbpxE8nnsfkNHhta5uaL2x',labBlobId:'store_IPvE7iKkyA7pg4rh',labRedisId:'test-fixture',productionRedisId:'prod-fixture',productionBlobId:'store_prod_fixture',redisEndpoint:'https://secure-chimp-230245.upstash.io',operatorId:'fixture-operator',reviewerId:'fixture-reviewer',independentRoleConfirmed:true,syntheticOnly:true,budget:{noNewFixedCosts:true,independentAttestation:true,settledAdditionalCostUsdCents:100,reservedAdditionalCostUsdCents:25},expiresAt:now+300000,nonce,key:'dalton-qa:b1:'+nonce,value:'dalton-synthetic-b1:'+nonce,blobPath,blobBytes:bytes.length,blobSha256:createHash('sha256').update(bytes).digest('hex'),signedGetUrl:url+'?vercel-blob-delegation=synthetic&vercel-blob-signature=synthetic'};
let calls=0;
const mock=async(u,o)=>{calls++;assert.equal(o.redirect,'error');if(u===m.redisEndpoint){const a=JSON.parse(o.body);return a[0]==='GET'?Response.json({result:m.value}):Response.json({error:'READONLY permission denied'},{status:403})}
 assert.ok(u===url||u===m.signedGetUrl);if(u===url||o.method!=='GET')return new Response(null,{status:403});return new Response(bytes)};
let checks=0;
const check=()=>checks++;
const out=await reviewFixture(m,{readToken:'synthetic-reader-token-1234567',transport:mock,now:()=>now});assert.equal(out.requests,13);assert.equal(out.externalCaseClosed,false);assert.equal(out.releaseAuthorized,false);check();
for(const patch of [{reviewerId:m.operatorId},{productionRedisId:m.labRedisId},{productionBlobId:m.labBlobId},{redisEndpoint:'https://other.invalid'},{blobPath:'real-file'},{expiresAt:now-1},{signedGetUrl:m.signedGetUrl.replace('ipve7ikkya7pg4rh','elsewhere')},{independentRoleConfirmed:false},{budget:{...m.budget,reservedAdditionalCostUsdCents:500}}]){
 const before=calls;await assert.rejects(reviewFixture({...m,...patch},{readToken:'synthetic-reader-token-1234567',transport:mock,now:()=>now}));assert.equal(calls,before);check();}
 await assert.rejects(reviewFixture(m,{readToken:'synthetic-reader-token-1234567',transport:async(u,o)=>o.method==='PUT'?new Response(null,{status:200}):mock(u,o),now:()=>now}));check();
 await assert.rejects(reviewFixture(m,{readToken:'synthetic-reader-token-1234567',transport:async(u,o)=>u===url?new Response(null,{status:503}):mock(u,o),now:()=>now}));check();
 console.log(JSON.stringify({scope:'offline reviewer orchestration and fail-closed checks only',checks,realProviderRequests:0,releaseAuthorized:false}));
