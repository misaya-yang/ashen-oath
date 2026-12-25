import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {content} from '../../src/data/content';
import type {CombatEvent} from '../../src/shared/types';
function fight(x:number,y=0,{advance=false,body='ashbone',boss=false,key='KeyJ',id='',taps=4,spacing=16,
 lead='',wait=0,vx=0,vy=0}={}){
 const c=Campaign.newGame('swordsman','standard',null);
 c.switchProfession('guardian');
 if(id)expect(c.bindProfessionSkill(id,0)).toBe(true);
 const sim=new CombatSystem({player:c.getLoadout(),width:1780,spawn:{x:600,y:445},seed:5,difficulty:'standard',
   enemies:[{id:'target',x:600+x,y:445+y,pack:0,authoredMoves:true,
      definition:{...content.enemies[body],boss,hp:30000,poise:5000,speed:0,moves:[],block:0}}]});
 const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[],frames=[];
 const p=sim.player,e=sim.enemies[0];
 try{
  e.vx=vx;e.vy=vy;
  if(advance)input.setKey(x<0?'KeyA':'KeyD',true);
  if(lead)for(let k=0;k<wait;k++){
   if(!k){input.setKey(lead,true);input.setKey(lead,false);}
   sim.update(1/60,input.sample());
   events.push(...sim.drainEvents());
  }
  for(let i=0;i<spacing*taps+42;i++){
   if(i<spacing*taps&&i%spacing===0){input.setKey(key,true);input.setKey(key,false);}
   sim.update(1/60,input.sample());
   const ev=sim.drainEvents();events.push(...ev);
   if(p.action?.phase==='active')frames.push({id:p.action.id,gap:(e.x-p.x)*p.action.dir,dy:e.y-p.y,pz:p.z,ez:e.z});
  }
  return {hits:events.filter(e=>e.type==='hit'&&e.targetId==='target'),events,frames};
 } finally {sim.dispose();input.dispose();}
}


it('scoops point-blank targets with the forearm before the shield rim passes them',()=>{
 for(const distance of [0,4,10,16,23,44,67]){
  const r=fight(distance);
  expect(r.hits.map(h=>h.shieldStroke),String(distance)).toEqual(['drive','brace','lift','drop']);
 }
});

it('holds the planted side through the links and moves a foot across the lane before contact',()=>{
 for(const dx of [0,12,33,77,112])for(const dy of [0,26,34,-42]){
  const r=fight(dx,dy,{advance:true});
  expect(r.hits.map(h=>h.shieldStroke),dx+'/'+dy).toEqual(['drive','brace','lift','drop']);
  expect(Math.min(...r.frames.map(f=>f.gap))).toBeGreaterThanOrEqual(0);
  if(dy)expect(Math.abs(r.frames[0].dy)).toBeLessThanOrEqual(25);
 }
});
it('mirrors the contact against a braced boss and never lifts its feet',()=>{
 for(const dx of [-12,-76,12,76]){
  const r=fight(dx,-40,{advance:true,boss:true});
  expect(r.hits.map(h=>h.shieldStroke)).toEqual(['drive','brace','lift','drop']);
  expect(r.frames.every(f=>f.gap>=0&&f.ez===0)).toBe(true);
 }
});
it('meets an enemy dashing in and lets a dodging enemy leave the plate before impact',()=>{
 const approaching=fight(171,0,{vx:-770,taps:1}),escaping=fight(72,0,{vy:830,taps:1});
 expect(approaching.hits).toHaveLength(1);
 expect(escaping.hits).toHaveLength(0);
 expect(fight(171,0,{taps:1}).hits).toHaveLength(0);
});
it('keeps the short unarmed punch during flight, with a point-blank hit and no shield reach',()=>{
 const cast={id:'guardian_boomerang',lead:'KeyU',wait:28,boss:true,taps:1};
 const punch=(dx:number)=>fight(dx,0,cast).hits.filter(h=>h.moveId==='guardian_normal_1');
 expect(punch(8).map(h=>h.shieldStroke)).toEqual(['fist']);
 expect(punch(155)).toHaveLength(0);
 expect(fight(155,0,{taps:1,boss:true}).hits[0]?.shieldStroke).toBe('drive');
});
it('the close uppercut carries into a real airborne follow-up',()=>{
 const r=fight(16,0,{lead:'KeyU',wait:22,id:'guardian_crush',taps:1});
 expect(r.hits.some(e=>e.moveId==='guardian_air_1')).toBe(true);
 expect(r.frames.some(f=>f.id==='guardian_air_1'&&f.pz>0&&f.ez>0)).toBe(true);
});
it('the shield does not sweep behind the carrier, nor auto-chase a different lane',()=>{
 for(const [dx,dy] of [[-7,0],[-38,0],[65,49],[82,-70]])expect(fight(dx,dy).hits,dx+'/'+dy).toHaveLength(0);
});
it('the crush itself lifts a body inside the former blind spot, and the ram carries instead of overtaking it',()=>{
 for(const dx of [0,10,36,49]){
  const crush=fight(dx,0,{id:'guardian_crush',key:'KeyU',taps:1,spacing:80});
  expect(crush.hits.filter(h=>!h.data?.secondary).map(h=>h.data?.impact)).toEqual(['launch']);
  expect(crush.frames.some(f=>f.ez>10)).toBe(true);
  const ram=fight(dx,0,{id:'guardian_ram',key:'KeyU',taps:1,spacing:80});
  expect(ram.hits.filter(h=>!h.data?.secondary)).toHaveLength(3);
  expect(Math.min(...ram.frames.map(f=>f.gap))).toBeGreaterThanOrEqual(0);
 }
});
it('a shield released against the chest hits once on departure and once on its real return',()=>{
 for(const dx of [0,12,27,42,90]){
  const r=fight(dx,0,{id:'guardian_boomerang',key:'KeyU',taps:1,spacing:90});
  expect(r.hits.map(h=>h.dir),String(dx)).toEqual([1,-1]);
  const flight=r.events.find(e=>e.type==='projectile'&&e.phase==='return')!;
  expect(r.hits[0].time).toBeLessThan(flight.time);
  expect(r.hits[1].time).toBeGreaterThan(flight.time);
 }
});
