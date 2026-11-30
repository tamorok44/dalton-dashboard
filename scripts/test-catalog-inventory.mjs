import assert from 'node:assert/strict';
import {catalogInventory,dataGaps} from './catalog-inventory.mjs';
import {buildTalentReleaseGate} from './talent-full-release-gate.mjs';
import {syntheticRetentionPlan,applySyntheticRetention,syntheticPrivacySummary,syntheticReadableIds} from './synthetic-retention.mjs';

const inventory=catalogInventory();
assert.ok(inventory.domains.length>=11);
assert.equal(new Set(inventory.domains.map(d=>d.id)).size,inventory.domains.length);
assert.ok(inventory.assets.some(a=>a.kind==='historical-plan'));
assert.equal(inventory.providerInventoryVerified,false);
const gaps=dataGaps(),{summary}=buildTalentReleaseGate();
assert.equal(gaps.retainedBuild,summary.retainedBuild);
assert.equal(gaps.talent.profiles.length,summary.blockers.missingDetailedRankProfileCombinations);
assert.equal(gaps.talent.blockers.liveObservationVerified,false);
assert.equal(gaps.talent.unresolvedEffects.length,summary.blockers.unconfirmedQuantitativeTexts);
assert.equal(gaps.releaseAuthorized,false);

const end=30*86400000,subject='fixture-subject',other='fixture-other';
const raw={id:'fixture-raw',subject,kind:'blizzard-raw',originMs:0,hold:false,references:[]};
const copy={...raw,id:'fixture-copy',kind:'blizzard-derived',references:[raw.id]};
const ref={...raw,id:'fixture-ref',subject:other,kind:'reference',references:[copy.id]};
assert.deepEqual(syntheticRetentionPlan([raw,copy],end-1).deletions,[]);
assert.deepEqual(syntheticRetentionPlan([raw,copy],end).deletions,[copy.id,raw.id]);
const linked=syntheticRetentionPlan([raw,copy,ref],end);
assert.deepEqual(linked.blocked,[copy.id,raw.id]);
assert.deepEqual(linked.deletions,[]);
assert.deepEqual(syntheticReadableIds(structuredClone([raw,copy,ref]),end-1),[copy.id,raw.id,ref.id]);
assert.deepEqual(syntheticReadableIds(structuredClone([raw,copy,ref]),end),[ref.id]);
const plan=syntheticRetentionPlan([raw,copy],end);
assert.throws(()=>applySyntheticRetention([raw,copy,ref],plan),/stimmt nicht/);
assert.throws(()=>applySyntheticRetention([{...raw,hold:true},copy],plan),/stimmt nicht/);
assert.deepEqual(applySyntheticRetention([raw,copy],plan),[]);
assert.deepEqual(syntheticPrivacySummary([raw,copy,ref],subject).counts,{'blizzard-raw':1,'blizzard-derived':1});
assert.deepEqual(syntheticRetentionPlan([raw,copy,ref],end,{removeSubject:other}).deletions,[copy.id,raw.id,ref.id]);
assert.throws(()=>syntheticRetentionPlan([copy],end),/Fehlende/);
assert.throws(()=>syntheticRetentionPlan([{...raw,id:'real-id'}],end),/Ungültiger/);
assert.throws(()=>syntheticRetentionPlan([{...raw,payload:'fixture content'}],end),/Ungültiger/);
assert.throws(()=>syntheticRetentionPlan([{...raw,originMs:end+1}],end),/Zukunft/);

const length=20000;
const chain=Array.from({length},(_,index)=>({...raw,id:'fixture-'+index,
  references:['fixture-'+((index+1)%length)]}));
const t0=performance.now();
const purge=syntheticRetentionPlan(chain,end);
assert.equal(purge.deletions.length,length);
assert.equal(applySyntheticRetention(chain,purge).length,0);
chain[0].hold=true;
assert.equal(syntheticRetentionPlan(chain,end).blocked.length,length-1);
console.log('Inventar, Lücken und synthetische Aufbewahrung geprüft: '+length+' zyklisch referenzierte Einträge in '+Math.round(performance.now()-t0)+' ms.');
