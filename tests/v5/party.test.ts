import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {content} from '../../src/data/content';
import {EMPTY_INPUT,type CombatEvent} from '../../src/shared/types';
import {restoreCampaign} from '../../src/save/migrate';

it('walking into an occupied lane and actually landing the strike sets the partner impact at the enemy',()=>{
 function play(side:boolean,wait:number){
  const c=Campaign.create('swordsman','standard',null);
  c.switchProfession('guardian');c.setAssistJob('mage');
  const sim=new CombatSystem({player:c.getLoadout(),width:1400,spawn:{x:400,y:side?380:446},difficulty:'standard',enemies:[
   {id:'a',definition:{...content.enemies.ashbone,hp:9000,speed:0,block:0,poise:900,moves:[]},x:472,y:446,pack:0,authoredMoves:true}
  ]});
  const events:CombatEvent[]=[];
  function tick(y=0,press=false){sim.update(1/60,{...EMPTY_INPUT,y,light:press,lightPressed:press});events.push(...sim.drainEvents());}
  try{
   if(side)for(let i=0;i<50&&sim.player.y<440;i++)tick(1);
   tick(0,true);for(let i=0;i<wait;i++)tick();
   const pose=sim.enemies[0].poise,pre=sim.enemies[0].hp;
   expect(sim.triggerAssist()).toBe(true);expect(sim.triggerAssist()).toBe(false);
   expect(sim.enemies[0].hp).toBeLessThan(pre);
   const burst=sim.drainEvents().find(e=>e.type==='zone'&&e.kind==='assist-mage');
   return {pose,cd:sim.player.cooldowns.assist,x:burst?.x,linked:events.filter(e=>e.type==='hit'&&e.data?.crossLane).length};
  }finally{sim.dispose();}
 }
 const straight=play(false,14),across=play(true,14),expired=play(true,110);
 expect(across.linked).toBe(1);expect(straight.linked).toBe(0);
 expect(across.cd).toBe(17);expect(straight.cd).toBe(25);expect(expired.cd).toBe(25);
 expect(across.x).toBeCloseTo(472,0);expect(across.pose).toBeLessThan(straight.pose);
});

it('changing lead exchanges partners and the three skill sheets survive a reload independently',()=>{
 const c=Campaign.create('mage','standard',null);
 expect(c.setAssistJob('mage')).toBe(false);expect(c.setAssistJob('guardian')).toBe(true);
 expect(c.switchProfession('guardian')).toBe(true);
 expect(c.state.assistJob).toBe('mage');
 const initial=c.getLoadout().equipped.slice();
 expect(c.saveBuild(0)).toBe(true);
 expect(c.bindProfessionSkill(initial[1]!,0)).toBe(true);expect(c.saveBuild(1)).toBe(true);
 const r=new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
 expect(r.loadBuild(0)).toBe(true);expect(r.getLoadout().equipped).toEqual(initial);
 expect(r.loadBuild(1)).toBe(true);expect(r.getLoadout().equipped[0]).toBe(initial[1]);
 expect(r.getLoadout().assistJob).toBe('mage');
 expect(r.switchClass('mage')).toBe(true);expect(r.state.assistJob).toBe('guardian');
});
