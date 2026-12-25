// Full ashen_oath_v2 bytes are serialized between independent Campaign + combat engine instances.
// The seven branches have no game commands, fake enemies, test-only HP, clock or private method access.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import {isDeepStrictEqual as eq} from 'node:util';import {createServer} from 'vite';import assert from 'node:assert/strict';
const H=path.dirname(fileURLToPath(import.meta.url)),M=path.dirname(H),root=process.env.ASHEN_SOURCE??path.resolve(H,'../../../../..'),tag=process.argv[2]??'local',h=x=>createHash('sha256').update(x).digest('hex'),read=p=>fs.readFileSync(p,'utf8');assert(/^[a-z0-9-]+$/.test(tag));
const book=JSON.parse(read(path.join(M,'keybook/final.json'))),svc=await createServer({root,configFile:false,logLevel:'error',appType:'custom',server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
const checks=[],issues=[],check=(test,id,detail)=>{checks.push({id,ok:!!test});if(!test)issues.push({id,detail});},obs=e=>({t:e.time,type:e.type,phase:e.phase,kind:e.kind,move:e.moveId,amount:e.amount,data:e.data,target:e.targetId});
const mem=bytes=>{const m=new Map([['ashen_oath_v2',bytes]]);return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};const face=s=>({zones:s.zones.filter(z=>z.sourceMove?.startsWith('set-')).map(z=>[z.sourceMove,z.x,z.y,z.life,z.duration]),bolts:s.projectiles.filter(z=>z.sourceMove?.startsWith('set-')).map(z=>[z.sourceMove,z.x,z.y,z.z,z.element,z.life]),hp:s.player.hp,cd:Object.fromEntries(Object.entries(s.player.cooldowns).filter(x=>x[1]>0))});
try{const [C,B,I,D,V]=await Promise.all(['domain/Campaign','game/combat/CombatSystem','game/combat/bindings','data/delves','data/vaultBoons'].map(p=>svc.ssrLoadModule('/src/'+p+'.ts')));
function open(bytes){const store=mem(bytes),c=C.Campaign.load(store);assert(c&&c.state.run&&c.state.route==='dungeon');const r=c.state.run,room=c.currentRoom(),fight=c.roomBattle(),seed=r.delve?D.delveSceneSeed(r.delve,r.room):c.state.runCounter+17;
 const sim=new B.CombatSystem({...fight,roomTactic:c.currentRoomTactic(),player:c.getLoadout(),width:room.width??1280,difficulty:r.difficulty,boons:V.chosenBoons(r),autoExecute:c.state.settings.autoExecute,waves:room.waves,spawn:{x:176,y:445},seed});
 if(c.checkpoint())sim.restore(c.checkpoint());let f=0;const target=new EventTarget(),held=new Set();Object.defineProperty(target,'performance',{value:{now:()=>f*1000/60}});const io=new I.InputController(target);
 return {store,c,sim,firstEvents:sim.drainEvents().map(obs),step(keys=[]){for(const k of [...held])if(!keys.includes(k)){io.setKey(k,false);held.delete(k);}for(const k of keys)if(!held.has(k)){io.setKey(k,true);held.add(k);}sim.update(1/60,io.sample());f++; const batch=sim.drainEvents();const fallen=batch.filter(e=>e.targetId&&(e.type==='kill'||e.type==='action'&&e.kind==='formation-rout'&&e.phase==='flee')).map(e=>({uid:e.targetId,definitionId:sim.enemies.find(a=>a.uid===e.targetId)?.definitionId,...(e.phase==='flee'?{fled:true}:{})}));if(fallen.length)c.recordKills(fallen,!!sim.snapshot.field?.pendingBlast);return batch;},close(){io.dispose();sim.dispose();}};}
const sig=(e,set)=>e.type==='action'&&e.phase==='resonance'&&e.moveId==='set-'+set;const payoff=(e,set)=>e.moveId===({hearth:'set-hearth-trail',vigil:'set-vigil-wave',gale:'set-gale-echo',breaker:'set-breaker-echo',astral:'set-astral-bolt',reliquary:'set-reliquary-seal'})[set];
const cases={};
for(const {set,offsets}of book.sets){const cfg=offsets[0],raw=read(path.join(M,'earned',set+'.json')),original=open(raw);let keys=[],basis=null;const edges=new Map(cfg.edges);let earned=false;
 try{
 for(let f=0;f<cfg.frames+451;f++){if(!earned&&edges.has(f))keys=edges.get(f);const es=original.step(earned?[]:keys);for(const e of es){if(sig(e,set)&&!earned){earned=true;basis={f,e:obs(e),events:es.map(obs),ts:original.sim.snapshot.time};}}
   const debt=original.sim.checkpoint().resonance?.pending?.find(d=>d.kind===set);if(!earned||!debt)continue;
   if(set==='hearth'&&debt.paid<2)continue;
   const cp=structuredClone(original.sim.checkpoint());assert(original.c.saveCheckpoint(cp));const bytes=original.store.getItem('ashen_oath_v2'),fresh=open(bytes),after=structuredClone(fresh.sim.checkpoint()),initialFace=face(fresh.sim.snapshot);const a={f,basis,bytes:h(bytes),room:fresh.c.state.run.room,sourceRes:cp.resonance,afterRes:after.resonance,spriteAtRead:initialFace.events,loadEffectEvents:fresh.firstEvents.filter(e=>e.move?.startsWith('set-')),health:[cp.player.hp,after.player.hp],fieldsAfter:initialFace.zones,boltsAfter:initialFace.bolts,live:[],cold:[],cold2:[],startingCD:[cp.player.cooldowns['set-vigil-wave'],after.player.cooldowns['set-vigil-wave']]};cases[set]=a;
   const pending=x=>x.resonance?.pending?.filter(d=>d.kind===set);
   check(eq(pending(cp),pending(after)),set+' serialized debt and paid intervals survive real storage',a);check(a.loadEffectEvents.length===0,set+' load cannot grant/announce the set a second time',a.loadEffectEvents);check(Math.abs(cp.player.hp-after.player.hp)<1e-6,set+' restore grants no free ten-percent heal',[cp.player.hp,after.player.hp]);if(set==='vigil')check(eq(...a.startingCD),'vigil ICD cannot reset by reload',a.startingCD);
   const again=open(bytes);
   try{for(let j=0;j<310;j++){for(const[object,id]of [[original,'live'],[fresh,'cold'],[again,'cold2']]){const ev=object.step([]);a[id].push(...ev.filter(e=>sig(e,set)||payoff(e,set)).map(e=>({f:j,...obs(e)})));}}
   check(eq(a.cold,a.cold2),set+' two independent disk continuations must produce identical payoff receipts');for(const track of ['live','cold']){const e=a[track],receipts=e.filter(x=>x.phase==='resonance'),pulses=e.filter(x=>x.type==='zone'&&x.phase==='pulse'),hits=e.filter(x=>x.type==='hit');
     // Leftover legitimate actions/AI can create new work in the warm branch; cold reload cannot fabricate an originating gameplay input.
     if(track==='cold')check(!receipts.length,set+' absent fresh input must not create a new set opportunity',receipts);
     if(set==='hearth')check(eq(pulses.map(x=>x.data.beat),[3,4,5,6]),set+' '+track+' only four unpaid ground ticks',[pulses,cp.resonance]);
     if(set==='vigil')check(pulses.length===1&&pulses[0].data.beat===1,set+' '+track+' one actual outstanding wave',pulses);
     if(set==='gale')check(pulses.length===1&&e.filter(x=>x.phase==='refund').length===1,set+' '+track+' pays one burst and one bounded resource refund',e.map(x=>[x.type,x.phase,x.amount]));
     if(set==='breaker')check(hits.length>=1&&hits[0].amount===Math.round(basis.e.data.base*.25),set+' '+track+' first post-load echo must resolve same quarter of a real strike',[basis.e,hits]);
     if(set==='astral')check(hits.length>=1&&hits[0].data.secondary&&hits[0].f<90,set+' '+track+' the already paid star physically reaches a body',hits);
     if(set==='reliquary')check(!e.some(x=>x.type==='heal'),set+' '+track+' visual seal must not repeat heal in recovery',e);}
     const closing=fresh.sim.checkpoint();check(!(closing.resonance?.pending??[]).some(x=>x.kind===set),set+' cold drains all original fields exactly once');
     assert(fresh.c.saveCheckpoint(closing));const afterSpent=open(fresh.store.getItem('ashen_oath_v2'));try{let extra=[];for(let i=0;i<110;i++)extra.push(...afterSpent.step().filter(e=>payoff(e,set)||sig(e,set)).map(obs));check(!extra.length,set+' post-settlement reload does not replay signature or payoff',extra);}finally{afterSpent.close();}
   }finally{fresh.close();again.close();}
   break;
 }check(!!cases[set],set+' genuine field checkpoint captured (zero qualifies as unmeasured)',basis);
 }finally{original.close();}}
// Doors preserve the explicitly displayed combo window. A counted critical belongs to that combo,
 // not to its corpse or old ground field. Play a real early room through its next available door.
const travel=[];
for(const mode of ['bossrush','dungeon','endless']){
 const ss=book.sets.find(x=>x.set==='breaker').offsets[0],raw=read(path.join(M,'earned/breaker.json'));let origin=raw;
 if(mode!=='bossrush'){const old=mem(raw),town=C.Campaign.load(old);town.finishRun('retreat');assert(town.returnTown());assert(town.enterDelve(mode,'challenge'));origin=old.getItem('ashen_oath_v2');}
 const g=open(origin),edges=new Map(ss.edges);let keys=[],prev,observed=0,lock=null;
 try{for(let f=0;f<4700&&!g.sim.player.dead;f++){
   const v=g.sim.snapshot,t=v.enemies.filter(x=>!x.dead).sort((a,b)=>Math.hypot(a.x-v.player.x,1.4*(a.y-v.player.y))-Math.hypot(b.x-v.player.x,1.4*(b.y-v.player.y)))[0];if(!t)keys=[];
   else if(mode==='bossrush'&&f<ss.frames){if(edges.has(f))keys=edges.get(f);}else{keys=[];const dx=t.x-v.player.x,dy=t.y-v.player.y;
     if(Math.abs(dx)>120||Math.sign(dx)!==v.player.dir&&Math.abs(dx)>15)keys.push(dx>0?'KeyD':'KeyA');if(Math.abs(dy)>9)keys.push(dy>0?'KeyS':'KeyW');
     if(f%9===0)keys.push('KeyJ');if(f%51===4)keys.push(['KeyU','KeyI','KeyO','KeyP','Digit1','Digit3'][Math.floor(f/51)%6]);if(v.player.hp<v.player.maxHp*.4&&f%21===1)keys.push('KeyQ');}
   const es=g.step(keys); const cp=g.sim.checkpoint();
   const pcrit=es.filter(e=>e.type==='hit'&&e.actorId==='player'&&e.data?.crit&&!e.data.secondary).length;
   if(!cp.rhythm||!cp.rhythm.remaining)observed=0;else observed+=pcrit;
   if(!g.sim.snapshot.complete){prev=cp;continue;}
   const door=g.c.currentRoom()?.exits?.find(k=>g.c.doorOpen(k));
   if(!door){lock={f,mode,unavailable:true,state:g.c.state.route,from:g.c.state.run?.room};break;}
   const from=g.c.state.run.room;assert(g.c.enterRoom(door,cp));const next=g.c.checkpoint();const value=x=>x?.resonance?.critical??0;const expected=prev?.rhythm?.remaining>0?Math.min(15,value(prev)+pcrit):pcrit;
   const cold=open(g.store.getItem('ashen_oath_v2'));let restored;try{restored=cold.sim.checkpoint();}finally{cold.close();}
   lock={f,mode,from,door,prevCritical:value(prev),lastCriticalHits:pcrit,visibleComboAtClear:cp.rhythm?.combo??0,visibleComboNext:next.rhythm?.combo??0,expected,clear:value(cp),next:value(next),frozen:value(restored),nextPending:next.resonance?.pending?.length??0};
   if(expected>0&&cp.rhythm.remaining>0&&next.rhythm.remaining>0){check(value(cp)===expected&&value(next)===expected&&value(restored)===expected,'forward '+mode+' door: counted critical passes when the same displayed combo is retained',lock);check(!lock.nextPending,'forward '+mode+' door cannot bring the prior room floor/projectile',lock);}
   break;
 }travel.push(lock??{mode,died:g.sim.player.dead,won:g.sim.snapshot.complete});}finally{g.close();}}
const output={travel,source:Object.fromEntries(['src/game/combat/CombatSystem.ts','src/game/combat/FourPieceResonance.ts','src/shared/setResonance.ts','src/save/migrate.ts'].map(p=>[p,h(fs.readFileSync(path.join(root,p)))])),inputs:h(fs.readFileSync(path.join(M,'keybook/final.json'))),harness:h(fs.readFileSync(fileURLToPath(import.meta.url))),checks,cases,issues};fs.writeFileSync(path.join(H,tag+'-cold.json'),JSON.stringify(output)+'\n');console.log('cases',Object.keys(cases),'checks',checks.length,'failed',issues.map(x=>x.id));if(issues.length)process.exitCode=1;
}finally{await svc.close();}
