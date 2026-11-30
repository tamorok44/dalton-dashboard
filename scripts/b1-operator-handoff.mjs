// Operator and reviewer handoff for a single sacrificial synthetic fixture.
// No deployment, no provisioning, no production credentials. Offline test by default.
// Live execution requires explicit external role and cost attestations.
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {validateReviewerInputs,reviewFixture} from './b1-independent-review.mjs';
const endpoint='https://secure-chimp-230245.upstash.io';
const host='ipve7ikkya7pg4rh.private.blob.vercel-storage.com';
const candidate='819dc2fa103f7cae12983f80ee4df5e3d16856f5';
const sha=b=>createHash('sha256').update(b).digest('hex');
const bytesFor=nonce=>Buffer.from('Dalton synthetic B1 '+nonce,'utf8');
const maxAge=600000;
function fixture(approval,nonce,now){
 assert.equal(approval.liveProviderTestApproved,true);
 assert.ok(approval.budget?.reservedAdditionalCostUsdCents>0,'Positive cost reservation required');
 const blobPath='qa/b1/'+nonce+'/review.bin',bytes=bytesFor(nonce);
 const fields=['candidate','labProjectId','labBlobId','labRedisId','productionRedisId','productionBlobId','redisEndpoint','operatorId','reviewerId','independentRoleConfirmed','syntheticOnly','liveProviderTestApproved','budget'];
 assert.ok(Object.keys(approval).every(k=>fields.includes(k)),'Unexpected approval field');
 assert.ok(Object.keys(approval.budget).every(k=>['noNewFixedCosts','independentAttestation','settledAdditionalCostUsdCents','reservedAdditionalCostUsdCents'].includes(k)),'Unexpected budget field');
 assert.equal(approval.candidate,candidate);
 const m={...approval,schema:1,candidate,nonce,key:'dalton-qa:b1:'+nonce,value:'dalton-synthetic-b1:'+nonce,blobPath,blobBytes:bytes.length,blobSha256:sha(bytes),expiresAt:now+maxAge};
 validateReviewerInputs({...m,signedGetUrl:'https://'+host+'/'+blobPath+'?vercel-blob-delegation=preflight&vercel-blob-signature=preflight'},now);
 return m;
}
async function check(m,io){
 assert.equal(await io.redisGet(m.key),m.value);
 const bytes=await io.blobRead(m.blobPath);
 assert.ok(Buffer.isBuffer(bytes)&&bytes.length===m.blobBytes&&sha(bytes)===m.blobSha256);
}
export async function prepareB1(approval,io,{now=Date.now,nonce=randomBytes(16).toString('hex'),journal}={}){
 const m=fixture(approval,nonce,now());
 assert.equal(typeof journal,'function','Private durable journal required before provider writes');
 // Verify approval and known target identity before provider access.
 await journal({...m,state:'planned',releaseAuthorized:false});
 assert.equal(await io.redisGet(m.key),null,'Unexpected existing Redis fixture');
 assert.deepEqual(await io.blobPaths(m.blobPath),[],'Unexpected existing Blob fixture');
 await io.redisCreate(m.key,m.value,900);
 await io.blobCreate(m.blobPath,bytesFor(m.nonce));
 await check(m,io);
 const signedGetUrl=await io.signGet(m.blobPath,m.expiresAt);
 const handoff={...m,signedGetUrl};
 validateReviewerInputs(handoff,now());
 await journal({...m,state:'prepared',releaseAuthorized:false});
 return handoff;
}
export async function finishB1(m,report,io,{now=Date.now}={}){
 validateReviewerInputs(m,Math.min(now(),m.expiresAt-1));
 assert.equal(report.candidate,candidate);assert.equal(report.reviewerId,m.reviewerId);
 assert.equal(report.nonce,m.nonce);assert.equal(report.blobSha256,m.blobSha256);
 assert.ok(Number.isFinite(Date.parse(report.completedAt))&&Date.parse(report.completedAt)<=m.expiresAt&&Date.parse(report.completedAt)>=m.expiresAt-maxAge);
 for(const k of ['redisRead','redisWriteDenied','blobSignedRead','blobAnonymousDenied','blobWriteDenied','blobDeleteDenied'])assert.equal(report[k],true);
 assert.equal(report.externalCaseClosed,false);assert.equal(report.releaseAuthorized,false);
 // Never delete a mismatched fixture. Failed tests remain visible for investigation.
 await check(m,io);
 await io.redisRemoveExact(m.key,m.value);
 await io.blobRemoveExact(m.blobPath,m.blobSha256);
 assert.equal(await io.redisGet(m.key),null);
 assert.deepEqual(await io.blobPaths(m.blobPath),[]);
 return {candidate,nonce:m.nonce,reviewerId:m.reviewerId,fixtureReadbackVerified:true,selectiveCleanupVerified:true,completedAt:new Date(now()).toISOString(),releaseAuthorized:false,externalCaseClosed:false};
}
// Recovery of the operator's own planned fixture. Does not confer a pass.
export async function abortB1(journal,io){
 assert.ok(['planned','prepared'].includes(journal.state));
 const {state,releaseAuthorized,...fields}=journal;
 assert.equal(releaseAuthorized,false);
 const {schema,nonce,key,value,blobPath,blobBytes,blobSha256,expiresAt,...approval}=fields;
 const expected=fixture(approval,nonce,expiresAt-maxAge);
 assert.deepEqual(fields,expected);
 const redisValue=await io.redisGet(key),paths=await io.blobPaths(blobPath);
 assert.ok(redisValue===null||redisValue===value,'Mismatched Redis fixture; manual review required');
 assert.ok(paths.length===0||paths.length===1&&paths[0]===blobPath);
 if(paths.length){
  const bytes=await io.blobRead(blobPath);
  assert.ok(Buffer.isBuffer(bytes)&&sha(bytes)===blobSha256,'Mismatched Blob fixture; manual review required');
 }
 // Verify both contents before deleting either.
 if(redisValue!==null)await io.redisRemoveExact(key,value);
 if(paths.length)await io.blobRemoveExact(blobPath,blobSha256);
 assert.equal(await io.redisGet(key),null);assert.deepEqual(await io.blobPaths(blobPath),[]);
 return {candidate,nonce,aborted:true,selectiveCleanupVerified:true,externalCaseClosed:false,releaseAuthorized:false};
}
export function liveOperatorIO({redisToken,blobToken,sdk,transport=fetch}){
 assert.ok(typeof redisToken==='string'&&redisToken.length>20);
 assert.ok(typeof blobToken==='string'&&blobToken.toLowerCase().startsWith('vercel_blob_rw_ipve7ikkya7pg4rh_'));
 assert.ok(['list','put','get','del','issueSignedToken','presignUrl'].every(k=>typeof sdk[k]==='function'));
 let requests=0;
 const limit=()=>assert.ok(++requests<=32);
 const keyOK=k=>assert.match(k,/^dalton-qa:b1:[a-f0-9]{32}$/);
 const pathOK=p=>assert.match(p,/^qa\/b1\/[a-f0-9]{32}\/review\.bin$/);
 const redis=async(args)=>{limit();const r=await transport(endpoint,{method:'POST',headers:{Authorization:'Bearer '+redisToken,'Content-Type':'application/json'},body:JSON.stringify(args),redirect:'error',signal:AbortSignal.timeout(5000)});assert.equal(r.status,200);const j=await r.json();assert.ok(Object.hasOwn(j,'result')&&!j.error);return j.result};
 const opts=()=>({token:blobToken,abortSignal:AbortSignal.timeout(5000)});
 const blobRead=async p=>{pathOK(p);limit();const r=await sdk.get(p,{...opts(),access:'private',useCache:false});assert.equal(r.statusCode,200);assert.equal(r.blob.pathname,p);assert.equal(new URL(r.blob.url).hostname,host);const bytes=Buffer.from(await new Response(r.stream).arrayBuffer());assert.ok(bytes.length<=4096);return bytes};
 return {
  async redisGet(k){keyOK(k);return redis(['GET',k])},
  async redisCreate(k,v,seconds){keyOK(k);assert.equal(v,'dalton-synthetic-b1:'+k.split(':').at(-1));assert.equal(seconds,900);assert.equal(await redis(['SET',k,v,'NX','EX',String(seconds)]),'OK')},
  async redisRemoveExact(k,v){keyOK(k);assert.equal(v,'dalton-synthetic-b1:'+k.split(':').at(-1));assert.equal(await redis(['EVAL',"if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0",'1',k,v]),1)},
  async blobPaths(p){pathOK(p);limit();const r=await sdk.list({...opts(),prefix:p,limit:10});assert.equal(r.hasMore,false);return r.blobs.map(x=>{assert.equal(x.pathname,p);assert.equal(new URL(x.url).hostname,host);return x.pathname})},
  async blobCreate(p,b){pathOK(p);assert.ok(b.equals(bytesFor(p.split('/')[2])));limit();const r=await sdk.put(p,b,{...opts(),access:'private',allowOverwrite:false,addRandomSuffix:false,contentType:'application/octet-stream'});assert.equal(r.pathname,p);assert.equal(new URL(r.url).hostname,host)},
  blobRead,
  async signGet(p,expiry){pathOK(p);assert.ok(expiry>Date.now()&&expiry<=Date.now()+maxAge);limit();const signed=await sdk.issueSignedToken({...opts(),pathname:p,operations:['get'],validUntil:expiry});const result=await sdk.presignUrl(signed,{pathname:p,operation:'get',validUntil:expiry,useCache:false});return result.presignedUrl},
  async blobRemoveExact(p,hash){pathOK(p);assert.equal(sha(await blobRead(p)),hash);limit();await sdk.del('https://'+host+'/'+p,opts())}
 }
}
export {reviewFixture};
