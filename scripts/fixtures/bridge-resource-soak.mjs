import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {promises as fs} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {main} from '../dalton-sync-client.mjs';

const duration=Number(process.env.DALTON_SOAK_SECONDS??180);
assert.ok(Number.isInteger(duration)&&duration>=90&&duration<=3600,'Bounded soak duration');
const executable=resolve(process.argv[2]);
const root=await fs.mkdtemp(join(tmpdir(),'dalton-soak-'));
const file=join(root,'SavedVariables','DaltonDashboard.lua');
const original=await fs.readFile(new URL('./bridge-savedvariables.lua',import.meta.url),'utf8');
const endpoint='https://bridge-soak.invalid/api/addon-sync';
const token='ddv1_'+'A'.repeat(43);
const config={endpoint,deviceToken:token,characterSlug:'cole-dalton',characterName:'Cole Dalton'};
const envKeys=['DALTON_SYNC_ENDPOINT','DALTON_SYNC_TOKEN','DALTON_DEVICE_TOKEN','DALTON_SYNC_PREVIEW_SHARE_URL','DALTON_WOW_ROOT','DALTON_BRIDGE_STARTUP_NONCE','DALTON_BRIDGE_INSTALL_LOCK','DALTON_BRIDGE_KEEP_ENROLLMENT','PROGRAMFILES','PROGRAMFILES(X86)','HOME','LOCALAPPDATA'];
const oldEnv=Object.fromEntries(envKeys.map(key=>[key,process.env[key]]));
for(const key of envKeys)delete process.env[key];
process.env.HOME=root;process.env.LOCALAPPDATA=root;process.env.DALTON_WOW_ROOT=join(root,'empty');
const snapshot=(level,second)=>original.replaceAll('1795516000',String(second)).replace('["level"] = 13','["level"] = '+level);
const base=Math.floor(Date.now()/1000)-10;
await fs.mkdir(join(root,'SavedVariables'),{recursive:true});
await fs.writeFile(file,snapshot(13,base));
const counts={sourceOpens:0,sourceBytes:0,requests:0,requestBytes:0,replyBytes:0};
const open=fs.open;
const oldFetch=globalThis.fetch;
fs.open=async function(path,...args){
  const handle=await open.call(fs,path,...args);
  if(String(path)===file){
    counts.sourceOpens++;
    const read=handle.read.bind(handle);
    handle.read=async(...values)=>{const r=await read(...values);counts.sourceBytes+=r.bytesRead;return r};
  }
  return handle;
};
let rejected=false,lastLevel=null;
globalThis.fetch=async(url,options)=>{
  assert.equal(String(url),endpoint);
  assert.equal(options.headers.Authorization,'Device '+token);
  assert.equal(options.redirect,'error');
  const raw=JSON.parse(options.body);
  counts.requests++;counts.requestBytes+=Buffer.byteLength(options.body);
  // One bounded retry after a synthetic transient failure.
  if(raw.sections.character.level===14&&!rejected){
    rejected=true;counts.replyBytes+=2;return Response.json({},{status:503});
  }
  lastLevel=raw.sections.character.level;
  const reply=JSON.stringify({duplicate:false,acceptedSyncId:raw.syncId,character:{name:'Cole Dalton',slug:'cole-dalton'},summary:{syncId:raw.syncId}});
  counts.replyBytes+=Buffer.byteLength(reply);
  return new Response(reply,{headers:{'Content-Type':'application/json'}});
};
const native=spawn(executable,['--dry-run','--watch','--file',file],{env:{...process.env},stdio:'ignore',windowsHide:true});
const nativeExit=new Promise((ok,bad)=>{native.once('exit',(code,signal)=>ok({code,signal}));native.once('error',bad)});
function nativeSample(){
  if(process.platform==='win32'){
    const line=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',
      '$p=Get-Process -Id '+native.pid+' -ErrorAction Stop; $w=Get-CimInstance Win32_Process -Filter "ProcessId='+native.pid+'"; [pscustomobject]@{cpuSeconds=$p.CPU;rssBytes=$p.WorkingSet64;readOperations=$w.ReadOperationCount;readTransferBytes=$w.ReadTransferCount}|ConvertTo-Json -Compress'],{encoding:'utf8',timeout:10000});
    return JSON.parse(line);
  }
  const [cpu,rss]=execFileSync('ps',['-p',String(native.pid),'-o','time=','-o','rss='],{encoding:'utf8',timeout:5000}).trim().split(/\s+/);
  const cpuSeconds=cpu.split(':').reduce((n,v)=>n*60+Number(v),0);
  return {cpuSeconds,rssBytes:Number(rss)*1024,readOperations:null,readTransferBytes:null};
}
const controller=new AbortController();
const start=performance.now(),cpuStart=process.cpuUsage();
const samples=[];
const done=main(['--watch','--file',file],{readConfig:async()=>config,signal:controller.signal});
async function until(test,message){
  for(let i=0;i<200;i++){if(test())return;await delay(100)}
  throw Error(message);
}
function sample(phase){
  assert.equal(native.exitCode,null,'Native dry-run Watch unexpectedly exited');
  assert.equal(native.signalCode,null,'Native dry-run Watch unexpectedly signaled');
  const cpu=process.cpuUsage(cpuStart);
  samples.push({phase,elapsedSeconds:(performance.now()-start)/1000,
    coreCpuSeconds:(cpu.user+cpu.system)/1e6,coreRssBytes:process.memoryUsage().rss,
    ...counts,native:nativeSample()});
}
try{
  await until(()=>lastLevel===13,'Initial sync missing');
  sample('initial');
  const segment=duration*1000/3;
  await delay(segment);
  sample('idle-before');
  assert.equal(counts.requests,1,'Idle Watch must not upload unchanged files');
  await fs.writeFile(file,snapshot(14,base+1));
  await until(()=>lastLevel===14,'Transient retry did not confirm');
  await fs.writeFile(file,snapshot(15,base+2));
  await until(()=>lastLevel===15,'New state missing');
  sample('changed-and-retried');
  await delay(segment);
  sample('idle-middle');
  assert.equal(counts.requests,4,'Exactly one retry and two changed states expected');
  await fs.writeFile(file,snapshot(13,base+3));
  await until(()=>lastLevel===13,'Return to earlier content must still sync');
  await delay(segment);
  sample('idle-after');
  assert.equal(counts.requests,5);
  assert.ok(counts.sourceOpens<=20,'Excessive source file reads');
  assert.ok(counts.requestBytes>0&&counts.sourceBytes>0);
  console.log('DALTON_BRIDGE_SOAK '+JSON.stringify({status:'passed',platform:process.platform,durationSeconds:samples.at(-1).elapsedSeconds,
    fixture:'actual filesystem; synthetic fetch and responses (application bytes, not wire bytes); native binary dry-run; macOS native I/O counters unavailable',samples}));
}finally{
  controller.abort();
  native.kill('SIGKILL');
  try{await done;await nativeExit}finally{
    fs.open=open;globalThis.fetch=oldFetch;
    for(const [key,value] of Object.entries(oldEnv)){if(value===undefined)delete process.env[key];else process.env[key]=value}
    await fs.rm(root,{recursive:true,force:true});
  }
}
