import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {promises as fs} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {template,inspect} from './acceptance-packet.mjs';
import {releaseTarget} from './product-release.mjs';
const dir=await fs.mkdtemp(join(tmpdir(),'dalton-acceptance-'));
const commit='a'.repeat(40);
const bytes=Buffer.from('synthetic redacted proof');
const hash=createHash('sha256').update(bytes).digest('hex');
try{
  const packet=template(commit,{schemaVersion:2});
  assert.ok((await inspect(packet,dir)).missing.length>30);
  Object.assign(packet.isolation,{testProjectId:'test-p',productionProjectId:'prod-p',testRedisId:'test-r',productionRedisId:'prod-r',testBlobId:'test-b',productionBlobId:'prod-b',
    origin:'https://test.invalid',productionOrigins:['https://prod.invalid'],deploymentId:'test-d',protected:true,syntheticOnly:true,cronDisabled:true,operator:'qa-a',reviewer:'qa-b',noAdditionalCost:true,quotaEvidenceFile:'quota.json',quotaEvidenceSha256:hash});
  await fs.writeFile(join(dir,'quota.json'),bytes);
  for(const a of packet.artifacts){
    const target=releaseTarget(a.product,a.variant);
    a.artifactId='fixture-'+a.product;
    const artifact=target.deployment?null:target.name+'.zip';
    if(artifact)await fs.writeFile(join(dir,artifact),bytes);
    await fs.writeFile(join(dir,a.evidenceFile),JSON.stringify({schemaVersion:2,commit,sourceDirty:false,product:a.product,variant:a.variant,version:target.version,contracts:target.contracts,artifact,sha256:artifact?hash:null,bytes:artifact?bytes.length:null}));
  }
  for(const a of packet.previousPackages){
    const dashboard=a.product==='dashboard';
    const target=releaseTarget(a.product,dashboard?'deployment':'player');
    const name=target.name.slice(0,-target.version.length)+'0.0.1';
    const artifact=dashboard?null:name+'.zip';
    Object.assign(a,{version:'0.0.1',commit:'b'.repeat(40),sha256:hash,artifactId:'previous-'+a.product,
      evidenceFile:name+'.evidence.json',...(dashboard?{deploymentId:'previous-deployment'}:{})});
    const meta=JSON.stringify({schemaVersion:2,commit:a.commit,sourceDirty:false,product:a.product,version:a.version,
      variant:target.variant,artifact,sha256:dashboard?null:hash,bytes:dashboard?null:bytes.length});
    await fs.writeFile(join(dir,a.evidenceFile),meta);
    if(artifact)await fs.writeFile(join(dir,artifact),bytes);
    else a.sha256=createHash('sha256').update(meta).digest('hex');
  }
  for(const a of packet.cases){
    a.status='passed';a.observedAt='2026-11-30T06:00:00.000Z';a.environment='synthetic';
    a.evidenceFile=a.id+'.json';
    const proof=JSON.stringify({commit,caseId:a.id,observedAt:a.observedAt,environment:a.environment,
      status:a.status,observation:'synthetic redacted proof'});
    a.evidenceSha256=createHash('sha256').update(proof).digest('hex');
    await fs.writeFile(join(dir,a.evidenceFile),proof);
  }
  const complete=await inspect(packet,dir);
  assert.equal(complete.status,'structurally-complete-manual-review-required');
  assert.equal(complete.releaseAuthorized,false);
  const unsafe=structuredClone(packet);unsafe.isolation.testRedisId=unsafe.isolation.productionRedisId;
  assert.ok((await inspect(unsafe,dir)).missing.includes('isolation:distinct-testRedisId'));
  unsafe.isolation.origin='https://prod.invalid';
  unsafe.isolation.noAdditionalCost=false;
  const unsafeResult=await inspect(unsafe,dir);
  assert.ok(unsafeResult.missing.includes('isolation:origin')&&unsafeResult.missing.includes('isolation:noAdditionalCost'));
  // A positive authorized limit is not a zero-cost assertion. Check actual
  // settlement separately; legacy v2 retains the stricter zero-only contract.
  const bounded=structuredClone(packet);bounded.schemaVersion=3;
  delete bounded.isolation.noAdditionalCost;
  const approved={commit,testProjectId:'test-p',currency:'USD',costLimitUsdCents:500,noNewFixedCosts:true,observation:'synthetic approval only'};
  const settlement={commit,testProjectId:'test-p',currency:'USD',actualAdditionalCostUsdCents:240,noNewFixedCosts:true,
    periodStart:'2026-11-30T06:00:00.000Z',periodEnd:'2026-11-30T07:00:00.000Z',observation:'synthetic settled evidence only'};
  const writeProof=async(name,value)=>{const raw=JSON.stringify(value);await fs.writeFile(join(dir,name),raw);return createHash('sha256').update(raw).digest('hex')};
  Object.assign(bounded.isolation,{costLimitUsdCents:500,actualAdditionalCostUsdCents:240,noNewFixedCosts:true,
    costApprovalEvidenceFile:'cost-approval.json',costApprovalEvidenceSha256:await writeProof('cost-approval.json',approved),
    quotaEvidenceFile:'cost-settlement.json',quotaEvidenceSha256:await writeProof('cost-settlement.json',settlement)});
  assert.equal(template(commit).schemaVersion,3);
  assert.equal((await inspect(bounded,dir)).status,'structurally-complete-manual-review-required');
  assert.equal((await inspect(bounded,dir)).releaseAuthorized,false);
  const missingActual=structuredClone(bounded);missingActual.isolation.actualAdditionalCostUsdCents=null;
  assert.ok((await inspect(missingActual,dir)).missing.includes('isolation:actualAdditionalCostUsdCents'));
  const aboveLimit=structuredClone(bounded);aboveLimit.isolation.actualAdditionalCostUsdCents=501;
  assert.ok((await inspect(aboveLimit,dir)).missing.includes('isolation:costLimitExceeded'));
  const changedLimit=structuredClone(bounded);changedLimit.isolation.costLimitUsdCents=600;
  assert.ok((await inspect(changedLimit,dir)).missing.includes('isolation:costApprovalEvidence'));
  const wrongFixed=structuredClone(bounded);wrongFixed.isolation.noNewFixedCosts=false;
  assert.ok((await inspect(wrongFixed,dir)).missing.includes('isolation:noNewFixedCosts'));
  const wrongScope=structuredClone(bounded);wrongScope.isolation.testProjectId='another-project';
  const wrongScopeResult=await inspect(wrongScope,dir);
  assert.ok(wrongScopeResult.missing.includes('isolation:costApprovalEvidence')&&wrongScopeResult.missing.includes('isolation:quotaEvidence'));
  const missingProof=structuredClone(bounded);missingProof.isolation.costApprovalEvidenceSha256='f'.repeat(64);
  assert.ok((await inspect(missingProof,dir)).missing.includes('isolation:costApprovalEvidence'));
  const negative=structuredClone(bounded);negative.isolation.actualAdditionalCostUsdCents=-1;
  assert.ok((await inspect(negative,dir)).missing.includes('isolation:actualAdditionalCostUsdCents'));
  const extra=structuredClone(packet);extra.isolation.token='synthetic-not-a-secret';
  await assert.rejects(inspect(extra,dir),/Unexpected isolation fields/);
  const mismatched=structuredClone(packet);
  mismatched.cases[1].evidenceFile=mismatched.cases[0].evidenceFile;
  mismatched.cases[1].evidenceSha256=mismatched.cases[0].evidenceSha256;
  assert.ok((await inspect(mismatched,dir)).missing.includes('case:'+mismatched.cases[1].id));
  const older=packet.previousPackages[0];
  await fs.writeFile(join(dir,older.evidenceFile.replace('.evidence.json','.zip')),'changed');
  assert.ok((await inspect(packet,dir)).missing.includes('previous:'+older.product));
  const repeated=structuredClone(packet);repeated.cases[1]=repeated.cases[0];
  await assert.rejects(inspect(repeated,dir),/Invalid test case/);
  await fs.writeFile(join(dir,packet.cases[0].evidenceFile),'changed');
  assert.ok((await inspect(packet,dir)).missing.includes('case:'+packet.cases[0].id));
  const pkg=releaseTarget('bridge-windows','player').name+'.zip';
  await fs.writeFile(join(dir,pkg),'tampered');
  assert.ok((await inspect(packet,dir)).missing.includes('artifact:bridge-windows'));
  console.log('Acceptance packet: exact artifacts, separated identities, cost/role gates, proof hashes, missing and tampered results; no release authority: OK');
}finally{await fs.rm(dir,{recursive:true,force:true})}
