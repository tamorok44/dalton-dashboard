import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {runInNewContext} from 'node:vm';
import {HUNTER_PET_RULEBOOK_VERSION,hunterPetFamily,hunterPetCombatProfile,hunterPetMechanics} from '../hunter-pets.js';
import {reputationStages,reputationColors} from '../reputation-data.js';
import {createTalentPlanner} from '../talent-planner.js';
import {displayedTalentText} from '../talent-text-quality.js';
import {resolvePersonalTalentState} from '../talent-personal-state.js';
import {mergeProfiles} from './character-store.mjs';

const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const source=read('app.js'),css=read('styles.css'),data=JSON.parse(read('data/characters.json'));
assert.match(read('index.html'),/data-view-link="talentPlanner">Talentplaner<\/a>/,'Released navigation must be visible without a payload');
assert.ok(!source.includes('talentPlannerLink.hidden')&&!source.includes('payload.talentPlannerEnabled')&&!source.includes('talentPlannerEnabled&&'),'Refresh or fallback payload must never gate the released navigation');
// Legacy JSON fixture is normalized into the new source-backed shape only for UI unit tests.
const testClassIds={'Magier':8,'Jäger':3,'Druide':11};
const testStatEnums={
  Gesundheit:'HEALTH',Mana:'MANA','Stärke':'STRENGTH','Intelligenz':'INTELLECT','Beweglichkeit':'AGILITY','Ausdauer':'STAMINA',
  'Kritische Trefferchance':'CRITICALSTRIKE','Willenskraft':'SPIRIT','Waffen-DPS':'ATTACKDPS','Manaregeneration':'MANAREGEN',
  'Rüstung':'ARMOR','Angriffskraft':'ATTACKPOWER','Zaubermacht':'SPELLPOWER','Nahkampf-Krit':'MELEECRIT','Fernkampf-Krit':'RANGEDCRIT',
  'Zauber-Krit':'SPELLCRIT','Ausweichen':'DODGE','Parieren':'PARRY','Blocken':'BLOCK','Angriffsgeschwindigkeit':'ATTACKSPEED','Gegenstandsstufe':'ITEMLEVEL'
};
const testSlotTypes={
  Kopf:'HEAD',Hals:'NECK',Schultern:'SHOULDER',Rücken:'BACK',Brust:'CHEST',Hemd:'SHIRT',Wappenrock:'TABARD',Handgelenke:'WRIST',
  Hände:'HANDS',Taille:'WAIST',Beine:'LEGS',Füße:'FEET','Ring 1':'FINGER_1','Ring 2':'FINGER_2','Schmuck 1':'TRINKET_1','Schmuck 2':'TRINKET_2',
  Waffenhand:'MAIN_HAND',Nebenhand:'OFF_HAND',Distanzwaffe:'RANGED'
};
for(const c of data.characters){
  c.classId=testClassIds[c.class]||null;
  c.gameStringsVerified=true;c.gameStringsLocale='de_DE';
  c.statsDetails=Object.entries(c.stats||{}).filter(([name])=>testStatEnums[name]).map(([name,value])=>({enum:testStatEnums[name],name,value}));
  c.statsByEnum=Object.fromEntries(c.statsDetails.map(entry=>[entry.enum,entry.value]));
  c.statsFreshEnums=[...c.statsDetails.map(entry=>entry.enum)];
  for(const item of c.equipment||[])item.slotType=testSlotTypes[item.slot]||item.slotType;
}
const executableSource=source
  .replace("import {HUNTER_PET_RULEBOOK_VERSION,hunterPetFamily,hunterPetCombatProfile,hunterPetMechanics} from './hunter-pets.js';\n",'')
  .replace("import {reputationStages,reputationColors} from './reputation-data.js';\n",'')
  .replace("import {createTalentPlanner} from './talent-planner.js';\n",'')
  .replace("import {displayedTalentText} from './talent-text-quality.js';\n",'')
  .replace("import {resolvePersonalTalentState} from './talent-personal-state.js';\n",'');
const start=executableSource.indexOf('button.innerHTML=');
assert.ok(start>0,'App bootstrapping anchor exists');
const nodes=new Map();
const document={querySelector(selector){
  if(!nodes.has(selector))nodes.set(selector,{innerHTML:'',textContent:'',hidden:selector==='#compareView'||selector==='#workshopView',querySelectorAll:()=>[],querySelector:()=>null,addEventListener(){}});
  return nodes.get(selector);
}};
const window={addEventListener(){}};
const location={hash:''};
const ui=new Function('document','window','location','HUNTER_PET_RULEBOOK_VERSION','hunterPetFamily','hunterPetCombatProfile','hunterPetMechanics','reputationStages','reputationColors','createTalentPlanner','displayedTalentText','resolvePersonalTalentState',executableSource.slice(0,start)+'\nreturn {beginPayloadRequest,sharedVersionCheck,displayOrder,displayList,talentPanel,personalTalentRanks,talentNodeStatus,talentGraph,talentNodeDetail,setTalentCatalog:value=>{displayedTalentCatalog=value},compareGermanNames,sortNamedRecords,sortQuestRecords,questGroupStatus,characterPanelContent,highestKnownClassAbilities,professionKnowledgeForDisplay,cmpSectionRows,questsPanel,render,applyServerPayload,addonSyncState,addonPresence,instanceStatusPanel,recipeRows,professionRows,professionScale,sortProfessionsForDisplay,statsPanel,equipmentSlotOrder,getDisplayedData:()=>displayedData,experienceProgress,totalXpAtLevel,setActiveCharacterTab,hunterPetsPanel,hunterPetCombatPanel,characterTabsFor,classAbilitiesPanel,gameStatusPanel,reputationPanel,plannerState,plannerKnownCopper,plannerPrice,plannerPriceSource,plannerPriceTier,plannerPriceSourceLabel,plannerOffers,plannerCheapestKnownOffer,plannerRequestOfferSelection,plannerConfirmSwitch,plannerKeepSelection,plannerClearSelection,plannerSelectAllVisible,plannerSelectedActions,plannerSelectionHtml,plannerPriceWarningHtml,plannerSwitchHtml,plannerNpcHtml,workshopTreeHtml};')(document,window,location,HUNTER_PET_RULEBOOK_VERSION,hunterPetFamily,hunterPetCombatProfile,hunterPetMechanics,reputationStages,reputationColors,createTalentPlanner,displayedTalentText,resolvePersonalTalentState);

const addonPayloadQa={
  data:{generatedAt:'2026-11-24T12:22:51.000Z',characters:[{...data.characters[0],slug:'cole-dalton',name:'Cole Dalton'}]},
  addonSync:{'cole-dalton':{
    characterSlug:'cole-dalton',receivedAt:'2026-11-24T12:22:51.468Z',syncId:'qa-sync',
    addonVersion:'0.1.0-beta.1',transport:'dalton-local-bridge',build:'71037',
    currentLocation:{zone:'Die Insel Zephras',subZone:'Valanaar',x:.621,y:.734,bindLocation:'Valanaar'},
    visitedInstances:[],visitedInstanceCount:0,lockoutCount:0,lockouts:[],merchantObservationCount:12,trainerObservationCount:5
  }},
  dataVersion:{version:'data-v3|qa-addon-sync'}
};
const datedFallback={...addonPayloadQa,fallback:true,data:{...addonPayloadQa.data,generatedAt:'2099-01-01T00:00:00.000Z'}};
assert.equal(ui.applyServerPayload(datedFallback),true,'A bundled fallback may populate an empty page');
assert.equal(ui.applyServerPayload(addonPayloadQa,{force:true}),true,'Server payload with AddOn state is accepted');
assert.equal(ui.applyServerPayload(datedFallback,{force:true}),false,'A bundled fallback never displaces confirmed live data');
const addonRendered=nodes.get('#cards').innerHTML;
assert.ok(addonRendered.includes('Valanaar'),'Synced location data is rendered directly below the character activity');
assert.ok(addonRendered.includes('62.1 / 73.4'),'WoW map coordinates are shown in the familiar xx.x / yy.y format without percent signs');
assert.ok(!addonRendered.includes('direkte Bridge')&&!addonRendered.includes('Build 71037'),'Technical transport/build diagnostics are hidden from the player-facing game status');
assert.ok(!addonRendered.includes('Standort-Historie')&&!addonRendered.includes('Händler & Lehrer'),'Internal history and live-evidence counters stay out of the player-facing game status');
assert.ok(ui.characterPanelContent(addonPayloadQa.data.characters[0],'game',new Set()).includes('Instanzen &amp; Dungeons'),'Game tab is now the player-facing instances and dungeons area');

const classAbilityQa=ui.classAbilitiesPanel({
  knownClassAbilitiesVerified:true,
  knownClassAbilitiesCapturedAt:'2026-11-24T12:26:00.000Z',
  knownClassAbilities:[
    {id:5143,name:'Arkane Geschosse',rank:'Rang 1'},
    {id:1459,name:'Arkane Intelligenz',rank:'Rang 1'},
    {id:587,name:'Essen herbeizaubern',rank:'Rang 1'},
    {id:143,name:'Feuerball',rank:'Rang 2'},
    {id:2136,name:'Feuerschlag',rank:'Rang 1'},
    {id:116,name:'Frostblitz',rank:'Rang 1'},
    {id:205,name:'Frostblitz',rank:'Rang 2'},
    {id:122,name:'Frostnova',rank:'Rang 1'},
    {id:168,name:'Frostrüstung',rank:'Rang 1'},
    {id:7300,name:'Frostrüstung',rank:'Rang 2'},
    {id:118,name:'Verwandlung',rank:'Rang 1'},
    {id:5504,name:'Wasser herbeizaubern',rank:'Rang 1'},
    {id:5505,name:'Wasser herbeizaubern',rank:'Rang 2'}
  ]
});
assert.ok(classAbilityQa.includes('10 gelernte Fähigkeiten'),'13 gespeicherte Klassenränge werden auf 10 eindeutige Fähigkeiten verdichtet');
assert.ok(classAbilityQa.includes('Gelernte Fähigkeiten anzeigen · 10'),'Aufklappbereich zählt Fähigkeiten statt einzelner Ränge');
assert.equal((classAbilityQa.match(/<strong>Frostblitz<\/strong>/g)||[]).length,1,'Frostblitz erscheint nur einmal');
assert.match(classAbilityQa,/Frostblitz[\s\S]*?Rang 2/,'Frostblitz zeigt den höchsten gelernten Rang');
assert.equal((classAbilityQa.match(/<strong>Frostblitz<\/strong>/g)||[]).length,1,'Niedriger Frostblitz-Rang erzeugt keinen zweiten Listeneintrag');
assert.equal((classAbilityQa.match(/<strong>Frostrüstung<\/strong>/g)||[]).length,1,'Frostrüstung erscheint nur einmal');
assert.match(classAbilityQa,/Frostrüstung[\s\S]*?Rang 2/,'Frostrüstung zeigt Rang 2');
assert.equal((classAbilityQa.match(/<strong>Wasser herbeizaubern<\/strong>/g)||[]).length,1,'Wasser herbeizaubern erscheint nur einmal');
assert.match(classAbilityQa,/Wasser herbeizaubern[\s\S]*?Rang 2/,'Wasser herbeizaubern zeigt Rang 2');
assert.ok(!classAbilityQa.includes('gelernte Klassenränge'),'Alte Rang-Zählung wird nicht mehr angezeigt');

// Uniform 0–300 scale: current skill must not stretch to 100% at the old 75/150 cap.
const getSegments=html=>[...html.matchAll(/class="profession-segment (is-unlocked|is-locked)"><span class="profession-segment-fill" style="width:([0-9.]+)%"/g)]
  .map(m=>({state:m[1],width:Number(m[2])}));
const examples=[
  {current:37,max:75,widths:[49.33,0,0,0],unlocked:1},
  {current:75,max:75,widths:[100,0,0,0],unlocked:1},
  {current:75,max:150,widths:[100,0,0,0],unlocked:2},
  {current:99,max:150,widths:[100,32,0,0],unlocked:2},
  {current:170,max:225,widths:[100,100,26.67,0],unlocked:3},
  {current:240,max:300,widths:[100,100,100,20],unlocked:4},
  {current:0,max:75,widths:[0,0,0,0],unlocked:1},
  {current:300,max:300,widths:[100,100,100,100],unlocked:4}
];
for(const e of examples){
  const html=ui.professionRows([{name:'Angeln',current:e.current,max:e.max}]);
  const parts=getSegments(html);
  assert.equal(parts.length,4,'Exactly four skill segments for all ranks');
  assert.deepEqual(parts.map(p=>p.width),e.widths,'Precise fixed 75-point segments');
  assert.equal(parts.filter(p=>p.state==='is-unlocked').length,e.unlocked,'Cap must control unlocked segments');
  assert.equal((html.match(new RegExp('>'+e.current+'\\/'+e.max+'<','g'))||[]).length,1);
  assert.match(html,/aria-valuemax="300"/);
  assert.match(html,/role="progressbar"/);
}
for(const name of ['Bergbau','Kräuterkunde','Kürschnerei','Angeln','Alchemie','Kochkunst','Erste Hilfe']){
  const html=ui.professionRows([{name,current:25,max:75,iconUrl:'https://blob.example/profession.webp',knownRecipes:[{name:'Kenntnis',iconUrl:'https://blob.example/recipe.webp'}]}]);
  assert.ok(html.includes('Rezepte &amp; Fähigkeiten'),'Alle Berufe verwenden dieselbe Bezeichnung');
  assert.ok(html.includes('https://blob.example/profession.webp')&&html.includes('https://blob.example/recipe.webp'),'Original-Icons an Beruf und Kenntnis');
  assert.ok(!html.includes('Camping')&&!html.includes('Verhüttung &amp; Fähigkeiten'));
}
const invalid=ui.professionRows([{name:'Angeln',current:20,max:0}]);
assert.deepEqual(getSegments(invalid).map(x=>x.width),[0,0,0,0]);
assert.ok(!invalid.includes('Lehrling')&&!invalid.includes('Geselle')&&!invalid.includes('Experte')&&!invalid.includes('Fachmann'));
assert.ok(!ui.professionRows([{name:'<script>',current:1,max:2}]).includes('<script>'));
assert.equal((ui.professionScale().match(/<span>/g)||[]).length,4);
const redundantRecipe=ui.recipeRows([{
  name:'Manabrunnen',
  craftedItem:{name:'Manabrunnen'},
  craftedQuantity:{value:1},
  reagents:[{name:'Friedensblume',quantity:1},{name:'Leere Phiole',quantity:1}]
}]);
assert.ok(!redundantRecipe.includes('Erstellt:'),'Identical recipe and crafted-item names must not be repeated');
assert.ok(redundantRecipe.includes('Materialien: 1× Friedensblume · 1× Leere Phiole'),'Materials remain visible when redundant crafted-item text is hidden');

const transformedRecipe=ui.recipeRows([{
  name:'Kupfer verhütten',
  craftedItem:{name:'Kupferbarren'},
  craftedQuantity:{value:1},
  reagents:[{name:'Kupfererz',quantity:1}]
}]);
assert.ok(transformedRecipe.includes('Erstellt: <strong>Kupferbarren</strong>'),'Different crafted-item names remain visible');

