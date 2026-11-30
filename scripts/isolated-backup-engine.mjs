// Isolated recovery component. No provider credentials, network or production activation.
import assert from 'node:assert/strict';
import {createHash,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
const MAX=128*1024*1024,MAX_KEYS=20000,MAX_DUMP=16*1024*1024;
const sha=b=>createHash('sha256').update(b).digest('hex');
const digest=v=>sha(JSON.stringify(v));
const sorted=x=>[...x].sort((a,b)=>a<b?-1:a>b?1:0);
const b64=(x,max=MAX_DUMP)=>{assert.equal(typeof x,'string');assert.ok(x.length<=Math.ceil(max/3)*4);const b=Buffer.from(x,'base64');assert.equal(b.toString('base64'),x);assert.ok(b.length<=max);return b};
const types=new Set(['string','hash','list','set','zset']);
const matchSha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const safeId=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,160}$/.test(x);
const safePath=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9/_.-]{0,300}$/.test(x)&&!x.split('/').some(s=>!s||s==='.'||s==='..');
const cleanKey=x=>typeof x==='string'&&x.length<=512&& /^(?:[A-Za-z0-9_.:~!'()*-]|%[A-F0-9]{2})+$/.test(x);
const canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v;
const equal=(a,b)=>assert.deepEqual(canon(a),canon(b));
const rowCore=r=>({key:r.key,type:r.type,content:r.content});
const validateContent=(type,value)=>{
 if(type==='string'){b64(value);return}
 assert.ok(Array.isArray(value));
 if(type==='hash'){assert.ok(value.every(x=>Array.isArray(x)&&x.length===2));for(const p of value)p.forEach(x=>b64(x));assert.equal(new Set(value.map(x=>x[0])).size,value.length);equal(value,[...value].sort((a,b)=>a[0]<b[0]?-1:1))}
 else {value.forEach(x=>b64(x));if(type==='set'){assert.equal(new Set(value).size,value.length);equal(value,sorted(value))}if(type==='zset')assert.equal(value.length%2,0)}
};
function validateRow(r){
 assert.ok(cleanKey(r.key)&&types.has(r.type)&&Number.isSafeInteger(r.expiresAt)&&(r.expiresAt===-1||r.expiresAt>0));
 assert.ok(['restore','quarantine'].includes(r.disposition));validateContent(r.type,r.content);
 const bytes=b64(r.dump);assert.ok(bytes.length>8&&sha(bytes)===r.dumpSha256);
 // Every authorization/lock/budget key is kept encrypted but never restored.
 if(/(?:addon-device|(?:^|:)lock(?::|$)|permit|cooldown|budget|revok|enroll|quota)/i.test(r.key))assert.equal(r.disposition,'quarantine');
}
const blobCore=b=>({path:b.path,bytes:b.bytes,sha256:b.sha256});
function validateBlob(b){assert.ok(safePath(b.path)&&matchSha(b.sha256));const bytes=b64(b.data);assert.equal(bytes.length,b.bytes);assert.equal(sha(bytes),b.sha256);}
function validateBundle(bundle,expected){
 assert.equal(bundle.schema,1);assert.equal(bundle.scope,'isolated-only');assert.ok(safeId(bundle.sourceRedisId)&&safeId(bundle.sourceBlobId)&&/^[a-f0-9]{40}$/.test(bundle.commit));
 assert.ok(Number.isSafeInteger(bundle.capturedAt)&&bundle.capturedAt>0);
 assert.ok(Array.isArray(bundle.rows)&&bundle.rows.length<=MAX_KEYS&&Array.isArray(bundle.blobs)&&bundle.blobs.length<=MAX_KEYS);
 for(const r of bundle.rows)validateRow(r);for(const b of bundle.blobs)validateBlob(b);
 equal(bundle.rows.map(r=>r.key),sorted(new Set(bundle.rows.map(r=>r.key))));equal(bundle.blobs.map(b=>b.path),sorted(new Set(bundle.blobs.map(b=>b.path))));
 assert.ok(matchSha(expected));assert.equal(digest(bundle),expected);
}
export function sealBackup(bundle,key){
 assert.ok(Buffer.isBuffer(key)&&key.length===32);
 const plain=Buffer.from(JSON.stringify(bundle));assert.ok(plain.length<=MAX);
 const sha256=sha(plain);validateBundle(bundle,sha256);
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
 cipher.setAAD(Buffer.from('dalton-isolated-backup-v1'));
 const data=Buffer.concat([cipher.update(plain),cipher.final()]);
 return {schema:1,iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),data:data.toString('base64'),sha256};
}
export function openBackup(sealed,key,expected){
 assert.equal(sealed.schema,1);assert.ok(Buffer.isBuffer(key)&&key.length===32);
 const iv=b64(sealed.iv,12),tag=b64(sealed.tag,16);assert.equal(iv.length,12);assert.equal(tag.length,16);
 const decipher=createDecipheriv('aes-256-gcm',key,iv);decipher.setAAD(Buffer.from('dalton-isolated-backup-v1'));decipher.setAuthTag(tag);
 const bytes=Buffer.concat([decipher.update(b64(sealed.data,MAX)),decipher.final()]);assert.equal(sha(bytes),expected);assert.equal(sealed.sha256,expected);
 const bundle=JSON.parse(bytes.toString('utf8'));validateBundle(bundle,expected);return bundle;
}
async function scanRedis(redis){
 const keys=await redis.keys();assert.ok(Array.isArray(keys)&&keys.length<=MAX_KEYS&&keys.every(cleanKey));
 assert.equal(new Set(keys).size,keys.length);return sorted(keys);
}
function byteBudget(){
 let bytes=0;
 return row=>{bytes+=Buffer.byteLength(JSON.stringify(row));assert.ok(bytes<=MAX,'Backup inventory exceeds byte limit')};
}
async function captureRows(redis,policy,withDump,account=byteBudget()){
 const result=[];
 for(const key of await scanRedis(redis)){
  assert.ok(Object.hasOwn(policy,key),'Unclassified Redis key');
  const r=await redis.read(key);
  assert.equal(r.key,key);assert.ok(types.has(r.type));validateContent(r.type,r.content);
  assert.ok(Number.isSafeInteger(r.expiresAt)&&(r.expiresAt===-1||r.expiresAt>Date.now()+5000),'unstable expiry');
  const row={...r,disposition:policy[key]};
  if(withDump){row.dump=await redis.dump(key);row.dumpSha256=sha(b64(row.dump));validateRow(row);}
  account(row);result.push(row);
 }
 equal(result.map(r=>r.key),sorted(Object.keys(policy)));
 return result;
}
async function captureBlobs(blob,account=byteBudget()){
 const paths=await blob.paths();assert.ok(Array.isArray(paths)&&paths.length<=MAX_KEYS&&paths.every(safePath));assert.equal(new Set(paths).size,paths.length);
 const rows=[];
 for(const path of sorted(paths)){const data=await blob.read(path);assert.ok(Buffer.isBuffer(data)&&data.length<=MAX_DUMP);const row={path,bytes:data.length,sha256:sha(data),data:data.toString('base64')};account(row);rows.push(row)}
 return rows;
}
export async function captureBackup({redis,blob,policy,commit,freezeAttested}){
 assert.equal(freezeAttested,true,'External freeze attestation required');assert.ok(safeId(redis.id)&&safeId(blob.id)&&redis.id!==blob.id);
 assert.ok(policy&&Object.values(policy).every(x=>['restore','quarantine'].includes(x)));
 const capturedAt=Date.now();
 const account=byteBudget();
 const rows=await captureRows(redis,policy,true,account),blobs=await captureBlobs(blob,account);
 // Distinct readback, not a derivation from the DUMP payload. Detect drift.
 const independent=await captureRows(redis,policy,false),independentBlobs=await captureBlobs(blob);
 equal(rows.map(({dump,dumpSha256,...r})=>r),independent);equal(blobs.map(blobCore),independentBlobs.map(blobCore));
 const bundle={schema:1,scope:'isolated-only',commit,sourceRedisId:redis.id,sourceBlobId:blob.id,capturedAt,rows,blobs};
 assert.ok(Buffer.byteLength(JSON.stringify(bundle))<=MAX);
 const expected=digest(bundle);validateBundle(bundle,expected);return {bundle,expected};
}
export async function restoreBackup({bundle,expected,redis,blob,approvedTarget,productionIds,readersClosed,writerCredentialsRevoked,dumpVerifier,onProgress=async()=>{}}){
 validateBundle(bundle,expected);
 bundle=structuredClone(bundle);
 assert.equal(readersClosed,true);assert.equal(writerCredentialsRevoked,true);
 assert.ok(Array.isArray(productionIds)&&productionIds.length>=2&&productionIds.every(safeId));
 assert.ok(approvedTarget&&approvedTarget.redisId===redis.id&&approvedTarget.blobId===blob.id);
 const ids=[redis.id,blob.id,bundle.sourceRedisId,bundle.sourceBlobId,...productionIds];assert.ok(ids.every(safeId)&&new Set(ids).size===ids.length);
 assert.ok(dumpVerifier&&safeId(dumpVerifier.id)&&!ids.includes(dumpVerifier.id)&&
  typeof dumpVerifier.readDump==='function','Independent isolated DUMP verifier required');
 const allowed=new Map(bundle.rows.filter(r=>r.disposition==='restore').map(r=>[r.key,r]));
 const blobMap=new Map(bundle.blobs.map(b=>[b.path,b]));
 const checkRow=async(key)=>{
  const expected=allowed.get(key);assert.ok(expected,'Unexpected or quarantined key');
  const actual=await redis.read(key);equal(rowCore(actual),rowCore(expected));
  if(expected.expiresAt===-1)assert.equal(actual.expiresAt,-1);
  else assert.ok(actual.expiresAt>0&&actual.expiresAt<=expected.expiresAt&&actual.expiresAt>=expected.expiresAt-2000,'Unsafe restored expiry');
 };
 const checkBlob=async path=>{const e=blobMap.get(path);assert.ok(e,'Unexpected blob');const b=await blob.read(path);assert.equal(b.length,e.bytes);assert.equal(sha(b),e.sha256)};
 // Validate the entire target subset before writes. An interrupted restore can
 // resume only on the same isolated destination with matching contents.
 const initial=new Set(await scanRedis(redis)),paths=await blob.paths();
 assert.ok(Array.isArray(paths)&&paths.length<=MAX_KEYS&&paths.every(safePath)&&new Set(paths).size===paths.length);
 const initialBlobs=new Set(paths);
 for(const k of initial)await checkRow(k);for(const path of initialBlobs)await checkBlob(path);
 // Decode all eligible DUMPs in a separate disposable verifier, before the
 // first write to either target. Its type/content must match the independent
 // capture, not a digest derived from the same DUMP.
 for(const r of allowed.values()){
  const decoded=await dumpVerifier.readDump(b64(r.dump));
  assert.equal(decoded?.type,r.type,'DUMP type differs from independent capture');
  validateContent(decoded.type,decoded.content);
  equal(decoded.content,r.content);
 }
 for(const r of allowed.values())if(r.expiresAt>0)assert.ok(r.expiresAt>Date.now()+5000,'Expired data needs a reviewed new restore plan');
 for(const b of bundle.blobs){
  if(!initialBlobs.has(b.path)){await blob.putIfAbsent(b.path,b64(b.data));await checkBlob(b.path)}
  await onProgress({kind:'blob',id:b.path});
 }
 for(const r of allowed.values()){
  if(!initial.has(r.key)){if(r.expiresAt>0)assert.ok(r.expiresAt>Date.now()+1000,'Restore TTL elapsed');await redis.restoreIfAbsent(r.key,b64(r.dump),r.expiresAt===-1?0:r.expiresAt-1000);await checkRow(r.key)}
  await onProgress({kind:'redis',id:r.key});
 }
 equal(await scanRedis(redis),sorted(allowed.keys()));for(const k of allowed.keys())await checkRow(k);
 equal(sorted(await blob.paths()),sorted(blobMap.keys()));for(const path of blobMap.keys())await checkBlob(path);
 return {scope:'isolated-only',redisVerified:allowed.size,quarantined:bundle.rows.length-allowed.size,blobsVerified:bundle.blobs.length,activationAuthorized:false,releaseAuthorized:false};
}
