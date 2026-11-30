import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

assert.equal(process.platform,'darwin');
const executable=resolve(process.argv[2]);
const home=await mkdtemp(join(tmpdir(),'dalton-macos-startup-'));
const directory=join(home,'Library','Application Support','DaltonDashboardBridge');
const lock=directory+'.mutation.lock',nonce='a'.repeat(32);
const receipt=join(directory,'.startup-'+nonce);
const configuration=join(directory,'config.json');
const config={endpoint:'https://macos-fixture.invalid/api/addon-sync',deviceScope:'production',
  deviceBinding:'b'.repeat(64),deviceToken:'ddv1_'+'C'.repeat(43)};

async function watch(){
  const child=spawn(executable,['--watch'],{env:{HOME:home,PATH:process.env.PATH,DALTON_WOW_ROOT:join(home,'empty')},stdio:'ignore'});
  return {child,exit:once(child,'exit')};
}
async function rejected(){
  const {child,exit}=await watch();
  const timeout=setTimeout(()=>child.kill('SIGKILL'),5000);
  try{assert.deepEqual(await exit,[1,null]);await assert.rejects(readFile(receipt),{code:'ENOENT'});}
  finally{clearTimeout(timeout);}
}

try{
  await mkdir(directory,{recursive:true,mode:0o700});
  await mkdir(lock,{mode:0o700});
  await writeFile(join(lock,'startup-request'),nonce);
  await writeFile(join(lock,'owner'),'c'.repeat(32));
  await writeFile(configuration,JSON.stringify(config),{mode:0o600});
  await rejected();
  await writeFile(join(lock,'owner'),nonce);
  await writeFile(configuration,JSON.stringify({...config,deviceBinding:null}),{mode:0o600});
  await rejected();
  await writeFile(configuration,JSON.stringify(config),{mode:0o600});
  const {child,exit}=await watch();
  try{
    let ready=false;
    for(let i=0;i<100&&!ready;i++){
      if(child.exitCode!==null)break;
      ready=await readFile(receipt,'utf8').then(value=>value==='ready\n',()=>false);
      if(!ready)await delay(50);
    }
    assert.ok(ready,'Native Bridge must confirm the requested nonce');
    assert.equal(child.exitCode,null,'Acknowledged watcher remains running');
  }finally{child.kill('SIGKILL');await exit;}
  console.log('macOS native Bridge: nonce bound to installation lock and complete device configuration: OK');
}finally{await rm(home,{recursive:true,force:true});}
