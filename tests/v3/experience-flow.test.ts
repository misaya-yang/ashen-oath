import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent,type VisualSettings} from '../../src/shared/types';
import {mergeableDamage,type DamageNumberValue} from '../../src/game/vfx/damageNumberModel';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {WAVE_REST_SECONDS} from '../../src/game/combat/encounterFlow';

const STEP=1/60;
const tap=(input:InputController,key='KeyJ')=>{input.setKey(key,true);input.setKey(key,false);};

it('a cleared wave breathes, previews the exact arrival feet, and blocks AI during materialization',()=>{
 const c=Campaign.create('swordsman','standard',null),input=new InputController(new EventTarget() as Window);
 const base={...content.enemies.ashbone,speed:0,moves:[]};
 const sim=new CombatSystem({player:c.getLoadout(),width:1280,difficulty:'standard',waves:true,spawn:{x:400,y:445},enemies:[
  {id:'first',definition:{...base,hp:22},x:480,y:445,pack:0},
  {id:'second',definition:{...base,hp:200},x:535,y:472,pack:1},
  {id:'third',definition:{...base,hp:200},x:590,y:420,pack:2},
 ]});
 try{
  tap(input);let killed=false,entered:CombatEvent|undefined;
  for(let tick=0;tick<30&&!killed;tick++){
   sim.update(STEP,input.sample());
   killed=sim.drainEvents().some(e=>e.type==='kill'&&e.targetId==='first');
  }
  expect(killed).toBe(true);
  let encounter=sim.snapshot.encounter!;
  expect(encounter).toMatchObject({wave:1,total:3,remaining:0});
  expect(encounter.nextIn).toBeGreaterThan(.65);
  expect(encounter.arrivals).toEqual([{id:'second',x:535,y:472,tier:'grunt',elite:false}]);
  expect(sim.enemies.map(e=>e.uid)).toEqual(['first']);
  for(let tick=0;tick<12;tick++)sim.update(STEP,input.sample());
  expect(sim.enemies.map(e=>e.uid)).toEqual(['first']);
  // The wave clock skips only the actual J1 hold, then advances for every free tick.
  expect(sim.snapshot.encounter!.nextIn!).toBeCloseTo(WAVE_REST_SECONDS-10*STEP,6);
  for(let tick=0;tick<45&&sim.enemies.length===1;tick++){
   sim.update(STEP,input.sample());entered??=sim.drainEvents().find(e=>e.kind==='reinforcement'&&e.phase==='enter');
  }
  expect(entered).toMatchObject({actorId:'second',x:535,y:472});
  expect(sim.enemies.map(e=>e.uid)).toEqual(['first','second']);
  encounter=sim.snapshot.encounter!;
  expect(encounter).toMatchObject({wave:2,total:3,remaining:1,nextIn:null,arrivals:[]});
  expect(sim.enemies[1].statuses.entering).toBeGreaterThan(0);
  for(let tick=0;tick<12;tick++){
   sim.update(STEP,input.sample());sim.drainEvents();
   expect(sim.enemies[1].action).toBeNull();expect(sim.enemies[1].aiState).toBe('入场');
  }
 }finally{input.dispose();sim.dispose();}
});

it('damage merging is bounded to .20s and does not assume age-sorted targets',()=>{
 const hit=(targetId:string,amount=10):CombatEvent=>({id:1,type:'hit',time:0,actorId:'player',targetId,moveId:'oath_wake',amount});
 const values:DamageNumberValue[]=[
  {targetId:'old',moveId:'oath_wake',amount:31,age:.21},
  {targetId:'fresh',moveId:'oath_wake',amount:31,age:.08},
 ];
 expect(mergeableDamage(values,hit('old'))).toBeUndefined();
 expect(mergeableDamage(values,hit('fresh',7))).toBe(values[1]);
 expect(mergeableDamage(values,hit('other'))).toBeUndefined();
});

