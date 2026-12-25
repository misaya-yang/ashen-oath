import {expect,it} from 'vitest';
import type Phaser from 'phaser';
import {content} from '../../src/data/content';
import type {BiomeHazardKind} from '../../src/data/v7ArenaMechanics';
import {currentLoadout,freshState} from '../../src/domain/progression';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {actorBase} from '../../src/game/combat/model';
import {biomeInk} from '../../src/game/vfx/BiomeTellInk';
import {contains,type Pt} from '../../src/game/vfx/forecastFootprint';
import {drawForecast} from '../../src/game/vfx/forecastInk';
import {forecasts} from '../../src/game/vfx/warningForecast';
import {EMPTY_INPUT,type CombatSnapshot,type ZoneViewState} from '../../src/shared/types';

function recorder(){
 const strokes:Pt[][]=[],fills:Pt[][]=[];
 let current:Pt[]=[],closed=false;
 const pen=new Proxy({},{get:(_,method)=>(...args:number[])=>{
   const [x,y,X,Y]=args;
   if(method==='beginPath'){current=[];closed=false;}
   if(method==='moveTo'||method==='lineTo')current.push({x,y});
   if(method==='closePath')closed=true;
   if(method==='strokePath')strokes.push(closed?[...current,current[0]]:current);
   if(method==='lineBetween')strokes.push([{x,y},{x:X,y:Y}]);
   if(method==='fillPath')fills.push(current);
   return pen;
 }}) as Phaser.GameObjects.Graphics;
 return {pen,strokes,fills};
}
function incoming(z:Partial<ZoneViewState>){
 const p=actorBase('player',600,440),foe=actorBase('mob',690,440);
 p.team='player';p.dir=1;foe.team='enemy';foe.dir=-1;
 const zone:ZoneViewState={id:1,team:'enemy',kind:'tell-melee',owner:foe.uid,element:'physical',
    x:690,y:440,radius:80,depth:38,width:140,dir:-1,progress:0,active:false,
    color:'#ffdf8a',duration:1,life:.55,delay:.15,warningContact:'danger',...z};
 const snap={width:1280,time:5,player:p,enemies:[foe],zones:[zone],projectiles:[],guardLead:.24} as CombatSnapshot;
 return forecasts(snap)[0];
}

it.each([true,false])('red emergency stroke stays open, on the committed footprint at walls and diagonals (soft %s)',soft=>{
 const cases=[incoming({}),incoming({kind:'tell-charge',x:630,y:388,targetX:55,targetY:333,depth:63}),
  incoming({kind:'tell-bolt',x:420,y:440,targetX:890,targetY:522,boltFootprint:{x:22,y:16}})];
 expect(cases[1].shape.edge.length).toBeGreaterThan(4);
 expect(cases[2].shape.edge).toHaveLength(6);
 for(const f of cases){
  expect(f.cue).toBe('danger');
  const {pen,strokes,fills}=recorder();
  drawForecast(pen,f,soft);
  expect(strokes.length).toBeGreaterThan(4);
  expect(fills.length).toBeGreaterThan(0);
  for(const path of strokes)expect(path[0]).not.toEqual(path.at(-1));
  for(const p of [...fills,...strokes].flat())expect(contains(f.shape.edge,p),JSON.stringify(p)).toBe(true);
 }
});

it('a left-facing cut grows from the exact rear, its progress crest never outruns the committed tip',()=>{
 // Physical limits with rear contact 28 and front allowance 17 are 718..533.
 for(const q of [.25,.75,.999]){
  const {pen,strokes,fills}=recorder();
  const f=incoming({delay:1-q,life:1-q+.1,duration:1.1});
  drawForecast(pen,f,false);
  const xs=fills.at(-1)!.map(p=>p.x);
  expect(Math.max(...xs)).toBe(718);
  expect(Math.min(...xs)).toBeCloseTo(718-185*q,5);
  expect(strokes.flat().some(p=>Math.abs(p.x-533)<.001)).toBe(true);
 }
});

it('safe ground is cut from the live stroke and the fill even on a wall-to-wall rite',()=>{
 const f=incoming({kind:'ritual-line',x:40,y:440,targetX:1240,targetY:440,depth:53,
    warningRefuges:[{x:600,y:440,radius:48,depth:32,rect:true}]});
 const {pen,strokes,fills}=recorder();drawForecast(pen,f,true);
 expect(strokes.length).toBeGreaterThan(0);
 expect(fills.length).toBeGreaterThan(0);
 for(const path of fills)expect(contains(path,{x:600,y:440})).toBe(false);
 for(const path of strokes){
  const [a,b]=path;
  expect(Math.abs((a.x+b.x)/2-600)<47.99&&Math.abs((a.y+b.y)/2-440)<31.99).toBe(false);
 }
});

