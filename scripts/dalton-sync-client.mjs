#!/usr/bin/env node
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {constants,existsSync,promises as fs,watch} from 'node:fs';
import {dirname,basename,join,resolve} from 'node:path';
import {homedir,platform} from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {pathToFileURL} from 'node:url';
import {parseLuaSavedVariable} from './savedvariables-parser.mjs';
import {ADDON_SYNC_MAX_BYTES,compactInteractionMetadata,buildSafeAddonSyncPayload,publicAddonSyncSummary,addonSyncContentIdentity,assertSupportedSavedVariablesVersion} from './addon-sync.mjs';

const execFileAsync=promisify(execFile);
const VERSION='0.1.0-beta.6';
const TRANSPORT_VERSION='0.1.0-beta.1';
const DEFAULT_ENDPOINT='https://dalton-dashboard-eight.vercel.app/api/addon-sync';
const TRUSTED_NAMES=new Set(['cole dalton','chucky dalton','dolly dalton','viola dalton']);
const TRUSTED_SLUGS=new Set([...TRUSTED_NAMES].map(name=>name.replace(' ','-')));

function normalizedName(value){return String(value||'').trim().toLocaleLowerCase('de-DE')}
function configFile(){
  if(platform()==='win32'){
    const base=process.env.LOCALAPPDATA||join(homedir(),'AppData','Local');
    return join(base,'DaltonDashboardBridge','config.json');
  }
  if(platform()==='darwin')return join(homedir(),'Library','Application Support','DaltonDashboardBridge','config.json');
  return join(process.env.XDG_CONFIG_HOME||join(homedir(),'.config'),'dalton-dashboard-bridge','config.json');
}
const pendingConfigFile=()=>join(dirname(configFile()),'pending-enrollment.json');
const posixState=platform()!=='win32';
const privateFlags=constants.O_NOFOLLOW|constants.O_NONBLOCK;

async function checkStateDirectory(path){
  if(!posixState)return;
  const directory=await fs.open(path,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);
  try{
    const stat=await directory.stat();
    if(stat.uid!==process.getuid()||(stat.mode&0o022)!==0)
      throw Error('Bridge-Ordner gehört nicht dem aktuellen Benutzer oder ist für andere beschreibbar');
    if((stat.mode&0o077)!==0)await directory.chmod(0o700);
  }finally{await directory.close()}
}

export async function readLocalState(file,missing={}){
  let handle;
  try{
    await checkStateDirectory(dirname(file));
    const entry=await fs.lstat(file);
    if(!entry.isFile()||entry.nlink!==1)throw Error('Bridge-Konfiguration muss eine reguläre, unverlinkte Datei sein');
    handle=await fs.open(file,constants.O_RDONLY|(posixState?privateFlags:0));
    const stat=await handle.stat();
    if(!stat.isFile()||stat.nlink!==1||stat.dev!==entry.dev||stat.ino!==entry.ino)
      throw Error('Bridge-Konfiguration wurde während des Öffnens ausgetauscht');
    if(posixState){
      if(stat.uid!==process.getuid()||(stat.mode&0o022)!==0)
        throw Error('Bridge-Konfiguration gehört nicht dem aktuellen Benutzer oder ist für andere beschreibbar');
      if((stat.mode&0o077)!==0)await handle.chmod(0o600);
    }
    const value=JSON.parse(await handle.readFile('utf8'));
    if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Ungültige Bridge-Konfiguration');
    return value;
  }catch(error){
    if(error.code==='ENOENT')return missing;
    if(error instanceof SyntaxError)throw Error('Ungültige Bridge-Konfiguration');
    throw error;
  }finally{if(handle)await handle.close()}
}
const loadConfig=()=>readLocalState(configFile());
// Exclusive interprocess lock outside the installation directory. Never
// steal a lock by age: a paused process could still commit. Fail closed.
async function withConfigMutation(operation){
  const dir=dirname(configFile()),lock=dir+'.mutation.lock';
  async function run(){
    const result=await operation();
    // A terminated mutator may leave a private temporary copy. The canonical
    // config and journal are the commit points. Preserve copies on failure.
    try{
      const entries=await fs.readdir(dir,{withFileTypes:true});
      for(const entry of entries)if(entry.isFile()&&/^\.config-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.tmp$/.test(entry.name))
        await fs.rm(join(dir,entry.name),{force:true});
    }catch(error){if(error.code!=='ENOENT')console.warn('Temporäre Bridge-Dateien konnten nicht bereinigt werden.');}
    return result;
  }
  const owner=process.env.DALTON_BRIDGE_INSTALL_LOCK;
  if(owner){
    await assertInstallLock(lock,owner);
    return run();
  }
  await fs.mkdir(dirname(dir),{recursive:true});
  try{await fs.mkdir(lock,{mode:0o700})}
  catch(error){if(error.code==='EEXIST')throw Error('Andere Geräteverwaltung aktiv oder unterbrochen; bitte nach Prüfung erneut versuchen');throw error;}
  try{return await run()}
  finally{await fs.rmdir(lock)}
}
async function assertInstallLock(lock,owner){
  const marker=await fs.readFile(join(lock,'owner'),'utf8').catch(()=>null);
  if(!/^[a-f0-9]{32}$/i.test(owner)||marker?.trim()!==owner)
    throw Error('Sperre für Bridge-Installation oder Deinstallation nicht bestätigt');
}
async function confirmWatcherStartup(config,endpoint){
  const directory=dirname(configFile()),lock=directory+'.mutation.lock';
  const request=join(lock,'startup-request');
  const nonce=platform()==='darwin'
    ?await fs.readFile(request,'utf8').then(value=>value.trim(),error=>{if(error.code!=='ENOENT')throw error;return null})
    :process.env.DALTON_BRIDGE_STARTUP_NONCE;
  if(!nonce)return;
  if(!/^[a-f0-9]{32}$/i.test(nonce))throw Error('Autostart-Anfrage ist ungültig');
  if(platform()==='darwin')await assertInstallLock(lock,nonce);
  const device=deviceReference(config);
  if(!device?.deviceScope||!device.deviceBinding||!validDeviceToken(device.deviceToken))
    throw Error('Gespeicherte Kopplung für den Autostart ist unvollständig');
  assertStoredDeviceOrigin(config,endpoint);
  const receipt=join(directory,'.startup-'+nonce);
  try{await fs.writeFile(receipt,'ready\n',{flag:'wx',mode:0o600})}
  catch(error){if(error.code!=='EEXIST'||platform()!=='darwin'||await fs.readFile(receipt,'utf8')!=='ready\n')throw error;}
}
async function saveLocalState(file,value){
  const dir=dirname(file);
  const owner=process.env.DALTON_BRIDGE_INSTALL_LOCK;
  await fs.mkdir(dir,{recursive:true,mode:0o700});
  await checkStateDirectory(dir);
  const tmp=join(dir,'.config-'+randomUUID()+'.tmp');
  let handle;
  try{
    handle=await fs.open(tmp,'wx',0o600);
    await handle.writeFile(JSON.stringify(value,null,2)+'\n');
    await handle.sync();
    await handle.close();handle=null;
    if(owner)await assertInstallLock(dir+'.mutation.lock',owner);
    await fs.rename(tmp,file);
    await syncStateDirectory(dir);
    return file;
  }finally{if(handle)await handle.close();await fs.rm(tmp,{force:true})}
}
async function syncStateDirectory(dir){
  if(platform()==='win32')return;
  const directory=await fs.open(dir,'r');
  try{await directory.sync();}finally{await directory.close();}
}
async function removeJournal(){
  const file=pendingConfigFile();
  const owner=process.env.DALTON_BRIDGE_INSTALL_LOCK;
  if(owner)await assertInstallLock(dirname(file)+'.mutation.lock',owner);
  await fs.rm(file,{force:true});
  await syncStateDirectory(dirname(file));
}
const saveConfig=value=>saveLocalState(configFile(),value);
// All credential-bearing requests share one transport boundary, including
// enrollment and revoke. No plaintext loopback exceptions or redirects.
export function secureBridgeEndpoint(endpoint){
  const url=new URL(endpoint);
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/api/addon-sync')throw Error('Sync-Endpunkt muss eine HTTPS-URL ohne Zugangsdaten, Query oder Fragment sein');
  return url;
}
function enrollmentEndpoint(endpoint){
  const url=secureBridgeEndpoint(endpoint);
  url.pathname='/api/addon-device-enroll';
  return url;
}
class BridgeHttpError extends Error{
  constructor(message,status,{code=null,retryAfterMs=0}={}){
    super(message);
    this.status=status;
    this.code=code;
    this.retryAfterMs=retryAfterMs;
  }
}
function retryAfterMs(response){
  const raw=response.headers?.get('retry-after');
  if(!raw)return 0;
  const delay=/^\d+$/.test(raw)?Number(raw)*1000:Date.parse(raw)-Date.now();
  return Number.isFinite(delay)?Math.max(0,delay):0;
}
async function confirmedJson(response,operation,{sync=false}={}){
  const type=response.headers?.get('content-type')?.split(';')[0].trim().toLowerCase();
  if(!response.ok){
    const inspectCode=sync&&response.status===409&&type==='application/json';
    const code=inspectCode?(await response.json().catch(()=>null))?.code:null;
    if(!inspectCode)await response.body?.cancel().catch(()=>{});
    throw new BridgeHttpError(operation+' fehlgeschlagen (HTTP '+response.status+')',response.status,{code,retryAfterMs:retryAfterMs(response)});
  }
  if(response.status!==200||type!=='application/json'){
    await response.body?.cancel().catch(()=>{});
    return null;
  }
  const body=await response.json().catch(()=>null);
  return body&&typeof body==='object'&&!Array.isArray(body)&&!Object.hasOwn(body,'error')?body:null;
}
const validDeviceToken=value=>typeof value==='string'&&/^ddv1_[A-Za-z0-9_-]{43}$/.test(value);
const validScope=value=>value==='production'||value==='preview';
const validBinding=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const codeDigest=code=>createHash('sha256').update(code).digest('hex');

