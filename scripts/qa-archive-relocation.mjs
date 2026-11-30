// Offline-only migration of authenticated private archive references.
// Do not use for public legacy URLs or activation of a restored datastore.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {verifyRestoreArchives} from './verify-restore-archives.mjs';
import {summarizeRestoreInventory} from './restore-inventory.mjs';
import {verifyBlob,verifyDailySnapshotBytes} from './daily-snapshot-store.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const storeHost=id=>{
 assert.match(id,/^store_[a-zA-Z0-9]+$/);
 return id.slice(6).toLowerCase()+'.private.blob.vercel-storage.com';
};
function checkHost(meta,host){
 const url=verifyBlob(meta,meta.pathname);
 assert.equal(new URL(url).hostname,host,'Unattested source or target store');
 return url;
}
export async function planArchiveRelocation({bundle,independentInventory,sourceStoreId,targetStoreId,productionStoreIds,sourcePaths,targetPaths,sourceRead,targetRead}){
 const source=storeHost(sourceStoreId),target=storeHost(targetStoreId);
 assert.ok(Array.isArray(productionStoreIds)&&productionStoreIds.length>0);
 const forbidden=productionStoreIds.map(storeHost);
 assert.ok(source!==target&&!forbidden.includes(source)&&!forbidden.includes(target),'Store isolation required');
 assert.ok(typeof sourceRead==='function'&&typeof targetRead==='function');
 const expectedPaths=[...new Set(bundle.dailyRows.flatMap(row=>[
   ...(row.archiveStatus==='private'?[row.pathname]:[]),...(row.previousArchives??[]).map(ref=>ref.pathname)
 ]))].sort();
 for(const paths of [sourcePaths,targetPaths]){
  assert.ok(Array.isArray(paths)&&paths.length<=20000,'Complete store path inventory required');
  assert.deepEqual([...paths].sort(),expectedPaths,'Archive paths are missing, duplicated or unreferenced');
 }
 const sourceProof=await verifyRestoreArchives(bundle,independentInventory,sourceRead);
 assert.equal(sourceProof.legacyRowsRequiringSeparateReview,0,'Legacy public archive requires separate review');
 const relocated=structuredClone(bundle),seen=new Set(),copies=[];
 async function relocate(ref){
  const from=checkHost(ref,source);
  const old=await sourceRead(ref.sha256);
  assert.ok(Buffer.isBuffer(old)&&sha(old)===ref.sha256);
  const dest={...ref,url:'https://'+target+'/'+ref.pathname};
  const verified=await targetRead(ref.pathname);
  assert.ok(Buffer.isBuffer(verified)&&verified.equals(old),'Target archive bytes differ');
  checkHost(dest,target);
  await verifyDailySnapshotBytes(dest,verified);
  if(!seen.has(ref.pathname)){seen.add(ref.pathname);copies.push({pathname:ref.pathname,sha256:ref.sha256,bytes:verified.length,sourceUrl:from,targetUrl:dest.url});}
  return dest;
 }
 for(let i=0;i<relocated.dailyRows.length;i++){
  const row=relocated.dailyRows[i];
  if(row.archiveStatus==='private')relocated.dailyRows[i]=await relocate(row);
  const current=relocated.dailyRows[i];
  if(current.previousArchives){
   const history=[];
   for(const previous of current.previousArchives)history.push(await relocate(previous));
   current.previousArchives=history;
  }
 }
 const resultInventory=summarizeRestoreInventory(relocated);
 // This is a new expected inventory, not evidence that target Redis was read.
 relocated.inventory=resultInventory;
 const byHash=new Map(copies.map(c=>[c.sha256,c.pathname]));
 const targetProof=await verifyRestoreArchives(relocated,resultInventory,hash=>targetRead(byHash.get(hash)));
 assert.equal(targetProof.localPrivateCopiesVerified,sourceProof.localPrivateCopiesVerified);
 // Pointer provenance is outside this projection; do not generate runnable
 // pointer or index mutations from dates or an incomplete inventory.
 return {bundle:relocated,expectedInventory:resultInventory,copies,sourceProof,targetProof,
  activationAuthorized:false,releaseAuthorized:false};
}
