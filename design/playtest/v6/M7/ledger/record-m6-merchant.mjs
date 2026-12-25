// Reproduce a signed-quest purchase + vault transfer using M6 itself (no hand-edited save or candidate code).
import {createServer} from 'vite';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const here=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(here,'../../../../..'),root=process.env.ASHEN_M6_SOURCE,key='ashen_oath_v2';
const h=s=>createHash('sha256').update(s).digest('hex'),read=p=>fs.readFileSync(path.join(repo,p),'utf8'),memory=s=>({getItem:k=>k===key?s:null,setItem:(k,b)=>{assert.equal(k,key);s=b;}});
assert(root,'Supply a frozen 04aff415159f268f750bf1aa7319176dcaf9958f source checkout, not the candidate.');
assert.equal(h(fs.readFileSync(path.join(root,'src/domain/gear.ts'))),'d7923a45b6657d72b2e4fa370ee556a7c4ef291d9f4dd948b6c39ab0a65c9bd7');
const v=await createServer({root,configFile:false,logLevel:'error',server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
try{
 const {Campaign}=await v.ssrLoadModule('/src/domain/Campaign.ts');
 const vault='tests/v6/fixtures/v5-m12-vault-guardian.raw.json',rows={commit:'04aff415159f268f750bf1aa7319176dcaf9958f',inputs:{[vault]:h(read(vault))},profiles:{}};
 for(const body of ['swordsman','mage']){
   const origin='tests/v2/fixtures/cxrp-'+body+'-native-ending.raw.json',main=memory(read(origin)),vs=memory(read(vault));rows.inputs[origin]=h(read(origin));
   const merge=Campaign.mergeVaultIntoMain(main,vs,true);assert(merge&&!merge.pending&&merge.mergedItems===7);
   const b=main.getItem(key);assert.equal(Campaign.mergeVaultIntoMain(main,vs,true).mergedItems,0);assert.equal(main.getItem(key),b);
   const c=Campaign.load(main),tape=[];function act(name,...args){const r=c[name](...args);assert(r,name+': '+args+' => '+r);tape.push([name,...args]);}
   for(const [id,vendor] of [['bell_blade','smith'],['dawn_greatsword','smith'],['bell_rod','smith'],['tide_astrolabe','smith'],['sunlight_coat','smith'],['moon_pendant','merchant']])act('buy',id,vendor);
   // A second unique purchase is refused and must not debit the wallet.
   const paid=c.state.runes;assert.equal(c.buy('bell_rod','smith'),false);assert.equal(c.state.runes,paid);act('switchClass','swordsman');act('equipItem','dawn_greatsword');act('switchClass','mage');act('equipItem','tide_astrolabe');
   act('switchClass',body);act('equipItem','sunlight_coat');act('equipItem','empty_crown');
   for(let i=0;i<3;i++)act('upgrade','weapon');for(let i=0;i<2;i++)act('upgrade','armor');
   const ids=Object.fromEntries(c.state.gear.items.filter(i=>i.slot!=='charm'||i.setId==='gale').map(i=>[i.slot,i.id]));
   for(const k of ['weapon','coat','charm','boots'])act('equipRelic',ids[k]);
   const random=Math.random;let state=39127;Math.random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
   try{act('enhanceRelic',ids.weapon);act('rerollRelic',ids.charm);}finally{Math.random=random;}
   act('toggleLockRelic',ids.charm);act('saveOutfit','I');act('removeRelic','weapon');act('saveOutfit','II');act('changeOutfit','I');
   assert.equal(c.getLoadout().setCounts.gale,2);assert.equal(c.state.inventory.bell_rod,1);assert(c.save());
   const final=main.getItem(key);fs.writeFileSync(path.join(here,'mixed-'+body+'.raw.json'),final);
   const rosters={};for(const job of ['swordsman','mage','paladin','assassin','guardian','priest','elementalist']){
    const d=Campaign.load(memory(final));assert(job==='swordsman'||job==='mage'?d.switchClass(job):d.switchProfession(job));
    const l=d.getLoadout();rosters[job]={stats:l.stats,weapon:l.weaponName,skills:l.skills,main:l.equipped,sets:l.setCounts,effects:l.uniqueEffects};
   }
   rows.profiles[body]={filename:'mixed-'+body+'.raw.json',sha256:h(final),origin,tape,rosters,importReceipt:merge,rerollSeed:39127};
 }
 fs.writeFileSync(path.join(here,'m6-merchant-ledger.json'),JSON.stringify(rows,null,1)+'\n');console.log(Object.values(rows.profiles).map(x=>[x.filename,x.sha256,x.importReceipt]));
}finally{await v.close();}
