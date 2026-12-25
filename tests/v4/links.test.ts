import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {professionLoadout,type ProfessionId} from '../../src/data/professions';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {bell,breaker,fireFloor,prayerSeal,starArrow,wind} from '../v6/m7-resonance-cases';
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

it('two pieces are passive; a real charged release creates a three-second fire trail and a broken elite pays reliquary exactly once',()=>{
 const plain=fireFloor(2),fire=fireFloor(4);
 expect(plain.triggers).toHaveLength(0);expect(plain.pulses).toHaveLength(0);expect(fire.triggers).toHaveLength(1);
 expect(fire.triggers[0].data).toMatchObject({resonance:'hearth',sourceMove:'sword_crescent',trigger:'charge'});
 expect(fire.pulses.map(p=>p.data?.beat)).toEqual([1,2,3,4,5,6]);
 expect(fire.pulses.at(-1)!.time-fire.triggers[0].time).toBeCloseTo(3,1);
 expect(fire.hits.some(h=>h.targetId==='foe0')).toBe(true);expect(fire.hits.some(h=>h.targetId==='foe1')).toBe(true);
 expect(fire.hits.every(h=>h.element==='fire'&&h.data?.secondary===true)).toBe(true);
 expect(fire.hp).toBeLessThan(plain.hp);expect(fire.poise).toBeLessThan(plain.poise);expect(fire.ignited.length).toBeGreaterThan(0);
 const short=prayerSeal(4,true),no=prayerSeal(2,true),grunt=prayerSeal(4,false);
 expect(short.events).toHaveLength(1);expect(short.events[0].data).toMatchObject({resonance:'reliquary',reset:short.id,trigger:'break'});
 expect(short.healed).toBeCloseTo(short.expected,7);expect(short.short).toBe(0);
 expect(short.long).toBeCloseTo(no.long,7);expect(short.ultimate).toBeCloseTo(no.ultimate,7);expect(short.dodge).toBeCloseTo(no.dodge,7);
 expect(no.short).toBeGreaterThan(4);expect(no.events).toHaveLength(0);expect(grunt.events).toHaveLength(0);expect(grunt.healed).toBe(0);
});
it('an actual paired star reaction sends one matching arrow and removes 0.6 seconds from each skill including awakening, not dodge',()=>{
 const three=starArrow(3),four=starArrow(4);expect(three.arrows).toHaveLength(0);expect(four.triggers).toHaveLength(1);
 expect(four.arrows.filter(e=>e.type==='projectile'&&e.phase==='release')).toHaveLength(1);
 expect(four.arrows.find(e=>e.type==='hit')).toMatchObject({element:'frost',targetId:'foe1',data:{secondary:true}});
 expect(four.normal).toBeCloseTo(9-.6,6);expect(four.ultimate).toBeCloseTo(12-.6,6);expect(four.dodge).toBeCloseTo(8,6);
 expect(three.normal).toBeCloseTo(9,6);expect(three.ultimate).toBeCloseTo(12,6);
});
it('actual parries at 0, 1 and over 3 seconds release two vigil waves, covering each nearby foe once without creating a ward',()=>{
 const four=bell(4),three=bell(3);expect(four.parries).toHaveLength(3);expect(three.parries).toHaveLength(3);expect(three.triggers).toHaveLength(0);
 expect(four.triggers).toHaveLength(2);expect(four.triggers.every(e=>e.data?.trigger==='parry')).toBe(true);
 expect(four.triggers[1].time-four.triggers[0].time).toBeGreaterThanOrEqual(3);
 expect(four.hits.map(h=>h.targetId)).toEqual(['foe0','foe1','foe0','foe1']);expect(four.ward).toBe(0);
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

it('a perfect dodge leaves a stationary wind echo that pays twelve stamina only once at its 1.2-second explosion',()=>{
 const normal=wind(4,false),two=wind(2,true),armed=wind(4,true);
 expect(normal.triggers).toHaveLength(0);expect(two.triggers).toHaveLength(0);expect(normal.actual).toBe(0);expect(two.actual).toBe(0);
 expect(armed.triggers).toHaveLength(1);expect(armed.pending).toBeDefined();expect(armed.pending!.x).toBe(400);
 expect(armed.terminal).toBeGreaterThan(armed.pending!.x+80);expect(armed.refunds).toHaveLength(1);
 expect(armed.refunds[0].time-armed.origin.time).toBeCloseTo(1.2,1);expect(armed.refunds[0].amount).toBe(12);
 expect(armed.actual).toBe(12);expect(armed.hits.map(h=>h.targetId)).toEqual(['foe0','foe1']);
});
it('a naturally earned blood moon echoes a later paid skill at 25% after the hit, never by priming an ordinary back attack',()=>{
 const a=breaker(4),b=breaker(2);expect(b.hits).toHaveLength(0);expect(a.early).toHaveLength(0);
 const trigger=a.triggers.find(e=>e.data?.sourceMove==='cinder_slash')!;
 expect(trigger).toBeDefined();expect(trigger.data).toMatchObject({trigger:'moon',fraction:.25});
 const primary=a.events.find(e=>e.type==='hit'&&e.moveId==='cinder_slash'&&e.targetId===trigger.targetId);
 expect(primary!.id).toBeLessThan(trigger.id);expect(primary!.amount).toBe(trigger.data!.base);
 const echo=a.hits.find(e=>e.time>trigger.time&&e.targetId===trigger.targetId)!;expect(echo).toBeDefined();
 expect(echo.time-trigger.time).toBeCloseTo(.24,1);expect(echo.amount).toBe(Math.max(1,Math.round(primary!.amount!*.25)));
 expect(echo.data?.secondary).toBe(true);expect(a.triggers.some(e=>e.data?.sourceMove==='set-breaker-echo')).toBe(false);
});
