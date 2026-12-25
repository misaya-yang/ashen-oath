import {expect,it} from 'vitest';
import type Phaser from 'phaser';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {CombatCues} from '../../src/game/vfx/CombatCues';
import {drawBodyArt} from '../../src/game/vfx/bodyArtInk';

it('the prologue skate wraps the struck soldier, stays readable on low effects and releases the shell on the return hit',()=>{
 const c=Campaign.newPrologueGame('mage','standard',null,'elementalist');
 const sim=new CombatSystem({width:1640,seed:63,spawn:{x:490,y:445},difficulty:'standard',player:c.getLoadout(),
  enemies:[{id:'foot',x:621,y:445,pack:0,authoredMoves:true,definition:{
   ...content.enemies.ashbone,hp:9000,speed:0,moves:[],block:0,poise:9000}}]});
 const input=new InputController(new EventTarget() as Window);
 const lines:number[][]=[],spikes:number[][]=[];
 const pen=new Proxy({commandBuffer:lines},{get(target,key){
  if(key==='commandBuffer')return target.commandBuffer;
  return (...args:number[])=>{
   if(key==='clear')lines.length=0;
   if(key==='lineBetween')lines.push(args);
   if(key==='fillTriangle')spikes.push(args);
   return pen;
  };
 }}) as unknown as Phaser.GameObjects.Graphics;
 let x=0,y=0,visible=false;
 const bank={setVisible(active:boolean){visible=active;return bank;},
  setPosition(X:number,Y:number){x=X;y=Y;return bank;},
  setName(){return bank;},setOrigin(){return bank;},setDepth(){return bank;},setFlipX(){return bank;},
  setDisplaySize(){return bank;},setRotation(){return bank;},setAlpha(){return bank;},destroy(){visible=false;}};
 const scene={textures:{exists:()=>true},add:{graphics:()=>pen,text:()=>pen,image:()=>bank}};
 const cues=new CombatCues(scene as unknown as Phaser.Scene);
 const high={effects:true,muted:true,reducedFlash:false,reducedShake:false};
 const foe=sim.enemies[0];
 function step(count:number,key?:string){
  if(key){input.setKey(key,true);input.setKey(key,false);}
  for(let i=0;i<count;i++){
   sim.update(1/60,input.sample());
   cues.update(sim.snapshot,1/60,high);
   if(sim.player.action)drawBodyArt(pen,sim.snapshot,high);
  }
 }
 try{
  step(9,'KeyO');
  expect(foe.statuses.frozen).toBeGreaterThan(0);
  expect(visible).toBe(true);
  expect(x).toBeCloseTo(foe.x);
  expect(Math.abs(y-(foe.y-foe.z))).toBeLessThan(3);
  expect(spikes).toHaveLength(0);
  cues.update(sim.snapshot,0,{...high,effects:false,reducedFlash:true});
  expect(visible).toBe(false);
  expect(lines.some(([X])=>X<foe.x-16)&&lines.some(([X])=>X>foe.x+16)).toBe(true);
  step(14);
  expect(visible).toBe(true);
  const firstHp=foe.hp;
  input.setKey('KeyA',true);step(14,'KeyO');
  expect(foe.hp).toBeLessThan(firstHp);
  expect(foe.statuses.frozen).toBeLessThanOrEqual(0);
  expect(visible).toBe(false);
  expect(sim.drainEvents().some(e=>e.moveId==='elementalist_adv_2'&&e.type==='hit'&&e.heavy)).toBe(true);
 }finally{cues.destroy();sim.dispose();input.dispose();}
});
