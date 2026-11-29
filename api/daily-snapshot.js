import {canonicalRoster,rosterMatches,rosterKey} from '../scripts/daily-roster.mjs';
import {fetchForeverSnapshot,blizzardApiConfigured} from '../scripts/blizzard-api.mjs';
import {saveDailySnapshot,recoverDailySnapshot,dailySnapshotStoreConfigured,withinArchiveDeadline,archivePath,verifyBlob} from '../scripts/daily-snapshot-store.mjs';
import {configured,loadCharactersForWrite,acquireRefreshLock,releaseRefreshLock,loadDailyProfileReceipt} from '../scripts/character-store.mjs';
import {getDailySnapshot,registerDailySnapshot,acquireDailySnapshotLock,releaseDailySnapshotLock} from '../scripts/history-store.mjs';
import {refreshAndPersist} from '../scripts/refresh-service.mjs';
import {ensurePetRuleState} from '../scripts/pet-rule-store.mjs';
import {publicPetRuleState} from '../scripts/pet-rulebook.mjs';
import {canonicalProfileGeneration} from '../scripts/version-metadata.mjs';

export const config={maxDuration:60};

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function acquireRefreshLockWithRetry({attempts=3,delayMs=2500}={}){
  for(let attempt=0;attempt<attempts;attempt++){
    const token=await acquireRefreshLock();
    if(token)return token;
    if(attempt<attempts-1)await sleep(delayMs);
  }
  return null;
}

export function berlinClock(date=new Date()){
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{
    timeZone:'Europe/Berlin',
    year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  }).formatToParts(date).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
  return {date:parts.year+'-'+parts.month+'-'+parts.day,hour:Number(parts.hour),minute:Number(parts.minute)};
}
const identities=data=>canonicalRoster(data.characters.map(c=>({slug:c.slug,id:c.blizzardCharacterId??null})));
export function profileRefreshComplete(receipt,date,expectedRoster=null){
  return receipt?.source==='daily'&&receipt.date===date&&receipt.persisted===true&&
    Number.isInteger(receipt.total)&&receipt.total>0&&receipt.success===receipt.total&&Boolean(canonicalProfileGeneration(receipt.generatedAt))&&
    Array.isArray(receipt.roster)&&receipt.roster.length===receipt.total&&rosterMatches(receipt.roster,expectedRoster??receipt.roster);
}
function profileRefreshMatchesData(receipt,date,data){
  const actual=canonicalProfileGeneration(data?.generatedAt);
  const recorded=canonicalProfileGeneration(receipt?.generatedAt);
  return Boolean(actual&&recorded&&recorded<=actual&&profileRefreshComplete(receipt,date,identities(data)));
}
function privateArchiveComplete(meta,expectedRoster=null){
  try{verifyBlob(meta,archivePath(meta.date,meta.roster));}catch{return false;}
  return meta?.archiveStatus==='private'&&['complete','partial'].includes(meta.quality?.status)&&meta.quality?.identity==='roster_id_and_slug'&&
    typeof meta.url==='string'&&/^https:\/\/[^/]+\.private\.blob\.vercel-storage\.com\//.test(meta.url)&&
    typeof meta.sha256==='string'&&/^[a-f0-9]{64}$/.test(meta.sha256)&&Array.isArray(meta.roster)&&
    meta.characters===meta.roster.length&&rosterMatches(meta.roster,expectedRoster??meta.roster)&&meta.rosterKey===rosterKey(meta.roster);
}
const sameArchiveBytes=(a,b)=>['date','url','pathname','sha256','gzipBytes','rawBytes'].every(key=>a[key]===b[key]);
function findIndexedArchive(day,existing,roster){
  const path=archivePath(day,roster);
  const previous=Array.isArray(existing?.previousArchives)?existing.previousArchives:[];
  const primary=existing?.archiveStatus==='private'?existing:null;
  const matches=[primary,...previous].filter(ref=>ref&&(ref.pathname===path||rosterMatches(ref.roster,roster)));
  if(matches.some(ref=>!privateArchiveComplete(ref,roster)||ref.date!==day||!sameArchiveBytes(ref,matches[0])))
    throw Error('Widersprüchliche Belege für das Privatarchiv');
  return matches[0]??null;
}
// Structural metadata proof only. Reusing an indexed private archive also
// requires a fresh, uncached authenticated read of the original bytes.
export function dailyRefreshComplete(snapshotMeta,archiveConfigured=false){
  return Boolean(profileRefreshComplete(snapshotMeta?.refresh,snapshotMeta?.date)&&
    (privateArchiveComplete(snapshotMeta,snapshotMeta?.refresh?.roster)||(!archiveConfigured&&snapshotMeta?.archiveStatus==='disabled')));
}

