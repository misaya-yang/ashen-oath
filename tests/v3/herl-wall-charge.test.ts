import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {herlGraph} from '../../src/data/herlMoves';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {CombatEvent} from '../../src/shared/types';

type Point={x:number;y:number};
const tick=1/60, width=1420;
const charge=herlGraph.moves.find(m=>m.id==='armor_charge')!;
// Isolate only the graph lottery; physics, charge, contact, timers and input are the ordinary encounter.
function encounter(boss:Point,hero:Point){
  const player=Campaign.create('swordsman','standard',null).getLoadout();
  const definition={...content.bosses.rootwarden,speed:0,graph:{...herlGraph,moves:[charge]}};
  return new CombatSystem({player,width,difficulty:'standard',seed:19,spawn:hero,enemies:[{
    id:'chief/chief',x:boss.x,y:boss.y,pack:0,chief:true,definition,
  }]});
}
function replay(boss:Point,hero:Point,controller?:(age:number,input:InputController)=>void){
  const sim=encounter(boss,hero),input=new InputController(new EventTarget() as Window);
  const frames=[];const events:CombatEvent[]=[];
  try{for(let i=0;i<235;i++){
    const a=sim.enemies[0];
    controller?.(a.action?.elapsed??-1,input);
    sim.update(tick,input.sample());events.push(...sim.drainEvents());
    frames.push({t:sim.snapshot.time,x:a.x,y:a.y,pose:a.pose,phase:a.action?.phase,age:a.action?.elapsed,
      active:a.action?.active,recovery:a.action?.recovery,opening:a.statuses.opening||0,collapse:a.statuses.bossCollapse||0,
      poise:a.poise,heroX:sim.player.x,heroY:sim.player.y});
  }}finally{input.dispose();sim.dispose();}
  return {frames,events};
}
const groundSpeed=(x:number,y:number)=>Math.hypot(x,y*1.6);
const contact=(events:CombatEvent[])=>events.filter(e=>e.type==='land'&&e.kind==='wall-impact');
const openings=(events:CombatEvent[])=>events.filter(e=>e.moveId==='armor_charge'&&e.phase==='opening');
const incoming=(events:CombatEvent[])=>events.filter(e=>e.moveId==='armor_charge'&&e.type==='hit'&&e.targetId==='player');

it.each([
  ['left',{x:300,y:445},{x:62,y:445},'x',40],
  ['right',{x:1120,y:445},{x:1356,y:445},'x',1380],
  ['north',{x:650,y:480},{x:735,y:345},'y',332],
  ['south',{x:570,y:432},{x:494,y:550},'y',566],
  ['corner (depth edge first)',{x:1260,y:525},{x:1350,y:561},'y',566],
  ['left at exactly full travel',{x:610,y:445},{x:410,y:445},'x',40],
] as const)('first contact with the %s wall keeps the charge speed, ray and a single non-execution opening',(_side,boss,hero,axis,edge)=>{
  const {frames,events}=replay(boss,hero);
  const mark=events.find(e=>e.moveId==='armor_charge'&&e.phase==='windup')!,crashes=contact(events);
  expect(crashes).toHaveLength(1);const crash=crashes[0];
  expect(crash[axis]).toBeCloseTo(edge);expect(openings(events)).toHaveLength(1);
  expect(openings(events)[0]).toMatchObject({time:crash.time,duration:1.2});
  const mx=mark.x!,my=mark.y!,dx=hero.x-mx,dy=hero.y-my;
  expect((crash.x!-mx)*dy-(crash.y!-my)*dx).toBeCloseTo(0,5);
  const speed=570/.72,duration=groundSpeed(crash.x!-mx,crash.y!-my)/speed;
  expect(crash.time-mark.time-.60).toBeGreaterThanOrEqual(duration-1e-6);
  expect(crash.time-mark.time-.60).toBeLessThanOrEqual(duration+tick+1e-6);
  const moving=frames.filter(f=>f.phase==='active');
  expect(moving.length).toBeGreaterThan(4);
  for(const f of moving){
    expect(groundSpeed(f.x-mx,f.y-my)).toBeCloseTo(speed*(f.age!-.60),4);
    expect((f.x-mx)*dy-(f.y-my)*dx).toBeCloseTo(0,5);
  }
  const down=frames.filter(f=>f.phase==='recovery');
  expect(down.length).toBeGreaterThan(30);
  expect(down.every(f=>f.pose==='knockdown'&&f.collapse===0&&f.poise>0&&f.x===crash.x&&f.y===crash.y)).toBe(true);
  const end=frames.find(f=>f.t>crash.time&&!f.phase)!;
  expect(end.t-crash.time).toBeCloseTo(1.2,1);
});
it.each([40,39])('against or beyond the outward rail (x=%i): no snap, active damage tick or nonfinite state',x=>{
  // Walk into the body after the boss has locked its direction: if a stray
  // attack tick survives the immediate impact this receiver would take damage.
  const {frames,events}=replay({x,y:445},{x:38,y:333},(age,input)=>input.setKey('KeyS',age>=0&&age<.58));
  const mark=events.find(e=>e.moveId==='armor_charge'&&e.phase==='windup')!,crash=contact(events)[0];
  expect(crash).toMatchObject({x,y:445});expect(contact(events)).toHaveLength(1);
  expect(crash.time-mark.time).toBeCloseTo(.60,2);
  expect(frames.some(f=>f.phase==='active')).toBe(false);
  const overlap=frames.find(f=>f.phase==='recovery')!;
  expect(Math.abs(overlap.heroX-x)).toBeLessThan(28);expect(Math.abs(overlap.heroY-445)).toBeLessThan(39);
  expect(frames.filter(f=>f.phase).every(f=>f.active===0&&Number.isFinite(f.x)&&Number.isFinite(f.y))).toBe(true);
  expect(openings(events)).toHaveLength(1);expect(incoming(events)).toHaveLength(0);
});
it('a free-field charge keeps its full travel; it can damage the target, but grants no wall kneel',()=>{
  const {frames,events}=replay({x:420,y:445},{x:700,y:445});
  expect(contact(events)).toHaveLength(0);expect(openings(events)).toHaveLength(0);
  expect(incoming(events)).toHaveLength(1);
  const rest=frames.find(f=>f.phase==='recovery')!;
  expect(rest).toMatchObject({x:990,y:445,pose:'recover',active:.72,recovery:.72,opening:0});
});
it('a recorded wall target does not crash when the real move is parried before impact',()=>{
  // Player stands on the approach ray and taps forward-facing guard just before body contact.
  const {events}=replay({x:340,y:445},{x:155,y:445},(age,input)=>{
    input.setKey('KeyD',age>=.15&&age<.20);
    input.setKey('ShiftLeft',age>=.675&&age<.74);
  });
  expect(events.some(e=>e.moveId==='armor_charge'&&e.type==='parry')).toBe(true);
  expect(contact(events)).toHaveLength(0);expect(openings(events)).toHaveLength(0);
});
