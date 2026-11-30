import {createHash} from 'node:crypto';

const day=86400000;
const lifetimes={
  'blizzard-raw':30*day,
  'blizzard-derived':30*day,
  'reference':null,
  'dalton-observation':null
};
const sampleId=value=>typeof value==='string'&&/^fixture-[a-z0-9-]{1,64}$/.test(value);
const fields=new Set(['id','subject','kind','originMs','references','hold']);

function inventory(records){
  if(!Array.isArray(records))throw Error('Synthetisches Inventar erforderlich');
  const map=new Map();
  for(const record of records){
    if(!record||Object.keys(record).some(key=>!fields.has(key))||
      !sampleId(record.id)||!sampleId(record.subject)||
      typeof record.kind!=='string'||!Object.hasOwn(lifetimes,record.kind)||!Number.isSafeInteger(record.originMs)||record.originMs<0||
      typeof record.hold!=='boolean'||!Array.isArray(record.references)||
      !record.references.every(id=>sampleId(id))||map.has(record.id)){
      throw Error('Ungültiger oder doppelter synthetischer Inventareintrag');
    }
    const {id,subject,kind,originMs,hold}=record;
    map.set(id,{id,subject,kind,originMs,hold,references:[...new Set(record.references)].sort()});
  }
  for(const record of map.values())for(const ref of record.references){
    if(!map.has(ref))throw Error('Fehlende Referenz im synthetischen Inventar');
  }
  return map;
}

export function syntheticRetentionPlan(records,nowMs,{removeSubject=null}={}){
  if(!Number.isSafeInteger(nowMs)||nowMs<0||(removeSubject!==null&&!sampleId(removeSubject)))
    throw Error('Ungültiger synthetischer Löschzeitpunkt oder Betreff');
  const map=inventory(records);
  const retained=[];
  const due=new Set();
  for(const record of map.values()){
    if(record.originMs>nowMs)throw Error('Synthetisches Herkunftsdatum liegt in der Zukunft');
    const ttl=lifetimes[record.kind];
    const expires=ttl!==null&&nowMs-record.originMs>=ttl;
    if(!record.hold&&(expires||record.subject===removeSubject))due.add(record.id);
    else retained.push(record);
  }
  // Preserve the complete reachability closure of records that will remain.
  // Traversal visits each edge once, including cycles and retained aliases.
  const blocked=[];
  for(let index=0;index<retained.length;index++){
    for(const ref of retained[index].references){
      if(!due.delete(ref))continue;
      retained.push(map.get(ref));
      blocked.push(ref);
    }
  }
  const sorted=[...map.keys()].sort();
  const inventoryHash=createHash('sha256').update(JSON.stringify(sorted.map(id=>map.get(id)))).digest('hex');
  return {schemaVersion:1,scope:'synthetic-only',nowMs,removeSubject,inventoryHash,
    deletions:[...due].sort(),blocked:blocked.sort()};
}

export function applySyntheticRetention(records,plan){
  const latest=syntheticRetentionPlan(records,plan.nowMs,{removeSubject:plan.removeSubject});
  if(JSON.stringify(latest)!==JSON.stringify(plan))throw Error('Synthetischer Löschplan stimmt nicht mehr mit dem Inventar überein');
  const deletionSet=new Set(latest.deletions);
  return records.filter(({id})=>!deletionSet.has(id));
}

export function syntheticPrivacySummary(records,subject){
  if(!sampleId(subject))throw Error('Es sind nur synthetische Betreffe zulässig');
  const counts={};
  for(const record of inventory(records).values()){
    if(record.subject===subject)counts[record.kind]=(counts[record.kind]??0)+1;
  }
  return {scope:'synthetic-only',counts};
}

// Simulated readers and restored copies use origin time, independent of the
// physical deletion plan. A hold can delay erasure but cannot extend access.
export function syntheticReadableIds(records,nowMs){
  if(!Number.isSafeInteger(nowMs)||nowMs<0)throw Error('Ungültiger synthetischer Prüfzeitpunkt');
  return [...inventory(records).values()].filter(record=>{
    if(record.originMs>nowMs)throw Error('Synthetisches Herkunftsdatum liegt in der Zukunft');
    const ttl=lifetimes[record.kind];
    return ttl===null||nowMs-record.originMs<ttl;
  }).map(record=>record.id).sort();
}
