import {expect,it} from 'vitest';
import type {PathId} from '../../src/data/advancedArts';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {CombatEvent} from '../../src/shared/types';

type Setup={
 key?:string;learn?:string;lane?:'KeyW'|'KeyS';repeat?:boolean;thirdStep?:boolean;
 spawns?:number[][];intercept?:boolean;boss?:boolean;
};

function run(job:PathId,{key='KeyU',learn,lane,repeat,thirdStep,spawns=[[109,0]],intercept,boss}:Setup){
 const c=Campaign.newGame(job==='mage'||job==='elementalist'?'mage':'swordsman','standard',null);
 if(learn){c.currentBook().points=40;c.state.level=30;}
 if(job!=='swordsman'&&job!=='mage'){
  expect(c.switchProfession(job)).toBe(true);
  if(learn)expect(c.learnProfessionSkill(learn)&&c.bindProfessionSkill(learn,0)).toBe(true);
 }else if(learn)expect(c.learn(learn)&&c.equipSkill(learn,0)).toBe(true);
 const sim=new CombatSystem({width:1650,seed:21,player:c.getLoadout(),difficulty:'standard',spawn:{x:490,y:445},
  enemies:spawns.map(([x,y],i)=>({id:'enemy'+i,pack:0,authoredMoves:true,x:x+490,y:y+445,
   definition:{...content.enemies.ashbone,hp:18000,poise:5000,block:0,speed:0,moves:[],boss}}))});
 const input=new InputController(new EventTarget() as Window);
 const events:CombatEvent[]=[];
 let far=0,peak=0,frozen=false,nearest=Infinity,guard=false;
 const initial=sim.player.hp;
 const tap=()=>{input.setKey(key,true);input.setKey(key,false);};
 try{
  if(lane)input.setKey(lane,true);
  tap();
  if(lane)input.setKey(lane,false);
  for(let i=0;i<145;i++){
   if(repeat&&i===28||thirdStep&&(i===22||i===46))tap();
   sim.update(1/60,input.sample());
   const e=sim.enemies[0];
   if(intercept&&!guard&&sim.player.statuses.guard>0){
    guard=true;
    sim.hit(sim.player,{move:'swing',attacker:e,dir:-1,amount:42,poise:40,element:'physical'});
   }
   events.push(...sim.drainEvents());
   far=Math.max(far,sim.player.x-490);
   peak=Math.max(peak,e.z);
   frozen ||=e.statuses.frozen>0;
   if(sim.enemies[1])nearest=Math.min(nearest,sim.enemies[1].x-490);
  }
  const hits=events.filter(e=>e.type==='hit'&&e.actorId==='player'&&!e.data?.secondary);
  return {events,hits,far,peak,frozen,nearest,guard,damage:initial-sim.player.hp,dir:sim.player.dir,x:sim.player.x-490,
   targetX:sim.enemies[0].x-490,targetY:sim.enemies[0].y-445};
 }finally{sim.dispose();input.dispose();}
}

