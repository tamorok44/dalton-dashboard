import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir,mkdtemp,readFile,rename,rm,truncate,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {main} from './dalton-sync-client.mjs';
import {addonSyncContentIdentity,normalizeAddonSyncPayload} from './addon-sync.mjs';
import {prepareAddonSync} from './addon-sync-store.mjs';

const endpoint='https://bridge-tests.invalid/api/addon-sync';
const startClock=Math.floor(Date.now()/1000)-600;
const original=await readFile(new URL('./fixtures/bridge-savedvariables.lua',import.meta.url),'utf8');
const watchTiming={debounceMs:35,retryMs:75,maxRetryMs:150,discoveryMs:10000};
const token='ddv1_'+'A'.repeat(43);
const config={endpoint,deviceToken:token,characterSlug:'cole-dalton',characterName:'Cole Dalton'};
const crashOnly=process.argv.includes('--crash-only');
const oldFetch=globalThis.fetch;
const envKeys=['DALTON_SYNC_ENDPOINT','DALTON_SYNC_TOKEN','DALTON_DEVICE_TOKEN','DALTON_SYNC_PREVIEW_SHARE_URL','DALTON_WOW_ROOT','DALTON_BRIDGE_STARTUP_NONCE','PROGRAMFILES(X86)','PROGRAMFILES'];
const oldEnv=Object.fromEntries(envKeys.map(key=>[key,process.env[key]]));
for(const key of envKeys)delete process.env[key];
const root=await mkdtemp(join(tmpdir(),'dalton-bridge-watch-'));
const controllers=[];
let step=0;

function snapshot(level,seconds,name='Cole Dalton'){
  return original.replaceAll('1795516000',String(startClock+seconds))
    .replace('["level"] = 13','["level"] = '+level).replace('Cole Dalton',name);
}
function responseFor(raw,duplicate=false){
  const name=raw.sections.character.name;
  return Response.json({duplicate,acceptedSyncId:raw.syncId,character:{name,slug:name.toLowerCase().replace(' ','-')},summary:{syncId:raw.syncId}});
}
function assertRequest(url,options){
  assert.equal(String(url),endpoint);
  assert.equal(options.headers.Authorization,'Device '+token);
  assert.equal(options.redirect,'error');
  assert.equal(options.signal.aborted,false);
  const raw=JSON.parse(options.body);
  assert.equal(Object.hasOwn(raw.sections,'economy'),false);
  assert.equal(Object.hasOwn(raw.sections,'inventory'),false);
  assert.match(raw.syncId,/^[a-f0-9]{64}$/);
  return raw;
}
function receiver(){
  const stored=new Map();
  return {
    stored,
    accept(raw){
      const name=raw.sections.character.name;
      const result=prepareAddonSync(stored.get(name),normalizeAddonSyncPayload(raw));
      stored.set(name,result);
      return responseFor(raw,result.duplicate);
    }
  };
}
async function until(predicate,message){
  for(let i=0;i<250;i++){
    if(predicate())return;
    await delay(20);
  }
  assert.fail(message);
}
async function makeFile({contents=snapshot(13,1),hierarchy=false}={}){
  const dir=join(root,String(++step));
  const file=hierarchy?join(dir,'WTF','Account','account-uuid','Realm','Character','SavedVariables','DaltonDashboard.lua'):join(dir,'SavedVariables','DaltonDashboard.lua');
  await mkdir(dirname(file),{recursive:true});
  if(contents!==null)await writeFile(file,contents);
  return {file,dir};
}
function launch(file,fetch,{configOverride=config,discover=false}={}){
  globalThis.fetch=fetch;
  const controller=new AbortController();
  controllers.push(controller);
  const args=file?['--watch','--file',file]:['--watch'];
  if(!discover)process.env.DALTON_WOW_ROOT=join(root,'empty-root');
  const done=main(args,{readConfig:async()=>configOverride,signal:controller.signal,watchTiming});
  return {done,stop:async()=>{controller.abort();await done}};
}

