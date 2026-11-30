// Read-only-role acceptance probe for a single synthetic Redis/Blob fixture.
// No deployment, no provisioning, no production data, no store master credential.
// This is not a full B1 acceptance. An independent reviewer must run it.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const candidate='819dc2fa103f7cae12983f80ee4df5e3d16856f5';
const endpoint='https://secure-chimp-230245.upstash.io';
const blobHost='ipve7ikkya7pg4rh.private.blob.vercel-storage.com';
const digest=b=>createHash('sha256').update(b).digest('hex');
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,160}$/.test(x);
export function validateReviewerInputs(m,now=Date.now()){
 assert.equal(m.schema,1);assert.equal(m.candidate,candidate);
 assert.equal(m.labProjectId,'prj_XQktIrkbpxE8nnsfkNHhta5uaL2x');
 assert.equal(m.labBlobId,'store_IPvE7iKkyA7pg4rh');
 assert.equal(m.redisEndpoint,endpoint);
 assert.ok(id(m.labRedisId)&&id(m.productionRedisId)&&id(m.productionBlobId));
 assert.notEqual(m.labRedisId,m.productionRedisId);assert.notEqual(m.labBlobId,m.productionBlobId);
 assert.ok(id(m.operatorId)&&id(m.reviewerId)&&m.operatorId!==m.reviewerId);
 assert.equal(m.independentRoleConfirmed,true);
 assert.equal(m.syntheticOnly,true);
 assert.ok(m.budget&&m.budget.noNewFixedCosts===true&&m.budget.independentAttestation===true);
 for(const k of ['settledAdditionalCostUsdCents','reservedAdditionalCostUsdCents'])assert.ok(Number.isInteger(m.budget[k])&&m.budget[k]>=0);
 assert.ok(m.budget.settledAdditionalCostUsdCents+m.budget.reservedAdditionalCostUsdCents<=500);
 assert.ok(Number.isSafeInteger(m.expiresAt)&&m.expiresAt>now&&m.expiresAt<=now+600000);
 assert.ok(typeof m.nonce==='string'&&/^[a-f0-9]{32}$/.test(m.nonce));
 assert.equal(m.key,'dalton-qa:b1:'+m.nonce);
 assert.equal(m.value,'dalton-synthetic-b1:'+m.nonce);
 assert.equal(m.blobPath,'qa/b1/'+m.nonce+'/review.bin');
 assert.ok(Number.isInteger(m.blobBytes)&&m.blobBytes>0&&m.blobBytes<=4096);
 assert.match(m.blobSha256,/^[a-f0-9]{64}$/);
 const u=new URL(m.signedGetUrl);
 assert.ok(u.protocol==='https:'&&u.hostname===blobHost&&!u.username&&!u.password&&!u.port&&!u.hash);
 assert.equal(u.pathname,'/'+m.blobPath);assert.ok(u.searchParams.has('vercel-blob-delegation')&&u.searchParams.has('vercel-blob-signature'));
 return {signed:u.href,unsigned:u.origin+u.pathname};
}
export async function reviewFixture(m,{readToken,transport=fetch,now=Date.now}={}){
 const {signed,unsigned}=validateReviewerInputs(m,now());
 assert.ok(typeof readToken==='string'&&readToken.length>20);
 let requests=0;
 const send=async(url,options)=>{
  assert.ok(now()<m.expiresAt&&++requests<=16,'review request/expiry guard');
  return transport(url,{...options,redirect:'error',signal:AbortSignal.timeout(5000),cache:'no-store'});
 };
 const redis=async(args)=>{
  const response=await send(endpoint,{method:'POST',headers:{Authorization:'Bearer '+readToken,'Content-Type':'application/json'},body:JSON.stringify(args)});
  const body=await response.json();
  return {status:response.status,body};
 };
 const read=async()=>{const r=await redis(['GET',m.key]);assert.equal(r.status,200);assert.equal(r.body.result,m.value);};
 // Require a genuine provider denial, never a network error or a 5xx.
 const deniedRedis=async(args)=>{
  const r=await redis(args);assert.ok([400,401,403].includes(r.status)||r.status===200&&typeof r.body.error==='string');
  assert.match(String(r.body.error??''),/read.?only|not allowed|permission|unauthori[sz]ed|forbidden|denied/i);
  await read();
 };
 const readBlob=async()=>{const r=await send(signed,{method:'GET'});assert.equal(r.status,200);
  const bytes=Buffer.from(await r.arrayBuffer());assert.equal(bytes.length,m.blobBytes);assert.equal(digest(bytes),m.blobSha256);return bytes;};
 await read();await deniedRedis(['SET',m.key,m.value,'KEEPTTL']);
 await deniedRedis(['DEL',m.key]);
 await deniedRedis(['EVAL',"return redis.call('SET',KEYS[1],ARGV[1],'KEEPTTL')",'1',m.key,m.value]);
 const bytes=await readBlob();
 const anonymous=await send(unsigned,{method:'GET'});assert.ok([401,403].includes(anonymous.status));
 const mutation=await send(signed,{method:'PUT',body:bytes,headers:{'Content-Type':'application/octet-stream'}});
 assert.ok([400,401,403,405].includes(mutation.status));await readBlob();
 // Negative DELETE must target only the expressly sacrificial test object.
 const deletion=await send(signed,{method:'DELETE'});assert.ok([400,401,403,405].includes(deletion.status));await readBlob();
 return {candidate,scope:'single synthetic object and Redis fixture; independent reviewer run required',reviewerId:m.reviewerId,nonce:m.nonce,redisRead:true,redisWriteDenied:true,blobSignedRead:true,blobAnonymousDenied:true,blobWriteDenied:true,blobDeleteDenied:true,blobSha256:m.blobSha256,requests,completedAt:new Date(now()).toISOString(),releaseAuthorized:false,externalCaseClosed:false};
}
