import {expect,it,vi} from 'vitest';
import type Phaser from 'phaser';
import {Campaign} from '../../src/domain/Campaign';
import type {PathId} from '../../src/data/advancedArts';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {drawBodyArt} from '../../src/game/vfx/bodyArtInk';
import {ImpactVfxPool} from '../../src/game/vfx/ImpactVfxPool';
import {EMPTY_INPUT,type CombatEvent,type CombatSnapshot} from '../../src/shared/types';

vi.mock('phaser',()=>({default:{BlendModes:{NORMAL:0,ADD:1},WEBGL:2,Renderer:{WebGL:{RenderNodes:new Proxy({},{get:()=>class {}})}}}}));

function record(frame:CombatSnapshot,reducedFlash=false){
 const lines:number[][]=[],pins:number[][]=[];
 let alpha=0,triangles=0,geometry=0;
 const pen=new Proxy({}, {get:(_,key:string)=>(...v:number[])=>{
  if(!v.every(Number.isFinite))throw new Error(key+' has invalid geometry on '+frame.player.action?.id);
  if(key==='lineStyle')alpha=Math.max(alpha,v[2]);
  if(key==='fillTriangle')triangles++;
  if(key==='lineBetween')lines.push(v);
  if(key==='fillCircle')pins.push(v);
  if(!key.endsWith('Style'))geometry++;
  return pen;
 }}) as Phaser.GameObjects.Graphics;
 const p=frame.player;
 drawBodyArt(pen,frame,{effects:true,muted:true,reducedFlash,reducedShake:false},
  {hand:{x:p.x+p.dir*32,y:p.y-p.z-65},tip:{x:p.x+p.dir*60,y:p.y-p.z-116}});
 return {lines,pins,alpha,triangles,geometry};
}

function perform(job:PathId,move:string){
 const c=Campaign.newGame(job==='mage'||job==='elementalist'?'mage':'swordsman','standard',null);
 c.state.level=30;
 if(job!=='mage'&&job!=='swordsman')c.switchProfession(job);
 c.currentBook().points=60;
 if(c.state.profession){
  expect(c.learnProfessionSkill(move)).toBe(true);
  expect(c.bindProfessionSkill(move,0)).toBe(true);
 }else{
  expect(c.learn(move)).toBe(true);
  expect(c.equipSkill(move,0)).toBe(true);
 }
 const sim=new CombatSystem({player:c.getLoadout(),width:1500,difficulty:'standard',spawn:{x:400,y:445},
  enemies:[{id:'front',pack:0,x:486,y:445,definition:{...content.enemies.ashbone,block:0,moves:[],speed:0,hp:30000,poise:30000}}]});
 const events:CombatEvent[]=[],beats:ReturnType<typeof record>[]=[];
 let ink=0;
 try{
  for(let i=0;i<140;i++){
   sim.update(1/60,{...EMPTY_INPUT,skill:i===0?0:null,heldSlots:i<45?1:0});
   const tick=sim.drainEvents().filter(e=>e.moveId===move);
   events.push(...tick);
   if(sim.player.action?.id!==move)continue;
   const mark=record(sim.snapshot);
   ink+=mark.geometry;
   if(tick.some(e=>e.type==='action'&&e.phase==='volley')){
    beats.push(mark);
    if(job==='guardian'){
     const soft=record(sim.snapshot,true);
     expect(soft.lines).toEqual(mark.lines);
     expect(soft.alpha).toBeLessThan(mark.alpha);
    }
   }
  }
  return {events,beats,ink};
 }finally{sim.dispose();}
}

function noBlade(events:CombatEvent[]){
 const pool=new ImpactVfxPool({add:{}} as Phaser.Scene);
 for(const event of events)pool.consume(event,true,false,false);
 expect(pool['trails'].some(s=>s.active)).toBe(false);
 expect(pool['slices'].some(s=>s.active)).toBe(false);
 expect(pool['sparks'].some(s=>s.active)).toBe(true);
}

it.each([['guardian_adv_3',4],['guardian_lesson_3',2],['guardian_lesson_5',3],['guardian_lesson_10',5]] as const)(
 '%s pushes the riveted shield on every real step with no sword cuts',(id,count)=>{
  const {events,beats}=perform('guardian',id);
  expect(beats).toHaveLength(count);
  const fronts=beats.map(({lines,pins,triangles})=>{
   expect(lines.some(([x,y,X,Y])=>Math.abs(X-x)<30&&Math.abs(Y-y)>85)).toBe(true);
   expect(triangles).toBeGreaterThan(9);
   expect(pins.length).toBeGreaterThan(4);
   return Math.max(...pins.map(([x])=>x));
  });
  expect(fronts.at(-1)!).toBeGreaterThan(fronts[0]);
  expect(events.some(e=>e.type==='hit')).toBe(true);
  noBlade(events);
 });

it.each(['guardian_lesson_1','priest_lesson_2','priest_lesson_5','priest_lesson_16'])('%s keeps the impact sparks without summoning a blade',id=>{
 const {events,ink}=perform(id.startsWith('guardian')?'guardian':'priest',id);
 expect(events.some(e=>e.type==='hit')).toBe(true);
 if(id.endsWith('_5')||id.endsWith('_16'))expect(ink).toBeGreaterThan(0);
 noBlade(events);
});

it.each(['swordsman','mage','paladin','assassin','guardian','priest','elementalist'] as const)(
 '%s keeps a visible weapon or casting cue on all four disciplines',job=>{
  for(let index=1;index<=4;index++){
   const id=job+'_adv_'+index;
   const {ink,events}=perform(job,id);
   expect(ink,id).toBeGreaterThan(0);
   if(events.some(e=>e.type==='hit'))noBlade(events);
  }
 });
