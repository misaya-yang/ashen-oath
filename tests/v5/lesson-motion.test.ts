import {expect,it} from 'vitest';
import type {PathId} from '../../src/data/advancedArts';
import {content} from '../../src/data/content';
import {lessonsFor} from '../../src/data/learnable';
import {Campaign} from '../../src/domain/Campaign';
import {painted} from '../../src/game/animation/frameModel';
import {mageClip,MAGE_HEIGHT,samplePaintedMage} from '../../src/game/animation/mageRig';
import {curatedPose} from '../../src/game/animation/rigSheets';
import {skillVaultFrame} from '../../src/game/animation/skillVaultArt';
import {sampleSword,SWORD_HEIGHT} from '../../src/game/animation/weaponGeometry';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {activeFlightPaint} from '../../src/game/vfx/paintedProjectiles';
import {EMPTY_INPUT,type ActorViewState} from '../../src/shared/types';

function shownFrame(p:ActorViewState){
  if(p.profession)return skillVaultFrame(p);
  if(p.classId==='mage')return painted(samplePaintedMage(p,mageClip(p),0),MAGE_HEIGHT);
  return painted(curatedPose('hero_sword',p.action!)??sampleSword(p,0),SWORD_HEIGHT);
}

function perform(path:PathId,id:string,distance=89){
  const c=Campaign.newGame(path==='mage'||path==='elementalist'?'mage':'swordsman','standard',null);
  c.state.level=30;
  if(path==='mage'||path==='swordsman'){
    if(!c.learn(id)||!c.equipSkill(id,0))throw new Error(id);
  }else if(!c.switchProfession(path)||!c.learnProfessionSkill(id)||!c.bindProfessionSkill(id,0))throw new Error(id);
  const target={...content.enemies.ashbone,hp:30000,speed:0,block:0,poise:5000,moves:[]};
  const sim=new CombatSystem({player:c.getLoadout(),width:1450,difficulty:'standard',spawn:{x:400,y:445},
    enemies:[{id:'guard',definition:target,x:400+distance,y:445,pack:0,authoredMoves:true}]});
  const poses=new Set<string>(),offsets:number[]=[];
  let trail:number|undefined;
  try{
    for(let tick=0;tick<145;tick++){
      sim.update(1/60,{...EMPTY_INPUT,skill:tick===0?0:null,heldSlots:tick<60?1:0});
      const p=sim.player,events=sim.drainEvents();
      if(!p.action||p.action.id!==id){
        if(poses.size)break;
        continue;
      }
      const frame=shownFrame(p);
      if(!frame)throw new Error(id+' lacks a '+p.action.phase+' pose');
      poses.add(frame.key+'/'+frame.frame);
      // Compare each launch with the painted cel on that tick, independently
      // of the combat socket lookup. A returning sword can outlive the cast.
      for(const e of events){
        if(e.type!=='projectile'||e.phase!=='release'||e.moveId!==id)continue;
        const x=p.x+(frame.emit[0]-frame.origin[0])*frame.scale*p.action.dir*frame.facing;
        const z=p.z+(frame.origin[1]-frame.emit[1])*frame.scale;
        offsets.push(Math.hypot(e.x!-x,e.z!-z));
        const flight=sim.snapshot.projectiles.find(b=>b.sourceMove===id);
        if(flight)trail=activeFlightPaint(flight)?.wakeColor;
      }
    }
    return {poses,offsets,trail};
  }finally{sim.dispose();}
}

it.each(['swordsman','mage','guardian','priest','assassin','paladin','elementalist'] as const)(
  '%s lessons move through distinct drawn poses, including grounded adaptations',path=>{
    for(const skill of lessonsFor(path)){
      const {poses}=perform(path,skill.id);
      expect(poses.size,skill.name).toBeGreaterThanOrEqual(2);
    }
  });

it('keeps all three lane releases and the delayed blade launch on the visible weapon',()=>{
  const lane=perform('elementalist','elementalist_lesson_33',240);
  const blades=perform('swordsman','swordsman_lesson_12',240);
  expect(lane.offsets).toHaveLength(3);
  expect(blades.offsets.length).toBeGreaterThan(0);
  for(const miss of [...lane.offsets,...blades.offsets])expect(miss).toBeCloseTo(0,5);
});

it('distinguishes three elements released with the same staff gesture',()=>{
  const trails=[12,23,28].map(n=>perform('elementalist','elementalist_lesson_'+n,240).trail);
  expect(trails.every(Number.isFinite)).toBe(true);
  expect(new Set(trails).size).toBe(3);
});
