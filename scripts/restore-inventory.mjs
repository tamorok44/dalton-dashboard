import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {validQuarantineEvidence,repairMarkerMatches,selectDailyReceipt} from './storage-reconciliation.mjs';
import {canonicalProfileGeneration,CORE_COMPACT_KEY,VERSION_METADATA_KEY} from './version-metadata.mjs';
import {rosterMatches} from './daily-roster.mjs';

// These are the profile reader's keys inside the already attested store.
// The preview compact Add-on key does not carry the profile generation.
export const restoreProfileEvidenceKeys=Object.freeze({compact:CORE_COMPACT_KEY,legacy:VERSION_METADATA_KEY,
  legacyField:'characters',legacyReceiptField:'daily-profile-refresh'});
const sha256=value=>createHash('sha256').update(value).digest('hex');
function canonical(value){
  if(Array.isArray(value))return value.map(canonical);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]));
  return value;
}
const objectDigest=value=>sha256(JSON.stringify(canonical(value)));
function rawDigest(value){
  if(value===null)return null;
  assert.equal(typeof value,'string','Originalwert muss als Zeichenkette oder explizit als null vorliegen');
  return sha256(value);
}
function sortedUnique(rows,id){
  assert.ok(Array.isArray(rows),'Export-Inventur fehlt');
  const sorted=[...rows].sort((a,b)=>String(a[id]).localeCompare(String(b[id]),'en'));
  assert.ok(sorted.every(row=>typeof row[id]==='string'&&row[id]!==''),'Schlüssel fehlt');
  assert.equal(new Set(sorted.map(row=>row[id])).size,sorted.length,'Doppelter Schlüssel');
  return sorted.map(canonical);
}
function projectionInputs(bundle){
  assert.ok(['production','preview'].includes(bundle.scope),'Speicherbereich fehlt oder ist ungültig');
  assert.match(bundle.date,/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,'Projektionstag fehlt oder ist ungültig');
  for(const field of ['petMetadata','modernReceipt','legacyReceipt']){
    assert.ok(Object.hasOwn(bundle,field),'Projektionswerte müssen explizit erfasst sein');
    const value=bundle[field];
    assert.ok(value===null||(typeof value==='object'&&!Array.isArray(value)),'Ungültiger Projektionswert');
  }
  // Raw GET of the authoritative compact key and raw HGET of the legacy
  // characters field; null means independently established absence.
  for(const field of ['modernProfileRaw','legacyProfileRaw'])
    assert.ok(Object.hasOwn(bundle,field),'Profilversionsbelege müssen explizit erfasst sein');
  return {scope:bundle.scope,date:bundle.date,modernProfileSha256:rawDigest(bundle.modernProfileRaw),
    legacyProfileSha256:rawDigest(bundle.legacyProfileRaw),petMetadataSha256:objectDigest(bundle.petMetadata),
    modernReceiptSha256:objectDigest(bundle.modernReceipt),legacyReceiptSha256:objectDigest(bundle.legacyReceipt)};
}
function verifyProfileGenerations(bundle){
  const generation=canonicalProfileGeneration(bundle.roster.generatedAt);
  assert.ok(generation,'Ungültige Roster-Profilgeneration');
  const slugs=rows=>{
    assert.ok(Array.isArray(rows)&&rows.length>0&&rows.every(x=>typeof x==='string'&&/^[a-z0-9-]+$/i.test(x))&&new Set(rows).size===rows.length,'Ungültige Profilversions-Slug-Menge');
    return [...rows].sort();
  };
  const expected=slugs(bundle.roster.characters.map(c=>c?.slug));
  const parse=raw=>{
    if(raw===null)return null;
    const value=JSON.parse(raw);
    assert.ok(value&&typeof value==='object'&&!Array.isArray(value),'Ungültiger Profilversionsbeleg');
    return value;
  };
  const compact=parse(bundle.modernProfileRaw),legacy=parse(bundle.legacyProfileRaw);
  assert.deepEqual(canonical(bundle.modernReceipt),canonical(compact?.dailyReceipt??null),
    'Tagesbeleg weicht vom kompakten Originalwert ab');
  const versions=[];
  if(compact&&Object.hasOwn(compact,'characters')){
    assert.ok(compact.characters&&typeof compact.characters==='object'&&!Array.isArray(compact.characters),'Ungültiger kompakter Profilversionsbeleg');
    versions.push(compact.characters);
  }
  if(legacy)versions.push(legacy);
  let exact=false;
  for(const version of versions){
    const recorded=canonicalProfileGeneration(version.generatedAt);
    assert.ok(recorded,'Ungültiger Profilversionszeitpunkt');
    assert.ok(recorded<=generation,'Profilversionskonflikt: Metadaten neuer als Roster');
    assert.deepEqual(slugs(version.slugs),expected,'Profilversionskonflikt: Roster-Slug-Menge');
    if(recorded===generation)exact=true;
  }
  assert.ok(exact,'Profilversionskonflikt: kein bestätigter aktueller Profilstand');
  for(const receipt of [bundle.modernReceipt,bundle.legacyReceipt]){
    if(!receipt)continue;
    assert.ok(typeof receipt.date==='string'&&/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(receipt.date)&&
      selectDailyReceipt(receipt,null,receipt.date),'Ungültiger gespeicherter Tagesbeleg');
    const recorded=canonicalProfileGeneration(receipt.generatedAt);
    assert.ok(recorded&&recorded<=generation,'Profilversionskonflikt: Tagesbeleg neuer als Roster oder ungültig');
    if(recorded===generation)
      assert.ok(rosterMatches(receipt.roster,bundle.roster.characters),'Profilversionskonflikt: Tagesbeleg für anderen Roster');
  }
  if(bundle.modernReceipt&&bundle.legacyReceipt&&bundle.modernReceipt.date===bundle.legacyReceipt.date){
    assert.ok(selectDailyReceipt(bundle.modernReceipt,bundle.legacyReceipt,bundle.modernReceipt.date),
      'Profilversionskonflikt: widersprüchliche Tagesbelege');
  }
}
function verifyReferences(bundle){
  const evidence=new Map();
  const prefix='dalton-dashboard:live-knowledge:v1:'+bundle.scope+':record:';
  for(const row of bundle.quarantineRecords){
    assert.ok(validQuarantineEvidence(row.field,row.raw),'Ungültiger Quarantänebeleg');
    assert.ok(JSON.parse(row.raw).key.startsWith(prefix),'Falscher Quarantäne-Scope');
    evidence.set(row.field,row.raw);
  }
  for(const row of bundle.knowledgePairs){
    assert.ok(row.key.startsWith(prefix),'Falscher Record-Scope');
    for(const raw of [row.modern,row.legacy]){
      let marker;
      try{marker=JSON.parse(raw)?.migrationRepair;}catch{continue;}
      if(marker)assert.ok(repairMarkerMatches(row.key,marker,evidence.get('__quarantine:v1:'+marker.quarantineDigest)),'Referenzierter Quarantänebeleg fehlt oder ist ungültig');
    }
  }
}
export function summarizeRestoreInventory(bundle){
  assert.ok(bundle.roster&&Array.isArray(bundle.roster.characters));
  return {
    schemaVersion:2,
    projectionInputs:projectionInputs(bundle),
    rosterSha256:objectDigest(bundle.roster),
    addons:sortedUnique(bundle.addonStates.map(row=>({slug:row.characterSlug,sha256:objectDigest(row)})),'slug'),
    knowledge:sortedUnique(bundle.knowledgePairs.map(row=>{
      assert.ok(Object.hasOwn(row,'modern')&&Object.hasOwn(row,'legacy'),'Beide Seiten müssen explizit erfasst sein');
      assert.ok(row.modern!==null||row.legacy!==null,'Paar ohne Original');
      return {key:row.key,modernSha256:rawDigest(row.modern),legacySha256:rawDigest(row.legacy)};
    }),'key'),
    days:sortedUnique(bundle.dailyRows.map(row=>({date:row.date,sha256:objectDigest(row)})),'date'),
    quarantine:sortedUnique(bundle.quarantineRecords.map(row=>({field:row.field,sha256:rawDigest(row.raw)})),'field')
  };
}
export function verifyRestoreInventory(bundle,independent){
  const actual=summarizeRestoreInventory(bundle);
  assert.ok(independent,'Unabhängige Export-Inventur erforderlich');
  const expected={schemaVersion:independent.schemaVersion,projectionInputs:independent.projectionInputs,rosterSha256:independent.rosterSha256,addons:sortedUnique(independent.addons,'slug'),
    knowledge:sortedUnique(independent.knowledge,'key'),days:sortedUnique(independent.days,'date'),quarantine:sortedUnique(independent.quarantine,'field')};
  assert.deepEqual(actual,expected,'Export-Inventur: Inventurdifferenz');
  verifyProfileGenerations(bundle);
  verifyReferences(bundle);
  return actual;
}
