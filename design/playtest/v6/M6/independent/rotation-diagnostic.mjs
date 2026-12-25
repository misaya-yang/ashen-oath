// Run the original production rotation, preserving all meaningful contact assertions. Its four thresholds
// are diagnostic only in this second runner so later groups remain visible after the first real failure.
// Always run the untouched tools/sim-balance.mjs separately for its authoritative exit code.
import os from 'node:os';import path from 'node:path';import fs from 'node:fs';import {fileURLToPath,pathToFileURL} from 'node:url';import{spawnSync}from'node:child_process';import{createHash}from'node:crypto';import assert from'node:assert/strict';
const dir=path.dirname(fileURLToPath(import.meta.url)),source=process.env.CAMPAIGN_ROOT||path.resolve(dir,'../../../../..'),tag=process.argv[2]||'current',su=process.argv[3]||'baseline';assert(/^[a-z0-9-]+$/.test(tag));assert(['baseline','clock','no-manual'].includes(su));
const original=fs.readFileSync(path.join(source,'tools/sim-balance.mjs'),'utf8'),mark=/assert\(((?:rows|equipped)\.every\([^\n]*?\)),('[^']+')\);/g;
// Isolate diagnostics in a temp workspace instead of touching the canonical tool/repository.
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ashen-m6-rotation-')),output=path.join(tmp,'diagnostic.mjs');let count=0;
let modified=original.replace(mark,(_,expr,k)=>{count++;return 'console.log("ORIGINAL-THRESHOLD",'+k+',!!('+expr+'));';});assert(count===4);
modified=modified.replace("const server=await createServer({configFile:", "const server=await createServer({root:"+JSON.stringify(source)+",configFile:");
if(su!=='baseline'){
 const h="const input=new InputController(new EventTarget()),p=sim.player,e=sim.enemies[0];";assert(modified.includes(h)); modified=modified.replace(h,"let inputFrame=0;const target=new EventTarget();Object.defineProperty(target,'performance',{value:{now:()=>inputFrame*1000/60}}); const input=new InputController(target),p=sim.player,e=sim.enemies[0];"+(su==='no-manual'?"input.setDirectionalCommands?.(false);sim.setDirectionalCommands?.(false);":""));
 const loop="for(let i=0;i<(burst?270:live?7200:1200);i++){";assert(modified.includes(loop));modified=modified.replace(loop,loop+'inputFrame=i;');
}
fs.writeFileSync(output,modified);fs.symlinkSync(path.join(source,'node_modules'),path.join(tmp,'node_modules'),'dir');
const ret=spawnSync(process.execPath,[output],{cwd:source,encoding:'utf8',maxBuffer:5E6});const artifacts=path.join(dir,tag+'-rotation-'+su+'.txt');fs.writeFileSync(artifacts,'canonical script SHA256: '+createHash('sha256').update(original).digest('hex')+'\nmode: '+su+'\n'+ret.stdout+ret.stderr+'\nprocess exit: '+ret.status+'\n');console.log(ret.stdout.split('\n').filter(l=>l.includes('ORIGINAL-THRESHOLD')).join('\n'));console.log(artifacts, 'actual-diagnostic-exit',ret.status);process.exitCode=ret.status;
