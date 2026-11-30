import assert from 'node:assert/strict';
import {spawn,execFile} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {promisify} from 'node:util';

const exec=promisify(execFile);

// The caller cannot supply a socket or host. The server is disposable, has no
// TCP listener and sees only staged DUMP bytes over a mode-0600 Unix socket.
export async function withLocalDumpVerifier(work){
 const dir=await mkdtemp(join(tmpdir(),'dalton-dump-')),socket=join(dir,'r.sock');
 const server=spawn('redis-server',['--port','0','--unixsocket',socket,'--unixsocketperm','600',
  '--dir',dir,'--save','','--appendonly','no','--maxmemory','256mb'],{stdio:'ignore'});
 const stopped=new Promise(resolve=>{server.once('exit',resolve);server.once('error',resolve)});
 const cmd=async(args,options={})=>(await exec('redis-cli',['-s',socket,'-e',...args],{timeout:5000,maxBuffer:40*1024*1024,...options})).stdout;
 try{
  let started=false;
  for(let n=0;n<50;n++){
   try{if((await cmd(['PING'])).trim()==='PONG'){started=true;break}}catch{}
   await delay(20);
  }
  assert.ok(started,'Disposable Redis verifier unavailable');
  const readDump=async bytes=>{
   assert.ok(Buffer.isBuffer(bytes)&&bytes.length<=16*1024*1024);
   const child=spawn('redis-cli',['-s',socket,'-e','-x','RESTORE','verification','0'],{stdio:['pipe','ignore','ignore']});
   const restored=new Promise((resolve,reject)=>{
    child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(Error('Unusable Redis DUMP')));
    child.stdin.once('error',reject);
   });
   const timeout=setTimeout(()=>child.kill('SIGKILL'),5000);
   child.stdin.end(bytes);
   try{
    await restored;
    const script=`
     local key=KEYS[1]
     local typ=redis.call('TYPE',key).ok
     local commands={hash='HGETALL',list='LRANGE',set='SMEMBERS',zset='ZRANGE'}
     local function hex(v)
      return (v:gsub('.',function(c) return string.format('%02x',string.byte(c)) end))
     end
     if typ=='string' then return {typ,hex(redis.call('GET',key))} end
     local command=commands[typ]
     if not command then return redis.error_reply('Unsupported DUMP type') end
     local values
     if typ=='zset' then values=redis.call(command,key,0,-1,'WITHSCORES')
     elseif typ=='list' then values=redis.call(command,key,0,-1)
     else values=redis.call(command,key) end
     for i=1,#values do values[i]=hex(values[i]) end
     return {typ,values}`;
    const [type,raw]=JSON.parse(await cmd(['--json','EVAL',script,'1','verification']));
    const base64=value=>Buffer.from(value,'hex').toString('base64');
    if(type==='string')return {type,content:base64(raw)};
    const values=raw.map(base64);
    if(type==='hash'){
     const pairs=[];
     for(let i=0;i<values.length;i+=2)pairs.push([values[i],values[i+1]]);
     return {type,content:pairs.sort((a,b)=>a[0]<b[0]?-1:1)};
    }
    return {type,content:type==='set'?values.sort():values};
   }finally{
    clearTimeout(timeout);
    await cmd(['DEL','verification']);
   }
  };
  return await work({id:'local-dump-'+randomUUID(),readDump},socket);
 }finally{server.kill('SIGKILL');await stopped;await rm(dir,{recursive:true,force:true})}
}
