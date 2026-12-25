import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT} from '../../src/shared/types';
import {SAVE_KEY} from '../../src/save/storage';

// Deterministic contact/clock integration fixture, NOT a claim that any one macro 
// naturally drew four boss swings during the 2.2s fatigue window.
// Real engine damage/parry/gating, no injected statuses, stamina, guard ledger or phase flag.
it('a 0.6s earned guard break survives a boss oath, a stamina pickup and cold load without a false gold parry window',()=>{
 const raw=readFileSync(new URL('../../design/playtest/v6/M3/frostking-earned.json',import.meta.url),'utf8');
 const m=new Map([[SAVE_KEY,raw]]),store={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};
 const c=Campaign.load(store)!;const make=(campaign:Campaign)=>{const room=campaign.currentRoom()!,r=campaign.state.run!;
  return new CombatSystem({player:campaign.getLoadout(),width:room.width??1280,seed:campaign.state.runCounter+17,
   roomTactic:campaign.currentRoomTactic(),difficulty:r.difficulty,waves:room.waves,...campaign.roomBattle()});};
 const sim=make(c);try{
  sim.restore(c.checkpoint()!);
  const boss=sim.enemies.find(a=>a.boss)!,p=sim.player;expect(boss.phase).toBe(1);const before=p.hp;
  sim.supportCrew('rally',p.x,p.y);
  const h={attacker:boss,move:'frostking-0',amount:6,poise:1,dir:boss.dir,element:'physical' as const,heavy:true,parryable:false};
  let paid=0,breaks=0;for(let beat=0;beat<7&&!breaks;beat++){
   sim.hit(p,h);const events=sim.drainEvents();paid+=events.filter(e=>e.kind==='shield-fatigue').length;
   breaks+=events.filter(e=>e.kind==='shield-fatigue'&&e.phase==='break').length;
   if(!breaks)for(let i=0;i<9;i++)sim.update(1/60,EMPTY_INPUT);
  }
  expect(paid).toBeGreaterThan(2);expect(breaks).toBe(1);expect(p.hp).toBe(before);
  expect(sim.checkpoint().guardLedger!.broken).toBeCloseTo(.6,8);expect(p.stamina).toBe(0);
  expect(sim.useQuickConsumable('stamina',.4)).toBe(true);expect(p.stamina).toBeGreaterThan(6);
  expect(sim.snapshot.guardLead).toBe(0); // Cannot fake a K catch merely by drinking after the break.
  const threshold=boss.maxHp*.52;
  let contact=0;while(!sim.snapshot.bossTransition&&contact++<10){
   sim.hit(boss,{attacker:p,move:'cinder_bolt',amount:Math.max(250,boss.hp-threshold+300),poise:0,dir:p.dir,element:'arcane',piercesGuard:true,secondary:true});
   sim.update(1/60,EMPTY_INPUT);
  }
  expect(sim.snapshot.bossTransition).toBeTruthy();const held=sim.checkpoint().guardLedger!.broken;
  expect(held).toBeGreaterThan(.5);
  let frames=0;while(sim.snapshot.bossTransition&&frames++<93){
   const old=p.hp;sim.update(1/60,{...EMPTY_INPUT,x:1,parry:true});
   expect(p.hp).toBe(old);expect(sim.snapshot.guardLead).toBe(0);
   expect(sim.checkpoint().guardLedger!.broken).toBeCloseTo(held,8);
  }
  expect(frames).toBeGreaterThan(84);expect(frames).toBeLessThan(92);
  const cp=sim.checkpoint();expect(c.saveCheckpoint(cp)).toBe(true);const disk=m.get(SAVE_KEY),loaded=Campaign.load(store)!;
  const restored=make(loaded);try{restored.restore(loaded.checkpoint()!);expect(restored.checkpoint().guardLedger!.broken).toBeCloseTo(held,8);
   expect(restored.snapshot.guardLead).toBe(0);expect(restored.snapshot.bossTransition).toBeUndefined();
   for(let i=0;i<20;i++){restored.update(1/60,EMPTY_INPUT);expect(restored.snapshot.guardLead).toBe(0);}
   expect(restored.checkpoint().guardLedger!.broken).toBeGreaterThan(.15);expect(disk).toBe(m.get(SAVE_KEY));
  }finally{restored.dispose();}
 }finally{sim.dispose();}
});
