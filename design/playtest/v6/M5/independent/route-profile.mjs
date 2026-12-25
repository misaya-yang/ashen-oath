// An additional gear-only sensitivity comparison. The original sealed controller file is never edited.
// The temporary Node program contains its old fight() code byte for byte; we assert that after interpolation.
// This lets the historical calibration and holdout receipts reference the same immutable controller.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const D=path.dirname(fileURLToPath(import.meta.url)),ROOT=path.resolve(D,'../../../../..');
const [seedS='7',tag='candidate-story-route-c']=process.argv.slice(2),seed=Number(seedS);
assert([7,23,71].includes(seed));assert(/^[a-zA-Z0-9-]+$/.test(tag));
const src=fs.readFileSync(path.join(D,'boss-audit.mjs'),'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i);return s.slice(i,j);};
const policy=slice(src,'function fight(data,job,defend)','const runs=[];');
const old=slice(src,'function loadout(job,lv,diff)','function fight(data,job,defend)');
const factory=`const {creditItem,creditXP,xpNeeded}=await ss.ssrLoadModule('/src/domain/progression.ts');
 const {PROFESSIONS}=await ss.ssrLoadModule('/src/data/professions.ts');
 const sites=Object.values(content.dungeons).filter(d=>!d.side&&d.boss).sort((a,b)=>a.chapter-b.chapter);assert.equal(sites.length,6);
 const gearRecords=new Map();
 function loadout(job,lv,diff){
  const d=sites.find(s=>s.level===lv);assert(d);
  const cls=PROFESSIONS[job]?.baseClass??job,c=Campaign.newPrologueGame(cls,diff,null,PROFESSIONS[job]?job:undefined);
  assert(c.completePrologueRescue(d.chapter>1));
  const guaranteed=[],ledger=[];
  for(const pre of sites.slice(0,d.chapter-1)){
   c.state.quests[pre.mission]='complete';c.state.defeated.push(pre.boss);
   const commission=content.quests[pre.mission].reward.runes;c.state.runes+=commission;ledger.push([pre.mission,commission]);
   assert(creditItem(c.state,pre.firstItem));assert(c.equipItem(pre.firstItem));guaranteed.push(pre.firstItem);
  }
  while(c.state.level<lv)creditXP(c.state,xpNeeded(c.state.level)-c.state.xp);assert.equal(c.state.level,lv);
  const before=c.state.runes;let receipt=null;
  if(before>=1500&&c.state.defeated.includes('rootwarden')){
   const weapon=cls==='mage'?'bell_rod':'bell_blade';assert(c.buy(weapon,'smith'));assert(c.equipItem(weapon));
   receipt={weapon,before,paid:before-c.state.runes};
  }
  const p=c.getLoadout();assert(!p.assistJob);gearRecords.set([job,diff,lv].join('/'),{site:d.id,job,level:lv,diff,book:c.currentBook().weapon,
   classId:p.classId,armor:c.state.equipment.armor,charm:c.state.equipment.charm,relic:c.state.gear?.equipped?.charm??null,
   chapterCommissions:ledger,guaranteed,smith:receipt,baseAttack:p.stats.attack,baseDefense:p.stats.defense,skills:p.equipped});
  return p;
 }
 `;
const assembled=src.replace(old,factory).replace('path.dirname(fileURLToPath(import.meta.url))',JSON.stringify(D))
 .replace("for(const [site,file]of paths)","for(const [site,file]of paths.slice(0,6))").replace('runs.length,336','runs.length,168')
 .replace('runs};assert.equal(runs.length','runs,gearRecords:[...gearRecords.values()],originalControllerSha:'+JSON.stringify(sha(src))+',physicalFightByteSha:'+JSON.stringify(sha(policy))+'};assert.equal(runs.length');
assert.equal(slice(assembled,'function fight(data,job,defend)','const runs=[];'),policy);
const T=fs.mkdtempSync(path.join(os.tmpdir(),'ashen-m5-route-runner-'));try{
 fs.symlinkSync(path.join(ROOT,'node_modules'),path.join(T,'node_modules'),'dir');fs.writeFileSync(path.join(T,'run.mjs'),assembled);
 const r=spawnSync(process.execPath,[path.join(T,'run.mjs'),'run',String(seed),tag],{stdio:'inherit',env:process.env});
 if(r.status!==0)process.exitCode=r.status??1;
}finally{fs.unlinkSync(path.join(T,'node_modules'));fs.unlinkSync(path.join(T,'run.mjs'));fs.rmdirSync(T);}
