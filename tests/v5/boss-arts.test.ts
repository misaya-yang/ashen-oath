import {expect,it,vi} from 'vitest';
import type Phaser from 'phaser';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {vaultBoss,VAULT_BOSSES} from '../../src/data/vaultEnemies';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent} from '../../src/shared/types';
import {BossArts} from '../../src/game/vfx/BossArts';
import type {Pen} from '../../src/game/vfx/BossBrush';

// The sim and event stream are real. A missing painted socket must still
// place an effect in world space when a sprite has not reached the screen.
vi.mock('../../src/game/animation/ActorView',()=>({actorGeometry:()=>undefined}));
const scene={} as Phaser.Scene;
function recorder(){
 const vertices:number[][]=[];
 let alpha=1;
 const g={
  fillStyle(_c:number,a:number){alpha=a;return this;},
  lineStyle(_w:number,_c:number,a:number){alpha=a;return this;},
  lineBetween(...n:number[]){vertices.push([...n,alpha]);return this;},
  fillCircle(...n:number[]){vertices.push([...n,alpha]);return this;},
  fillTriangle(...n:number[]){vertices.push([...n,alpha]);return this;}
 };
 return {vertices,pen:g as unknown as Pen};
}
const chiefs=[...Object.values(content.bosses),...VAULT_BOSSES.map(id=>vaultBoss(id,{hp:1,damage:1,speed:1}))];
function battle(definition:typeof chiefs[number]){
 return new CombatSystem({width:1490,seed:15,difficulty:'standard',spawn:{x:476,y:445},
  player:Campaign.create('swordsman','standard',null).getLoadout(),
  enemies:[{id:'chief',x:616,y:445,pack:0,definition,chief:true,authoredMoves:true}]});
}

it.each(chiefs)('$name has a moving weapon tell before a real attack, holds on freeze and clears at death',definition=>{
 const fight=battle(definition),boss=fight.enemies[0],art=new BossArts();
 const render=(power:number)=>{
  const {vertices,pen}=recorder();
  art.draw(scene,pen,pen,fight.snapshot,power);return vertices;
 };
 try{
  const events:CombatEvent[]=[];
  let first:number[][]|undefined,moving=false;
  for(let i=0;i<360;i++){
   const prev=fight.snapshot;
   fight.update(1/60,EMPTY_INPUT);
   for(const e of fight.drainEvents())if(e.actorId===boss.uid){
    art.consume(scene,e,boss,prev);
    if(e.type==='action'&&e.phase==='strike')events.push(e);
   }
   if(events.length)break;
   if(boss.action?.phase==='startup'&&boss.action.elapsed/boss.action.startup>.35){
    const ink=render(1);
    if(first&&first.some((path,i)=>path.slice(0,-1).some((value,j)=>Math.abs(value-ink[i]?.[j])>.5)))moving=true;
    if(ink.length)first??=ink;
   }
  }
  expect(moving).toBe(true);
  expect(events).toHaveLength(1);
  const strike=render(1);
  expect(strike.length).toBeGreaterThan(10);
  expect(strike.flat().every(Number.isFinite)).toBe(true);
  expect(render(1)).toEqual(strike);
  expect(Math.max(...render(.49).map(n=>n.at(-1)!))).toBeLessThan(.51);
  boss.dead=true;
  expect(render(1)).toHaveLength(0);
 }finally{fight.dispose();}
});

it('after the phase transition the first and last traces of the mantle disperse on the battle clock',()=>{
 // The twelve oaths now use BossPhaseArt (covered against real rootwarden in
 // m3-earned-phase-replay). The vault still delivers its legacy mantle to BossArts.
 const fight=battle(vaultBoss('vault-castellan',{hp:1,damage:1,speed:1})),boss=fight.enemies[0],art=new BossArts();
 try{
  boss.hp=boss.maxHp*.42;
  let raised=false;
  for(let i=0;i<140;i++){
   fight.update(1/60,EMPTY_INPUT);
   for(const e of fight.drainEvents())if(e.actorId===boss.uid&&e.type==='phase'){
    art.consume(scene,e,boss,fight.snapshot);
    raised=true;
   }
   if(raised)break;
  }
  expect(raised).toBe(true);
  const observe=(frames:number)=>{
   for(let i=0;i<frames;i++)fight.update(1/60,EMPTY_INPUT);
   const {vertices,pen}=recorder();art.draw(scene,pen,pen,fight.snapshot,1);
   return vertices;
  };
  expect(observe(26).length).toBeGreaterThan(15);
  expect(observe(53)).toHaveLength(0);
 }finally{fight.dispose();}
});

it('Herl erupts at all three recorded crossings without following a player who leaves the cracks',()=>{
 const source=content.bosses.rootwarden,graph=source.graph!;
 const fight=battle({...source,graph:{...graph,moves:graph.moves.filter(m=>m.id==='spike_eruption')}});
 const player=fight.player,art=new BossArts();
 player.x=300;
 try{
  for(let i=0;i<200;i++){
   fight.update(1/60,{...EMPTY_INPUT,x:-1});
   const frame=fight.snapshot;
   const cracks=frame.zones.filter(z=>z.kind==='graph-crack');
   if(cracks.length!==3||!cracks[0].active)continue;
   const {vertices,pen}=recorder();
   art.draw(scene,pen,pen,frame,1);
   const visible=(x:number)=>vertices.some(path=>Math.abs(path[0]-x)<.01&&Math.abs(path[1]-player.y)<.01);
   expect(new Set(cracks.map(z=>z.x)).size).toBe(3);
   for(const z of cracks)expect(visible(z.x-21)&&visible(z.x+21)).toBe(true);
   expect(visible(player.x)).toBe(false);
   return;
  }
  throw new Error('No three-crack strike observed');
 }finally{fight.dispose();}
});