function room(biomeHazard:BiomeHazardKind,x:number,y:number){
 return new CombatSystem({width:1280,difficulty:'standard',seed:17,spawn:{x,y},biomeHazard,
  enemies:[{id:'sentry',pack:0,x:1100,y:480,definition:{...content.enemies.ashbone,speed:0,moves:[]}}],
  player:currentLoadout(freshState('swordsman','standard'))});
}
it.each([390,512])('kiln changes bank on actual pulses, warning precedes damage at y=%d',y=>{
 const sim=room('kiln_fire',205,y);
 const warnings:number[]=[],hits:number[]=[],sides:number[]=[];
 try{
  for(let i=0;i<475;i++){
   const previous=sim.player.hp;
   sim.update(1/60,EMPTY_INPUT);
   const mark=sim.snapshot.biomeTell;
   if(mark?.phase==='warning'&&mark.side!==sides.at(-1)){
    sides.push(mark.side);warnings.push(i);
    const {pen,strokes}=recorder();
    expect(biomeInk(pen,mark,sim.snapshot.time,640,true)).toContain(sides.length===1?'后道':'前道');
    expect(strokes.length).toBeGreaterThan(2);
   }
   if(sim.player.hp<previous)hits.push(i);
  }
  expect(sides).toEqual([-1,1]);
  expect(hits).toHaveLength(1);
  expect(hits[0]-warnings[y===390?0:1]).toBeGreaterThan(50);
  expect(hits[0]-warnings[y===390?0:1]).toBeLessThan(63);
 }finally{sim.dispose();}
});
it.each([511,512,768,769])('hammer drops at the indicated banks with no lingering false warning (foot %d)',x=>{
 const sim=room('forge_hammer',x,440);
 try{
  const prior=sim.player.hp;let seen=false;
  for(let i=0;i<270;i++){
   sim.update(1/60,EMPTY_INPUT);
   const v=sim.snapshot.biomeTell;
   if(v?.phase==='warning'){
    expect(sim.player.hp).toBe(prior);
    expect(v.x-v.extent).toBe(512);expect(v.x+v.extent).toBe(768);
    seen=true;
   }
  }
  expect(seen).toBe(true);
  expect(sim.player.hp<prior).toBe(x===512||x===768);
  expect(sim.snapshot.biomeTell).toBeUndefined();
 }finally{sim.dispose();}
});

it('turning a live rear fire into a tide grants a fresh warning window and never pushes before it',()=>{
 const sim=room('kiln_fire',205,390);
 try{
  for(let i=0;i<230;i++)sim.update(1/60,EMPTY_INPUT);
  expect(sim.snapshot.biomeTell).toMatchObject({kind:'kiln_fire',phase:'live',side:-1});
  const x=sim.player.x;
  sim['arenaMechanics'].activateHazard('tide_sluice',true);
  for(let i=0;i<205;i++)sim.update(1/60,EMPTY_INPUT);
  expect(sim.player.x).toBe(x);
  expect(sim.player.statuses.wet||0).toBe(0);
  expect(sim.snapshot.biomeTell).toMatchObject({kind:'tide_sluice',phase:'warning',side:-1});
  for(let i=0;i<48;i++)sim.update(1/60,EMPTY_INPUT);
  expect(sim.player.x).toBeLessThan(x);
  expect(sim.player.statuses.wet).toBeGreaterThan(0);
 }finally{sim.dispose();}
});
it('true Aether retires the borrowed obelisk before the first ash echo, without an invisible wall or a free stun',()=>{
 const sim=new CombatSystem({width:1280,difficulty:'standard',seed:7,player:currentLoadout(freshState('swordsman','standard')),
  bossRemix:true,trueAether:true,enemies:[{id:'chief/chief',pack:0,x:700,y:445,
    definition:{...content.bosses.ringless,moves:[]}},
    {id:'guard',pack:0,x:768,y:448,definition:content.enemies.ashbone}]});
 try{
  sim.enemies[0].phase=2;
  sim.update(1/60,EMPTY_INPUT);
  expect(sim.snapshot.trueAetherEcho?.id).toBe('kiln_fire');
  const guard=sim.enemies[1];
  guard.x=768;guard.stagger=.6;guard.vx=320;
  for(let i=0;i<6;i++)sim.update(1/60,EMPTY_INPUT);
  expect(sim.drainEvents().some(e=>e.moveId==='oath_obelisk'&&e.phase==='shatter')).toBe(false);
  expect(guard.x).toBeGreaterThan(785);
 }finally{sim.dispose();}
});
