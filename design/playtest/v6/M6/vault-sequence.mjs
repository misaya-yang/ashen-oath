// Build two comparable release paths: the frozen M5 real QuickVault default for every role,
// AND native cold-continue of exactly those produced saves. No character/AI/save-field edits.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath}from'node:url';import{createHash}from'node:crypto';import{createServer}from'vite';
const D=path.dirname(fileURLToPath(import.meta.url)),R=path.resolve(D,'../../../..');
export const roles=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'];
export const menus={swordsman:'hook-lift',mage:'well-lead',paladin:'cross-brand',assassin:'turn-fan',guardian:'counter-disc',priest:'chain-anvil',elementalist:'frost-arc'};
const sb=process.env.ASHEN_M6_SOURCE??R;
export const service=await createServer({root:sb,configFile:false,appType:'custom',logLevel:'error',server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}});
const load=(f)=>service.ssrLoadModule('/src/'+f+'.ts');
const [{Campaign},{CombatSystem},{InputController},{PROFESSIONS},{quickArts},{chosenBoons},{delveSceneSeed},{lessonsFor}]=await Promise.all(['domain/Campaign','game/combat/CombatSystem','game/combat/bindings','data/professions','data/auxiliaryArts','data/vaultBoons','data/delves','data/learnable'].map(load));
export const sha=x=>createHash('sha256').update(x).digest('hex'), buttons=['KeyU','KeyI','KeyO','KeyP','KeyG','Digit1','Digit2','Digit3','Digit4','KeyY'];
export function game(role,existing=true,flavor='title-vault'){
 const key='ashen_oath_v2',m=new Map(),store={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 const folder=flavor==='town-vault'?'from-town':'origins',file=path.join(D,folder,role+'.json');let c;
 if(existing){m.set(key,fs.readFileSync(file,'utf8'));c=Campaign.load(store);}
 else{const prof=PROFESSIONS[role];if(flavor==='town-vault'){c=Campaign.newGame(prof?.baseClass??role,'standard',store);if(prof&&!c.switchProfession(prof.id))throw Error('switch failed');if(!c.enterDelve('dungeon','standard'))throw Error('legal door blocked');}else c=Campaign.newVaultGame(prof?.baseClass??role,'standard',store,prof?.id);if(!c)throw Error('actual quick vault failed '+role);c.save();fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,m.get(key));}
 if(!c)throw Error('cold load failed');
 const loadout=c.getLoadout(false),arts=quickArts(loadout),ids=[...loadout.equipped,...arts.numbered.map(a=>a.id),arts.signature.id,arts.free.id];
 const r=c.state.run,rm=c.currentRoom(),seed=delveSceneSeed(r.delve,r.room);
 const sim=new CombatSystem({...c.roomBattle(),roomTactic:c.currentRoomTactic(),autoExecute:c.state.settings.autoExecute,player:loadout,boons:chosenBoons(r),width:rm.width||1280,difficulty:r.difficulty,spawn:{x:176,y:445},waves:rm.waves,seed});
 if(c.checkpoint())sim.restore(c.checkpoint());let frame=0;const win=new EventTarget();Object.defineProperty(win,'performance',{value:{now:()=>frame*1000/60}});const ctl=new InputController(win),held=new Set;
 const events=[],ops=[];function step(keys=[],n=1){for(let z=0;z<n;z++){const want=new Set(keys);if([...want].some(x=>!held.has(x))||[...held].some(x=>!want.has(x))){for(const k of [...held])if(!want.has(k)){ctl.setKey(k,false);held.delete(k);}for(const k of keys)if(!held.has(k)){ctl.setKey(k,true);held.add(k);}ops.push([frame,[...keys]]);}sim.update(1/60,ctl.sample());for(const e of sim.drainEvents())events.push({f:frame,t:sim.time,...e});frame++;}}
 return{c,sim,loadout,ids,events,ops,step,controller:ctl,get f(){return frame;},keyFor:id=>buttons[ids.indexOf(id)],dispose(){sim.dispose();ctl.dispose();},summary:{role,origin:folder+'/'+role+'.json',sha:sha(fs.readFileSync(file)),sourceAction:flavor==='town-vault'?'Unmodified M5 Campaign.newGame, default old path or native switchProfession in town, then real enterDelve and save. No rank, loadout, enemy or position edit.':'Official title quick-vault / Campaign.newVaultGame, unmodified as written, then ordinary continue/cold read',seed,entry:r.room,site:r.dungeon,setup:{def:loadout.profession??loadout.classId,stats:loadout.stats,skills:ids,learned:loadout.skills,bank:loadout.numberPins??null}}};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const data={fixtureVersion:'M5 bd32e1d',sourceBundle:'c66bb898df9403d0310d29aa1fcaecd1857cfb15565d0bd8f5a1f3118df498c5',rows:[]};for(const role of roles){const g=game(role,process.argv[2]!=='create',process.argv[3]??'title-vault');data.rows.push(g.summary);console.log(role,g.ids,g.loadout.stats.maxHp,g.summary.seed,g.sim.enemies.map(x=>x.definitionId).join(','));g.dispose();}if(process.argv[2]==='create')fs.writeFileSync(path.join(D,process.argv[3]==='town-vault'?'seven-town-origins.json':'seven-origins.json'),JSON.stringify(data,null,2)+'\n');}finally{await service.close();}
}
