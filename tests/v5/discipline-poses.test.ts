import {expect,it} from 'vitest';
import type {PathId} from '../../src/data/advancedArts';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {painted} from '../../src/game/animation/frameModel';
import {mageClip,MAGE_HEIGHT,samplePaintedMage} from '../../src/game/animation/mageRig';
import {advancedSwordPose} from '../../src/game/animation/rigSheets';
import {paintedFacing,skillVaultFrame} from '../../src/game/animation/skillVaultArt';
import {SWORD_HEIGHT} from '../../src/game/animation/weaponGeometry';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type ActorViewState} from '../../src/shared/types';

function render(p:ActorViewState){
  if(p.profession)return skillVaultFrame(p);
  if(p.classId==='mage')return painted(samplePaintedMage(p,mageClip(p),0),MAGE_HEIGHT);
  const pose=advancedSwordPose(p);
  return pose&&painted(pose,SWORD_HEIGHT);
}

function play(path:PathId,slug:string,rune?:string,{boss=false,steps=1}={}){
  const id=path+'_'+slug;
  const mage=path==='mage'||path==='elementalist';
  const hero=Campaign.newGame(mage?'mage':'swordsman','standard',null);
  hero.state.level=30;
  if(path!=='mage'&&path!=='swordsman')hero.switchProfession(path);
  hero.currentBook().points=60;
  if(hero.state.profession){
    expect(hero.learnProfessionSkill(id)&&hero.bindProfessionSkill(id,0),id).toBe(true);
  }else expect(hero.learn(id)&&hero.equipSkill(id,0),id).toBe(true);
  if(rune)expect(hero.toggleSkillRune(path+'_rune_'+rune)).toBe(true);
  const sim=new CombatSystem({player:hero.getLoadout(),width:1800,difficulty:'standard',spawn:{x:420,y:443},
    enemies:[{id:'guard',pack:0,x:steps>1?1670:mage?720:510,y:443,authoredMoves:true,
      definition:{...content.enemies.ashbone,...(boss?{kind:'boss' as const,boss:true}:{}),moves:[],hp:60000,poise:30000,speed:0,block:0}}]});
  const track=[];
  try{
    for(let tick=0;tick<180;tick++){
      const repeat=tick%16===0&&tick<16*steps;
      sim.update(1/60,{...EMPTY_INPUT,skill:repeat?0:null,heldSlots:steps===1&&tick<56?1:0});
      const p=sim.player,act=p.action,events=sim.drainEvents().filter(e=>e.moveId===id);
      if(act?.id!==id){
        if(track.length&&tick>=16*(steps-1))break;
        continue;
      }
      const frame=render(p);
      if(!frame)throw new Error(id+' lacks a painted action at '+act.elapsed);
      const {origin,scale,tip,hand,emit}=frame;
      const releases=events.filter(e=>e.type==='projectile'&&e.phase==='release');
      const side=paintedFacing(p)*frame.facing;
      const x=p.x+(emit[0]-origin[0])*scale*side,z=p.z+(origin[1]-emit[1])*scale;
      track.push({cel:frame.key+'/'+frame.frame,handX:(hand[0]-origin[0])*scale,tipX:(tip[0]-origin[0])*scale,
        tipZ:(origin[1]-tip[1])*scale,handZ:(origin[1]-hand[1])*scale,foot:p.x,t:act.elapsed,
        emitZ:(origin[1]-emit[1])*scale,beat:p.statuses.swingIndex||0,z:p.z,
        weapon:p.x+(tip[0]-origin[0])*scale*side,victim:sim.snapshot.enemies[0].x,
        volley:events.some(e=>e.type==='action'&&e.phase==='volley'),
        stroke:events.some(e=>e.type==='action'&&e.phase==='strike'),
        charge:p.pose==='charge',miss:releases.map(e=>Math.hypot(e.x!-x,e.z!-z))});
    }
    return track;
  }finally{sim.dispose();}
}

it.each(['guardian','assassin','priest','paladin','elementalist','swordsman','mage'] as const)(
  '%s has four distinct, multi-pose advanced actions on the real cast clock',path=>{
    const sequences=new Set<string>();
    for(let n=1;n<=4;n++){
      const track=play(path,'adv_'+n);
      const poses=track.map(f=>f.cel).filter((cel,index)=>cel!==track[index-1]?.cel);
      expect(new Set(poses).size,path+' '+n).toBeGreaterThanOrEqual(3);
      sequences.add(poses.join(' '));
    }
    expect(sequences.size).toBe(4);
  });

