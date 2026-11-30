import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {mkdtemp,readFile,writeFile,symlink,chmod,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {persistBackup,readPersistedBackup} from './persist-isolated-backup.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const dump=Buffer.from('synthetic-dump-fixture'),data=Buffer.from('synthetic-blob-fixture');
const bundle={schema:1,scope:'isolated-only',commit:'a78cae924d07e4022f334806a92e35b1f20e97ce',sourceRedisId:'source-redis-fixture',sourceBlobId:'source-blob-fixture',capturedAt:Date.now(),rows:[{key:'qa:profile',type:'string',content:Buffer.from('synthetic-secret-marker').toString('base64'),expiresAt:-1,disposition:'restore',dump:dump.toString('base64'),dumpSha256:sha(dump)}],blobs:[{path:'history/test.gz',bytes:data.length,sha256:sha(data),data:data.toString('base64')}]};
const dir=await realpath(await mkdtemp(join(tmpdir(),'dalton-backup-')));
const key=randomBytes(32);
try{
 const evidence=await persistBackup(dir,'backup.json',bundle,key);
 assert.equal(evidence.encrypted,true);assert.deepEqual(await readPersistedBackup(dir,'backup.json',key,evidence.sha256),bundle);
 const raw=await readFile(join(dir,'backup.json'),'utf8');assert.ok(!raw.includes('synthetic-secret-marker')&&!raw.includes(bundle.rows[0].content)&&!raw.includes(bundle.rows[0].dump));
 await assert.rejects(persistBackup(dir,'backup.json',bundle,key));assert.equal(await readFile(join(dir,'backup.json'),'utf8'),raw);
 await assert.rejects(readPersistedBackup(dir,'backup.json',randomBytes(32),evidence.sha256));
 await assert.rejects(readPersistedBackup(dir,'backup.json',key,'0'.repeat(64)));
 await symlink(join(dir,'backup.json'),join(dir,'link.json'));await assert.rejects(readPersistedBackup(dir,'link.json',key,evidence.sha256));
 await chmod(join(dir,'backup.json'),0o644);await assert.rejects(readPersistedBackup(dir,'backup.json',key,evidence.sha256));await chmod(join(dir,'backup.json'),0o600);
 const changed=JSON.parse(raw);changed.tag=randomBytes(16).toString('base64');await writeFile(join(dir,'backup.json'),JSON.stringify(changed));await assert.rejects(readPersistedBackup(dir,'backup.json',key,evidence.sha256));
 console.log(JSON.stringify({status:'passed',scope:'encrypted-file-persistence-only',checks:8,releaseAuthorized:false}));
}finally{await rm(dir,{recursive:true,force:true})}
