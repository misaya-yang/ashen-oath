import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {vaultBoss,type VaultBoss} from '../../src/data/vaultEnemies';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import type {FieldMark} from '../../src/game/combat/EncounterField';
import {fieldBossWarning} from '../../src/ui/bossReadout';
import {EMPTY_INPUT,type CombatEvent,type Difficulty,type InputFrame} from '../../src/shared/types';

const step=1/60,scale={hp:1,damage:1,speed:1};
const bossId='chief/chief';
function encounter(id:'rootwarden'|VaultBoss, health=.47,difficulty:Difficulty='standard'){
 const player=Campaign.newGame('swordsman',difficulty,null).getLoadout();
 player.stats.maxHp=450;
 const definition=id==='rootwarden'?content.bosses.rootwarden:vaultBoss(id,scale);
 const sim=new CombatSystem({player,width:1480,difficulty,seed:151,spawn:{x:580,y:450},
  enemies:[{id:bossId,x:763,y:451,definition,pack:0,chief:true,authoredMoves:true}]});
 sim.enemies[0].hp=definition.hp*health;
 return sim;
}
const active=(sim:CombatSystem,kind:FieldMark['kind'])=>
 sim.snapshot.field?.marks.find(m=>m.kind===kind&&!m.spent);
function advance(sim:CombatSystem,until:()=>boolean,input:()=>Partial<InputFrame>=()=>({}),budget=1500){
 const events:CombatEvent[]=[];
 for(let i=0;i<budget&&!until();i++){
  sim.update(step,{...EMPTY_INPUT,...input()});events.push(...sim.drainEvents());
 }
 expect(until()).toBe(true);
 return events;
}
const damage=(e:CombatEvent,id:string)=>e.targetId==='player'&&e.type==='hit'&&e.moveId===id;
const opening=(e:CombatEvent,id:string)=>e.actorId===bossId&&e.type==='action'&&e.phase==='opening'&&e.moveId===id;
const wait=()=>({});
function leaveBand(sim:CombatSystem,kind:'sunder'|'quake'){
 return ()=>{
  const m=active(sim,kind);
  if(!m)return {};
  const edge=sim.player.y>=m.y?566-m.y:m.y-332;
  const sign=edge>m.ry+11?(sim.player.y>=m.y?1:-1):(m.y<449?1:-1);
  if((sim.player.y-m.y)*sign<=m.ry+10)return {y:sign};
  return {};
 };
}

it('Herl’s two marked cracks stay locked; a player who reads both earns a punish without an execution',()=>{
 const patient=encounter('rootwarden'),stationary=encounter('rootwarden');
 try{
  const read=(sim:CombatSystem,dodge:boolean)=>{
   const first=advance(sim,()=>!!active(sim,'sunder'));
   expect(first.filter(e=>e.type==='phase')).toHaveLength(1);
   const mark=active(sim,'sunder')!,locked=mark.y;
   expect(mark).toMatchObject({beat:1,total:2,ry:34,live:false});
   expect(fieldBossWarning(bossId,sim.snapshot.field!.marks)).toContain('双裂穿庭');
   const begun=sim.snapshot.time;
   const early=advance(sim,()=>sim.snapshot.time-begun>.52,dodge?leaveBand(sim,'sunder'):wait);
   expect(active(sim,'sunder')?.y).toEqual(locked);
   expect(early.some(e=>damage(e,'herl-sunder'))).toBe(false);
   const tail=advance(sim,()=>!active(sim,'sunder'),dodge?leaveBand(sim,'sunder'):wait,240);
   const strikes=tail.filter(e=>e.moveId==='herl-sunder'&&e.phase==='strike');
   expect(strikes.map(e=>e.data?.beat)).toEqual([1,2]);
   expect(strikes[1].time-strikes[0].time).toBeCloseTo(.93,1);
   expect(sim.snapshot.field!.marks.filter(m=>m.kind==='thorns')).toHaveLength(2);
   return tail;
  };
  const clean=read(patient,true),caught=read(stationary,false);
  expect(clean.some(e=>damage(e,'herl-sunder'))).toBe(false);
  expect(caught.some(e=>damage(e,'herl-sunder'))).toBe(true);
  expect(clean.filter(e=>opening(e,'herl-sunder'))).toMatchObject([{duration:1.08}]);
  expect(patient.enemies[0].statuses.bossCollapse??0).toBe(0);
  expect(patient.enemies[0].statuses.opening).toBeGreaterThan(1);
  expect(caught.some(e=>opening(e,'herl-sunder'))).toBe(false);
 }finally{patient.dispose();stationary.dispose();}
});