function deviceReference(config){
  if(!Object.hasOwn(config,'deviceToken'))return null;
  if(typeof config.deviceToken!=='string'||!config.deviceToken||config.deviceScope!=null&&!validScope(config.deviceScope)||
    config.deviceBinding!=null&&!validBinding(config.deviceBinding))
    throw Error('Gespeicherter Gerätezugang ist beschädigt');
  const endpoint=secureBridgeEndpoint(config.endpoint??DEFAULT_ENDPOINT).href;
  return {deviceToken:config.deviceToken,endpoint,deviceScope:config.deviceScope??null,deviceBinding:config.deviceBinding??null,
    previewShareUrl:config.previewShareUrl??null,characterName:config.characterName??null};
}
function sameDevice(left,right){
  if(!left||!right)return left===right;
  return left.deviceToken===right.deviceToken&&left.endpoint===right.endpoint&&
    (!left.deviceScope||!right.deviceScope||left.deviceScope===right.deviceScope)&&
    (!left.deviceBinding||!right.deviceBinding||left.deviceBinding===right.deviceBinding);
}
function candidate(journal){
  return {endpoint:journal.endpoint,previewShareUrl:journal.previewShareUrl,deviceToken:journal.proposedDeviceToken,
    deviceScope:journal.pairing?.deviceScope??journal.deviceScope??null,
    deviceBinding:journal.pairing?.deviceBinding??journal.deviceBinding??null};
}
function enrollmentIdentityMatches(current,journal){
  // A previous-version journal may accompany an already activated candidate.
  return current&&sameDevice(current,candidate(journal))&&
    (!journal.pairing||current.deviceScope===journal.pairing.deviceScope);
}
function journalReference(value){
  if(value===null)return null;
  if(!value||typeof value.deviceToken!=='string'||typeof value.endpoint!=='string')
    throw Error('Offener Gerätezugang ist beschädigt');
  return deviceReference(value);
}
async function loadDeviceJournal(current){
  const record=await readLocalState(pendingConfigFile(),null);
  if(!record)return null;
  if(!Object.hasOwn(record,'kind')){
    // Before this version, the active configuration was overwritten directly.
    // Keep the original candidate and snapshot whichever predecessor survives.
    record.endpoint=secureBridgeEndpoint(record.endpoint).href;
    record.kind='enroll';
    record.phase='claim';
    record.previous=enrollmentIdentityMatches(current,record)?null:current;
  }
  if(record.kind==='revoke'){
    const previous=journalReference(record.previous);
    const enrollment=record.enrollment===null?null:validatedEnrollment(record.enrollment);
    if(!previous&&!enrollment)throw Error('Offener Widerruf ist beschädigt');
    return {...record,previous,enrollment};
  }
  return validatedEnrollment(record);
}
function validatedEnrollment(record){
  if(record?.kind!=='enroll'||!['claim','retire','activate','cancel'].includes(record.phase)||
    !/^dalton-[A-Za-z0-9_-]{32}$/.test(record.code)||!validDeviceToken(record.proposedDeviceToken)||
    typeof record.endpoint!=='string'||record.character!==null&&!TRUSTED_SLUGS.has(record.character))
    throw Error('Ausstehende Einrichtung ist beschädigt');
  const endpoint=secureBridgeEndpoint(record.endpoint).href;
  if(record.deviceScope!=null&&!validScope(record.deviceScope))throw Error('Gespeicherte Kopplungsumgebung ist beschädigt');
  if(record.deviceBinding!=null&&!validBinding(record.deviceBinding)||
    record.pairing?.deviceBinding!=null&&!validBinding(record.pairing.deviceBinding))
    throw Error('Gespeicherte Datenbankbindung ist beschädigt');
  const previous=journalReference(record.previous);
  const pairing=record.pairing;
  if(['retire','activate'].includes(record.phase)&&
    (!validScope(pairing?.deviceScope)||!TRUSTED_SLUGS.has(pairing.characterSlug)||
      normalizedName(pairing.characterName)!==pairing.characterSlug.replace('-',' ')||
      typeof pairing.deviceId!=='string'||!pairing.deviceId))
    throw Error('Kopplungsbeleg ist beschädigt');
  return {...record,endpoint,previous};
}
const saveJournal=value=>saveLocalState(pendingConfigFile(),value);

