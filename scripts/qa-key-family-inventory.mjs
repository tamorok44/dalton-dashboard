import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
const root=resolve(process.argv[2]||'candidate'),expected='819dc2fa103f7cae12983f80ee4df5e3d16856f5';
assert.equal(execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),expected);
const files=execFileSync('git',['-C',root,'ls-files','-z','scripts','api'],{encoding:'utf8'}).split('\0').filter(x=>/\.(?:mjs|js)$/.test(x)&&!/(?:^|\/)(?:test-|fixtures\/|browser-.*regression)/.test(x));
const families=[
 ['media-batch-lease',/^dalton-dashboard:knowledge-media:batch:v1$/,'quarantine','90-second exclusive media batch lease; never replay.'],
 ['media-namespace-cache',/^dalton-dashboard:knowledge-media:namespace:v1$/,'review','Six-hour resolved namespace cache; verify current namespace before restoring.'],
 ['talent-rule-observations',/^dalton-dashboard:talent-rules:(?:preview|production):v1$/,'review','Build-specific observation with validity deadline; preserve only after source/build/expiry review.'],
 ['device-grants-and-invites',/^dalton-dashboard:addon-device:v1:/,'quarantine','Never restore old grants; re-enroll under new binding.'],
 ['refresh-and-daily-locks',/^dalton-dashboard:(?:refresh:|history:daily:lock:)|(?:lock|:attempt)(?:$|:|-)/i,'quarantine','Transient leases, permits and cooldowns must not be replayed.'],
 ['provider-budgets',/^dalton-dashboard:.*(?:budget|quota)/i,'quarantine','Retain audit record; reconcile current provider consumption before reopening.'],
 ['roster',/^dalton-dashboard:characters:v1$/,'authoritative','Exact profile bytes and independently reconciled generation.'],
 ['version-and-core',/^dalton-dashboard:(?:core:compact:v2:|data-version:meta:v1)/,'authoritative','Both scopes and v1/v2 metadata; partial-restore gate.'],
 ['addon-state',/^dalton-dashboard:addon-(?:sync|summary):v1:/,'authoritative','Receipts, pending observations, summary and generation.'],
 ['history',/^dalton-dashboard:history:(?:changes:v1|daily:(?:index|last):v1)/,'authoritative','History list, daily index/pointers, raw archive references.'],
 ['observations',/^dalton-dashboard:live-knowledge:v1:/,'authoritative','Quarantine records and legacy/modern halves.'],
 ['pet-rules',/^dalton-dashboard:pet-rules:v1/,'review','Own rule evidence and external observations; preserve source/proof.'],
 ['media',/^dalton-dashboard:media-registry:v1/,'review','Separate physical object inventory and URL relocation.'],
 ['master-and-caches',/^dalton-dashboard:(?:foreverdb:|game-catalog:|quest-catalog:|reputation-catalog:|workshop:|talent-tree-catalog:|known-world-locations:|pet-localization:)/,'review','Classify authoritative master, derived cache, expiry and rights before restore.']
];
const found=new Map();
for(const file of files){
 const source=readFileSync(join(root,file),'utf8');
 for(const match of source.matchAll(/dalton-dashboard:[A-Za-z0-9_:.-]+/g)){
  const key=match[0];if(!found.has(key))found.set(key,new Set());found.get(key).add(file);
 }
}
const rows=[...found].sort(([a],[b])=>a.localeCompare(b)).map(([literal,paths])=>{
 const f=families.find(([,regex])=>regex.test(literal));
 return {literal,files:[...paths].sort(),family:f?.[0]??'unclassified',disposition:f?.[2]??'review',notes:f?.[3]??'Unknown literal; require manual review, never automatic restore.'};
});
assert.ok(rows.length>=20&&rows.some(r=>r.family==='device-grants-and-invites')&&rows.some(r=>r.family==='roster')&&rows.some(r=>r.family==='history'));
const report={schema:1,scope:'static literal inventory; not physical Redis inventory or permission to restore',candidate:expected,filesScanned:files.length,literals:rows,unclassified:rows.filter(r=>r.family==='unclassified').map(r=>r.literal),releaseAuthorized:false};
writeFileSync('key-family-inventory.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({candidate:expected,filesScanned:files.length,literalCount:rows.length,families:Object.fromEntries([...new Set(rows.map(r=>r.family))].map(f=>[f,rows.filter(r=>r.family===f).length])),unclassified:report.unclassified,releaseAuthorized:false}));
for(const r of rows)console.log(JSON.stringify(r));