export async function refreshDailyCharacters(date,{takeLock=acquireRefreshLockWithRetry,releaseLock=releaseRefreshLock,readReceipt=loadDailyProfileReceipt,refresh=refreshAndPersist,readRoster=loadCharactersForWrite}={}){
  const refreshLock=await takeLock();
  if(!refreshLock)return {pending:true,reason:'refresh_lock_unavailable',persisted:false};
  try{
    const prior=await readReceipt(date);
    if(profileRefreshComplete(prior,date)&&profileRefreshMatchesData(prior,date,(await readRoster()).data))return prior;
    const result=await refresh({lockToken:refreshLock,source:'daily',dailyDate:date});
    return result.dailyReceipt??{source:'daily',date,success:result.success||0,persisted:false,reason:'profile_refresh_not_persisted'};
  }finally{
    await releaseLock(refreshLock);
  }
}

const dailyDependencies={configured,blizzardApiConfigured,dailySnapshotStoreConfigured,getDailySnapshot,
  acquireDailySnapshotLock,releaseDailySnapshotLock,ensurePetRuleState,loadCharacters:loadCharactersForWrite,
  fetchForeverSnapshot,saveDailySnapshot,recoverDailySnapshot,registerDailySnapshot,refreshDailyCharacters,
  loadDailyProfileReceipt,publicPetRuleState,berlinClock,clock:Date.now};