function scopedShare(ref,override){
  const origin=secureBridgeEndpoint(ref.endpoint).origin;
  const share=override?.previewShareUrl!=null&&secureBridgeEndpoint(override.endpoint).origin===origin
    ?override.previewShareUrl:ref.previewShareUrl;
  validateShareUrl(share,origin);
  return share;
}
function sameOrigin(left,right){return secureBridgeEndpoint(left).origin===secureBridgeEndpoint(right).origin}
function updatedDeviceShare(ref,override){
  if(!ref||!override?.previewShareUrl||!sameOrigin(ref.endpoint,override.endpoint))return ref;
  const previewShareUrl=scopedShare(ref,override);
  return previewShareUrl===ref.previewShareUrl?ref:{...ref,previewShareUrl};
}
function updatedEnrollmentShares(journal,override){
  if(!journal||!override?.previewShareUrl)return journal;
  const previewShareUrl=updatedDeviceShare(candidate(journal),override).previewShareUrl;
  const previous=updatedDeviceShare(journal.previous,override);
  return previewShareUrl===journal.previewShareUrl&&previous===journal.previous?journal:{...journal,previewShareUrl,previous};
}
function requireKnownOrigin(override,refs){
  if(override?.endpoint&&!refs.some(ref=>ref&&sameOrigin(override.endpoint,ref.endpoint)))
    throw Error('Gespeicherte Kopplung gehört zu einem anderen HTTPS-Ziel');
}
function assertConfigDevice(expected,actual){
  if(!sameDevice(expected,actual))throw Error('Lokale Kopplung wurde inzwischen geändert');
}
async function deviceRequest(ref,body,operation,{override=null,auth=null}={}){
  const base=enrollmentEndpoint(ref.endpoint);
  const cookie=await previewCookie(scopedShare(ref,override),base.origin);
  const response=await fetch(base,{
    method:'POST',redirect:'error',
    headers:{'Content-Type':'application/json','User-Agent':'DaltonDashboardBridge/'+VERSION,
      ...(cookie?{Cookie:cookie}:{}),...(auth?{Authorization:'Device '+auth}:{})},
    body:JSON.stringify({...body,...(ref.deviceScope?{expectedScope:ref.deviceScope}:{}),
      ...(ref.deviceBinding?{expectedBinding:ref.deviceBinding}:{})}),
    signal:AbortSignal.timeout(15000)
  });
  const result=await confirmedJson(response,operation);
  if(ref.deviceScope&&result&&result.scope!==ref.deviceScope)throw Error('Geräteumgebung wurde nicht eindeutig bestätigt');
  if(ref.deviceBinding&&result&&result.binding!==ref.deviceBinding)throw Error('Datenbankbindung wurde nicht eindeutig bestätigt');
  return result;
}
async function readEnrollmentScope(journal,override,existing=false){
  const request=existing?{action:'inspect',code:journal.code,proposedDeviceToken:journal.proposedDeviceToken}:{action:'scope'};
  const body=await deviceRequest(candidate(journal),request,'Umgebungsprüfung',{override});
  if(!validScope(body?.scope)||!validBinding(body.binding))throw Error('Kopplungsumgebung wurde nicht eindeutig bestätigt');
  return {...journal,deviceScope:body.scope,deviceBinding:body.binding,
    ...(existing&&body.legacyCleanupOnly===true?{legacyCleanupOnly:true}:{})};
}
async function bindDeviceScope(ref,override){
  if(!ref||ref.deviceScope&&ref.deviceBinding)return ref;
  const body=await deviceRequest(ref,{action:'locate'},'Umgebungsprüfung',{override,auth:ref.deviceToken});
  if(!validScope(body?.scope)||!validBinding(body.binding))throw Error('Umgebung des alten Gerätezugangs wurde nicht eindeutig bestätigt');
  return {...ref,deviceScope:body.scope,deviceBinding:body.binding};
}
async function confirmInstalledDevice(config,current,override){
  if(!current||!validDeviceToken(current.deviceToken)||!TRUSTED_SLUGS.has(config.characterSlug))
    throw Error('Keine bestätigte Kopplung für das Update vorhanden');
  requireKnownOrigin(override,[current]);
  const body=await deviceRequest(current,{action:'verify'},'Prüfung der bestehenden Kopplung',{
    override,auth:current.deviceToken
  });
  if(!validScope(body?.scope)||!validBinding(body.binding)||typeof body.deviceId!=='string'||!body.deviceId||
    config.deviceId!=null&&body.deviceId!==config.deviceId||body.characterSlug!==config.characterSlug)
    throw Error('Vorhandene Kopplung wurde nicht eindeutig bestätigt');
  assertConfigDevice(current,deviceReference(await loadConfig()));
  const previewShareUrl=scopedShare(current,override)??null;
  if(!current.deviceScope||!current.deviceBinding||!config.deviceId||previewShareUrl!==current.previewShareUrl)
    await saveConfig({...config,deviceScope:body.scope,deviceBinding:body.binding,deviceId:body.deviceId,previewShareUrl});
}
async function claimDevice(journal,override){
  const body=await deviceRequest(candidate(journal),{
    code:journal.code,character:journal.character,proposedDeviceToken:journal.proposedDeviceToken,
    ...(journal.pairing?{action:'confirm',expectedDeviceId:journal.pairing.deviceId}:{})
  },'Einrichtung',{override});
  if(!body||body.deviceToken!==journal.proposedDeviceToken||!validScope(body.scope)||!validBinding(body.binding)||
    typeof body.deviceId!=='string'||!body.deviceId||!TRUSTED_SLUGS.has(body.characterSlug)||
    normalizedName(body.characterName)!==body.characterSlug.replace('-',' ')||
    journal.character&&body.characterSlug!==journal.character||
    journal.pairing&&body.deviceId!==journal.pairing.deviceId)
    throw Error('Ungültige Kopplungsantwort; lokale Kopplung bleibt erhalten');
  return {deviceId:body.deviceId,deviceScope:body.scope,deviceBinding:body.binding,
    characterSlug:body.characterSlug,characterName:body.characterName};
}
async function retireDevice(ref,override){
  const body=await deviceRequest(ref,{action:'revoke'},'Widerruf',{override,auth:ref.deviceToken});
  if(!(body?.revoked===true&&body.alreadyRevoked===false)&&!(body?.revoked===false&&body.alreadyRevoked===true))
    throw Error('Widerruf nicht eindeutig bestätigt; lokale Kopplung bleibt erhalten');
}
async function cancelCandidate(journal,override){
  if(journal.legacyCleanupOnly===true){
    await retireDevice(candidate(journal),override);
    return;
  }
  const body=await deviceRequest(candidate(journal),{
    action:'cancel',code:journal.code,proposedDeviceToken:journal.proposedDeviceToken
  },'Abbruch der Einrichtung',{override});
  if(body?.cancelled!==true)throw Error('Abbruch der Einrichtung wurde nicht eindeutig bestätigt');
}

