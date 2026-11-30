import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';

const file=name=>new URL(name,import.meta.url);
const baseline=JSON.parse(readFileSync(file('Autonomiepotenzial-2026-11-30.json'),'utf8'));
const proof=JSON.parse(readFileSync(file('Abschlussnachweis-2026-11-30.json'),'utf8'));
const changes=new Map(Object.entries(proof.scoreChanges));
const scope=baseline.groups;
const groups=baseline.criteria.map(({id,name,weight,current,target,external})=>{
  const delta=changes.get(id);
  changes.delete(id);
  return {id,name,weightPercent:weight/5,previous:current,verified:current.map((value,index)=>{
    const next=delta?.scores[scope[index]]??value;
    assert.ok(next===value||(Number.isFinite(value)&&next>value&&next<=target[index]),id+' '+scope[index]);
    return next;
  }),evidence:delta?.evidence??null,remaining:external};
});
assert.equal(changes.size,0);
assert.equal(groups.length,55);
assert.equal(Math.round(groups.reduce((sum,row)=>sum+row.weightPercent,0)),100);

const totals=scope.map((product,index)=>{
  const applicable=groups.filter(row=>row.verified[index]!==null);
  const weight=applicable.reduce((sum,row)=>sum+row.weightPercent,0);
  function score(field){return applicable.reduce((sum,row)=>sum+row[field][index]*row.weightPercent,0)*5/weight}
  const fixed=n=>Number(n.toFixed(2));
  const verified=score('verified');
  return {product,previous:fixed(score('previous')),verified:fixed(verified),to95:fixed(95-verified),applicable:applicable.length};
});
const json={schemaVersion:1,commit:proof.commit,scope,totals,criteria:groups};
const format=n=>n.toFixed(2).replace('.',',');
const marks=(before,after)=>before===null?'–':before===after?String(after):before+' → '+after;
const md=[
  '# Abschlussmatrix des technischen Kandidaten',
  '',
  'Geprüfter Quellstand `'+proof.commit+'`. Werte je Kriterium von 20 Punkten. Die ursprünglichen Gewichte und die anwendbaren Kriterien je Produkt gelten unverändert. Reale Betriebs- und Gerätenachweise fließen erst nach dokumentierter Abnahme ein.',
  '',
  '| Umfang | Vorher | Belegt | Abstand zu 95 | Kriterien |',
  '| --- | ---: | ---: | ---: | ---: |',
  ...totals.map(row=>'| '+[row.product,format(row.previous),format(row.verified),format(row.to95),row.applicable].join(' | ')+' |'),
  '',
  '| Kriterium | Gewicht | '+scope.join(' | ')+' | Neuer Nachweis |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
  ...groups.map(row=>'| '+[row.id+' '+row.name,format(row.weightPercent)+' %',...row.verified.map((value,i)=>marks(row.previous[i],value)),row.evidence??'–'].join(' | ')+' |'),
  '',
  'Die individuellen offenen Nachweise bleiben in der [Grenzanalyse](Autonomiepotenzial-2026-11-30.md) und im [Abnahmeplan](Abnahmepaket.md) dokumentiert. Die Add-on-Schnittstelle liegt weiter bei 63,06 Punkten. Der Score erteilt keine Betriebs- oder Produktionsfreigabe.',
  ''
].join('\n');
for(const [name,content] of [['Abschlussmatrix-2026-11-30.json',JSON.stringify(json,null,2)+'\n'],['Abschlussmatrix-2026-11-30.md',md]]){
  if(process.argv.includes('--check'))assert.equal(readFileSync(file(name),'utf8'),content,name+' ist veraltet');
  else writeFileSync(file(name),content);
}
