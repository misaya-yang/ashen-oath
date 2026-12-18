import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {professionLoadout,type ProfessionId} from '../../src/data/professions';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent,type InputFrame} from '../../src/shared/types';

function fight(job:ProfessionId|'mage'|'swordsman',sets:Record<string,number>={},crowd=false){
 const c=Campaign.create(job==='elementalist'||job==='mage'?'mage':'swordsman','standard',null);
 const base=c.getLoadout(),book=job==='mage'||job==='swordsman'?base:professionLoadout(base,job);
 const sim=new CombatSystem({player:{...book,setCounts:sets},width:1280,spawn:{x:400,y:446},
   difficulty:'standard',seed:17,enemies:(crowd?[467,487,503]:[467]).map((x,i)=>({
     id:'foe'+i,x,y:446,pack:0,authoredMoves:true,
     definition:{...content.enemies.ashbone,hp:5000,poise:1000,speed:0,moves:[],block:0}
   }))});
 const events:CombatEvent[]=[];
 const tick=(n:number,cmd:Partial<InputFrame>={})=>{
   for(let i=0;i<n;i++){
     sim.update(1/60,i===0?{...EMPTY_INPUT,...cmd}:EMPTY_INPUT);
     events.push(...sim.drainEvents());
   }
 };
 const jab=()=>tick(26,{light:true,lightPressed:true});
 return {sim,tick,jab,events,p:sim.player,e:sim.enemies[0],skill:()=>tick(49,{skill:0})};
}

for(const job of ['mage','assassin','guardian','priest','elementalist'] as const){
 it(job+' earns a single skill follow-up from two distinct normal strikes',()=>{
  const f=fight(job,{},true);
  try{
    f.jab();expect(f.p.statuses.linkCount).toBe(1);
    f.jab();expect(f.p.statuses.linkCount).toBe(2);
    f.skill();
    expect(f.events.filter(e=>e.type==='hit'&&e.data?.link)).toHaveLength(1);
    expect(f.p.statuses.linkWindow).toBe(0);
    if(job==='guardian')expect(f.p.statuses.ward).toBeGreaterThan(0);
    if(job==='elementalist')expect(f.events.some(e=>e.kind==='fork'&&e.targetId)).toBe(true);
  }finally{f.sim.dispose();}
 });
}
it('a miss and expired charges cannot pay for a second follow-up',()=>{
 const f=fight('guardian');
 try{
   f.e.x=1000;f.jab();expect(f.p.statuses.linkWindow||0).toBe(0);
   f.e.x=f.p.x+63;f.jab();f.jab();f.tick(200);f.skill();
   expect(f.events.some(e=>e.data?.link)).toBe(false);
   expect(f.p.statuses.ward||0).toBe(0);
 }finally{f.sim.dispose();}
});

it('two pieces are passive, four-piece fire burns once and reliquary breaks more poise on the marked victim',()=>{
 const attack=(count:number,set:string)=>{
   const f=fight('swordsman',{[set]:count});
   try{
    f.jab();f.jab();f.jab();f.skill();
    return {poise:f.e.poise,burn:f.e.statuses.burn||0,procs:f.events.filter(e=>e.data?.resonance).length};
   }finally{f.sim.dispose();}
 };
 const plain=attack(2,'hearth'),fire=attack(4,'hearth'),mark=attack(4,'reliquary');
 expect(plain.procs).toBe(0);expect(fire.procs).toBe(1);expect(fire.burn).toBeGreaterThan(plain.burn);
 expect(mark.poise).toBeLessThan(plain.poise);expect(mark.procs).toBe(1);
});
it('alternating star shots refund a running skill, never the awakening cooldown',()=>{
 const f=fight('mage',{astral:4});
 try{
  const ultimate=Campaign.create('mage','standard',null).getLoadout().skillDefinitions.find(a=>a.ultimate)!;
  f.p.cooldowns[ultimate.id]=12;
  f.skill();const id=f.events.find(e=>e.type==='hit'&&e.actorId==='player')!.moveId!;
  const cd=f.p.cooldowns[id];
  f.jab();f.jab();
  expect(f.events.some(e=>e.data?.resonance==='astral')).toBe(true);
  expect(f.p.cooldowns[id]).toBeLessThan(cd-.94);
  expect(f.p.cooldowns[ultimate.id]).toBeCloseTo(12-f.sim.snapshot.time,4);
 }finally{f.sim.dispose();}
});
it('a counter after a real parry raises a short vigil ward that expires',()=>{
 const f=fight('swordsman',{vigil:4});
 try{
   f.tick(2,{parry:true});
   f.sim.hit(f.p,{attacker:f.e,move:'swing',amount:28,poise:4,dir:-1,element:'physical',parryable:true});
   f.tick(9);f.jab();
   expect(f.p.statuses.ward).toBeGreaterThan(0);
   f.tick(190);expect(f.p.statuses.ward).toBe(0);
 }finally{f.sim.dispose();}
});
it('a mixed pair refunds stamina once per skill-to-normal transition even in a pack',()=>{
 const perform=(counts:Record<string,number>)=>{
  const f=fight('swordsman',counts,true);
  try{
    f.p.stamina=35;f.skill();f.jab();return f.p.stamina;
  }finally{f.sim.dispose();}
 };
 expect(perform({gale:2,vigil:2})-perform({gale:2})).toBeCloseTo(7,4);
});

it('an advancing normal after a dodge refunds stamina on the first enemy only',()=>{
 const perform=(n:number)=>{
   const f=fight('assassin',{gale:n},true);
   try{
     f.p.stamina=52;for(const e of f.sim.enemies)e.x+=125;
     f.tick(22,{dodge:true,x:1});f.jab();
     expect(f.events.some(e=>e.type==='hit')).toBe(true);
     return f.p.stamina;
   }finally{f.sim.dispose();}
 };
 expect(perform(4)-perform(2)).toBeCloseTo(12,4);
});

it('a back hit primes a separate heavy strike rather than multiplying its own damage',()=>{
 const perform=(n:number)=>{
   const f=fight('swordsman',{breaker:n});
   try{
     f.e.dir=1;f.tick(1,{light:true,lightPressed:true});
     for(let i=0;i<30;i++){f.e.dir=1;f.tick(1);}
     f.tick(1,{heavy:true,heavyPressed:true});for(let i=0;i<24;i++)f.tick(1,{heavy:true});f.tick(55,{heavyReleased:true});
     const hits=f.events.filter(e=>e.type==='hit'&&!e.data?.secondary);
     expect(hits[0].data?.backAttack).toBe(true);expect(hits.length).toBeGreaterThan(1);
     return hits.map(e=>e.amount!);
   }finally{f.sim.dispose();}
 };
 const armed=perform(4),normal=perform(2);
 expect(armed[0]).toBe(normal[0]);expect(armed[1]).toBeGreaterThan(normal[1]);
});
