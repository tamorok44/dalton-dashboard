import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync,mkdirSync,writeFileSync,statSync,createReadStream} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {HUNTER_PET_RULEBOOK_VERSION} from '../hunter-pets.js';
import {createTalentPlannerHandler} from './talent-planner-api.mjs';
import {correctTalentDisplay} from './talent-display-corrections.mjs';
import coverage from '../data/talent-planning/coverage-2026-11-25.json' with {type:'json'};
import release from '../data/talent-planning/release-catalog.json' with {type:'json'};
import proofs from '../data/talent-planning/catalog-proofs-2026-11-25.json' with {type:'json'};

const root=fileURLToPath(new URL('../',import.meta.url)),reportDir=resolve(process.env.DALTON_BROWSER_REPORT||'browser-report');
mkdirSync(reportDir,{recursive:true});
const tool=process.env.DALTON_PLAYWRIGHT_MODULE;
assert.ok(tool,'Provide the separately installed pinned Playwright module');
const pw=await import(pathToFileURL(resolve(tool)).href);
const engine=process.env.DALTON_BROWSER||'chromium';
assert.ok(['chromium','firefox','webkit'].includes(engine));
const rules=release.rulePacks.find(p=>p.revision==='mage-arcane-dungeons-rank0-71139');
const proof=proofs.catalogs.find(p=>p.proof.classId===8&&p.sourceRevision===rules.sourceRevision).proof;
const names={1:'Krieger',2:'Paladin',3:'Jäger',4:'Schurke',5:'Priester',7:'Schamane',8:'Magier',9:'Hexenmeister',11:'Druide'};
const roster=Object.keys(coverage.classes).map(id=>({slug:'qa-class-'+id,name:'QA '+names[id],player:'Browser-Test',class:names[id],classId:Number(id),level:15,race:'Testvolk',faction:'Allianz',gameStringsVerified:true,
  url:'https://foreverspec.com/de/armory/eu/qa-class-'+id+'/',blizzardCharacterId:700+Number(id),scrapedAt:new Date().toISOString(),scrapeOk:true,stats:{},statsDetails:[],statsByEnum:{},equipment:[],professions:[],talentDetailsVerified:false}));
const now=Date.now(),checkedAt=new Date(now).toISOString();
const observation={status:'observed',checkedAt,checkedAtMs:now,revisionSince:checkedAt,clientBuild:rules.clientBuild,hotfixRevision:rules.hotfixRevision};
const currentProofs=proofs.catalogs.filter(c=>c.sourceRevision===rules.sourceRevision);
const master={classes:Object.fromEntries(currentProofs.map(c=>[c.proof.classId,c.proof])),classMechanicsRevisions:Object.fromEntries(currentProofs.map(c=>[c.proof.classId,c.catalogRevision])),stale:false,checkedAt,sourceRevision:rules.sourceRevision,sourceFreshAt:{raw:checkedAt,localized:checkedAt}};
let providerReads=0;
const handler=createTalentPlannerHandler({enabled:()=>true,roster:async()=>({data:{characters:roster}}),observe:async()=>{providerReads++;return observation},master:async()=>master,clock:()=>now,
 project:async p=>({...p,trees:p.trees.map(t=>{
   const rowColumns=new Map();
   return {...t,name:coverage.classes[p.classId].find(s=>s.treeId===t.id).treeName,talents:[...t.talents].sort((a,b)=>a.row-b.row||a.id-b.id).map(n=>{
     const col=rowColumns.get(n.row)||0;rowColumns.set(n.row,col+1);
     // Synthetic coordinates and labels for rendering tests; not a client attestation.
     return {...n,column:col,profileId:n.id,name:'Testtalent '+n.id,descriptions:Array(n.maxRank).fill('Deutscher Testtext für diesen Talentrang.'),descriptionSources:Array(n.maxRank).fill('Testdaten'),iconUrl:null};
   })};
 })})});
const fixtureClass=p=>({...p,trees:p.trees.map(t=>{const columns=new Map();return {...t,name:coverage.classes[p.classId].find(s=>s.treeId===t.id).treeName,talents:[...t.talents].sort((a,b)=>a.row-b.row||a.id-b.id).map(n=>{const column=columns.get(n.row)||0;columns.set(n.row,column+1);return {...n,column,profileId:n.id,name:'Testtalent '+n.id,descriptions:Array(n.maxRank).fill('Deutscher Testtext'),descriptionSources:Array(n.maxRank).fill('Testdaten'),iconUrl:null}})}})});
const displayMaster={...master,classes:Object.fromEntries(currentProofs.map(c=>[c.proof.classId,fixtureClass(c.proof)]))};
const displayCatalog={classes:Object.fromEntries(Object.entries(displayMaster.classes).map(([id,c])=>[id,correctTalentDisplay(c,displayMaster)])),stale:false,missingClassIds:[],fallbackClassIds:[]};
for(const c of roster.filter(c=>[2,3,11].includes(c.classId))){c.talentDetailsVerified=true;c.talentDetails=displayMaster.classes[c.classId].trees.map(t=>({name:t.name,spentPoints:0,talents:[]}));}
const mageCharacter=roster.find(c=>c.classId===8),mageFrost=displayMaster.classes[8].trees.find(t=>t.id===11601),mageNode=mageFrost.talents.find(n=>n.id===105779);
mageCharacter.talentDetailsVerified=true;mageCharacter.talentsVerified=true;mageCharacter.talents='Frost: 3';mageCharacter.talentDetails=[{name:'Frost',spentPoints:3,talents:[{id:mageNode.profileId,rank:3,spellId:mageNode.rankSpellIds[0]}]}];
// Deliberately reproduce an old stored record that still carries fresh flags
// after a failed profile fetch. The browser and pet calculation must defend
// independently of the server projection.
const staleHunter={...roster.find(c=>c.classId===3),scrapeOk:false,statsVerified:true,
  stats:{Rüstung:100},statsByEnum:{ARMOR:100},statsDetails:[{enum:'ARMOR',name:'Rüstung',value:100}],
  statsFreshEnums:['ARMOR'],statsFreshKeys:['Rüstung'],hunterPetsVerified:true,hunterPetsCheckedAt:checkedAt,
  hunterPets:{active:[{name:'QA Fuchs',level:15,active:true,family:{id:319,slug:'fox',name:'Fuchs'}}],stable:[]}};
