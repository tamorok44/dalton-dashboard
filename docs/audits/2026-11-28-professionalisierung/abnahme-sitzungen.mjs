import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {template} from '../../../scripts/acceptance-packet.mjs';

const [path]=process.argv.slice(2);
if(!path)throw Error('Aufruf: abnahme-sitzungen.mjs abnahme.json');
const packet=JSON.parse(readFileSync(path,'utf8'));
const ids=template(packet.commit).cases.map(({id})=>id);
assert.ok(Array.isArray(packet.cases));
const actual=new Map(packet.cases.map(({id,status})=>[id,status]));
assert.equal(actual.size,packet.cases.length,'Jeder Prüffall darf nur einmal vorkommen');
assert.equal(actual.size,ids.length);
assert.ok(ids.every(id=>actual.has(id)),'Fehlende oder fremde Prüffälle');
const sessions=[
  ['Isolierter Betrieb','Betrieb, zweiter Prüfer, Datenverantwortliche',/^B[1-7]-/],
  ['Windows','Windows-Testperson und QA',/^windows-N/],
  ['Mac Apple Silicon','Mac-Testperson und QA',/^macos-arm64-N/],
  ['Intel-Mac','Intel-Testperson und QA',/^macos-x64-N/],
  ['PWA gemeinsam umschalten','iPhone- und Android-Testperson, QA zur Umschaltung',/^(ios|android)-M/],
  ['Assistenztechnik im Desktop-Termin','Testperson mit Screenreader und QA',/^frontend-assistive-technology$/],
  ['WoW Forever','Spiel-Tester, Hub, Peers und QA',/^wow-W/]
];
assert.ok(ids.every(id=>sessions.filter(([, , pattern])=>pattern.test(id)).length===1));
console.log('# Abnahmetermine für '+packet.commit);
for(const [group,roles,pattern] of sessions){
  console.log('\n## '+group+'\n\n'+roles+'\n');
  for(const id of ids.filter(id=>pattern.test(id))){
    // A checked item reports only the local packet's status, not a valid proof.
    console.log('- ['+(actual.get(id)==='passed'?'x':' ')+'] '+id);
  }
}
