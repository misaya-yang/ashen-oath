import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {BossPhaseShift} from '../../src/game/combat/bossPhaseShift';
import {InputController} from '../../src/game/combat/bindings';
import {actorBase} from '../../src/game/combat/model';
import {EMPTY_INPUT} from '../../src/shared/types';

it('dilated combat time is conserved for batched, fixed and irregular render gaps; coverage is in combat seconds',()=>{
 const simulate=(intervals:number[])=>{
  const phase=new BossPhaseShift(actorBase('test:clock',120,450));
  let world=0;
  for(const dt of intervals)world+=phase.advance(dt);
  return {world,rest:phase.view.remainingProtectedWorld,view:phase.view};
 };
 const a=simulate(Array(90).fill(1/60)),b=simulate([.022,.081,.237,.031,.559,.308,.262]);
 const mid=simulate([.35]);
 expect(mid.world).toBeCloseTo(.0875,10);expect(mid.rest).toBeCloseTo(.6775,10);
 expect(mid.view.zoom).toBeCloseTo(1.12);expect(mid.view.stage).toBe('break');
 for(const c of [a,b]){
  expect(c.world).toBeCloseTo(.765,10);expect(c.rest).toBe(0);
  expect(c.view.elapsed).toBe(1.5);expect(c.view.zoom).toBe(1);expect(c.view.scale).toBe(1);
 }
});

function legacyDuel(){
 // These authored legacy selectors do not use BossMoveGraph. A lethal confirmed hit
 // must not bypass the native 1→2 transition or double-pay a defeated actor.
 const {graph:_alternateGraph,...definition}=content.bosses.bellsaint;
 return new CombatSystem({player:Campaign.create('swordsman','standard',null).getLoadout(),width:1536,difficulty:'standard',
   spawn:{x:246,y:445},enemies:[{id:'chief',x:840,y:445,pack:0,chief:true,definition}]});
}
it('a lethal blow on a non-graph oath stops at one HP, survives a real display gap, and the next kill is credited only once',()=>{
 const sim=legacyDuel(),b=sim.enemies[0],hit={attacker:sim.player,move:'test-confirmed-contact',dir:1 as const,element:'sword' as const,amount:999999,poise:0};
 try{
  expect(sim.hit(b,hit)).toBe(true);expect(b.hp).toBe(1);expect(b.dead).toBe(false);
  for(let n=0;n<30&&!sim.snapshot.bossTransition;n++)sim.update(1/60,EMPTY_INPUT);
  expect(sim.snapshot.bossTransition?.elapsed).toBe(0);
  expect(sim.drainEvents().filter(e=>e.type==='phase')).toHaveLength(1);
  const start=sim.encounterTime;sim.elapseUnrenderedPhase(.81);
  expect(sim.snapshot.bossTransition?.elapsed).toBeCloseTo(.81);expect(sim.encounterTime).toBe(start);
  expect(sim.hit(b,hit)).toBe(false);
  sim.elapseUnrenderedPhase(.71);expect(sim.snapshot.bossTransition).toBeUndefined();
  expect(sim.drainEvents().filter(e=>e.kind==='oath-phase-impact')).toHaveLength(1);
  expect(sim.hit(b,hit)).toBe(true);expect(sim.hit(b,hit)).toBe(false);
  sim.update(1/60,EMPTY_INPUT);const after=sim.drainEvents();
  expect(b.dead).toBe(true);expect(after.filter(e=>e.type==='kill'&&e.targetId===b.uid)).toHaveLength(1);
  expect(after.filter(e=>e.type==='phase')).toEqual([]);
 }finally{sim.dispose();}
});

it('losing focus clears the real buffered jump during the focus shot instead of spending it at unlock',()=>{
 const sim=legacyDuel(),b=sim.enemies[0],keys=new InputController(new EventTarget() as Window);
 try{
  sim.hit(b,{attacker:sim.player,move:'test-confirmed-contact',dir:1,element:'sword',amount:999999,poise:0});
  for(let n=0;n<30&&!sim.snapshot.bossTransition;n++)sim.update(1/60,keys.sample());
  expect(sim.snapshot.bossTransition?.elapsed).toBe(0);
  while(sim.snapshot.bossTransition!.elapsed<.4)sim.update(1/60,keys.sample());
  keys.setKey('Space',true);sim.update(1/60,keys.sample());keys.setKey('Space',false);
  sim.clearInput(); // same cancellation invoked on scene blur.
  const jumps=[];
  for(let n=0;n<115;n++){
   sim.update(1/60,keys.sample());
   jumps.push(...sim.drainEvents().filter(e=>e.moveId==='jump'&&e.phase==='start'));
  }
  expect(jumps).toEqual([]);expect(sim.player.z).toBe(0);expect(sim.snapshot.bossTransition).toBeUndefined();
  keys.setKey('Space',true);sim.update(1/60,keys.sample());
  expect(sim.drainEvents().filter(e=>e.moveId==='jump'&&e.phase==='start')).toHaveLength(1);
 }finally{sim.dispose();keys.dispose();}
});