try{
  // Force-terminate a real Watch process after the receiver commits and
  // before its acknowledgement. The restarted process has no in-memory state.
  {
    const {file}=await makeFile();
    const server=receiver();
    const worker=String.raw`
      const [module,config,file]=process.argv.slice(1);
      const {main}=await import(module);
      globalThis.fetch=async(url,options)=>{
        const reply=new Promise(resolve=>process.once('message',resolve));
        process.send({url:String(url),auth:options.headers.Authorization,payload:JSON.parse(options.body)});
        return Response.json(await reply);
      };
      const controller=new AbortController();
      process.on('disconnect',()=>controller.abort());
      await main(['--watch','--file',file],{readConfig:async()=>JSON.parse(config),signal:controller.signal});`;
    const attempt=async(acknowledge)=>{
      const child=spawn(process.execPath,['--input-type=module','--eval',worker,new URL('./dalton-sync-client.mjs',import.meta.url).href,JSON.stringify(config),file],{
        env:{...process.env,DALTON_WOW_ROOT:join(root,'empty-root')},stdio:['ignore','ignore','inherit','ipc']
      });
      const exited=once(child,'exit');
      try{
        const [message]=await once(child,'message',{signal:AbortSignal.timeout(5000)});
        assert.equal(message.url,endpoint);
        assert.equal(message.auth,'Device '+token);
        const reply=await server.accept(message.payload).json();
        if(acknowledge){child.send(reply);child.disconnect();}
        else child.kill('SIGKILL');
        const [code,signal]=await exited;
        if(acknowledge)assert.equal(code,0);
        else assert.equal(signal,'SIGKILL');
        return reply;
      }finally{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');await exited;}
    };
    const first=await attempt(false),second=await attempt(true);
    assert.equal(first.duplicate,false);
    assert.equal(second.duplicate,true);
    assert.equal(first.acceptedSyncId,second.acceptedSyncId);
    console.log('Bridge crash: hard process exit after commit and idempotent restart: OK');
  }

  if(!crashOnly)await runWatchScenarios();
}finally{
  for(const controller of controllers)controller.abort();
  globalThis.fetch=oldFetch;
  for(const [key,value] of Object.entries(oldEnv)){
    if(value===undefined)delete process.env[key];
    else process.env[key]=value;
  }
  await rm(root,{recursive:true,force:true});
}

async function runWatchScenarios(){
  // Capture ordering and receipt deduplication use the backend state machine,
  // while the disk writes and watcher here are actual platform operations.
  {
    const {file}=await makeFile();
    const server=receiver(),sent=[];
    const fetch=async(url,options)=>{
      const raw=assertRequest(url,options);
      const result=server.accept(raw);
      sent.push(raw);
      if(raw.sections.character.level===15)throw Error('synthetic response lost after commit');
      return result;
    };
    let bridge=launch(file,fetch);
    await until(()=>sent.length===1,'Initial snapshot must be delivered');
    await writeFile(file,snapshot(13,2));
    await delay(190);
    assert.equal(sent.length,1,'Clock-only edits stay suppressed while acknowledged');
    await writeFile(file,snapshot(14,3));
    await until(()=>sent.length===2,'Logical change must be delivered');
    await writeFile(file,snapshot(13,4));
    await until(()=>sent.length===3,'A newer return to the original data must be delivered');
    assert.deepEqual(addonSyncContentIdentity(sent[0]),addonSyncContentIdentity(sent[2]));
    assert.notEqual(sent[0].syncId,sent[2].syncId);
    assert.equal(server.stored.get('Cole Dalton').payload.sections.character.level,13);

    await writeFile(file,snapshot(15,5));
    await until(()=>sent.length===4,'Intermediate snapshot reaches Redis state machine');
    assert.equal(server.stored.get('Cole Dalton').payload.sections.character.level,15);
    await writeFile(file,snapshot(13,6));
    await until(()=>server.stored.get('Cole Dalton').payload.sections.character.level===13,'Lost intervening answer cannot suppress restored prior content');
    await bridge.stop();
    const latestId=sent.at(-1).syncId;
    const retransmit=sent.length;
    bridge=launch(file,fetch);
    await until(()=>sent.length>retransmit,'Process restart should resend the same receipt');
    assert.equal(sent.at(-1).syncId,latestId);
    assert.equal(server.stored.get('Cole Dalton').duplicate,true);
    await bridge.stop();
  }

  // Simulate cold-start disconnect and backend refresh-lock contention. There
  // is deliberately no second filesystem event to trigger delivery.
  {
    const {file}=await makeFile();
    const sent=[];
    const bridge=launch(file,async(url,options)=>{
      const raw=assertRequest(url,options);
      sent.push(raw.syncId);
      if(sent.length===1)throw Error('synthetic offline network; not logged verbatim');
      if(sent.length===2)return Response.json({code:'SYNC_BUSY'},{status:409});
      if(sent.length===3)return Response.json({},{status:503});
      if(sent.length===4){
        const unconfirmed=await responseFor(raw).json();
        return Response.json({...unconfirmed,summary:{...unconfirmed.summary,pending:true}});
      }
      return responseFor(raw);
    });
    await until(()=>sent.length===5,'Unchanged pending snapshot must retry after provider returns');
    await delay(300);
    assert.equal(sent.length,5,'Acknowledgement stops retries and idle traffic');
    assert.equal(new Set(sent).size,1,'Same snapshot uses exact same receipt after connection and lock failures');
    await bridge.stop();
  }

  // Keep the watcher armed during an in-flight first request. A write that
  // occurs only during that request still generates exactly one new delivery.
  {
    const {file}=await makeFile();
    let release;
    const gate=new Promise(resolve=>{release=resolve});
    const received=[];
    const bridge=launch(file,async(url,options)=>{
      const raw=assertRequest(url,options);
      received.push(raw.sections.character.level);
      if(received.length===1)await gate;
      return responseFor(raw);
    });
    await until(()=>received.length===1,'Initial HTTP send is in flight');
    await writeFile(file,snapshot(14,2));
    await delay(100);
    assert.deepEqual(received,[13],'No overlapping uploads during filesystem changes');
    release();
    await until(()=>received.length===2,'Change during initial HTTP send must not be lost');
    await delay(150);
    assert.deepEqual(received,[13,14]);
    await bridge.stop();
  }

  // Desired same-origin Preview authorization can recover from an expired
  // cookie. Neither offline at startup nor Preview expiry restarts the process.
  {
    const {file}=await makeFile();
    let shareRequests=0;
    const cookies=[];
    const share='https://bridge-tests.invalid/?share=synthetic';
    const bridge=launch(file,async(url,options)=>{
      if(String(url)===share){
        assert.equal(options.redirect,'manual');
        assert.equal(options.headers,undefined);
        shareRequests++;
        if(shareRequests===1)throw Error('synthetic preview offline');
        return new Response(null,{status:302,headers:{location:'https://other.invalid/path','set-cookie':`_vercel_jwt=preview-${shareRequests}; HttpOnly; Secure`}});
      }
      const raw=assertRequest(url,options);
      cookies.push(options.headers.Cookie);
      if(cookies.length===1)return Response.json({},{status:401});
      return responseFor(raw);
    },{configOverride:{...config,previewShareUrl:share}});
    await until(()=>cookies.length===2,'Cold offline preview handshake and later expired cookie must recover');
    assert.deepEqual(cookies,['_vercel_jwt=preview-2','_vercel_jwt=preview-3']);
    await delay(300);
    assert.equal(shareRequests,3);
    await bridge.stop();
  }

  // Respect provider quota after a 429 even if the pending file changes.
  {
    const {file}=await makeFile();
    const sent=[];
    const bridge=launch(file,async(url,options)=>{
      const raw=assertRequest(url,options);
      sent.push({time:performance.now(),level:raw.sections.character.level});
      if(sent.length===1)return Response.json({},{status:429,headers:{'retry-after':'1'}});
      return responseFor(raw);
    });
    await until(()=>sent.length===1,'First request should be rate-limited');
    await writeFile(file,snapshot(16,3));
    await delay(350);
    assert.equal(sent.length,1);
    await until(()=>sent.length===2,'Rate-limited delivery should resume automatically');
    assert.ok(sent[1].time-sent[0].time>=950,'No request before Retry-After');
    assert.equal(sent[1].level,16,'Retry reads the newest local snapshot');
    await bridge.stop();
  }

  // Permanent capture conflict and revoked authorization must not spin.
  for(const [status,code,expected] of [[409,'SYNC_CONFLICT',1],[409,null,3],[401,null,1]]){
    const {file}=await makeFile();
    const sent=[];
    const bridge=launch(file,async(url,options)=>{
      sent.push(assertRequest(url,options));
      return Response.json({code},{status});
    });
    await until(()=>sent.length===expected,'Rejection policy should reach its final attempt');
    await delay(270);
    assert.equal(sent.length,expected);
    await writeFile(file,snapshot(status===409&&code?13:17,2));
    if(status===401)await delay(200);
    else await until(()=>sent.length>expected,'A modified snapshot can retry after a capture conflict');
    if(status===401)assert.equal(sent.length,1,'Confirmed credential rejection pauses fetch even after new content');
    await bridge.stop();
  }

  // Guard the watched parent to survive directory replacement, and attach
  // promptly to a previously missing explicit file without polling the game.
  {
    const {file}=await makeFile({contents:null});
    const sent=[];
    const bridge=launch(file,async(url,options)=>{
      const raw=assertRequest(url,options);
      sent.push(raw.sections.character.level);
      return responseFor(raw);
    });
    await delay(150);
    await writeFile(file,snapshot(13,1));
    await until(()=>sent.length===1,'Missing explicit file must attach when created');
    const dir=dirname(file);
    await rename(dir,dir+'.old');
    await delay(100);
    await mkdir(dir);
    await writeFile(file,snapshot(14,2));
    await until(()=>sent.length===2,'Replacement directory watcher must resume within event window');
    await writeFile(file,snapshot(15,3));
    await until(()=>sent.length===3,'Second file change proves that current directory is watched');
    assert.deepEqual(sent,[13,14,15]);
    await bridge.stop();
  }

  // Account-level Relay can appear after the character SavedVariables. Its
  // authorization and progress are independent of the local character.
  {
    const {file,dir}=await makeFile({hierarchy:true});
    process.env.DALTON_WOW_ROOT=dir;
    const relayFile=join(dir,'WTF','Account','account-uuid','SavedVariables','DaltonDashboard.lua');
    const sent=[];
    let relayFailed=false;
    const bridge=launch(null,async(url,options)=>{
      const raw=assertRequest(url,options);
      sent.push(raw.sections.character.name);
      if(raw.sections.character.name==='Chucky Dalton'&&!relayFailed){
        relayFailed=true;
        return Response.json({},{status:503});
      }
      return responseFor(raw);
    },{discover:true});
    await until(()=>sent.length===1,'Character discovery must sync before Relay exists');
    await mkdir(dirname(relayFile));
    const charDb=snapshot(14,2,'Chucky Dalton').replace(/^DaltonDashboardCharDB\s*=\s*/,'');
    await writeFile(relayFile,'DaltonDashboardDB = { schemaVersion = 1, relayInbox = { chucky = { charDb = '+charDb+' } } }');
    await until(()=>sent.length===3,'New account Relay file must be discovered and its transient loss retried');
    assert.deepEqual(sent,['Cole Dalton','Chucky Dalton','Chucky Dalton'],'Acknowledged direct record must not be sent in Relay retry');
    await bridge.stop();
  }

  // A valid file replaced with another trusted character is not sent using
  // the saved credential. Shutdown cancels the active scoped transport.
  {
    const {file}=await makeFile({contents:snapshot(13,1,'Dolly Dalton')});
    const wrongCharacterConfig={...config,characterSlug:'dolly-dalton',characterName:'Dolly Dalton'};
    let calls=0,requestSignal=null;
    const bridge=launch(file,async(url,options)=>{
      const raw=assertRequest(url,options);
      assert.equal(raw.sections.character.name,'Dolly Dalton');
      calls++;
      if(calls===1)return responseFor(raw);
      requestSignal=options.signal;
      return new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true}));
    },{configOverride:wrongCharacterConfig});
    await until(()=>calls===1,'Same-identity saved credential must sync');
    await writeFile(file,snapshot(14,2,'Chucky Dalton'));
    await delay(200);
    assert.equal(calls,1,'Different saved character must never be sent');
    await writeFile(file,snapshot(15,3,'Dolly Dalton'));
    await until(()=>requestSignal!==null,'Second valid change must start');
    await bridge.stop();
    assert.equal(requestSignal.aborted,true,'Shutdown aborts an in-flight sync');
  }

  {
    const {file}=await makeFile();
    await truncate(file,16*1024*1024+1);
    globalThis.fetch=()=>assert.fail('Oversized source must never reach the network');
    await assert.rejects(main(['--dry-run','--file',file],{readConfig:async()=>({})}),/höchstens 16 MiB/);
  }
  console.log('Bridge watch: receipt ordering and retry, offline recovery, throttling, credential scope, filesystem replacements, late Relay discovery, shutdown and size limits: OK');
}