const multiYieldRecipe=ui.recipeRows([{
  name:'Testprodukt',
  craftedItem:{name:'Testprodukt'},
  craftedQuantity:{value:2},
  reagents:[]
}]);
assert.ok(multiYieldRecipe.includes('Erstellt: <strong>Testprodukt × 2</strong>'),'A non-default crafted quantity remains visible even when names match');
const orderedNames=list=>ui.sortProfessionsForDisplay(list.map(name=>({name}))).map(x=>x.name);
assert.deepEqual(orderedNames(['Alchimie','Kräuterkunde','Kochkunst','Angeln','Erste Hilfe']),['Kräuterkunde','Alchimie','Angeln','Kochkunst','Erste Hilfe']);
assert.deepEqual(orderedNames(['Lederverarbeitung','Kürschnerei','Kochkunst','Angeln','Erste Hilfe']),['Kürschnerei','Lederverarbeitung','Angeln','Kochkunst','Erste Hilfe']);
assert.deepEqual(orderedNames(['Kürschnerei','Bergbau','Kochkunst','Angeln','Erste Hilfe']),['Kürschnerei','Bergbau','Angeln','Kochkunst','Erste Hilfe']);
const statDetails=[
  ['HEALTH','Gesundheit',202],['MANA','Mana',535],['STRENGTH','Stärke',18],['INTELLECT','Intelligenz',40],
  ['AGILITY','Beweglichkeit',26],['STAMINA','Ausdauer',23],['CRITICALSTRIKE','Kritische Trefferchance',5.0068],
  ['SPIRIT','Willenskraft',31],['ATTACKDPS','Waffen-DPS',5.081841],['MANAREGEN','Manaregeneration',38],
  ['ARMOR','Rüstung',99],['ATTACKPOWER','Angriffskraft',8],['SPELLPOWER','Zaubermacht',0],
  ['DODGE','Ausweichen',5.2468],['PARRY','Parieren',4.88],['BLOCK','Blocken',0],['ATTACKSPEED','Angriffsgeschwindigkeit',1.961]
].map(([enumKey,name,value])=>({enum:enumKey,name,value}));
const statQa=ui.statsPanel({slug:'qa',scrapeOk:true,statsVerified:true,statsFreshEnums:statDetails.map(x=>x.enum),statsDetails:statDetails});
const failedStats=ui.statsPanel({slug:'qa-failed',scrapeOk:false,statsVerified:true,statsFreshEnums:['ARMOR'],statsDetails:[{enum:'ARMOR',name:'Rüstung',value:100}]});
assert.ok(failedStats.includes('letzter Stand')&&failedStats.includes('100'));
const stalePet=hunterPetCombatProfile({scrapeOk:false,statsVerified:true,statsFreshEnums:['ARMOR','STAMINA','MELEECRIT','RANGEDCRIT'],statsByEnum:{ARMOR:100,STAMINA:20,MELEECRIT:4,RANGEDCRIT:6}});
assert.equal(stalePet.inherited.armor,null);assert.equal(stalePet.inherited.health,null);assert.equal(stalePet.inherited.crit,null);
assert.equal(hunterPetCombatProfile({scrapeOk:true,statsFreshEnums:['ARMOR'],statsByEnum:{ARMOR:null}}).inherited.armor,null);
assert.equal((statQa.match(/stat-tile stat-tile-main/g)||[]).length,10);
assert.equal((statQa.match(/stat-tile stat-tile-detail/g)||[]).length,7);
assert.ok(statQa.includes('5,0 %')&&statQa.includes('5,2 %')&&statQa.includes('4,9 %'));
assert.match(statQa,/Waffen-DPS[\s\S]*?>5,08</);
assert.match(statQa,/Manaregeneration[\s\S]*?>38</);
assert.match(statQa,/Angriffsgeschwindigkeit[\s\S]*?>1,96</);
assert.match(statQa,/Zaubermacht[\s\S]*?>0</);
assert.ok(!statQa.includes('Nahkampf-Krit'),'Unsourced stat labels are not invented');

const chuckyXp=ui.experienceProgress({level:10,experience:5143});
assert.ok(chuckyXp.includes('5.143 / 7.600 XP'),'Chucky XP is shown as progress within level 10');
assert.ok(!chuckyXp.includes('67,7 %'),'Visible XP percentage is deliberately omitted');
assert.ok(!chuckyXp.includes('Gesamt-XP'),'Cumulative XP thresholds are deliberately omitted');
assert.ok(chuckyXp.includes('Level 10')&&chuckyXp.includes('Level 11'),'Current and next level frame the bar');
assert.equal(ui.totalXpAtLevel(10),27600);
assert.equal(ui.totalXpAtLevel(11),35200);

