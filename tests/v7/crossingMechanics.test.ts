import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {crossings,type CrossingSlug} from '../../src/data/crossings';
import {biomeHazardForRegion} from '../../src/data/v7ArenaMechanics';
import {currentLoadout,freshState} from '../../src/domain/progression';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {biomeInk} from '../../src/game/vfx/BiomeTellInk';
import type {Pen} from '../../src/game/vfx/BossBrush';
import {EMPTY_INPUT,type InputFrame} from '../../src/shared/types';

function room(slug:CrossingSlug,x:number,y:number,positions:[number,number][],ordinary=false){
 const map=crossings.find(v=>v.slug===slug)!;
 return new CombatSystem({
  width:1400,spawn:{x,y},difficulty:'standard',seed:77,
  crossingSlug:ordinary?undefined:slug,biomeHazard:biomeHazardForRegion(map.region),
  player:currentLoadout(freshState('swordsman','standard')),
  enemies:positions.map(([x,y],i)=>({id:'rank/'+i,x,y,pack:0,
   definition:{...content.enemies.ashbone,moves:[],hp:800,poise:120,speed:0}}))
 });
}
function advance(s:CombatSystem,n:number,input:Partial<InputFrame>={}){
 s.update(1/60,{...EMPTY_INPUT,...input});
 for(let i=1;i<n;i++)s.update(1/60,EMPTY_INPUT);
}
const cut={light:true,lightPressed:true};

it('the lit hive sends fire past the seam on a real slash, once per surge, without turning all kiln rooms into hives',()=>{
 for(const ordinary of [false,true]){
  const s=room('comb',345,414,[[435,411],[460,492],[846,495]],ordinary);
  const [lit,dry,out]=s.enemies;
  advance(s,225);
  expect(lit.statuses.burn).toBeGreaterThan(0);
  expect(dry.statuses.burn||0).toBe(0);
  advance(s,24,cut);
  advance(s,24,cut);
  expect(lit.hp).toBeLessThan(lit.maxHp);
  expect(dry.hp<dry.maxHp).toBe(!ordinary);
  expect(dry.statuses.burn>0).toBe(!ordinary);
  expect(out.hp).toBe(out.maxHp);
  expect(s.drainEvents().filter(e=>e.kind==='crossing-floor')).toHaveLength(ordinary?0:1);
  s.dispose();
 }
});

it('the bell locks to the nearest enemy, rewards a strike before the toll, then actually rings at the advertised point',()=>{
 const s=room('pendulum',150,428,[[235,428],[416,513],[855,432]]);
 const [bait,inside,outside]=s.enemies;
 advance(s,236);
 const mark=s.snapshot.biomeTell!;
 expect(mark.phase).toBe('warning');
 expect(mark.x).toBe(bait.x);
 expect(mark.y).toBe(bait.y);
 advance(s,15,cut);
 expect(inside.stagger).toBeGreaterThan(0);
 expect(outside.stagger).toBe(0);
 const poise=inside.poise;
 expect(poise).toBeLessThan(inside.maxPoise);
 expect(s.snapshot.biomeTell?.answer).toBeDefined();
 bait.x=1100;
 expect(s.snapshot.biomeTell?.x).toBe(mark.x);
 advance(s,52);
 expect(inside.poise).toBeLessThan(poise);
 expect(outside.poise).toBe(outside.maxPoise);
 expect(s.drainEvents().find(e=>e.phase==='chime')).toMatchObject({x:mark.x,y:mark.y});
 s.dispose();
});

it('the hull winch pulls a wet target across depth toward the dry player, leaving dry targets and same-bank surges alone',()=>{
 for(const dry of [true,false]){
  const s=room('keel',795,dry?491:385,[[350,402],[980,505]]);
  const [caught,clear]=s.enemies;
  advance(s,289);
  expect(caught.statuses.wet).toBeGreaterThan(0);
  expect(clear.x).toBe(980);
  expect(clear.statuses.wet||0).toBe(0);
  if(dry){
   expect(caught.x).toBeGreaterThan(520);
   expect(caught.y).toBeGreaterThan(448);
   expect(s.player.x).toBe(795);
  }else{
   expect(caught.x).toBeLessThan(350);
   expect(s.player.x).toBeLessThan(795);
  }
  s.dispose();
 }
});

