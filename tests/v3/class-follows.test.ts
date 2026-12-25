import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {professionLoadout,type ProfessionId} from '../../src/data/professions';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {CombatEvent} from '../../src/shared/types';

type Job=ProfessionId|'mage';
const refs=(job:Job,targets:number[][]=[[378,447]])=>{
 const campaign=Campaign.create(job==='mage'||job==='elementalist'?'mage':'swordsman','standard',null);
 const base=campaign.getLoadout(),player=job==='mage'?base:professionLoadout(base,job);
 const sim=new CombatSystem({player,width:1450,difficulty:'standard',spawn:{x:275,y:447},
  enemies:targets.map(([x,y],i)=>({id:'target'+i,x,y,pack:0,authoredMoves:true,
   definition:{...content.enemies.ashbone,hp:12000,poise:12000,speed:0,moves:[]}}))});
 const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
 const step=(frames=1)=>{for(let i=0;i<frames;i++){sim.update(1/60,input.sample());events.push(...sim.drainEvents());}};
 const tap=(code:string,held?:string)=>{if(held)input.setKey(held,true);input.setKey(code,true);step();input.setKey(code,false);if(held)input.setKey(held,false);step();};
 const wait=(f:()=>boolean,msg:string,n=120)=>{while(!f()&&n-->0)step();expect(f(),msg).toBe(true);};
 const hit=(id:string)=>events.find(e=>e.type==='hit'&&e.moveId===id&&!e.data?.secondary);
 const branch=(id:string)=>events.find(e=>e.phase==='class-link'&&e.kind===id);
 return {sim,p:sim.player,enemy:sim.enemies[0],input,events,tap,step,wait,hit,branch,end:()=>{input.dispose();sim.dispose();}};
};

