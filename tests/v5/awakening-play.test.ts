import {it,expect} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {content} from '../../src/data/content';
import type {PathId} from '../../src/data/advancedArts';
import {EMPTY_INPUT,type CombatEvent} from '../../src/shared/types';

const jobs:PathId[]=['swordsman','paladin','assassin','guardian','priest','mage','elementalist'];
function cast(job:PathId,second:boolean,x=165,y=0,steer=0,boss=false){
 const special=job==='mage'||job==='swordsman'?undefined:job;
 const base=job==='mage'||job==='elementalist'?'mage':'swordsman';
 const c=second?Campaign.newGame(base,'standard',null):Campaign.newPrologueGame(base,'standard',null,special);
 if(second&&special)c.switchProfession(special);
 if(second){
  const id=job+'_ult2';
  c.state.level=30;c.currentBook().points=60;
  expect(special?c.learnProfessionSkill(id):c.learn(id)).toBe(true);
  expect(special?c.bindProfessionSkill(id,4):c.equipSkill(id,4)).toBe(true);
 }
 const sim=new CombatSystem({player:c.getLoadout(),width:2050,spawn:{x:710,y:445},seed:29,difficulty:'standard',
   enemies:[{id:'dummy',pack:0,x:710+x,y:445+y,definition:{...content.enemies.ashbone,boss,hp:20000,poise:8000,moves:[],speed:0,block:0}}]});
 const frames=[],events:CombatEvent[]=[];
 try{
  for(let tick=0;tick<101;tick++){
   sim.update(1/60,{...EMPTY_INPUT,skill:tick===0?4:null,y:tick>2&&tick<=62?steer:0});
   events.push(...sim.drainEvents());
   const p=sim.player,e=sim.enemies[0];
   frames.push({x:p.x,y:p.y,z:p.z,dir:p.dir,tx:e.x,ty:e.y,tz:e.z,vz:e.vz,hp:e.hp});
  }
  const hits=events.filter(e=>e.type==='hit'&&e.targetId==='dummy');
  const finish=hits.find(e=>e.moveId==='ultimate_final');
  return {frames,hits,finish};
 }finally{sim.dispose();}
}

it.each(jobs)('%s can steer the fight to another lane and settle on either oath',job=>{
 for(const second of [false,true]){
  const toward=cast(job,second,156,104,1),away=cast(job,second,156,104,-1);
  expect(toward.finish).toBeDefined();
  expect(away.finish).toBeUndefined();
  expect(toward.frames.at(-1)!.z).toBe(0);
  expect(toward.frames.at(-1)!.hp).toBeLessThan(away.frames.at(-1)!.hp);
  if(job==='mage'||job==='elementalist')expect(toward.frames[60].y).toBeCloseTo(445);
  else expect(toward.frames[60].y).toBeGreaterThan(490);
 }
});
it('a crossing cut strikes between the previous and current feet, missing the distant lane and the blind side',()=>{
 const cut=cast('assassin',false,172);
 expect(cut.frames[41].x).toBeGreaterThan(cut.frames[41].tx);
 expect(cut.frames[52].x).toBeLessThan(cut.frames[52].tx);
 expect(cut.hits.some(h=>h.dir===-1)).toBe(true);
 expect(cut.hits.some(h=>h.dir===1)).toBe(true);
 expect(cast('assassin',false,461).hits).toHaveLength(0);
 expect(cast('assassin',true,-208).hits).toHaveLength(0);
});
it('only bodies that touch the chain or shield travel, and the crowd moves between beats, never in a single snap',()=>{
 for(const second of [false,true]){
  const crush=cast('guardian',second,155).frames,haul=cast('priest',second,242).frames;
  expect(crush[64].tx-crush[0].tx).toBeGreaterThan(85);
  expect(haul[62].tx-haul[0].tx).toBeLessThan(-40);
  for(const job of ['guardian','priest'] as const){
   const anchored=cast(job,second,165,0,0,true).frames;
   expect(anchored[65].tx).toBeCloseTo(anchored[0].tx);
   expect(anchored[65].tz).toBe(0);
  }
  for(const track of [crush,haul])for(let i=1;i<72;i++)expect(Math.abs(track[i].tx-track[i-1].tx)).toBeLessThan(18);
 }
});
it('a rising verdict first carries the victim into the air then drives it back down',()=>{
 const {frames}=cast('paladin',false);
 expect(frames[61].tz).toBeGreaterThan(55);
 expect(frames[72].vz).toBeLessThan(0);
 expect(frames[100].tz).toBe(0);
});

it('the sword wake pierces down the lane without duplicating a close hit or lifting a distant bow',()=>{
 const close=cast('swordsman',false,95),bow=cast('swordsman',false,400);
 expect(close.hits).toHaveLength(5);
 expect(Math.max(...close.frames.map(f=>f.tz))).toBeGreaterThan(30);
 expect(bow.hits).toHaveLength(5);
 expect(Math.max(...bow.frames.map(f=>f.tz))).toBe(0);
 const side=cast('swordsman',false,455,80);
 expect(side.hits.filter(h=>h.moveId==='oath_wake')).toHaveLength(0);
 expect(cast('swordsman',false,700).hits).toHaveLength(0);
});