export async function enrollDevice(endpoint,code,character=null,previewShareUrl=null){
  const base=secureBridgeEndpoint(endpoint);
  validateShareUrl(previewShareUrl,base.origin);
  return withConfigMutation(()=>enrollDeviceLocked(base.href,code,character,previewShareUrl));
}
async function enrollDeviceLocked(endpoint,code,character=null,previewShareUrl=null){
  if(!/^dalton-[A-Za-z0-9_-]{32}$/.test(code))throw Error('Ungültiger Einrichtungscode');
  const config=await loadConfig();
  const current=deviceReference(config);
  let journal=await loadDeviceJournal(current);
  const requested=character?normalizedName(character).replace(' ','-'):null;
  if(journal){
    if(journal.kind!=='enroll'||journal.code!==code||journal.endpoint!==endpoint||journal.character!==requested)
      throw Error('Eine frühere Geräteverwaltung ist offen. Bitte zuerst fortsetzen oder widerrufen.');
  }else if(current&&config.enrollmentDigest===codeDigest(code)){
    if(current.endpoint!==endpoint||requested&&requested!==config.characterSlug)
      throw Error('Einrichtungscode gehört zu einer anderen Kopplung');
    const share=previewShareUrl??current.previewShareUrl;
    const pairing=await claimDevice({code,endpoint,character:requested,previewShareUrl:share,
      proposedDeviceToken:current.deviceToken,pairing:config});
    assertConfigDevice(current,deviceReference(await loadConfig()));
    if(!current.deviceScope||!current.deviceBinding||share!==current.previewShareUrl)
      await saveConfig({...config,...pairing,previewShareUrl:share});
    return {...pairing,deviceToken:current.deviceToken,configFile:configFile()};
  }else{
    journal={kind:'enroll',phase:'claim',code,endpoint,character:requested,previewShareUrl:previewShareUrl??null,
      proposedDeviceToken:'ddv1_'+randomBytes(32).toString('base64url'),previous:current};
    journal=await readEnrollmentScope(journal);
    assertConfigDevice(current,deviceReference(await loadConfig()));
    await saveJournal(journal);
  }
  return completeEnrollment(config,current,journal,{endpoint,previewShareUrl});
}
async function completeEnrollment(config,current,journal,override){
  if(journal.kind!=='enroll'||journal.phase==='cancel')
    throw Error('Ein Widerruf oder Abbruch ist offen. Bitte den begonnenen Vorgang abschließen.');
  requireKnownOrigin(override,[candidate(journal),journal.previous]);
  if(!enrollmentIdentityMatches(current,journal))assertConfigDevice(journal.previous,current);
  const refreshed=updatedEnrollmentShares(journal,override);
  if(refreshed!==journal){await saveJournal(refreshed);journal=refreshed;}
  if(!candidate(journal).deviceBinding){
    journal=await readEnrollmentScope(journal,override,true);
    await saveJournal(journal);
  }
  if(journal.legacyCleanupOnly===true)throw Error('Alter Kopplungsbeleg ist abgelaufen. Bitte Einrichtung abbrechen und einen neuen Code verwenden.');
  const pairing=await claimDevice(journal,override);
  assertConfigDevice(current,deviceReference(await loadConfig()));
  if(journal.phase==='claim'||journal.phase==='retire'&&journal.previous&&!journal.previous.deviceBinding){
    // A cancellation can preserve the previous credential only before this point.
    const previous=await bindDeviceScope(journal.previous,override);
    assertConfigDevice(current,deviceReference(await loadConfig()));
    journal={...journal,phase:'retire',pairing,previous,previewShareUrl:scopedShare(candidate(journal),override)};
    await saveJournal(journal);
  }
  if(journal.phase==='retire'){
    if(journal.previous)await retireDevice(journal.previous,override);
    assertConfigDevice(current,deviceReference(await loadConfig()));
    journal={...journal,phase:'activate'};
    await saveJournal(journal);
  }
  const next={...config,...pairing,deviceToken:journal.proposedDeviceToken,endpoint:journal.endpoint,
    previewShareUrl:scopedShare(candidate(journal),override)??null,enrollmentDigest:codeDigest(journal.code)};
  delete next.revokedAt;
  const file=await saveConfig(next);
  if(!process.env.DALTON_BRIDGE_INSTALL_LOCK||process.env.DALTON_BRIDGE_KEEP_ENROLLMENT!=='1')
    await removeJournal();
  return {...pairing,deviceToken:next.deviceToken,configFile:file};
}
async function cancelPendingEnrollment(config,override){
  const current=deviceReference(config);
  let journal=await loadDeviceJournal(current);
  if(!journal)return false;
  if(journal.kind!=='enroll'||!['claim','cancel'].includes(journal.phase))
    throw Error('Ablösung oder Widerruf wurde begonnen. Bitte fortsetzen oder alle Zugänge widerrufen.');
  assertConfigDevice(journal.previous,current);
  requireKnownOrigin(override,[candidate(journal)]);
  if(!candidate(journal).deviceBinding)journal=await readEnrollmentScope(journal,override,true);
  await saveJournal({...journal,phase:'cancel'});
  await cancelCandidate(journal,override);
  assertConfigDevice(current,deviceReference(await loadConfig()));
  await removeJournal();
  return true;
}
export async function revokeDevice(config,{endpoint=config.endpoint||process.env.DALTON_SYNC_ENDPOINT||DEFAULT_ENDPOINT,previewShareUrl=config.previewShareUrl||process.env.DALTON_SYNC_PREVIEW_SHARE_URL||null}={}){
  assertStoredDeviceOrigin(config,endpoint);
  validateShareUrl(previewShareUrl,secureBridgeEndpoint(endpoint).origin);
  return withConfigMutation(async()=>{
    assertConfigDevice(deviceReference(config),deviceReference(await loadConfig()));
    return revokeDeviceLocked(await loadConfig(),{endpoint,previewShareUrl});
  });
}
async function revokeDeviceLocked(config,override){
  const current=deviceReference(config);
  const open=await loadDeviceJournal(current);
  if(!open&&!current)return {revoked:false,alreadyAbsent:true};
  let enrollment=open?.kind==='revoke'?open.enrollment:open;
  let installed=open?.kind==='revoke'?open.previous:current;
  const refs=[installed,enrollment?.previous,enrollment&&candidate(enrollment)].filter(Boolean);
  requireKnownOrigin(override,refs);
  if(current&&!refs.some(ref=>sameDevice(ref,current)))throw Error('Lokale Kopplung wurde inzwischen geändert');
  const refreshedDevice=updatedDeviceShare(installed,override);
  const refreshedEnrollment=updatedEnrollmentShares(enrollment,override);
  if(refreshedDevice!==installed||refreshedEnrollment!==enrollment){
    // Two protected origins may require two separate refreshes. Retain the
    // first update even if the other origin cannot be reached this time.
    installed=refreshedDevice;
    enrollment=refreshedEnrollment;
    assertConfigDevice(current,deviceReference(await loadConfig()));
    await saveJournal({kind:'revoke',previous:installed,enrollment});
  }
  if(enrollment&&!candidate(enrollment).deviceBinding)
    enrollment=await readEnrollmentScope(enrollment,override,true);
  // A retirement may have committed before its reply arrived. The journal
  // then has the scope proof even though the legacy config is still unscoped.
  if(installed&&!installed.deviceBinding){
    const confirmed=refs.find(ref=>ref.deviceScope&&ref.deviceBinding&&sameDevice(ref,installed));
    if(confirmed)installed={...installed,deviceScope:confirmed.deviceScope,deviceBinding:confirmed.deviceBinding};
  }
  installed=await bindDeviceScope(installed,override);
  if(enrollment?.previous)enrollment={...enrollment,previous:sameDevice(installed,enrollment.previous)
    ?installed:await bindDeviceScope(enrollment.previous,override)};
  assertConfigDevice(current,deviceReference(await loadConfig()));
  // Persist the intent before the first revoke, even for a single active device.
  // The candidate and both origins stay available after any lost ACK.
  await saveJournal({kind:'revoke',previous:installed,enrollment});
  if(enrollment)await cancelCandidate(enrollment,override);
  const retired=new Set();
  for(const ref of [installed,enrollment?.previous]){
    if(!ref)continue;
    const identity=JSON.stringify([ref.endpoint,ref.deviceScope,ref.deviceBinding,ref.deviceToken]);
    if(retired.has(identity))continue;
    await retireDevice(ref,override);
    retired.add(identity);
  }
  assertConfigDevice(current,deviceReference(await loadConfig()));
  if(current){
    const clean={...config,revokedAt:new Date().toISOString()};
    delete clean.deviceToken;
    delete clean.enrollmentDigest;
    delete clean.deviceId;
    delete clean.deviceScope;
    delete clean.deviceBinding;
    await saveConfig(clean);
  }
  await removeJournal();
  return {revoked:true,characterName:current?.characterName??installed?.characterName??null};
}
export async function createEnrollment(endpoint,characterSlug,auth,{previewShareUrl=null}={}){
  if(!auth)throw new Error('Kein berechtigter Hub-Zugang für Einrichtungscodes vorhanden');
  const base=enrollmentEndpoint(endpoint);
  const cookie=await previewCookie(previewShareUrl,base.origin);
  const headers={Authorization:auth,'Content-Type':'application/json','User-Agent':'DaltonDashboardBridge/'+VERSION};
  if(cookie)headers.Cookie=cookie;
  const response=await fetch(base,{
    method:'POST',
    redirect:'error',
    headers,
    body:JSON.stringify({action:'create',characterSlug}),
    signal:AbortSignal.timeout(15000)
  });
  const body=await confirmedJson(response,'Einrichtungscode');
  if(!body||!/^dalton-[A-Za-z0-9_-]{32}$/.test(body.code)||body.characterSlug!==characterSlug||
    normalizedName(body.characterName)!==characterSlug.replace('-',' ')||
    !Number.isSafeInteger(body.expiresInSeconds)||body.expiresInSeconds<=0||body.expiresInSeconds>86400)
    throw Error('Einrichtungscode wurde nicht eindeutig bestätigt');
  return body;
}
function trustedCharacter(charDb){return TRUSTED_NAMES.has(normalizedName(charDb?.character?.name))}
function variablePattern(name){return new RegExp('(?:^|[\\r\\n])\\s*'+name+'\\s*=','m')}

