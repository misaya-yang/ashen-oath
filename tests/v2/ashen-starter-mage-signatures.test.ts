import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {afterAll,expect,it} from 'vitest';
import type Phaser from 'phaser';
import type {CombatEvent} from '../../src/shared/types';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {VisualReplayInput as InputController} from '../v6/support/visualReplay';
import {StarterMageSignatures} from '../../src/game/vfx/starterMageSignatures';

const raw=readFileSync(new URL('./fixtures/first-mage-path-explicit-aim.raw.json',import.meta.url));
type Edge=[number,string,boolean];
const tap=(t:number,k:string):Edge[]=>[[t,k,true],[t,k,false]];
function live(edges:Edge[],end=62,mode:'path'|'training'|'steps'='path'){
  const training=mode==='training';
  expect(createHash('sha256').update(raw).digest('hex')).toBe('ed10f9e19f1249448a6132857b24f91812f1466218b9132fc8440019501fa364');
  const c=new Campaign(JSON.parse((mode==='steps'?readFileSync(new URL('./fixtures/steps-earned-spark-relay.raw.json',import.meta.url)):raw).toString()),null);
  expect([c.state.classId,c.state.level,c.currentRoom()?.key]).toEqual(mode==='steps'?['mage',7,'steps']:['mage',1,'path']);
  // Standard Training scene, not the passive special drill or an edited save.
  const C=content.enemies,enemies=training?[
    {id:'practice-front',definition:C.ashbone,x:610,y:446,pack:0},
    {id:'practice-rear',definition:C.rootguard,x:920,y:457,pack:1},
    {id:'practice-range',definition:C.cinderbow,x:1180,y:410,pack:1}]:c.spawns();
  const s=new CombatSystem({player:c.getLoadout(training),enemies,difficulty:c.state.difficulty,
    width:training?1520:c.currentRoom()!.width||1280,training,seed:c.state.runCounter+17,spawn:{x:176,y:445}});
  if(!training&&c.checkpoint())s.restore(c.checkpoint()!);
  const i=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
  try{
    for(let t=0;t<end;t++){
      for(const [n,k,b]of edges)if(t===n)i.setKey(k,b);
      s.update(1/60,i.sample());events.push(...s.drainEvents());
    }
  }finally{i.dispose();s.dispose();}
  return events;
}
type Path={op:'fill'|'stroke';ink:number;alpha:number;pts:number[][]};
function render(source:StarterMageSignatures,time:number,effects=true,reducedFlash=false){
  const paths:Path[]=[];let pts:number[][]=[],stroke=[0,0],fill=[0,0];
  const g={
    lineStyle(_:number,col:number,a:number){stroke=[col,a];return this;},
    fillStyle(col:number,a:number){fill=[col,a];return this;},
    beginPath(){pts=[];return this;},moveTo(x:number,y:number){pts.push([x,y]);return this;},lineTo(x:number,y:number){pts.push([x,y]);return this;},
    closePath(){return this;},
    strokePath(){paths.push({op:'stroke',ink:stroke[0],alpha:stroke[1],pts:[...pts]});return this;},
    fillPath(){paths.push({op:'fill',ink:fill[0],alpha:fill[1],pts:[...pts]});return this;}
  };
  source.draw(g as unknown as Phaser.GameObjects.Graphics,{time},{effects,reducedFlash});
  return paths;
}
const shape=(events:CombatEvent[],time:number,effects=true,reduced=false)=>{
  const s=new StarterMageSignatures();s.consume(events);
  return render(s,time,effects,reduced);
};
const box=(p:Path[])=>{
  const all=p.flatMap(x=>x.pts),x=all.map(p=>p[0]),y=all.map(p=>p[1]);
  return {x:Math.min(...x),width:Math.max(...x)-Math.min(...x),y:Math.min(...y),height:Math.max(...y)-Math.min(...y)};
};
const by=(e:CombatEvent[],moveId:string)=>e.filter(v=>v.moveId===moveId&&v.actorId==='player');
const evidence:Record<string,unknown>={};

it('真新档朝空处施放，Q/E/R也分别给三瓣火、出针手部冷折、手边开叉电丝；J与空按不借用',()=>{
  const show=(k:string,id:string)=>{
    // Face the empty strip behind the born actor, not the two enemies on the right.
    const recorded=by(live([[0,'KeyA',true],...tap(0,k),[0,'KeyA',false]]),id);
    const pay=recorded.find(e=>e.type==='action'&&e.phase==='strike');
    expect(pay).toBeDefined();
    expect(recorded.some(e=>e.type==='hit'||e.phase==='arc')).toBe(false);
    const full=shape(recorded,pay!.time+.085),quiet=shape(recorded,pay!.time+.085,false,true);
    const remains=shape(recorded,pay!.time+.245);
    expect(quiet.length).toBeGreaterThan(4);
    if(id==='rime_bolt'){
      expect(recorded.find(e=>e.type==='projectile'&&e.phase==='release')).toBeDefined();
      expect(shape([pay!],pay!.time+.085,false,true)).toEqual([]);
      expect(box(full).width).toBeLessThan(18);
      expect(remains).toEqual([]);
    }else expect(remains.length).toBeGreaterThan(4);
    expect(Math.max(...quiet.map(p=>p.alpha))).toBeLessThan(.58);
    expect(box(full).width).toBeLessThan(125);expect(box(full).height).toBeLessThan(105);
    expect(shape(recorded.filter(e=>e.phase==='start'),pay!.time)).toEqual([]);
    if(id==='spark_chain')expect(shape(recorded,pay!.time+.31)).toEqual([]);
    evidence[id]={actualStrike:pay,fullBox:box(full),fullPaths:full.length,quietPaths:quiet.length,
      closedFacets:full.filter(v=>v.op==='fill').map(v=>v.pts.length)};
    return full.filter(v=>v.op==='fill').map(p=>p.pts.length);
  };
  expect(show('KeyQ','cinder_bolt')).toEqual([6,6,6]);
  expect(show('KeyE','rime_bolt')).toEqual([4,3]);
  expect(show('KeyR','spark_chain')).toEqual([]);
  const normal=by(live(tap(0,'KeyJ')),'mage_spark');
  expect(normal.some(e=>e.phase==='strike')).toBe(true);
  expect(shape(normal,normal.find(e=>e.phase==='strike')!.time+.09)).toEqual([]);
  expect(shape([],1)).toEqual([]);
});


