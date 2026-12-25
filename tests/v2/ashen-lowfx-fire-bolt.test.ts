import {makeActorProbe} from '../v6/support/visualProbe';
import {readFileSync} from 'node:fs';
import {describe,expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {VisualReplayInput as InputController} from '../v6/support/visualReplay';
import {CombatEffects} from '../../src/game/vfx/CombatEffects';
import type {CombatSnapshot,ProjectileViewState} from '../../src/shared/types';

vi.mock('phaser',()=>({default:{BlendModes:{NORMAL:0,ADD:1},WEBGL:2}}));
vi.mock('../../src/game/animation/ActorView',()=>({actorGeometry:()=>undefined,actorHand:()=>null}));
const cinderInk=0xf29d51,depthInk=0xe6a359;
const dt=1/60,config=(effects:boolean)=>({effects,reducedFlash:true,reducedShake:true,muted:true});
function graphics(){
  const ops:Array<[string,...unknown[]]>=[];
  const g=new Proxy({},{
    get(_target,method){
      if(method==='commandBuffer')return undefined; // use the clear-each-frame probe branch, not a fabricated function with length 0
      if(method==='clear')return ()=>{ops.length=0;};
      return (...args:unknown[])=>{ops.push([String(method),...args]);return g;};
    },
  });
  return {g,ops,circles:()=>ops.filter(x=>x[0]==='fillCircle')};
}
function setup(){
  const ink=graphics(),ground=graphics(),trail=graphics(),warning=graphics(),images=new Map<object,boolean>();
  const image=()=>{
    const im={setTexture(){return im;},setActive(v:boolean){if(!v)images.delete(im);return im;},setVisible(v:boolean){images.set(im,v);return im;},
      setPosition(){return im;},setDisplaySize(){return im;},setRotation(){return im;},setOrigin(){return im;},setFlip(){return im;},
      setTint(){return im;},setBlendMode(){return im;},setDepth(){return im;},setAlpha(){return im;}};
    return im;
  };
  const explode=vi.fn();
  const renderer=Object.assign(new CombatEffects(makeActorProbe().scene,config(false)),{
    ink:ink.g,ground:ground.g,trail:trail.g,warning:warning.g,shots:new Map(),fields:new Map(),free:[],arcs:[],stamps:[],
    trapBursts:[],dashContacts:[],settings:config(false),image,emit:{preUpdate(){},killAll(){},explode}
  }) as CombatEffects;
  return {renderer,ink,ground,trail,warning,images,explode};
}
function play(){
  const raw=readFileSync(new URL('./fixtures/first-mage-path-explicit-aim.raw.json',import.meta.url),'utf8');
  const c=new Campaign(JSON.parse(raw),null),s=c.state;
  const sim=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()!.width||1280,difficulty:s.difficulty,
    spawn:{x:176,y:445},seed:s.runCounter+17});
  sim.restore(s.run!.checkpoint!);
  return sim;
}
const circles=(b:ProjectileViewState)=>{
  const p=[b.x,b.y-b.z],r=b.radius*.6;
  return [['fillCircle',...p,r],['fillCircle',...p,r*.65]];
};

function wickHeads(ops:Array<[string,...unknown[]]>,color=cinderInk){
  return ops.flatMap(([op,val],i)=>op==='fillStyle'&&val===color?[ops[i+2]]:[]);
}
function expectWick(ops:Array<[string,...unknown[]]>,b:ProjectileViewState){
  const path=wickHeads(ops),[op,x,y]=path[0];expect(path).toHaveLength(1);expect(op).toBe('moveTo');
  const a=b.rotation??Math.atan2(b.vy,b.vx);
  expect(x).toBeCloseTo(b.x+Math.cos(a)*b.radius*1.12,6);
  expect(y).toBeCloseTo(b.y-b.z+Math.sin(a)*b.radius*1.12,6);
}