it('The Castellan locks the actual doorway: fleeing works, idling takes damage, a timed guard wins an opening',()=>{
 const escape=encounter('vault-castellan'),still=encounter('vault-castellan'),guard=encounter('vault-castellan');
 try{
  for(const sim of [escape,still,guard])advance(sim,()=>!!active(sim,'gate'));
  const cue=active(escape,'gate')!;
  const evaded=advance(escape,()=>!active(escape,'gate'),()=>({y:1}),162);
  const caught=advance(still,()=>!active(still,'gate'),wait,162);
  const countered=advance(guard,()=>!active(guard,'gate'),()=>{
   const mark=active(guard,'gate');
   const time=mark?.progress??0;
   return time>.935?{parry:true,parryPressed:true}:{};
  },162);
  expect(cue).toMatchObject({x:580,y:450,rx:149,ry:61,beat:1,total:1});
  expect(evaded.some(e=>damage(e,'vault-gate'))).toBe(false);
  expect(caught.filter(e=>damage(e,'vault-gate'))).toHaveLength(1);
  expect(countered.some(e=>damage(e,'vault-gate'))).toBe(false);
  expect(countered.some(e=>opening(e,'vault-rite'))).toBe(true);
  expect(guard.enemies[0].statuses.bossCollapse).toBeGreaterThan(1);
 }finally{escape.dispose();still.dispose();guard.dispose();}
});

it('The Choirmaster only triggers the lit lantern, losing a strike when that lantern is broken',()=>{
 const sim=encounter('vault-choirmaster');
 try{
  advance(sim,()=>!!active(sim,'bells'));
  const lamps=sim.enemies.filter(e=>e.visualId==='votive');
  expect(lamps).toHaveLength(3);
  const mark=active(sim,'bells')!;
  expect(mark).toMatchObject({x:lamps[0].x,y:lamps[0].y,beat:1,total:3});
  sim.hit(lamps[0],{attacker:sim.player,move:'ground_1',amount:12,poise:4,dir:-1,element:'sword'});
  const silenced=advance(sim,()=>active(sim,'bells')?.beat===2,wait,30);
  expect(silenced.some(e=>e.moveId==='vault-bells'&&e.phase==='strike')).toBe(false);
  expect(active(sim,'bells')).toMatchObject({x:lamps[1].x,beat:2});
  for(const lamp of lamps.slice(1))sim.hit(lamp,{attacker:sim.player,move:'ground_1',amount:12,poise:4,dir:1,element:'sword'});
  const counter=advance(sim,()=>!active(sim,'bells'),wait,30);
  expect(counter.some(e=>opening(e,'vault-rite'))).toBe(true);
  expect(sim.enemies[0].statuses.channeling).toBe(0);
 }finally{sim.dispose();}
});

it('The Beast’s three fixed earthquake bands do not follow the player or grant a false opening for one read',()=>{
 const escape=encounter('vault-beast'),still=encounter('vault-beast');
 try{
  for(const sim of [escape,still])advance(sim,()=>!!active(sim,'quake'));
  const paint=active(escape,'quake')!,seen=new Set<number>();
  const route=leaveBand(escape,'quake');
  const evaded=advance(escape,()=>!active(escape,'quake'),()=>{
   const m=active(escape,'quake')!;
   seen.add(m.beat!);
   if(m.beat===1)expect(m.y).toBe(paint.y);
   return route();
  },360);
  const caught=advance(still,()=>!active(still,'quake'),wait,360);
  expect([...seen]).toEqual([1,2,3]);
  expect(evaded.some(e=>damage(e,'vault-quake'))).toBe(false);
  expect(caught.some(e=>damage(e,'vault-quake'))).toBe(true);
  expect(evaded.some(e=>opening(e,'vault-rite'))).toBe(true);
  expect(caught.some(e=>opening(e,'vault-rite'))).toBe(false);
 }finally{escape.dispose();still.dispose();}
});


it('Difficulty changes cadence, not danger footprint or boss HP',()=>{
 const runs=(['explore','standard','challenge'] as const).map(d=>encounter('vault-castellan',.47,d));
 try{
  const timing=runs.map(sim=>{
   const start=advance(sim,()=>!!active(sim,'gate')).find(e=>e.moveId==='vault-gate'&&e.phase==='windup')!;
   const mark=active(sim,'gate')!;
   const evade=advance(sim,()=>!active(sim,'gate'),()=>({y:1}),162);
   expect(evade.some(e=>damage(e,'vault-gate'))).toBe(false);
   const again=advance(sim,()=>!!active(sim,'gate'),wait,900).find(e=>e.moveId==='vault-gate'&&e.phase==='windup')!;
   return {tell:start.duration!,repeat:again.time-start.time-start.duration!,width:mark.rx,depth:mark.ry,hp:sim.enemies[0].maxHp};
  });
  expect(timing[0].tell).toBeGreaterThan(timing[1].tell);
  expect(timing[1].tell).toBeGreaterThan(timing[2].tell);
  expect(timing[0].repeat).toBeGreaterThan(timing[1].repeat);
  expect(timing[1].repeat).toBeGreaterThan(timing[2].repeat);
  expect(new Set(timing.map(t=>[t.width,t.depth,t.hp].join(':'))).size).toBe(1);
 }finally{runs.forEach(sim=>sim.dispose());}
});