describe('six paid profession follow-throughs',()=>{
 it('mage points the same paid ice well across the tagged lane; neutral or expired contact keeps stock placement',()=>{
  function trial(depth?:string,expiry=false,adjacent?:number){
   const r=refs('mage',adjacent?[[490,447],[490,adjacent]]:[[490,447]]);
   try{
    r.tap('KeyJ');r.wait(()=>!!r.hit('mage_spark'),'basic projectile did not physically hit');
    if(expiry)r.step(115);
    if(adjacent)r.input.setKey('KeyD',true);
    r.tap('Digit3',depth);r.input.setKey('KeyD',false);
    r.wait(()=>r.sim.snapshot.zones.some(z=>z.sourceMove==='aux_frost_sink'),'paid ice well missing');
    return {y:r.sim.snapshot.zones.find(z=>z.sourceMove==='aux_frost_sink')!.y,link:r.branch('well-lead')};
   }finally{r.end();}
  }
  const down=trial(undefined,false,551),up=trial(undefined,false,343),neutral=trial(),late=trial(undefined,true,551);
  expect(down.link?.targetId).toBe('target0');expect(up.link?.targetId).toBe('target0');
  expect(down.y-up.y).toBeCloseTo(104);expect(neutral.y).toBeCloseTo(447);expect(neutral.link).toBeUndefined();expect(late.link).toBeUndefined();
  for(const direction of ['KeyW','KeyS']){
   expect(trial(direction)).toEqual(neutral);
   const diagonal=trial(direction,false,551);
   expect(diagonal.y).toBeCloseTo(down.y);expect(diagonal.link?.targetId).toBe('target0');
  }
 });
 it('paladin bends one existing piercing wave onto its own physically launched foe, not the secondary wake',()=>{
  function trial(x:number){
   const r=refs('paladin',[[x,447]]);
   try{
    r.tap('KeyU');r.wait(()=>!!r.events.find(e=>e.type==='hit'&&e.moveId==='paladin_rise'),'the source should hit, even in the wake-only row');
    const launch=r.enemy.z;r.tap('KeyI');
    r.wait(()=>r.events.some(e=>e.type==='projectile'&&e.moveId==='paladin_flame'),'no emitted fire wave');
    const release=r.events.find(e=>e.type==='projectile'&&e.moveId==='paladin_flame')!;r.step(45);
    return {launch,link:r.branch('lift-wave'),release,waves:r.events.filter(e=>e.type==='projectile'&&e.moveId==='paladin_flame'&&e.phase==='release').length,h:r.hit('paladin_flame')};
   }finally{r.end();}
  }
  const blade=trial(364),wake=trial(550);
  expect(blade.launch).toBeGreaterThan(0);expect(blade.link?.targetId).toBe('target0');expect(blade.release.data?.manualLane).toBe(true);
  expect(blade.waves).toBe(1);expect(blade.h?.targetId).toBe('target0');expect(wake.link).toBeUndefined();expect(wake.release.data?.manualLane).not.toBe(true);
 });
 it('assassin can only choose the matching retreat; it takes real dodge cooldown and curves back in depth',()=>{
  function trial(key:string){
   const r=refs('assassin',[[415,491]]);
   try{
    r.tap('KeyI');r.wait(()=>!!r.hit('assassin_backstab'),'no backstab');const originY=447,blinkY=r.p.y;r.step(18);
    r.tap('ShiftLeft',key);r.step(18);return {blinkY,originY,retreatY:r.p.y,cd:r.p.cooldowns.dodge,link:r.branch('shadow-return')};
   }finally{r.end();}
  }
  const back=trial('KeyA'),out=trial('KeyD');
  expect(back.link).toBeDefined();expect(out.link).toBeUndefined();expect(back.cd).toBeGreaterThan(0);
  expect(Math.abs(back.retreatY-back.originY)).toBeLessThan(Math.abs(out.retreatY-out.originY)-12);
 });
 it('guardian trades actual remaining ward and the launch/wake for a grounded, higher-poise push',()=>{
  function trial(catchHit:boolean,forward:boolean,priorShell=false){
   const r=refs('guardian',[[357,447]]);
   try{
    if(priorShell){r.p.statuses.ward=r.p.maxHp*.45;r.p.statuses.wardTime=4;}
    r.tap('KeyI');r.wait(()=>r.p.statuses.ward>0,'no paid shell');r.step(28);
    if(catchHit)r.sim.hit(r.p,{attacker:r.enemy,move:'test-physical',element:'physical',dir:-1,amount:12,poise:1});
    const prior=r.p.statuses.ward,poise=r.enemy.poise;
    r.tap('KeyU',forward?'KeyD':undefined);r.wait(()=>!!r.hit('guardian_crush'),'shield blade missed');
    return {link:r.branch('ward-drive'),prior,ward:r.p.statuses.ward,poise:poise-r.enemy.poise,v:r.enemy.vx,z:r.enemy.z};
   }finally{r.end();}
  }
  const drive=trial(true,true),normal=trial(true,false),untouched=trial(false,true);
  expect(drive.prior).toBeGreaterThan(0);expect(drive.ward).toBe(0);expect(drive.link?.kind).toBe('ward-drive');
  expect(drive.poise).toBeGreaterThan(normal.poise*1.3);expect(drive.v).toBeGreaterThan(250);expect(drive.z).toBe(0);
  expect(normal.z).toBeGreaterThan(0);expect(normal.ward).toBeGreaterThan(0);expect(untouched.link).toBeUndefined();expect(trial(true,true,true).link).toBeUndefined();
 });
 it('priest plants the hammer in the hook landing pocket, giving up its advancing outer fronts',()=>{
  function trial(held?:string){
   const r=refs('priest',[[510,447],[590,499]]);
   try{
    r.tap('KeyI');r.wait(()=>!!r.hit('priest_hook'),'no direct chain');r.wait(()=>Math.abs(r.enemy.x-r.p.x)<120,'no pull');
    const before=r.sim.enemies[1].hp;r.tap('KeyU',held);r.step(100);
    return {link:r.branch('chain-anvil'),close:r.hit('priest_quake'),farLoss:before-r.sim.enemies[1].hp,
      fronts:r.events.filter(e=>e.type==='zone'&&e.phase==='mark'&&e.moveId==='priest_quake').length};
   }finally{r.end();}
  }
  const planted=trial('KeyD'),stock=trial();
  for(const key of ['KeyW','KeyS']){
   const ordinary=trial(key);
   expect(ordinary.link).toBeUndefined();expect(ordinary.fronts).toBe(stock.fronts);expect(ordinary.farLoss).toBe(stock.farLoss);
  }
  expect(planted.link?.kind).toBe('chain-anvil');expect(planted.close?.targetId).toBe('target0');
  expect(planted.fronts).toBe(0);expect(stock.fronts).toBe(2);expect(planted.farLoss).toBe(0);expect(stock.farLoss).toBeGreaterThan(0);
 });
 it('elementalist rewrites first victim and its poise, sacrifices one arc; no mark keeps ordinary target order',()=>{
  function trial(primed:boolean){
   const r=refs('elementalist',[[503,447],[421,551]]);
   try{
    if(primed){r.tap('KeyI');r.wait(()=>!!r.hit('elementalist_spike'),'no frost front');}
    // An unmarked nearer bystander enters the ordinary chain path. Both
    // trials get identical current feet before the player chooses thunder.
    const [marked,other]=r.sim.enemies;other.x=333;other.y=449;other.vx=0;
    const old=marked.poise;r.tap('KeyO');r.step(125);
    const arcs=r.events.filter(e=>e.type==='projectile'&&e.phase==='arc'&&e.moveId==='elementalist_thunder');
    return {link:r.branch('ice-conductor'),arcs,spent:old-marked.poise};
   }finally{r.end();}
  }
  const cold=trial(true),plain=trial(false);
  expect(cold.link?.targetId).toBe('target0');expect(cold.arcs[0].targetId).toBe('target0');
  expect(plain.arcs[0].targetId).toBe('target1');expect(cold.arcs.length).toBe(plain.arcs.length-1);expect(plain.link).toBeUndefined();
 });
});