it('keeps the shield in front while the feet advance, and plants the rim only on the final push',()=>{
  for(const rune of [undefined,'gate_push']){
    const track=play('guardian','adv_3',rune);
    const contacts=track.filter(f=>f.volley);
    expect(contacts).toHaveLength(rune?5:4);
    expect(new Set(contacts.map(f=>f.cel)).size).toBeGreaterThanOrEqual(4);
    expect(contacts.at(-1)!.foot-contacts[0].foot).toBeGreaterThan(70);
    expect(contacts.at(-1)!.handZ).toBeLessThan(Math.min(...contacts.slice(0,-1).map(f=>f.handZ)));
    for(const f of track){
      expect(f.tipX).toBeGreaterThan(f.handX);
      expect(f.tipZ).toBeGreaterThan(f.handZ);
      expect(f.handX).toBeGreaterThan(0);
      expect(f.emitZ).toBeLessThan(f.handZ);
      expect(f.emitZ).toBeGreaterThanOrEqual(0);
    }
  }
});

it('the shield lessons end in a downward pin and upward lift respectively',()=>{
  const pin=play('guardian','lesson_3').filter(f=>f.volley);
  const lift=play('guardian','lesson_5').filter(f=>f.volley);
  expect(pin).toHaveLength(2);
  expect(lift).toHaveLength(3);
  expect(pin[1].tipZ).toBeLessThan(pin[0].tipZ-15);
  expect(lift[2].tipZ).toBeGreaterThan(lift[1].tipZ+12);
});

it('raises the shield over both hands between the two registered floor contacts',()=>{
  const track=play('guardian','adv_2');
  const strokes=track.filter(f=>f.stroke);
  expect(strokes).toHaveLength(2);
  expect(strokes[0].cel).not.toBe(strokes[1].cel);
  const between=track.filter(f=>f.t>strokes[0].t&&f.t<strokes[1].t);
  expect(Math.max(...between.map(f=>f.handZ))).toBeGreaterThan(Math.max(...strokes.map(f=>f.handZ))+28);
});

it('settles after the single guard crush instead of miming a second throw on a boss',()=>{
  const track=play('guardian','adv_2',undefined,{boss:true});
  expect(track.filter(f=>f.stroke)).toHaveLength(1);
  const after=track.filter(f=>f.t>.25);
  expect(after.length).toBeGreaterThan(0);
  expect(Math.max(...after.map(f=>f.handZ))).toBeLessThan(100);
});

it('the twin daggers change lead hands on redirected dashes, including the extra rune step',()=>{
  const track=play('assassin','adv_3','four_step',{steps:5});
  const cuts=track.filter(f=>f.t>.081&&f.t<.095);
  expect(cuts).toHaveLength(5);
  expect(new Set(cuts.map(f=>f.cel)).size).toBeGreaterThanOrEqual(4);
  for(const cut of cuts)expect(cut.tipX).toBeGreaterThan(cut.handX);
});

it('the paladin raises the sword on the first leap and plants it on the second landing',()=>{
  const track=play('paladin','adv_4',undefined,{steps:2});
  const rise=track.find(f=>f.beat===0&&f.z>38)!;
  const landing=track.filter(f=>f.beat===1&&f.z===0).at(-1)!;
  expect(rise.tipZ).toBeGreaterThan(rise.handZ);
  expect(landing.tipZ).toBeLessThan(landing.handZ);
  expect(landing.tipZ).toBeLessThan(20);
});

it('keeps the charging shield forward while the held sword loads behind the body',()=>{
  const shield=play('guardian','adv_1'),sword=play('swordsman','adv_1');
  expect(shield.filter(f=>f.charge).at(-1)!.tipX).toBeGreaterThan(20);
  expect(sword.filter(f=>f.charge).at(-1)!.tipX).toBeLessThan(-30);
  expect(sword.find(f=>f.stroke)!.tipX).toBeGreaterThan(40);
});

it('alternates raised hammer and floor contact even on the six-beat rune',()=>{
  const track=play('priest','adv_3','frenzy');
  const strikes=track.filter(f=>f.volley);
  expect(strikes).toHaveLength(6);
  for(const f of strikes)expect(f.tipZ).toBeLessThan(22);
  for(let i=1;i<strikes.length;i++){
    const lift=track.filter(f=>f.t>strikes[i-1].t&&f.t<strikes[i].t);
    expect(Math.max(...lift.map(f=>f.tipZ)),'lift before hammer '+(i+1)).toBeGreaterThan(70);
  }
});

it('turns the censer toward the thrown enemy on the first frozen frame of the back slam',()=>{
  const blow=play('priest','adv_2').find(f=>f.stroke)!;
  expect(blow.victim).toBeLessThan(blow.foot-60);
  expect(Math.abs(blow.weapon-blow.victim)).toBeLessThan(40);
  expect(blow.tipZ).toBeLessThan(22);
});

it.each(['mage','elementalist'] as const)('%s releases each bolt at its drawn emitter',path=>{
  const offsets=play(path,'adv_1').flatMap(f=>f.miss);
  expect(offsets).toHaveLength(3);
  for(const miss of offsets)expect(miss).toBeCloseTo(0,5);
});
