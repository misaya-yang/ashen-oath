import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import type {PathId} from '../../src/data/advancedArts';
import {auxiliaryStart,freeSlot,signatureSlot} from '../../src/data/auxiliaryArts';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {painted} from '../../src/game/animation/frameModel';
import {mageClip,MAGE_HEIGHT,samplePaintedMage} from '../../src/game/animation/mageRig';
import {advancedSwordPose,curatedPose} from '../../src/game/animation/rigSheets';
import {paintedFacing,skillVaultFrame} from '../../src/game/animation/skillVaultArt';
import {emptyGuardianFrame} from '../../src/game/animation/vaultArt';
import {sampleSword,SWORD_HEIGHT} from '../../src/game/animation/weaponGeometry';
import {EMPTY_INPUT,type ActorViewState} from '../../src/shared/types';

const jobs=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'] as const;
function sample(p:ActorViewState){
  if(p.profession)return skillVaultFrame(p)??emptyGuardianFrame(p,0);
  if(p.classId==='mage')return painted(samplePaintedMage(p,mageClip(p),0),MAGE_HEIGHT);
  return painted(advancedSwordPose(p)??curatedPose('hero_sword',p.action!)??sampleSword(p,0),SWORD_HEIGHT);
}

function cast(job:PathId,slot=signatureSlot,{recast=false,distance=103,axis=0,catchBlow=false,prologue=false}={}){
  const base=job==='mage'||job==='elementalist'?'mage':'swordsman';
  const prof=job==='swordsman'||job==='mage'?undefined:job;
  const campaign=prologue?Campaign.newPrologueGame(base,'standard',null,prof):Campaign.create(base,'standard',null);
  if(!prologue&&prof)campaign.switchProfession(prof);
  const sim=new CombatSystem({player:campaign.getLoadout(),width:1800,difficulty:'standard',spawn:{x:720,y:447},
    enemies:[{id:'guard',pack:0,x:720+distance,y:447,authoredMoves:true,
      definition:{...content.enemies.ashbone,moves:[],hp:34000,poise:20000,speed:0,block:0}}]});
  const frames=[],p=sim.player;
  let repeat=false;
  try{
    for(let tick=0;tick<155;tick++){
      if(catchBlow&&tick===6)sim.hit(p,{attacker:sim.enemies[0],amount:23,move:'sweep',dir:-1,poise:8,element:'physical',parryable:true});
      const press=tick===0||recast&&!p.action&&!repeat&&frames.length>0;
      if(tick>0&&press)repeat=true;
      sim.update(1/60,{...EMPTY_INPUT,y:press?axis:0,skill:press?slot:null});
      const events=sim.drainEvents(),a=p.action;
      if(!a){
        if(frames.length&&(!recast||repeat))break;
        continue;
      }
      const cel=sample(p);
      if(!cel)throw new Error('missing '+a.id+'/'+a.phase);
      const {key,frame,emit,hand,tip,origin,scale}=cel;
      const dir=paintedFacing(p)*cel.facing;
      const release=events.find(e=>e.type==='action'&&e.kind==='signature'&&(e.phase==='finish'||e.phase==='strike'));
      const castX=p.x+(emit[0]-origin[0])*scale*dir,castZ=p.z+(origin[1]-emit[1])*scale;
      const flight=events.filter(e=>e.type==='projectile'&&e.moveId===a.id&&e.phase==='release');
      frames.push({id:a.id,cel:key+'/'+frame,t:a.elapsed,repeat,height:p.z,
        handX:(hand[0]-origin[0])*scale,tipX:(tip[0]-origin[0])*scale,tipZ:(origin[1]-tip[1])*scale,
        handZ:(origin[1]-hand[1])*scale,release:release?.data?.variant,
        error:release&&Math.hypot(Number(release.data?.fromX)-castX,Number(release.data?.fromZ)-castZ),
        offsets:flight.map(e=>Math.hypot(e.x!-castX,e.z!-castZ))});
    }
    return frames;
  }finally{sim.dispose();}
}

