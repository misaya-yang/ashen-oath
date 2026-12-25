import {afterEach,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {content} from '../../src/data/content';
import type {PathId} from '../../src/data/advancedArts';
import type {CombatEvent} from '../../src/shared/types';

const cleanup:Array<()=>void>=[];
afterEach(()=>{for(const end of cleanup.splice(0))end();});
function match(job:PathId,index:number,positions:number[],width=1600,boss=false,lesson=false){
 const c=Campaign.newGame(job==='mage'||job==='elementalist'?'mage':'swordsman','standard',null);
 if(job!=='swordsman'&&job!=='mage')c.switchProfession(job);
 c.state.level=30;c.currentBook().points=60;
 const id=job+(lesson?'_lesson_':'_adv_')+index;
 expect(c.state.profession?c.learnProfessionSkill(id):c.learn(id)).toBe(true);
 expect(c.state.profession?c.bindProfessionSkill(id,0):c.equipSkill(id,0)).toBe(true);
 const sim=new CombatSystem({player:c.getLoadout(),width,spawn:{x:500,y:445},seed:21,difficulty:'standard',
   enemies:positions.map((x,i)=>({id:'foe'+i,x:500+x,y:445,pack:0,authoredMoves:true,
    definition:{...content.enemies.ashbone,boss:boss&&i===0,hp:30000,poise:5000,block:0,speed:0,moves:[]}}))});
 const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
 cleanup.push(()=>{input.dispose();sim.dispose();});
 const hold=(button='KeyU',pressed=true)=>input.setKey(button,pressed);
 const tap=()=>{hold();hold('KeyU',false);};
 const p=sim.player,e=sim.enemies[0];
 const tick=(count=1)=>{
  for(let i=0;i<count;i++){sim.update(1/60,input.sample());events.push(...sim.drainEvents());}
 };
 const hits=(n=0)=>events.filter(h=>h.type==='hit'&&h.moveId===id&&h.targetId==='foe'+n);
 return {sim,events,hold,tap,tick,p,e,hits};
}

it('the shield presses a whole lane without walking through the front rank. Hard cover stops its bearer',()=>{
 const r=match('guardian',3,[76,151,201]);
 r.tap();
 for(let i=0;i<100;i++){
  r.tick();
  for(const e of r.sim.enemies)expect(e.x-r.p.x).toBeGreaterThan(36);
 }
 expect(r.p.x).toBeGreaterThan(625);
 expect(r.hits()).toHaveLength(4);
 expect(r.hits(1).length).toBeGreaterThan(1);
 expect(r.hits(2).length).toBeGreaterThan(0);
 const fixed=match('guardian',3,[115],1600,true);
 fixed.tap();fixed.tick(100);
 expect(fixed.e.x).toBe(615);
 expect(fixed.p.x).toBeLessThanOrEqual(fixed.e.x-85);
 expect(fixed.events.some(h=>h.phase==='volley'&&h.data?.wall&&h.heavy)).toBe(true);
});
it('pinning a wall increases the poise loss on the last push, not the number of shield contacts',()=>{
 const open=match('guardian',3,[73]),wall=match('guardian',3,[73],714);
 for(const r of [open,wall]){r.tap();r.tick(105);}
 expect(wall.hits()).toHaveLength(4);
 expect(wall.e.poise).toBeLessThan(open.e.poise);
 expect(wall.p.x).toBeLessThan(wall.e.x-44);
});
it('a caught frontal attack starts a moving charge, while a rear attack or unblockable strike cannot prime it',()=>{
 for(const [gap,parryable,caught] of [[94,true,true],[-94,true,false],[94,false,false]] as const){
  const r=match('guardian',1,[gap,178]);
  r.hold();r.tick(7);
  const hp=r.p.hp;
  const received=r.sim.hit(r.p,{attacker:r.e,move:'swing',amount:18,poise:1,dir:gap>0?-1:1,element:'physical',parryable});
  expect(received).toBe(!caught);
  r.tick(28);
  if(caught){
   r.tick(35);
   expect(r.p.hp).toBe(hp);
   expect(r.p.x).toBeGreaterThan(650);
   expect(r.hits()).toHaveLength(1);
   expect(r.hits(1)).toHaveLength(1);
  }else{
   expect(r.p.hp).toBeLessThan(hp);
   expect(r.hits(1)).toHaveLength(0);
  }
 }
});
it('the shield double press contacts twice and the final lift releases the pin, while unrelated lessons keep their own travel',()=>{
 const pin=match('guardian',2,[122]);
 pin.tap();
 let lifted=false;
 for(let i=0;i<85;i++){
  pin.tick();
  if(pin.hits().length===2&&pin.e.z>11)lifted=true;
 }
 expect(pin.hits()).toHaveLength(2);
 expect(pin.hits()[1].time-pin.hits()[0].time).toBeGreaterThan(.14);
 expect(lifted).toBe(true);
 const root=match('guardian',7,[89],1600,false,true);
 root.hold();root.tick(80);
 expect(root.hits()).toHaveLength(1);
 expect(root.p.x).toBe(500);
});
it('a lance pierces a guard behind its captive before landing, paying the rear hit only once',()=>{
 const r=match('paladin',2,[98,231]);
 r.tap();r.tick(90);
 expect(r.hits()).toHaveLength(1);
 expect(r.hits(1)).toHaveLength(1);
 expect(r.hits(1)[0].time).toBeLessThan(r.hits()[0].time);
});
it('the first leap carries an enemy airborne while the knife cuts across and turns on the target',()=>{
 const lance=match('paladin',4,[107]),knife=match('assassin',3,[97]);
 for(const r of [lance,knife])r.tap();
 let rise=0,across=0;
 for(let i=0;i<28;i++){
  lance.tick();knife.tick();
  rise=Math.max(rise,lance.p.z);
  across=Math.max(across,Math.abs(knife.p.y-445));
 }
 expect(rise).toBeGreaterThan(35);
 expect(lance.e.z).toBeGreaterThan(10);
 expect(across).toBeGreaterThan(25);
 expect(knife.p.x).toBeGreaterThan(knife.e.x);
 expect(knife.p.dir).toBe(-1);
});
it('the priest plants for the accelerating hammer and can pick a deeper landing on a plunge',()=>{
 const iron=match('priest',3,[96]),leap=match('priest',4,[246]);
 iron.tap();iron.tick(110);
 expect(iron.hits()).toHaveLength(4);
 const hits=iron.hits();
 expect(hits[3].time-hits[2].time).toBeLessThan(hits[1].time-hits[0].time);
 expect(iron.p.x).toBe(500);
 leap.tap();leap.hold('KeyS');leap.tick(19);leap.hold('KeyS',false);leap.tick(62);
 expect(leap.p.y).toBeGreaterThan(487);
 expect(leap.p.z).toBe(0);
});
