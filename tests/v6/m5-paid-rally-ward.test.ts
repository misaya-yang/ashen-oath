import {expect,it} from 'vitest';
import type {CombatCheckpoint} from '../../src/shared/types';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT} from '../../src/shared/types';
import {SAVE_KEY} from '../../src/save/storage';

// Rally is a once-per-expedition ally signal, not a learnable ward on the sword's book.
function paidSupport(check:(entry:string, fresh:CombatSystem, c:Campaign, original:CombatCheckpoint)=>void){
 const bytes=new Map<string,string>(),disk={getItem:(key:string)=>bytes.get(key)??null,setItem:(key:string,v:string)=>{bytes.set(key,v);}};
 let c=Campaign.newGame('swordsman','standard',disk);const field={x:354,y:502,hp:60};
 const chapters=[
 ['q1','sanctuary','keeper','rootcourt','path kiln chief'],['q2','greyharbor','scribe','belltower','market vestry choir chief'],
 ['q3','moonquay','pilot','tidalwell','steps sluice jetty chief'],['q4','frostwatch','standard','bonepass','trench ribs camp chief'],
 ['q5','frostwatch','standard','sunworks','lift crucible store chain chief'],['q6','sanctuary','keeper','hollowthrone','namegate court']];
 const make=()=>{const b=c.roomBattle(),room=c.currentRoom()!;return new CombatSystem({player:c.getLoadout(),difficulty:'standard',
  width:room.width??1280,spawn:{x:176,y:445},waves:room.waves,seed:c.state.runCounter+17,...b});};
 for(const [index,[quest,town,desk,site,route]]of chapters.entries()){
  if(c.state.town!==town)expect(c.travelTown(town)).toBe(true);
  const host=c.currentTown().peoplePositions[desk];c.setTownPosition(host.x,host.y);expect(c.acceptQuest(quest,desk)).toBe(true);
  expect(c.enterDungeon(site)).toBe(true);
  for(const [i,key] of route.split(' ').entries()){
   if(i)expect(c.enterRoom(key)).toBe(true);
   if(['market','jetty','trench','store','court'].includes(key)){
    const relief=c.signalCrew(field);expect(relief?.id).toBe('q'+index);
    if(key==='court'){
     expect(relief?.aid).toBe('rally');expect(c.getLoadout().skillDefinitions.some(s=>s.effect==='ward'&&c.getLoadout().skills[s.id]>0)).toBe(false);
     const sim=make();try{
      sim.supportCrew(relief!.aid,field.x,field.y);for(let f=0;f<12;f++)sim.update(1/60,EMPTY_INPUT);
      const paid=sim.checkpoint();expect(paid.ward?.amount).toBe(Math.round(sim.player.maxHp*.26));
      expect(paid.ward!.remaining).toBeCloseTo(5.8,6);expect(c.saveCheckpoint(paid)).toBe(true);
      const closed=bytes.get(SAVE_KEY);c=Campaign.load(disk)!;expect(c.signalCrew(field)).toBeUndefined();const fresh=make();
      try{fresh.restore(c.checkpoint()!);expect(fresh.player.statuses.ward??0).toBe(paid.ward!.amount);
       expect(fresh.player.statuses.wardTime).toBeCloseTo(paid.ward!.remaining,6);
       expect(fresh.drainEvents()).toEqual([]);expect(bytes.get(SAVE_KEY)).toBe(closed);check(closed!,fresh,c,paid);
      }finally{fresh.dispose();}
     }finally{sim.dispose();}
     return;
    }
   }
   // Travel/unlocks through ordinary campaign settlement, not simulated player inputs.
   for(const e of c.spawns())expect(c.recordKill(e.id,e.definition.id)).toBe(true);
   const object=c.currentRoom()?.objects?.[0];if(object)expect(c.inspectObject(object.id,object)).toBe(true);
  }
  expect(c.state.result?.reason).toBe('victory');expect(c.returnTown()).toBe(true);
  expect(c.reportQuest(quest,desk)).toBe(true);c.setTownPosition(814,485);expect(c.dispatchCrew(quest)).toBe(true);c=Campaign.load(disk)!;
 }
 throw Error('failed to reach the real rally');
}
it('continue keeps a paid ally rally shell, rather than forfeiting it, refreshing it, or needing to signal again',()=>paidSupport(()=>{}));
it.each(['spent','elapsed'] as const)('a %s one-use ally ward cannot reappear on a second cold read',mode=>paidSupport((entry,sim,c,paid)=>{
 const p=sim.player,source=sim.enemies.find(e=>!e.dead)!;expect(source).toBeTruthy();
 if(mode==='spent'){
  // One physical collision consumes a real outstanding pool; its still-positive original 
  // window must not reissue it at restore. The damage itself isn't claimed to be this foe's natural AI.
  sim.hit(p,{attacker:source,move:'spent-shell-contact',amount:paid.ward!.amount+45,poise:0,dir:source.dir,element:'physical',parryable:false,secondary:true});
  expect(sim.checkpoint().guardLedger!.window).toBeGreaterThan(5);
 }else{
  for(let i=0;i<600&&sim.snapshot.time-paid.time<5.82;i++)sim.update(1/60,EMPTY_INPUT);
  expect(sim.snapshot.time-paid.time).toBeGreaterThanOrEqual(5.8);expect(sim.player.dead).toBe(false);
 }
 const cp=sim.checkpoint();expect(cp.ward).toBeUndefined();
 expect(c.saveCheckpoint(cp)).toBe(true);const actual=c.state.run!.checkpoint!;expect(actual.ward).toBeUndefined();
 const bytes=JSON.stringify(c.state),saved=Campaign.load({getItem:k=>k===SAVE_KEY?bytes:null,setItem:()=>{throw Error('read-only');}})!;
 expect(saved.signalCrew({x:354,y:502,hp:60})).toBeUndefined();const room=saved.currentRoom()!;
 const cold=new CombatSystem({player:saved.getLoadout(),difficulty:'standard',width:room.width??1280,waves:room.waves,...saved.roomBattle()});
 try{cold.restore(saved.checkpoint()!);expect(cold.player.statuses.ward||0).toBe(0);expect(cold.checkpoint().ward).toBeUndefined();
  expect(cold.drainEvents()).toEqual([]);expect(bytes).not.toBe(entry);
 }finally{cold.dispose();}
}));