describe('关闭友方技能特效后，点星是珠、灯芯火是双尾火头，都只随真实活弹',()=>{
  it.each([['KeyQ',false,'cinder_bolt'],['KeyQ',true,'cinder_bolt'],['KeyJ',false,'mage_spark']] as const)
  ('真实首房 %s 左侧 %s：只按实际飞行投影画，命中或落空同一拍清掉',(key,left,move)=>{
   const r=setup(),sim=play(),input=new InputController(new EventTarget() as Window);let last=-1,started=-1;
   const damage:number[]=[],contacts:number[]=[],alive:number[]=[];
   try{for(let t=0;t<105;t++){if(t===24){if(left)input.setKey('KeyA',true);input.setKey(key,true);input.setKey(key,false);if(left)input.setKey('KeyA',false);}
    sim.update(dt,input.sample());const f=sim.snapshot,ev=sim.drainEvents();r.renderer.consume(ev);r.renderer.sync(f,dt);
    if(ev.some(e=>e.moveId===move&&e.phase==='start'))started=t;
    const shots=f.projectiles.filter(b=>b.kind==='bolt'&&b.owner==='player'&&b.element==='fire');
    expect(shots.every(b=>b.starterFire===(key==='KeyQ'?'cinder':'spark'))).toBe(true);
    if(shots.length){alive.push(t);last=t;expect(shots).toHaveLength(1);}
    if(shots.length&&key==='KeyQ')expectWick(r.ink.ops,shots[0]);else expect(wickHeads(r.ink.ops)).toEqual([]);
    if(key==='KeyJ'&&shots.length)expect(r.ink.circles()).toEqual(expect.arrayContaining(circles(shots[0])));
    const hits=ev.filter(e=>e.type==='hit'&&e.moveId===move&&!e.data?.secondary);
    if(hits.length){expect(shots).toHaveLength(0);contacts.push(t);damage.push(...hits.map(e=>e.amount!));}
    expect(r.images.size).toBe(0);expect(r.explode).not.toHaveBeenCalled();
   }
   expect(started).toBe(24);expect(alive.length).toBeGreaterThanOrEqual(5);expect(alive).toEqual(Array.from({length:alive.length},(_,i)=>alive[0]+i));
   if(left){expect(contacts).toEqual([]);expect(damage).toEqual([]);}else{expect(contacts).toEqual([last+1]);expect(damage).toHaveLength(1);expect(damage[0]).toBeGreaterThan(12);}
   }finally{input.dispose();sim.dispose();}
  });
  it.each([['KeyJ',false,'spark'],['KeyQ',false,'cinder'],['KeyQ',true,'cinder']] as const)
  ('真首房 %s 斜线 %s：全效果与减效共用实际弹头，原手瞄仍独立',(key,axis,tag)=>{
   const sim=play(),input=new InputController(new EventTarget() as Window),full=setup(),low=setup();full.renderer.configure(config(true));let seen=0,hits=0,last=-1;
   try{for(let t=0;t<150;t++){if(axis&&t===0){input.setKey('KeyD',true);input.setKey('KeyW',true);}if(axis&&t===30)input.setKey('KeyW',false);if(axis&&t===48)input.setKey('KeyD',false);
    if(t===(axis?78:24)){if(axis)input.setKey('KeyS',true);input.setKey(key,true);input.setKey(key,false);if(axis)input.setKey('KeyS',false);}
    sim.update(dt,input.sample());const f=sim.snapshot,ev=sim.drainEvents();const b=f.projectiles.find(p=>p.kind==='bolt'&&p.team==='player'&&p.element==='fire');
    for(const r of [full,low]){r.renderer.consume(ev);r.renderer.sync(f,dt);if(b){expect(b.starterFire).toBe(tag);expect(!!b.manualLane).toBe(false);
      if(tag==='cinder')expectWick(r.ink.ops,b);else expect(r.ink.circles()).toEqual(expect.arrayContaining(circles(b)));}
     else expect(wickHeads(r.ink.ops)).toEqual([]);expect(wickHeads(r.ink.ops,depthInk)).toEqual([]);}
    if(b){seen++;last=t;}
    const contact=ev.filter(e=>e.type==='hit'&&e.actorId==='player'&&e.moveId===(tag==='spark'?'mage_spark':'cinder_bolt')&&!e.data?.secondary);
    if(contact.length){expect(b).toBeUndefined();expect(t).toBe(last+1);expect(contact.every(e=>e.amount!>0)).toBe(true);hits+=contact.length;}
   }expect(seen).toBeGreaterThanOrEqual(5);expect(hits).toBe(axis?0:1);
   }finally{input.dispose();sim.dispose();}
  });
  it('中途切回全效不重画低效头；关闭时原敌弹保持可见、霜针/火珠仍隐，剑波不产生火弹圆头',()=>{
    const s=setup(),sim=play();
    const snap=structuredClone(sim.snapshot),t=snap.time;
    sim.dispose();
    const shot:ProjectileViewState={id:24,team:'player',owner:'player',element:'fire',kind:'bolt',
      x:330,y:440,z:59,vx:660,vy:0,radius:10,life:.5,duration:1,dir:1,color:'#ffad72'};
    const all=(frame:number,shots:ProjectileViewState[]):CombatSnapshot=>({...snap,time:t+dt*frame,projectiles:shots});
    const control=[{...shot,id:25,kind:'enemy-bolt',owner:'foe',team:'enemy' as const},
      {...shot,id:26,element:'frost' as const},{...shot,id:27,kind:'wave',element:'sword' as const},
      {...shot,id:28,kind:'orb'}];
    s.renderer.sync(all(1,[shot,...control]),dt);
    expect(s.ink.circles()).toEqual(circles(shot));
    expect([...s.images.values()]).toEqual([true,false,false]);
    s.renderer.configure(config(true));
    s.renderer.sync(all(2,[shot,...control]),dt);
    expect(s.ink.circles()).toEqual([]);
    expect([...s.images.values()]).toEqual([true,true,true,true,true]);
    s.renderer.configure(config(false));
    s.renderer.sync(all(3,[shot,...control]),dt);
    expect(s.ink.circles()).toEqual(circles(shot));
    expect([...s.images.values()]).toEqual([true,false,false]);
    s.renderer.sync(all(4,control),dt);
    expect(s.ink.circles()).toEqual([]);
    expect(s.trail.ops).toEqual([]);
  });
});