// Parse and validate the entire command before reading config, discovering
// files, fetching preview cookies, or entering any credential-bearing path.
export function args(argv){
  const out={watch:false,dryRun:false,file:null,enroll:null,createEnroll:null,revokeDevice:false,cancelEnrollment:false,resumeEnrollment:false,finishInstall:false,promoteProduction:false,character:null,previewShareUrl:null,endpointProvided:false,endpoint:null};
  const switches=new Map([['--watch','watch'],['--dry-run','dryRun'],['--revoke-device','revokeDevice'],['--cancel-enrollment','cancelEnrollment'],['--resume-enrollment','resumeEnrollment'],['--finish-install','finishInstall'],['--promote-production','promoteProduction'],['--help','help']]);
  const values=new Map([['--file','file'],['--endpoint','endpoint'],['--enroll','enroll'],['--create-enroll','createEnroll'],['--character','character'],['--preview-share-url','previewShareUrl']]);
  const seen=new Set();
  for(let i=0;i<argv.length;i++){
    const flag=argv[i];
    if(!switches.has(flag)&&!values.has(flag))throw Error('Unbekannte Option: '+String(flag));
    if(seen.has(flag))throw Error('Option mehrfach angegeben: '+flag);
    seen.add(flag);
    if(switches.has(flag)){out[switches.get(flag)]=true;continue;}
    const value=argv[++i];
    if(typeof value!=='string'||!value.trim()||value.trimStart().startsWith('-'))throw Error(flag+' benötigt einen gültigen Argumentwert');
    out[values.get(flag)]=value;
    if(flag==='--endpoint')out.endpointProvided=true;
  }
  const management=[out.enroll,out.createEnroll,out.revokeDevice,out.cancelEnrollment,out.resumeEnrollment,out.finishInstall,out.promoteProduction].filter(Boolean).length;
  if(out.dryRun&&management)throw Error('--dry-run kann nicht mit Geräteverwaltung kombiniert werden');
  if(management>1)throw Error('Nur ein Geräteverwaltungsbefehl gleichzeitig erlaubt');
  if(management&&(out.watch||out.file))throw Error('Geräteverwaltung kann nicht mit Sync-Optionen kombiniert werden');
  if(out.character&&!out.enroll)throw Error('--character ist nur bei --enroll erlaubt');
  if(out.help&&seen.size>1)throw Error('--help muss allein stehen');
  if(out.help)return out;
  if(out.finishInstall&&(seen.size!==1||!process.env.DALTON_BRIDGE_INSTALL_LOCK))throw Error('Installationsabschluss erfordert die Installationssperre');
  if(out.promoteProduction)throw Error('Automatische Geräteübernahme deaktiviert. Bitte einen regulären Einrichtungscode für die Produktionsumgebung verwenden.');
  if(out.enroll&&!/^dalton-[A-Za-z0-9_-]{32}$/.test(out.enroll))throw Error('Ungültiger Einrichtungscode');
  if(out.createEnroll&&!TRUSTED_SLUGS.has(out.createEnroll))throw Error('Unbekannter Dalton-Charakter');
  if(out.character&&!TRUSTED_SLUGS.has(out.character)&&!TRUSTED_NAMES.has(normalizedName(out.character)))throw Error('Unbekannter Dalton-Charakter');
  const explicitEndpoint=out.endpointProvided?out.endpoint:process.env.DALTON_SYNC_ENDPOINT;
  const explicitShare=out.previewShareUrl??process.env.DALTON_SYNC_PREVIEW_SHARE_URL;
  const origin=explicitEndpoint!==undefined?secureBridgeEndpoint(explicitEndpoint).origin:undefined;
  validateShareUrl(explicitShare,origin);
  return out;
}
// CLI > environment > saved configuration > default. A stored device
// credential belongs to its original origin, never an arbitrary override.
export function resolveBridgeTarget(options,config={},env=process.env){
  const explicitShare=options.previewShareUrl??env.DALTON_SYNC_PREVIEW_SHARE_URL;
  const explicit=options.endpointProvided?options.endpoint:env.DALTON_SYNC_ENDPOINT;
  const endpoint=secureBridgeEndpoint(explicit??(options.dryRun?DEFAULT_ENDPOINT:config.endpoint??DEFAULT_ENDPOINT)).href;
  let previewShareUrl=explicitShare??null;
  if(!options.dryRun&&explicitShare==null&&config.previewShareUrl){
    let stored;
    try{stored=secureBridgeEndpoint(config.endpoint??DEFAULT_ENDPOINT)}catch(error){if(!options.enroll||!explicit)throw error;}
    if(stored?.origin===new URL(endpoint).origin)previewShareUrl=config.previewShareUrl;
  }
  validateShareUrl(previewShareUrl,new URL(endpoint).origin);
  return {endpoint,previewShareUrl};
}
function assertStoredDeviceOrigin(config,endpoint){
  if(config.deviceToken&&secureBridgeEndpoint(config.endpoint??DEFAULT_ENDPOINT).origin!==secureBridgeEndpoint(endpoint).origin)
    throw Error('Gespeicherter Gerätezugang gehört zu einem anderen HTTPS-Ziel. Bitte Zielumgebung separat koppeln.');
}
function bridgeAuthorization(config,endpoint,env=process.env){
  if(env.DALTON_SYNC_TOKEN)return 'Bearer '+env.DALTON_SYNC_TOKEN;
  if(env.DALTON_DEVICE_TOKEN)return 'Device '+env.DALTON_DEVICE_TOKEN;
  assertStoredDeviceOrigin(config,endpoint);
  return config.deviceToken?'Device '+config.deviceToken:null;
}
function help(){
  console.log('Dalton Dashboard Sync Companion '+VERSION);
  console.log('  node scripts/dalton-sync-client.mjs [--file <DaltonDashboard.lua>] [--watch] [--dry-run] [--endpoint <URL>]');
  console.log('  node scripts/dalton-sync-client.mjs --enroll <Einrichtungscode>');
  console.log('  node scripts/dalton-sync-client.mjs --create-enroll <character-slug>   # nur Administrator');
  console.log('  node scripts/dalton-sync-client.mjs --revoke-device                    # Gerätezugang widerrufen');
  console.log('  node scripts/dalton-sync-client.mjs --cancel-enrollment                # offene Einrichtung abbrechen');
  console.log('  node scripts/dalton-sync-client.mjs --resume-enrollment                # offene Einrichtung fortsetzen');
  console.log('  Produktionskopplung: regulären Einrichtungscode der Zielumgebung verwenden.');
  console.log('');
  console.log('Synchronisiert Coles eigenen Datensatz und das ingame empfangene Dalton-Relay-Postfach.');
  console.log('Normale Spieler verwenden einen individuellen Gerätezugang; Cole kann damit zusätzlich Peer-Codes erzeugen.');
  console.log('Gold, Taschen und Bank werden vom Standard-Sync niemals übertragen.');
  console.log('Bei geschützten Vercel-Previews kann DALTON_SYNC_PREVIEW_SHARE_URL gesetzt werden.');
}
async function spotlightSavedVariables(){
  if(process.platform!=='darwin')return [];
  try{
    const {stdout}=await execFileAsync('/usr/bin/mdfind',[
      "kMDItemFSName == 'DaltonDashboard.lua'c"
    ],{maxBuffer:1024*1024,timeout:5000});
    const candidates=String(stdout||'')
      .split(/\r?\n/)
      .map(value=>value.trim())
      .filter(Boolean)
      .filter(value=>/\/WTF\/Account\//i.test(value)&&/\/SavedVariables\/DaltonDashboard\.lua$/i.test(value));
    const found=[];
    for(const file of [...new Set(candidates)]){
      try{
        const stat=await fs.stat(file);
        if(stat.isFile())found.push({file,mtime:stat.mtimeMs,source:'Spotlight'});
      }catch{}
    }
    return found;
  }catch{
    return [];
  }
}
async function discoverFiles(){
  const explicitRoot=process.env.DALTON_WOW_ROOT;
  const wowRoots=(explicitRoot?[explicitRoot]:[
    process.platform==='darwin'?'/Applications/World of Warcraft':null,
    process.platform==='darwin'?join(homedir(),'Applications','World of Warcraft'):null,
    process.env['PROGRAMFILES(X86)']?join(process.env['PROGRAMFILES(X86)'],'World of Warcraft'):null,
    process.env.PROGRAMFILES?join(process.env.PROGRAMFILES,'World of Warcraft'):null
  ]).filter(Boolean).filter(existsSync);

  const accountRoots=[];
  for(const root of wowRoots){
    const directAccount=join(root,'WTF','Account');
    if(existsSync(directAccount))accountRoots.push(directAccount);

    let entries=[];
    try{entries=await fs.readdir(root,{withFileTypes:true})}catch{}
    for(const entry of entries){
      if(!entry.isDirectory())continue;
      const account=join(root,entry.name,'WTF','Account');
      if(existsSync(account))accountRoots.push(account);
    }
  }

  const found=explicitRoot?[]:await spotlightSavedVariables();
  async function walkSavedVariables(dir,depth){
    if(depth>7)return;
    let entries;
    try{entries=await fs.readdir(dir,{withFileTypes:true})}catch{return}
    for(const entry of entries){
      const full=join(dir,entry.name);
      if(entry.isDirectory()){
        if(entry.name==='Cache'||entry.name==='Logs')continue;
        await walkSavedVariables(full,depth+1);
      }else if(entry.isFile()&&entry.name==='DaltonDashboard.lua'&&/SavedVariables/i.test(full)){
        const stat=await fs.stat(full).catch(()=>null);
        if(stat?.isFile())found.push({file:full,mtime:stat.mtimeMs,source:'WoW-Pfad'});
      }
    }
  }
  for(const root of [...new Set(accountRoots)])await walkSavedVariables(root,0);

  const unique=new Map();
  for(const item of found){
    const previous=unique.get(item.file);
    if(!previous||item.mtime>previous.mtime)unique.set(item.file,item);
  }
  return [...unique.values()].sort((a,b)=>b.mtime-a.mtime);
}
const MAX_SAVED_VARIABLES_BYTES=16*1024*1024;
async function readSavedVariables(file){
  const handle=await fs.open(file,constants.O_RDONLY|(constants.O_NONBLOCK??0));
  try{
    const stat=await handle.stat();
    if(!stat.isFile()||stat.size>MAX_SAVED_VARIABLES_BYTES)
      throw Error('SavedVariables müssen eine reguläre Datei mit höchstens 16 MiB sein');
    const buffer=Buffer.allocUnsafe(stat.size+1);
    let offset=0;
    while(offset<buffer.length){
      const {bytesRead}=await handle.read(buffer,offset,buffer.length-offset,offset);
      if(bytesRead===0)break;
      offset+=bytesRead;
    }
    const current=await handle.stat();
    if(offset!==stat.size||current.size!==stat.size||current.mtimeMs!==stat.mtimeMs||current.ctimeMs!==stat.ctimeMs)
      throw Error('SavedVariables wurden während des Lesens verändert');
    return buffer.toString('utf8',0,offset);
  }finally{
    await handle.close();
  }
}
async function classifyCandidates(matches,{characterName=null,findCharacter=true,findRelay=true}={}){
  let characterFile=null,relayFile=null;
  const wanted=characterName?normalizedName(characterName):null;
  for(const item of matches){
    if((!findCharacter||characterFile)&&(!findRelay||relayFile))break;
    let raw;
    try{raw=await readSavedVariables(item.file)}catch{continue}
    if(findCharacter&&!characterFile&&variablePattern('DaltonDashboardCharDB').test(raw)){
      try{
        const db=parseLuaSavedVariable(raw,'DaltonDashboardCharDB');
        if(trustedCharacter(db)&&(!wanted||normalizedName(db.character?.name)===wanted))characterFile=item.file;
      }catch{}
    }
    if(findRelay&&!relayFile&&variablePattern('DaltonDashboardDB').test(raw)&&raw.includes('relayInbox'))relayFile=item.file;
  }
  return {characterFile,relayFile};
}
async function resolveSources(explicit,{characterName=null,includeRelay=true}={}){
  let explicitCharacter=null,explicitRelay=null;
  if(explicit){
    const file=resolve(explicit);
    if(!existsSync(file))throw new Error('SavedVariables-Datei nicht gefunden: '+file);
    const raw=await readSavedVariables(file);
    if(variablePattern('DaltonDashboardCharDB').test(raw)){
      const explicitDb=parseLuaSavedVariable(raw,'DaltonDashboardCharDB');
      if(!characterName||normalizedName(explicitDb.character?.name)===normalizedName(characterName))explicitCharacter=file;
    }
    if(includeRelay&&variablePattern('DaltonDashboardDB').test(raw)&&raw.includes('relayInbox'))explicitRelay=file;
    if(!explicitCharacter&&!explicitRelay)throw new Error('Die angegebene Datei enthält keine Dalton-Dashboard-SavedVariables.');
  }

  const findCharacter=!explicitCharacter,findRelay=includeRelay&&!explicitRelay;
  const matches=findCharacter||findRelay?await discoverFiles():[];
  const classified=await classifyCandidates(matches,{characterName,findCharacter,findRelay});
  const characterFile=explicitCharacter||classified.characterFile;
  const relayFile=explicitRelay||classified.relayFile;

  if(!characterFile&&!relayFile){
    throw new Error('Keine passenden DaltonDashboard.lua gefunden. Bitte WoW mit aktiviertem AddOn starten und einmal /reload ausführen.');
  }
  return {characterFile,relayFile};
}
function localDiagnosticsSummary(charDb){
  const interactions=charDb?.diagnostics?.interactions;
  const relay=charDb?.diagnostics?.relay;
  if(!interactions&&!relay)return null;
  return {
    interactions:interactions&&typeof interactions==='object'?{
      lastEvent:interactions.lastEvent||null,
      lastEventAt:interactions.lastEventAt||null,
      eventCount:Number(interactions.eventCount)||0,
      eventCounts:interactions.eventCounts||{},
      lastMerchantCaptureOK:interactions.lastMerchantCaptureOK??null,
      lastMerchantCaptureDetail:interactions.lastMerchantCaptureDetail||null,
      lastTrainerCaptureOK:interactions.lastTrainerCaptureOK??null,
      lastTrainerCaptureDetail:interactions.lastTrainerCaptureDetail||null
    }:null,
    relay:relay&&typeof relay==='object'?relay:null
  };
}
// Keep every recorded observation. The fingerprint is local Add-on
// bookkeeping and the item link repeats the item ID when the two agree.
export function compactOversizedSyncPayload(payload){
  // The sync ID is a 64-character hexadecimal string on the wire.
  if(Buffer.byteLength(JSON.stringify({...payload,syncId:'0'.repeat(64)}))<=ADDON_SYNC_MAX_BYTES)return payload;
  if(!payload.sections?.interactions)return payload;
  return {...payload,sections:{...payload.sections,interactions:compactInteractionMetadata(payload.sections.interactions)}};
}

function payloadRecord(charDb,{key,transport,source,diagnostics=null}){
  const input=buildSafeAddonSyncPayload(charDb);
  input.client={transport,transportVersion:TRANSPORT_VERSION};
  const safePayload=compactOversizedSyncPayload(input);
  const hash=createHash('sha256').update(JSON.stringify(addonSyncContentIdentity(safePayload))).digest('hex');
  // Idle deduplication ignores capture clocks. A wire receipt must instead
  // distinguish a later return to the same game state, and match exact retries.
  const syncId=createHash('sha256').update(JSON.stringify(safePayload,(_key,value)=>
    value&&typeof value==='object'&&!Array.isArray(value)
      ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])):value)).digest('hex');
  return {
    key,
    hash,
    payload:{...safePayload,syncId},
    source,
    localDiagnostics:diagnostics
  };
}
async function readCharacterRecord(file,characterName,readSource){
  if(!file)return null;
  const raw=await readSource(file);
  const charDb=parseLuaSavedVariable(raw,'DaltonDashboardCharDB');
  if(!trustedCharacter(charDb))return null;
  if(characterName&&normalizedName(charDb.character.name)!==normalizedName(characterName))
    throw Error('Charakter in SavedVariables passt nicht zur lokalen Kopplung');
  return payloadRecord(charDb,{
    key:'local:'+normalizedName(charDb.character.name),
    transport:'dalton-local-bridge',
    source:file,
    diagnostics:localDiagnosticsSummary(charDb)
  });
}
export function relayCharDbsFromGlobalDb(globalDb){
  assertSupportedSavedVariablesVersion(globalDb);
  const inbox=globalDb?.relayInbox;
  if(!inbox||typeof inbox!=='object'||Array.isArray(inbox))return [];
  return Object.entries(inbox)
    .map(([inboxKey,entry])=>({inboxKey,charDb:entry?.charDb}))
    .filter(entry=>entry.charDb&&typeof entry.charDb==='object'&&trustedCharacter(entry.charDb))
    .filter(entry=>normalizedName(entry.charDb.character?.name)!=='cole dalton');
}
export function relayRecordsFromGlobalDb(globalDb,{source='relay'}={}){
  const records=[];
  for(const {inboxKey,charDb} of relayCharDbsFromGlobalDb(globalDb)){
    if(!charDb||typeof charDb!=='object'||!trustedCharacter(charDb))continue;
    const name=normalizedName(charDb.character?.name);
    if(!name||name==='cole dalton')continue;
    try{
      records.push(payloadRecord(charDb,{
        key:'relay:'+name,
        transport:'dalton-peer-relay',
        source:source+'#'+inboxKey,
        diagnostics:null
      }));
    }catch(error){
      console.error('Relay-Datensatz übersprungen: '+String(error.message||error).slice(0,180));
    }
  }
  return records.sort((a,b)=>a.key.localeCompare(b.key,'de'));
}
async function readRelayRecords(file,readSource){
  if(!file)return [];
  const raw=await readSource(file);
  const globalDb=parseLuaSavedVariable(raw,'DaltonDashboardDB');
  return relayRecordsFromGlobalDb(globalDb,{source:file});
}
async function readRecords(sources,{characterName=null}={}){
  const records=[];
  const errors=[];
  // When both tables live in the same SavedVariables file, use one bounded
  // read. Treat each table's parsing result independently.
  let sharedRead;
  const readSource=file=>sources.characterFile===sources.relayFile
    ?sharedRead??=readSavedVariables(file):readSavedVariables(file);
  try{
    const local=await readCharacterRecord(sources.characterFile,characterName,readSource);
    if(local)records.push(local);
  }catch(error){errors.push(error)}
  try{records.push(...await readRelayRecords(sources.relayFile,readSource))}
  catch(error){errors.push(error)}
  return {records,errors};
}
export function previewCookieFromSetCookie(values=[]){
  return values
    .map(value=>String(value||'').split(';')[0].trim())
    .filter(value=>value.startsWith('_vercel_jwt='))
    .join('; ');
}
function validateShareUrl(shareUrl,expectedOrigin){
  if(shareUrl==null)return null;
  const url=new URL(shareUrl);
  if(url.protocol!=='https:'||url.username||url.password||(expectedOrigin!==undefined&&url.origin!==expectedOrigin))throw new Error('Preview-Share-Link muss denselben HTTPS-Ursprung wie der Sync-Endpunkt verwenden');
  return url;
}
function requestSignal(timeout,signal){
  const timeoutSignal=AbortSignal.timeout(timeout);
  return signal?AbortSignal.any([timeoutSignal,signal]):timeoutSignal;
}
async function previewCookie(shareUrl,expectedOrigin,signal=null){
  const url=validateShareUrl(shareUrl,expectedOrigin);
  if(!url)return null;
  const response=await fetch(url,{redirect:'manual',signal:requestSignal(15000,signal)});
  await response.body?.cancel().catch(()=>{});
  if(response.status<200||response.status>=400)throw new BridgeHttpError('Preview-Freigabe HTTP '+response.status,response.status,{retryAfterMs:retryAfterMs(response)});
  const raw=typeof response.headers.getSetCookie==='function'
    ?response.headers.getSetCookie()
    :[response.headers.get('set-cookie')].filter(Boolean);
  const cookie=previewCookieFromSetCookie(raw);
  if(!cookie)throw new Error('Preview-Freigabe hat keinen Vercel-Zugangscookie geliefert');
  return cookie;
}
export async function postPayload(endpoint,auth,payload,{cookie=null,signal=null}={}){
  const url=secureBridgeEndpoint(endpoint);
  const headers={
    Authorization:auth,
    'Content-Type':'application/json',
    'User-Agent':'DaltonDashboardSync/'+VERSION
  };
  if(cookie)headers.Cookie=cookie;
  const wireBody=JSON.stringify(payload);
  if(Buffer.byteLength(wireBody)>ADDON_SYNC_MAX_BYTES)throw new BridgeHttpError('Anfrage ist zu groß',413);
  const response=await fetch(url,{
    method:'POST',
    redirect:'error',
    headers,
    body:wireBody,
    signal:requestSignal(32000,signal)
  });
  const body=await confirmedJson(response,'Sync',{sync:true});
  if(!body||typeof body.duplicate!=='boolean'||typeof body.character?.slug!=='string'||
    !body.summary||typeof body.summary!=='object'||Array.isArray(body.summary)||
    body.summary.pending===true||
    (body.acceptedSyncId??body.summary.syncId)!==payload.syncId||
    typeof body.character.name!=='string'||normalizedName(body.character.name)!==normalizedName(payload.sections?.character?.name))
    throw Error('Synchronisation wurde nicht eindeutig bestätigt; Daten bleiben für einen erneuten Versuch erhalten');
  return body;
}
function dryRunRecord(record){
  console.log(JSON.stringify({
    dryRun:true,
    key:record.key,
    transport:record.payload.client?.transport,
    summary:publicAddonSyncSummary({characterSlug:null,receivedAt:null,payload:record.payload}),
    localDiagnostics:record.localDiagnostics
  },null,2));
}
function printSyncReceipt(record,result){
  console.log('Synchronisiert: '+String(result.character?.name||result.character?.slug||record.key)+
    ' · Transport '+String(record.payload.client?.transport||'unbekannt')+
    ' · Spellbook '+String(result.summary?.spellbookEntryCount??0)+
    ' · Orte '+String(result.summary?.locationHistoryCount??0)+
    ' · Händler '+String(result.summary?.merchantNpcCount??result.summary?.merchantObservationCount??0)+' NPCs'+
    ' · Lehrer '+String(result.summary?.trainerNpcCount??result.summary?.trainerObservationCount??0)+' NPCs');
}
function receiptSender(options,target,auth,signal){
  let cookie=null,refreshAvailable=true;
  const origin=options.dryRun?null:secureBridgeEndpoint(target.endpoint).origin;
  return async record=>{
    if(options.dryRun){dryRunRecord(record);return}
    signal?.throwIfAborted();
    if(target.previewShareUrl&&!cookie)cookie=await previewCookie(target.previewShareUrl,origin,signal);
    let result;
    try{
      signal?.throwIfAborted();
      result=await postPayload(target.endpoint,auth,record.payload,{cookie,signal});
    }catch(error){
      if(!cookie||!refreshAvailable||![401,403].includes(error.status))throw error;
      refreshAvailable=false;
      signal?.throwIfAborted();
      cookie=null;
      cookie=await previewCookie(target.previewShareUrl,origin,signal);
      signal?.throwIfAborted();
      result=await postPayload(target.endpoint,auth,record.payload,{cookie,signal});
    }
    refreshAvailable=true;
    if(!signal?.aborted)printSyncReceipt(record,result);
  };
}
function sendDisposition(error,attempt){
  if(!(error instanceof BridgeHttpError))return 'retry';
  if(error.status===401)return 'authorization';
  if(error.status===409)return error.code==='SYNC_BUSY'||(error.code==null&&attempt<3)?'retry':'rejected';
  if(error.status===429)return 'throttled';
  return error.status>=500||[408,425].includes(error.status)?'retry':'rejected';
}
function logSources(sources){
  if(sources.characterFile)console.log('Eigener Charakter: '+sources.characterFile);
  if(sources.relayFile)console.log('Relay-Postfach: '+sources.relayFile);
}
function accountRelayFile(characterFile){
  if(!characterFile)return null;
  const account=dirname(dirname(dirname(dirname(characterFile))));
  return basename(dirname(account)).toLowerCase()==='account'&&basename(dirname(dirname(account))).toLowerCase()==='wtf'
    ?join(account,'SavedVariables','DaltonDashboard.lua'):null;
}
function watcherName(value){
  const name=String(value);
  return process.platform==='darwin'||process.platform==='win32'?name.toLowerCase():name;
}
async function directoryWatchList(files,probes){
  const result=new Map();
  for(const file of new Set([...files,...probes].filter(Boolean))){
    let child=file,dir=dirname(file),watchingDirectory=false;
    while(dir!==child){
      const stat=await fs.stat(dir).catch(()=>null);
      if(stat?.isDirectory()){
        const entry=result.get(dir)??{dev:stat.dev,ino:stat.ino,names:new Map()};
        const name=watcherName(basename(child));
        const eventType=child!==file?'directory':files.includes(file)?'data':'probe';
        entry.names.set(name,entry.names.get(name)??eventType);
        result.set(dir,entry);
        if(watchingDirectory)break;
        watchingDirectory=true;
      }
      child=dir;
      dir=dirname(dir);
    }
  }
  return result;
}
const WATCH_TIMINGS={debounceMs:900,retryMs:5000,maxRetryMs:300000,discoveryMs:30000};
async function watchSync(options,sourceOptions,send,signal,timing){
  const {debounceMs,retryMs,maxRetryMs,discoveryMs}={...WATCH_TIMINGS,...timing};
  const watchers=new Map(),acknowledged=new Map(),pending=new Map();
  const explicit=options.file?resolve(options.file):null;
  let sources={},sourceAt=0,readAt=Infinity,retryAt=Infinity,providerAt=0;
  let timer=null,running=false,incompleteReads=0,authorized=true,waitingForSources=false;
  console.log('Beobachtung aktiv. Nach /reload oder Logout synchronisiert die Bridge die freigegebenen Daten automatisch.');

  function wake(){
    clearTimeout(timer);
    const due=Math.min(sourceAt,readAt,retryAt);
    if(!running&&!signal.aborted&&Number.isFinite(due))
      timer=setTimeout(run,Math.min(2147483647,Math.max(0,Math.ceil(due-performance.now()))));
  }
  function closeWatcher(dir,entry){
    watchers.delete(dir);
    entry.watcher.close();
  }
  async function updateWatchers(){
    const relayProbe=sourceOptions.includeRelay&&!sources.relayFile?accountRelayFile(sources.characterFile):null;
    const directories=await directoryWatchList([sources.characterFile,sources.relayFile],[explicit,relayProbe]);
    if(signal.aborted)return false;
    let healthy=true;
    for(const [dir,entry] of watchers){
      const desired=directories.get(dir);
      if(!desired||desired.dev!==entry.dev||desired.ino!==entry.ino)closeWatcher(dir,entry);
    }
    for(const [dir,description] of directories){
      const existing=watchers.get(dir);
      if(existing){existing.names=description.names;continue}
      const entry={...description,watcher:null};
      function recover(){
        if(watchers.get(dir)!==entry)return;
        closeWatcher(dir,entry);
        sourceAt=Math.min(sourceAt,performance.now()+discoveryMs);
        wake();
      }
      try{
        entry.watcher=watch(dir,(event,filename)=>{
          if(signal.aborted||watchers.get(dir)!==entry)return;
          const kind=filename?entry.names.get(watcherName(filename)):'probe';
          if(!kind)return;
          if(kind==='probe'||kind==='directory'&&event==='rename')sourceAt=Math.min(sourceAt,performance.now()+debounceMs);
          else if(kind==='data'){incompleteReads=0;readAt=performance.now()+debounceMs}
          wake();
        });
        entry.watcher.on('error',recover);
        entry.watcher.on('close',recover);
        watchers.set(dir,entry);
      }catch{healthy=false}
    }
    return healthy;
  }
  async function resolveWatchedSources(){
    try{
      const found=await resolveSources(explicit,sourceOptions);
      if(signal.aborted)return;
      if(found.characterFile!==sources.characterFile||found.relayFile!==sources.relayFile)logSources(found);
      sources=found;
      waitingForSources=false;
    }catch{
      if(signal.aborted)return;
      if(!waitingForSources)console.error('Dalton Bridge wartet auf WoW-SavedVariables. Bitte das Add-on aktivieren und einmal /reload ausführen.');
      waitingForSources=true;
      sourceAt=Math.min(sourceAt,performance.now()+discoveryMs);
    }
    if(!await updateWatchers())sourceAt=Math.min(sourceAt,performance.now()+discoveryMs);
  }
  async function deliver(){
    const {records,errors}=await readRecords(sources,sourceOptions);
    if(errors.length){
      if(incompleteReads++===0)console.error('SavedVariables konnten noch nicht vollständig gelesen werden.');
      if(errors.some(error=>['ENOENT','ENOTDIR'].includes(error.code)))
        sourceAt=Math.min(sourceAt,performance.now()+discoveryMs);
      else if(incompleteReads<=2)readAt=Math.min(readAt,performance.now()+debounceMs*incompleteReads);
    }else incompleteReads=0;
    for(const record of records){
      if(signal.aborted||!authorized)return;
      if(acknowledged.get(record.key)===record.hash){pending.delete(record.key);continue}
      const before=pending.get(record.key);
      const sameCandidate=before?.allowedAt===Infinity?before.syncId===record.payload.syncId:before?.hash===record.hash;
      const previous=sameCandidate?before:null;
      const allowedAt=Math.max(providerAt,previous?.allowedAt??0);
      if(allowedAt>performance.now()){retryAt=Math.min(retryAt,allowedAt);continue}
      try{
        // A response can be lost after a different snapshot was committed.
        // The last receipt no longer proves which content the server holds.
        acknowledged.delete(record.key);
        await send(record);
        if(signal.aborted)return;
        acknowledged.set(record.key,record.hash);
        pending.delete(record.key);
      }catch(error){
        if(signal.aborted)return;
        const attempts=(previous?.attempts??0)+1;
        const disposition=sendDisposition(error,attempts);
        if(disposition==='authorization'){
          authorized=false;
          console.error('Bridge-Zugang abgelehnt. Bitte die Einrichtung prüfen und die Bridge neu starten.');
          return;
        }
        if(disposition==='rejected'){
          pending.set(record.key,{syncId:record.payload.syncId,allowedAt:Infinity});
          console.error(error.status===413
            ?'Synchronisierung zu groß. Die SavedVariables bleiben vollständig erhalten.'
            :'Synchronisierung abgelehnt. Die SavedVariables wurden nicht verändert.');
          continue;
        }
        if(attempts===1)console.error('Synchronisierung konnte nicht bestätigt werden. Die Bridge versucht es automatisch erneut.');
        const backoff=Math.min(maxRetryMs,retryMs*2**Math.min(16,attempts-1));
        const retry=performance.now()+Math.max(backoff,error.retryAfterMs??0);
        pending.set(record.key,{hash:record.hash,allowedAt:retry,attempts});
        if(disposition==='throttled')providerAt=retry;
        retryAt=Math.min(retryAt,retry);
      }
    }
  }
  async function run(){
    running=true;
    const now=performance.now();
    const resolveNow=sourceAt<=now;
    if(resolveNow)sourceAt=Infinity;
    if(readAt<=now)readAt=Infinity;
    if(retryAt<=now)retryAt=Infinity;
    try{
      if(resolveNow)await resolveWatchedSources();
      if(!signal.aborted&&authorized&&(sources.characterFile||sources.relayFile))await deliver();
    }catch{
      if(!signal.aborted){
        console.error('Bridge konnte die Beobachtung nicht abschließen. Sie setzt sie automatisch fort.');
        sourceAt=Math.min(sourceAt,performance.now()+discoveryMs);
      }
    }finally{
      running=false;
      wake();
    }
  }
  if(signal.aborted)return;
  await new Promise(resolve=>{
    signal.addEventListener('abort',()=>{
      clearTimeout(timer);
      for(const [dir,entry] of watchers)closeWatcher(dir,entry);
      resolve();
    },{once:true});
    wake();
  });
}
export async function main(argv=process.argv.slice(2),{readConfig=loadConfig,signal=null,watchTiming}={}){
  const options=args(argv);
  if(options.help){help();return}
  if(options.enroll||options.revokeDevice||options.cancelEnrollment||options.resumeEnrollment||options.finishInstall){
    return withConfigMutation(async()=>{
      const config=await readConfig();
      if(options.enroll){
        const target=resolveBridgeTarget(options,config);
        const enrolled=await enrollDeviceLocked(target.endpoint,options.enroll,options.character,target.previewShareUrl);
        reportEnrollment(enrolled);
        return;
      }
      const current=deviceReference(config);
      const journal=await loadDeviceJournal(current);
      if(options.finishInstall){
        if(!current?.deviceScope||!current.deviceBinding||!config.deviceId||
          (journal&&(journal.kind!=='enroll'||journal.phase!=='activate'||!enrollmentIdentityMatches(current,journal)||
            config.deviceId!==journal.pairing.deviceId||config.characterSlug!==journal.pairing.characterSlug||
            config.enrollmentDigest!==codeDigest(journal.code))))
          throw Error('Kopplung für die Installation ist nicht bestätigt');
        if(journal)await removeJournal();
        return;
      }
      const enrollment=journal?.kind==='revoke'?journal.enrollment:journal;
      const explicitEndpoint=options.endpoint??process.env.DALTON_SYNC_ENDPOINT;
      const previewShareUrl=options.previewShareUrl??process.env.DALTON_SYNC_PREVIEW_SHARE_URL;
      const override=explicitEndpoint||previewShareUrl?{
        endpoint:explicitEndpoint??((options.resumeEnrollment||options.cancelEnrollment)?enrollment?.endpoint:current?.endpoint??enrollment?.endpoint)
          ??DEFAULT_ENDPOINT,
        previewShareUrl
      }:null;
      if(options.cancelEnrollment){
        const cancelled=await cancelPendingEnrollment(config,override);
        console.log(cancelled?'Offene Einrichtung aufgelöst.':'Keine offene Einrichtung vorhanden.');
        return;
      }
      if(options.resumeEnrollment){
        if(!journal){
          if(!process.env.DALTON_BRIDGE_INSTALL_LOCK||process.env.DALTON_BRIDGE_KEEP_ENROLLMENT!=='1')
            throw Error('Keine offene Einrichtung vorhanden');
          await confirmInstalledDevice(config,current,override);
          console.log('Bestehende Kopplung bestätigt.');
          return;
        }
        reportEnrollment(await completeEnrollment(config,current,journal,override));
        return;
      }
      const result=await revokeDeviceLocked(config,override);
      if(result.alreadyAbsent)console.log('Kein aktiver Gerätezugang vorhanden.');
      else console.log('Gerätezugang widerrufen: '+String(result.characterName||'Dalton-Gerät'));
    });
  }
  const config=await readConfig();
  const target=resolveBridgeTarget(options,config);
  options.endpoint=target.endpoint;
  if(options.createEnroll){
    const auth=bridgeAuthorization(config,target.endpoint);
    const created=await createEnrollment(target.endpoint,options.createEnroll,auth,{previewShareUrl:target.previewShareUrl});
    console.log('Einrichtungscode für '+String(created.characterName||created.characterSlug)+':');
    console.log(created.code);
    console.log('Gültig für '+Math.round(Number(created.expiresInSeconds||0)/3600)+' Stunden und genau einmal.');
    return;
  }
  const auth=options.dryRun?null:bridgeAuthorization(config,target.endpoint);
  if(!options.dryRun&&!auth)throw Error('Bridge ist noch nicht eingerichtet');
  if(options.watch&&!options.dryRun)await confirmWatcherStartup(config,target.endpoint);
  const sourceOptions={
    characterName:config.deviceToken?config.characterName:null,
    includeRelay:!auth||auth!=='Device '+config.deviceToken||!TRUSTED_SLUGS.has(config.characterSlug)||config.characterSlug==='cole-dalton'
  };
  if(options.watch){
    if(signal)return watchSync(options,sourceOptions,receiptSender(options,target,auth,signal),signal,watchTiming);
    const controller=new AbortController();
    const stop=()=>controller.abort();
    process.once('SIGINT',stop);
    process.once('SIGTERM',stop);
    try{
      return await watchSync(options,sourceOptions,receiptSender(options,target,auth,controller.signal),controller.signal,watchTiming);
    }finally{
      process.removeListener('SIGINT',stop);
      process.removeListener('SIGTERM',stop);
    }
  }
  const sources=await resolveSources(options.file,sourceOptions);
  logSources(sources);
  const {records,errors}=await readRecords(sources,sourceOptions);
  if(!records.length&&errors.length)throw errors[0];
  for(const error of errors)console.error('SavedVariables-Quelle übersprungen: '+String(error.message||error).slice(0,180));
  const send=receiptSender(options,target,auth,signal);
  const acknowledged=new Map();
  let failed=!options.dryRun&&errors.length>0;
  for(const record of records){
    if(acknowledged.get(record.key)===record.hash)continue;
    try{
      await send(record);
      acknowledged.set(record.key,record.hash);
    }catch(error){
      failed=true;
      console.error(record.key+': '+(error instanceof BridgeHttpError
        ?error.message:'Synchronisierung konnte nicht bestätigt werden.'));
    }
  }
  if(failed)throw Error('Nicht alle SavedVariables konnten verarbeitet werden');
}
function reportEnrollment(enrolled){
  console.log('Bridge gekoppelt: '+enrolled.characterName);
  console.log('Konfiguration: '+enrolled.configFile);
}
const invokedDirectly=import.meta.main===true||(Boolean(process.argv[1])&&import.meta.url===pathToFileURL(process.argv[1]).href);
if(invokedDirectly){
  main().catch(error=>{
    console.error('Dalton Sync: '+error.message);
    process.exitCode=1;
  });
}