it('jumping just before a gust ends still seals enemies on landing, once, near the actual landing',()=>{
 const s=room('whiteout',480,454,[[586,440],[1130,523]]);
 advance(s,348);
 expect(s.snapshot.biomeTell?.phase).toBe('live');
 advance(s,12,{jump:true});
 expect(s.player.z).toBeGreaterThan(12);
 expect(s.enemies[0].statuses.frozen||0).toBe(0);
 for(let i=0;i<60&&s.player.z>0;i++)advance(s,1);
 expect(s.player.z).toBe(0);
 expect(s.enemies[0].statuses.frozen).toBeGreaterThan(0);
 expect(s.enemies[1].statuses.frozen||0).toBe(0);
 expect(s.snapshot.biomeTell?.answer?.x).toBeCloseTo(s.player.x,1);
 advance(s,54,{jump:true});
 expect(s.drainEvents().filter(e=>e.kind==='crossing-floor')).toHaveLength(1);
 s.dispose();
});

it('the press lends its launch only to a jump above the plate on the impact beat',()=>{
 for(const [x,jump] of [[625,true],[280,true],[625,false]] as const){
  const s=room('sluice',x,428,[[750,433],[1003,441]]);
  advance(s,228);
  expect(s.snapshot.biomeTell?.phase).toBe('warning');
  advance(s,19,{jump});
  expect(s.enemies[0].z>0).toBe(jump&&x===625);
  expect(s.enemies[1].z).toBe(0);
  expect(s.player.hp<s.player.maxHp).toBe(!jump);
  s.dispose();
 }
});

it('the whole reduced-flash jump prompt is actionable on both its first and last displayed frame',()=>{
 const press=()=>room('sluice',625,428,[[750,433]]);
 const replay=press(),visible:number[]=[];
 const pen=new Proxy({},{get:()=>()=>pen}) as Pen;
 for(let frame=1;frame<244;frame++){
  advance(replay,1);
  const tell=replay.snapshot.biomeTell;
  if(tell&&biomeInk(pen,tell,replay.snapshot.time,700,true)?.includes('现在跳起'))visible.push(frame);
 }
 replay.dispose();
 expect(visible.length).toBeGreaterThan(20);
 for(const index of [visible[0],visible.at(-1)!]){
  const sim=press();
  advance(sim,index);
  advance(sim,246-index,{jump:true});
  expect(sim.enemies[0].z).toBeGreaterThan(0);
  expect(sim.player.hp).toBe(sim.player.maxHp);
  sim.dispose();
 }
});

it('the mirror rewards attacking across the stem, excluding near-side and depth misses',()=>{
 for(const [x,y,across] of [[814,448,true],[883,448,false],[814,512,false]] as const){
  const s=room('masque',x,y,[[x+90,y],[1152,437]]);
  advance(s,6);
  const partner=s.enemies[1],initial=partner.x;
  advance(s,23,cut);
  expect(s.enemies[0].hp).toBeLessThan(s.enemies[0].maxHp);
  expect(partner.x<initial-60).toBe(across);
  expect(s.drainEvents().some(e=>e.kind==='crossing-floor')).toBe(across);
  s.dispose();
 }
});

it('a final poise chip shatters an ordinary shrine exactly once and removes its protection',()=>{
 const s=room('masque',650,448,[[809,433],[1020,443]],true);
 const [target,guard]=s.enemies;
 advance(s,4);
 expect(guard.statuses.obeliskShield).toBeGreaterThan(0);
 const hit={attacker:s.player,move:'ground_1',dir:1 as const,amount:4,poise:10,knock:0,element:'sword' as const};
 for(let i=0;i<5;i++)s.hit(target,hit);
 expect(s.drainEvents().filter(e=>e.moveId==='oath_obelisk'&&e.phase==='shatter')).toHaveLength(1);
 expect(guard.stagger).toBeGreaterThan(0);
 expect(guard.statuses.obeliskShield).toBe(0);
 expect(s.snapshot.biomeTell).toBeUndefined();
 s.dispose();
});
