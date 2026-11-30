import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {classifyKey,productRecoveryPolicy,validateProductRecoveryPolicy,captureProductBackup,restoreProductBackup,candidate} from './product-recovery-policy.mjs';
import {sealBackup,openBackup} from './isolated-backup-engine.mjs';
const p='dalton-dashboard:',scope='production',token='a'.repeat(64);
let passed=0;const group=name=>{passed++;console.log(JSON.stringify({name,passed:true}))};
const positive=[
 'characters:v1','core:compact:v2:production','data-version:meta:v1',
 'addon-sync:v1:production:fixture-one','addon-summary:v1:production:fixture-two',
 'history:daily:index:v1','history:daily:last:v1','history:changes:v1',
 'live-knowledge:v1:production:index','live-knowledge:v1:production:version','live-knowledge:v1:production:records:v2',
 'live-knowledge:v1:production:record:merchant:1.60.1:id-12:observer:fixture-one'
].map(x=>p+x);
const denied=[
 'addon-device:v1:production:token:'+token,'addon-device:v1:production:invite:'+token,
 'refresh:lock','refresh:lock:permit:fixture-permit','refresh:manual:cooldown','history:daily:lock:2026-11-30',
 'knowledge-media:batch:v1','workshop:foreverdb:master-refresh-lock:v1','workshop:foreverdb:meta-refresh-lock:v1',
 'talent-rules:production:v1:attempt','foreverdb:daily-budget:v1:2026-11-30','foreverdb:minute-budget:v1:2026-11-30',
 'talent-rules:production:v1','media-registry:v1','workshop:foreverdb:master:v2','pet-rules:v1','foreverdb:class-master:v9:mage:current'
].map(x=>p+x);
const keys=[...positive,...denied].sort(),policy=productRecoveryPolicy(keys,scope);
assert.ok(positive.every(k=>policy[k]==='restore'));assert.ok(denied.every(k=>policy[k]==='quarantine'));group('authoritative-vs-quarantine');
for(const k of ['mystery:v99','addon-sync:v1:production:bad:name','live-knowledge:v1:production:unrecognized','addon-device:v1:production:token:bad','talent-rules:production:v1:unexpected'])
 assert.throws(()=>classifyKey(p+k,scope));
group('unknown-or-ambiguous-physical-keys-denied');
for(const k of ['addon-sync:v1:preview:fixture-one','core:compact:v2:preview','talent-rules:preview:v1:attempt','addon-device:v1:preview:token:'+token,'live-knowledge:v1:preview:index'])
 assert.throws(()=>classifyKey(p+k,scope),/Foreign storage scope/);
assert.equal(classifyKey(p+'addon-sync:v1:preview:fixture-one','preview').disposition,'restore');group('scope-isolation');
assert.throws(()=>productRecoveryPolicy([...keys,keys[0]],scope));group('duplicate-physical-key-denied');
const makeMap=()=>new Map(keys.map(k=>[k,{key:k,type:'string',expiresAt:-1,content:Buffer.from('fixture:'+k).toString('base64')}]));
const source=makeMap(),target=new Map(),restored=[];
function adapter(id,map){return {id,keys:async()=>[...map.keys()],read:async k=>structuredClone(map.get(k)),
 dump:async k=>Buffer.from(map.get(k).content,'base64').toString('base64'),
 restoreIfAbsent:async(k,b,expiry)=>{assert.ok(!map.has(k));assert.equal(expiry,0);map.set(k,{key:k,type:'string',expiresAt:-1,content:b.toString('base64')});restored.push(k)}}}
const src=adapter('source-redis-fixture',source),dst=adapter('target-redis-fixture',target);
const emptyBlob=id=>({id,paths:async()=>[],read:async()=>{throw Error('unexpected blob')},putIfAbsent:async()=>{throw Error('unexpected blob')}});
const sb=emptyBlob('source-blob-fixture'),tb=emptyBlob('target-blob-fixture');
const {bundle,expected}=await captureProductBackup({redis:src,blob:sb,scope,commit:candidate,freezeAttested:true});
assert.equal(bundle.rows.length,keys.length);assert.equal(validateProductRecoveryPolicy(bundle,scope).quarantined,denied.length);
const key=randomBytes(32),opened=openBackup(sealBackup(bundle,key),key,expected);group('complete-classified-capture-and-encrypted-readback');
const args={bundle:opened,expected,redis:dst,blob:tb,scope,approvedTarget:{redisId:dst.id,blobId:tb.id},productionIds:['prod-r-fixture','prod-b-fixture'],readersClosed:true,writerCredentialsRevoked:true};
const altered=structuredClone(bundle);altered.rows.find(r=>r.key===p+'knowledge-media:batch:v1').disposition='restore';
await assert.rejects(restoreProductBackup({...args,bundle:altered}));assert.equal(target.size,0);group('tampered-disposition-denied-before-writes');
const out=await restoreProductBackup(args);assert.equal(out.redisVerified,positive.length);assert.equal(out.quarantined,denied.length);assert.deepEqual(restored.sort(),positive.sort());assert.equal(out.activationAuthorized,false);group('only-approved-keys-restored');
const unknownMap=makeMap();unknownMap.set(p+'mystery:v99',{key:p+'mystery:v99'});
await assert.rejects(captureProductBackup({redis:adapter('unknown-r',unknownMap),blob:sb,scope,commit:candidate,freezeAttested:true}));group('unknown-capture-denied');
console.log(JSON.stringify({scope:'offline product baseline policy; synthetic adapters only',passed,sourceKeys:keys.length,restored:positive.length,quarantined:denied.length,releaseAuthorized:false}));
