import {makeActorProbe} from '../v6/support/visualProbe';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import Phaser from 'phaser';
import {expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {ActorView,actorGeometry} from '../../src/game/animation/ActorView';
import {mageReleaseSocket,MAGE_HEIGHT,phasedIndex,sparkChainLinked} from '../../src/game/animation/mageRig';
import {localSocket,rigSheets} from '../../src/game/animation/rigSheets';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {RecordedInput as InputController} from '../v6/support/replayClock';
import type {CombatEvent} from '../../src/shared/types';

vi.mock('phaser',()=>({default:{TintModes:{MULTIPLY:1,FILL:2}}}));
vi.mock('../../src/game/animation/swordTrimRaster',()=>({
  swordTrimRasterStatus:()=>({mode:'not-needed'}),bindSwordTrimRaster:()=>{},
}));

const raw=readFileSync(new URL('./fixtures/first-mage-path-explicit-aim.raw.json',import.meta.url));
const renderProbe=makeActorProbe;
type Arm='connect'|'miss'|'air'|'frost'|'j'|'q';
const expectMove=(arm:Arm)=>arm==='j'?'mage_spark':arm==='q'?'cinder_bolt':'spark_chain';
function play(arm:Arm,withoutReceipt=false) {
  expect(createHash('sha256').update(raw).digest('hex')).toBe('ed10f9e19f1249448a6132857b24f91812f1466218b9132fc8440019501fa364');
  const c=new Campaign(JSON.parse(raw.toString()),null),room=c.currentRoom()!;
  expect([c.state.classId,c.state.level,c.state.difficulty,room.key,c.state.runCounter,c.currentBook().equipped[2]])
    .toEqual(['mage',1,'standard','path',1,'spark_chain']);
  const sim=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),difficulty:'standard',width:room.width||1280,
    seed:c.state.runCounter+17,spawn:{x:176,y:445}});
  sim.restore(c.checkpoint()!);
  const k=new InputController(new EventTarget() as Window),tap=(...keys:string[])=>{
    for(const key of keys)k.setKey(key,true);for(const key of keys.reverse())k.setKey(key,false);
  };
  const probe=renderProbe(),view=new ActorView(probe.scene,sim.player),cast=arm==='frost'?35:arm==='air'?12:0;
  const track:Array<{t:number;e:CombatEvent}>=[],rows=[];
  try{
    for(let t=0;t<cast+52;t++){
      if(t===0&&arm==='air')tap('Space');
      if(arm==='frost'){
        if(t===1)k.setKey('KeyD',true);
        if(t===2)k.setKey('KeyD',false);
        if(t===0)tap('KeyI');
      }
      if(t===cast)tap(...(arm==='j'?['KeyJ']:arm==='q'?['KeyU']:arm==='miss'?['KeyA','KeyO']:['KeyO']));
      sim.update(1/60,k.sample());const p=sim.player,events=sim.drainEvents();
      track.push(...events.map(e=>({t,e})));
      view.sync(p,1/60,p,0,undefined,withoutReceipt?[]:events);
      const g=actorGeometry(probe.scene,p.uid)!;
      expect(Number.isFinite(probe.s.x)).toBe(true);expect(probe.s.y).toBe(p.y-p.z);
      expect(g.gpuTexture).toBe(g.texture);expect(g.gpuFrame).toBe(String(g.frame));
      expect(probe.s.flip).toBe(g.dir===-1);
      rows.push({t,time:sim.snapshot.time,x:p.x,y:p.y,z:p.z,dir:g.dir,phase:p.action?.phase,action:p.action?.id,
        mp:p.mana,inv:p.invulnerable,cd:p.cooldowns[expectMove(arm)]||0,elapsed:p.action?.elapsed,
        atlas:g.gpuTexture.split(':').at(-1),frame:g.frame,origin:[g.originX,g.originY],emit:g.emit,tip:g.tip});
    }
    expect(probe.count()).toBe(1);
  }finally{view.destroy();k.dispose();sim.dispose();}
  const frames=rows.filter(r=>r.action===expectMove(arm));
  const castEvents=track.filter(({e})=>e.moveId===expectMove(arm)&&e.actorId==='player');
  const arcs=castEvents.filter(({e})=>e.type==='projectile'&&e.phase==='arc');
  const release=castEvents.find(({e})=>e.type==='action'&&e.phase==='strike');
  const hits=castEvents.filter(({e})=>e.type==='hit').map(({e})=>[e.targetId,e.amount,e.data?.blocked]);
  return {frames,release,arcs,hits,track};
}
const body=(v:ReturnType<typeof play>['frames'][number])=>v.atlas+'/'+v.frame;
const stateOnly=({atlas,frame,origin,emit,tip,...st}:ReturnType<typeof play>['frames'][number])=>st;

