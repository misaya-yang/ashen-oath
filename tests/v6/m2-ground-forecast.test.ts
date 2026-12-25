import {describe,it,expect} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {actorBase} from '../../src/game/combat/model';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {EMPTY_INPUT,type ZoneViewState,type CombatSnapshot,type CombatEvent,type ProjectileViewState} from '../../src/shared/types';
import {DANGER_LAST,forecasts,HOSTILE_FORECAST_DEPTH} from '../../src/game/vfx/warningForecast';
import {rect,ellipse,layers,subtract,area,contains,ritualLineOutline} from '../../src/game/vfx/forecastFootprint';
import {drawForecast} from '../../src/game/vfx/forecastInk';
import type Phaser from 'phaser';

const p=actorBase('player',600,440),foe=actorBase('monk',680,440);foe.team='enemy';p.team='player';p.dir=1;foe.dir=-1;
const disk:ZoneViewState={id:1,team:'enemy',kind:'ritual-circle',owner:foe.uid,element:'arcane',x:p.x,y:p.y,radius:90,depth:55,width:180,dir:-1,progress:0,active:false,color:'#ffdf8a',duration:1.3,life:.65,delay:.15,warningContact:'danger'};
const scene=(zones:ZoneViewState[]=[disk]):CombatSnapshot=>({width:1280,time:10,player:{...p},enemies:[{...foe}],zones,projectiles:[],combo:0,comboDamage:0,guardLead:.24} as unknown as CombatSnapshot);
const z=(changed:Partial<ZoneViewState>={})=>({...disk,...changed});
const percent=(q:number,patch:Partial<ZoneViewState>={})=>z({duration:1.25,delay:1-q,life:1.25-q,...patch});
const first=(s:CombatSnapshot)=>forecasts(s)[0];

