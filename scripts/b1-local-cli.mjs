// Run locally only. Never pass credentials as command arguments.
import assert from 'node:assert/strict';
import {readFile,open,lstat,realpath} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {prepareB1,finishB1,abortB1,liveOperatorIO,reviewFixture} from './b1-operator-handoff.mjs';
import * as sdk from '@vercel/blob';
const [phase,dir]=process.argv.slice(2);
try{
 assert.ok(['prepare','review','finish','abort'].includes(phase)&&dir);
 assert.ok(process.platform!=='win32','Private POSIX working directory required');
 const root=resolve(dir);assert.equal(await realpath(root),root);
 const st=await lstat(root);assert.ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===process.getuid()&&(st.mode&0o077)===0);
 const input=async name=>{const p=join(root,name),info=await lstat(p);assert.ok(info.isFile()&&!info.isSymbolicLink()&&info.nlink===1&&info.uid===process.getuid()&&(info.mode&0o077)===0&&info.size<=65536);return JSON.parse(await readFile(p,'utf8'))};
 const output=async(name,value)=>{
  const fd=await open(join(root,name),'wx',0o600);
  try{await fd.writeFile(JSON.stringify(value,null,2)+'\n');await fd.sync()}finally{await fd.close()}
  const directory=await open(root,'r');try{await directory.sync()}finally{await directory.close()}
 };
 if(phase==='review'){
  assert.ok(!process.env.B1_REDIS_WRITER_TOKEN&&!process.env.B1_BLOB_WRITER_TOKEN,'No writer credentials in reviewer process');
  await output('review.json',await reviewFixture(await input('handoff.json'),{readToken:process.env.B1_REDIS_READER_TOKEN}));
 }else{
  const io=liveOperatorIO({redisToken:process.env.B1_REDIS_WRITER_TOKEN,blobToken:process.env.B1_BLOB_WRITER_TOKEN,sdk});
  if(phase==='prepare'){
   const m=await prepareB1(await input('approval.json'),io,{journal:j=>output('journal-'+j.state+'.json',j)});
   await output('handoff.json',m);
  }else if(phase==='finish')await output('finish.json',await finishB1(await input('handoff.json'),await input('review.json'),io));
  else await output('abort.json',await abortB1(await input('journal-planned.json'),io));
 }
 console.log(JSON.stringify({phase,completed:true,privateOutputDirectory:true,releaseAuthorized:false}));
}catch{console.error('B1 stopped safely; inspect private journal and provider state locally. No credentials printed.');process.exitCode=1}