it.each(jobs)('%s shows a distinct fourth weapon action alongside three side arts and an unbound Y',job=>{
  const all=new Set<string>();
  for(const slot of [auxiliaryStart,auxiliaryStart+1,auxiliaryStart+2,signatureSlot,freeSlot]){
    const frames=cast(job,slot);
    const unique=new Set(frames.map(f=>f.cel));
    expect(unique.size,job+' '+slot+' '+frames[0]?.id).toBeGreaterThanOrEqual(3);
    all.add([...unique].join(' '));
    if(slot===signatureSlot)expect(frames.some(f=>!!f.release)).toBe(true);
  }
  expect(all.size).toBe(5);
});

it('each prism direction and the star well release on the visible palm',()=>{
  const releases=new Set<string>();
  for(const [job,axis] of [['mage',0],['elementalist',-1],['elementalist',0],['elementalist',1]] as const){
    const release=cast(job,signatureSlot,{axis}).find(f=>f.release)!;
    expect(release.error,job+'/'+axis).toBeCloseTo(0,5);
    releases.add(release.cel);
  }
  expect(releases.size).toBe(4);
});

it('the chain sweeps forward, folds back behind the caster and falls to the feet on the paid ticks',()=>{
  const hits=cast('priest').filter(f=>f.release);
  expect(hits).toHaveLength(3);
  expect(hits[0].tipX).toBeGreaterThan(hits[0].handX);
  expect(hits[1].tipX).toBeLessThan(hits[1].handX);
  expect(hits[2].tipZ).toBeLessThan(20);
});

it('the airborne priest tucks, lifts and unfolds into contact rather than freezing on an overhead cel',()=>{
  const frames=cast('priest',auxiliaryStart,{distance:280});
  const air=frames.filter(f=>f.height>30);
  expect(Math.max(...air.map(f=>f.height))).toBeGreaterThan(116);
  expect(new Set(air.map(f=>f.cel)).size).toBeGreaterThanOrEqual(3);
  const land=frames.find(f=>f.t>air.at(-1)!.t&&f.height===0)!;
  expect(land.tipZ).toBeLessThan(23);
});

it.each(['swordsman','guardian'] as const)('%s changes its final contact when a blow is actually caught',job=>{
  const miss=cast(job).find(f=>f.release)!;
  const guard=cast(job,signatureSlot,{catchBlow:true}).find(f=>f.release)!;
  expect(guard.cel).not.toBe(miss.cel);
  expect(guard.tipX).toBeGreaterThan(guard.handX);
});

it.each(['paladin','assassin','mage'] as const)('%s follows the first lead with a different returning gesture',job=>{
  const frames=cast(job,signatureSlot,{recast:true});
  const hits=frames.filter(f=>f.release);
  expect(hits).toHaveLength(2);
  expect(hits[1].cel).not.toBe(hits[0].cel);
  if(job==='paladin'){
    expect(Math.max(...frames.filter(f=>f.repeat).map(f=>f.height))).toBeGreaterThan(100);
    expect(hits[1].height).toBe(0);
    expect(hits[1].tipZ).toBeLessThan(15);
  }
});

it.each(['swordsman','assassin'] as const)('%s keeps both Y blades attached to the release pose',job=>{
  const shots=cast(job,freeSlot,{distance:310}).flatMap(f=>f.offsets);
  expect(shots).toHaveLength(2);
  for(const offset of shots)expect(offset).toBeCloseTo(0,5);
});

it('the free shieldbreaker thrust levels the sword before lifting, and the hammer falls at the feet',()=>{
  const sword=cast('paladin',freeSlot),hammer=cast('priest',freeSlot);
  const thrust=sword.find(f=>f.tipX-f.handX>40&&Math.abs(f.tipZ-f.handZ)<8)!;
  expect(sword.some(f=>f.t>thrust.t&&f.tipZ>f.handZ+18)).toBe(true);
  const raised=hammer.find(f=>f.tipZ>98)!;
  expect(hammer.some(f=>f.t>raised.t&&f.tipZ<19)).toBe(true);
});

it.each(jobs)('%s can perform all three new-game side arts through their complete painted phases',job=>{
  for(let n=0;n<3;n++){
    const frames=cast(job,auxiliaryStart+n,{prologue:true});
    expect(new Set(frames.map(f=>f.cel)).size,frames[0]?.id).toBeGreaterThanOrEqual(3);
  }
});
