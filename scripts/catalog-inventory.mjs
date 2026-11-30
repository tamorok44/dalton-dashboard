import {readdirSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {buildTalentReleaseGate} from './talent-full-release-gate.mjs';

const root=new URL('../',import.meta.url);
// The registry describes precedence and authority. It does not copy catalog records.
const {domains}=JSON.parse(readFileSync(new URL('docs/catalog-sources.json',root),'utf8'));
const talentEvidence=/^(?:catalog-proofs|catalog-research|coverage|evidence|mage-catalog-comparison)-\d{4}-\d{2}-\d{2}\.json$/;
const plan=/^[a-z]+(?:-[a-z]+)+-v\d+\.json$/;

export function catalogInventory(){
  const files=[];
  function walk(relative){
    for(const entry of readdirSync(new URL(relative,root),{withFileTypes:true})){
      const path=relative+entry.name;
      if(entry.isDirectory())walk(path+'/');
      else if(entry.isFile())files.push(path);
      else throw Error('Nicht regulärer Stammdatenpfad: '+path);
    }
  }
  walk('data/');
  const referenced=new Set(domains.flatMap(d=>[d.master,...d.fallback]));
  for(const path of referenced)readFileSync(new URL(path,root));
  const assets=files.sort().map(path=>{
    if(referenced.has(path))return {path,kind:'registered-source'};
    if(!path.startsWith('data/talent-planning/'))throw Error('Stammdaten ohne Inventareintrag: '+path);
    const name=path.split('/').at(-1);
    if(talentEvidence.test(name))return {path,kind:'retained-evidence'};
    if(plan.test(name)){
      const {status,active}=JSON.parse(readFileSync(new URL(path,root),'utf8'));
      return {path,kind:status==='retired'||active===false?'historical-plan':'plan-input'};
    }
    throw Error('Talentdatei ohne Inventareintrag: '+path);
  });
  return {schemaVersion:1,domains,assets,providerInventoryVerified:false};
}

export function dataGaps(){
  const gate=buildTalentReleaseGate();
  const profiles=gate.cells.flatMap(cell=>cell.rankResults.flatMap(rank=>rank.profileResults
    .filter(result=>!result.ok).map(({profile,code})=>({profile,rank:rank.rank,reason:code}))));
  const effects=JSON.parse(readFileSync(new URL('docs/talent-planner-effect-review-2026-11-26.json',root),'utf8'));
  const unresolvedEffects=effects.rows
    .filter(row=>['incomplete_numeric','numeric_scale_or_rounding'].includes(row.classification))
    .map(({id,classId,classification,decision})=>({talentId:id,classId,reason:classification,decision}));
  return {
    schemaVersion:1,
    retainedBuild:gate.summary.retainedBuild,
    domains:domains.map(({id,coverage})=>({id,coverage,liveCompletenessVerified:false})),
    talent:{
      profiles,unresolvedEffects,
      comparisons:gate.comparisonCells.filter(cell=>!cell.complete),
      blockers:gate.summary.blockers
    },
    releaseAuthorized:false
  };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const command=process.argv[2];
  if(command!=='--inventory'&&command!=='--gaps')throw Error('Aufruf: catalog-inventory.mjs --inventory | --gaps');
  console.log(JSON.stringify(command==='--gaps'?dataGaps():catalogInventory(),null,2));
}
