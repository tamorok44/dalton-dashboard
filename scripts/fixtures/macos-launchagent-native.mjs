import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';

assert.equal(process.platform,'darwin');
const domain='gui/'+process.getuid();
const ctl=(...args)=>execFileSync('/bin/launchctl',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
try{ctl('print',domain)}catch(error){
  if(!/Could not find domain|Could not find service/.test(String(error.stderr)))throw error;
  console.log('DALTON_LAUNCHAGENT '+JSON.stringify({status:'unavailable',reason:'No GUI launchd domain on CI runner'}));
  process.exit(0);
}
const home=await mkdtemp(join(tmpdir(),'dalton-launchagent-'));
const dir=join(home,'Library','Application Support','DaltonDashboardBridge');
const lock=dir+'.mutation.lock';
const nonce=randomUUID().replaceAll('-','');
const label='de.dalton.dashboard.qa.'+nonce;
const service=domain+'/'+label;
const executable=resolve(process.argv[2]);
const plist=join(home,'test.plist');
const xml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const str=s=>'<string>'+xml(s)+'</string>';
const key=s=>'<key>'+s+'</key>';
const dict=s=>'<dict>'+s+'</dict>';
const pid=()=>{
  const output=ctl('print',service);
  return Number(/^\s*pid = (\d+)/m.exec(output)?.[1]||0);
};
async function waitFor(test,description){
  for(let i=0;i<150;i++){const value=await test();if(value)return value;await delay(200)}
  throw Error(description);
}
let loaded=false;
try{
  await mkdir(dir,{recursive:true,mode:0o700});
  await mkdir(lock,{mode:0o700});
  await writeFile(join(lock,'owner'),nonce);
  await writeFile(join(lock,'startup-request'),nonce);
  await writeFile(join(dir,'config.json'),JSON.stringify({
    endpoint:'https://macos-fixture.invalid/api/addon-sync',deviceScope:'production',
    deviceBinding:'b'.repeat(64),deviceToken:'ddv1_'+'C'.repeat(43)
  }),{mode:0o600});
  await writeFile(plist,'<?xml version="1.0" encoding="UTF-8"?><plist version="1.0">'+dict(
    key('Label')+str(label)+key('ProgramArguments')+'<array>'+str(executable)+str('--watch')+'</array>'+
    key('RunAtLoad')+'<true/>'+key('KeepAlive')+'<true/>'+key('ProcessType')+str('Background')+
    key('EnvironmentVariables')+dict(key('HOME')+str(home)+key('DALTON_WOW_ROOT')+str(join(home,'empty')))+
    key('StandardOutPath')+str(join(home,'out.log'))+key('StandardErrorPath')+str(join(home,'err.log'))
  )+'</plist>');
  execFileSync('/usr/bin/plutil',['-lint',plist]);
  ctl('bootstrap',domain,plist);loaded=true;
  const receipt=join(dir,'.startup-'+nonce);
  const first=await waitFor(async()=>{
    const ready=await readFile(receipt,'utf8').then(x=>x==='ready\n',()=>false);
    return ready&&pid();
  },'LaunchAgent did not confirm startup');
  await rm(lock,{recursive:true});
  ctl('kill','SIGKILL',service);
  const second=await waitFor(()=>{const current=pid();return current&&current!==first&&current},'launchd did not restart Watch');
  assert.notEqual(first,second);
  ctl('bootout',service);loaded=false;
  assert.throws(()=>ctl('print',service),/Could not find service/);
  console.log('DALTON_LAUNCHAGENT '+JSON.stringify({status:'passed',firstPid:first,restartedPid:second,isolated:true}));
}finally{
  if(loaded)ctl('bootout',service);
  await rm(home,{recursive:true,force:true});
}
