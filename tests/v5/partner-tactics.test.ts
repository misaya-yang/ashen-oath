import {afterEach,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {content} from '../../src/data/content';
import {advanceBuildup} from '../../src/game/combat/StatusBuildup';
import type {CombatEvent} from '../../src/shared/types';
import type {PathId} from '../../src/data/advancedArts';

const cleanup:Array<()=>void>=[];
afterEach(()=>{for(const stop of cleanup.splice(0))stop();});
function battle(job:PathId,{boss=false,gap=107,call=true,group=false}={}){
 const c=Campaign.newGame('swordsman','standard',null);
 if(job==='swordsman')c.switchProfession('guardian');
 expect(c.setAssistJob(job)).toBe(true);
 const book=c.getLoadout();
 const sim=new CombatSystem({seed:17,width:1590,player:book,difficulty:'standard',spawn:{x:490,y:445},
  enemies:(group?[gap,gap+37,gap+62]:[gap]).map((distance,i)=>({id:'mob'+i,pack:0,authoredMoves:true,x:490+distance,y:445,
   definition:{...content.enemies.ashbone,hp:9000,poise:5000,moves:[],speed:0,block:0,boss}}))});
 const input=new InputController(new EventTarget() as Window);
 cleanup.push(()=>{input.dispose();sim.dispose();});
 const player=sim.player,foe=sim.enemies[0],events:CombatEvent[]=[];
 player.hp=45;player.stamina=50;
 let peak=0;
 if(call)expect(sim.triggerAssist()).toBe(true);
 const initial=foe.poise;
 const tap=(key:string,reverse=false)=>{
  if(reverse)input.setKey('KeyA',true);
  input.setKey(key,true);input.setKey(key,false);
  if(reverse)input.setKey('KeyA',false);
 };
 function tick(n=1){
  for(let i=0;i<n;i++){
   sim.update(1/60,input.sample());
   peak=Math.max(peak,foe.z);
   events.push(...sim.drainEvents());
  }
 }
 const follow=()=>events.filter(e=>e.type==='zone'&&e.kind==='partner-coda');
 const loss=()=>initial-foe.poise;
 return {player,foe,events,tick,tap,sim,c,follow,peak:()=>peak,loss};
}
it('the sword partner converts one real light into a lift, replacing it with break pressure on bosses',()=>{
 const light=battle('swordsman'),boss=battle('swordsman',{boss:true}),solo=battle('swordsman',{boss:true,call:false});
 for(const b of [light,boss,solo]){b.tap('KeyJ');b.tick(45);}
 expect(light.peak()).toBeGreaterThan(24);
 expect(boss.peak()).toBe(0);
 expect(boss.loss()-solo.loss()).toBeCloseTo(24);
});
it('the paladin waits for a rising or crushing contact, then grants extra poise damage once',()=>{
 const pair=battle('paladin',{boss:true}),solo=battle('paladin',{boss:true,call:false});
 for(const b of [pair,solo]){b.tap('KeyI');b.tick(75);}
 expect(pair.loss()-solo.loss()).toBeCloseTo(46);
 expect(pair.follow()).toHaveLength(1);
 const ordinary=battle('paladin');ordinary.tap('KeyJ');ordinary.tick(35);
 expect(ordinary.follow()).toHaveLength(0);
});
it('the gate pays out only when a real incoming attack uses the ward',()=>{
 const b=battle('guardian'),{player:p}=b;
 expect(p.statuses.ward).toBeGreaterThan(26);
 const attack={attacker:b.foe,move:'shove',amount:19,poise:22,element:'physical',dir:-1 as const};
 const stamina=p.stamina,health=p.hp;
 b.sim.hit(p,attack);
 expect(p.hp).toBe(health);
 expect(p.stamina-stamina).toBe(18);
 expect(p.statuses.armor).toBeGreaterThan(1);
 b.tick(10);b.sim.hit(p,attack);b.tick();
 expect(b.follow()).toHaveLength(1);
});
it('the bell heals at most three distinct attacks, never once per foe in a crowd',()=>{
 const b=battle('priest',{group:true,gap:118});
 for(let i=0;i<4;i++){
  b.tap('KeyJ');b.tick(46);
  expect(b.follow()).toHaveLength(Math.min(i+1,3));
 }
 const receipts=b.events.filter(e=>e.type==='heal'&&e.moveId==='assist-priest');
 expect(receipts).toHaveLength(3);
 expect(b.player.hp-45).toBe(3*Math.round(b.player.maxHp*.03));
 expect(b.sim.triggerAssist()).toBe(false);
});
it('the frost partner refunds once for an active skill and the boss slow expires',()=>{
 const b=battle('mage',{boss:true}),solo=battle('mage',{boss:true,call:false});
 expect(b.foe.statuses.slow).toBeGreaterThan(0);
 expect(b.foe.statuses.frozen||0).toBe(0);
 for(const trial of [b,solo]){trial.tap('KeyU');trial.tick(21);}
 expect(b.player.stamina-solo.player.stamina).toBeCloseTo(18);
 b.tick(130);
 expect(b.foe.statuses.slow).toBe(0);
 expect(b.follow()).toHaveLength(1);
});
it('the delayed storm is attached to the struck spot, never the moving enemy',()=>{
 for(const evade of [false,true]){
  const b=battle('elementalist',{boss:true});
  b.tap('KeyU');
  for(let i=0;i<40&&!b.follow().length;i++)b.tick();
  expect(b.follow()).toHaveLength(1);
  if(evade)b.foe.x+=220;
  b.tick(35);
  expect(b.events.filter(e=>e.type==='hit'&&e.moveId==='paired-lightning')).toHaveLength(evade?0:1);
 }
});
it('the knife requires a back attack and cannot manufacture burn ticks from exposure',()=>{
 const front=battle('assassin'),flank=battle('assassin',{gap:290});
 front.tap('KeyJ');front.tick(30);expect(front.follow()).toHaveLength(0);
 flank.player.cooldowns.dodge=2;
 flank.tap('KeyO');flank.tick(36);
 expect(flank.foe.statuses.partnerExposed).toBeGreaterThan(0);
 expect(flank.player.cooldowns.dodge).toBe(0);
 flank.tick(175);
 expect(flank.foe.statuses.partnerExposed).toBe(0);
 expect(flank.events.some(e=>e.moveId==='status_ignite')).toBe(false);
 expect(flank.follow()).toHaveLength(1);
});
it('a partial ignition still advances every half-second',()=>{
 const {foe}=battle('assassin',{call:false});
 foe.statuses.ignited=2;
 const dots=[];
 for(let i=1;i<=170;i++)if(advanceBuildup(foe,1/60))dots.push(i);
 expect(dots).toEqual([30,60,90,120]);
});
it('a late strike, a companion swap and an already airborne spell do not qualify',()=>{
 const expired=battle('priest');expired.tick(255);expired.tap('KeyJ');expired.tick(30);
 expect(expired.player.hp).toBe(45);
 const changed=battle('priest');
 expect(changed.c.setAssistJob('guardian')).toBe(true);
 changed.sim.applyLoadout(changed.c.getLoadout());changed.tap('KeyJ');changed.tick(30);
 expect(changed.follow()).toHaveLength(0);
 expect(changed.player.hp).toBe(45);
 expect(changed.sim.triggerAssist()).toBe(false);
 const flying=battle('priest',{call:false,gap:342});
 flying.tap('KeyP');flying.tick(14);expect(flying.sim.triggerAssist()).toBe(true);flying.tick(60);
 expect(flying.events.some(e=>e.type==='hit'&&e.moveId==='reed_wave')).toBe(true);
 expect(flying.player.hp).toBe(45);
});
