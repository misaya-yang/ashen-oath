import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {content} from '../../src/data/content';
import type {PathId} from '../../src/data/advancedArts';

function cast(role:PathId,index:number,dx:number,axis?:'KeyW'|'KeyS'){
 const c=Campaign.newGame(role==='elementalist'||role==='mage'?'mage':'swordsman','standard',null);
 c.state.level=30;
 const id=role+'_lesson_'+index;
 if(role==='swordsman'||role==='mage'){
  expect(c.learn(id)&&c.equipSkill(id,0)).toBe(true);
 }else expect(c.switchProfession(role)&&c.learnProfessionSkill(id)&&c.bindProfessionSkill(id,0)).toBe(true);
 const sim=new CombatSystem({width:1500,player:c.getLoadout(),difficulty:'standard',spawn:{x:400,y:445},
   enemies:[{id:'receiver',x:400+dx,y:445,pack:0,authoredMoves:true,
    definition:{...content.enemies.ashbone,block:0,poise:5000,speed:0,hp:16000,moves:[]}}]});
 const input=new InputController(new EventTarget() as Window);
 try{
  if(axis)input.setKey(axis,true);
  input.setKey('KeyU',true);
  if(axis)input.setKey(axis,false);
  let count=0,secondary=0,lift=0;
  for(let tick=0;tick<130;tick++){
   if(tick===55)input.setKey('KeyU',false);
   sim.update(1/60,input.sample());
   for(const e of sim.drainEvents())if(e.type==='hit'&&e.moveId===id){
    if(e.data?.secondary)secondary++;else count++;
   }
   lift=Math.max(lift,sim.enemies[0].z);
  }
  return {count,secondary,lift,x:sim.player.x-400,y:sim.player.y-445,enemy:sim.enemies[0].x-400};
 }finally{input.dispose();sim.dispose();}
}
it('locks the pressed lane of three short teleports and the oblique shield step',()=>{
 for(const [job,n] of [['mage',1],['elementalist',3],['elementalist',14],['guardian',21]] as const){
   expect(cast(job,n,380,'KeyW').y,job+n).toBeLessThan(-65);
   expect(cast(job,n,380,'KeyS').y,job+n).toBeGreaterThan(65);
   expect(cast(job,n,380).y).toBeCloseTo(0);
 }
});
it('crosses the front rank on two shoulder rushes without missing the body',()=>{
 for(const n of [15,24]){
  const step=cast('priest',n,115);
  expect(step.count).toBeGreaterThan(0);
  expect(step.x).toBeGreaterThan(142);
 }
});
it('hooks two returning blade patterns inward after hit reaction',()=>{
 for(const [role,n] of [['swordsman',12],['assassin',17]] as const){
  const result=cast(role,n,310);
  expect(result.count).toBeGreaterThanOrEqual(2);
  expect(result.enemy).toBeLessThan(257);
 }
});
it('catches a close foe under the rising rim',()=>{
 for(const dx of [42,56])expect(cast('guardian',2,dx).lift).toBeGreaterThan(20);
});
it('launches three separating fronts from the grip at close range',()=>{
 for(const dx of [42,54])expect(cast('swordsman',11,dx).count).toBe(3);
 expect(cast('swordsman',11,320).count).toBe(1);
});
it('keeps a beam connected from the hand forward, without touching enemies behind',()=>{
 for(const [job,index,n] of [['mage',5,1],['mage',12,1],['mage',15,3],['elementalist',17,1]] as const){
  const close=cast(job,index,42);
  expect(close.count,job+index).toBe(n);
  // Dayline follows its three rays with three separate burn ticks.
  if(job==='mage'&&index===15)expect(close.secondary).toBe(3);
  expect(cast(job,index,-126).count,job+index).toBe(0);
 }
});
