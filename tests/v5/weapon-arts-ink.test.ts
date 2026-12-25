import {it,expect} from 'vitest';
import type {PathId} from '../../src/data/advancedArts';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent} from '../../src/shared/types';
import {WeaponArtInk,weaponField} from '../../src/game/vfx/WeaponArtInk';
import type {Pen} from '../../src/game/vfx/weaponInkBrush';
import {isBodyInkAction} from '../../src/game/vfx/bodyArtInk';

const roles:PathId[]=['swordsman','mage','assassin','guardian','priest','paladin','elementalist'];
const settings={effects:true,muted:true,reducedShake:false,reducedFlash:false};

function record(){
 const lines:number[][]=[],rings:number[][]=[];
 let opacity=0,marks=0;
 const pen=new Proxy({}, {get:(_,key:string)=>(...args:number[])=>{
  if(!args.every(Number.isFinite))throw new Error(key+' has invalid coordinates');
  if(key==='lineStyle')opacity=Math.max(opacity,args[2]);
  if(key==='lineBetween')lines.push(args);
  if(key==='arc')rings.push(args);
  if(!key.endsWith('Style'))marks++;
  return pen;
 }}) as Pen;
 return {pen,lines,rings,count:()=>marks,opacity:()=>opacity};
}
function perform(job:PathId,slot:number,again=-1,dy=0){
 const c=Campaign.newGame(job==='mage'||job==='elementalist'?'mage':'swordsman','standard',null);
 if(job!=='mage'&&job!=='swordsman')c.switchProfession(job);
 const sim=new CombatSystem({player:c.getLoadout(),width:1900,difficulty:'standard',spawn:{x:640,y:441},
  enemies:[{id:'foil',pack:0,x:736,y:441,definition:{...content.enemies.ashbone,hp:30000,poise:30000,speed:0,moves:[],block:0}}]});
 try{
  const effects=new WeaponArtInk(),soft=new WeaponArtInk(),events:CombatEvent[]=[];
  const pen=record(),quiet=record(),fields=record(),steps=[];
  for(let i=0;i<138;i++){
   sim.update(1/60,{...EMPTY_INPUT,skill:i===0||i===again?slot:null,y:dy});
   const frame=sim.snapshot,p=frame.player;
   const added=sim.drainEvents().filter(e=>e.actorId==='player'&&['action','zone','projectile','hit'].includes(e.type));
   for(const e of added){
    effects.consume(e);soft.consume(e);
    if(e.kind==='signature'&&e.phase==='prime')expect(isBodyInkAction(p.action)).toBe(false);
   }
   const hand={x:p.x+p.dir*32,y:p.y-p.z-60},tip={x:p.x+p.dir*52,y:p.y-p.z-105};
   const rig={hand,tip,emit:{x:p.x+p.dir*57,y:p.y-p.z-12}};
   const start=pen.count(),prior=pen.rings.length;
   effects.draw(pen.pen,pen.pen,frame,1/60,settings,rig);
   soft.draw(quiet.pen,quiet.pen,frame,1/60,{...settings,reducedFlash:true},rig);
   for(const z of frame.zones)weaponField(fields.pen,fields.pen,z,frame.time,settings);
   steps.push({count:pen.count()-start,ring:pen.rings[prior],link:frame.chainWindow?.remaining});
   events.push(...added);
  }
  return {events,pen,quiet,steps,fields};
 }finally{sim.dispose();}
}

it.each(roles)('%s paints all three live auxiliary actions without invalid or permanent overlays',job=>{
 for(const slot of [5,6,7]){
  const {events,pen,quiet,steps,fields}=perform(job,slot);
  const move=events[0].moveId;
  expect(pen.count()+fields.count(),move).toBeGreaterThan(0);
  expect(quiet.opacity(),move).toBeLessThanOrEqual(.5);
  expect(steps.at(-1)?.count,move).toBe(0);
 }
});
it.each(roles)('%s keeps a moving, dimmable fourth art, independent of the generic flurry',job=>{
 const {pen,quiet,steps,events}=perform(job,20);
 expect(events.some(e=>e.kind==='signature'&&e.phase==='prime')).toBe(true);
 expect(events.some(e=>e.kind==='signature'&&(e.phase==='strike'||e.phase==='finish'))).toBe(true);
 expect(steps.filter(s=>s.count>0).length).toBeGreaterThan(10);
 expect(steps.at(-1)?.count).toBe(0);
 expect(quiet.opacity()).toBeLessThan(pen.opacity());
});
it.each(['mage','assassin','paladin'] as const)('%s tracks the paid return window until a second press',job=>{
 const {events,steps}=perform(job,20,37);
 expect(events.some(e=>e.kind==='signature'&&e.phase==='finish')).toBe(true);
 const first=steps.find(s=>s.ring);
 expect(first?.link).toBeGreaterThan(.5);
 const last=steps.filter(s=>s.ring).at(-1);
 expect(last?.link).toBeGreaterThan(0);
 expect(last!.ring[4]).toBeLessThan(first!.ring[4]);
 expect(steps.slice(64).some(s=>s.ring)).toBe(false);
});
it('the second holy beam crosses the first at the actual combat depth',()=>{
 const beams=perform('paladin',6).fields.lines;
 const ascending=beams.find(([x,y,X,Y])=>X-x>350&&Y-y<-50);
 const descending=beams.find(([x,y,X,Y])=>X-x>350&&Y-y>50);
 expect(ascending).toBeDefined();
 expect(descending).toBeDefined();
 expect(ascending![1]).toBeGreaterThan(descending![1]);
 expect(ascending![3]).toBeLessThan(descending![3]);
});
it('up, neutral and down produce a broad fan, directed lightning and a close ring',()=>{
 const [fan,bolt,ring]=[-1,0,1].map(dir=>perform('elementalist',20,-1,dir));
 const ends=(ink:typeof fan)=>ink.pen.lines.map(([,,x])=>x);
 expect(Math.max(...ends(bolt))).toBeGreaterThan(Math.max(...ends(fan))+115);
 expect(Math.min(...ends(ring))).toBeLessThan(Math.min(...ends(fan))-60);
});
