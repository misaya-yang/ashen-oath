import {expect,it} from 'vitest';
import type Phaser from 'phaser';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {PROFESSIONS} from '../../src/data/professions';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {skillVaultFrame} from '../../src/game/animation/skillVaultArt';
import {awakeningFlash,drawAwakeningStrike} from '../../src/game/vfx/AwakeningInk';
import {EMPTY_INPUT,type CombatEvent,type ProfessionId} from '../../src/shared/types';

function cast(job:ProfessionId,second=false){
 const c=Campaign.newPrologueGame(PROFESSIONS[job].baseClass,'standard',null,job);
 if(second){
  const city=Campaign.newGame(PROFESSIONS[job].baseClass,'standard',null);
  city.state.level=30;city.switchProfession(job);city.currentBook().points=60;
  expect(city.learnProfessionSkill(job+'_ult2')).toBe(true);
  expect(city.bindProfessionSkill(job+'_ult2',4)).toBe(true);
  return sample(city);
 }
 return sample(c);
}
function sample(c:Campaign){
 const sim=new CombatSystem({player:c.getLoadout(),width:1600,difficulty:'standard',spawn:{x:610,y:441},
  enemies:[{id:'shield',pack:0,x:730,y:441,definition:{...content.enemies.ashbone,block:0,moves:[],speed:0,hp:30000,poise:30000}}]});
 const drawn:number[]=[],landing:number[]=[],strikes:CombatEvent[]=[];
 try{
  for(let i=0;i<105;i++){
   sim.update(1/60,{...EMPTY_INPUT,skill:i===0?4:null});
   const pose=skillVaultFrame(sim.player);
   for(const e of sim.drainEvents())if(e.kind==='awakening'&&(e.phase==='volley'||e.phase==='finisher')){
    expect(pose?.key).toBe('actor:discipline:'+sim.player.profession);
    expect(pose?.tip.every(Number.isFinite)).toBe(true);
    drawn.push(Number(pose!.frame));strikes.push(e);
   }
   if(strikes.length===5&&sim.snapshot.hitstop>0)landing.push(Number(pose?.frame));
  }
  return {drawn,landing,strikes};
 }finally{sim.dispose();}
}

it.each(['priest','assassin','guardian','paladin','elementalist'] as const)('%s has separate oath choreography and holds the landing cel through impact',job=>{
 const one=cast(job),two=cast(job,true);
 for(const {drawn,landing} of [one,two]){
  expect(drawn).toHaveLength(5);
  expect(new Set(drawn).size).toBeGreaterThanOrEqual(3);
  expect(landing.length).toBeGreaterThanOrEqual(14);
  expect(new Set(landing)).toEqual(new Set([drawn.at(-1)]));
 }
 expect(two.drawn).not.toEqual(one.drawn);
});

it('the two closing shield edges converge toward the bearer from both sides',()=>{
 const e=cast('guardian',true).strikes[0],centre=Number(e.data!.actorX);
 function edges(u:number){
  const xs:number[]=[];
  const pen={lineStyle(){return this;},fillStyle(){return this;},lineBetween(){return this;},
   fillTriangle(x:number){xs.push(x);return this;}} as unknown as Phaser.GameObjects.Graphics;
  drawAwakeningStrike(pen,pen,{e,role:'guardian',dir:e.dir!,color:0xf8b062,source:{x:centre,y:350},where:{x:e.x!,y:e.y!}},u,1);
  return [Math.min(...xs)-centre,Math.max(...xs)-centre];
 }
 const early=edges(.02),late=edges(.7);
 expect(early[0]).toBeLessThan(late[0]);expect(late[0]).toBeLessThan(0);
 expect(early[1]).toBeGreaterThan(late[1]);expect(late[1]).toBeGreaterThan(0);
});
it('the landing flash keeps detail in the central fight while lighting the perimeter',()=>{
 let strength=0,through=1,edge=0;
 const pen={fillStyle(_:number,a:number){strength=a;return this;},lineStyle(_:number,__:number,a:number){strength=a;return this;},
  strokeRect(x:number){if(x<=1)edge=Math.max(edge,strength);return this;},fillRect(){through*=1-strength;return this;}} as unknown as Phaser.GameObjects.Graphics;
 awakeningFlash(pen,.69);
 expect(through).toBeGreaterThan(.85);expect(edge).toBeGreaterThan(.5);
});

it('a distant sword cut is visible from the blade to the intercepted lane, respects walls, and never survives into the slam',()=>{
 const player=Campaign.newPrologueGame('swordsman','standard',null).getLoadout();
 // The same rear bow occupies the edge of the beam in a wide room and
 // before a nearer wall. Only the free side of the lane may extend.
 for(const width of [1600,1050]){
  const sim=new CombatSystem({player,width,difficulty:'standard',spawn:{x:510,y:441},
   enemies:[{id:'rear',pack:0,x:910,y:441,definition:{...content.enemies.cinderbow,block:0,moves:[],speed:0,hp:30000,poise:30000}}]});
  const events:CombatEvent[]=[];
  try{
   for(let frame=0;frame<102;frame++){
    sim.update(1/60,{...EMPTY_INPUT,skill:frame===0?4:null});
    events.push(...sim.drainEvents());
   }
   const strikes=events.filter(e=>e.kind==='awakening'&&e.phase==='volley');
   expect(strikes).toHaveLength(4);
   expect(events.some(e=>e.type==='hit'&&e.targetId==='rear'&&e.moveId==='oath_wake')).toBe(true);
   const e=strikes[0],source={x:sim.player.x+67,y:354},where={x:e.x!,y:e.y!};
   const rays:number[][]=[];
   const pen={lineStyle(){return this;},lineBetween(...xy:number[]){rays.push(xy);return this;}} as unknown as Phaser.GameObjects.Graphics;
   drawAwakeningStrike(pen,pen,{e,role:'swordsman',dir:e.dir!,color:0xffe460,source,where},0,1);
   const furthest=Math.max(...rays.map(line=>line[2]));
   expect(furthest).toBeGreaterThan(910);
   expect(furthest).toBeLessThan(width);
   expect(furthest).toBe(e.data!.swordWaveX);
   expect(rays.some(([x,y])=>x===source.x&&y===source.y)).toBe(true);
   expect(rays.some(([,,x,y])=>x===furthest&&y===441-58)).toBe(true);
   expect(events.find(hit=>hit.phase==='finisher')?.data?.swordWaveX).toBeUndefined();
  }finally{sim.dispose();}
 }
});
