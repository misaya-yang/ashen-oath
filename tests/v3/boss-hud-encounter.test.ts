import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {herlGraph} from '../../src/data/herlMoves';
import {Campaign} from '../../src/domain/Campaign';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {executionOpening,executionTarget} from '../../src/game/combat/execution';
import {bossSignal,bossWindowSeconds} from '../../src/ui/bossReadout';
import type {CombatEvent} from '../../src/shared/types';

function encounter(move:string,heroX:number,bossX:number,poise=content.bosses.rootwarden.poise){
 const player=Campaign.create('swordsman','standard',null).getLoadout();
 const definition={...content.bosses.rootwarden,poise,speed:0,
  graph:{...herlGraph,moves:herlGraph.moves.filter(m=>m.id===move)}};
 const sim=new CombatSystem({player,width:1420,difficulty:'standard',seed:19,spawn:{x:heroX,y:445},
  enemies:[{id:'chief/chief',x:bossX,y:445,pack:0,chief:true,definition}]});
 const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
 const boss=sim.enemies[0];
 const step=()=>{sim.update(1/60,input.sample());events.push(...sim.drainEvents());};
 const until=(condition:()=>boolean)=>{
  for(let i=0;i<260&&!condition();i++)step();
  expect(condition()).toBe(true);
 };
 const read=()=>{
  const cue=bossSignal(boss,{collapse:executionOpening(boss),inRange:executionTarget(sim.player,sim.enemies)===boss,
   parryHint:'K 招架 / Shift 闪避',dodgeHint:'Shift 闪避',executeHint:'E 处决'});
  return {...cue,seconds:bossWindowSeconds(boss,cue.kind)};
 };
 return {boss,input,events,step,until,read,dispose(){input.dispose();sim.dispose();}};
}

it('offers guard and dodge on a live parryable charge and stops those cues after the actual catch',()=>{
 const fight=encounter('armor_charge',155,340);
 try{
  fight.until(()=>fight.boss.action?.phase==='startup');
  expect(fight.read()).toEqual({kind:'windup',text:'朽甲冲锋',parryHint:'K 招架 / Shift 闪避',seconds:0});
  fight.until(()=>fight.boss.action!.elapsed>=.15);
  fight.input.setKey('KeyD',true);
  fight.until(()=>fight.boss.action!.elapsed>=.20);
  fight.input.setKey('KeyD',false);
  fight.until(()=>fight.boss.action!.elapsed>=.675);
  fight.input.setKey('KeyK',true);
  fight.until(()=>fight.events.some(event=>event.type==='parry'&&event.moveId==='armor_charge'));
  expect(fight.read()).toMatchObject({kind:'opening',text:'露出破绽 · 现在反击'});
  expect(fight.read().seconds).toBeGreaterThan(.3);
  expect(fight.read().parryHint).toBeUndefined();
 }finally{fight.dispose();}
});

it('offers only dodge on the real root-spike danger and clears that prompt on release',()=>{
 const fight=encounter('spike_eruption',395,620);
 try{
  fight.until(()=>fight.boss.action?.phase==='startup');
  expect(fight.read()).toEqual({kind:'danger',text:'根刺破土 · 危招 · Shift 闪避',seconds:0});
  fight.until(()=>fight.boss.action?.phase==='active');
  expect(fight.read()).toMatchObject({kind:'idle',seconds:0});
 }finally{fight.dispose();}
});

it('counts down the earned wall opening and removes it with the actual recovery',()=>{
 const fight=encounter('armor_charge',62,300);
 try{
  fight.until(()=>fight.events.some(event=>event.kind==='wall-impact'));
  expect(fight.read()).toEqual({kind:'opening',text:'撞墙跪地 · 可反击',seconds:1.2});
  for(let tick=0;tick<30;tick++)fight.step();
  expect(fight.read().seconds).toBeCloseTo(.7,4);
  fight.until(()=>fight.boss.action===null);
  expect(fight.read().seconds).toBe(0);
  expect(fight.read().kind).not.toBe('opening');
 }finally{fight.dispose();}
});

it('offers E for the full collapse including the last input frame, then restores poise',()=>{
 const fight=encounter('armor_charge',445,530,1);
 try{
  fight.input.setKey('KeyJ',true);
  fight.input.setKey('KeyJ',false);
  fight.until(()=>fight.events.some(event=>event.kind==='boss-collapse'));
  expect(fight.read()).toMatchObject({kind:'execute',text:'架势崩解 · E 处决'});
  expect(fight.read().seconds).toBeCloseTo(4.5,2);
  fight.until(()=>fight.read().seconds<1.2);
  fight.until(()=>fight.read().seconds<.02);
  expect(fight.read().kind).toBe('execute');
  expect(fight.read().seconds).toBeCloseTo(1/60,5);
  fight.step();
  expect(fight.read().kind).not.toBe('execute');
  expect(fight.read().seconds).toBe(0);
  expect(fight.boss.poise).toBe(fight.boss.maxPoise);
 }finally{fight.dispose();}
});
