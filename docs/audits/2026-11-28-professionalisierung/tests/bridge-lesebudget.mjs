import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
const [repo]=process.argv.slice(2);
const dir=await fs.mkdtemp(join(tmpdir(),'dalton-combined-'));
const source=join(dir,'DaltonDashboard.lua');
try{
  const original=await fs.readFile(join(repo,'scripts/fixtures/bridge-savedvariables.lua'),'utf8');
  const data=original.slice(original.indexOf('=')+1).trim().replaceAll('Cole Dalton','Chucky Dalton');
  await fs.writeFile(source,`${original}\nDaltonDashboardDB = {["schemaVersion"] = 1, ["relayInbox"] = {["fixture"] = {["charDb"] = ${data}}}}\n`);
  let opened=0;
  const open=fs.open;fs.open=async(file,...args)=>{if(file===source)opened++;return open(file,...args);};
  const messages=[];
  const originalLog=console.log;console.log=(...args)=>messages.push(args.join(' '));
  try{
    const {main}=await import(pathToFileURL(resolve(repo,'scripts/dalton-sync-client.mjs')));
    await main(['--dry-run','--file',source],{readConfig:async()=>({})});
  }finally{console.log=originalLog;fs.open=open;}
  const result={sourceOpens:opened,bytes:(await fs.stat(source)).size,characterProduced:messages.some(line=>line.includes('local:cole dalton')),relayProduced:messages.some(line=>line.includes('relay:chucky dalton'))};
  assert.ok(result.characterProduced&&result.relayProduced);
  console.log(JSON.stringify(result));
}finally{await fs.rm(dir,{recursive:true,force:true});}