it('real alternating ultimate hits keep one running number per target and move without losing damage',()=>{
 const c=Campaign.create('swordsman','standard',null);c.currentBook().skills.oath_wake=1;c.currentBook().equipped[4]='oath_wake';
 const input=new InputController(new EventTarget() as Window);
 const sim=new CombatSystem({player:c.getLoadout(),width:1280,difficulty:'standard',spawn:{x:285,y:447},enemies:[
  {id:'guard',definition:{...content.enemies.rootguard,hp:1800,speed:0,moves:[]},x:405,y:447,pack:0},
  {id:'bow',definition:{...content.enemies.cinderbow,hp:1800,speed:0,moves:[]},x:685,y:447,pack:0},
 ]});
 const values:DamageNumberValue[]=[];let sourceTotal=0,sourceHits=0;
 try{
  input.setKey('KeyG',true);
  for(let tick=0;tick<104;tick++){
   if(tick===1)input.setKey('KeyG',false);
   sim.update(STEP,input.sample());
   for(const value of values)value.age+=STEP;
   for(const event of sim.drainEvents()){
    if(event.type!=='hit'||event.actorId!=='player'||!event.targetId)continue;
    sourceHits++;sourceTotal+=event.amount!;
    const existing=mergeableDamage(values,event);
    if(existing){existing.amount+=event.amount!;existing.age=0;}
    else values.push({targetId:event.targetId,moveId:event.moveId!,amount:event.amount!,age:0});
   }
  }
 }finally{input.dispose();sim.dispose();}
 expect(sourceHits).toBe(10);
 expect(values).toHaveLength(4);
 expect(values.filter(v=>v.moveId==='oath_wake')).toHaveLength(2);
 expect(values.reduce((sum,v)=>sum+v.amount,0)).toBe(sourceTotal);
 for(const id of ['guard','bow']){
  const actual=values.filter(v=>v.targetId===id).reduce((sum,v)=>sum+v.amount,0);
  expect(actual).toBeGreaterThan(0);
 }
});

class Param{
 value=0;targets:number[]=[];
 setValueAtTime(v:number){this.value=v;return this;}
 exponentialRampToValueAtTime(v:number){this.value=v;return this;}
 setTargetAtTime(v:number){this.value=v;this.targets.push(v);return this;}
 cancelScheduledValues(){return this;}
}
class Node{
 next:Node|null=null;gain=new Param();frequency=new Param();Q={value:0};pan=new Param();
 threshold=new Param();knee=new Param();ratio=new Param();attack=new Param();release=new Param();
 constructor(readonly kind:string){}
 connect(node:Node){this.next=node;return node;}
 disconnect(){this.next=null;}
}
class Source extends Node{
 onended?:()=>void;
 start(){return this;}stop(){return this;}
}

it('audio crests duck only music and route the real master through a gentle limiter',()=>{
 const sources:Source[]=[],gains:Node[]=[];
 const destination=new Node('output'),context={
  state:'running',sampleRate:48000,currentTime:0,destination,
  createGain:()=>{const n=new Node(gains.length===0?'master':gains.length===1?'music':'voice');gains.push(n);return n;},
  createDynamicsCompressor:()=>new Node('limiter'),
  createOscillator:()=>{const n=new Source('osc');sources.push(n);return n;},
  createBufferSource:()=>{const n=new Source('noise');sources.push(n);return n;},
  createBiquadFilter:()=>new Node('filter'),
  createBuffer:(_channels:number,length:number)=>({getChannelData:()=>new Float32Array(length)}),
 };
 const sound=new Soundscape({sound:{context,destination}} as never),settings:VisualSettings={effects:true,reducedFlash:false,reducedShake:true,muted:false};
 const chain=(source:Source)=>{const out:string[]=[];for(let n:Node|null=source;n;n=n.next)out.push(n.kind);return out;};
 try{
  sound.update(.8,false);
  expect(sources.length).toBeGreaterThan(0);
  expect(chain(sources[0])).toEqual(['osc','voice','music','master','limiter','output']);
  expect(gains[1].gain.value).toBe(.74);
  const formation:CombatEvent={id:1,type:'action',time:0,actorId:'player',moveId:'oath_wake',kind:'awakening',phase:'formation'};
  const before=sources.length;sound.consume([formation],settings,{x:285,y:447});
  expect(gains[1].gain.targets).toEqual([.36,.74]);
  // The steel intake now starts with a filtered draw and two pitched layers.
  // All three must bypass music ducking but pass through the same limiter.
  expect(sources.slice(before).map(chain)).toEqual([
    ['noise','filter','voice','master','limiter','output'],
    ['osc','voice','master','limiter','output'],
    ['osc','voice','master','limiter','output'],
  ]);
 }finally{sound.destroy();}
});