export function createDailySnapshotHandler(overrides={}){
  const {configured,blizzardApiConfigured,dailySnapshotStoreConfigured,getDailySnapshot,
    acquireDailySnapshotLock,releaseDailySnapshotLock,ensurePetRuleState,loadCharacters,
    fetchForeverSnapshot,saveDailySnapshot,recoverDailySnapshot,registerDailySnapshot,refreshDailyCharacters,
    loadDailyProfileReceipt,publicPetRuleState,berlinClock,clock}={...dailyDependencies,...overrides};
  return async function handler(req,res){
  const started=clock();
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Methode nicht erlaubt'})}
  const secret=process.env.CRON_SECRET;
  if(!secret||req.headers?.authorization!=='Bearer '+secret)return res.status(401).json({error:'Nicht autorisiert'});
  if(process.env.VERCEL_ENV!=='production')return res.status(200).json({skipped:true,reason:'non_production'});
  const local=berlinClock();
  if(![5,6].includes(local.hour))return res.status(200).json({skipped:true,reason:'outside_early_morning_window',local});
  if(!configured())return res.status(503).json({error:'Datenbankverbindung fehlt'});
  if(!blizzardApiConfigured())return res.status(503).json({error:'Blizzard API-Zugangsdaten fehlen'});
  const archiveConfigured=dailySnapshotStoreConfigured();
  let dailyLock=null;
  try{
    dailyLock=await acquireDailySnapshotLock(local.date);
    if(!dailyLock)return res.status(200).json({pending:true,reason:'daily_snapshot_running'});
    const existing=await getDailySnapshot(local.date);
    let confirmedArchive;
    async function confirmIndexedArchive(indexed,roster,budget){
      if(!archiveConfigured||!privateArchiveComplete(indexed,roster))throw Error('Indexiertes Privatarchiv nicht bestätigt');
      if(confirmedArchive&&sameArchiveBytes(confirmedArchive,indexed))return confirmedArchive;
      if(!budget){
        const remaining=Math.min(12000,50000-(clock()-started));
        if(remaining<2000)throw Error('Archivfrist abgelaufen');
        budget={signal:AbortSignal.timeout(remaining),deadlineAt:performance.now()+remaining};
      }
      const {signal,deadlineAt}=budget;
      const actual=await withinArchiveDeadline(()=>recoverDailySnapshot(local.date,{signal,deadlineAt,expectedRoster:canonicalRoster(roster)}),signal,deadlineAt);
      if(!privateArchiveComplete(actual,roster)||!sameArchiveBytes(actual,indexed))
        throw Error('Indexiertes Privatarchiv fehlt oder weicht ab');
      confirmedArchive=actual;
      return actual;
    }
    const archiveUnverified=()=>res.status(503).json({error:'Indexiertes Privatarchiv nicht verifiziert',reason:'indexed_archive_unverified'});
    const rosterSnapshot=await loadCharacters();
    const currentRoster=identities(rosterSnapshot.data);
    let currentArchive;
    try{
      if(existing?.archiveStatus==='private'&&!privateArchiveComplete(existing))return archiveUnverified();
      currentArchive=findIndexedArchive(local.date,existing,currentRoster);
    }catch{return archiveUnverified();}
    if(dailyRefreshComplete(existing,archiveConfigured)&&profileRefreshMatchesData(existing.refresh,local.date,rosterSnapshot.data)){
      let snapshot=existing;
      if(existing.archiveStatus==='private'){
        try{snapshot={...existing,...await confirmIndexedArchive(currentArchive,currentRoster)};}catch{return archiveUnverified();}
      }
      // Repair a pointer left behind by a pre-atomic historical writer only
      // after verifying that its referenced private object still exists.
      await registerDailySnapshot(snapshot,dailyLock,{expectedRoster:rosterSnapshot.raw});
      return res.status(200).json({skipped:true,reason:'already_completed',snapshot});
    }
    // Never overwrite the evidence of a previously indexed archive for this
    // roster with a new capture, "disabled", or a replacement checksum.
    // Unknown/corrupt roster identity is not proof of a different roster.
    if(currentArchive){
      try{await confirmIndexedArchive(currentArchive,currentRoster);}catch{return archiveUnverified();}
    }
    const petRuleState=await ensurePetRuleState({force:!existing});
    let refresh=await loadDailyProfileReceipt(local.date);
    if(!profileRefreshMatchesData(refresh,local.date,rosterSnapshot.data))refresh=await refreshDailyCharacters(local.date);
    const refreshed=profileRefreshComplete(refresh,local.date);
    // A failed refresh cannot supersede the most recent confirmed archive.
    if(!refreshed&&existing?.archiveStatus==='private')
      return res.status(503).json({error:'Profilaktualisierung noch nicht bestätigt',reason:'profile_refresh_not_persisted'});
    // Refresh takes priority. A retry finds its durable receipt, even if the
    // process died after committing the profile but before the daily index.
    let meta=existing||null,saved=false,recovered=false,acknowledgedArchive=null;
    const legacyArchive=existing?.legacyArchive??(existing?.url&&!privateArchiveComplete(existing)?{url:existing.url,pathname:existing.pathname??null,sha256:existing.sha256??null,archiveStatus:'legacy_unverified'}:null);
    if(refreshed){
      try{
        const known=findIndexedArchive(local.date,existing,refresh.roster);
        if(known){
          meta=await confirmIndexedArchive(known,refresh.roster);
          recovered=known!==existing;
        }
      }catch{return archiveUnverified();}
    }
    if(!privateArchiveComplete(meta,refresh?.roster)||!refreshed){
      const failedMeta=archiveStatus=>({date:local.date,createdAt:new Date().toISOString(),archiveStatus,...(legacyArchive?{legacyArchive}:{})});
      if(!archiveConfigured)meta=failedMeta('disabled');
      else if(!refreshed)meta=failedMeta('failed');
      else{
        const remaining=Math.min(12000,50000-(clock()-started));
        if(remaining<2000)meta=failedMeta('failed');
        else{
          const signal=AbortSignal.timeout(remaining),deadlineAt=performance.now()+remaining;
          try{
            const roster=canonicalRoster(refresh.roster);
            const slugs=roster.map(c=>c.slug);
            meta=await recoverDailySnapshot(local.date,{signal,deadlineAt,expectedRoster:roster});
            if(meta)recovered=true;
            else{
              const fetchImpl=(url,options={})=>fetch(url,{...options,signal:AbortSignal.any([signal,...(options.signal?[options.signal]:[])])});
              const snapshot=await withinArchiveDeadline(()=>fetchForeverSnapshot(slugs,{fetchImpl}),signal,deadlineAt);
              signal.throwIfAborted();
              const uploaded=await saveDailySnapshot(snapshot,local.date,{signal,deadlineAt,expectedRoster:roster});
              if(!privateArchiveComplete(uploaded,roster))throw Error('Uploadbeleg ungültig');
              acknowledgedArchive=uploaded;
              meta=await confirmIndexedArchive(uploaded,roster,{signal,deadlineAt});
              saved=true;
            }
            if(!privateArchiveComplete(meta,refresh.roster))throw new Error('Archivmetadaten nicht bestätigt');
            if(legacyArchive)meta={...meta,legacyArchive};
          }catch{
            console.error('Privates Tagesarchiv fehlgeschlagen oder Zeitbudget erschöpft');
            meta=failedMeta('failed');
          }
        }
      }
    }
    const previousArchives=(Array.isArray(existing?.previousArchives)?existing.previousArchives:[])
      .filter(ref=>!meta?.pathname||ref?.pathname!==meta.pathname);
    if(acknowledgedArchive&&!saved)previousArchives.push(acknowledgedArchive);
    if(privateArchiveComplete(existing)&&existing.pathname!==meta?.pathname){
      const {previousArchives:ignored,refresh:oldReceipt,legacyArchive:legacy,...reference}=existing;
      if(!previousArchives.some(ref=>ref?.pathname===reference.pathname))previousArchives.push(reference);
    }
    const completedMeta={...meta,refresh,...(legacyArchive?{legacyArchive}:{}),...(previousArchives.length?{previousArchives}:{})};
    const complete=dailyRefreshComplete(completedMeta,archiveConfigured);
    const latestRoster=complete?await loadCharacters():rosterSnapshot;
    if(complete&&!profileRefreshMatchesData(refresh,local.date,latestRoster.data))
      return res.status(503).json({error:'Profilstand passt nicht zum Tagesbeleg',reason:'archive_roster_changed'});
    await registerDailySnapshot(completedMeta,dailyLock,{expectedRoster:latestRoster.raw});
    return res.status(complete?200:503).json({saved,recovered,retried:Boolean(existing),snapshot:completedMeta,refresh,petRules:publicPetRuleState(petRuleState)});
  }catch(error){
    console.error('Tageslauf fehlgeschlagen:',error);
    return res.status(503).json({error:'Tageslauf konnte nicht vollständig abgeschlossen werden'});
  }finally{
    try{if(dailyLock)await releaseDailySnapshotLock(local.date,dailyLock)}catch(error){console.error('Daily-Snapshot-Sperre konnte nicht freigegeben werden:',error)}
  }
}
}
export default createDailySnapshotHandler();
