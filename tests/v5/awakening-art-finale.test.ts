import {expect,it} from 'vitest';
import type Phaser from 'phaser';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {content} from '../../src/data/content';
import type {PathId} from '../../src/data/advancedArts';
import {EMPTY_INPUT,type CombatEvent} from '../../src/shared/types';
import {drawAwakeningStrike} from '../../src/game/vfx/AwakeningInk';

function oath(job:PathId,second:boolean,steer=0,phase='finisher'){
 const base=job==='mage'||job==='elementalist'?'mage':'swordsman';
 const path=job==='mage'||job==='swordsman'?undefined:job;
 const c=second?Campaign.newGame(base,'standard',null):Campaign.newPrologueGame(base,'standard',null,path);
 if(second){
  const id=job+'_ult2';
  c.state.level=30;
  if(path)c.switchProfession(path);
  c.currentBook().points=60;
  expect(path?c.learnProfessionSkill(id):c.learn(id)).toBe(true);
  expect(path?c.bindProfessionSkill(id,4):c.equipSkill(id,4)).toBe(true);
 }
 const sim=new CombatSystem({player:c.getLoadout(),width:1740,difficulty:'standard',spawn:{x:589,y:443},seed:61,
  enemies:[{id:'foil',pack:0,x:739,y:443,definition:{...content.enemies.ashbone,hp:50000,poise:20000,moves:[],speed:0,block:0}}]});
 try{
  for(let tick=0;tick<110;tick++){
   sim.update(1/60,{...EMPTY_INPUT,skill:tick===0?4:null,y:tick>4?steer:0});
   const finish=sim.drainEvents().find(e=>e.kind==='awakening'&&e.phase===phase);
   if(finish)return finish;
  }
  throw new Error(job+' never landed');
 }finally{sim.dispose();}
}

function lines(e:CombatEvent,u:number,opacity=1){
 const ink:number[][]=[];
 let alpha=0;
 const pen={
  fillStyle(){return this;},fillCircle(){return this;},fillTriangle(){return this;},
  lineStyle(_:number,__:number,a:number){alpha=a;return this;},
  lineBetween(x:number,y:number,X:number,Y:number){ink.push([x,y,X,Y,alpha]);return this;},
 } as unknown as Phaser.GameObjects.Graphics;
 drawAwakeningStrike(pen,pen,{e,role:e.actorClass!,dir:e.dir!,color:0xffbc52,
  source:{x:Number(e.data?.actorX)+39*e.dir!,y:Number(e.data?.actorY)-62},where:{x:e.x!,y:e.y!}},u,opacity);
 return ink;
}

it.each(['guardian','priest','assassin','paladin','swordsman','mage','elementalist'] as const)(
 '%s lands an independent second oath, with moving and dimmable strokes',job=>{
  const first=oath(job,false),second=oath(job,true);
  const start=lines(second,.16),later=lines(second,.68),dim=lines(second,.16,.45);
  expect(start.flat().every(Number.isFinite)).toBe(true);
  expect(start.length).toBeGreaterThan(4);
  const geometry=(rows:number[][])=>rows.map(([x,y,X,Y])=>[X-x,Y-y]);
  expect(geometry(start)).not.toEqual(geometry(lines(first,.16)));
  expect(geometry(start)).not.toEqual(geometry(later));
  expect(dim.length).toBeGreaterThan(3);
  expect(Math.max(...dim.map(line=>line[4]))).toBeLessThan(.5);
 });

it.each(['swordsman','paladin','mage'] as const)('%s draws the entire extra lane on the contact frame',job=>{
 const strike=oath(job,true);
 const targetX=Number(strike.data?.endX),targetY=Number(strike.data?.endY);
 expect(Math.abs(targetX-strike.x!)).toBeGreaterThan(80);
 const reaches=lines(strike,0).some(([x,y,X,Y])=>
  Math.abs(x-strike.x!)<1 && Math.abs(X-targetX)<1 && Math.abs((Y-y)-(targetY-strike.y!))<1);
 expect(reaches).toBe(true);
});

it('steering the elemental finisher changes the shape, not just the colour',()=>{
 const shapes=[-1,0,1].map(steer=>lines(oath('elementalist',true,steer),.33)
  .map(([x,y,X,Y])=>[Math.round(X-x),Math.round(Y-y)]));
 expect(new Set(shapes.map(rows=>JSON.stringify(rows))).size).toBe(3);
});

it('the walls close behind the guardian while only loose chips reach the foreground',()=>{
 const e=oath('guardian',true,0,'volley');
 const backdrop:number[]=[],front:number[]=[];
 const pen=(heights:number[])=>({
  lineStyle(){return this;},fillStyle(){return this;},lineBetween(){return this;},
  fillTriangle(_:number,y:number,__:number,Y:number,___:number,h:number){
   heights.push(Math.max(y,Y,h)-Math.min(y,Y,h));return this;
  },
 }) as unknown as Phaser.GameObjects.Graphics;
 drawAwakeningStrike(pen(front),pen(backdrop),{e,role:'guardian',source:{x:e.x!,y:e.y!-64},
  dir:e.dir!,color:0xffcc56,where:{x:e.x!,y:e.y!}},.16,1);
 expect(Math.max(...backdrop)).toBeGreaterThan(105);
 expect(front.length).toBeGreaterThan(0);
 expect(Math.max(...front)).toBeLessThan(15);
});