const bite=(paths:Path[])=>paths.filter(p=>p.ink===0xeed7ff||p.ink===0xcdb0fa);
it('真实首房和训练 R 同帧打到才落两根齿；晚到溢击或实盾不借这两笔',()=>{
  const path=live(tap(0,'KeyR'),84);
  const training=live([[0,'KeyD',true],[70,'KeyD',false],...tap(81,'KeyR')],136,'training');
  for(const [events,id] of [[path,'path/mob0'],[training,'practice-front']] as const){
    const r=by(events,'spark_chain'),wire=r.find(v=>v.phase==='arc')!;
    const primary=r.find(v=>v.type==='hit'&&v.targetId===id&&!v.data?.secondary)!;
    expect([wire.targetId,wire.time,primary.amount,primary.data?.blocked]).toEqual([id,primary.time,id==='practice-front'?34:27,false]);
    const xy=[primary.x!,primary.y!-(primary.z??0)];
    for(const effects of [true,false]){
      const splinters=bite(shape(r,primary.time,effects,!effects));
      expect(splinters).toHaveLength(2);
      expect(splinters.every(l=>l.pts.some(([x,y])=>x===xy[0]&&y===xy[1]))).toBe(true);
      expect(splinters.flatMap(v=>v.pts).every(([x,y])=>Math.hypot(x-xy[0],y-xy[1])<18)).toBe(true);
    }
    expect(bite(shape([wire,...r.filter(v=>v.data?.secondary)],primary.time))).toEqual([]);
    expect(bite(shape(r,primary.time-.00005))).toEqual([]);
    expect(bite(shape(r,primary.time+.185))).toEqual([]);
  }
  const steps=by(live([[0,'KeyD',true],[0,'KeyS',true],[14,'KeyS',false],
    [149,'KeyD',false],[150,'KeyA',true],...tap(150,'KeyR'),[151,'KeyA',false]],205,'steps'),'spark_chain');
  const shield=steps.find(v=>v.type==='hit'&&v.data?.blocked&&v.targetId==='steps/mob2')!;
  const selected=steps.find(v=>v.time===shield.time&&v.phase==='arc'&&v.targetId===shield.targetId)!;
  expect([shield.amount,selected.targetId]).toEqual([8,'steps/mob2']);
  const paths=shape([selected,shield],shield.time,false,true);
  expect(paths.length).toBeGreaterThanOrEqual(4);expect(bite(paths)).toEqual([]);
});
afterAll(()=>{if(process.env.ASHEN_MAGE_SIGNATURE_PROOF)writeFileSync(process.env.ASHEN_MAGE_SIGNATURE_PROOF,JSON.stringify(evidence,null,2)+'\n');});

it('火Q只从实际弹体出口起火；手动向上下巷投射时火舌随真实速度而非目标位置',()=>{
  const arms=[['KeyW',-1],['KeyS',1]] as const;
  const measurements=arms.map(([key,aim])=>{
    const events=by(live([[0,'KeyA',true],[1,'KeyA',false],[3,key,true],...tap(3,'KeyQ'),[3,key,false]],32),'cinder_bolt');
    const strike=events.find(e=>e.type==='action'&&e.phase==='strike')!;
    const shot=events.find(e=>e.type==='projectile'&&e.phase==='release')!;
    expect(shot.data?.manualLane).toBeUndefined();
    expect([shot.dir,shot.time,Math.sign(shot.targetY!-shot.y!)]).toEqual([-1,strike.time,0]);
    expect(shape([strike],strike.time+.085)).toEqual([]);
    expect(shape([shot],shot.time-.001)).toEqual([]);
    expect(events.some(e=>e.type==='hit')).toBe(false);
    const center=[shot.x!,shot.y!-shot.z!];
    const paths=shape([shot],shot.time+.085,false,true);
    const slope=Math.max(-.46,Math.min(.46,Number(shot.data?.projectedSlope)*.58));
    const spine=paths.find(p=>p.ink===0xffd08a&&p.pts[0][0]<center[0]&&
      Math.abs(p.pts[0][1]-center[1]-slope)<.01)!;
    expect(spine.pts[0][0]).toBeCloseTo(center[0]-1,12);
    expect(spine.pts.at(-1)![0]).toBeLessThan(center[0]-60);
    // Compare relative to each actual mouth, even if key aim moves the
    // body slightly during the genuine startup.
    return {actual:shot,relativeTip:spine.pts.at(-1)![1]-center[1]};
  });
  // Both shots can slope downward from the high staff head even as their
  // ground planes diverge. Measure the received angles rather than guess.
  expect(Number(measurements[1].actual.data!.projectedSlope)-Number(measurements[0].actual.data!.projectedSlope)).toBeCloseTo(0,9);
  expect(measurements[1].relativeTip-measurements[0].relativeTip).toBeCloseTo(0,8);
  evidence.fireProjectedLaunch=measurements;
});
