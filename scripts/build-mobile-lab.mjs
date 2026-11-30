import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile,rm,copyFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const [rootArg,outArg]=process.argv.slice(2);
assert.ok(rootArg&&outArg);
const root=resolve(rootArg),out=resolve(outArg);
const previous='ef868b0d4db19423033f31d213c98b28b94530fc',candidate='a78cae924d07e4022f334806a92e35b1f20e97ce';
const git=(...args)=>execFileSync('git',['-C',root,...args],{maxBuffer:32*1024*1024});
assert.equal(git('rev-parse','HEAD').toString().trim(),candidate);
const hash=b=>createHash('sha256').update(b).digest('hex');
const source=await readFile(join(root,'scripts/browser-talent-regression.mjs'),'utf8');
const begin=source.indexOf('const rules=release.rulePacks.find');
const end=source.indexOf('let plannerRequests=',begin);
assert.ok(begin>0&&end>begin);
// The exact reviewed synthetic fixture, not the bundled player data.
const syntheticModule=join(root,'scripts','.qa-synthetic-fixture-'+process.pid+'.mjs');
const imports=[
"import assert from 'node:assert/strict';",
"import {HUNTER_PET_RULEBOOK_VERSION} from '../hunter-pets.js';",
"import {createTalentPlannerHandler} from './talent-planner-api.mjs';",
"import {correctTalentDisplay} from './talent-display-corrections.mjs';",
"import coverage from '../data/talent-planning/coverage-2026-11-25.json' with {type:'json'};",
"import release from '../data/talent-planning/release-catalog.json' with {type:'json'};",
"import proofs from '../data/talent-planning/catalog-proofs-2026-11-25.json' with {type:'json'};"
].join('\n');
let fixture;
try{
 await writeFile(syntheticModule,imports+'\n'+source.slice(begin,end)+'\nexport {browserRoster,browserPetRules,displayCatalog,handler,checkedAt};\n',{flag:'wx'});
 const saved=globalThis.fetch;
 globalThis.fetch=async()=>{throw Error('Network disabled for synthetic fixture export')};
 try{
  const f=await import(pathToFileURL(syntheticModule).href);
  assert.ok(f.browserRoster.length===9&&f.browserRoster.every(c=>/^qa-class-\d+$/.test(c.slug)&&c.player==='Browser-Test'));
  // No external profile or portrait URLs from even synthetic records.
  const roster=f.browserRoster.map(c=>({...c,url:null,imageUrl:null,avatarUrl:null}));
  const discovery={};
  for(const c of roster){
   let status=200,body;
   await f.handler({method:'GET',query:{view:'talent-planner',character:c.slug}},{setHeader(){},status(v){status=v;return this},json(v){body=v;return this}});
   assert.equal(status,200);assert.ok(body&&typeof body==='object');discovery[c.slug]=body;
  }
  fixture={data:{generatedAt:f.checkedAt,characters:roster},petRules:f.browserPetRules,displayCatalog:f.displayCatalog,discovery};
 }finally{globalThis.fetch=saved}
}finally{await rm(syntheticModule,{force:true})}
const content=JSON.stringify(fixture);
assert.ok(content.length<12*1024*1024);
const apis={
 'characters':"import fixture from '../fixture.json' with {type:'json'};\\nexport default function(req,res){res.setHeader('Cache-Control','no-store');if(req.method!=='GET')return res.status(405).json({error:'Nur synthetische Leseprobe'});const q=req.query||{};if(q.view==='talents')return res.status(200).json(fixture.displayCatalog);if(q.view==='talent-planner'){if(q.tree||!fixture.discovery[q.character])return res.status(404).json({error:'Nur Katalogabnahme, keine fachliche Planfreigabe'});return res.status(200).json(fixture.discovery[q.character]);}return res.status(200).json({data:fixture.data,petRules:fixture.petRules,dataVersion:{version:fixture.version}});}\\n",
 'data-version':"import fixture from '../fixture.json' with {type:'json'};\\nexport default function(req,res){res.setHeader('Cache-Control','no-store');if(req.method!=='GET')return res.status(405).json({error:'Nur synthetische Leseprobe'});return res.status(200).json({version:fixture.version});}\\n",
 'workshop':"export default function(req,res){res.setHeader('Cache-Control','no-store');if(req.method!=='GET')return res.status(405).json({error:'Nur synthetische Leseprobe'});return res.status(200).json({synthetic:true,foreverDbConfigured:false,recipeCatalog:{connected:false,complete:false},professions:[],suggestions:[],characters:[]});}\\n"
};
const inventory=[];
for(const [label,sha] of [['previous',previous],['candidate',candidate]]){
 const dir=join(out,label);
 await mkdir(join(dir,'api'),{recursive:true});
 const sw=git('show',sha+':sw.js').toString();
 const cache=sw.match(/^const CACHE="([^"]+)";/m)?.[1];
 const assets=JSON.parse(sw.match(/^const ASSETS=(\[.+\]);$/m)[1]);
 assert.ok(cache&&assets.length>=20&&assets.every(x=>typeof x==='string'&&/^\/(?:[\w.-]+(?:\?v=[\w.-]+)?)?$/.test(x)));
 const names=[...new Set([...assets.map(x=>x==='/'?'index.html':x.slice(1).split('?')[0]),'sw.js','manifest.webmanifest'])].sort();
 const hashes={};
 for(const name of names){
  assert.match(name,/^[\w.-]+$/);
  const bytes=git('show',sha+':'+name);
  await writeFile(join(dir,name),bytes,{flag:'wx'});
  hashes[name]=hash(bytes);
 }
 const cfg=JSON.parse(git('show',sha+':vercel.json').toString());
 const headers=cfg.headers.flatMap(x=>x.headers).filter(x=>x.key!=='Content-Security-Policy');
 const csp=cfg.headers.flatMap(x=>x.headers).find(x=>x.key==='Content-Security-Policy').value.replace("img-src 'self' https: data: blob:","img-src 'self' data: blob:");
 assert.ok(!csp.includes("img-src 'self' https:"));
 headers.push({key:'Content-Security-Policy',value:csp},{key:'Cache-Control',value:'no-store'},{key:'X-Robots-Tag',value:'noindex, nofollow'});
 await writeFile(join(dir,'vercel.json'),JSON.stringify({git:{deploymentEnabled:false},regions:['fra1'],headers:[{source:'/(.*)',headers}]},null,2));
 await writeFile(join(dir,'package.json'),JSON.stringify({name:'dalton-synthetic-mobile-acceptance',private:true,type:'module',engines:{node:'>=22'}}));
 await writeFile(join(dir,'fixture.json'),JSON.stringify({...fixture,version:'synthetic-'+sha.slice(0,12)}));
 for(const [name,code] of Object.entries(apis))await writeFile(join(dir,'api',name+'.js'),code.replaceAll('\\n','\n'));
 const meta={schemaVersion:1,scope:'synthetic mobile PWA only',label,commit:sha,cache,assets,hashes,synthetic:true,providerBindings:false,cronDisabled:true,readOnly:true,releaseAuthorized:false};
 await writeFile(join(dir,'qa-build.json'),JSON.stringify(meta,null,2));
 inventory.push(meta);
}
assert.notEqual(inventory[0].cache,inventory[1].cache);
await writeFile(join(out,'inventory.json'),JSON.stringify(inventory,null,2));
console.log(JSON.stringify({scope:'synthetic PWA staging preparation',versions:inventory.map(x=>({label:x.label,commit:x.commit,cache:x.cache,files:Object.keys(x.hashes).length})),roster:fixture.data.characters.length,fixtureBytes:Buffer.byteLength(content),releaseAuthorized:false}));
