import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {VaultBoon} from '../../src/data/vaultBoons';
import type {CombatEvent,ProfessionId} from '../../src/shared/types';

function arena(job:ProfessionId,boons:VaultBoon[]=[],attacking=false,positions=[467]){
  const c=Campaign.create('swordsman','standard',null);
  c.switchProfession(job);
  const base=content.enemies.ashbone,definition={...base,hp:5000,poise:3000,speed:0,
    moves:attacking?[{...base.moves[0],windup:.81}]:[]};
  const sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',width:1450,spawn:{x:400,y:445},boons,
    enemies:positions.map((x,i)=>({id:'mob'+i,x,y:445,definition,pack:0}))});
  const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
  const step=(n=1)=>{for(let i=0;i<n;i++){sim.update(1/60,input.sample());events.push(...sim.drainEvents());}};
  const tap=(key:string)=>{input.setKey(key,true);input.setKey(key,false);step();};
  const until=(predicate:()=>boolean)=>{for(let i=0;i<180&&!predicate();i++)step();expect(predicate()).toBe(true);};
  const lateGuard=()=>until(()=>{const a=sim.enemies[0].action;return !!a&&a.phase==='startup'&&a.startup-a.elapsed<.04;});
  const starts=()=>events.filter(e=>e.actorId==='player'&&e.phase==='start').map(e=>e.moveId);
  const hits=(id:string)=>events.filter(e=>e.type==='hit'&&e.moveId===id);
  return {sim,input,events,step,tap,until,lateGuard,starts,hits,dispose(){input.dispose();sim.dispose();}};
}
it('an available G beats a waiting second skill before either ordinary strike releases',()=>{
  const f=arena('elementalist');
  try{
    f.tap('KeyU');f.tap('KeyI');f.tap('KeyG');
    expect(f.starts()).toEqual(['elementalist_orb','elementalist_awakening']);
    expect(f.sim.snapshot.awakening?.age).toBe(0);
    expect(f.events.filter(e=>e.phase==='strike'&&e.actorId==='player')).toHaveLength(0);
    expect(f.sim.player.cooldowns.elementalist_spike).toBeUndefined();
  }finally{f.dispose();}
});
it('a cooling roll cannot swallow U, and a fresh roll can leave the active guard stance',()=>{
  const f=arena('guardian',[],false,[805]);
  try{
    f.tap('ShiftLeft');f.step(12);f.tap('KeyU');f.tap('ShiftRight');f.step(15);
    expect(f.starts()).toEqual(['dodge','guardian_crush']);
    f.step(50);f.tap('KeyK');f.step(8);f.tap('ShiftLeft');
    expect(f.starts().slice(-2)).toEqual(['parry','dodge']);
    expect(f.sim.player.statuses.guard).toBe(0);
    expect(f.sim.player.invulnerable).toBeGreaterThan(.18);
  }finally{f.dispose();}
});
it('an actual perfect dodge reopens one paid cast without refreshing the original timer, once only',()=>{
  const f=arena('guardian',[],true);
  try{
    f.tap('KeyI');f.lateGuard();f.tap('ShiftLeft');
    f.until(()=>f.events.some(e=>e.phase==='evade'));
    expect(f.sim.snapshot.reprise?.id).toBe('guardian_wall');
    f.step(12);
    const before=f.sim.player.cooldowns.guardian_wall,stamina=f.sim.player.stamina;
    f.tap('KeyI');f.step(1);
    expect(f.starts()).toEqual(['guardian_wall','dodge','guardian_wall']);
    expect(f.sim.player.stamina).toBeLessThan(stamina-5);
    expect(f.sim.player.cooldowns.guardian_wall).toBeLessThan(before);
    expect(f.sim.player.cooldowns.guardian_wall).toBeGreaterThan(before-.06);
    expect(f.sim.snapshot.reprise).toBeUndefined();
    f.tap('KeyI');f.step(40);
    expect(f.events.filter(e=>e.moveId==='guardian_wall'&&e.phase==='strike')).toHaveLength(2);
    expect(f.events.filter(e=>e.phase==='reprise')).toHaveLength(1);
  }finally{f.dispose();}
});
it('ordinary dodge and expired openings never duplicate a cooling art',()=>{
  for(const incoming of [false,true]){
    const f=arena('guardian',[],incoming);
    try{
      f.tap('KeyI');if(incoming)f.lateGuard();else f.step(40);
      f.tap('ShiftLeft');f.step(18);
      expect(!!f.sim.snapshot.reprise).toBe(incoming);
      if(incoming)f.step(125);
      expect(f.sim.snapshot.reprise).toBeUndefined();
      f.tap('KeyI');f.step(34);
      expect(f.starts().filter(id=>id==='guardian_wall')).toHaveLength(1);
    }finally{f.dispose();}
  }
});
it('two storm pulses stay on the gathered ground, cannot self-trigger and leave distant enemies untouched',()=>{
  for(const linked of [false,true]){
    const f=arena('paladin',linked?['tide','storm']:['tide'],false,[465,575,991]);
    try{
      f.tap('KeyU');f.step(98);
      const pulses=f.events.filter(e=>e.phase==='pulse'&&e.kind==='boon-link-tide');
      expect(pulses).toHaveLength(linked?2:0);
      if(linked){
        expect(pulses[1].time-pulses[0].time).toBeCloseTo(.31,1);
        expect(pulses[0].x).toBe(pulses[1].x);
        expect(f.hits('boon-link-tide').some(e=>e.targetId==='mob1'&&e.data?.secondary)).toBe(true);
      }
      expect(f.sim.enemies[2].hp).toBe(5000);
      expect(f.sim.snapshot.zones.filter(z=>z.kind.startsWith('boon-link-'))).toHaveLength(0);
    }finally{f.dispose();}
  }
});
it('frost counters the attacker only on a catch, and fire reaches a second line on a committed heavy',()=>{
  const f=arena('guardian',['rime','ward'],true),g=arena('guardian',['cinder','star'],false,[467,630,721,1110]);
  try{
    f.lateGuard();f.tap('KeyK');f.step(44);
    expect(f.hits('boon-link-ward').map(e=>e.targetId)).toEqual(['mob0']);
    expect(f.sim.enemies[0].statuses.slow).toBeGreaterThan(0);
    g.tap('MouseHeavy');g.step(88);
    const fire=g.events.filter(e=>e.phase==='pulse'&&e.kind==='boon-link-star');
    expect(fire).toHaveLength(2);
    expect(fire[1].x!-fire[0].x!).toBe(108);
    expect(g.hits('boon-link-star').some(e=>e.targetId==='mob2')).toBe(true);
    expect(g.sim.enemies[3].hp).toBe(5000);
  }finally{f.dispose();g.dispose();}
});
it('a buffered guard cannot hold an affordable awakening behind an uncancellable part of a roll',()=>{
 const f=arena('guardian',[],false,[774]);
 try{
   f.tap('ShiftLeft');f.tap('KeyK');f.tap('KeyG');
   expect(f.starts()).toEqual(['dodge','guardian_awakening']);
   expect(f.sim.snapshot.awakening?.age).toBe(0);
 }finally{f.dispose();}
});
it('a clean dodge offers the priest a second oath only if the health payment is legal',()=>{
 for(const fraction of [.4,1]){
  const f=arena('priest',[],true);
  try{
   const p=f.sim.player;
   p.hp=Math.ceil(p.maxHp*fraction);
   f.tap('Digit2');f.lateGuard();f.tap('ShiftLeft');
   f.until(()=>f.events.some(e=>e.phase==='evade'));
   f.step(12);
   expect(f.starts()[0]).toBe('priest_rage');
   expect(f.sim.snapshot.reprise?.id).toBe(fraction===1?'priest_rage':undefined);
   const before=p.hp;
   f.tap('Digit2');f.step(23);
   expect(f.events.filter(e=>e.phase==='reprise')).toHaveLength(fraction===1?1:0);
   expect(p.hp<before).toBe(fraction===1);
  }finally{f.dispose();}
 }
});

it('the three passing cuts cross a packed front line, reach the rear and stay inside the room',()=>{
 const f=arena('assassin',[],false,[455,532,608,1080]);
 try{
  const start=f.sim.player.x;
  f.tap('Digit1');f.step(90);
  expect(f.sim.player.x-start).toBeCloseTo(205,3);
  const strikes=f.hits('assassin_flurry');
  expect(strikes.some(e=>e.targetId==='mob0')).toBe(true);
  expect(strikes.some(e=>e.targetId==='mob2')).toBe(true);
  expect(strikes.some(e=>e.targetId==='mob3')).toBe(false);
  expect(f.events.filter(e=>e.phase==='volley'&&e.moveId==='assassin_flurry')).toHaveLength(3);
 }finally{f.dispose();}
});
