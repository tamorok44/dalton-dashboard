// Local, offline acceptance packet. It never calls a provider, reads
// credentials or grants a release. Assertions are not a substitute for review.
import { createHash } from 'node:crypto';
import { createReadStream, promises as fs } from 'node:fs';
import { resolve, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { releaseTarget } from './product-release.mjs';

const cases=[
  ...['B1-redis-blob-rights','B2-function-deadlines','B3-daily-archive','B4-restore-reconcile','B5-metering','B6-retention-rights','B7-old-writer-inventory'],
  ...['windows','macos-arm64','macos-x64'].flatMap(os=>Array.from({length:6},(_,i)=>os+'-N'+(i+1))),
  ...['ios','android'].flatMap(os=>Array.from({length:3},(_,i)=>os+'-M'+(i+1))),
  ...Array.from({length:5},(_,i)=>'wow-W'+(i+1)),
  'frontend-assistive-technology'
];
const packageTargets=[
  ['bridge-windows','player'],['bridge-macos','player'],['addon','curseforge'],
  ['dashboard-frontend','deployment'],['dashboard-backend','deployment']
];
const sha=/^[a-f0-9]{64}$/,commitSha=/^[a-f0-9]{40}$/,identifier=/^[a-zA-Z0-9_.:-]{1,120}$/;
const time=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;
const keys=(value,expected)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===expected.length&&expected.every(k=>Object.hasOwn(value,k));
const origin=value=>{try{const u=new URL(value);return u.protocol==='https:'&&u.origin===value&&!u.username&&!u.password&&!u.search&&!u.hash}catch{return false}};
const fileName=value=>typeof value==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,180}$/.test(value)&&basename(value)===value;
async function digest(dir,name){
  if(!fileName(name))throw Error('Invalid evidence filename');
  const path=resolve(dir,name);
  const stat=await fs.lstat(path);
  if(!stat.isFile()||stat.size===0||stat.size>256*1024*1024)throw Error('Invalid evidence file');
  const hash=createHash('sha256');let bytes=0;
  for await(const chunk of createReadStream(path)){bytes+=chunk.length;hash.update(chunk)}
  return {sha256:hash.digest('hex'),bytes};
}
async function readEvidence(dir,name){
  if(!fileName(name))throw Error('Invalid evidence filename');
  const path=resolve(dir,name);
  const stat=await fs.lstat(path);
  if(!stat.isFile()||stat.size===0||stat.size>256*1024)throw Error('Invalid JSON evidence file');
  const bytes=await fs.readFile(path);
  return {value:JSON.parse(bytes),sha256:createHash('sha256').update(bytes).digest('hex')};
}
export function template(commit,{schemaVersion=3}={}){
  if(!commitSha.test(commit))throw Error('Exact candidate SHA required');
  if(![2,3].includes(schemaVersion))throw Error('Invalid packet schema');
  return {
    schemaVersion,commit,
    isolation:{testProjectId:null,productionProjectId:null,testRedisId:null,productionRedisId:null,
      testBlobId:null,productionBlobId:null,origin:null,productionOrigins:[],deploymentId:null,
      protected:false,syntheticOnly:false,cronDisabled:false,operator:null,reviewer:null,
      ...(schemaVersion===2?{noAdditionalCost:false}:{
        costLimitUsdCents:null,actualAdditionalCostUsdCents:null,noNewFixedCosts:false,
        costApprovalEvidenceFile:null,costApprovalEvidenceSha256:null
      }),quotaEvidenceFile:null,quotaEvidenceSha256:null},
    artifacts:packageTargets.map(([product,variant])=>({product,variant,artifactId:null,evidenceFile:releaseTarget(product,variant).name+'.evidence.json'})),
    previousPackages:['bridge-windows','bridge-macos','dashboard'].map(product=>({
      product,version:null,commit:null,sha256:null,artifactId:null,evidenceFile:null,
      ...(product==='dashboard'?{deploymentId:null}:{})
    })),
    cases:cases.map(id=>({id,status:'pending',observedAt:null,environment:null,evidenceFile:null,evidenceSha256:null}))
  };
}
export async function inspect(packet,dir){
  const missing=[];
  if(!keys(packet,['schemaVersion','commit','isolation','artifacts','previousPackages','cases'])||![2,3].includes(packet.schemaVersion)||!commitSha.test(packet.commit))throw Error('Invalid packet schema');
  const expected=template(packet.commit,{schemaVersion:packet.schemaVersion});
  const iso=packet.isolation;
  if(!keys(iso,Object.keys(expected.isolation)))throw Error('Unexpected isolation fields');
  for(const name of ['testProjectId','productionProjectId','testRedisId','productionRedisId','testBlobId','productionBlobId','deploymentId','operator','reviewer']){
    if(typeof iso[name]!=='string'||!identifier.test(iso[name]))missing.push('isolation:'+name);
  }
  for(const pair of [['testProjectId','productionProjectId'],['testRedisId','productionRedisId'],['testBlobId','productionBlobId'],['operator','reviewer']]){
    if(iso[pair[0]]===iso[pair[1]])missing.push('isolation:distinct-'+pair[0]);
  }
  if(!origin(iso.origin)||!Array.isArray(iso.productionOrigins)||!iso.productionOrigins.length||!iso.productionOrigins.every(origin)||iso.productionOrigins.includes(iso.origin))missing.push('isolation:origin');
  for(const k of ['protected','syntheticOnly','cronDisabled'])if(iso[k]!==true)missing.push('isolation:'+k);
  if(packet.schemaVersion===2&&iso.noAdditionalCost!==true)missing.push('isolation:noAdditionalCost');
  async function checkProof(label,file,hash){
    if(!fileName(file)||typeof hash!=='string'||!sha.test(hash)){missing.push(label);return}
    try{if((await digest(dir,file)).sha256!==hash)missing.push(label)}catch{missing.push(label)}
  }
  if(packet.schemaVersion===2)await checkProof('isolation:quotaEvidence',iso.quotaEvidenceFile,iso.quotaEvidenceSha256);
  else {
    const cents=value=>Number.isSafeInteger(value)&&value>=0;
    const validLimit=cents(iso.costLimitUsdCents);
    const validActual=cents(iso.actualAdditionalCostUsdCents);
    if(!validLimit)missing.push('isolation:costLimitUsdCents');
    if(!validActual)missing.push('isolation:actualAdditionalCostUsdCents');
    if(validLimit&&validActual&&iso.actualAdditionalCostUsdCents>iso.costLimitUsdCents)missing.push('isolation:costLimitExceeded');
    if(iso.noNewFixedCosts!==true)missing.push('isolation:noNewFixedCosts');
    // Keep an explicit approval even for a zero limit in new packets.
    // These are attestations, not a way to infer settled provider charges.
    // The operator and independent reviewer still verify all source evidence.
    try{
      const {value,sha256}=await readEvidence(dir,iso.costApprovalEvidenceFile);
      if(!validLimit||sha256!==iso.costApprovalEvidenceSha256||
        !keys(value,['commit','testProjectId','currency','costLimitUsdCents','noNewFixedCosts','observation'])||
        value.commit!==packet.commit||value.testProjectId!==iso.testProjectId||value.currency!=='USD'||
        value.costLimitUsdCents!==iso.costLimitUsdCents||value.noNewFixedCosts!==true||
        typeof value.observation!=='string'||!value.observation.trim())throw Error('Wrong cost approval');
    }catch{missing.push('isolation:costApprovalEvidence')}
    try{
      const {value,sha256}=await readEvidence(dir,iso.quotaEvidenceFile);
      if(!validActual||sha256!==iso.quotaEvidenceSha256||
        !keys(value,['commit','testProjectId','currency','actualAdditionalCostUsdCents','noNewFixedCosts','periodStart','periodEnd','observation'])||
        value.commit!==packet.commit||value.testProjectId!==iso.testProjectId||value.currency!=='USD'||
        value.actualAdditionalCostUsdCents!==iso.actualAdditionalCostUsdCents||value.noNewFixedCosts!==true||
        !time(value.periodStart)||!time(value.periodEnd)||Date.parse(value.periodStart)>=Date.parse(value.periodEnd)||
        typeof value.observation!=='string'||!value.observation.trim())throw Error('Wrong cost settlement');
    }catch{missing.push('isolation:quotaEvidence')}
  }
  if(!Array.isArray(packet.artifacts)||packet.artifacts.length!==expected.artifacts.length)throw Error('Invalid artifact set');
  for(const spec of expected.artifacts){
    const matches=packet.artifacts.filter(a=>a.product===spec.product&&a.variant===spec.variant);
    if(matches.length!==1)throw Error('Missing or repeated product');
    const a=matches[0];
    if(!keys(a,Object.keys(spec)))throw Error('Unexpected artifact fields');
    const label='artifact:'+spec.product;
    if(!identifier.test(a.artifactId??'')||a.evidenceFile!==spec.evidenceFile){missing.push(label);continue}
    try{
      const {value:meta}=await readEvidence(dir,a.evidenceFile);
      const target=releaseTarget(a.product,a.variant);
      if(meta.schemaVersion!==2||meta.commit!==packet.commit||meta.sourceDirty!==false||meta.product!==a.product||meta.variant!==a.variant||meta.version!==target.version||
        JSON.stringify(meta.contracts)!==JSON.stringify(target.contracts))throw Error('Wrong artifact identity');
      if(!target.deployment){
        if(meta.artifact!==target.name+'.zip'||!sha.test(meta.sha256))throw Error('Wrong package identity');
        const measured=await digest(dir,meta.artifact);
        if(measured.sha256!==meta.sha256||measured.bytes!==meta.bytes)throw Error('Wrong package bytes');
      }
    }catch{missing.push(label)}
  }
  if(!Array.isArray(packet.previousPackages)||packet.previousPackages.length!==expected.previousPackages.length)throw Error('Invalid previous package set');
  for(const spec of expected.previousPackages){
    const matches=packet.previousPackages.filter(a=>a.product===spec.product);
    if(matches.length!==1||!keys(matches[0],Object.keys(spec)))throw Error('Invalid previous package');
    const a=matches[0];
    const label='previous:'+spec.product;
    const deployment=a.product==='dashboard';
    if(!identifier.test(a.version??'')||!commitSha.test(a.commit??'')||a.commit===packet.commit||
      !sha.test(a.sha256??'')||!identifier.test(a.artifactId??'')||
      packet.artifacts.some(current=>current.artifactId===a.artifactId)||
      (deployment&&(!identifier.test(a.deploymentId??'')||a.deploymentId===iso.deploymentId))){
      missing.push(label);continue;
    }
    try{
      const {value:meta,sha256}=await readEvidence(dir,a.evidenceFile);
      const target=releaseTarget(a.product,deployment?'deployment':'player');
      const base=target.name.slice(0,-target.version.length);
      if(a.evidenceFile!==base+a.version+'.evidence.json'||meta.schemaVersion!==2||
        meta.sourceDirty!==false||meta.commit!==a.commit||meta.product!==a.product||
        meta.variant!==target.variant||meta.version!==a.version)throw Error('Wrong previous artifact identity');
      if(deployment){
        if(meta.artifact!==null||meta.sha256!==null||meta.bytes!==null||sha256!==a.sha256)
          throw Error('Wrong previous deployment source evidence');
      }else{
        if(meta.artifact!==base+a.version+'.zip'||meta.sha256!==a.sha256)
          throw Error('Wrong previous archive');
        const measured=await digest(dir,meta.artifact);
        if(measured.sha256!==a.sha256||measured.bytes!==meta.bytes)throw Error('Wrong previous archive bytes');
      }
    }catch{missing.push(label)}
  }
  if(!Array.isArray(packet.cases)||packet.cases.length!==expected.cases.length)throw Error('Invalid test case set');
  for(const spec of expected.cases){
    const matches=packet.cases.filter(a=>a.id===spec.id);
    if(matches.length!==1||!keys(matches[0],Object.keys(spec)))throw Error('Invalid test case');
    const a=matches[0];
    if(a.status!=='passed'||!time(a.observedAt)||!identifier.test(a.environment??'')){missing.push('case:'+spec.id);continue}
    try{
      const {value,sha256}=await readEvidence(dir,a.evidenceFile);
      if(sha256!==a.evidenceSha256||value.caseId!==a.id||value.commit!==packet.commit||
        value.observedAt!==a.observedAt||value.environment!==a.environment||value.status!==a.status||
        typeof value.observation!=='string'||!value.observation.trim())throw Error('Wrong case evidence');
    }catch{missing.push('case:'+spec.id)}
  }
  return {commit:packet.commit,caseCount:expected.cases.length,missing,
    status:missing.length?'incomplete':'structurally-complete-manual-review-required',releaseAuthorized:false};
}
async function main(){
  const [command,input,output,...extra]=process.argv.slice(2);
  if(extra.length||!input||!output)throw Error('acceptance-packet.mjs init <commit> <file> | check <file> <evidence-directory>');
  if(command==='init'){await fs.writeFile(output,JSON.stringify(template(input),null,2)+'\n',{flag:'wx',mode:0o600});return}
  if(command!=='check')throw Error('Invalid command');
  const packet=JSON.parse(await fs.readFile(input,'utf8'));
  const result=await inspect(packet,output);
  console.log(JSON.stringify(result,null,2));
  if(result.missing.length)process.exitCode=2;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main().catch(()=>{console.error('Abnahmepaket ungültig oder nicht lesbar. Keine Freigabe.');process.exitCode=1});
