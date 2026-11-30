import assert from 'node:assert/strict';
import {constants} from 'node:fs';
import {open,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {MAX_DAILY_ARCHIVE_COMPRESSED_BYTES,verifyDailySnapshotBytes} from './daily-snapshot-store.mjs';
import {verifyRestoreInventory} from './restore-inventory.mjs';

export async function verifyRestoreArchives(bundle,independentInventory,loadBytes){
  verifyRestoreInventory(bundle,independentInventory);
  let verified=0,legacy=0;
  for(const row of bundle.dailyRows){
    const previous=row.previousArchives??[];
    assert.ok(Array.isArray(previous),'Ungültige Historie der Privatarchive');
    const references=row.archiveStatus==='private'?[row,...previous]:previous;
    const seen=new Set();
    if(row.legacyArchive||(row.url&&row.archiveStatus!=='private'))legacy++;
    for(const reference of references){
      assert.ok(reference?.archiveStatus==='private'&&reference.date===row.date&&
        typeof reference.sha256==='string'&&/^[a-f0-9]{64}$/.test(reference.sha256)&&!seen.has(reference.pathname),
      'Ungültiger oder doppelter Privatarchivbeleg');
      seen.add(reference.pathname);
      const actual=await verifyDailySnapshotBytes(reference,await loadBytes(reference.sha256));
      const {content,...transport}=actual.quality;
      assert.ok(reference.quality&&Object.entries(transport).every(([key,value])=>reference.quality[key]===value),
        'Archivqualität weicht von der Inventur ab');
      if(Object.hasOwn(reference.quality,'content'))
        assert.deepEqual(reference.quality.content,content,'Archivqualität weicht von der Inventur ab');
      assert.equal(reference.createdAt,actual.createdAt,'Archivzeitpunkt weicht von der Inventur ab');
      verified++;
    }
  }
  return {localPrivateCopiesVerified:verified,legacyRowsRequiringSeparateReview:legacy,providerContacted:false};
}

async function main([bundlePath,inventoryPath,archiveDirectory,...extra]){
  assert.ok(bundlePath&&inventoryPath&&archiveDirectory&&extra.length===0,
    'Aufruf: node scripts/verify-restore-archives.mjs EXPORT.json INVENTUR.json ARCHIVVERZEICHNIS');
  const [bundle,inventory]=await Promise.all([bundlePath,inventoryPath].map(async path=>JSON.parse(await readFile(path,'utf8'))));
  const result=await verifyRestoreArchives(bundle,inventory,async digest=>{
    const file=await open(join(archiveDirectory,digest+'.json.gz'),constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));
    try{
      const info=await file.stat();
      assert.ok(info.isFile()&&info.size<=MAX_DAILY_ARCHIVE_COMPRESSED_BYTES,'Ungültige Archivdatei');
      const bytes=Buffer.alloc(info.size+1);
      let length=0;
      while(length<bytes.length){
        const {bytesRead}=await file.read(bytes,length,bytes.length-length,length);
        if(!bytesRead)break;
        length+=bytesRead;
      }
      assert.equal(length,info.size,'Archivdatei hat sich beim Lesen geändert');
      return bytes.subarray(0,length);
    }finally{await file.close();}
  });
  console.log(JSON.stringify(result));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  await main(process.argv.slice(2)).catch(error=>{console.error('Archivprüfung abgebrochen:',error.message);process.exitCode=1;});
}
