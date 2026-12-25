import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {content} from '../../src/data/content';
import type {PathId} from '../../src/data/advancedArts';
import {EMPTY_INPUT,type CombatEvent} from '../../src/shared/types';

type Setup={dy?:number;wall?:number;boss?:boolean;turnAway?:boolean;choice?:number};
function perform(job:PathId,dx:number,{dy=0,wall=1300,boss=false,turnAway=false,choice=0}:Setup={}){
 const base=job==='mage'||job==='elementalist'?'mage':'swordsman';
 const c=Campaign.newGame(base,'standard',null),id=job+'_ult2';
 c.state.level=30;c.currentBook().points=60;
 if(job==='mage'||job==='swordsman'){
  expect(c.learn(id)&&c.equipSkill(id,4)).toBe(true);
 }else{
  c.switchProfession(job);c.currentBook().points=60;
  expect(c.learnProfessionSkill(id)&&c.bindProfessionSkill(id,4)).toBe(true);
 }
 const sim=new CombatSystem({player:c.getLoadout(),width:1100+wall,spawn:{x:1100,y:445},
   difficulty:'standard',seed:29,enemies:[{id:'target',pack:0,x:1100+dx,y:445+dy,
     definition:{...content.enemies.ashbone,boss,hp:20000,poise:8000,moves:[],speed:0,block:0}}]});
 const events:CombatEvent[]=[],frames=[];
 try{
  const foe=sim.enemies[0];
  for(let t=0;t<=75;t++){
   const y=turnAway&&t>=33?1:t>=53&&t<=57?choice:0;
   sim.update(1/60,{...EMPTY_INPUT,skill:t===0?4:null,y});
   events.push(...sim.drainEvents());
   frames.push({x:foe.x,z:foe.z,vz:foe.vz,vx:foe.vx,poise:foe.poise,px:sim.player.x,depth:sim.player.y-foe.y,
     frozen:foe.statuses.frozen||0,guard:foe.statuses.frontalBreak||0,stagger:foe.stagger});
  }
  const hits=events.filter(e=>e.type==='hit'&&e.targetId==='target');
  return {frames,events,hits,end:frames.at(-1)!,finish:hits.filter(e=>e.moveId==='ultimate_final')};
 }finally{sim.dispose();}
}

it('the returning sword cuts the back line and the falling sword pierces the far front line',()=>{
 const back=perform('swordsman',-222),front=perform('paladin',672);
 expect(back.hits).toHaveLength(1);
 expect(back.finish[0]?.dir).toBe(-1);
 expect(front.hits).toHaveLength(1);
 expect(front.finish[0]?.dir).toBe(1);
 expect(perform('swordsman',-222,{dy:89}).hits).toHaveLength(0);
 expect(perform('paladin',672,{dy:72}).hits).toHaveLength(0);
 for(const job of ['swordsman','paladin','mage'] as const)expect(perform(job,160).finish).toHaveLength(1);
});

it('a sealed target can escape the blade but not the execution, a mere graze can escape both',()=>{
 const side={turnAway:true,dy:-48};
 const sealed=perform('assassin',150,side),grazed=perform('assassin',298,side);
 expect(sealed.events.filter(e=>e.kind==='cross-seal'&&e.targetId==='target')).toHaveLength(1);
 expect(Math.min(sealed.frames[64].depth,sealed.end.depth)).toBeGreaterThan(112);
 expect(sealed.finish).toHaveLength(1);
 expect(grazed.hits.length).toBeGreaterThan(0);
 expect(grazed.events.some(e=>e.kind==='cross-seal')).toBe(false);
 expect(grazed.finish).toHaveLength(0);
});

it('the bastion pins against terrain and defers a share of poise damage against an immovable foe',()=>{
 const wall=perform('guardian',146,{wall:282}),open=perform('guardian',146);
 expect(wall.end.guard).toBeGreaterThan(0);
 expect(wall.end.stagger).toBeGreaterThan(.4);
 expect(wall.end.vx).toBe(0);
 expect(Math.min(...wall.frames.map(f=>f.x-f.px))).toBeGreaterThan(30);
 expect(open.end.guard).toBe(0);
 const heavy=perform('guardian',146,{boss:true});
 expect(heavy.end.x).toBe(1246);
 expect(heavy.frames[68].poise-heavy.end.poise).toBeGreaterThan(heavy.frames[0].poise-heavy.frames[68].poise);
});

it('the chain first hauls and hoists, then drives the foe into the floor',()=>{
 const {frames,end}=perform('priest',244);
 expect(frames[62].x).toBeLessThan(frames[0].x-40);
 expect(frames[62].z).toBeGreaterThan(55);
 expect(end.vz).toBeLessThan(-350);
 expect(perform('priest',172,{boss:true}).end.z).toBe(0);
});

it('the returning star trail catches only targets between its two cores and reels them inward',()=>{
 const lane=perform('mage',366,{boss:true}),outside=perform('mage',366,{boss:true,dy:103});
 expect(lane.finish).toHaveLength(1);
 expect(outside.finish).toHaveLength(0);
 const mobile=perform('mage',354);
 expect(mobile.end.vx).toBeLessThan(0);
});

it('a late direction tap switches the elemental finisher between hold, displacement and poise',()=>{
 const ice=perform('elementalist',155,{choice:-1}),fire=perform('elementalist',155,{choice:1});
 const storm=perform('elementalist',155);
 expect(ice.end.frozen).toBeGreaterThan(.55);
 expect(ice.end.vx).toBe(0);
 expect(Math.abs(fire.end.vx)).toBeGreaterThan(500);
 expect(storm.end.poise).toBeLessThan(Math.min(ice.end.poise,fire.end.poise));
 expect([ice,fire,storm].map(r=>r.finish[0]?.element)).toEqual(['frost','fire','lightning']);
});
