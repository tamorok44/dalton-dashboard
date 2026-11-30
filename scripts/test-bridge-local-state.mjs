import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,chmod,stat,link,symlink,copyFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readLocalState} from './dalton-sync-client.mjs';

const root=await mkdtemp(join(tmpdir(),'dalton-local-state-'));
try{
  const active=join(root,'active'),backup=join(root,'backup'),restored=join(root,'restored');
  const posix=process.platform!=='win32';
  for(const dir of [active,backup,restored])await mkdir(dir,{mode:0o700});
  const files={'config.json':{endpoint:'https://fixture.invalid/api/addon-sync'},
    'pending-enrollment.json':{kind:'enroll',phase:'activate',fixture:true}};
  assert.equal(await readLocalState(join(active,'missing.json'),null),null);
  for(const [name,expected] of Object.entries(files)){
    const original=join(active,name),saved=join(backup,name),destination=join(restored,name);
    await writeFile(original,JSON.stringify(expected),{mode:0o600});
    await copyFile(original,saved);
    await copyFile(saved,destination);
    assert.deepEqual(await readLocalState(destination),expected);
    if(posix)assert.equal((await stat(destination)).mode&0o777,0o600);
  }
  const file=join(active,'config.json'),alias=join(active,'alias.json');
  await link(file,alias);
  await assert.rejects(readLocalState(file),/unverlinkte/);
  await rm(alias);
  await mkdir(alias);
  await assert.rejects(readLocalState(alias),/reguläre/);
  if(posix){
    const symbolic=join(active,'link.json'),linkedDir=join(root,'linked');
    await symlink(file,symbolic);
    await assert.rejects(readLocalState(symbolic),/unverlinkte/);
    await symlink(active,linkedDir);
    await assert.rejects(readLocalState(join(linkedDir,'config.json')),error=>['ENOTDIR','ELOOP'].includes(error.code));
    await chmod(active,0o777);
    await assert.rejects(readLocalState(file),/beschreibbar/);
    await chmod(active,0o755);
    await chmod(file,0o666);
    await assert.rejects(readLocalState(file),/beschreibbar/);
    await chmod(file,0o644);
    await readLocalState(file);
    assert.equal((await stat(active)).mode&0o777,0o700);
    assert.equal((await stat(file)).mode&0o777,0o600);
  }
  await writeFile(join(restored,'pending-enrollment.json'),'{');
  await assert.rejects(readLocalState(join(restored,'pending-enrollment.json')),/Ungültige/);
}finally{await rm(root,{recursive:true,force:true})}
console.log('Bridge-Dateitypen, Altbestandsrechte und synthetische Wiederherstellung geprüft.');