it('paid contact render socket is the original gameplay socket exactly, not a new target range',()=>{
  const old=rigSheets.mage.chain,i=phasedIndex(old,'active',0);
  expect(mageReleaseSocket('spark_chain')).toEqual(localSocket({sheet:old,index:i,physicalZ:false},'emit',MAGE_HEIGHT));
});
it.each(['connect','frost'] as const)('standard first room: %s staff holds only after its real initial reveal and aligns arc to its paint',arm=>{
  const got=play(arm),blind=play(arm,true),{frames,release,arcs}=got;
  expect(got.track).toEqual(blind.track);
  expect(frames.map(stateOnly)).toEqual(blind.frames.map(stateOnly));
  const [first]=arcs;
  expect(first?.t).toBe(release?.t);
  const live=frames.filter(f=>f.phase==='active'),bodyAt=frames.find(f=>f.t===first.t)!;
  expect(bodyAt.phase).toBe('active');
  expect(live.every(f=>body(f)==='meteor/1')).toBe(true);
  expect(blind.frames.some(f=>f.phase==='active'&&body(f)==='meteor/0')).toBe(true);
  expect(bodyAt.emit.x).toBeCloseTo(first.e.x!,11);
  expect(bodyAt.emit.y).toBeCloseTo(first.e.y!-first.e.z!,11);
  expect(Math.abs(bodyAt.tip.x-bodyAt.emit.x)).toBeGreaterThan(40);
  expect(bodyAt.tip.y).toBeLessThan(bodyAt.emit.y-25);
  expect(new Set(frames.filter(f=>f.phase==='startup').map(body))).toEqual(new Set(['iceburst/0','meteor/0']));
  expect(frames.find(f=>f.phase==='recovery')&&body(frames.find(f=>f.phase==='recovery')!)).toBe('meteor/2');
  expect(body(frames.at(-1)!)).toBe('chain/2');
  expect(bodyAt.mp).toBeCloseTo(arm==='frost'?80.83333333333326:88,7);
  expect(first.e.targetId).toBe('path/mob0');
  if(arm==='frost'){
    expect(first.e.data?.primed).toBe(true);expect(got.hits).toContainEqual(['path/mob0',27,false]);
  }
  expect(sparkChainLinked(got.track.filter(v=>v.t===first.t).map(v=>v.e),'player')).toBe(true);
  expect(sparkChainLinked([first.e],'player')).toBeUndefined();
  expect(sparkChainLinked([release!.e,{...first.e,time:first.e.time+1/60}],'player')).toBe(false);
});
it('facing a true empty lane still pays and casts, but folds staff instead of faking a held arc',()=>{
  const got=play('miss'),t=got.release!.t,rows=got.frames.filter(f=>f.phase==='active');
  expect(got.arcs).toEqual([]);expect(got.hits).toEqual([]);
  expect(rows[0]).toMatchObject({t,dir:-1,mp:88,atlas:'meteor',frame:1});
  expect(rows[1]).toMatchObject({t:t+1,atlas:'meteor',frame:1});
  expect(rows[2]).toMatchObject({t:t+2,atlas:'meteor',frame:0});
  expect(got.frames.find(f=>f.phase==='recovery')).toMatchObject({atlas:'iceburst',frame:2});
  expect(sparkChainLinked([got.release!.e],'player')).toBe(false);
});
it('air R retains its old physical body/socket and J/Q never select the paid lightning silhouette',()=>{
  const air=play('air'),hit=air.arcs[0],f=air.frames.find(f=>f.t===hit.t)!;
  expect(air.track.some(({e})=>e.moveId==='jump'&&e.phase==='start')).toBe(true);expect(air.frames.every(r=>r.z===0)).toBe(true);
  expect(f.z).toBe(0);expect(f.atlas).toBe('meteor');expect(f.frame).toBe(1);
  expect(f.emit.x).toBeCloseTo(hit.e.x!,11);expect(f.emit.y).toBeCloseTo(hit.e.y!-hit.e.z!,11);
  const j=play('j'),q=play('q');
  expect(j.frames.find(f=>f.t===j.release?.t)).toMatchObject({atlas:'firebolt',frame:1});
  expect(j.frames.filter(f=>f.phase==='active').every(f=>f.atlas==='firebolt')).toBe(true);
  expect(q.frames.find(f=>f.t===q.release?.t)).toMatchObject({atlas:'ward',frame:1});
  expect(q.frames.filter(f=>f.phase==='active').every(f=>f.atlas!=='meteor')).toBe(true);
});
