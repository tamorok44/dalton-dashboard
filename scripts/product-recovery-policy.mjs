// Deliberately isolated: a classified backup is NOT an activation permission.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {captureBackup,restoreBackup} from './isolated-backup-engine.mjs';
const catalog=JSON.parse(readFileSync(new URL('../evidence/Redis-Schluessel-Inventar-819dc2f.json',import.meta.url),'utf8'));
export const candidate=catalog.candidate;
assert.equal(candidate,'819dc2fa103f7cae12983f80ee4df5e3d16856f5');
assert.equal(catalog.staticLiterals.length,45);
const prefix='dalton-dashboard:';
const explicit=new Map(catalog.staticLiterals.filter(r=>!r.literal.endsWith(':')).map(r=>[r.literal,r]));
const dynamic=catalog.staticLiterals.filter(r=>r.literal.endsWith(':')).sort((a,b)=>b.literal.length-a.literal.length);
const slug='[a-z0-9-]{1,80}',digest='[a-f0-9]{64}';
const matches=(pattern,key)=>new RegExp('^'+prefix+pattern+'$').test(key);
const encodedPart=value=>{
 try{const decoded=decodeURIComponent(value);return decoded.length<=160&&decoded.trim()===decoded&&
    !/[\u0000-\u001f\u007f]/.test(decoded)&&encodeURIComponent(decoded)===value}
 catch{return false}
};
export function classifyKey(key,scope){
 assert.ok(['production','preview'].includes(scope));
 assert.ok(typeof key==='string'&&key.length<=512&&/^[A-Za-z0-9_.:%~!'()*-]+$/.test(key)&&!/%(?![A-F0-9]{2})/.test(key),'Invalid key syntax');
 assert.ok(key.startsWith(prefix),'Unknown physical key');
 const other=scope==='production'?'preview':'production';
 // Explicitly scope-bound namespaces, including derived suffixes.
 if(matches('(?:addon-(?:device|sync|summary):v1|live-knowledge:v1|core:compact:v2|talent-rules):'+other+'(?::.*)?',key))
   throw Error('Foreign storage scope');
 if(matches('refresh:lock(?::preview-addon)?(?::permit:[A-Za-z0-9-]{1,128})?',key)||
    matches('talent-rules:'+scope+':v1:attempt',key))
   return {family:'derived-lease',disposition:'quarantine'};
 let entry=explicit.get(key);
 if(!entry)entry=dynamic.find(row=>key.startsWith(row.literal)&&key.length>row.literal.length);
 assert.ok(entry,'Unknown physical key: manual inventory required');
 if(entry.family==='device-grants-and-invites')
   assert.ok(matches('addon-device:v1:'+scope+':(?:invite|token):'+digest,key),'Unrecognized credential key');
 if(entry.family==='addon-state')
   assert.ok(matches('addon-(?:sync|summary):v1:'+scope+':'+slug,key),'Unrecognized addon key');
 if(entry.family==='observations'){
   const base=prefix+'live-knowledge:v1:'+scope+':';
   assert.ok(key.startsWith(base),'Foreign storage scope');
   const suffix=key.slice(base.length);
   if(!['index','version','records:v2'].includes(suffix)){
     const record=new RegExp('^record:(merchant|trainer):([^:]+):(?:id-[1-9][0-9]*|name-[a-f0-9]{40})(?::observer:('+slug+'))?$').exec(suffix);
     assert.ok(key.startsWith(base)&&record&&encodedPart(record[2])&&(record[1]==='merchant'||!record[3]),'Unrecognized knowledge key');
   }
 }
 // Master/cache, media and externally sourced evidence are preserved in
 // the encrypted bundle but cannot be restored by this baseline policy.
 // The next reviewed policy must cover exact contents, source rights,
 // validity periods and new-store references before any activation.
 return {family:entry.family,disposition:entry.disposition==='authoritative'?'restore':'quarantine'};
}
export function productRecoveryPolicy(keys,scope){
 assert.ok(Array.isArray(keys)&&keys.length>0&&keys.length<=20000&&new Set(keys).size===keys.length);
 const entries=keys.map(key=>[key,classifyKey(key,scope).disposition]);
 return Object.fromEntries(entries);
}
export function validateProductRecoveryPolicy(bundle,scope){
 assert.equal(bundle.commit,candidate,'Different candidate');
 const expected=productRecoveryPolicy(bundle.rows.map(r=>r.key),scope);
 for(const row of bundle.rows){
  assert.equal(row.disposition,expected[row.key],'Unapproved restore disposition');
  if(row.disposition!=='restore')continue;
  const type=row.key===prefix+'history:changes:v1'?'list':
    row.key===prefix+'data-version:meta:v1'||row.key===prefix+'history:daily:index:v1'||row.key.endsWith(':records:v2')?'hash':
      row.key===prefix+'live-knowledge:v1:'+scope+':index'?'set':'string';
  assert.equal(row.type,type,'Unapproved authoritative Redis type');
  assert.equal(row.expiresAt,-1,'Unexpected authoritative expiry');
 }
 return {expected,quarantined:Object.values(expected).filter(x=>x==='quarantine').length,activationAuthorized:false};
}
export async function captureProductBackup({redis,scope,...args}){
 assert.equal(args.commit,candidate);
 const policy=productRecoveryPolicy(await redis.keys(),scope);
 const result=await captureBackup({...args,redis,policy});
 validateProductRecoveryPolicy(result.bundle,scope);
 return result;
}
export async function restoreProductBackup({scope,...args}){
 const classified=validateProductRecoveryPolicy(args.bundle,scope);
 const result=await restoreBackup(args);
 assert.equal(result.quarantined,classified.quarantined);
 return {...result,baselinePolicyOnly:true,activationAuthorized:false};
}
