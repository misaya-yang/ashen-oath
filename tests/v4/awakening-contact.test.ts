import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {PROFESSIONS} from '../../src/data/professions';
import type {PathId} from '../../src/data/advancedArts';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {CombatEvent} from '../../src/shared/types';

const paths:PathId[]=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'];
function play(job:PathId,gaps:number[],key='KeyG'){
 const profession=job==='swordsman'||job==='mage'?undefined:job;
 const base=profession?PROFESSIONS[profession].baseClass:job==='mage'?'mage':'swordsman';
 const player=Campaign.newPrologueGame(base,'standard',null,profession).getLoadout();
 const sim=new CombatSystem({player,width:2000,difficulty:'standard',seed:19,spawn:{x:500,y:445},
  enemies:gaps.map((gap,n)=>({id:'target'+n,x:500+gap,y:445,pack:0,
   definition:{...content.enemies.ashbone,hp:9000,poise:9000,block:0,moves:[],speed:0}}))});
 const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
 const trail:{x:number;z:number;stop:number;tick?:number}[]=[];
 try{
  for(let frame=0;frame<124;frame++){
   if(frame<2)input.setKey(key,!frame);
   sim.update(1/60,input.sample());events.push(...sim.drainEvents());
   const {x,z,action}=sim.player;
   trail.push({x,z,stop:sim.snapshot.hitstop,tick:action?.awakeningTick});
  }
  return {events,trail,damage:sim.enemies.map(e=>e.maxHp-e.hp)};
 }finally{input.dispose();sim.dispose();}
}
it.each(paths)('%s lands on the fifth beat, with one stop per volley even in a crowd',job=>{
 const cast=play(job,[98,137]);
 const beats=cast.events.filter(e=>e.type==='shake'&&e.data?.volley!==undefined);
 expect(beats.map(e=>e.data!.volley)).toEqual([0,1,2,3]);
 expect(cast.damage.every(n=>n>0)).toBe(true);
 expect(cast.trail.filter(f=>f.stop>0)).toHaveLength(26);
 const landing=cast.trail.filter(f=>f.tick===72);
 expect(landing.length).toBeGreaterThanOrEqual(15);
 expect(landing.every(f=>f.z===0&&f.x===landing[0].x)).toBe(true);
 expect(cast.trail.at(-1)?.z).toBe(0);
 const whiff=play(job,[960]);
 expect(whiff.events.some(e=>e.phase==='finisher')).toBe(true);
 expect(whiff.trail.every(f=>!f.stop)).toBe(true);
 expect(whiff.damage).toEqual([0]);
});
it('the attacker travels through a shadow cut, braces for a shield drive, or retreats to cast',()=>{
 const x=(job:PathId)=>play(job,[920]).trail.map(f=>f.x);
 const dash=x('assassin');
 expect(Math.max(...dash.slice(0,48))).toBeGreaterThan(700);
 expect(Math.min(...dash.slice(48,59))).toBeLessThan(555);
 expect(x('guardian').at(-1)).toBeGreaterThan(700);
 expect(Math.min(...x('mage'))).toBeLessThan(480);
});
it.each(['priest','guardian'] as const)('%s secondary-bar body charge must actually collide before the heavy accent',job=>{
 const near=play(job,[167],'Digit1'),far=play(job,[935],'Digit1');
 const impact=near.events.find(e=>e.type==='hit'&&e.data?.rush);
 expect(impact?.targetId).toBe('target0');
 expect(near.trail.find(f=>f.stop)?.x).toBeGreaterThan(508);
 expect(far.events.some(e=>e.data?.rush)).toBe(false);
 expect(far.trail.every(f=>!f.stop)).toBe(true);
});

it('a vault checkpoint restored after the seal opens retains the second stance and starts the rite',()=>{
 const c=Campaign.newVaultGame('swordsman','standard',null)!;
 const rooms=c.currentDungeon()!.rooms;
 for(const [index,room] of rooms.entries()){
  if(room.chief)break;
  c.recordKills(c.spawns().map(f=>({uid:f.id,definitionId:f.definition.id})));
  for(const o of room.objects??[])if(!o.optional)expect(c.inspectObject(o.id,o)).toBe(true);
  expect(c.enterRoom(rooms[index+1].key)).toBe(true);
 }
 const config={player:c.getLoadout(),width:1574,spawn:{x:650,y:440},enemies:c.spawns(),difficulty:'standard' as const,seed:93};
 const sim=new CombatSystem(config),saved=sim.checkpoint(),initial=sim.enemies[0].maxPoise;
 const input=new InputController(new EventTarget() as Window);
 try{
  saved.enemies[0].hp=Math.floor(sim.enemies[0].maxHp*.48);
  sim.restore(saved);
  const events:CombatEvent[]=[];
  for(let i=0;i<140;i++){sim.update(1/60,input.sample());events.push(...sim.drainEvents());}
  expect(events.some(e=>e.type==='action'&&e.kind==='ritual'&&e.phase==='windup')).toBe(true);
  const second=sim.enemies[0].maxPoise,checkpoint=sim.checkpoint();
  expect(second).toBeLessThan(initial);
  const resumed=new CombatSystem(config);
  try{
   resumed.restore(checkpoint);
   expect(resumed.enemies[0]).toMatchObject({phase:2,maxPoise:second,poise:second});
  }finally{resumed.dispose();}
 }finally{input.dispose();sim.dispose();}
});