const repQa={reputationsVerified:true,reputations:[
  {id:72,name:'Stormwind',standing:{tier:4,name:'Freundlich',value:100,max:6000}},
  {id:47,name:'Ironforge',standing:{tier:3,name:'Neutral',value:2000,max:3000}},
  {id:609,name:'Zirkel des Cenarius',standing:{tier:2,name:'Unfreundlich',value:1200,max:3000}}
]};
ui.render({generatedAt:'2026-11-21T12:00:00.000Z',characters:[{...data.characters[0],slug:'rep-qa',name:'Rep QA',reputations:repQa.reputations,reputationsVerified:true}]},{
  reputationCatalog:{build:'1.60.1.70959',expected:54,records:{
    '72':{id:'72',slug:'stormwind',crestKind:'specific',media:{crestSourceUrl:'https://warcraft.wiki.gg/images/Stormwind.png'}},
    '47':{id:'47',slug:'ironforge',crestKind:'specific',media:{crestSourceUrl:'https://warcraft.wiki.gg/images/Ironforge.png'}},
    'slug:stormwind':{id:'slug:stormwind',slug:'stormwind',crestKind:'specific',media:{
      crestSourceUrl:'https://warcraft.wiki.gg/images/Stormwind.png',
      crestStoredUrl:'https://qa.public.blob.vercel-storage.com/media/faction/shared/stormwind.png'
    }}
  }}
});
const repHtml=ui.characterPanelContent(repQa,'reputation',new Set());
assert.ok(repHtml.includes('reputation-standing" style="--rep-color:#00991A'),'Friendly status uses canonical Blizzard green');
assert.ok(repHtml.includes('reputation-standing" style="--rep-color:#E6B300'),'Neutral status uses canonical Blizzard yellow');
assert.ok(repHtml.includes('reputation-standing" style="--rep-color:#BF4500'),'Unfriendly status uses canonical Blizzard orange');
assert.ok(repHtml.includes('https://qa.public.blob.vercel-storage.com/media/faction/shared/stormwind.png'),'Archived master crest is preferred for observed Blizzard IDs');
assert.equal((repHtml.match(/class="reputation-segment /g)||[]).length,24,'Three reputation rows retain eight segments each');
assert.ok(repHtml.includes('is-current" style="--rep-color:#00991A'),'Current reputation segment is explicitly marked');
assert.ok(repHtml.includes('style="--rep-color:#CC4D38;--rep-light:#E07A68;--rep-dark:#7D2D21"'),'Hostile stages use canonical Blizzard red');
assert.ok(css.includes('.reputation-crest{'),'Faction crest styling exists');
assert.ok(css.includes('.reputation-segment.is-current{'),'Current reputation segment gets a visible outline');

ui.render(data);
assert.ok(nodes.get('#cards').innerHTML.includes('Zuletzt im Spiel: von Blizzard nicht angegeben'),
  'Do not invent a login timestamp from the periodic data refresh or scrape time');
const loginData=structuredClone(data);
const loginCole=loginData.characters.find(c=>c.slug==='cole-dalton');
loginCole.lastLoginAt='2026-11-20T10:11:12.000Z';
loginCole.gameStringsVerified=true;
loginCole.gameStringsLocale='de_DE';
loginCole.faction='Allianz';
loginCole.ruleset={id:1,name:'PvP'};
ui.render(loginData);
assert.ok(nodes.get('#cards').innerHTML.includes('Zuletzt im Spiel: <strong>20.11.26, 11:11</strong>'),
  'Display the genuine official Blizzard API last-login time in German local time');
assert.ok(nodes.get('#cards').innerHTML.includes('Allianz · EU-PvP'),
  'Faction and ruleset are rendered from API-backed character metadata');

const petData=structuredClone(data);
const petDolly=petData.characters.find(c=>c.slug==='dolly-dalton');
petDolly.classId=3;
petDolly.hunterPetsVerified=true;
petDolly.hunterPetsCheckedAt='2026-11-21T09:32:58.000Z';
petDolly.hunterPets={
  active:[{
    name:'Slydris',level:6,active:true,summoned:true,slot:0,
    family:{id:319,name:'Fuchs',enum:'FOX',slug:'fox'},
    iconUrl:'https://render.worldofwarcraft.com/forever-eu/icons/56/458223.jpg',
    imageUrl:'https://render.worldofwarcraft.com/forever-eu/npcs/zoom/creature-display-139280.jpg'
  }],
  stable:[{name:'Lobo',level:5,active:false,slot:1,family:{id:1,name:'Wolf',enum:'WOLF',slug:'wolf'},iconUrl:'https://render.worldofwarcraft.com/forever-eu/icons/56/132203.jpg'}]
};
petDolly.statsByEnum={...(petDolly.statsByEnum||{}),STAMINA:30,ARMOR:256,CRITICALSTRIKE:5.0689,ATTACKPOWER:63,HEALTH:500};
petDolly.statsFreshEnums=['STAMINA','ARMOR','CRITICALSTRIKE','ATTACKPOWER','HEALTH'];
petDolly.statsDetails=[
  {enum:'STAMINA',name:'Ausdauer',value:30},{enum:'ARMOR',name:'Rüstung',value:256},
  {enum:'CRITICALSTRIKE',name:'Kritische Trefferchance',value:5.0689},{enum:'ATTACKPOWER',name:'Angriffskraft',value:63},
  {enum:'HEALTH',name:'Gesundheit',value:500}
];
petDolly.talentDetailsVerified=true;
petDolly.talentDetails=[{
  id:50,name:'Tierherrschaft',spentPoints:1,talents:[{
    id:134438,name:'Belastbarkeit-Ausbildung',rank:1,spellId:19583,
    description:'Erhöht die Gesundheit und Rüstung Eurer Begleiter um 3%.'
  }]
}];

const verifiedPetCatalog={
  fox:{
    slug:'fox',name:'Fuchs',build:'1.60.1.70959',locale:'de-DE',
    source:'ForeverDB deutsche Forever-Clientextraktion',
    abilities:[
      {id:17253,name:'Beißen Rang 1',requiredLevel:1,description:'Den Feind beißen und ihm 7 bis 9 Punkt(e) Schaden zufügen.'},
      {id:17255,name:'Beißen Rang 2',requiredLevel:8,description:'Den Feind beißen und ihm 16 bis 18 Punkt(e) Schaden zufügen.'},
      {id:17256,name:'Beißen Rang 3',requiredLevel:16,description:'Den Feind beißen und ihm 24 bis 28 Punkt(e) Schaden zufügen.'},
      {id:1310612,name:'Tanz des Täuschers Rang 1',requiredLevel:20,description:'Erhöht die Ausweichchance Eures Begleiters 12 Sek. lang um 50%.'},
      {id:17257,name:'Beißen Rang 4',requiredLevel:24,description:'Den Feind beißen und ihm 31 bis 37 Punkt(e) Schaden zufügen.'},
      {id:23099,name:'Spurt Rang 1',requiredLevel:30,description:'Erhöht das Bewegungstempo um 40% für 15 Sek..'},
      {id:17258,name:'Beißen Rang 5',requiredLevel:32},
      {id:17259,name:'Beißen Rang 6',requiredLevel:40},
      {id:23109,name:'Spurt Rang 2',requiredLevel:40},
      {id:17260,name:'Beißen Rang 7',requiredLevel:48},
      {id:23110,name:'Spurt Rang 3',requiredLevel:50},
      {id:17261,name:'Beißen Rang 8',requiredLevel:56}
    ]
  }
};
const verifiedPetRules={
  rulebookVersion:HUNTER_PET_RULEBOOK_VERSION,checkedAt:'2026-11-22T04:07:00.000Z',overall:'verified',
  rules:{
    'fox.family.profile':{status:'verified',version:3,evidence:'client',evidenceLabel:'Clientdaten',evidenceNote:'Clientdaten'},
    'fox.training':{status:'verified',version:3,evidence:'client',evidenceLabel:'Clientdaten',evidenceNote:'Clientdaten'},
    'pet.scaling':{status:'verified',version:4,evidence:'reference_model',evidenceLabel:'Referenzmodell',evidenceNote:'Serverkoeffizient nicht direkt veröffentlicht'},
    'pet.scaling.health':{status:'verified',version:1,evidence:'reference_model'},
    'pet.scaling.armor':{status:'verified',version:1,evidence:'reference_model'},
    'pet.scaling.ap':{status:'verified',version:1,evidence:'reference_model'},
    'pet.scaling.crit':{status:'verified',version:2,evidence:'reference_model'},
    'pet.crit.inheritance':{status:'verified',version:1,evidence:'official',evidenceLabel:'Offiziell',evidenceNote:'Höherer Nah-/Fernkampf-Kritwert als Quelle'},
    'pet.autoswing.crit':{status:'verified',version:1,evidence:'measured',evidenceLabel:'Gemessen',evidenceNote:'White-Swing-Abweichung kontrolliert gemessen'},
    'pet.expertise':{status:'verified',version:1,evidence:'official',evidenceLabel:'Offiziell',evidenceNote:'Pets profitieren von Expertise; kein numerischer Faktor'},
    'pet.focus':{status:'verified',version:3,evidence:'client',evidenceLabel:'Clientdaten',evidenceNote:'Clientdaten'},
    'pet.hit.source':{status:'verified'},'pet.autoswing.damage':{status:'verified'},'pet.mend':{status:'verified'},
    'pet.health.global':{status:'verified',version:2,evidence:'official',evidenceLabel:'Offiziell',evidenceNote:'Blizzard-Hotfix'}
  },
  history:[
    {at:'2026-11-22T04:07:00.000Z',type:'rulebook_version',fromRulebookVersion:'2026.11.22.1',toRulebookVersion:'2026.11.22.2'},
    {at:'2026-11-22T04:07:00.000Z',type:'rule_state',ruleId:'pet.scaling',label:'Jägerbegleiter-Skalierungskoeffizienten',fromStatus:'verified',toStatus:'verified',fromEvidence:'reference_model',toEvidence:'reference_model'}
  ]
};
ui.render(petData,{petRules:verifiedPetRules,petCatalog:verifiedPetCatalog});
const petPanel=ui.hunterPetsPanel(petDolly);
assert.ok(petPanel.includes('Slydris')&&petPanel.includes('Fuchs')&&petPanel.includes('Stufe 6'),'Live pet identity is rendered');
assert.ok(petPanel.includes('5 Stufen')&&petPanel.includes('hinter Dolly'),'Pet-to-hunter level gap is explained');
assert.ok(petPanel.includes('Schaden')&&petPanel.includes('±0 %')&&petPanel.includes('+5 %'),'Fox family modifiers are shown');





assert.ok(petPanel.includes('Lobo')&&petPanel.includes('Weitere gezähmte Begleiter · 1'),'Stable pets are rendered separately');
assert.ok(petPanel.includes('JETZT ERLERNBAR')&&petPanel.includes('Beißen Rang 1')&&petPanel.includes('Jetzt erlernbar'),'Current learnable rank is immediately visible');
assert.ok(petPanel.includes('ALS NÄCHSTES')&&petPanel.includes('Beißen Rang 2')&&petPanel.includes('Ab Stufe 8 · noch 2 Stufen'),'The very next rank is highlighted separately');
assert.ok(petPanel.includes('Spätere Fähigkeiten und Ränge')&&petPanel.includes('Tanz des Täuschers Rang 1')&&petPanel.includes('Spurt Rang 1'),'Later progression remains accessible without competing with the next unlock');
assert.ok(petPanel.includes('class="details pet-training-later"'),'Later pet progression reuses the dashboard details/summary component');
assert.ok(petPanel.includes('class="stat-tile stat-tile-detail pet-family-stat"'),'Pet family values reuse the character stat-tile component');
assert.ok(petPanel.includes('class="stat-tile pet-training-card is-now"')&&petPanel.includes('class="stat-tile pet-training-card is-next"'),'Current and next pet abilities use dashboard stat-card styling');
assert.ok(!petPanel.includes('pet-training-label'),'Pet status labels no longer float outside their cards');
assert.ok(!petPanel.includes('deutsche Clientdaten')&&!petPanel.includes('Referenzmodell')&&!petPanel.includes('Clientdaten'),'Technical source/evidence jargon is hidden from normal player view');
assert.ok(!petPanel.includes('noch nicht aus der Pet-Datenquelle angebunden'),'No unfinished database placeholder is exposed to users');
const combat=ui.hunterPetCombatPanel(petDolly,petDolly.hunterPets.active[0]);
assert.ok(combat.includes('Gesundheit aus Ausdauer')&&!combat.includes('>+60<')&&!combat.includes('>+75<'),'No absolute inherited health from a relative change');
assert.ok(combat.includes('Rüstung aus Dolly')&&combat.includes('>+76,8<'),'30% of 256 Armor is shown as 76.8 before server rounding');
assert.ok(combat.includes('Krit-Vererbung')&&combat.includes('100 % des höheren Nah-/Fernkampf-Kritwerts')&&combat.includes('Getrennte Ausgangswerte sind online noch nicht verfügbar.'),'Reviewed rule is visible without inventing personal crit');
const separateCrit=structuredClone(petDolly);
separateCrit.statsByEnum={...separateCrit.statsByEnum,MELEECRIT:4.5,RANGEDCRIT:7.25};
separateCrit.statsFreshEnums=[...separateCrit.statsFreshEnums,'MELEECRIT','RANGEDCRIT'];
assert.equal(hunterPetCombatProfile(separateCrit).inherited.crit.value,7.25);
assert.ok(ui.hunterPetCombatPanel(separateCrit,separateCrit.hunterPets.active[0]).includes('+7,25 %-Pkt.'));
separateCrit.statsByEnum.MELEECRIT=8;
assert.equal(hunterPetCombatProfile(separateCrit).inherited.crit.value,8);
separateCrit.statsByEnum.RANGEDCRIT=null;
assert.equal(hunterPetCombatProfile(separateCrit).inherited.crit,null);
separateCrit.statsByEnum.RANGEDCRIT=7.25;
separateCrit.statsFreshEnums=separateCrit.statsFreshEnums.filter(x=>x!=='MELEECRIT');
assert.equal(hunterPetCombatProfile(separateCrit).inherited.crit,null);
assert.ok(!combat.includes('Kritische Trefferchance aus Dolly'),'Inherited crit must not be presented as the effective pet crit chance');
assert.ok(combat.includes('tatsächliche Krit-Chance der Autoangriffe'),'Autoattack crit remains semantically separate from inherited crit');
assert.ok(combat.includes('Grundgesundheit')&&combat.includes('>+25 %<')&&!combat.includes('>115 %<'));
assert.ok(combat.includes('Fernkampf-Trefferchance')&&combat.includes('Tier heilen')&&combat.includes('−20 %'));
const otherHunter=ui.hunterPetCombatPanel({...petDolly,name:'Mira'},petDolly.hunterPets.active[0]);
assert.ok(otherHunter.includes('Rüstung aus Mira')&&!otherHunter.includes('Dolly'));
assert.ok(combat.includes('Belastbarkeit-Ausbildung')&&combat.includes('>Rang 1<')&&combat.includes('um 3%'),'Live Endurance Training rank is shown from Blizzard talent data');
assert.ok(combat.includes('Maximaler Fokus')&&combat.includes('Die Kapazität wird noch geprüft.')&&!combat.includes('>150<')&&!combat.includes('15 Sek.'),'Conflicting maximum focus is not shown as a fact');
assert.ok(combat.includes('Fokusregeneration')&&combat.includes('>+10/Sek.<'),'Verified continuous Focus regeneration is shown');
assert.ok(combat.includes('Angriffskraft aus Dolly')&&combat.includes('Nahkampf-/Fernkampf-Angriffskraft'),'AP inheritance remains blocked without an unambiguous highest AP source');
assert.ok(!combat.includes('Referenzmodell')&&!combat.includes('Clientdaten')&&!combat.includes('Offiziell'),'Combat panel does not expose technical evidence categories');
assert.ok(combat.includes('Warum fehlen Gesamtleben, Gesamtrüstung und DPS?'),'Combat panel explains the strict calculation boundary');
assert.ok(combat.includes('Trefferchance und Expertise')&&combat.includes('Autoangriffe'),'Hit, expertise and white-swing crit stay outside unsupported total calculations');
const derived=hunterPetCombatProfile(petDolly);
assert.equal(derived.inherited.health,null);
assert.equal(derived.inherited.healthScaling.increasePercent,25);
assert.equal(derived.inherited.armor.value,76.8);
assert.equal(derived.inherited.crit,null,'The single Armory crit enum is not a verified higher melee/ranged input');
assert.equal(derived.focus.maximum,null);
assert.equal(derived.focus.regenPerSecond,10);
assert.equal(derived.enduranceTraining.rank,1);

ui.render(petData,{petRules:verifiedPetRules,petCatalog:verifiedPetCatalog});
const petCards=nodes.get('#cards').innerHTML+ui.characterPanelContent(petDolly,'pets',new Set());
assert.ok(!petCards.includes('Quellenstand aktuell'),'Normal player view hides technical source status');
assert.ok(!petCards.includes('Referenzmodell')&&!petCards.includes('Clientdaten')&&!petCards.includes('Offiziell')&&!petCards.includes('Regelstatus-Protokoll'),'Normal player view hides evidence and rule-history jargon');
const blockedRules=structuredClone(verifiedPetRules);
blockedRules.overall='review_required';
blockedRules.rules['fox.family.profile'].status='review_required';
blockedRules.rules['fox.training'].status='review_required';
blockedRules.rules['pet.scaling'].status='review_required';
for(const id of ['pet.scaling.health','pet.scaling.armor','pet.scaling.ap','pet.scaling.crit'])blockedRules.rules[id].status='review_required';
blockedRules.rules['pet.crit.inheritance'].status='review_required';
blockedRules.rules['pet.autoswing.crit'].status='review_required';
blockedRules.rules['pet.expertise'].status='review_required';
blockedRules.rules['pet.focus'].status='review_required';
for(const id of ['pet.hit.source','pet.autoswing.damage','pet.mend'])blockedRules.rules[id].status='review_required';
blockedRules.rules['pet.health.global'].status='review_required';
ui.render(petData,{petRules:blockedRules,petCatalog:verifiedPetCatalog});
const blockedPetPanel=ui.hunterPetsPanel(petDolly);
assert.ok(blockedPetPanel.includes('Einige Begleiterwerte werden gerade geprüft'),'A detected rule change is shown in player-friendly language');
assert.ok(blockedPetPanel.includes('Familienprofil vorübergehend nicht verfügbar'),'Family values fail closed when their rule changes');
assert.ok(blockedPetPanel.includes('Ausbildungsdaten vorübergehend nicht verfügbar'),'Training values fail closed when their rule changes');
assert.ok(blockedPetPanel.includes('Slydris')&&blockedPetPanel.includes('Stufe 6'),'Blizzard live identity stays visible even when rules are blocked');
assert.ok(!blockedPetPanel.includes('<small>Schaden</small>'),'Blocked rule-derived family numbers are not rendered');
assert.ok(!blockedPetPanel.includes('Gesundheit aus Ausdauer'),'Blocked scaling rule hides inherited calculations');
assert.ok(!blockedPetPanel.includes('Grundgesundheit'),'Blocked health rule hides the global health factor');
assert.ok(!blockedPetPanel.includes('Tier heilen')&&!blockedPetPanel.includes('Fernkampf-Trefferchance')&&!blockedPetPanel.includes('−20 %'));
assert.ok(!blockedPetPanel.includes('Maximaler Fokus'),'Blocked focus rule hides focus mechanics');
const critSourceBlocked=structuredClone(verifiedPetRules);
critSourceBlocked.overall='review_required';
critSourceBlocked.rules['pet.crit.inheritance'].status='review_required';
ui.render(petData,{petRules:critSourceBlocked,petCatalog:verifiedPetCatalog});
const critBlockedPanel=ui.hunterPetCombatPanel(petDolly,petDolly.hunterPets.active[0]);
assert.ok(critBlockedPanel.includes('Gesundheit aus Ausdauer')&&critBlockedPanel.includes('Rüstung aus Dolly'),'Independent scaling contributions remain visible when only the official crit-source rule is blocked');
assert.ok(!critBlockedPanel.includes('Krit-Vererbung'),'Crit component fails closed independently when its official source rule is blocked');

const armorOnlyBlocked=structuredClone(verifiedPetRules);
armorOnlyBlocked.overall='review_required';
armorOnlyBlocked.rules['pet.scaling.armor'].status='review_required';
ui.render(petData,{petRules:armorOnlyBlocked,petCatalog:verifiedPetCatalog});
const armorOnlyPanel=ui.hunterPetCombatPanel(petDolly,petDolly.hunterPets.active[0]);
assert.ok(armorOnlyPanel.includes('Gesundheit aus Ausdauer')&&!armorOnlyPanel.includes('Rüstung aus Dolly'),'Independent health remains visible when armor is blocked');

const staleRuleVersion=structuredClone(verifiedPetRules);
staleRuleVersion.rulebookVersion='2026.11.21.3';
ui.render(petData,{petRules:staleRuleVersion,petCatalog:verifiedPetCatalog});
const staleVersionPanel=ui.hunterPetsPanel(petDolly);
assert.ok(staleVersionPanel.includes('Einige Begleiterwerte sind vorübergehend nicht verfügbar'),'A stale rulebook version is never trusted by the new frontend');
assert.ok(!staleVersionPanel.includes('Gesundheit aus Ausdauer'),'New calculations remain hidden until the matching rulebook version is verified');
ui.render(petData,{petRules:verifiedPetRules,petCatalog:verifiedPetCatalog});

ui.render(petData,{petRules:verifiedPetRules,petCatalog:verifiedPetCatalog});
assert.equal((petCards.match(/>Begleiter<\/button>/g)||[]).length,1,'Only the hunter gets a companion tab');
assert.ok(ui.characterTabsFor(petDolly).some(tab=>tab.id==='pets'),'Hunter tab model includes companions');
assert.ok(!ui.characterTabsFor(petData.characters.find(c=>c.slug==='cole-dalton')).some(tab=>tab.id==='pets'),'Non-hunters do not get a companion tab');

const questData=structuredClone(data);
const questBySlug=new Map(questData.characters.map(character=>[character.slug,character]));
for(const character of questData.characters){
  character.activeQuests=[];
  character.completedQuestIds=[];
  character.questsVerified=true;
  character.completedQuestsVerified=true;
}
questBySlug.get('cole-dalton').activeQuests=[
  {id:1001,name:'Gemeinsam für alle'},
  {id:1002,name:'Gemeinsam für drei'},
  {id:1003,name:'Gemeinsam für zwei'},
  {id:1004,name:'Nur für Cole'}
];
questBySlug.get('chucky-dalton').activeQuests=[
  {id:1001,name:'Gemeinsam für alle'},
  {id:1002,name:'Gemeinsam für drei'},
  {id:1003,name:'Gemeinsam für zwei'}
];
questBySlug.get('dolly-dalton').activeQuests=[
  {id:1001,name:'Gemeinsam für alle'},
  {id:1002,name:'Gemeinsam für drei'}
];
questBySlug.get('viola-dalton').activeQuests=[{id:1001,name:'Gemeinsam für alle'}];
questBySlug.get('dolly-dalton').completedQuestIds=[1003];
questBySlug.get('viola-dalton').completedQuestIds=[1003,1004];
ui.render(questData,{questCatalog:{1001:{id:1001,title:'Gemeinsam für alle',description:'Erledige die gemeinsame Aufgabe.',area:'Testgebiet',minimumLevel:10}}});
const coleArea=ui.characterPanelContent(questBySlug.get('cole-dalton'),'quests',new Set());
const q1=coleArea.indexOf('Gemeinsam für alle');
const q2=coleArea.indexOf('Gemeinsam für drei');
const q3=coleArea.indexOf('Gemeinsam für zwei');
const q4=coleArea.indexOf('Nur für Cole');
assert.ok(q1>=0&&q1<q2&&q2<q3&&q3<q4,'Quests werden bei jedem Rendern gruppenweit 4/4 → 3/4 → 2/4 → 1/4 sortiert');
assert.ok(coleArea.includes('Auch offen: Chucky · Dolly · Viola'),'Gemeinsame Quest nennt alle anderen offenen Daltons');
assert.ok(coleArea.includes('Auch offen: Chucky'),'2/4-Quest nennt den anderen offenen Dalton');
assert.ok(coleArea.includes('Bereits abgeschlossen: Dolly · Viola'),'Questvergleich nennt andere Daltons, die die Quest bereits abgeschlossen haben');
assert.ok(coleArea.includes('Bereits abgeschlossen: Viola'),'Individuelle offene Quest kann einen bereits fertigen Dalton nennen');
assert.ok(!coleArea.includes('Auch offen: Cole'),'Aktueller Charakter wird in der Auch-offen-Liste nicht wiederholt');
assert.ok(!coleArea.includes('Bereits abgeschlossen: Cole'),'Aktueller Charakter wird in der Abschlussliste nicht wiederholt');
assert.ok(coleArea.includes('Beschreibung & Gebiet'),'Questdetails sind innerhalb des Quest-Reiters aufklappbar');
assert.ok(coleArea.includes('Erledige die gemeinsame Aufgabe.'),'Zentraler Quest-Katalog liefert die Blizzard-Beschreibung in die Anzeige');
assert.ok(coleArea.includes('Testgebiet'),'Questgebiet wird aus dem zentralen Katalog angezeigt');
ui.render(data);
// The hero illustration remains unchanged, including its static colour overlay.
// Character renders belong exclusively to the profile cards below the banner.
assert.ok(read('index.html').includes('<div id="heroCast" class="hero-cast" aria-hidden="true"></div>'),
  'Preserve the static hero layer and its colour treatment');
assert.ok(css.includes('.hero-cast::after{'),'Preserve the original hero overlay');
assert.equal(nodes.get('#heroCast')?.innerHTML??'', '', 'Hero must not contain dynamic character images');
assert.ok(!source.includes('hero-figure'), 'No character renders may be injected into the hero');
const cards=nodes.get('#cards').innerHTML;
const panelSet=(characters,id)=>characters.map(c=>ui.characterPanelContent(c,id,new Set())).join('');
const professionsMarkup=panelSet(data.characters,'professions');
const equipmentMarkup=panelSet(data.characters,'equipment');
assert.equal((professionsMarkup.match(/class="profession"/g)||[]).length,data.characters.reduce((n,c)=>n+c.professions.length,0));
const testMainStatEnums=new Set(['HEALTH','MANA','STRENGTH','INTELLECT','AGILITY','STAMINA','CRITICALSTRIKE','SPIRIT','ATTACKDPS','MANAREGEN']);
const expectedMainStats=data.characters.reduce((n,c)=>n+(c.statsDetails||[]).filter(entry=>testMainStatEnums.has(entry.enum)).length,0);
const expectedDetailStats=data.characters.reduce((n,c)=>n+(c.statsDetails||[]).filter(entry=>!testMainStatEnums.has(entry.enum)).length,0);
assert.equal((cards.match(/class="stat-tile stat-tile-main"/g)||[]).length,expectedMainStats);
assert.equal((cards.match(/class="stat-tile stat-tile-detail"/g)||[]).length,expectedDetailStats);
assert.equal((professionsMarkup.match(/class="profession-rank"/g)||[]).length,0,'No manually translated profession rank is rendered');
assert.ok(css.includes('.roster-title{flex:1 1 auto;min-width:0}'),'Shared roster title can shrink on narrow screens');
assert.ok(css.includes('#compareContent{min-width:0;max-width:100%}'),'Comparison content is constrained to the viewport');
assert.ok(css.includes('.compare-scroll{width:100%;min-width:0;max-width:100%;overflow-x:auto'),'Only the comparison table scroller may overflow horizontally');
assert.ok(css.includes('.roster-rule{display:none}'),'Decorative roster rules are removed on narrow screens');
assert.equal((professionsMarkup.match(/class="profession-scale"/g)||[]).length,4,'Every character shows a shared 300-point reference');
assert.equal((professionsMarkup.match(/class="profession-overlay"/g)||[]).length,20,'One visible fraction in each bar');
assert.deepEqual(
  ui.characterTabsFor({slug:'mage-test',classId:8,class:'Magier'}).map(tab=>tab.id),
  ['stats','equipment','talents','abilities','professions','reputation','quests','game'],
  'Character tabs follow the fixed character → build → abilities → progression → world order'
);
assert.deepEqual(
  ui.characterTabsFor({slug:'dolly-test',classId:3,class:'Jägerin'}).map(tab=>tab.id),
  ['stats','equipment','talents','abilities','pets','professions','reputation','quests','game'],
  'Hunter companion tab sits directly after class abilities in the same fixed information architecture'
);
assert.ok(ui.characterTabsFor({slug:'mage-test',classId:8,class:'Magier'}).some(tab=>tab.id==='game'&&tab.label==='Instanzen & Dungeons'),
  'Every character gets the Instanzen & Dungeons tab');
const spellbookOpen=ui.classAbilitiesPanel({slug:'cole-dalton',name:'Cole Dalton',knownClassAbilitiesVerified:false,knownClassAbilities:[]});
assert.ok(spellbookOpen.includes('WoW-Forever-AddOn erforderlich'));
assert.ok(spellbookOpen.includes('CurseForge')&&spellbookOpen.includes('/reload')&&spellbookOpen.includes('Verbindung der Gruppe oder deine eigene Bridge'));
assert.ok(!spellbookOpen.includes('/dalton')&&!spellbookOpen.includes('Spellbook übernehmen'),'Dashboard darf keinen manuellen Spellbook-Code mehr verlangen');
const gameStatusMissing=ui.gameStatusPanel({slug:'chucky-dalton',name:'Chucky Dalton',classId:11});
assert.ok(gameStatusMissing.includes('WoW-Forever-AddOn erforderlich')&&gameStatusMissing.includes('CurseForge'),'Instanzbereich erklärt vor dem ersten Sync die AddOn-Voraussetzung');
const presence=ui.addonPresence({slug:'cole-dalton',name:'Cole Dalton'},{
  characterSlug:'cole-dalton',receivedAt:'2026-11-24T09:30:00.000Z',
  currentLocation:{zone:'Die Insel Zephras',subZone:'Valanaar',x:.621,y:.734,bindLocation:'Valanaar'},
  merchantNpcCount:6,trainerNpcCount:2
});
assert.ok(presence.includes('Ruhestein')&&presence.includes('Valanaar')&&presence.includes('62.1 / 73.4'),'Ruhestein und letzter Standort stehen direkt bei der Charakteraktivität');
assert.ok(presence.includes('Entdeckte NPCs')&&presence.includes('6 Händler · 2 Lehrer'),'Eindeutige Händler- und Lehrer-NPCs werden kompakt beim Standort angezeigt');
const incompletePresence={characterSlug:'cole-dalton',receivedAt:'2026-11-24T09:30:00.000Z',currentLocation:{zone:'Valanaar',x:null,y:null},merchantNpcCount:null,trainerNpcCount:null};
assert.doesNotMatch(ui.addonPresence({slug:'cole-dalton'},incompletePresence),/0\.0 \/ 0\.0|0 Händler|0 Lehrer/);
assert.equal(ui.addonPresence({slug:'other-dalton'},incompletePresence),'','A confirmation belongs to its own character');
assert.equal(ui.addonPresence({slug:'cole-dalton'},{...incompletePresence,receivedAt:'unbekannt'}),'','An invalid timestamp cannot confirm a sync');
assert.equal(ui.addonPresence({slug:'cole-dalton'},{...incompletePresence,pending:true}),'','Pending detail is never published in the character card');
const gameStatusSynced=ui.gameStatusPanel({slug:'cole-dalton',name:'Cole Dalton',classId:8},{
  characterSlug:'cole-dalton',receivedAt:'2026-11-24T09:30:00.000Z',
  visitedInstances:[
    {name:'Die Tiefenmine',instanceType:'party',instanceID:321,difficultyID:1,difficultyName:'Normal',lastSeenAt:'2026-11-23T20:00:00.000Z'},
    {name:'Der alte Raid',instanceType:'raid',instanceID:654,difficultyID:1,difficultyName:'Normal',lastSeenAt:'2026-11-22T20:00:00.000Z'}
  ],
  lockouts:[
    {name:'Die Tiefenmine',instanceID:321,difficultyID:1,difficultyName:'Normal',resetAt:'2026-11-25T09:30:00.000Z',locked:true,numEncounters:4,encounterProgress:4},
    {name:'Offene Höhlen',instanceID:999,difficultyID:1,difficultyName:'Normal',locked:true,numEncounters:5,encounterProgress:2}
  ]
});
assert.ok(gameStatusSynced.includes('Instanzen &amp; Dungeons')&&gameStatusSynced.includes('3 erfasst'),'Instanzbereich zählt eindeutige besuchte oder aktuell gebundene Instanzen');
assert.ok(gameStatusSynced.includes('Die Tiefenmine')&&gameStatusSynced.includes('Abgeschlossen'),'Vollständiger Bossfortschritt wird als abgeschlossen bezeichnet');
assert.ok(gameStatusSynced.includes('Offene Höhlen')&&gameStatusSynced.includes('2/5 Bosse'),'Teilfortschritt bleibt sichtbar');
assert.ok(gameStatusSynced.includes('Der alte Raid')&&gameStatusSynced.includes('Besucht'),'Historisch erkannte Instanz ohne aktuellen Fortschritt wird nur als besucht bezeichnet');
assert.ok(!gameStatusSynced.includes('Ruhestein')&&!gameStatusSynced.includes('Letzter Standort'),'Standortdaten sind nicht mehr Teil des Instanz-Reiters');
assert.ok(!gameStatusSynced.includes('Lockouts'),'Technische Lockout-Terminologie wird nicht angezeigt');
assert.doesNotMatch(gameStatusSynced,/aktuell als abgeschlossen|Bindung endet am/,'Historical or undated lockouts are not confirmed current');
const future=new Date(Date.now()+60*60*1000).toISOString();
const liveLockouts={...incompletePresence,lockouts:[
  {name:'Gebundene Testinstanz',locked:true,resetAt:future,numEncounters:4,encounterProgress:4},
  {name:'Testinstanz ohne Bindung',locked:false,resetAt:future,numEncounters:5,encounterProgress:null},
  {name:'Verlängerte Testinstanz',extended:true,resetAt:future,numEncounters:5,encounterProgress:9}
]};
const gameStatusLive=ui.gameStatusPanel({slug:'cole-dalton'},liveLockouts);
assert.match(gameStatusLive,/1 aktuell als abgeschlossen bestätigt/);
assert.equal((gameStatusLive.match(/Bindung endet am/g)||[]).length,2);
assert.doesNotMatch(gameStatusLive,/0\/5 Bosse|9\/5 Bosse/,'Missing and impossible progress must remain unknown');
const gameStatusPending=ui.gameStatusPanel({slug:'cole-dalton'},{...liveLockouts,pending:true});
assert.match(gameStatusPending,/Synchronisation wird noch abgeschlossen/);
assert.doesNotMatch(gameStatusPending,/Gebundene Testinstanz|CurseForge/);

const spellbookVerified=ui.classAbilitiesPanel({
  slug:'cole-dalton',name:'Cole Dalton',knownClassAbilitiesVerified:true,
  knownClassAbilitiesCapturedAt:'2026-11-23T05:55:00.000Z',
  knownClassAbilities:[
    {id:133,name:'Feuerball',rank:'Rang 1',iconUrl:'https://blob.example/spell-133.webp'},
    {id:143,name:'Feuerball',rank:'Rang 2',iconUrl:'https://blob.example/spell-143.webp',inferredFromHigherRank:true},
    {id:34999,name:'Zauber #34999'},
    {id:35001,name:null},
    {id:35002,name:'35002'}
  ]
});
assert.ok(spellbookVerified.includes('1 gelernte Fähigkeit'));
assert.doesNotMatch(spellbookVerified,/34999|35001|35002/,'An unlocalized ability never exposes a raw number');
const unnamedSpellbook=ui.classAbilitiesPanel({slug:'cole-dalton',knownClassAbilitiesVerified:true,knownClassAbilities:[{id:34998}]});
assert.match(unnamedSpellbook,/Keine benannten Fähigkeiten verfügbar/);
assert.doesNotMatch(unnamedSpellbook,/0 gelernte Fähigkeiten|34998/);
assert.ok(spellbookVerified.includes('Feuerball')&&spellbookVerified.includes('Rang 2'));
assert.ok(spellbookVerified.includes('Durch höheren bekannten Rang mitgelernt'));
assert.ok(spellbookVerified.includes('class="spellbook-ability-icon"')&&spellbookVerified.includes('https://blob.example/spell-143.webp'),'Gelernte Klassenfähigkeiten zeigen das archivierte Zauberbild vorne an');
const expectedCharacterTabs=data.characters.reduce((count,character)=>count+8+(Number(character.classId)===3?1:0),0);
assert.equal((cards.match(/data-character-tab=/g)||[]).length,expectedCharacterTabs,'Only hunters receive the additional companion tab');
assert.equal((cards.match(/class="character-tab is-active"/g)||[]).length,data.characters.length,'Exactly one tab is initially active per character');
assert.equal((cards.match(/data-character-panel=/g)||[]).length,expectedCharacterTabs,'All applicable tab panels remain available without showing them at once');
assert.equal((cards.match(/data-mounted="true"/g)||[]).length,data.characters.length,'Initial DOM only builds each active panel');
assert.equal((cards.match(/ hidden><\/section>/g)||[]).length,expectedCharacterTabs-data.characters.length,'Unvisited tabs are empty ARIA targets');
assert.ok(source.includes("setActiveCharacterTab(button.dataset.characterSlug,button.dataset.characterTab)"),'A tab click changes only the selected character card');
assert.ok(source.includes('function addonDataRequirement'),'AddOn-abhängige Dashboardbereiche verwenden eine zentrale Statuskomponente');
assert.ok(!source.includes('data-spellbook-code')&&!source.includes('Spellbook übernehmen'),'Manueller Spellbook-Code ist aus der Dashboard-Oberfläche entfernt');
assert.ok(css.includes('.section h3::before{content:"";display:inline-block;width:7px'));
assert.ok(css.includes('.character-presence{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))'),'Ruhestein und Standort nutzen auf breiten Displays ein Zweispaltenraster');
assert.ok(css.includes('.character-presence-npcs{grid-column:1/-1}'),'NPC-Zählung sitzt als kompakte gemeinsame Zeile im Standortbereich');
assert.ok(css.includes('@media(max-width:520px){\n  .character-presence{grid-template-columns:1fr}'),'Ruhestein und Standort fallen auf schmalen Displays auf eine Spalte zurück');
assert.ok(css.includes('.addon-instance-list{display:grid'),'Instanz- und Dungeonliste nutzt das zentrale responsive Listenmuster');
assert.ok(css.includes('.details summary::before{content:"›";font-size:1.25rem;line-height:1;color:var(--class,#d6b27a)}'));
const wowClassColors={mage:'#3fc7eb',hunter:'#aad372',druid:'#ff7c0a'};
for(const [klass,color] of Object.entries(wowClassColors)){
  assert.ok(css.includes('--wow-class-'+klass+':'+color+';'),klass+' canonical WoW class token is exact');
  assert.ok(css.includes('.card.'+klass+'{--class:var(--wow-class-'+klass+');'),klass+' card consumes the canonical WoW class token');
  const marker='.card.'+klass+'{\n  --skill-light:';
  const paletteStart=css.indexOf(marker);
  assert.ok(paletteStart>=0,klass+' has unique skill palette');
  const block=css.slice(paletteStart,css.indexOf('}',paletteStart)+1);
  assert.ok(block.includes('--skill-mid:var(--class)'),klass+' progress fill consumes the same canonical class color');
}
assert.ok(!css.includes('#67d4f0'),'Former lightened Mage class color must not return');
assert.ok(!css.includes('#ff9b48'),'Former lightened Druid class color must not return');

const wowQualityColors={
  poor:'#9d9d9d',common:'#ffffff',uncommon:'#1eff00',rare:'#0070dd',
  epic:'#a335ee',legendary:'#ff8000',artifact:'#e6cc80',heirloom:'#00ccff'
};
for(const [quality,color] of Object.entries(wowQualityColors)){
  assert.ok(css.includes('--wow-quality-'+quality+':'+color+';'),quality+' canonical WoW quality token is exact');
  assert.ok(css.includes('.quality-'+quality+'{color:var(--wow-quality-'+quality+')}'),quality+' display consumes the canonical WoW quality token');
}

const definedCustomProperties=new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map(match=>match[1]));
for(const match of css.matchAll(/var\((--[\w-]+)/g)){
  assert.ok(definedCustomProperties.has(match[1]),'CSS custom property is defined before use: '+match[1]);
}
assert.ok(css.includes('.profession-segment.is-unlocked{background:linear-gradient(180deg,var(--skill-open-top'),'The unlocked stage uses class shades');
assert.ok(css.includes('var(--skill-mid,#6fc6c3)'),'The achieved section uses class color');
assert.ok(css.includes('.experience-fill{position:absolute;inset:0 auto 0 0;min-width:0;background:linear-gradient(180deg,var(--skill-light,#b6efe4) 0%,var(--skill-mid,#6fc6c3) 33%,var(--skill-bottom,#368998) 78%,var(--skill-shadow,#226c80) 100%)'),'XP uses the same four-stop class palette as professions and reputation');
assert.ok(!css.includes('--skill-dark'),'No undefined shared XP color variable may return');
assert.ok(css.includes('.profession-legend span:nth-child(1)::before{background:var(--skill-mid'),'Achieved legend follows class');
assert.ok(css.includes('.profession-legend span:nth-child(2)::before{background:var(--skill-open-mid'),'Unlocked legend follows class');
assert.ok(css.includes('background:linear-gradient(180deg,#10171f,#171c26)'),'Locked segments stay neutral');
const sharedBarTypography='.profession-overlay,.reputation-overlay,.experience-overlay{';
assert.ok(css.includes(sharedBarTypography),'Profession, reputation and XP overlays share one typography rule');
const sharedBarStart=css.indexOf(sharedBarTypography);
const sharedBarBlock=css.slice(sharedBarStart,css.indexOf('}',sharedBarStart)+1);
assert.ok(sharedBarBlock.includes('font:var(--weight-bar) var(--type-bar)/1.2 var(--body)'),'All three progress bars use the same centralized CI typography tokens');
assert.ok(sharedBarBlock.includes('letter-spacing:.025em'),'All three progress bars use the same letter spacing');
assert.ok(sharedBarBlock.includes('font-variant-numeric:tabular-nums'),'All three progress bars align numbers consistently');
assert.ok(sharedBarBlock.includes('1px 0 #04101b,-1px 0 #04101b'),'All three progress bars use the same text shadow');

assert.equal((equipmentMarkup.match(/Ausrüstung anzeigen/g)||[]).length,data.characters.length);
assert.equal((equipmentMarkup.match(/class="equip-name quality-/g)||[]).length,data.characters.reduce((n,c)=>n+c.equipment.length,0));
assert.equal(ui.equipmentSlotOrder.length,19);
for(const [slug,klass] of Object.entries({
  'cole-dalton':'scene-cole','dolly-dalton':'scene-dolly','chucky-dalton':'scene-chucky','viola-dalton':'scene-viola'
})){
  assert.match(cards,new RegExp('portrait '+klass));
  assert.ok(css.includes('.portrait.'+klass+'::before'));
  assert.ok(css.includes('url("/'+klass+'.svg') && css.includes('.portrait.'+klass+'::before'));
  // Druid scene and hunter scene are intentionally versioned to bypass stale PWA/browser artwork caches.
  const scene=read(klass+'.svg');
  assert.match(scene,/<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(scene,/<\/svg>\s*$/);
  assert.ok(!scene.includes('#67d4f0'),'Scene artwork must not contain the former lightened Mage class color');
  assert.ok(!scene.includes('#ff9b48'),'Scene artwork must not contain the former lightened Druid class color');
}

const expectedCards=[
  {name:'Chucky Dalton',klass:'druid',scene:'scene-chucky',color:'#ff7c0a'},
  {name:'Cole Dalton',klass:'mage',scene:'scene-cole',color:'#3fc7eb'},
  {name:'Dolly Dalton',klass:'hunter',scene:'scene-dolly',color:'#aad372'},
  {name:'Viola Dalton',klass:'druid',scene:'scene-viola',color:'#ff7c0a'}
];
for(const {name,klass,scene,color} of expectedCards){
  const marker=cards.indexOf('<h2 class="name">'+name+'</h2>');
  const start=cards.lastIndexOf('<article class="card ',marker);
  assert.ok(start>=0 && marker>start,'Character exists: '+name);
  assert.ok(cards.slice(start,marker).startsWith('<article class="card '+klass+'">'),'Right class for '+name);
  const area=cards.slice(start,cards.indexOf('</article>',marker));
  assert.ok(area.includes('portrait '+scene+'"'),'Correct backdrop for '+name);
  assert.ok(css.includes('--wow-class-'+klass+':'+color+';'),'Canonical WoW class color for '+name);
}
// The official Blizzard profile can override Chucky's grammatically correct nickname.
// Four distinct portrait emblems: unique nickname, character name and class-inspired SVG icon.
const expectedBadges=[
  {name:'Cole Dalton',klass:'mage',firstName:'Cole',nickname:'Der Runenreiter',icon:'rune'},
  {name:'Dolly Dalton',klass:'hunter',firstName:'Dolly',nickname:'Das Adlerauge',icon:'crosshair'},
  {name:'Chucky Dalton',klass:'druid',firstName:'Chucky',nickname:data.characters.find(c=>c.slug==='chucky-dalton')?.gender==='male'?'Der Windsurfer':'Die Windsurferin',icon:'leaf'},
  {name:'Viola Dalton',klass:'druid',firstName:'Viola',nickname:'Die Sonnenwandlerin',icon:'sun'}
];
assert.equal((cards.match(/class="portrait-badge"/g)||[]).length,4,'One personalized badge per Blizzard portrait');
for(const p of expectedBadges){
  const marker=cards.indexOf('<h2 class="name">'+p.name+'</h2>');
  const start=cards.lastIndexOf('<article class="card ',marker);
  const end=cards.indexOf('</article>',marker);
  assert.ok(start>=0 && end>start,'Character card for '+p.name);
  const area=cards.slice(start,end);
  assert.ok(area.startsWith('<article class="card '+p.klass+'">'),'Correct class for badge '+p.name);
  assert.ok(area.includes('portrait-badge-firstname">'+p.firstName+'</span>'),'Correct first name for '+p.name);
  assert.ok(area.includes('portrait-badge-epithet">'+p.nickname+'</span>'),'Correct epithet for '+p.name);
  assert.ok(area.includes('portrait-badge-icon'),'SVG class icon visible for '+p.name);
}
assert.ok(!cards.includes('scene-label'),'No old place names in portrait badges');
assert.ok(css.includes('.portrait .portrait-badge{'),'Badge style exists');
assert.ok(css.includes('border:1px solid var(--class,#d4ae79)'),'Badges use class border color');
assert.ok(css.includes('.portrait-badge-symbol{'),'SVG badges styled');
const chucky=read('scene-chucky.svg'),dolly=read('scene-dolly.svg');
assert.match(chucky,/<linearGradient id="sky"[^>]*><stop stop-color="#e5b89b"/,'Chucky bright warm day');
assert.ok(chucky.includes("mining, skinning"),"Chucky mining and skinning scene");
assert.match(dolly,/<linearGradient id="sky"[^>]*><stop stop-color="#9bc4b9"/,'Dolly bright green frontier sky');
assert.ok(dolly.includes("leatherworking, skinning"),"Dolly leatherworking and skinning scene");
assert.ok(css.includes('url("/scene-chucky.svg?v=wow-colors-20261121a")'));
assert.ok(css.includes('url("/scene-dolly.svg?v=wow-colors-20261121a")'));
assert.ok(!/\.vital:last-child\s*\{\s*border-color:\s*var\(--class\)/.test(css),
  'Item-level frame must match other vital tiles, not use the class color');
assert.ok(!/\.vital:last-child\s+strong\s*\{\s*color:\s*var\(--class\)/.test(css),
  'Item-level number must use neutral color');

// Golden sheriff-star header and daylight/western landscape should not regress.
const heroHtml=read('index.html'),crest=read('dalton-crest.svg'),sky=read('skyborne-horizon.svg'),icon=read('icon.svg'),trayIcon=read('bridge-tray.svg'),bridgeBranding=read('bridge-branding.svg'),manifest=JSON.parse(read('manifest.webmanifest'));
assert.ok(heroHtml.includes('data-view-link="workshop"'),'Werkstatt ist dritter Hauptreiter');
assert.ok(heroHtml.includes('Eigenentwicklung für WoW Forever')&&heroHtml.includes('Datenbasis:'),'Dashboard unterscheidet Eigenentwicklung und Datenherkunft');
assert.ok(source.includes('Rezeptkatalog · ')&&!source.includes('ForeverDB verbunden · ')&&!source.includes('ForeverDB-Key vorhanden'),'Werkstatt zeigt fachlichen Katalogstatus statt technischem Verbindungsstatus');
assert.ok(source.includes('Eigenständige Dalton-Werkstatt')&&source.includes('Eigenständiger Dalton-Ortsplaner')&&source.includes('https://foreverdb.net'),'Eigene Planung und externe Quellen bleiben transparent getrennt');
assert.ok(heroHtml.includes('id="workshopView" class="main-view workshop-view"'),'Werkstatt nutzt verbindlichen main-view-Vertrag');
assert.ok(source.includes("location.hash==='#werkstatt'?'workshop'"),'Werkstatt hat eigene Hash-Route');
const unknownMaterial=ui.workshopTreeHtml({item:{id:90283,name:'Item 90283'},quantity:2,status:'unknown-item'});
assert.match(unknownMaterial,/2× Unbekannter Gegenstand.*Bezugsquelle offen/);
assert.doesNotMatch(unknownMaterial,/90283|Muss beschafft werden/);
assert.ok(source.includes("workshopFetch('/api/workshop"),'Werkstatt nutzt serverseitige API');
assert.ok(source.includes("function segmentedControl("),'Binäre Ansichtsfilter verwenden die gemeinsame Segment-Komponente');
assert.ok(source.includes("segmentedControl('compare-mode'"),'Vergleich nutzt den gemeinsamen Segment-Schalter');
assert.ok(source.includes("segmentedControl('workshop-search-mode'"),'Werkstatt-Lupe nutzt den gemeinsamen Segment-Schalter');
assert.ok(source.includes("workshopState.query.trim().length<3")&&source.includes("setTimeout(()=>searchWorkshop(workshopState.query),350)"),'Werkstattsuche bündelt kurze Tippfolgen, bevor ForeverDB angefragt wird');
assert.ok(source.includes("segmentedControl('workshop-browse-mode'"),'Werkstatt-Dropdown nutzt den gemeinsamen Segment-Schalter');
assert.ok(!source.includes('compareDifferences'),'Alte Vergleichs-Checkbox ist entfernt');
assert.ok(source.includes("searchMode:'all'")&&source.includes("browseMode:'craftable'"),'Werkstatt hat die vereinbarten unabhängigen Standardfilter');
assert.ok(source.includes("scope='+encodeURIComponent(mode)"),'Lupe übergibt ihren Filtermodus an die API');
assert.ok(source.includes("overview?.browseAll")&&source.includes("overview?.browseCraftable"),'Geführte Auswahl kann zwischen Vollkatalog und Herstellbar-Katalog wechseln');
assert.ok(source.includes("fetch('/api/data-version?t='"),'Offene Dashboards prüfen eine leichte serverseitige Datenversion');
assert.ok(source.includes("setInterval(()=>{if(document.visibilityState==='visible')checkForNewData()}"),'Sichtbare Tabs prüfen den Serverstand regelmäßig');
assert.ok(source.includes("document.addEventListener('visibilitychange'"),'Rückkehr in einen versteckten Tab löst sofort eine Frischeprüfung aus');
assert.ok(source.includes("window.addEventListener('focus'"),'Fokus auf das Dashboard löst sofort eine Frischeprüfung aus');
assert.ok(source.includes("function applyServerPayload(")&&source.includes("invalidateWorkshopData({reloadVisible:true})"),'Ein zentraler Payload-Pfad aktualisiert alle Ansichten und invalidiert abgeleitete Werkstattdaten');
assert.ok(source.includes("if(!compareView.hidden)renderComparison()"),'Charaktere und Vergleich teilen denselben gerenderten Datenstand');
assert.ok(source.includes("workshopDataEpoch++"),'Veraltete laufende Werkstattanfragen können nach einem Datenwechsel nicht zurückschreiben');
assert.ok(source.includes("async function selectWorkshopItem(itemId,{preserveQuery=false,preserveQuantity=false}={})"),'Werkstatt-Auswahl unterscheidet Gegenstandswechsel von bewusstem Mengenerhalt');
assert.ok(source.includes("if(changedItem&&!preserveQuantity)workshopState.quantity=1"),'Ein anderer Gegenstand setzt die Menge auf eins zurück');
assert.ok(source.includes("selectWorkshopItem(workshopState.selected.item.id,{preserveQuery:true,preserveQuantity:true})"),'Mengenänderung am selben Gegenstand behält die gewählte Menge');
assert.ok(source.includes("selectWorkshopItem(selectedId,{preserveQuery:true,preserveQuantity:true})"),'Automatisches Neuladen desselben Gegenstands behält die gewählte Menge');
assert.ok(heroHtml.includes('href="#ortsplaner" data-view-link="planner">Ortsplaner</a>'),'Ortsplaner ersetzt den Berufsplaner als Hauptreiter');
assert.ok(heroHtml.includes('id="plannerView" class="main-view planner-view"')&&heroHtml.includes('aria-label="Ortsplaner"'),'Ortsplaner nutzt den verbindlichen main-view-Vertrag');
assert.ok(source.includes("location.hash==='#ortsplaner'")&&source.includes("location.hash==='#berufsplaner'"),'Ortsplaner hat eine eigene Hash-Route und übernimmt alte Berufsplaner-Lesezeichen');
assert.ok(source.includes("cachedViewFetch('/api/location-planner?'"),'Ortsplaner nutzt die serverseitige Planner-API');
assert.ok(source.includes('data-location-category')&&source.includes('data-location-action')&&source.includes('data-location-source'),'Kategorien und NPC-Angebote verwenden die vorgesehenen Auswahlkennungen');
assert.ok(source.includes('selected:new Map()'),'Die manuelle Auswahl bildet genau ein NPC-Angebot je Lernziel ab');
assert.ok(source.includes('plannerCheapestKnownOffer'),'Die automatische Auswahl verwendet eine zentrale Preislogik');
assert.ok(source.includes('plannerState.pendingSwitch'),'Anbieterwechsel werden nicht still ausgeführt');
assert.ok(source.includes("const locationCategoryDefaults=['class-abilities','profession-recipes','profession-training','companion-abilities']"),'Alle vier Ortsplaner-Kategorien sind standardmäßig aktiv');
assert.ok(source.includes('plannerClearSelection()'),'Charakter-/Ortswechsel und Dateninvalidierung verwenden eine zentrale Auswahl-Rücksetzung');
assert.ok(source.includes('invalidateLocationPlannerData({reloadVisible:true})'),'Neue Charakterdaten invalidieren den Ortsplaner');
assert.ok(source.includes('Es erscheinen ausschließlich vollständig bestätigte Erledigungen')||source.includes('nur bestätigte Dinge'),'Ortsplaner erklärt seine fail-closed Auswahl');
assert.ok(css.includes('.planner-view{')&&css.includes('.planner-recipe-choice{')&&css.includes('.planner-npc-avatar{'),'Ortsplaner verwendet die bestehende tokenbasierte Dalton-CI inklusive NPC-Avatar');
assert.ok(css.includes('.main-navigation{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}'),'Vier Hauptreiter bleiben auf Mobilgeräten ohne Seiten-Scroll bedienbar');
assert.ok(css.includes('.segmented-control{')&&css.includes('.segmented-option.is-active'),'Segment-Schalter ist als gemeinsame Dalton-CI-Komponente gestaltet');

const plannerAction={
  key:'recipe:9001',name:'Testrezept',category:'profession-recipes',
  source:{key:'npc:2',name:'Günstig',role:'Händler',sourceType:'vendor',location:{zone:'Sturmwind'},priceCopper:80,priceSource:'forever-observed'},
  alternatives:[
    {key:'npc:1',name:'Teuer',role:'Händler',sourceType:'vendor',location:{zone:'Sturmwind'},priceCopper:100,priceSource:'forever-observed'},
    {key:'npc:3',name:'Unbekannt',role:'Händler',location:{zone:'Sturmwind'},priceCopper:null}
  ]
};
const plannerData={actions:[plannerAction],categories:[{id:'profession-recipes',label:'Berufsrezepte'}]};
ui.plannerState.categories=new Set(['profession-recipes']);
ui.plannerState.selected.clear();
ui.plannerState.pendingSwitch=null;
assert.equal(ui.plannerKnownCopper(null),null,'Fehlender Preis bleibt unbekannt und wird niemals zu 0 Kupfer');
assert.equal(ui.plannerKnownCopper(''),null,'Leerer Preis bleibt unbekannt');
assert.equal(ui.plannerPrice(null),'Preis noch nicht bekannt','Fehlender Preis wird sichtbar als unbekannt ausgewiesen');
assert.equal(ui.plannerPriceSourceLabel({priceCopper:100,priceSource:'forever-observed'}),'','Bestätigte Forever-Preise tragen kein Sonderlabel');
assert.equal(ui.plannerPriceSourceLabel({priceCopper:100,priceSource:'classic'}),'Classic-Preis · noch nicht in Forever bestätigt');
assert.ok(!ui.plannerNpcHtml({key:'npc:2',name:'Günstig',role:'Händler',location:{zone:'Sturmwind'}},plannerData,[plannerAction]).includes('Forever-Preis'),'Bestätigte Preise bleiben auch in NPC-Karten unlabeled');
assert.equal(ui.plannerCheapestKnownOffer(plannerAction)?.key,'npc:2','Günstigstes bestätigtes Angebot wird erkannt');
const mixedTrustAction={
  key:'recipe:trust',name:'Vertrauens-Test',category:'profession-recipes',
  source:{key:'npc:10',name:'Forever',role:'Lehrer',sourceType:'trainer',location:{zone:'Sturmwind'},priceCopper:100,priceSource:'forever-observed'},
  alternatives:[{key:'npc:11',name:'Classic billiger',role:'Lehrer',sourceType:'trainer',location:{zone:'Sturmwind'},priceCopper:50,priceSource:'classic'}]
};
assert.equal(ui.plannerCheapestKnownOffer(mixedTrustAction)?.key,'npc:10','Bestätigter Forever-Preis schlägt einen billigeren unbestätigten Classic-Fallback');
ui.plannerSelectAllVisible(plannerData);
assert.equal(ui.plannerState.selected.get(plannerAction.key),'npc:2','Alle auswählen legt das Lernziel einmal beim günstigsten Anbieter ab');
assert.equal(ui.plannerState.selected.size,1,'Ein Lernziel erzeugt nur eine Auswahlposition');
const selectedCost=ui.plannerSelectedActions(plannerData).reduce((sum,action)=>sum+(ui.plannerKnownCopper(action.source?.priceCopper)??0),0);
assert.equal(selectedCost,80,'Gesamtkosten enthalten das eindeutige Lernziel genau einmal zum günstigsten bestätigten Preis');
assert.ok(ui.plannerSelectionHtml(plannerData).includes(ui.plannerPrice(80)),'Gerenderte Gesamtliste zeigt den gewählten günstigsten Preis');
assert.equal(ui.plannerRequestOfferSelection(plannerAction.key,'npc:1',true),'conflict','Zweites Angebot desselben Lernziels erzeugt einen Wechselkonflikt');
assert.equal(ui.plannerState.selected.get(plannerAction.key),'npc:2','Konflikt verändert die bestehende Auswahl noch nicht');
assert.equal(ui.plannerSwitchHtml(plannerAction,plannerAction.source),'','Konflikthinweis erscheint nicht beim weiterhin ausgewählten alten Anbieter');
assert.ok(ui.plannerSwitchHtml(plannerAction,plannerAction.alternatives[0]).includes('Bisherige Auswahl behalten'),'Konflikthinweis erscheint direkt beim neu angeklickten Angebot und bietet Beibehalten an');
assert.ok(ui.plannerSwitchHtml(plannerAction,plannerAction.alternatives[0]).includes('Zu Teuer wechseln'),'Konflikthinweis bietet dort den expliziten Wechsel an');
assert.ok(ui.plannerSwitchHtml(plannerAction,plannerAction.alternatives[0]).includes('role="alert"'),'Konflikthinweis wird als unmittelbar relevante Meldung ausgezeichnet');
ui.plannerKeepSelection();
assert.equal(ui.plannerState.pendingSwitch,null,'Bisherige Auswahl behalten schliesst nur den Konflikt');
assert.equal(ui.plannerState.selected.get(plannerAction.key),'npc:2','Bisherige Auswahl behalten lässt den günstigeren Anbieter unverändert');
assert.equal(ui.plannerRequestOfferSelection(plannerAction.key,'npc:1',true),'conflict');
assert.equal(ui.plannerConfirmSwitch(),true);
assert.equal(ui.plannerState.selected.get(plannerAction.key),'npc:1','Bestätigter Wechsel ersetzt die Quelle atomar');
assert.equal(ui.plannerState.selected.size,1,'Auch nach einem Wechsel existiert nur eine Auswahlposition');
assert.ok(ui.plannerPriceWarningHtml(plannerAction,plannerAction.alternatives[0]).includes('Günstiger verfügbar'),'Teurere manuelle Auswahl weist auf den günstigeren Anbieter hin');
assert.ok(ui.plannerPriceWarningHtml(plannerAction,plannerAction.alternatives[0]).includes('Günstig'),'Preiswarnung nennt den günstigeren NPC');
ui.plannerSelectAllVisible(plannerData);
assert.equal(ui.plannerState.selected.get(plannerAction.key),'npc:2','Automatische Auswahl normalisiert eine teurere manuelle Auswahl wieder auf den günstigsten Anbieter');
assert.equal(ui.plannerSelectedActions(plannerData).length,1,'Gesamtsumme arbeitet mit eindeutigen Lernzielen statt Händlerzeilen');
const tiedAction={
  key:'recipe:9002',name:'Preisgleiches Rezept',category:'profession-recipes',
  source:{key:'npc:4',name:'Gleich A',role:'Händler',location:{zone:'Sturmwind'},priceCopper:50},
  alternatives:[{key:'npc:5',name:'Gleich B',role:'Händler',location:{zone:'Sturmwind'},priceCopper:50}]
};
assert.equal(ui.plannerPriceWarningHtml(tiedAction,tiedAction.alternatives[0]),'','Preisgleichstand erzeugt keine falsche Preiswarnung');
const rankAction={
  key:'profession-rank:alchemy:2',name:'Alchemie · Geselle',category:'profession-training',
  source:{key:'npc:6',name:'Lehrer',role:'Lehrer',sourceType:'trainer',location:{zone:'Sturmwind'},priceCopper:500,priceSource:'classic'},
  alternatives:[]
};
const twoTargets={actions:[plannerAction,rankAction],categories:[...plannerData.categories,{id:'profession-training',label:'Berufsausbildung'}]};
ui.plannerState.categories=new Set(['profession-recipes','profession-training']);
ui.plannerState.selected.clear();
ui.plannerSelectAllVisible(twoTargets);
assert.equal(ui.plannerState.selected.size,2,'Tatsächlich verschiedene Lernziele bzw. Ränge bleiben separat auswählbar');
assert.equal(ui.plannerSelectedActions(twoTargets).length,2,'Getrennte Ränge werden nicht miteinander dedupliziert');
const unknownClassAction={
  key:'class-spell:205',name:'Frostblitz · Rang 2',category:'class-abilities',requiredLevel:8,learnedState:'unknown',iconUrl:'https://blob.example/spell-205.webp',
  source:{key:'npc:331',name:'Magierlehrer',role:'Lehrer',sourceType:'trainer',location:{zone:'Sturmwind'},priceCopper:200,priceSource:'forever-observed'},
  alternatives:[]
};
const verifiedClassAction={...unknownClassAction,key:'class-spell:2136',name:'Feuerschlag · Rang 1',id:2136,learnedState:'not-known'};
const classPlannerData={actions:[unknownClassAction,verifiedClassAction],categories:[{id:'class-abilities',label:'Klassenfähigkeiten'}]};
ui.plannerState.categories=new Set(['class-abilities']);
ui.plannerState.selected.clear();
ui.plannerSelectAllVisible(classPlannerData);
assert.equal(ui.plannerState.selected.has(unknownClassAction.key),false,'Unbekannter persönlicher Klassen-Lernstand wird nie automatisch ausgewählt');
assert.equal(ui.plannerState.selected.has(verifiedClassAction.key),true,'Verifiziert noch nicht gelernter Klassenrang bleibt automatisch auswählbar');
assert.ok(ui.plannerNpcHtml({key:'npc:331',name:'Magierlehrer',role:'Lehrer',location:{zone:'Sturmwind'}},classPlannerData,[unknownClassAction]).includes('Persönlicher Lernstand noch nicht automatisch auslesbar'),'Offener Klassen-Lernstand wird direkt am Lernziel sichtbar');
const plannerClassHtml=ui.plannerNpcHtml({key:'npc:331',name:'Magierlehrer',role:'Lehrer',location:{zone:'Sturmwind'}},classPlannerData,[unknownClassAction]);
assert.ok(plannerClassHtml.includes('knowledge-icon planner-action-icon')&&plannerClassHtml.includes('https://blob.example/spell-205.webp'),'Klassenfähigkeiten zeigen im Ortsplaner das Zauberbild vor dem Namen');
assert.ok(ui.plannerNpcHtml({key:'npc:2',name:'Händler'},plannerData,[{...plannerAction,iconUrl:'https://blob.example/recipe.webp'}]).includes('https://blob.example/recipe.webp'),'Berufsrezepte verwenden denselben Bildvertrag wie Klassenfähigkeiten');
assert.ok(plannerClassHtml.includes('planner-npc-avatar is-fallback'),'NPC ohne verfügbares Renderbild behält einen sichtbaren Avatarplatz');
ui.plannerState.categories=new Set(['profession-recipes','profession-training']);
ui.plannerState.selected.clear();
ui.plannerSelectAllVisible(twoTargets);
const mixedSelectionHtml=ui.plannerSelectionHtml(twoTargets);
assert.ok(mixedSelectionHtml.includes('Voraussichtliche Gesamtkosten'),'Classic-Preis kennzeichnet die Gesamtsumme als voraussichtlich');
assert.ok(mixedSelectionHtml.includes('noch nicht in Forever bestätigten Classic-Preisen'),'Classic-Anteil der Gesamtsumme wird transparent ausgewiesen');

assert.ok(heroHtml.includes('WANTED · AZEROTH'));
assert.ok(heroHtml.includes('Vier Abenteurer. Eine berüchtigte Bande.'));
assert.ok(heroHtml.includes('Noch keine Legenden, aber schon gesucht.'),'Hero uses grammatically correct comma');
assert.ok(heroHtml.includes('CHUCKY · COLE · DOLLY · VIOLA'));
assert.ok(!heroHtml.includes('Vier Himmelsgeborene. Ein wilder Himmel.'));
assert.match(crest,/sechszackiger Dalton-Sheriffstern/);
assert.ok(crest.includes('>D</text>') && crest.includes('url(#blueEnamel)'));
assert.ok(icon.includes('Dalton-Sheriffstern')&&icon.includes('>D</text>'),'Dashboard-App-Icon uses the Dalton sheriff-star D');
assert.ok(icon.includes('<rect width="512" height="512" fill="url(#bg)"/>'),'Dashboard app icon is opaque and full-bleed for macOS maskable icons');
assert.ok(trayIcon.includes('kompakt')&&trayIcon.includes('>D</text>'),'Compact Dalton icon remains recognizable at small sizes');
assert.ok(bridgeBranding.includes('Branding Sheriffstern')&&bridgeBranding.includes('stroke-dasharray="7 11"'),'Bridge branding keeps the more ornate selected variant');
assert.equal(manifest.icons.length,3,'Web app manifest exposes Android any, Android maskable and iOS raster fallback icons');
assert.equal(manifest.icons[0].src,'/android-icon.svg');
assert.equal(manifest.icons[0].sizes,'any');
assert.equal(manifest.icons[0].purpose,'any','Android regular icon uses the full-bleed Dalton sheriff-star');
assert.equal(manifest.icons[1].src,'/android-icon-maskable.svg');
assert.equal(manifest.icons[1].sizes,'any');
assert.equal(manifest.icons[1].purpose,'maskable','Android adaptive icon uses the padded maskable Dalton sheriff-star');
assert.equal(manifest.icons[2].src,'/apple-touch-icon.png?v=ios-20261124c','iOS PNG remains available as raster fallback');
assert.ok(heroHtml.includes('<link rel="icon" href="/bridge-tray.svg"'),'Compact variant is used as the browser favicon');
assert.ok(heroHtml.includes('<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=ios-20261124c" sizes="180x180">'),'iOS receives a real PNG Dalton sheriff-star as Apple touch icon');
assert.equal(manifest.icons[0].purpose,'any','Android regular manifest icon uses the unambiguous any purpose');
const sw=read('sw.js');
{
  const listeners=new Map();
  let claimOrder,finishRemoval,startRemoval,activation;
  const removal=new Promise(resolve=>{finishRemoval=resolve});
  const started=new Promise(resolve=>{startRemoval=resolve});
  const deleted=[];
  const current=sw.match(/^const CACHE="([^"]+)";/m)[1];
  runInNewContext(sw,{
    self:{addEventListener:(name,listener)=>listeners.set(name,listener),clients:{claim:()=>{claimOrder=[...deleted];}}},
    caches:{keys:async()=>[current,'daltons-audit-obsolete','unrelated-cache'],delete:async key=>{
      startRemoval();await removal;deleted.push(key);
    }}
  });
  listeners.get('activate')({waitUntil:promise=>{activation=promise;}});
  await started;
  assert.equal(claimOrder,undefined,'An installing worker cannot claim clients during delayed cache migration');
  finishRemoval();
  await activation;
  assert.deepEqual(claimOrder,['daltons-audit-obsolete'],'Only obsolete application caches are removed before takeover');
}
assert.ok(sw.includes('"/icon.svg"')&&sw.includes('"/android-icon.svg"')&&sw.includes('"/android-icon-maskable.svg"')&&sw.includes('"/bridge-tray.svg"')&&sw.includes('"/bridge-branding.svg"')&&sw.includes('"/apple-touch-icon.png?v=ios-20261124c"'),'All Dalton branding icons including Android and iOS variants are available offline');
const addonCi=read('.github/workflows/addon-ci.yml');
assert.ok(addonCi.includes('Dalton Dashboard Bridge.svg')&&addonCi.includes('Dalton Dashboard Kompakt.svg'),'Bridge player packages ship the matching icon family');
assert.ok(sky.includes('url(#day)') && sky.includes('url(#sunMist)'));
const mobileSky=read('skyborne-mainstreet-mobile.svg');
for(const scene of [sky,mobileSky]){
  assert.ok(scene.includes('SALOON') && scene.includes('water tower') && scene.includes('Telegraph'),'Main Street must show three distinctive Western elements');
  assert.ok(scene.includes('Wide dusty main street') && scene.includes('url(#road)'),'Street creates perspective to the horizon');
  assert.ok(!scene.includes('floating island') && !scene.includes('Hoher Orden'),'No old skyborne/Order motifs');
}
assert.ok(mobileSky.includes('width="900" height="1200"'),'Separate portrait asset for iPhone');
assert.ok(sky.includes('width="1600" height="730"'),'Wide desktop asset for hero');
assert.ok(css.includes('skyborne-mainstreet-mobile.svg?v=mainstreet-20261120c'),'Mobile composition active in CSS');
const cssAssetVersion=heroHtml.split('styles.css?v=')[1]?.split('"')[0];
const jsAssetVersion=heroHtml.split('app.js?v=')[1]?.split('"')[0];
assert.ok(cssAssetVersion && jsAssetVersion,'CSS and JS each have a cache-busting version (they may differ when only one asset changes)');
assert.ok(read('sw.js').includes('/styles.css?v='+cssAssetVersion) && read('sw.js').includes('/app.js?v='+jsAssetVersion),'Service worker uses the current CSS and JS asset versions');
assert.ok(read('sw.js').includes('skyborne-mainstreet-mobile.svg?v=mainstreet-20261120c'),'Offline cache includes portrait scene');

assert.ok(!sky.includes('url(#moon)') && !sky.includes('#071526'));
assert.ok(css.includes('skill-energy-flow 3.8s linear infinite'));
assert.ok(css.includes('skill-light-sweep 7.6s ease-in-out infinite'));
assert.ok(css.includes('.profession-segment-fill::before{') && css.includes('.profession-segment-fill::after{'));
assert.ok(css.includes('prefers-reduced-motion:reduce'));


// Daten werden ausschliesslich ueber /api/refresh beim Klick aktualisiert;
// GitHub prueft bei Code-Pushes nur noch die Tests, ohne Daten zu committen.
const updateWorkflow=read('.github/workflows/update-data.yml');
const refreshApi=read('api/refresh.js');
const refreshService=read('scripts/refresh-service.mjs');
const vercelConfig=read('vercel.json');
assert.ok(!/^\s*schedule:/m.test(updateWorkflow),'No timed GitHub data updates');
assert.ok(!updateWorkflow.includes('official-scrape.mjs'),'CI no longer scrapes Blizzard automatically');
assert.ok(!updateWorkflow.includes('git push'),'CI must never publish timestamp-only data commits');
assert.ok(updateWorkflow.includes('run: npm test'),'Keep tests on code changes');
assert.ok(source.includes("button.addEventListener('click',refreshLive)"),'Manual button still calls Blizzard live');
assert.ok(source.includes("fetch('/api/refresh?t='+Date.now()"),'Refresh button requests live API');
assert.ok(refreshService.includes('refreshCharacters([c])'),'Shared refresh service fetches Blizzard character profiles');
assert.ok(refreshApi.includes('runLockedRefresh(lockToken,source)')&&refreshApi.includes("return 'manual'")&&refreshApi.includes("return 'scheduled'"),'Manual and scheduled refresh sources stay distinguishable');
assert.ok(refreshApi.includes("req.method!=='POST'")&&refreshApi.indexOf('const source=refreshAuthorization(req)')<refreshApi.indexOf('if(!configured())'),'Authorization precedes provider activity');
assert.ok(source.includes("method:'POST',cache:'no-store',redirect:'error'")&&source.includes("Authorization:'Bearer '+manualRefreshCode"),'Manual refresh uses dedicated authorized POST');
assert.ok(vercelConfig.includes('"schedule": "7 4 * * *"')&&vercelConfig.includes('"schedule": "37 4 * * *"'),'Primary and idempotent retry Vercel cron are configured');
const dailySnapshot=read('api/daily-snapshot.js');
assert.ok(dailySnapshot.includes('petRuleState=await ensurePetRuleState({force:!existing})')&&dailySnapshot.indexOf('petRuleState=await ensurePetRuleState')<dailySnapshot.indexOf('fetchForeverSnapshot(slugs,{fetchImpl})'),'Daily rule verification runs before the Blizzard snapshot');
assert.ok(dailySnapshot.indexOf('petRuleState=await ensurePetRuleState')<dailySnapshot.indexOf('refresh=await refreshDailyCharacters(local.date)'),'Daily rule verification runs before the persistent character refresh');
const manualSteps=['await loadCharactersForWrite()','await ensurePetRuleState({force:false})','await refreshAndPersist({lockToken,source,profileRead})']
  .map(step=>refreshApi.indexOf(step));
assert.ok(manualSteps[0]>=0&&manualSteps[0]<manualSteps[1]&&manualSteps[1]<manualSteps[2],
  'Manual refresh validates its authoritative roster before the rule guard and Blizzard profile refresh');
assert.ok(source.includes("setInterval(()=>{if(document.visibilityState==='visible')checkForNewData()}"),'Only the lightweight stored-data version is checked periodically');
assert.ok(!/setInterval\([\s\S]{0,300}refreshLive/.test(source),'Periodic checks must never trigger Blizzard live refreshes');
assert.ok(!source.includes('automatische Aktualisierung läuft unabhängig weiter'),'No false automatic-update promises');


/* Western design contract – old cosmological decorations and Ordens copy must not return. */
assert.ok(!heroHtml.includes('Hoher Orden') && !source.includes('Hoher Orden'));
assert.ok(!source.includes('automatischer Abgleich etwa alle 30 Minuten'));
assert.ok(heroHtml.includes('id="dataFreshness"') && source.includes('Zuletzt aktualisiert: '));
assert.ok(!source.includes('Profil abgerufen: '),'Per-character refresh timestamps are removed');
assert.ok(!source.includes(' · Blizzard API'),'Per-field source labels are removed');
assert.ok(source.includes('class="equipment-overview"'),'Equipped item level belongs to the equipment tab');
assert.ok(!source.includes("mainStatNames=['Gesundheit','Mana','Rüstung','Gegenstandsstufe']"),'Item level is no longer a character-stat tile');
assert.ok(!source.includes("Ø Gegenstandsstufe"),'Average item level is not shown in the frontend');
assert.ok(!source.includes("Angelegte Gegenstandsstufe"),'Redundant equipped label is removed');
assert.ok(css.includes('rotate(16deg)') && !css.includes('rotate(8deg)'));
assert.ok(css.includes('margin:27px auto 0') && css.includes('margin-top:23px'));
assert.ok(css.includes('main{margin-top:22px}'));
assert.ok(!css.includes('radial-gradient(#f8db9e'));
assert.ok(!/[✦✧✶✣✳✴★☆]/.test(heroHtml+source+css),'No sky star symbols on page');
assert.ok(!css.includes('0 11px 21px rgba(2,7,16,.86)'),'No oversized black hero shadow');
for(const id of ['cole','dolly','chucky','viola']){
 const scene=read('scene-'+id+'.svg');
 assert.ok(scene.includes('Main professions:'),'Every backdrop has occupational props');
 assert.ok(!/<g fill="#[^"]+"><circle cx="41"/.test(scene),'No star fields in scenes');
 assert.ok(scene.includes('<circle cx="740" cy="257" r="61"'),'All scenes share warm daylight');
}
assert.ok(read('scene-cole.svg').includes('alchemy, herbalism'));
assert.ok(read('scene-viola.svg').includes('alchemy, herbalism'));
assert.ok(!/#[0-9a-f]{6}/i.test(read('scene-viola.svg').match(/#(?:477050|6f9e6e|6c9969)/g)||''),'No green Viola foliage');
assert.ok(css.includes('skill-energy-flow') && css.includes('skill-light-sweep'));
assert.ok(!/^\s*schedule:/m.test(updateWorkflow));


const levelSvg=read('level-sheriff.svg');
assert.equal((cards.match(/class="level"><div class="level-inner"><span>Stufe<\/span><strong>\d+<\/strong>/g)||[]).length,data.characters.length,'Each character receives a labeled sheriff-star level badge');
assert.equal((cards.match(/class="level-inner"/g)||[]).length,data.characters.length,'Every level badge contains its level number');
assert.ok(levelSvg.includes('Sechszackiger Sheriffstern'),'Level art is a sheriff star');
assert.ok(levelSvg.includes('<polygon') && levelSvg.includes('url(#goldMetal)'),'Six-point star has golden arms');
assert.ok(css.includes('background:url("/level-sheriff.svg?v=level-sheriff-20261120b")'),'CSS displays sheriff star, not circular gradient');
assert.ok(css.includes('transform:rotate(16deg)') && css.includes('.level-inner{') && css.includes('padding-top:2px;transform:none;'),'Star, label and number all tilt together by 16 degrees');
assert.ok(!css.includes('transform:rotate(-16deg)'),'Level text must not be counter-rotated');
assert.ok(!/\\.level\\{[^}]*border-radius:50%/.test(css),'Level is no longer a round badge');
assert.ok(css.includes('.level{width:72px;height:72px}'),'Mobile sheriff star is fully sized');


/* Dynamic-data contract: simulate changing official profiles and re-render.
   No displayed level, group metric, skill, stat, talent or equipment is hard-coded. */
const changed=structuredClone(data);
const cole=changed.characters.find(c=>c.slug==='cole-dalton');
const oldLevel=cole.level;
cole.level=oldLevel+7;
const alchemy=cole.professions.find(p=>p.name==='Alchemie');
alchemy.current=74;alchemy.max=150;
cole.stats.Gesundheit=987;
cole.statsByEnum.HEALTH=987;
cole.statsDetails.find(entry=>entry.enum==='HEALTH').value=987;
cole.statsFreshKeys=['Gesundheit'];cole.statsFreshEnums=['HEALTH'];cole.statsVerified=false;
cole.equipment[0].item='QA neuer Stab aus der Armory';
cole.talents='Arkan: 7';
cole.talentsVerified=true;
changed.generatedAt='2026-11-20T15:32:00.000Z';
ui.render(changed,{live:true,success:4});
const changedCards=nodes.get('#cards').innerHTML+['equipment','talents','professions'].map(id=>panelSet(changed.characters,id)).join('');
const changedSummary=nodes.get('#summary').innerHTML;
const changedLevels=changed.characters.map(c=>c.level);
assert.ok(changedCards.includes('class="level"><div class="level-inner"><span>Stufe</span><strong>'+cole.level+'</strong>'),'Live level updates sheriff badge');
assert.ok(changedCards.includes('QA neuer Stab aus der Armory'),'Live equipment changes');
assert.ok(changedCards.includes('Arkan: 7'),'Live talent distribution changes');
assert.ok(changedCards.includes('987'),'Live health changes');
assert.ok(changedCards.includes('Mana <span class="stale-value"'),'Missing stat clearly marked stale');
assert.ok(changedCards.includes('74/150'),'Live skill numerator and rank cap');
assert.ok(changedSummary.includes(Math.min(...changedLevels)+'–'+Math.max(...changedLevels)),'Group min/max are recomputed');
assert.ok(changedSummary.includes((changedLevels.reduce((a,b)=>a+b,0)/changedLevels.length).toFixed(1)),'Group average is recomputed');
assert.ok(changedSummary.includes((Math.max(...changedLevels)-Math.min(...changedLevels))+' Level'),'Level gap is recomputed');
assert.ok(nodes.get('#dataFreshness').textContent.includes('Zuletzt aktualisiert'),'Visible live timestamp');
assert.ok(!source.includes('await load({silent:true})'),'Refresh button does not fetch stale JSON first');
/* The API supplies the last confirmed fields in the authoritative snapshot.
   Verify that the normal browser response path renders the same values. */
cole.stats.Mana=680;
cole.statsByEnum.MANA=680;
cole.statsDetails.find(entry=>entry.enum==='MANA').value=680;
ui.render(changed,{live:true,success:4});
const partial=structuredClone(changed);
partial.generatedAt='2026-11-28T16:00:00.000Z';
const partialCole=partial.characters.find(c=>c.slug==='cole-dalton');
partialCole.stats.Gesundheit=991;
partialCole.statsByEnum.HEALTH=991;
partialCole.statsDetails.find(entry=>entry.enum==='HEALTH').value=991;
partialCole.statsFreshKeys=['Gesundheit'];
partialCole.statsFreshEnums=['HEALTH'];
partialCole.statsVerified=false;
partialCole.professions.find(p=>p.name==='Alchemie').unverified=true;
partialCole.equipmentVerified=false;
partialCole.talentsVerified=false;
partialCole.imageVerified=false;
assert.equal(ui.applyServerPayload({data:partial},{live:true,success:4}),true);
const updatedCole=ui.getDisplayedData().characters.find(c=>c.slug==='cole-dalton');
assert.equal(updatedCole.statsByEnum.HEALTH,991,'New confirmed health value wins');
assert.equal(updatedCole.statsByEnum.MANA,680,'Last verified mana is retained');
assert.equal(updatedCole.professions.find(p=>p.name==='Alchemie').current,74,'Last verified skill survives');
assert.equal(updatedCole.professions.find(p=>p.name==='Alchemie').unverified,true,'Fallback skill stays visibly unverified');
assert.equal(updatedCole.equipment[0].item,'QA neuer Stab aus der Armory','Old equipment remains available');
assert.equal(updatedCole.talents,'Arkan: 7','Last known talent distribution remains available');
assert.equal(updatedCole.imageUrl,cole.imageUrl,'Last available image remains visible');
const failed=structuredClone(data);
failed.generatedAt='2026-11-28T16:01:00.000Z';
failed.characters.find(c=>c.slug==='cole-dalton').scrapeOk=false;
const preserved=mergeProfiles(partial,failed);
assert.equal(ui.applyServerPayload({data:preserved},{live:true,success:3}),true);
assert.equal(ui.getDisplayedData().characters.find(c=>c.slug==='cole-dalton').level,cole.level,'Failed fetch cannot roll back a confirmed level');
assert.equal(ui.getDisplayedData().characters.find(c=>c.slug==='cole-dalton').scrapeOk,false,'Reused data are marked stale');
assert.ok(nodes.get('#status').textContent.includes('3 von 4 Profilen'),'Partial refresh clearly reported');
assert.ok(css.includes('.stale-value{'),'Stale-value formatting available');


/* Asset performance: a phone must not preload a desktop scene, and the
   service worker must use the exact URLs referenced by live CSS. */
const workerAssetList=read('sw.js');
const getAssetVersion=asset=>{
  const marker=asset+'?v=';
  const suffix=css.split(marker)[1]?.split('"')[0];
  return suffix?marker+suffix:null;
};
const expectedHero=getAssetVersion('skyborne-horizon.svg');
const expectedMobileHero=getAssetVersion('skyborne-mainstreet-mobile.svg');
assert.ok(expectedHero&&expectedMobileHero,'Both hero scenes must be referenced');
assert.ok(heroHtml.includes('media="(min-width: 741px)" href="/'+expectedHero+'"'),'Desktop hero preloaded only at desktop widths');
assert.ok(heroHtml.includes('media="(max-width: 740px)" href="/'+expectedMobileHero+'"'),'Mobile hero preloaded only on phones');
for(const id of ['cole','dolly','chucky','viola']){
  const fromCss=getAssetVersion('/scene-'+id+'.svg');
  assert.ok(fromCss&&workerAssetList.includes(fromCss),'Service worker uses live CSS scene URL for '+id);
}


/* Typeface contract: exactly two font stacks, one intentional italic and
   a small set of reusable label/body sizes across all character cards. */
const typeGuide=read('TYPOGRAFIE.md');
assert.ok(heroHtml.includes('Noch keine Legenden, aber schon gesucht.'),'Correct German headline punctuation');
assert.ok(!heroHtml.includes('Noch keine Legenden. Aber schon gesucht.'),'No obsolete slogan');
const heroBottom=heroHtml.split('<div class="hero-bottomline">')[1]?.split('</div>')[0];
assert.ok(heroBottom?.includes('CHUCKY · COLE · DOLLY · VIOLA'),'All four names still in order');
assert.ok(!heroBottom?.includes('EU · PvP'),'EU-PvP is not duplicated at the bottom of the title image');
assert.ok(heroHtml.includes('ALLIANZ · EU-PVP'),'Server info remains in the top-right header');
assert.ok(!heroHtml.includes('━━━━━━━━ • ━━━━━━━━') && !heroHtml.includes('footer-ornament'),'No decorative text line in footer');
assert.ok(!css.includes('.footer-ornament'),'Orphan footer style removed');
assert.ok(css.includes('justify-content:center;text-align:center'),'Names are centered in header');
for(const token of ['--type-caption:', '--type-small:', '--type-body:', '--type-lead:', '--leading-copy:', '--tracking-label:']){
  assert.ok(css.includes(token),'Shared typography token '+token);
}
assert.equal((css.match(/font-style:italic|font:italic/g)||[]).length,2,'Only Die and the third hero claim use italic styling');
for(const selector of ['.hero-story{','.roster-title p{','.refresh-hint{']){
  const block=css.split(selector)[1]?.split('}')[0]||'';
  assert.ok(block.includes('font-family:var(--body)'),selector+' uses the information font');
  if(selector==='.hero-story{')assert.ok(block.includes('font-style:italic'),selector+' is intentionally italic');
  else assert.ok(block.includes('font-style:normal'),selector+' is not italic');
}
assert.ok(css.includes('.hero-story{margin:14px 0 0;color:#f8dfb5')&&css.includes('font-weight:700'),'Motto remains readable as the third hero hierarchy level');
assert.ok(!css.includes('font-size:.43rem'),'Ultra-small phone header text removed');
assert.ok(!css.includes('font-weight:850')&&!css.includes('font-weight:900'),'Excessively heavy weight variants removed');
assert.ok(typeGuide.includes('Western-/Titelschrift')&&typeGuide.includes('Informationsschrift'),'Typography mapping is documented');

console.log('UI QA: per-character tabs, hunter companion, simplified XP, stats, profession order, quest details, rarity and gear: OK');

const questMediaFixture={slug:'cole-dalton',activeQuests:[{id:1,name:'Testquest'},{id:2,name:'Andere Quest'}]};
const markerCount=html=>(html.match(/src="\/quest-marker.png"/g)||[]).length;
assert.equal(markerCount(ui.questsPanel(questMediaFixture,{},{})),2,'Standard marker without quest details');
assert.equal(markerCount(ui.questsPanel(questMediaFixture,{}, {1:{title:'Testquest',description:'Testbeschreibung',area:'Testgebiet'}})),2,'Partial catalog uses same marker');
const legacyQuest=ui.questsPanel(questMediaFixture,{}, {1:{title:'Testquest',questImageUrl:'https://test.public.blob.vercel-storage.com/media/npc/54/portrait-test.jpg',questStartName:'Testgeber',questStartSource:'ForeverDB.net'}});
assert.equal(markerCount(legacyQuest),2,'Legacy quest portrait metadata never changes the standard marker');
assert.ok(!legacyQuest.includes('portrait-test.jpg')&&!legacyQuest.includes('Testgeber'),'Retired optional quest giver display is ignored');
assert.ok(read('sw.js').includes('"/quest-marker.png"'),'Original marker available offline');

const searchInputBody=source.slice(source.indexOf('function workshopSearchInput('),source.indexOf('function renderWorkshop(){'));
assert.ok(!searchInputBody.includes('renderWorkshop()'),'Typing never replaces the search input');
const autoCompleteBody=source.slice(source.indexOf('async function searchWorkshop('),source.indexOf('async function selectWorkshopItem('));
assert.ok(autoCompleteBody.includes('renderWorkshopSuggestions()')&&!autoCompleteBody.includes('renderWorkshop()')&&!autoCompleteBody.includes('.focus(')&&!autoCompleteBody.includes('setSelectionRange'),'Async suggestions cannot steal focus or reset cursor');
assert.ok(autoCompleteBody.includes('request===workshopSearchEpoch'),'Out-of-order autocomplete responses are discarded');
assert.ok(source.includes("if(existingShell&&existingShell.querySelector('#workshopSearch'))")&&source.includes('if(child!==searchPanel)child.remove()'),'Full refresh keeps the original search field mounted');
assert.ok(css.includes('.workshop-suggestions[hidden]{display:none}'),'Empty result list does not cover the search field');

const groupedBasic=ui.professionRows([{id:182,name:'Kräuterkunde',current:65,max:150,iconUrl:'https://blob.example/herbalism.jpg',knownRecipes:[{id:1,name:'Kräuterkunde',iconUrl:'https://blob.example/wrong.jpg',reagents:[]},{id:2,name:'Kräuterkunde',reagents:[]},{id:3,name:'Räucherkerze',craftedItem:{id:3,name:'Räucherkerze'},reagents:[{name:'Friedensblume',quantity:1}]}]}]);
assert.equal((groupedBasic.match(/<strong>Kräuterkunde<\/strong>/g)||[]).length,1);
assert.ok(!groupedBasic.includes('wrong.jpg')&&groupedBasic.includes('Rezepte &amp; Fähigkeiten · 2'));
assert.ok(ui.recipeRows([{name:'Unvollständig',recipeDetailsStatus:'unavailable'}]).includes('Rezeptdetails derzeit nicht vollständig verfügbar'));

const sortFixture=['Erste Hilfe','Alchemie','Bergbau','Kräuterkunde','Angeln','Kochkunst','Kürschnerei','Lederverarbeitung'];
const expectedOrder=['Kräuterkunde','Kürschnerei','Bergbau','Alchemie','Lederverarbeitung','Angeln','Kochkunst','Erste Hilfe'];
for(let i=0;i<sortFixture.length;i++){
 const shuffled=[...sortFixture.slice(i),...sortFixture.slice(0,i)];
 assert.deepEqual(orderedNames(shuffled),expectedOrder);
 assert.deepEqual(orderedNames(shuffled.reverse()),expectedOrder);
}
const orderRecipes=[{id:30,name:'Zangenhappen'},{id:10,name:'Einfaches Lagerfeuer'},{id:20,name:'Glänzender Kleinfisch'}];
assert.equal(ui.recipeRows(orderRecipes),ui.recipeRows([...orderRecipes].reverse()),'Recipe rendering independent of incoming order');
assert.deepEqual(ui.sortNamedRecords(orderRecipes).map(x=>x.name),['Einfaches Lagerfeuer','Glänzender Kleinfisch','Zangenhappen']);
const questOrderFixture=[{id:1,name:'A Englisch'},{id:2,name:'Z Englisch'},{id:3,name:'B Englisch'}];
const questOrderCatalog={1:{title:'Zuerst?'},2:{title:'Abenteuer'},3:{title:'Mitte'}};
const questOrderGroup={byId:new Map([[1,{open:[1]}],[2,{open:[1]}],[3,{open:[1,2]}]])};
assert.deepEqual(ui.sortQuestRecords(questOrderFixture,questOrderGroup,questOrderCatalog).map(x=>x.id),[3,2,1],'Quest grouping uses open counts and displayed localized title');
assert.deepEqual(ui.sortQuestRecords([...questOrderFixture].reverse(),questOrderGroup,questOrderCatalog).map(x=>x.id),[3,2,1]);
const rankFixture=[{id:1,name:'Frostblitz',rank:'Rang 1'},{id:2,name:'Frostblitz',rank:'Rang 2'},{id:3,name:'Arkane Intelligenz',rank:''}];
assert.deepEqual(ui.highestKnownClassAbilities(rankFixture),ui.highestKnownClassAbilities([...rankFixture].reverse()));
assert.deepEqual(ui.highestKnownClassAbilities(rankFixture).map(x=>x.id),[3,2]);
const comparisonFixture=[{slug:'cole-dalton',name:'Cole Dalton',professions:[{id:185,name:'Kochkunst',current:143,max:150,knownRecipes:orderRecipes}]}];
assert.deepEqual(ui.cmpSectionRows('professions',comparisonFixture),ui.cmpSectionRows('professions',[{...comparisonFixture[0],professions:[{...comparisonFixture[0].professions[0],knownRecipes:[...orderRecipes].reverse()}]}]));

const repOrderFixture=['Ironforge','Zirkel des Cenarius','Darnassus','Stormwind','Gnomeregangnome','Kirin Tor','Der Hohe Orden','Druiden der Nachtklaue'].map((name,i)=>({id:i+1,name,standing:{tier:3,value:i*100,max:3000,name:'Neutral'}}));
const repExpected=['Darnassus','Der Hohe Orden','Druiden der Nachtklaue','Gnomeregangnome','Ironforge','Kirin Tor','Stormwind','Zirkel des Cenarius'];
assert.deepEqual(ui.displayOrder('alphabetical',repOrderFixture).map(r=>r.name),repExpected);
for(let i=0;i<repOrderFixture.length;i++){
 const shuffled=[...repOrderFixture.slice(i),...repOrderFixture.slice(0,i)].reverse();
 assert.equal(ui.reputationPanel({reputations:shuffled}),ui.reputationPanel({reputations:repOrderFixture}));
 assert.deepEqual(ui.cmpSectionRows('reputation',[{slug:'cole-dalton',reputations:shuffled}]),ui.cmpSectionRows('reputation',[{slug:'cole-dalton',reputations:repOrderFixture}]));
}
const talentFixture=[{name:'Feuer',spentPoints:2,talents:[{name:'Zündeln',rank:1},{name:'Entzünden',rank:1}]},{name:'Arkan',spentPoints:1,talents:[{name:'Arkane Konzentration',rank:1}]}];
assert.equal(ui.talentPanel({talentDetails:talentFixture}),ui.talentPanel({talentDetails:[...talentFixture].reverse().map(t=>({...t,talents:[...t.talents].reverse()}))}));
assert.throws(()=>ui.displayList('unknown-policy',[],x=>x),/Unbekannte Anzeigesortierung/);
assert.deepEqual(ui.displayOrder('searchRelevance',repOrderFixture),repOrderFixture,'Search ranking stays intact');
assert.deepEqual(ui.displayOrder('rankedOffers',repOrderFixture),repOrderFixture,'Preferred offers are not changed by display');

const talentCatalogFixture={classes:{8:{classId:8,trees:[{id:1,name:'Arkan',talents:[{id:101,profileId:201,name:'Talent A',row:0,column:0,maxRank:5,requiredLevel:10,spellId:301,rankSpellIds:[301,301,301,301,301],descriptions:['Text'],prerequisites:[]},{id:102,profileId:202,name:'Talent B',row:1,column:2,maxRank:1,requiredLevel:15,spellId:302,rankSpellIds:[302],descriptions:['Text'],prerequisites:[{id:101,rank:5,conditionKnown:true}]}]},{id:2,name:'Feuer',talents:[{id:103,profileId:203,name:'Talent C',row:0,column:1,maxRank:1,requiredLevel:10,spellId:303,rankSpellIds:[303],descriptions:['Text'],prerequisites:[]}]},{id:3,name:'Frost',talents:[{id:104,profileId:204,name:'Talent D',row:0,column:3,maxRank:1,requiredLevel:10,spellId:304,rankSpellIds:[304],descriptions:['Text'],prerequisites:[]}]}]}}};
const talentChar={slug:'qa',classId:8,level:15,talentDetailsVerified:true,talentDetails:[{name:'Arkan',spentPoints:5,talents:[{id:201,spellId:301,rank:5}]},{name:'Feuer',spentPoints:0,talents:[]},{name:'Frost',spentPoints:0,talents:[]}]};
ui.setTalentCatalog(talentCatalogFixture);
const personal=ui.personalTalentRanks(talentChar,talentCatalogFixture.classes[8]);
assert.equal(personal.verified,true);assert.equal(personal.ranks.get(101),5);assert.equal(ui.talentNodeStatus(talentCatalogFixture.classes[8].trees[0].talents[1],talentCatalogFixture.classes[8].trees[0],personal,15),'unlocked');
const visual=ui.talentPanel(talentChar);assert.ok(visual.includes('5/5')&&visual.includes('0/1')&&visual.includes('grid-row:2;grid-column:3')&&visual.includes('data-talent-tree="2"')&&visual.includes('data-talent-tree="3"'));
assert.ok(!visual.includes('Talentplanung aktivieren'));assert.equal(ui.personalTalentRanks({...talentChar,talentDetails:[{name:'Arkan',spentPoints:5,talents:[{id:999,rank:5}]}]},talentCatalogFixture.classes[8]).verified,false);
assert.ok(ui.talentPanel({...talentChar,talentDetailsVerified:false}).includes('?/5'));
assert.equal(ui.talentNodeStatus({...talentCatalogFixture.classes[8].trees[0].talents[1],prerequisites:[{id:101,rank:5,conditionKnown:false}]},talentCatalogFixture.classes[8].trees[0],personal,15),'unknown');

assert.ok(ui.talentGraph(talentCatalogFixture.classes[8].trees[0],personal,15,false,0).includes('dir="ltr"'));
assert.ok(ui.talentGraph(talentCatalogFixture.classes[8].trees[0],personal,15,false,0).includes('--talent-rows:7'));

// An omitted tree or omitted talent array must not be represented as zero.
for(const details of [[],talentChar.talentDetails.slice(0,1),talentChar.talentDetails.map((t,i)=>i===1?{...t,talents:undefined}:t),[talentChar.talentDetails[0],talentChar.talentDetails[1],talentChar.talentDetails[1]]]){
 const c={...talentChar,talentDetails:details};
 assert.equal(ui.personalTalentRanks(c,talentCatalogFixture.classes[8]).verified,false);
 assert.ok(ui.talentPanel(c).includes('Talentstand nicht bestätigt'));
}

// The planner's selected Legacy rank must affect the graph and detail, never the character's own unconfirmed rank.
const earlyNode={id:123,name:'Testtalent',row:0,column:0,maxRank:1,requiredLevel:10,requiredPoints:0,prerequisites:[],descriptions:['? Mana'],descriptionSources:['ForeverDB deutscher Clienttext']};
const earlyTree={id:1,talents:[earlyNode]};
const earlyPersonal={verified:true,ranks:new Map()};
assert.equal(ui.talentNodeStatus(earlyNode,earlyTree,earlyPersonal,5),'unknown');
assert.equal(ui.talentNodeStatus(earlyNode,earlyTree,{...earlyPersonal,plannedLegacyRank:5},5),'unlocked');
assert.equal(ui.talentNodeStatus(earlyNode,earlyTree,{...earlyPersonal,plannedLegacyRank:5},4),'unknown');
const earlyDetail=ui.talentNodeDetail(earlyNode,earlyTree,{...earlyPersonal,plannedLegacyRank:5},5,false,{planned:true});
assert.ok(earlyDetail.includes('Mit Talentiert Rang 5 ab Stufe 5 (regulär 10)'));
assert.ok(earlyDetail.includes('nicht aufgelöste Angaben')&&!earlyDetail.includes('? Mana'));
console.log('Talent display: effective Legacy gate and no unresolved tokens: OK');

const aliasTree={id:11363,name:'Verstärkung',sourceName:'Verstärk',talents:[{id:124,profileId:124,maxRank:1,rankSpellIds:[124]}]};
const aliasChar={talentDetailsVerified:true,talentDetails:[{name:'Verstärk',spentPoints:1,talents:[{id:124,rank:1,spellId:124}]}]};
assert.equal(ui.personalTalentRanks(aliasChar,{trees:[aliasTree]}).verified,true);
assert.equal(ui.personalTalentRanks({...aliasChar,talentDetails:[{...aliasChar.talentDetails[0],name:'Verstärkung'}]},{trees:[aliasTree]}).verified,true);
assert.equal(ui.personalTalentRanks({...aliasChar,talentDetails:[{...aliasChar.talentDetails[0],name:'Nicht zugeordnet'}]},{trees:[aliasTree]}).verified,false);

// The actual official snapshot omits unused trees. Trust it only when the
// verified summary, every reported tree total and unique ID/spell all match.
const sparseTalentChar={...talentChar,talentsVerified:true,talents:'Arkan: 5',talentDetails:talentChar.talentDetails.slice(0,1)};
const sparseClass=talentCatalogFixture.classes[8];
const sparseState=ui.personalTalentRanks(sparseTalentChar,sparseClass);
assert.equal(sparseState.verified,true);assert.equal(sparseState.coverage,'verified_reported_trees');assert.equal(sparseState.ranks.get(101),5);assert.equal(sparseState.points.get(2),0);assert.equal(sparseState.points.get(3),0);
for(const c of [{...sparseTalentChar,talentsVerified:false},{...sparseTalentChar,talents:'Arkan: 6'},{...sparseTalentChar,talentDetails:[]},{...sparseTalentChar,talentDetails:[{...sparseTalentChar.talentDetails[0],talents:[{id:201,rank:5}]}]},{...sparseTalentChar,talentDetails:[{...sparseTalentChar.talentDetails[0],talents:[{id:201,rank:5,spellId:999}]}]},{...sparseTalentChar,talentDetails:[{...sparseTalentChar.talentDetails[0],spentPoints:4}]},{...sparseTalentChar,talentDetails:[sparseTalentChar.talentDetails[0],sparseTalentChar.talentDetails[0]]}])assert.equal(ui.personalTalentRanks(c,sparseClass).verified,false);
assert.equal(ui.personalTalentRanks(sparseTalentChar,{...sparseClass,personalMappingUnverified:true}).verified,false);
assert.equal(ui.personalTalentRanks(sparseTalentChar,{...sparseClass,personalMappingUnverified:true,personalMappingUnverifiedTalentIds:[102]}).verified,true);
assert.equal(ui.personalTalentRanks(sparseTalentChar,{...sparseClass,personalMappingUnverified:true,personalMappingUnverifiedTalentIds:[101]}).verified,false);
console.log('Sparse verified Armory snapshot, exact ID/rank/spell, scoped ambiguous mapping: OK');


// F16: raw character values are not a strength ranking across classes or
// levels, and stale values must never determine a highlighted maximum.
{
  const c=(classId,level,value,stale=false)=>({slug:'qa-'+classId+'-'+value,classId,level,scrapeOk:!stale,statsDetails:[{enum:'HEALTH',name:'Gesundheit'}],statsByEnum:{HEALTH:value},statsFreshEnums:['HEALTH']});
  const health=chars=>ui.cmpSectionRows('stats',chars).find(row=>row.includes('Gesundheit'));
  assert.ok(!/compare-(best|worst|middle)/.test(health([c(8,20,100),c(3,20,200)])));
  assert.ok(!/compare-(best|worst|middle)/.test(health([c(8,20,100),c(8,21,200)])));
  assert.ok(!/compare-(best|worst|middle)/.test(health([c(8,20,100),c(8,20,200,true)])));
  assert.ok(/compare-best/.test(health([c(8,20,100),c(8,20,200)])));
}


// F11: two tabs share only a short-lived version hint; lock contention,
// unsupported locks, denied storage and failed requests never block later checks.
{
  const values=new Map();
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  let now=100000,calls=0,busy=false,finish;
  const locks={async request(key,options,callback){
    assert.equal(options.ifAvailable,true);
    if(busy)return callback(null);
    busy=true;try{return await callback({name:key})}finally{busy=false}
  }};
  const delayed=()=>{calls++;return new Promise(resolve=>{finish=resolve});};
  const first=ui.sharedVersionCheck({storage,locks,fetchVersion:delayed,clock:()=>now});
  assert.equal(await ui.sharedVersionCheck({storage,locks,fetchVersion:delayed,clock:()=>now}),null);
  assert.equal(calls,1);
  finish('public-version-1');
  assert.equal(await first,'public-version-1');
  assert.equal(await ui.sharedVersionCheck({storage,locks,fetchVersion:delayed,clock:()=>now}),'public-version-1');
  assert.equal(calls,1);
  now+=90001;
  assert.equal(await ui.sharedVersionCheck({storage,locks,fetchVersion:async()=>{calls++;return 'public-version-2'},clock:()=>now}),'public-version-2');
  assert.equal(calls,2);
  assert.deepEqual(Object.keys(JSON.parse([...values.values()][0])).sort(),['checkedAt','version']);
  const denied={getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}};
  assert.equal(await ui.sharedVersionCheck({storage:denied,locks:null,fetchVersion:async()=>'fallback',clock:()=>now}),'fallback');
  const rejectedLocks={request:async()=>{throw Error('unsupported')}};
  assert.equal(await ui.sharedVersionCheck({storage:denied,locks:rejectedLocks,fetchVersion:async()=>'fallback-2',clock:()=>now}),'fallback-2');
}


// Both arrival order and persisted generation matter. A forced response
// cannot roll back a newer failed snapshot even when its request is newer.
{
  const fresh={...structuredClone(data.characters[0]),slug:'qa-order',name:'QA Order',scrapeOk:true,statsVerified:true,statsFreshEnums:['ARMOR'],statsFreshKeys:['Rüstung'],statsByEnum:{ARMOR:100},statsDetails:[{enum:'ARMOR',name:'Rüstung',value:100}],stats:{Rüstung:100}};
  const older={data:{generatedAt:'2098-01-01T00:00:00.000Z',characters:[fresh]},dataVersion:{version:'qa-old'}};
  const failed={data:{generatedAt:'2098-01-01T00:00:00.001Z',characters:[{...fresh,scrapeOk:false,statsVerified:false,statsFreshEnums:[],statsFreshKeys:[]}]},dataVersion:{version:'qa-failed'}};
  const oldRequest=ui.beginPayloadRequest(),refreshRequest=ui.beginPayloadRequest();
  assert.equal(ui.applyServerPayload(failed,{force:true,requestSequence:refreshRequest}),true);
  assert.equal(ui.applyServerPayload(older,{force:true,requestSequence:oldRequest}),false);
  assert.equal(ui.applyServerPayload(older,{force:true}),false);
  assert.equal(ui.applyServerPayload({...older,data:{...older.data,generatedAt:failed.data.generatedAt}},{force:true,requestSequence:oldRequest}),false);
  assert.ok(nodes.get('#cards').innerHTML.includes('letzter Stand'));
  const recovery={...older,data:{...older.data,generatedAt:'2098-01-01T00:00:00.002Z'},dataVersion:{version:'qa-recovered'}};
  assert.equal(ui.applyServerPayload(recovery,{force:true}),true);
  assert.ok(!nodes.get('#cards').innerHTML.includes('Rüstung <span class="stale-value"'));
}
