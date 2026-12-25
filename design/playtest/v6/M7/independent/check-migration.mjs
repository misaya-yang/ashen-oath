// Black-box comparison against the immutable M6 save and published Campaign API.
// Emits failures instead of throwing them away at the first counterexample.
import fs from 'node:fs';import path from 'node:path';import{fileURLToPath}from'node:url';import{createHash}from'node:crypto';import{isDeepStrictEqual as same}from'node:util';import{createServer}from'vite';
const here=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(here,'../../../../..'),root=process.env.ASHEN_SOURCE??repo,tag=process.argv[2]||'local';if(!/^[a-z0-9-]+$/.test(tag))throw Error(tag);
const sha=b=>createHash('sha256').update(b).digest('hex'),read=p=>fs.readFileSync(path.join(here,p),'utf8'),prior=JSON.parse(read('m6-baseline.json')),r=x=>Math.round(x*1e6)/1e6;
const memory=(bytes,legacy=null)=>{const m=new Map,log=[];if(bytes!==null)m.set('ashen_oath_v2',bytes);if(legacy!==null)m.set('ashen_oath_v1',legacy);return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{log.push(k);m.set(k,v);},log};};
const vite=await createServer({root,configFile:false,logLevel:'error',appType:'custom',server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
const failures=[],out={source:Object.fromEntries(['src/domain/progression.ts','src/domain/gear.ts','src/domain/Campaign.ts','src/save/migrate.ts'].map(p=>[p,sha(fs.readFileSync(path.join(root,p)))])),script:sha(fs.readFileSync(fileURLToPath(import.meta.url))),profiles:{},failures};
const check=(ok,msg,detail)=>{if(!ok)failures.push({msg,...detail===undefined?{}:{detail}});return!!ok;};
try{
const {Campaign}=await vite.ssrLoadModule('/src/domain/Campaign.ts'),{content}=await vite.ssrLoadModule('/src/data/content.ts');
const oldItems=(s)=>Object.entries(s.inventory).filter(([id,n])=>n>0&&['weapon','armor','talisman'].includes(content.items[id]?.kind)&&!['pilgrim_sword','pilgrim_staff','pilgrim_coat'].includes(id)).map(([id])=>id).sort();
const acquired=g=>[...(g?.items??[]),...(g?.overflow??[])],stories=c=>acquired(c.state.gear).filter(x=>x.storyId),story=c=>Object.fromEntries(stories(c).map(x=>[x.storyId,x]));
const stats=c=>JSON.parse(JSON.stringify(c.getLoadout().stats));
for(const [name,oracle]of Object.entries(prior.profiles)){
 const raw=read('legacy/'+name+'.json');if(sha(raw)!==oracle.sha256)throw Error('frozen fixture drift '+name);const s=JSON.parse(raw),store=memory(raw),c=Campaign.load(store),wanted=oldItems(s),model=out.profiles[name]={coldWrites:store.log.length,wanted,legend:[],statsDelta:{},sameItemIds:0};check(c&&store.log.length===0,name+' valid v2 must not write before player action');if(!c)continue;
 const g=c.state.gear,b=c.getLoadout(),rows=acquired(g);model.legend=stories(c).map(i=>[i.storyId,i.id,i.slot,i.setId??null,i.uniqueEffectId??null]);
 check(same(wanted,[...new Set(model.legend.map(q=>q[0]))].sort()),name+' missing or extra earned story id',{got:model.legend.map(q=>q[0]),wanted});check(new Set(model.legend.map(q=>q[0])).size===model.legend.length,name+' duplicate story relic');
 const j=story(c);for(const id of wanted){if(!j[id])continue;check(!!j[id].setId&&!!j[id].uniqueEffectId,name+' signed item without visible set/trait '+id);check(!rows.some(x=>x!==j[id]&&x.id===j[id].id),name+' duplicate occupied ID: '+id);}
 for(const it of acquired(s.gear)){const got=rows.find(x=>x.id===it.id);if(got)model.sameItemIds++;check(!!got,name+' lost original drop: '+it.id);if(!got)continue;
  for(const[k,v]of Object.entries(it))check(same(got[k],v),name+' overwrote original '+k+' '+it.id,{before:v,after:got[k]});}
 if(s.gear){check(same(g?.materials,s.gear.materials),name+' migration charged currency',g?.materials);check(same(g?.oath,s.gear.oath),name+' oath changed');check(same(g?.pages,s.gear.pages),name+' changed closet');for(const[k,v]of Object.entries(s.gear.equipped))check(g?.equipped[k]===v,name+' displaced equipped drop '+k);model.equippedNow=g?.equipped;}
 for(const[k,v]of Object.entries(oracle.stats)){const a=b.stats[k];if(typeof v==='number'){model.statsDelta[k]=r((a??0)-v);check(typeof a==='number'&&a+1e-6>=v,name+' lost '+k,{before:v,after:a});}}
 for(const[k,v]of Object.entries(oracle.sets??{}))check((b.setCounts?.[k]??0)>=v,name+' lost set count '+k);
 for(const k of oracle.unique??[])check(b.uniqueEffects?.includes(k),name+' lost legacy combat effect '+k);
 for(const k of ['runes','inventory','forge','claims','clears','skills'])if(k in s)check(same(c.state[k],s[k]),name+' changed old '+k);
 if(s.gear?.pages){const before=stats(c);check(c.changeOutfit('II'),name+' could not wear old closet II');check(c.changeOutfit('I'),name+' could not wear old closet I');check(same(stats(c),before),name+' wearing migrated prior closet twice changes stats');}
 if(name.startsWith('paid-')){const before=stats(c),job=c.state.profession??c.state.classId;
   c.switchClass('swordsman');const sword=stats(c);c.switchClass('mage');const mage=stats(c);if(job==='swordsman'||job==='mage')c.switchClass(job);else c.switchProfession(job);
   model.afterClassChange={sword,mage,sameBack:same(before,stats(c))};check(model.afterClassChange.sameBack,name+' role roundtrip changes earned stats');
   for(const k of ['maxHp','attack','poise','defense']){check(sword[k]+1e-6>=prior.profiles['paid-swordsman'].stats[k],name+' lost inactive sword base '+k);check(mage[k]+1e-6>=prior.profiles['paid-mage'].stats[k],name+' lost inactive caster base '+k);}
 }
 const pre=stats(c);check(c.save(),name+' did not persist checkpoint');const p=Campaign.load(store);check(p&&same(stats(p),pre),name+' power changes on cold load');const once=p&&JSON.stringify(p.state.gear);if(p){p.save();const q=Campaign.load(store);check(q&&JSON.stringify(q.state.gear)===once,name+' migration not idempotent (gear repeated?)');check(same(wanted,stories(q).map(a=>a.storyId).sort()),name+' duplicate/lost on second cold load');}
}
const [mageOld,guardOld,crafted]=['paid-mage','paid-guardian','crafted-mail'].map(k=>read('legacy/'+k+'.json'));
const duplicate=memory(guardOld),source=memory(mageOld);const once=Campaign.mergeVaultIntoMain(duplicate,source,true),c=Campaign.load(duplicate);const amount=c?stories(c):[];const stat=c&&stats(c);const twice=Campaign.mergeVaultIntoMain(duplicate,source,true),q=Campaign.load(duplicate);
out.sameOriginMerge={first:once,second:twice,duplicates:amount.map(x=>x.storyId).filter((v,i,a)=>a.indexOf(v)!==i),untouchedVault:source.log.length===0,stable:!!q&&same(stats(q),stat),mainStoryCount:amount.length,rawSourceHash:sha(mageOld)};
check(out.sameOriginMerge.duplicates.length===0,'two independent saves may not produce two permanent copies of story id',out.sameOriginMerge.duplicates);check(out.sameOriginMerge.untouchedVault,'must not alter source vault');check(twice?.mergedItems===0&&out.sameOriginMerge.stable,'second imported source may not pay/apply twice');
const target=memory(guardOld),craftSrc=memory(crafted);const originHas=!!story(Campaign.load(target)).hinge_mail,res=Campaign.mergeVaultIntoMain(target,craftSrc,true),after=Campaign.load(target);out.sourceOnlyLegend={originHas,first:res,mainHas:after&&!!story(after).hinge_mail,rawVaultPreserved:craftSrc.log.length===0};if(after&&story(after).hinge_mail){const y=story(after).hinge_mail;check(after.state.inventory.hinge_mail>0,'source-only imported story true object not reflected as collected (permits duplicate reward/craft)');check(after.equipRelic(y.id),'source-only imported gear cannot be equipped');}
check(!originHas&&out.sourceOnlyLegend.mainHas&&out.sourceOnlyLegend.rawVaultPreserved,'genuinely source-only crafted item not acquired once');
// Deliberately different enhancement / affixes on two real copies of a named item, not a synthetic gear table.
const ma=memory(guardOld),va=memory(mageOld),main=Campaign.load(ma),vault=Campaign.load(va),key='dawn_greatsword';
const id=story(main)?.[key]?.id,sid=story(vault)?.[key]?.id;
if(id&&sid){const origRandom=Math.random;try{
 Math.random=()=>.17;check(main.rerollRelic(id),'main legitimate paid reroll failed');check(main.toggleLockRelic(id),'main lock fails');
 const m=structuredClone(story(main)[key]);Math.random=()=>.71;check(vault.rerollRelic(sid),'source paid reroll failed');Math.random=()=>.01;
 const gain=vault.enhanceRelic(sid),z=vault.enhanceRelic(sid);check(gain===true&&z===true,'could not raise genuinely acquired named source above dest',{gain,z});
 const v=structuredClone(story(vault)[key]),rawSource=va.getItem('ashen_oath_v2'),bare=Object.entries(main.state.gear.equipped);
 const result=Campaign.mergeVaultIntoMain(ma,va,true),merged=Campaign.load(ma),m2=story(merged)[key],dupes=acquired(merged.state.gear).filter(x=>x.storyId===key);
 check(dupes.length===1&&m2.level===v.level&&m2.id===m.id&&same(m2.affixes,m.affixes)&&m2.locked===true,'same legend must keep main rolls/lock/ID but legitimately higher level once');
 check(same(bare,Object.entries(merged.state.gear.equipped)),'merge silently changed player outfit');
 const transported=acquired(merged.state.gear).filter(x=>x.id.startsWith('v:'));
 check(transported.length>0&&transported.every(x=>!x.storyId&&!x.legacyStory),'ordinary vault import cloned the main-only folded bonus');
 check(va.getItem('ashen_oath_v2')===rawSource,'enhanced source changed during independent vault import');
 const repeat=Campaign.mergeVaultIntoMain(ma,va,true),m3=story(Campaign.load(ma))[key];check(repeat.mergedItems===0&&same(m2,m3),'reopened duplicate upgraded signed gear mutated');
 out.upgradedVault={before:m.level,source:v.level,after:m2.level,retainedMainRoll:same(m.affixes,m2.affixes),privateSourceUnchanged:va.getItem('ashen_oath_v2')===rawSource,physicalImports:transported.length,first:result,second:repeat};
}finally{Math.random=origRandom;}}
// Toggle each of the three formerly overlapping slots: a real on/off comparison of total loadout,
// never getLoadout().stats compared merely with itself. Re-wearing exactly the old physical item
// must restore identical values; signed-only replacement equals the stripped-first route.
const trials=[['weapon','dawn_greatsword','attack'],['coat','sunlight_coat','maxHp'],['charm','moon_pendant','maxHp']];out.unequip={};
for(const [slot,legend,stat]of trials){const a=Campaign.load(memory(guardOld)),b=Campaign.load(memory(guardOld)),old=a.state.gear.equipped[slot],sel=story(a)[legend],base=stats(a);
 const oldWithout=JSON.parse(guardOld);if(slot==='weapon')oldWithout.books.swordsman.weapon='pilgrim_sword';if(slot==='coat')oldWithout.equipment.armor='pilgrim_coat';if(slot==='charm')oldWithout.equipment.charm=null;
 const counter=Campaign.load(memory(JSON.stringify(oldWithout)));const counterBefore=stats(counter);check(base[stat]>counterBefore[stat],slot+' the M6 equipped named flat must actually be present on worn physical object');
 check(a.removeRelic(slot)&&counter.removeRelic(slot),'could not remove migrated '+slot);const stripped=stats(a);check(!a.state.gear.equipped[slot]&&same(stripped,stats(counter)),slot+' original story property remained outside its now-unequipped object',{base:base[stat],stripped:stripped[stat],without:stats(counter)[stat]});
 check(a.equipRelic(sel.id)&&b.equipRelic(story(b)[legend].id),'signed-only replacing '+slot+' failed');const repl=stats(a);check(same(repl,stats(b)),'folded bonus follows old slot even after different order '+slot);
 const normal=a.getLoadout(),once=Object.values(a.state.gear.equipped).filter(x=>x===sel.id).length;check(once===1&&normal.uniqueEffects.includes(sel.uniqueEffectId),'replaced legend not equipped exactly once');
 check(a.equipRelic(old)&&same(stats(a),base),'re-equipping prior actual object no longer restores power '+slot);
 out.unequip[slot]={old,signed:sel.id,stat,combined:base[stat],withoutOldFlat:counterBefore[stat],stripped:stripped[stat],signedOnly:repl[stat],restored:stats(a)[stat]};}
const template=JSON.parse(mageOld),v1={version:1,classId:'mage',level:template.level,runes:2300,weaponLevel:3,armorLevel:2,inventory:{...template.inventory},equipment:{weapon:'tide_astrolabe',armor:'sunlight_coat',talisman:'moon_pendant'},defeated:[...template.defeated],skills:template.books.mage.skills,equippedSkills:template.books.mage.equipped};const vs=memory(null,JSON.stringify(v1)),v=Campaign.load(vs);out.legacyV1={wroteV2:vs.log,unchangedV1:vs.getItem('ashen_oath_v1')===JSON.stringify(v1),runes:v?.state.runes,gear:v&&stories(v).map(x=>x.storyId),weapon:v?.getLoadout().weaponName,stats:v&&stats(v)};check(out.legacyV1.unchangedV1&&!!v&&vs.log.filter(k=>k==='ashen_oath_v2').length===1,'v1 fallback copy path lost original or made repeated save');check(v&&['tide_astrolabe','sunlight_coat','moon_pendant'].every(id=>id in story(v)),'v1 selected outfit failed conversion');
}finally{await vite.close();}
fs.writeFileSync(path.join(here,tag+'-migration.json'),JSON.stringify(out,null,1)+'\n');console.log(tag,'native legacy profiles',Object.keys(out.profiles).length,'failures',failures.length,JSON.stringify(failures.slice(0,10)));if(failures.length)process.exitCode=1;