const browserRoster=roster.map(c=>c.classId===3?staleHunter:c);
const browserPetRules={rulebookVersion:HUNTER_PET_RULEBOOK_VERSION,checkedAt,overall:'review_required',rules:{
  ...Object.fromEntries(['pet.scaling.armor','pet.health.global','pet.scaling.health','pet.hit.source','pet.autoswing.damage','pet.mend','pet.focus'].map(id=>[id,{status:'verified'}])),
  'pet.focus.maximum':{status:'review_required'}
}};

let plannerRequests=0,discoveryBytes=0,pathBytes=0,unexpected=[],displayRequests=0;
const vercelConfig=JSON.parse(readFileSync(resolve(root,'vercel.json'),'utf8'));
const cspCandidate=vercelConfig.headers.flatMap(x=>x.headers).find(x=>x.key==='Content-Security-Policy')?.value;
assert.ok(cspCandidate,'CSP candidate must be exercised in browser fixture');
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'};
let offlineFixture=false,refreshRequests=0;
const offlineRequests=new Set();
const syntheticRefreshCode='synthetic-browser-refresh-code-0123456789';
const server=createServer(async(req,res)=>{
 if(offlineFixture){
   offlineRequests.add(req.method+' '+new URL(req.url,'http://127.0.0.1').pathname);
   if(offlineFixture==='socket-abort')req.socket.destroy();
   else{res.writeHead(503,{'Cache-Control':'no-store'});res.end();}
   return;
 }
 try{
 const url=new URL(req.url,'http://127.0.0.1');
 const send=(status,body)=>{const json=JSON.stringify(body);res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(json);return Buffer.byteLength(json)};
 if(url.pathname==='/api/characters'&&url.searchParams.get('view')==='talent-planner'){
   plannerRequests++;
   const query=Object.fromEntries(url.searchParams);
   if(query.character==='qa-class-1'&&!query.tree)await new Promise(r=>setTimeout(r,120));
   let code=200;
   await handler({method:'GET',query},{setHeader(){},status(v){code=v;return this},json(body){const bytes=send(code,body);if(query.tree)pathBytes=Math.max(pathBytes,bytes);else discoveryBytes=Math.max(discoveryBytes,bytes)}});
   return;
 }
 if(url.pathname==='/api/characters'&&url.searchParams.get('view')==='talents'){displayRequests++;return send(200,displayCatalog)}
 if(url.pathname==='/api/characters')return send(200,{data:{generatedAt:checkedAt,characters:browserRoster},petRules:browserPetRules,dataVersion:{version:'qa-browser-v1'}});
 if(url.pathname==='/api/refresh'){
   refreshRequests++;
   if(req.method!=='POST')return send(405,{error:'Method not allowed'});
   if(req.headers.authorization!=='Bearer '+syntheticRefreshCode)return send(401,{error:'Nicht autorisiert'});
   return send(200,{data:{generatedAt:checkedAt,characters:browserRoster},petRules:browserPetRules,dataVersion:{version:'qa-browser-v1'},success:roster.length-1});
 }
 if(url.pathname==='/api/data-version')return send(200,{version:'qa-browser-v1'});
 if(url.pathname==='/qa-sw-shell'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end('<!doctype html><title>Isolated service worker test</title>')}
 if(url.pathname.startsWith('/api/')){unexpected.push(url.pathname);return send(404,{ok:false})}
 const pathname=url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname);
 const file=resolve(root,'.'+pathname);
 if(!file.startsWith(root.endsWith(sep)?root:root+sep)||!statSync(file).isFile())throw Error('Not found');
 res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store',...(extname(file)==='.html'?{'Content-Security-Policy':cspCandidate}:{})});createReadStream(file).pipe(res);
 }catch{if(!res.headersSent)res.writeHead(404);res.end('Not found')}
});
await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok)});
const origin='http://127.0.0.1:'+server.address().port;
const browser=await pw[engine].launch({headless:true});
const cases=[{name:'desktop',options:{viewport:{width:1440,height:900}}},{name:'tablet',options:{viewport:{width:768,height:1024},hasTouch:true}},{name:'compact',options:{viewport:{width:320,height:720}}}];
if(engine==='chromium')cases.push({name:'android',options:{...pw.devices['Pixel 7']}});
if(engine==='webkit')cases.push({name:'iphone',options:{...pw.devices['iPhone 13']}});
// Offline app-shell assets must include new imports; no live data are cached.
const shell=readFileSync(resolve(root,'sw.js'),'utf8'),index=readFileSync(resolve(root,'index.html'),'utf8');
assert.ok(shell.includes('"/talent-text-quality.js"'),'localization helper not precached');
assert.ok(shell.includes('"/talent-personal-state.js"'),'personal state helper not precached');
for(const asset of [...index.matchAll(/(?:src|href)="(\/(?:app\.js|styles\.css)\?v=[^"]+)"/g)].map(m=>m[1]))assert.ok(shell.includes('"'+asset+'"'),'app-shell cache/version mismatch '+asset);
const scriptBytes=readFileSync(resolve(root,'talent-planner.js'));
const report={engine,platform:process.platform,fixture:'synthetic roster and graph labels/coordinates, real approved plan engine; no live services',rawScriptBytes:scriptBytes.length,gzipScriptBytes:gzipSync(scriptBytes).length,cases:[]};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function p95(values){const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)]}
try{
 assert.ok(report.rawScriptBytes<=40000&&report.gzipScriptBytes<=12000,'Talent planner JS size budget exceeded');
 for(const item of cases){
  const context=await browser.newContext({...item.options,serviceWorkers:'block',locale:'de-DE',reducedMotion:'reduce'});
  await context.addInitScript(()=>{
    window.__qaCspViolations=[];
    document.addEventListener('securitypolicyviolation',event=>window.__qaCspViolations.push({directive:event.effectiveDirective,blocked:event.blockedURI,disposition:event.disposition}));
  });
  const page=await context.newPage(),errors=[],outside=[];
  let cdp=null;
  const baselineRequests=plannerRequests;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{const url=route.request().url();if(url.startsWith(origin+'/'))return route.continue();outside.push(url);return route.abort()});
  const result={name:item.name,status:'failed'};
  try{
   await page.goto(origin+'/#talentplaner');
   const character=page.locator('#talentPlannerCharacter');
   await character.waitFor({state:'visible'});
   assert.equal(await character.locator('option').count(),10);
   const talentNav=page.locator('[data-view-link="talentPlanner"]');
   assert.equal(await talentNav.isVisible(),true,'released tab visible without feature flag');
   const beforeRefresh=refreshRequests;
   const refreshDialog=page.locator('#refreshAuthorizationDialog');
   const refreshInput=page.locator('#refreshAuthorizationCode');
   await page.locator('#refreshButton').click();
   await refreshDialog.waitFor({state:'visible'});
   await refreshInput.fill('cancelled-synthetic-code');
   await refreshDialog.locator('button[value="cancel"]').click();
   await refreshDialog.waitFor({state:'hidden'});
   assert.equal(refreshRequests,beforeRefresh,'Cancelling must not contact the refresh endpoint');
   const deniedResponse=page.waitForResponse(r=>r.url().startsWith(origin+'/api/refresh?')&&r.status()===401);
   await page.locator('#refreshButton').click();
   await refreshDialog.waitFor({state:'visible'});
   assert.equal(await refreshInput.inputValue(),'','Cancelled code must not survive the dialog');
   await refreshInput.fill('invalid-synthetic-code');
   await refreshDialog.locator('button[value="confirm"]').click();
   await deniedResponse;
   await page.waitForFunction(()=>!document.querySelector('#refreshButton').disabled);
   assert.equal(refreshRequests,beforeRefresh+1,'Exactly one rejected refresh attempt');
   const refreshResponse=page.waitForResponse(r=>r.url().startsWith(origin+'/api/refresh?')&&r.status()===200);
   await page.locator('#refreshButton').click();
   await page.locator('#refreshAuthorizationDialog').waitFor({state:'visible'});
   assert.equal(await refreshInput.inputValue(),'','Rejected code must not survive the dialog');
   await refreshInput.fill(syntheticRefreshCode);
   await page.locator('#refreshAuthorizationDialog button[value="confirm"]').click();
   const authorizedRefresh=await refreshResponse;
   assert.equal(authorizedRefresh.request().method(),'POST');
   assert.equal((await authorizedRefresh.request().allHeaders()).authorization,'Bearer '+syntheticRefreshCode);
   assert.ok(!authorizedRefresh.url().includes(syntheticRefreshCode),'Credential must not be in URL');
   await page.waitForFunction(()=>!document.querySelector('#refreshButton').disabled);
   assert.equal(await talentNav.isVisible(),true,'refresh payload must never hide released tab');
   assert.equal(await refreshInput.inputValue(),'','Code must be cleared from the input');
   const stored=await page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
   assert.ok(!stored.includes(syntheticRefreshCode),'Refresh credential must not persist in browser storage');
   const repeatResponse=page.waitForResponse(r=>r.url().startsWith(origin+'/api/refresh?')&&r.status()===200);
   await page.locator('#refreshButton').click();
   const repeat=await repeatResponse;
   assert.equal((await repeat.request().allHeaders()).authorization,'Bearer '+syntheticRefreshCode);
   await page.waitForFunction(()=>!document.querySelector('#refreshButton').disabled);
   assert.equal(await refreshDialog.isVisible(),false,'Valid code may be reused in the current tab');
   assert.equal(refreshRequests,beforeRefresh+3,'Only rejected and two authorized attempts reach the fixture');
   await page.locator('[data-view-link="characters"]').click();
   await talentNav.click();
   await character.waitFor({state:'visible'});
   assert.equal(await character.locator('option').count(),10,'planner accessible again after refresh and navigation');
   const choose=async id=>{await character.selectOption('qa-class-'+id);await page.locator('#talentGuide-goal').waitFor({state:'visible'})};
   const goal=page.locator('#talentGuide-goal'),role=page.locator('#talentGuide-role'),spec=page.locator('#talentPlannerProfile'),rank=page.locator('#talentPlannerLegacy');
   // All classes, including currently unavailable classes, permit meaningful navigation.
   for(const id of Object.keys(coverage.classes)){
     await choose(id);await goal.selectOption('pvp');
     const roles=[...new Set(coverage.classes[id].flatMap(t=>t.roles))];
     if(roles.length>1){await role.waitFor({state:'visible'});await role.selectOption(roles.includes('tank')?'tank':roles[0])}
     else assert.equal(await role.count(),0);
     await spec.waitFor({state:'visible'});
     assert.equal(await page.locator('[data-plan-result]').count(),0);
     const defaultTree={1:'11670',2:'11541',3:'11370',4:'11572',5:'11608',7:'11363',8:'11601',9:'11636',11:'11347'}[Number(id)];
     const hasDefault=Boolean(defaultTree);
      assert.equal(await page.locator('button[type=submit].talent-planner-action').count(),hasDefault?1:0,'only a reviewed default may enable confirmation');
      if(hasDefault)assert.equal(await spec.inputValue(),defaultTree,'reviewed PvP default');
     assert.ok((await page.locator('.talent-guide-orientation').innerText()).includes('Plan fachlich freigegeben'));
     assert.equal(await spec.locator('option[value]:not([value=""])').count(),coverage.classes[id].filter(t=>t.roles.includes(roles.includes('tank')?'tank':roles[0])).length);
   }
   await choose(3);await goal.selectOption('pvp');
   assert.equal(await spec.inputValue(),'11370','reviewed Hunter PvP default among all three paths');
   await spec.selectOption('11371');assert.equal(await page.locator('button[type=submit].talent-planner-action').count(),1);
   await spec.selectOption('11370');assert.equal(await page.locator('button[type=submit].talent-planner-action').count(),1);
   await spec.selectOption('11372');assert.equal(await page.locator('button[type=submit].talent-planner-action').count(),1);
   await goal.selectOption('leveling');assert.equal(await spec.inputValue(),'11372');assert.equal(await page.locator('#talentGuide-playStyle').count(),0);
   await choose(2);await goal.selectOption('dungeons');await role.selectOption('tank');assert.equal(await spec.inputValue(),'11541');
   await choose(8);await goal.selectOption('pvp');
   assert.equal(await spec.inputValue(),'11601','reviewed group PvP default among released Mage plans');
   await spec.selectOption('11582');assert.equal(await page.locator('button[type=submit].talent-planner-action').count(),1);
   await spec.selectOption('11594');assert.equal(await page.locator('button[type=submit].talent-planner-action').count(),1);
   await spec.selectOption('11601');assert.equal(await page.locator('button[type=submit].talent-planner-action').count(),1);
   await choose(5);await goal.selectOption('pvp');await role.selectOption('damage');assert.equal(await spec.inputValue(),'11622');
   await choose(1);await goal.selectOption('dungeons');await role.selectOption('damage');assert.equal(await spec.inputValue(),'11650');await spec.selectOption('11657');assert.equal(await spec.inputValue(),'11657');
   await choose(9);await goal.selectOption('dungeons');assert.equal(await spec.inputValue(),'11637');await spec.selectOption('11629');assert.equal(await spec.inputValue(),'11629');
   await choose(8);await goal.selectOption('leveling');
   assert.equal(await spec.inputValue(),'11582','reviewed comparative recommendation should be preselected');
   assert.equal(await role.count(),0);
   assert.equal(await page.locator('#talentGuide-playStyle').count(),0);
   await spec.selectOption('11594');assert.equal(await spec.inputValue(),'11594','manual alternative retained');
   await spec.selectOption('11601');assert.equal(await page.locator('button[type=submit].talent-planner-action').count(),1);
   await spec.selectOption('11582');await rank.selectOption('');
   const beforeRank=plannerRequests;
   await page.locator('button[type=submit].talent-planner-action').click();
   assert.ok((await page.locator('#talentPlannerMessage').innerText()).includes('bestätige'));
   assert.equal(plannerRequests,beforeRank,'unconfirmed rank must be blocked before request');
   assert.equal(await rank.locator('option').count(),7);
   assert.ok(!(await rank.innerText()).includes('noch nicht freigegeben'));
   await rank.selectOption('5');await page.locator('button[type=submit].talent-planner-action').click();
   await page.locator('[data-plan-result] .talent-grid').waitFor({state:'visible'});
   assert.equal(await page.locator('.talent-planner-steps li').count(),11);
   assert.ok((await page.locator('[data-plan-result]').innerText()).includes('Die erlernten Talente weichen vom chronologischen Plan ab.'));
   assert.ok((await page.locator('[data-plan-result]').innerText()).includes('keine eigene Live-Lernprobe')||(await page.locator('[data-plan-result]').innerText()).includes('nicht durch eine eigene Live-Lernprobe'));
   await page.locator('#talentPlannerLevel').selectOption('54');assert.equal(await page.locator('.talent-planner-steps li').count(),50);
   await page.locator('#talentPlannerLevel').selectOption('55');assert.equal(await page.locator('.talent-planner-steps li').count(),51);
   await page.locator('#talentPlannerLevel').selectOption('5');
   await page.locator('.talent-node').first().click();
   assert.ok((await page.locator('.talent-requirements').innerText()).includes('Mit Talentiert Rang 5 ab Stufe 5'));
   await page.locator('#talentPlannerLevel').selectOption('15');
   const afterResolve=plannerRequests;
   const layout=await page.evaluate(()=>{
     const root=document.querySelector('#talentPlannerContent'),grid=root.querySelector('.talent-grid'),nodes=[...grid.querySelectorAll('.talent-node')];
     return {viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,rootWidth:root.clientWidth,rootScroll:root.scrollWidth,
       gridWidth:grid.clientWidth,gridScroll:grid.scrollWidth,buttons:nodes.length,minTarget:Math.min(...nodes.map(n=>n.getBoundingClientRect().width)),domNodes:root.querySelectorAll('*').length};
   });
   result.layout=layout;
   assert.ok(layout.rootScroll<=layout.rootWidth+2,'planner horizontal overflow '+JSON.stringify(layout));
   assert.ok(layout.gridScroll<=layout.gridWidth+6,'talent grid overflow '+JSON.stringify(layout));
   assert.ok(layout.minTarget>=32&&layout.domNodes<1500,'touch target / DOM budget '+JSON.stringify(layout));
   assert.ok(layout.documentWidth<=layout.viewport+2,'document horizontal overflow '+JSON.stringify(layout));
   await page.screenshot({path:resolve(reportDir,item.name+'-plan.png'),fullPage:true,scale:'css'});
   if(engine==='chromium'){
     cdp=await context.newCDPSession(page);
     await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
     await cdp.send('HeapProfiler.collectGarbage');
     result.heapBefore=(await cdp.send('Runtime.getHeapUsage')).usedSize;
   }
   const timings=await page.evaluate(()=>{
     const root=document.querySelector('#talentPlannerContent'),samples=[];
     for(let i=0;i<18;i++){
       const start=performance.now();
       const level=root.querySelector('#talentPlannerLevel');level.value=String(i%2?60:15);level.dispatchEvent(new Event('change',{bubbles:true}));
       const trees=root.querySelectorAll('[data-plan-tree]');trees[i%trees.length].click();
       const node=root.querySelector('.talent-node');node.click();
       // Force layout to include actual rendering cost, not just event dispatch.
       root.getBoundingClientRect();
       samples.push(performance.now()-start);
     }
     const node=root.querySelector('.talent-node');
     window.dispatchEvent(new Event('focus'));
     return {samples,sameNode:node===root.querySelector('.talent-node'),steps:root.querySelectorAll('.talent-planner-steps li').length,detail:!!root.querySelector('.talent-node-detail')};
   });
   result.interactionP95Ms=p95(timings.samples);result.interactionMaxMs=Math.max(...timings.samples);result.cpuThrottle=cdp?4:1;
   assert.ok(timings.sameNode,'unchanged focus must not rebuild the tree');
   assert.equal(timings.steps,51);assert.equal(timings.detail,true);
   assert.ok(result.interactionP95Ms<500,'interaction budget (three local interactions plus layout) '+result.interactionP95Ms);
   assert.equal(plannerRequests,afterResolve,'level/tree/node/focus must not fetch a talent plan');
   if(cdp){
     await cdp.send('HeapProfiler.collectGarbage');result.heapAfter=(await cdp.send('Runtime.getHeapUsage')).usedSize;
     result.heapGrowthBytes=result.heapAfter-result.heapBefore;
     assert.ok(result.heapGrowthBytes<8*1024*1024,'unexpected retained JS heap growth');
     await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
   }
   await page.locator('[data-plan-remember]').click();
   await page.reload();await character.waitFor({state:'visible'});await character.selectOption('qa-class-8');
   await page.locator('[data-plan-forget]').waitFor({state:'visible'});
   assert.ok((await page.locator('#talentPlannerContent').innerText()).includes('Talentiert Rang 5'));
   await page.locator('[data-plan-forget]').click();await goal.waitFor({state:'visible'});
   assert.equal(await page.locator('[data-plan-forget]').count(),0);
   // A delayed character reply may never replace a newer selection.
   await character.selectOption('qa-class-1');await character.selectOption('qa-class-8');
   await goal.waitFor({state:'visible'});await sleep(180);
   await goal.selectOption('dungeons');
   assert.equal(await spec.inputValue(),'11582');
   await page.screenshot({path:resolve(reportDir,item.name+'-guide.png'),fullPage:true,scale:'css'});
   // Exercise newly approved class routes and the actual corrected character view.
   await choose(7);await goal.selectOption('dungeons');await role.selectOption('damage');
   assert.equal(await spec.inputValue(),'11363','Shaman dungeon comparative default');
   await spec.selectOption('11326');assert.equal(await spec.inputValue(),'11326','Shaman dungeon alternative');
   await choose(7);await goal.selectOption('leveling');await role.selectOption('damage');
   assert.equal(await spec.inputValue(),'11363','Shaman comparative default');
   await spec.selectOption('11326');assert.equal(await spec.inputValue(),'11326','Shaman alternative');
   await spec.selectOption('11363');await rank.selectOption('0');
   await page.locator('button[type=submit].talent-planner-action').click();
   await page.locator('[data-plan-result] .talent-grid').waitFor({state:'visible'});
   assert.equal(await page.locator('.talent-planner-steps li').count(),6,'initial preview uses character level 15');
   await page.locator('#talentPlannerLevel').selectOption('60');
   assert.equal(await page.locator('.talent-planner-steps li').count(),51,'complete rank-zero path at level 60');
   await choose(9);await goal.selectOption('leveling');
   await spec.selectOption('11637');await rank.selectOption('0');
   await page.locator('button[type=submit].talent-planner-action').click();
   await page.locator('[data-plan-result] .talent-grid').waitFor({state:'visible'});
   assert.equal(await page.locator('.talent-planner-steps li').count(),6,'initial preview uses character level 15');
   await page.locator('#talentPlannerLevel').selectOption('60');
   assert.equal(await page.locator('.talent-planner-steps li').count(),51,'complete rank-zero path at level 60');
   await page.evaluate(()=>{location.hash='#charaktere'});
   const hunterStats=page.locator('#qa-class-3-panel-stats');
   await page.locator('#qa-class-3-tab-stats').waitFor({state:'visible'});
   await page.locator('#qa-class-3-tab-stats').click();
   await hunterStats.locator('details.attributes summary').click();
   const armorTile=hunterStats.locator('.stat-tile').filter({hasText:'Rüstung'});
   assert.ok((await armorTile.innerText()).includes('letzter Stand'),'Failed profile must mark old armor stale despite legacy flags');
   assert.ok((await armorTile.innerText()).includes('100'),'Last known armor stays visible');
   await page.locator('#qa-class-3-tab-pets').click();
   const petPanel=page.locator('#qa-class-3-panel-pets');
   await petPanel.locator('.pet-combat').waitFor({state:'visible'});
   assert.equal(await petPanel.getByText('Rüstung aus QA Jäger',{exact:true}).count(),0,'Stale armor must not drive inherited armor');
   assert.ok(!(await petPanel.locator('.pet-combat-group').first().innerText()).includes('+30'));
   result.staleProfileDefense=true;
   // An independent page holds its first GET in flight while an authorized
   // partial refresh publishes the newer failed profile. Release the old
   // response only after the new status is rendered.
   const racePage=await context.newPage();
   let releaseOld,oldStarted;
   const oldGate=new Promise(resolve=>{releaseOld=resolve});
   const oldRequested=new Promise(resolve=>{oldStarted=resolve});
   const oldStamp=new Date(Date.parse(checkedAt)-1000).toISOString();
   try{
     await racePage.route('**/*',route=>{
       if(!route.request().url().startsWith(origin+'/'))return route.abort();
       return route.continue();
     });
     const characterGet=url=>url.origin===origin&&url.pathname==='/api/characters'&&!url.searchParams.has('view');
     await racePage.route(characterGet,async route=>{
       oldStarted();
       await oldGate;
       await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({
         data:{generatedAt:oldStamp,characters:browserRoster.map(c=>c.classId===3?{...c,scrapeOk:true}:c)},
         petRules:browserPetRules,dataVersion:{version:'qa-delayed-old'}
       })});
     });
     await racePage.goto(origin+'/#charaktere',{waitUntil:'domcontentloaded'});
     await oldRequested;
     await racePage.locator('#refreshButton').click();
     await racePage.locator('#refreshAuthorizationDialog').waitFor({state:'visible'});
     await racePage.locator('#refreshAuthorizationCode').fill(syntheticRefreshCode);
     await racePage.locator('#refreshAuthorizationDialog button[value="confirm"]').click();
     const failedCard=racePage.locator('#qa-class-3-panel-stats');
     await racePage.locator('#qa-class-3-tab-stats').waitFor({state:'visible'});
     await racePage.locator('#qa-class-3-tab-stats').click();
     await failedCard.locator('details.attributes summary').click();
     const tile=failedCard.locator('.stat-tile').filter({hasText:'Rüstung'});
     assert.ok((await tile.innerText()).includes('letzter Stand'));
     const delayedResponse=racePage.waitForResponse(res=>res.url().includes('/api/characters?')&&!new URL(res.url()).searchParams.has('view'));
     releaseOld();
     const delivered=await delayedResponse;
     await delivered.finished();
     // Wait for the renderer's promise chain to settle after JSON delivery.
     await racePage.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     assert.ok((await tile.innerText()).includes('letzter Stand'),'Delayed older GET must not replace the newer failure status');
     await racePage.locator('#qa-class-3-tab-pets').click();
     assert.equal(await racePage.locator('#qa-class-3-panel-pets').getByText('Rüstung aus QA Jäger',{exact:true}).count(),0);
     result.delayedGetDefense=true;
     await racePage.unroute(characterGet);
     const versionGet=url=>url.origin===origin&&url.pathname==='/api/data-version';
     // Two logical generations from the same wall clock must both be visible
     // without reloading. The actual Redis allocation is tested separately.
     let generationIndex=1;
     const generationPayload=()=>({
       data:{generatedAt:new Date(Date.parse(checkedAt)+Math.min(generationIndex,3)).toISOString(),
         characters:browserRoster.map(c=>c.classId===8?{...c,knownClassAbilitiesVerified:true,
           knownClassAbilitiesCapturedAt:checkedAt,knownClassAbilitiesSyncedAt:checkedAt,
           knownClassAbilitiesSource:generationIndex>=3?'WoW-Spellbook':'blizzard-spellbook',
           knownClassAbilities:[{id:generationIndex===1?133:116,name:generationIndex===1?'QA Feuerball':'QA Frostblitz',rank:'Rang 1'},
             {id:34999,name:'Zauber #34999'}]}:c)},
       addonSync:generationIndex<3?{}:{'qa-class-8':{characterSlug:'qa-class-8',syncId:'qa-stable-sync',receivedAt:checkedAt,
         ...(generationIndex===3?{pending:true}:{}),lockouts:[{name:'QA Tiefenmine'}],visitedInstances:[],currentLocation:{zone:'QA Valanaar',x:null,y:null}}},
       petRules:browserPetRules,dataVersion:{version:'qa-addon-generation-'+generationIndex}
     });
     await racePage.route(versionGet,route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(generationPayload().dataVersion)}));
     await racePage.route(characterGet,route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(generationPayload())}));
     await racePage.bringToFront();
     await racePage.locator('#qa-class-8-tab-abilities').click();
     const abilityPanel=racePage.locator('#qa-class-8-panel-abilities');
     assert.match(await abilityPanel.innerText(),/CurseForge.*\/reload.*Verbindung der Gruppe oder deine eigene Bridge/s);
     async function checkGeneration(index){
       generationIndex=index;
       await racePage.evaluate(()=>{
         const current=Date.now();Date.now=()=>current+120000;
         try{localStorage.removeItem('dalton-public-version-check-v1')}catch{}
         try{Object.defineProperty(navigator,'locks',{configurable:true,value:undefined})}catch{}
         window.dispatchEvent(new Event('online'));
       });
     }
     for(const [index,name] of [[1,'QA Feuerball'],[2,'QA Frostblitz']]){
       await checkGeneration(index);
       await abilityPanel.getByText(name,{exact:true}).waitFor({state:'visible'});
       if(index===2)assert.equal(await abilityPanel.getByText('QA Feuerball',{exact:true}).count(),0);
       assert.doesNotMatch(await abilityPanel.innerText(),/34999/);
       await racePage.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     }
     result.monotonicAddonGenerations=true;
     await checkGeneration(3);
     await abilityPanel.getByText('Synchronisation wird noch abgeschlossen',{exact:true}).waitFor({state:'visible'});
     assert.doesNotMatch(await abilityPanel.innerText(),/QA Frostblitz|34999/);
     await racePage.locator('#qa-class-8-tab-game').click();
     const gamePanel=racePage.locator('#qa-class-8-panel-game');
     assert.match(await gamePanel.innerText(),/Synchronisation wird noch abgeschlossen/);
     assert.equal(await gamePanel.getByText('QA Tiefenmine',{exact:true}).count(),0);
     assert.equal(await racePage.getByText('QA Valanaar',{exact:true}).count(),0);
     await checkGeneration(4);
     await gamePanel.getByText('QA Tiefenmine',{exact:true}).waitFor({state:'visible'});
     assert.equal(await racePage.getByText('QA Valanaar',{exact:true}).isVisible(),true);
     await racePage.locator('#qa-class-8-tab-abilities').click();
     assert.equal(await abilityPanel.getByText('QA Frostblitz',{exact:true}).isVisible(),true);
     assert.doesNotMatch(await abilityPanel.innerText(),/34999/);
     result.addonSyncGuidanceAndSettlement=true;

   }finally{releaseOld();await racePage.close();}

   const beforeDisplay=displayRequests,beforePlan=plannerRequests;
   const tabs=page.locator('button[data-character-slug="qa-class-8"][data-character-tab]');
   const stats=tabs.filter({hasText:'Charakterwerte'});
   const equipment=tabs.filter({hasText:'Ausrüstung'});
   await stats.waitFor({state:'visible'});
   await stats.focus();
   await stats.press('ArrowRight');
   assert.equal(await equipment.getAttribute('aria-selected'),'true');
   assert.equal(await equipment.getAttribute('tabindex'),'0');
   assert.equal(await stats.getAttribute('tabindex'),'-1');
   assert.equal(await page.locator('#qa-class-8-panel-equipment').getAttribute('aria-labelledby'),'qa-class-8-tab-equipment');
   assert.equal(await page.locator('#qa-class-8-panel-equipment').isVisible(),true);
   await equipment.press('End');
   assert.equal(await tabs.last().getAttribute('aria-selected'),'true');
   await tabs.last().press('Home');
   assert.equal(await stats.getAttribute('aria-selected'),'true');
   assert.equal(await stats.evaluate(el=>document.activeElement===el),true);
   async function showTalent(classId,id){
     await page.locator('button[data-character-slug="qa-class-'+classId+'"][data-character-tab="talents"]').click();
     const panel=page.locator('#qa-class-'+classId+'-panel-talents');
     await panel.locator('.talent-grid').waitFor({state:'visible'});
     const tree=displayCatalog.classes[classId].trees.find(t=>t.talents.some(n=>n.id===id));
     await panel.locator('[data-talent-tree="'+tree.id+'"]').click();
     await panel.locator('[data-talent-node="'+id+'"]').click();
     return panel;
   }
   const pal=await showTalent(2,105330);
   const unopened=page.locator('#qa-class-8-panel-talents');
   assert.equal(await unopened.getAttribute('data-mounted'),null,'Fetching the catalog must not mount another character’s tab');
   assert.equal(await unopened.locator(':scope > *').count(),0,'Unopened talent tabs stay empty once the catalog has arrived');
   assert.ok((await pal.locator('.talent-node-detail').innerText()).includes('60 Minuten'));
   assert.ok((await pal.locator('.workshop-credit').innerText()).includes('Zephras'));
   const hunt=await showTalent(3,104964);
   assert.equal(await hunt.locator('.talent-prerequisites li').count(),1);
   assert.ok((await hunt.locator('.talent-prerequisites').innerText()).includes('104970'));
   const druid=await showTalent(11,104936);
   assert.ok((await druid.locator('.talent-summary').innerText()).includes('Talentstand nicht bestätigt'));
   assert.ok((await druid.locator('.talent-node-detail').innerText()).includes('Traumzustand'));
   assert.equal(await druid.locator('.talent-rank-description').count(),5);
   await druid.locator('[data-talent-node="104933"]').click();
   assert.equal(await druid.locator('.talent-rank-description').count(),2);
   assert.ok((await druid.locator('.talent-node-detail').innerText()).includes('15 %'));
   assert.equal(displayRequests,beforeDisplay+1,'single cached character catalog fetch');
   assert.equal(plannerRequests,beforePlan,'character view must not trigger plan requests');
   await druid.screenshot({path:resolve(reportDir,item.name+'-hotfix.png'),scale:'css'});
   await page.locator('button[data-character-slug="qa-class-3"][data-character-tab="pets"]').click();
   const combat=page.locator('#qa-class-3-panel-pets .pet-combat');
   await combat.waitFor({state:'visible'});
   const petText=await combat.innerText();
   for(const marker of ['+25 %','−20 %','Fernkampf-Trefferchance','+10/Sek.','Die Kapazität wird noch geprüft.'])assert.ok(petText.includes(marker),marker);
   assert.doesNotMatch(petText,/115 %|150 Fokus|Dolly/);
   result.petWidths=item.name==='compact'?[320,375,390,430]:[page.viewportSize().width];
   for(const width of result.petWidths){
     if(item.name==='compact')await page.setViewportSize({width,height:844});
     const clipped=await combat.evaluate(root=>[root,...root.querySelectorAll('*')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.className));
     assert.deepEqual(clipped,[],'Pet panel overflow at '+width);
   }
   result.additionalClassPaths=2;result.legacyRank5Verified=true;result.correctedCharacterViews=3;result.characterCatalogReads=displayRequests-beforeDisplay;
   const violations=await page.evaluate(()=>window.__qaCspViolations||[]);
   assert.deepEqual(violations,[],'CSP candidate would block exercised application behavior');
   result.cspViolations=violations.length;
   assert.deepEqual(errors,[],'browser page errors');
   assert.deepEqual(unexpected,[],'unexpected backend endpoints');
   result.plannerRequests=plannerRequests-baselineRequests;
   result.externalRequestsBlocked=outside.length;
   result.status='passed';
  }catch(error){
    result.error=String(error.stack||error);
    await page.screenshot({path:resolve(reportDir,item.name+'-failure.png'),fullPage:false,scale:'css'}).catch(()=>{});
    console.error(result.error);
  }finally{report.cases.push(result);await context.close()}
 }
 // Exercise the real service worker rather than the blocked-worker contexts
 // above. Use a fresh same-origin page with no external network requests.
 const offline=await browser.newContext({serviceWorkers:'allow',locale:'de-DE'});
 try{
   const page=await offline.newPage();
   await offline.route(url=>url.origin!==origin,r=>r.abort());
   const before=providerReads;
   // A static same-origin document without the app's auto-registration.
   await page.goto(origin+'/qa-sw-shell');
   await page.evaluate(async()=>{
     const foreign=await caches.open('unrelated-qa-cache');
     await foreign.put('/qa-foreign-only',new Response('foreign cache sentinel'));
     await caches.open('daltons-talent-planner-obsolete-qa');
     await caches.open('daltons-refresh-security-obsolete-qa');
     if(!('serviceWorker' in navigator))throw Error('service worker unavailable');
     await navigator.serviceWorker.register('/sw.js');
   });
   await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',undefined,{timeout:20000});
   const expectedCache=/^const CACHE="([^"]+)";/m.exec(shell)?.[1];
   assert.ok(expectedCache,'Service worker cache version must be declared');
   const installed=await page.evaluate(async(expected)=>{
     const keys=await caches.keys();
     if(!keys.includes(expected))return {keys,paths:[],apiCached:false};
     const cache=await caches.open(expected);
     const paths=(await cache.keys()).map(r=>new URL(r.url).pathname+new URL(r.url).search);
     return {keys,paths,apiCached:paths.some(p=>p.startsWith('/api/')||p.startsWith('/data/'))};
   },expectedCache);
   assert.deepEqual(installed.keys.slice().sort(),[expectedCache,'unrelated-qa-cache'].sort(),'Only Dalton-owned obsolete caches may be removed');
   assert.ok(installed.paths.includes('/talent-planner.js')&&installed.paths.includes('/talent-personal-state.js')&&installed.paths.includes('/talent-text-quality.js'));
   assert.ok(installed.paths.includes('/')&&installed.paths.some(p=>p.startsWith('/app.js?v=')));
   assert.equal(installed.apiCached,false);
   // Abort network connections at the fixture server, not via a browser
   // emulation flag that can bypass Service Worker routing in Firefox.
   // The Linux Playwright WebKit process intermittently drops the protocol
   // connection after the fixture destroys sockets. Deny every response with
   // 503 there; a shell document still needs a worker to receive HTTP 200.
   // The other runners continue to exercise transport failure.
   const failureMode=engine==='webkit'&&process.platform==='linux'?'http-503':'socket-abort';
   offlineFixture=failureMode;
   const staticResult=await page.evaluate(async()=>{
     const results=await Promise.all(['/','/talent-planner.js','/talent-personal-state.js','/talent-text-quality.js'].map(async path=>{
       try{const r=await fetch(path,{signal:AbortSignal.timeout(10000)});return {path,ok:r.ok&&(await r.text()).length>0,status:r.status}}
       catch(error){return {path,ok:false,error:error.name}}
     }));
     let liveUnavailable=false;
     try{const r=await fetch('/api/characters?view=talent-planner&character=qa-class-8',{cache:'no-store'});liveUnavailable=!r.ok}catch{liveUnavailable=true}
     let refreshUnavailable=false;
     try{const r=await fetch('/api/refresh',{method:'POST',headers:{Authorization:'Bearer offline-synthetic-code'},cache:'no-store'});refreshUnavailable=!r.ok}catch{refreshUnavailable=true}
     let foreignUnavailable=false;
     try{const r=await fetch('/qa-foreign-only');foreignUnavailable=!r.ok}catch{foreignUnavailable=true}
     return {results,liveUnavailable,refreshUnavailable,foreignUnavailable};
   });
   report.pwa={status:'failed',shellRequests:staticResult.results,networkAttempts:[...offlineRequests].sort(),cachedStaticAssets:installed.paths.length};
   assert.deepEqual(staticResult.results.map(result=>result.ok),[true,true,true,true],'app shell must remain available offline');
   assert.equal(staticResult.liveUnavailable,true,'live plans must not be served by service worker offline');
   assert.equal(staticResult.refreshUnavailable,true,'Authorized POST must never be answered by offline cache');
   assert.equal(staticResult.foreignUnavailable,true,'Worker must never serve assets from unrelated caches');
   assert.equal(providerReads,before,'PWA install/offline cache must not trigger provider observation');
   // New page/navigation rather than only fetches from the installation page.
   // WebKit gets three independent offline document loads under the same controller.
   const offlineNavigations=[];
   for(let cycle=0;cycle<(engine==='webkit'?3:1);cycle++){
     const reopened=await offline.newPage();
     try{
       const response=await reopened.goto(origin+'/?qa-offline='+cycle+'#charaktere',{waitUntil:'domcontentloaded',timeout:15000});
       assert.ok(response?.ok(),'Offline root navigation must use the installed shell');
       assert.match(await reopened.title(),/Die Daltons/);
       const result=await reopened.evaluate(async()=>{
         const css=document.querySelector('link[rel="stylesheet"]').getAttribute('href');
         const app=document.querySelector('script[type="module"]').getAttribute('src');
         const assets=await Promise.all([css,app].map(async path=>{
           try{const response=await fetch(path,{signal:AbortSignal.timeout(5000)});return response.ok&&(await response.text()).length>0}
           catch{return false}
         }));
         return {assets,controller:navigator.serviceWorker.controller?.state};
       });
       assert.deepEqual(result.assets,[true,true]);
       assert.equal(result.controller,'activated');
       offlineNavigations.push({cycle,...result});
     }finally{await reopened.close()}
   }
   assert.ok(!offlineRequests.has('GET /'),'Offline document must be served without contacting the fixture');
   report.pwa={status:'passed',cachedStaticAssets:installed.paths.length,apiCached:false,offlineAssets:4,offlineLiveBlocked:true,networkFailure:failureMode,offlineNavigations};
 }catch(error){report.pwa={...report.pwa,status:'failed',error:String(error.stack||error)};console.error(report.pwa.error);throw error}
 finally{offlineFixture=false;await offline.close()}
 report.discoveryBytes=discoveryBytes;report.pathBytes=pathBytes;report.providerReads=providerReads;
 assert.ok(discoveryBytes>0&&discoveryBytes<20000,'discovery payload budget');
 assert.ok(pathBytes>0&&pathBytes<100000,'plan payload budget');
 assert.equal(providerReads,3*cases.filter(c=>report.cases.find(x=>x.name===c.name)?.status==='passed').length,'only explicit successful plan requests may inspect rules');
 assert.ok(report.cases.every(c=>c.status==='passed'),'browser regression failed');
 // A single representative desktop/mobile axe run supplements the existing
 // cross-engine keyboard and semantic tests. No network, provider or CSP bypass.
 if(engine==='chromium'&&process.platform==='linux'&&process.env.DALTON_AXE_PATH){
   report.accessibility=[];
   for(const viewport of [{width:1440,height:900},{width:375,height:812}]){
     const audit=await browser.newContext({viewport,serviceWorkers:'block',locale:'de-DE',reducedMotion:'reduce'});
     try{
       await audit.addInitScript({path:resolve(process.env.DALTON_AXE_PATH)});
       const page=await audit.newPage();
       await page.route(url=>url.origin!==origin,r=>r.abort());
       await page.goto(origin+'/#charaktere');
       await page.waitForFunction(()=>document.querySelector('#cards')?.childElementCount>0);
       await page.keyboard.press('Tab');
       assert.equal(await page.evaluate(()=>document.activeElement?.id),'skipToContent','Skip link is the first keyboard target');
       await page.keyboard.press('Enter');
       assert.equal(await page.evaluate(()=>document.activeElement?.id),'main-content');
       assert.equal(new URL(page.url()).hash,'#charaktere','Skip link must not reset application navigation');
       await page.emulateMedia({contrast:'more'});
       const ratios=await page.locator('.hero-subtitle,.data-freshness,.main-nav-link,#refreshButton').evaluateAll(nodes=>{
         function luminance(color){
           const rgb=color.match(/[\d.]+/g);
           if(!rgb||rgb.length!==3)throw Error('An opaque sRGB color is required');
           const channels=rgb.map(x=>Number(x)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);
           return 0.2126*channels[0]+0.7152*channels[1]+0.0722*channels[2];
         }
         return nodes.map(node=>{
           const style=getComputedStyle(node);
           const values=[luminance(style.color),luminance(style.backgroundColor)];
           return (Math.max(...values)+0.05)/(Math.min(...values)+0.05);
         });
       });
       assert.equal(ratios.length,8);
       assert.ok(ratios.every(ratio=>ratio>=7),'High-contrast controls and illustrated labels must reach 7:1');
       report.accessibility.push({viewport:viewport.width,view:'prefers-contrast',minimumContrast:Math.min(...ratios),violations:[]});
       await page.emulateMedia({contrast:'no-preference'});
       for(const [hash,selector] of [['charaktere','#charactersView'],['vergleich','#compareView'],['werkstatt','#workshopView'],['ortsplaner','#plannerView'],['talentplaner','#talentPlannerView']]){
         await page.locator('a[href="#'+hash+'"]').click();
         await page.locator(selector).waitFor({state:'visible'});
         const results=await page.evaluate(async()=>{
           const audit=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
           return {violations:audit.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),incomplete:audit.incomplete.map(v=>({id:v.id,count:v.nodes.length,examples:v.nodes.slice(0,20).map(n=>n.target)})),passedRules:audit.passes.length};
         });
         report.accessibility.push({viewport:viewport.width,view:hash,...results});
       }
     }finally{await audit.close()}
   }
   const violations=report.accessibility.flatMap(a=>a.violations.map(v=>({view:a.view,viewport:a.viewport,id:v.id,impact:v.impact,count:v.nodes.length})));
   console.log('DALTON_ACCESSIBILITY '+JSON.stringify(violations));
   // Findings are retained even on failure. Incomplete checks always require
   // manual review; an automated pass alone is not WCAG conformance.
   assert.equal(violations.length,0,'Automated WCAG findings must be resolved or individually triaged');
 }
}finally{
 writeFileSync(resolve(reportDir,'report.json'),JSON.stringify(report,null,2)+'\n');
 console.log('DALTON_BROWSER_REPORT '+JSON.stringify(report));
 await browser.close();await new Promise(ok=>server.close(ok));
}
