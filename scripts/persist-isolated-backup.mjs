// Local encrypted backup persistence. No provider credentials or automatic release.
import assert from 'node:assert/strict';
import {constants} from 'node:fs';
import {open,lstat,realpath,link,unlink,opendir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {sealBackup,openBackup} from './isolated-backup-engine.mjs';
const LIMIT=180*1024*1024;
const filename=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,150}\.json$/.test(x);
async function protectedDirectory(dir){
 const full=resolve(dir);assert.equal(await realpath(full),full,'Directory must not traverse symlinks');
 const info=await lstat(full);assert.ok(info.isDirectory()&&!info.isSymbolicLink());
 if(process.platform!=='win32'){assert.equal(info.uid,process.getuid());assert.equal(info.mode&0o077,0,'Directory must be private')}
 else throw Error('Windows ACL attestation unavailable; use reviewed POSIX backup host');
 return full;
}
async function fsyncDir(dir){const fd=await open(dir,constants.O_RDONLY|constants.O_DIRECTORY);try{await fd.sync()}finally{await fd.close()}}
export async function persistBackup(dir,name,bundle,key){
 assert.ok(filename(name));const root=await protectedDirectory(dir),target=join(root,name);
 const sealed=sealBackup(bundle,key),raw=Buffer.from(JSON.stringify(sealed)+'\n');assert.ok(raw.length<=LIMIT);
 const tmp=join(root,'.pending-'+randomUUID());
 let created=false;
 try{
  const file=await open(tmp,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|(constants.O_NOFOLLOW??0),0o600);created=true;
  try{await file.writeFile(raw);await file.sync();const info=await file.stat();assert.equal(info.size,raw.length);assert.equal(info.mode&0o077,0)}finally{await file.close()}
  // Hard link is an atomic no-overwrite publication on the same filesystem.
  await link(tmp,target);await fsyncDir(root);
 }finally{if(created){await unlink(tmp);await fsyncDir(root)}}
 return {sha256:sealed.sha256,bytes:raw.length,encrypted:true};
}
async function checkPublicationLinks(root,info){
 if(info.nlink===1)return;
 assert.equal(info.nlink,2,'Unexpected backup links');
 let scanned=0;
 for await(const entry of await opendir(root)){
  assert.ok(++scanned<=20000,'Too many entries to confirm interrupted publication');
  if(!entry.isFile()||!/^\.pending-[a-f0-9-]{36}$/.test(entry.name))continue;
  const pending=await lstat(join(root,entry.name));
  if(pending.dev===info.dev&&pending.ino===info.ino&&pending.uid===info.uid&&(pending.mode&0o077)===0)return;
 }
 throw Error('Could not confirm private pending publication');
}
export async function readPersistedBackup(dir,name,key,expected){
 assert.ok(filename(name));const root=await protectedDirectory(dir),path=join(root,name);
 const file=await open(path,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));
 try{
  const before=await file.stat();assert.ok(before.isFile()&&before.size>0&&before.size<=LIMIT);
  assert.equal(before.uid,process.getuid());assert.equal(before.mode&0o077,0);
  await checkPublicationLinks(root,before);
  const bytes=Buffer.alloc(before.size+1);let length=0;
  while(length<bytes.length){const r=await file.read(bytes,length,bytes.length-length,length);if(!r.bytesRead)break;length+=r.bytesRead}
  const after=await file.stat();assert.equal(length,before.size);assert.equal(after.size,before.size);assert.equal(after.mtimeMs,before.mtimeMs);assert.equal(after.ctimeMs,before.ctimeMs);
  return openBackup(JSON.parse(bytes.subarray(0,length).toString('utf8')),key,expected);
 }finally{await file.close()}
}
