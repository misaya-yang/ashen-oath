import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {skillUnlockProfile} from '../../src/domain/skillUnlock';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT} from '../../src/shared/types';
import {content} from '../../src/data/content';
import {creditXP,xpNeeded} from '../../src/domain/progression';

function fight(c:Campaign){
 return new CombatSystem({width:1400,spawn:{x:400,y:380},player:c.getLoadout(),
  difficulty:'standard',skillUnlockStage:skillUnlockProfile(c.state).stage,
  enemies:[{id:'near',definition:{...content.enemies.ashbone,hp:4500,speed:0,moves:[]},x:474,y:446,pack:0,authoredMoves:true},
           {id:'far',definition:{...content.enemies.ashbone,hp:4500,speed:0,moves:[]},x:822,y:446,pack:0,authoredMoves:true}]});
}
it('a fourth-rank skill can be used immediately in the room that granted the XP',()=>{
 const c=Campaign.newGame('swordsman','standard',null);
 const sim=fight(c);
 try{
  sim.update(1/60,{...EMPTY_INPUT,skill:5});
  expect(sim.snapshot.player.action).toBeNull();
  while(c.state.level<4)creditXP(c.state,xpNeeded(c.state.level)-c.state.xp);
  sim.applyLoadout(c.getLoadout(),skillUnlockProfile(c.state).stage);
  sim.update(1/60,{...EMPTY_INPUT,skill:5});
  expect(sim.snapshot.player.action?.id).toBeTruthy();
  expect(sim.snapshot.player.stamina).toBeLessThan(sim.snapshot.player.maxStamina);
 }finally{sim.dispose();}
});

it('the cross-lane indicator selects the payable opponent and disappears at contact or expiry',()=>{
 for(const wait of [0,55]){
  const c=Campaign.newGame('swordsman','standard',null),sim=fight(c);
  try{
   expect(sim.snapshot.crossTarget).toBeUndefined();
   for(let i=0;i<40&&sim.player.y<441;i++)sim.update(1/60,{...EMPTY_INPUT,y:1});
   const id=sim.snapshot.crossTarget;
   expect(id).toBe('near');
   for(let i=0;i<wait;i++)sim.update(1/60,EMPTY_INPUT);
   if(wait)expect(sim.snapshot.crossTarget).toBeUndefined();
   sim.update(1/60,{...EMPTY_INPUT,light:true,lightPressed:true});
   for(let i=0;i<16;i++)sim.update(1/60,EMPTY_INPUT);
   const hits=sim.drainEvents().filter(e=>e.type==='hit'&&e.targetId===id);
   expect(hits.length).toBeGreaterThan(0);
   expect(hits.some(e=>e.data?.crossLane)).toBe(!wait);
   expect(sim.snapshot.crossTarget).toBeUndefined();
  }finally{sim.dispose();}
 }
});