describe('V6 双层地面预警：用真实底图、击中语义和时钟，不借用颜色和渲染时钟',()=>{
 it('the outline remains fixed; a disk expands at .25 and .75 of its radius, not inverse or squared time',()=>{
  const frames=[.25,.75].map(t=>first(scene([percent(t)])));expect(frames[0].shape.edge).toEqual(frames[1].shape.edge);
  expect(frames.map(v=>v.progress)).toEqual([.25,.75]);
  expect(frames.map(v=>layers(v.shape,v.progress).front[0].x-p.x)).toEqual([22.5,67.5]);
  expect(first(scene([percent(.75)])).cue).toBe('prepare');
 });
 it('directional corridor fills from its actual committed end, not screen left or the new hero position',()=>{
  const s=scene([percent(.25,{kind:'tell-melee',x:750,dir:-1,width:160,targetX:570,warningContact:'guard'})]);
  const before=first(s),band=layers(before.shape,before.progress),min=Math.min(...before.shape.edge.map(a=>a.x)),max=Math.max(...before.shape.edge.map(a=>a.x));
  expect(band.front.map(a=>a.x)).toEqual([max-.25*(max-min),max-.25*(max-min)]);
  s.player.x+=110;expect(first(s).shape.edge).toEqual(before.shape.edge);
 });
 it('180ms inclusive dangerous contact has a contracting cue; the very next pre-window tick does not; harmless/authored noncontact marks do not draw',()=>{
  expect(first(scene([z({delay:DANGER_LAST+1e-5})])).cue).toBe('prepare');
  expect(first(scene([z({delay:DANGER_LAST,color:'#ffdf8a'})])).cue).toBe('danger');
  expect(first(scene([z({delay:.001})])).cue).toBe('danger');
  for(const patch of [{team:'player' as const},{safe:true},{warningContact:'none' as const},{active:true},{delay:0},{life:0}])
    expect(forecasts(scene([z(patch)]))).toHaveLength(0);
 });
 it('no gold based on a paint colour: honor online caster, real guard window, facing, occupied lane & actual invulnerability',()=>{
  const s=scene([z({warningContact:'guard',color:'#ff0000',delay:.20})]);
  expect(first(s).cue).toBe('parry');s.guardLead=.095;expect(first(s).cue).toBe('prepare');
  s.guardLead=.24;s.player.dir=-1;expect(first(s).cue).toBe('prepare');
  s.player.dir=1;s.player.invulnerable=.21;expect(first(s).cue).toBe('prepare');
  s.player.invulnerable=0;s.player.y+=70;expect(first(s).cue).toBe('prepare');
  s.enemies[0].dead=true;expect(forecasts(s)).toHaveLength(0);
 });
 it('guard height is strict at the live sample, not at keydown: a glancing descent can enter later in the same swing',()=>{
  const step=1/60;
  const s=scene([z({kind:'tell-melee',x:650,dir:-1,width:120,depth:40,delay:step,
    warningContact:'guard',warningMelee:{top:76,sweep:3.5*step}})]);
  s.player.z=76;s.player.vz=1270*step;
  // Next sample is exactly at the bite ceiling. The second sample is below it.
  expect(first(s).cue).toBe('parry');expect(first(s).due).toBeCloseTo(2*step,7);
  s.guardLead=1.5*step;expect(first(s).cue).toBe('prepare');
  s.guardLead=.24;s.zones[0].warningMelee!.sweep=.5*step;expect(first(s).cue).toBe('prepare');
  s.zones[0].warningMelee!.sweep=3.5*step;s.guardSlow={steps:3,scale:.5};
  expect(first(s).cue).toBe('parry');expect(first(s).due).toBeCloseTo(2.5*step,7);
 });
 it('honors safe eye at cue time and in the actual tessellated wash; ritual rings never fill their safe core',()=>{
  const authored=z({warningRefuges:[{x:p.x,y:p.y,radius:31,depth:22,rect:false}]});
  const s=scene([authored,z({id:2,radius:31,depth:22,safe:true,warningContact:'none'})]);
  const f=first(s);expect(f.holes).toHaveLength(1);
  const clipped=layers(f.shape,.8).surface.flatMap(poly=>subtract(poly,f.holes[0]));
  const total=clipped.reduce((sum,v)=>sum+Math.abs(area(v)),0);
  expect(total).toBeCloseTo(Math.abs(area(layers(f.shape,.8).surface[0]))-Math.abs(area(f.holes[0])),5);
  expect(clipped.some(poly=>contains(poly,p))).toBe(false);
  expect(layers(ellipse(p,80,50,.8),.25).surface.some(poly=>contains(poly,p))).toBe(false);
  s.zones[0]={...authored,warningContact:'guard'};expect(first(s).cue).toBe('prepare');
 });
 it('a mark is never a projectile parry at release across the room; air-overflight cannot claim a gold flash',()=>{
  const s=scene([z({kind:'tell-bolt',x:400,y:p.y,originZ:58,targetX:970,dir:1,radius:10,depth:32,warningContact:'guard',delay:.08,
     warningFlight:{vx:500,vy:0,vz:0,seconds:1,radius:10}})]);expect(first(s).cue).toBe('prepare');
  const b:ProjectileViewState={x:520,y:p.y,z:58,id:15,team:'enemy',owner:foe.uid,radius:10,warningContact:'guard',warningVelocityZ:0,kind:'bolt',element:'ice',vx:500,vy:0,life:.8,duration:1,dir:1,color:'#db3737'};
  s.zones=[];s.projectiles=[b];const shot=first(s);expect(shot.due).toBeCloseTo((600-19-10-520)/500,5);expect(shot.cue).toBe('parry');
  b.z=200;expect(forecasts(s)).toEqual([]);
 });
 it('geometric guards and teeth remain distinct in reduced-flash. Alarm sits over friendly fullscreen flash and labels',()=>{
  expect(HOSTILE_FORECAST_DEPTH).toBeGreaterThan(4190);
  const draw=(f:ReturnType<typeof first>,reduced:boolean)=>{const entries:unknown[][]=[];
   const pen=new Proxy({},{get:(_,prop)=>(...args:unknown[])=>{entries.push([prop,...args]);return pen;}});
   drawForecast(pen as Phaser.GameObjects.Graphics,f,reduced);return entries;};
  const s=scene(),danger=first(s);s.zones[0]={...disk,warningContact:'guard'};const gold=first(s);
  const geometry=(a:unknown[][])=>a.filter(e=>e[0]==='lineTo'||e[0]==='moveTo');
  expect(geometry(draw(danger,true))).not.toEqual(geometry(draw(gold,true)));
  expect(draw(danger,true).filter(e=>e[0]==='fillStyle').every(e=>Number(e[2])<.13)).toBe(true);
  expect(rect({x:0,y:0},10,6).edge).toHaveLength(4);expect(ritualLineOutline({x:1,y:4},{x:20,y:8},2)).toHaveLength(34);
 });
 it('vault field gate genuinely catches a guard facing away; horizontal volleys need facing, vertical volleys forbid it',()=>{
  const s=scene([]);s.player.dir=-1;
  const mark={owner:foe.uid,x:p.x,y:p.y,rx:90,ry:32,progress:.84,live:false,due:.16,element:'physical' as const};
  s.field={marks:[{...mark,kind:'gate'},{...mark,kind:'salvo'},{...mark,kind:'pincer',rx:30,ry:62},{...mark,kind:'chain',spent:true}],bonds:[],dew:[]};
  expect(forecasts(s).map(v=>v.cue)).toEqual(['parry','prepare','danger']);
 });
 it('long charges take time to arrive; a distant cell is not gold at ignition, then can still be warned during actual travel',()=>{
  const s=scene([z({kind:'tell-charge',x:400,y:440,targetX:800,targetY:440,width:400,dir:1,depth:42,warningContact:'guard',delay:.04,
    warningRush:{from:{x:400,y:440},to:{x:800,y:440},ux:1,uy:0,span:400,duration:1,halfWidth:42,lead:38}})]);
  expect(first(s).due).toBeCloseTo(.04+(200-38)/400);expect(first(s).cue).toBe('prepare');
  s.enemies[0].action={id:'charge',dir:1,phase:'active',elapsed:.70,startup:.40,active:1,hit:false} as typeof s.enemies[0]['action'];
  s.zones[0]={...s.zones[0],active:true,delay:0};expect(first(s).due).toBeCloseTo(.105);expect(first(s).cue).toBe('parry');
  s.enemies[0].action!.hit=true;expect(forecasts(s)).toEqual([]);
 });
 it('a released nova has physical travel time, respects the true crown opening; repeated field beats restart only their own fill',()=>{
  const s=scene([z({kind:'ring',x:400,y:440,radius:300,active:true,delay:0,progress:.47,duration:1,life:.53})]);
  expect(first(s).due).toBeCloseTo((200-30-.47*300)/300);expect(first(s).cue).toBe('danger');
  s.zones[0]={...s.zones[0],kind:'graph-crown',crownGapHeading:0};expect(forecasts(s)).toEqual([]);
  s.zones[0]=z({nextWarning:{due:.25,interval:.75},delay:0,active:true});expect(first(s).progress).toBeCloseTo(2/3);expect(first(s).cue).toBe('prepare');
  s.zones[0].nextWarning={due:.10,interval:.75};expect(first(s).cue).toBe('danger');s.zones[0].nextWarning=undefined;expect(forecasts(s)).toEqual([]);
 });
 it('repeated ordinary combo reads the ACTUAL future beat; no new warning after the last registered stroke',()=>{
  const s=scene([z({kind:'tell-combo',x:650,y:440,dir:-1,width:120,depth:29,active:true,delay:0,warningContact:'guard',warningBeat:{count:2,interval:.39}})]);
  s.enemies[0].action={phase:'active',startup:.4,elapsed:.69,active:.55,hit:true} as typeof s.enemies[0]['action'];
  expect(first(s).due).toBeCloseTo(.10);expect(first(s).cue).toBe('parry');
  s.enemies[0].action!.elapsed=.81;expect(forecasts(s)).toEqual([]);
 });
 it('a real unguardable enemy, even if painted gold, enters red only in the final 180ms on the authoritative clock',()=>{
  const c=Campaign.create('swordsman','standard',null),base=content.enemies.ashbone;
  const def={...base,moves:[{...base.moves[0],unparryable:true as const,color:'#ffdf8a'}]};
  const sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',width:1280,seed:18,
    spawn:{x:540,y:445},enemies:[{id:'path/mob0',definition:def,x:610,y:445,pack:0,authoredMoves:true}]});
  const logs:(CombatEvent&{tick:number})[]=[];let off=false,firstRed=-1,remaining=0;
  try{for(let i=0;i<200;i++){sim.update(1/60,EMPTY_INPUT);const f=sim.snapshot;
   const z=f.zones.find(t=>t.owner==='path/mob0'&&t.warningContact==='danger'&&t.delay>0);
   if(z){const w=forecasts(f).find(c=>c.id==='zone:'+z.id)!;if(w.cue==='danger'&&firstRed<0){firstRed=i;remaining=w.due;}
     if(w.due>DANGER_LAST+1e-7){expect(w.cue).toBe('prepare');off=true;}}
   logs.push(...sim.drainEvents().map(e=>({...e,tick:i})));if(logs.some(e=>e.type==='hit'&&e.targetId==='player'))break;
  }const wound=logs.find(e=>e.type==='hit'&&e.targetId==='player')!;
   expect(off).toBe(true);expect(firstRed).toBeGreaterThan(0);expect(remaining).toBeLessThanOrEqual(.18+.000001);
   expect((wound.tick-firstRed)/60).toBeCloseTo(remaining,1);
  }finally{sim.dispose();}
 });
 it('on a production ordinary enemy, the first highlighted frame can actually parry the same strike; refusing K takes damage',()=>{
  function run(block:boolean){
   const c=Campaign.create('swordsman','standard',null),sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',waves:true,width:1280,seed:18,
    spawn:{x:540,y:445},enemies:[{id:'path/mob0',definition:content.enemies.ashbone,x:610,y:445,pack:0}]});
   const io=new InputController(new EventTarget() as Window),log:(CombatEvent&{tick:number})[]=[];
   let armed=false,when=-1,estimated=0,firstH=sim.player.hp,remaining=0;
   try{for(let i=0;i<210;i++){
    const f=sim.snapshot,flash=forecasts(f).find(w=>w.cue==='parry');
    if(flash&&!armed){armed=true;when=i;estimated=flash.due;remaining=f.guardLead!;}
    if(block)io.setKey('KeyK',i===when);sim.update(1/60,block?io.sample():EMPTY_INPUT);log.push(...sim.drainEvents().map(e=>({...e,tick:i})));
    if(armed&&i>when+22)break;
   }return {when,estimated,remaining,log,hp:sim.player.hp,firstH};}finally{sim.dispose();io.dispose();}
  }
  const a=run(true),b=run(false);expect(a.when).toBeGreaterThan(0);expect(a.when).toBe(b.when);expect(a.estimated).toBeLessThanOrEqual(a.remaining+.000001);
  expect(a.log.some(e=>e.type==='parry')).toBe(true);expect(a.hp).toBe(a.firstH);expect(b.hp).toBeLessThan(b.firstH);
  const strike=b.log.find(e=>e.type==='hit'&&e.targetId==='player')!;expect(Math.abs((strike.tick-b.when)/60-b.estimated)).toBeLessThanOrEqual(2/60);
 });
});