it('fire runs out, frost meets the far enemy first, the last bolt slams both in one beat',()=>{
 const {hits,peak,events}=run('elementalist',{learn:'elementalist_adv_1',spawns:[[210,0],[382,0]]});
 const [front,rear]=['enemy0','enemy1'].map(id=>hits.filter(e=>e.targetId===id));
 expect(front[0].time).toBeLessThan(rear[0].time);
 expect(rear[1].time).toBeLessThan(front[1].time);
 expect(peak).toBeGreaterThan(15);
 expect(front[2].time).toBe(rear[2].time);
 expect(front[2].data?.impact).toBe('slam');
 for(const element of ['fire','frost','lightning']){
  const release=events.find(e=>e.type==='projectile'&&e.phase==='release'&&e.element===element)!;
  const mark=events.find(e=>e.type==='zone'&&e.phase==='mark'&&e.element===element)!;
  expect(mark.time).toBeGreaterThan(release.time);
  expect(hits.find(e=>e.element===element)?.time).toBeGreaterThanOrEqual(mark.time);
 }
});
it('a transverse bridge freezes the selected flank without simply repeating the forward spikes',()=>{
 const spawns=[[118,-95],[365,0]];
 const gate=run('elementalist',{key:'KeyY',lane:'KeyW',spawns});
 const forward=run('elementalist',{key:'KeyI',spawns});
 expect(gate.hits.map(e=>e.targetId)).toEqual(['enemy0']);
 expect(gate.frozen).toBe(true);
 expect(forward.hits.some(e=>e.targetId==='enemy1')).toBe(true);
 expect(run('elementalist',{key:'KeyY',lane:'KeyW',spawns,boss:true}).frozen).toBe(false);
});
it('the star focus draws an adjacent body only on a completed orbit',()=>{
 const completed=run('mage',{learn:'mage_adv_1',spawns:[[250,0],[386,46]]});
 expect(completed.hits.filter(e=>e.targetId==='enemy0')).toHaveLength(3);
 expect(completed.nearest).toBeLessThan(325);
 const far=run('mage',{learn:'mage_adv_1',spawns:[[250,0],[528,46]]});
 expect(far.nearest).toBeCloseTo(528);
});
it('same-lane short teleports leave three different combat outcomes',()=>{
 const thread=run('mage',{learn:'mage_lesson_1'}),embers=run('elementalist',{learn:'elementalist_lesson_3'}),
  ice=run('elementalist',{learn:'elementalist_lesson_14'});
 expect(thread.targetX).toBeLessThan(62);
 expect(embers.peak).toBeGreaterThan(12);
 expect(ice.peak).toBe(0);
 expect(ice.frozen).toBe(true);
 expect(embers.frozen).toBe(false);
});
it('the shield can catch during the closing gate and carry an enemy on the ram',()=>{
 const gate=run('guardian',{key:'KeyY',intercept:true});
 expect(gate.guard).toBe(true);
 expect(gate.damage).toBe(0);
 expect(gate.events.some(e=>e.type==='parry')).toBe(true);
 const charge=run('guardian',{key:'KeyO'});
 expect(charge.targetX).toBeGreaterThan(310);
 expect(charge.x).toBeGreaterThan(190);
 expect(run('guardian',{key:'KeyO',boss:true}).x).toBeLessThan(55);
});
it('the shoulder can bank a troop into a different rank and cut back through a pursuer',()=>{
 const up=run('priest',{key:'KeyO',lane:'KeyW'}),down=run('priest',{key:'KeyO',lane:'KeyS'});
 expect(up.targetY).toBeLessThan(-55);
 expect(down.targetY).toBeGreaterThan(55);
 expect(run('priest',{key:'KeyO',lane:'KeyS',boss:true}).targetY).toBe(0);
 const back=run('priest',{learn:'priest_lesson_24',spawns:[[116,0]]});
 expect(back.hits[0].dir).toBe(1);
 expect(back.hits.at(-1)?.dir).toBe(-1);
 expect(back.hits.at(-1)?.data?.impact).toBe('slam');
 expect(run('priest',{key:'KeyY',spawns:[[-113,0]]}).hits).toHaveLength(1);
});
it('a single knife turns after crossing and shadow exchange actually moves both fighters',()=>{
 const spawns=[[94,0]];
 expect(run('assassin',{learn:'assassin_lesson_23',spawns}).hits.map(e=>e.dir)).toEqual([-1]);
 expect(run('assassin',{key:'Digit1',spawns}).dir).toBe(1);
 const swap=run('assassin',{learn:'assassin_lesson_25',spawns});
 expect(swap.x).toBeCloseTo(94);
 expect(swap.targetX).toBeCloseTo(0);
 expect(run('assassin',{learn:'assassin_lesson_25',spawns,boss:true}).targetX).toBeGreaterThan(75);
});
it('the swordsman returns only on a second press while the paladin recoils off the plant',()=>{
 const stay=run('swordsman',{learn:'swordsman_lesson_2'}),fold=run('swordsman',{learn:'swordsman_lesson_2',repeat:true});
 expect(stay.x).toBeGreaterThan(135);
 expect(fold.hits.map(h=>h.dir)).toEqual([1,-1]);
 expect(fold.x).toBeCloseTo(0);
 const short=run('paladin',{learn:'paladin_lesson_24'}),long=run('paladin',{key:'KeyP'});
 expect(short.far).toBeGreaterThan(60);
 expect(short.x).toBeCloseTo(0);
 expect(long.x).toBeGreaterThan(60);
});
it('a third star step strikes behind the caster, while a third skate closes with a real ice lift',()=>{
 const spawns=[[96,0],[382,0]];
 const star=run('mage',{learn:'mage_lesson_4',spawns,thirdStep:true});
 expect(star.x).toBeGreaterThan(340);
 const lastFront=star.hits.filter(e=>e.targetId==='enemy1').at(-1)!;
 expect(star.hits.at(-1)?.time).toBeGreaterThan(lastFront.time);
 expect(star.hits.at(-1)?.targetId).toBe('enemy0');
 const ice=run('elementalist',{learn:'elementalist_lesson_20',spawns:[[382,0],[89,0]],thirdStep:true});
 expect(ice.peak).toBeGreaterThan(12);
 expect(ice.hits.at(-1)?.targetId).toBe('enemy0');
});
