import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const args=process.argv.slice(2);
if(args[0]==='--watch')process.exit(0);
const target=join(process.env.LOCALAPPDATA,'DaltonDashboardBridge');
await delay(750);
const owner=process.env.DALTON_BRIDGE_INSTALL_LOCK??null;
const durableOwner=await readFile(join(target+'.mutation.lock','owner'),'utf8').then(value=>value.trim(),()=>null);
await writeFile(process.env.DALTON_WINDOWS_FIXTURE_RECEIPT,JSON.stringify({
  args,ownedLock:owner!==null&&owner===durableOwner,retained:process.env.DALTON_BRIDGE_KEEP_ENROLLMENT==='1'
}));
if(args[0]==='--create-enroll'){
  const example='dalton-'+'A'.repeat(32);
  console.log(example);
  if(process.env.DALTON_WINDOWS_FIXTURE_DUPLICATE==='1')console.log(example);
}else{
  process.exitCode=17;
}
