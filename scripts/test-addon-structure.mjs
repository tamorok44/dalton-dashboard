import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';

const root='addons/DaltonDashboard';
const required=[
  'DaltonDashboard.toc',
  'Core.lua',
  'DaltonDashboard.lua',
  'Modules/Character.lua',
  'Modules/Spellbook.lua',
  'Modules/Location.lua',
  'Modules/Interactions.lua',
  'Modules/Instances.lua',
  'Modules/Inventory.lua',
  'Modules/HunterPet.lua',
  'Modules/Relay.lua',
  'README.md',
  'CHANGELOG.md',
  'LICENSE'
];

for(const file of required){
  assert.ok(existsSync(root+'/'+file),'Addon-Datei fehlt: '+file);
}

const toc=readFileSync(root+'/DaltonDashboard.toc','utf8');
const {interfaces}=JSON.parse(readFileSync(new URL('../docs/releases/products.json',import.meta.url),'utf8'));
assert.ok(toc.includes('## Interface: 16001'));
assert.equal(toc.match(/^## Version: (.+)$/m)?.[1],interfaces.addon.version);
assert.ok(toc.includes('## SavedVariables: DaltonDashboardDB'));
assert.ok(toc.includes('## SavedVariablesPerCharacter: DaltonDashboardCharDB'));

for(const file of required.filter(file=>file.endsWith('.lua'))){
  assert.ok(toc.includes(file),'TOC lädt Datei nicht: '+file);
}

const bundle=required.map(file=>readFileSync(root+'/'+file,'utf8')).join('\n');
assert.ok(!bundle.includes('PRIVATE_TOKEN_HERE'),'Privater Platzhalter darf nicht im Addon liegen');
assert.ok(!bundle.includes('DALTON_DASHBOARD_SYNC_TOKEN'),'Privater Sync-Schlüssel darf nicht im Addon liegen');
assert.ok(bundle.includes('C_SpellBook'));
assert.ok(bundle.includes('SPELLS_CHANGED'));
assert.ok(bundle.includes('GetSavedInstanceInfo'));
assert.ok(bundle.includes('GetInstanceLockTimeRemaining'));
assert.ok(bundle.includes('GetPlayerMapPosition'));
assert.ok(bundle.includes('MERCHANT_SHOW'));
assert.ok(bundle.includes('TRAINER_SHOW'));
assert.ok(bundle.includes(':immediate'),'Interaction capture must run synchronously inside Forever merchant/trainer events');
assert.ok(bundle.includes('guardedCapture'),'Interaction capture failures must be persisted diagnostically');
assert.ok(!bundle.includes('tonumber(select(6, strsplit'), 'NPC GUID parsing must not pass Lua multiple return values into tonumber');
assert.ok(bundle.includes('local creatureToken = select(6, strsplit'), 'NPC GUID parsing must collapse strsplit to one token before tonumber');
assert.ok(bundle.includes('C_MerchantFrame.GetItemInfo'));
assert.ok(bundle.includes('GetMerchantItemInfo'),'Forever addon must support the verified Vanilla merchant API fallback');
assert.ok(bundle.includes('GetNumTrainerServices'));
assert.ok(bundle.includes('GetTrainerServiceSkillReq'));
assert.ok(bundle.includes('GetTrainerServiceAbilityReq'));
assert.ok(bundle.includes('locationHistory'));
assert.ok(bundle.includes('GetContainerItemInfo'));
assert.ok(bundle.includes('FetchPurchasedBankTabData'));
assert.ok(bundle.includes('C_Bank.CanViewBank'));
assert.ok(bundle.includes('BANK_TABS_CHANGED'));
assert.ok(bundle.includes('Enum.BagIndex'));
assert.ok(bundle.includes('GetPetHappiness'));
assert.ok(bundle.includes('GetPetTrainingPoints'));
assert.ok(bundle.includes('GetStabledPetList'));
assert.ok(bundle.includes('moneyCopper'));
assert.ok(bundle.includes('SCHEMA_VERSION = 1'));
assert.ok(bundle.includes('debugprofilestop'),'Performance-Messung muss ereignisgesteuert ohne OnUpdate erfolgen');
assert.ok(bundle.includes('command == "perf"'),'Lokaler Performance-Check muss per /dalton perf verfügbar sein');
assert.ok(!readFileSync(root+'/Modules/Character.lua','utf8').includes('PLAYER_MONEY'),'Gold darf im normalen Spielbetrieb keine Events verursachen');
const relay=readFileSync(root+'/Modules/Relay.lua','utf8');
assert.ok(relay.includes('C_ChatInfo.RegisterAddonMessagePrefix')&&relay.includes('C_ChatInfo.SendAddonMessage'),'Peer-Relay muss die offizielle AddOn-Kommunikation verwenden');
assert.ok(relay.includes('C_EncodingUtil.SerializeCBOR')&&relay.includes('C_EncodingUtil.CompressString')&&relay.includes('C_EncodingUtil.EncodeBase64'),'Relay muss vor dem Senden serialisieren, komprimieren und kodieren');
assert.ok(relay.includes('CHUNK_SIZE = 200')&&relay.includes('MAX_CHUNKS = 220'),'Relay-Pakete bleiben deutlich unter dem WoW-Nachrichtenlimit');
assert.ok(relay.includes('GROUP_ROSTER_UPDATE'),'Relay darf ohne Polling auf Gruppenänderungen reagieren');
assert.ok(relay.includes('findGroupTarget(HUB_NAME) or HUB_NAME'),'Peer-Relay muss Cole auch ausserhalb der Gruppe direkt erreichen können');
assert.ok(relay.includes('targetInGroup = hub or findGroupTarget(HUB_NAME) ~= nil'),'Status darf Gruppenanwesenheit nicht mit Erreichbarkeit verwechseln');
assert.ok(!relay.includes('targetVisible ='),'Veraltetes Relay-Statusfeld targetVisible darf nicht zurückkehren');
assert.ok(relay.includes('OFFLINE_RETRY_SECONDS = 300'),'Offline-Whispers müssen ohne Polling und mit Sperrzeit begrenzt sein');
assert.ok(relay.includes('contentChecksum')&&relay.includes('lastAckContentHash'),'Relay muss fachlich unveränderte Daten vor Komprimierung erkennen');
assert.ok(relay.includes('capturedAt = true')&&relay.includes('resetSeconds = true'),'Flüchtige Zeitwerte dürfen den fachlichen Relay-Fingerprint nicht verändern');
assert.ok(!relay.includes('OnUpdate'),'Relay darf keine permanente OnUpdate-Schleife verwenden');
assert.ok(relay.includes('HUB_NAME = "Cole Dalton"'),'Cole ist der lokale Relay-Hub');
assert.ok(relay.includes('value = value:gsub("%-", " ")'),'Forever-Namen wie Cole-Dalton müssen zu Cole Dalton normalisiert werden');
assert.ok(relay.includes('return name .. " " .. second'),'Der Forever-Zweitname muss Teil der Dalton-Identität bleiben');
const characterSource=readFileSync(root+'/Modules/Character.lua','utf8');
assert.ok(characterSource.includes('fullName = name .. " " .. second'),'SavedVariables müssen den vollständigen Forever-Charakternamen speichern');
for(const name of ['Cole Dalton','Chucky Dalton','Dolly Dalton','Viola Dalton'])assert.ok(relay.toLowerCase().includes(name.toLowerCase()),'Dalton-Roster fehlt: '+name);
const relaySections=relay.match(/local RELAY_SECTIONS = \{([^}]+)\}/)?.[1]??'';
assert.deepEqual([...relaySections.matchAll(/(\w+)\s*=\s*true/g)].map(match=>match[1]).sort(),
  ['character','hunter','instances','interactions','location','locationHistory','spellbook'],
  'Empfangene Relay-Daten müssen auf die erlaubten Domänen beschränkt bleiben');
assert.ok(relay.includes('charDb = snapshot')&&relay.includes('snapshot[section] = payload[section]'),
  'Nur der projizierte Empfangsdatensatz darf gespeichert werden');

for(const unsupported of [
  'LEARNED_SPELL_IN_TAB',
  'CRAFT_SHOW',
  'CRAFT_UPDATE',
  'PET_SPELL_POWER_UPDATE',
  'PLAYER_FACTION_UPDATE'
]){
  assert.ok(!bundle.includes(unsupported),'Nicht unterstütztes Forever-Event darf nicht zurückkehren: '+unsupported);
}

const inventory=readFileSync(root+'/Modules/Inventory.lua','utf8');
assert.ok(!inventory.includes('PLAYER_LOGOUT'),'Inventar darf beim Logout keinen gültigen Snapshot überschreiben');
assert.ok(inventory.includes('module.events = {}'),'Private Inventardaten dürfen im normalen Spielbetrieb keine automatischen Scans auslösen');
assert.ok(!inventory.includes('BAG_UPDATE_DELAYED = true'),'BAG_UPDATE_DELAYED darf keinen Vollscan mehr triggern');
assert.ok(inventory.includes('letzter gültiger Stand bleibt erhalten'),'Inventar muss bei unlesbaren Daten fail-closed bleiben');

assert.ok(!bundle.includes('https://dalton-dashboard-eight.vercel.app/api/addon-sync'),'WoW-Addon darf keinen Netzwerk-Endpunkt enthalten');
assert.ok(!bundle.includes('Dalton-Gruppenmitglieder'),'Statushilfe darf den direkten Relay nicht fälschlich auf Gruppenmitglieder beschränken');
assert.ok(!readFileSync(root+'/README.md','utf8').includes('Ein Versand startet nur, wenn Cole tatsächlich in derselben Gruppe ist'),'README darf den alten Gruppen-Zwang nicht beschreiben');
assert.equal(readFileSync(root+'/CHANGELOG.md','utf8').match(/^## (.+)$/m)?.[1],interfaces.addon.version,
  'Release-Paket braucht einen aktuellen, versionsbezogenen Changelog-Eintrag');

console.log('Dalton Dashboard Addon: Struktur, Forever-Events, Privacy-Grenze und Datendomänen: OK');
