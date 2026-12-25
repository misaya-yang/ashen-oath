import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {VisualReplayInput as InputController} from '../v6/support/visualReplay';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {CombatEffects} from '../../src/game/vfx/CombatEffects';
import type {CombatEvent,CombatSnapshot,ProjectileViewState,VisualSettings,ZoneViewState} from '../../src/shared/types';

vi.mock('phaser',()=>({default:{}}));
vi.mock('../../src/game/animation/ActorView',()=>({actorHand:()=>null}));
const raw=readFileSync(new URL('./fixtures/first-mage-path-explicit-aim.raw.json',import.meta.url));
type Plan={advance:number;depth:number;cast:number;end:number;aim?:'KeyW'|'KeyS';jump?:number;spark?:number;omit?:true};
const dog:Plan={advance:94,depth:0,cast:111,end:270,aim:'KeyS'};
const low:VisualSettings={effects:false,reducedFlash:true,reducedShake:true,muted:false};
type Noise=readonly [from:number,to:number,seconds:number,gain:number,q?:number,pan?:number];
type Note=readonly [from:number,to:number,seconds:number,gain:number,w?:OscillatorType,delay?:number];
function play(o:Plan,settings=low){
  expect(createHash('sha256').update(raw).digest('hex')).toBe('ed10f9e19f1249448a6132857b24f91812f1466218b9132fc8440019501fa364');
  const c=new Campaign(JSON.parse(raw.toString()),null);
  expect([c.state.classId,c.state.level,c.state.difficulty,c.state.run?.dungeon,c.currentRoom()?.key]).toEqual(['mage',1,'standard','rootcourt','path']);
  expect(c.currentBook().equipped[1]).toBe('rime_bolt');
  const s=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),difficulty:c.state.difficulty,seed:c.state.runCounter+17,
    width:c.currentRoom()!.width||1280,training:false,spawn:{x:176,y:445}});
  if(c.checkpoint())s.restore(c.checkpoint()!);
  const i=new InputController(new EventTarget() as Window),events:{t:number;e:CombatEvent}[]=[],frames=[];
  const audio=new Soundscape({} as never),mix=audio as unknown as {
    ready():boolean;rustle(...x:Noise):void;note(...x:Note):void
  };
  const ready=vi.spyOn(mix,'ready').mockReturnValue(true),noise=vi.spyOn(mix,'rustle').mockImplementation(()=>{}),
    tone=vi.spyOn(mix,'note').mockImplementation(()=>{});
  const sounds=new Map<number,{f:Noise[];n:Note[]}>();
  const tap=(n:string)=>{i.setKey(n,true);i.setKey(n,false);};
  const snap=()=>{
    const h=s.enemies.find(e=>e.uid==='path/mob1')!;
    const frame=s.snapshot,wall=frame.zones.find(z=>z.kind==='ice-fence'),needle=frame.projectiles.find(b=>b.team==='player'&&b.kind==='bolt'&&b.element==='frost');
    return {x:s.player.x,y:s.player.y,z:s.player.z,mp:s.player.mana,cd:s.player.cooldowns.rime_bolt||0,
      dog:{x:h.x,y:h.y,hp:h.hp,action:h.action?.id,phase:h.action?.phase,frost:h.statuses.skillFrost||0,inv:h.invulnerable},
      wall:wall&&{...wall},needle:needle&&{...needle}};
  };
  try{
    if(o.advance)i.setKey('KeyD',true);
    if(o.depth)i.setKey(o.depth>0?'KeyS':'KeyW',true);
    for(let t=0;t<o.end&&!s.player.dead;t++){
      if(t===o.advance)i.setKey('KeyD',false);
      if(o.depth&&t===Math.abs(o.depth))i.setKey(o.depth>0?'KeyS':'KeyW',false);
      if(t===o.cast){
        if(o.aim)i.setKey(o.aim,true);
        if(!o.omit)tap('KeyE');
        if(o.aim)i.setKey(o.aim,false);
      }
      if(t===o.jump)tap('Space');if(t===o.spark)tap('KeyR');
      const pre=snap();s.update(1/60,i.sample());frames.push({pre,post:snap()});
      const batch=s.drainEvents();noise.mockClear();tone.mockClear();
      audio.consume(batch,settings,s.snapshot.player);
      if(noise.mock.calls.length||tone.mock.calls.length)sounds.set(t,{f:noise.mock.calls.slice(),n:tone.mock.calls.slice()});
      for(const e of batch){
        if(e.type==='kill'){
          const enemy=s.enemies.find(x=>x.uid===e.targetId);
          if(enemy)c.recordKill(enemy.uid,enemy.definitionId);
        }
        events.push({t,e});
      }
    }
  }finally{i.dispose();s.dispose();audio.destroy();}
  const of=(f:(e:CombatEvent)=>boolean)=>events.filter(({e})=>f(e));
  const marks=of(e=>e.kind==='ice-fence'&&e.type==='zone');
  const shots=of(e=>e.moveId==='rime_bolt'&&e.type==='projectile');
  const hit=(m:string)=>of(e=>e.moveId===m&&e.type==='hit'&&e.actorId==='player').map(({t,e})=>[t,e.targetId,e.amount,!!e.data?.secondary]);
  const hurt=of(e=>e.type==='hit'&&e.targetId==='player').filter(({t})=>t>=o.cast).map(({t,e})=>[t,e.moveId,e.amount]);
  return {events,frames,marks,shots,hit,hurt,sounds,ready:ready.mock.calls.length,
    at:(t:number)=>sounds.get(t)??{f:[],n:[]}};
}
// V3 FR4.2: directions are movement. A bound Rime Needle pays once and must not conjure the retired V2 depth-fence.
it('低阶冰针：上下移动不会造墙；未碰犬爪时敌招继续，不算冰冻或拦截',()=>{
 const a=play(dog),north=play({...dog,aim:'KeyW'}),none=play({...dog,omit:true});
 for(const r of [a,north]){expect(r.frames.slice(0,111)).toEqual(none.frames.slice(0,111));expect(r.shots.map(v=>v.t)).toEqual([116]);
 expect(r.marks).toEqual([]);expect(r.hit('rime_bolt')).toEqual([]);expect(r.hurt[0]).toEqual([146,'thornhound-0',18]);
 expect(r.frames[111].pre.mp-r.frames[111].post.mp).toBeCloseTo(11,8);expect(r.frames[111].post.cd).toBeCloseTo(3.3,8);}
 expect(none.shots).toEqual([]);expect(none.frames[111].post.mp).toBe(100);
});
it('实进第一战先消耗一次，冰针穿过两个不同敌人；跳起施法不会暗造地面墙',()=>{
 const shot=play({advance:0,depth:0,cast:24,end:109}),air=play({...dog,jump:102});
 expect(shot.shots.map(v=>v.t)).toEqual([29]);
 expect(shot.hit('rime_bolt')).toEqual([[37,'path/mob0',36,false],[63,'path/mob1',36,false]]);
 expect(air.frames[111].pre.z).toBeGreaterThan(0);expect(air.shots.map(v=>v.t)).toEqual([121]);
 expect(air.frames[111].post.mp).toBe(100);expect(air.frames[121].post.mp).toBeLessThan(100);
 expect(air.marks).toEqual([]);
});
it('低特效的出手和箭轨使用同一个世界坐标：窄冰针不是旧纵深栏',()=>{
 const r=play(dog),shot=r.shots[0],b=r.frames[shot.t].post.needle!;
 expect(b).toMatchObject({element:'frost',team:'player',starterRimeNeedle:true});expect(shot.e.actorId).toBe('player');
 expect(Math.abs(b.y-shot.e.y!)).toBeLessThan(3);expect(Math.abs(b.x-shot.e.x!)).toBeLessThan(24);
 expect(r.frames[shot.t+1].post.needle!.x).toBeGreaterThan(b.x);expect(r.frames.every(f=>!f.post.wall)).toBe(true);
});
const frostVoices=[4525,1015,3485];
const tune=(a:ReturnType<typeof play>)=>[...a.sounds].flatMap(([t,v])=>v.f.filter(r=>frostVoices.includes(r[0])).map(r=>[t,r[0]]));
it('友方冰针的破空声只响在真实出手一拍；错过敌人的冰针不存在结栏或碎冰声',()=>{
 const south=play(dog),north=play({...dog,aim:'KeyW'}),none=play({...dog,omit:true}),jump=play({...dog,jump:102});
 for(const r of [south,north,jump]){expect(r.shots).toHaveLength(1);expect(tune(r)).toEqual([[r.shots[0].t,4525]]);expect(r.marks).toEqual([]);}
 expect(none.shots).toEqual([]);expect(tune(none)).toEqual([]);
});
it('晚 E 扣费后真被截停不造栏，低 FX、减闪和静音不改变任何事件',()=>{
 const o:Plan={advance:0,depth:0,cast:196,end:221,aim:'KeyS'},stopped=play(o);
 expect(stopped.events.find(({e})=>e.moveId==='rime_bolt'&&e.phase==='start')?.t).toBe(196);
 expect(stopped.frames[196].pre.mp-stopped.frames[196].post.mp).toBeCloseTo(11,8);
 expect(stopped.events.find(({e})=>e.moveId==='rime_bolt'&&e.phase==='interrupted')?.t).toBe(197);
 expect(stopped.hurt).toEqual([[197,'ashbone-0',14]]);
 expect(stopped.shots).toEqual([]);expect(stopped.marks).toEqual([]);expect(tune(stopped)).toEqual([]);
 const a=play(dog),full=play(dog,{...low,effects:true,reducedFlash:false,reducedShake:false}),mute=play(dog,{...low,muted:true});
 expect(full.events).toEqual(a.events);expect(full.sounds).toEqual(a.sounds);
 expect(mute.events).toEqual(a.events);expect(mute.sounds.size).toBe(0);expect(mute.ready).toBe(0);
});
it('与柴刀同拍真实出杖，仍能分别听见双方实际命中；静默不改变判定',()=>{
 const o={advance:0,depth:0,cast:192,end:207},r=play(o),idle=play({...o,omit:true}),lowMute=play(o,{...low,muted:true});
 const t=197;expect(r.shots[0].t).toBe(t);expect(r.hit('rime_bolt')).toEqual([[t,'path/mob0',44,false]]);
 expect(r.hurt).toEqual([[t,'ashbone-0',14]]);expect(idle.hurt).toEqual(r.hurt);expect(idle.shots).toEqual([]);
 expect(r.at(t).f.map(n=>n[0])).toEqual([4525,2920,735]);expect(r.at(t).n.map(n=>n[0])).toEqual([308,121,1850,3290,447,1613,2689]);
 expect(idle.at(t).f.map(n=>n[0])).not.toContain(4525);expect(lowMute.events).toEqual(r.events);expect(lowMute.sounds.size).toBe(0);
});
it('低效果真 E 也有窄冰针；穿过两敌继续、失活即无，只有真实冰栏占纵深',()=>{
  const firing=play({advance:0,depth:0,cast:24,end:109}),wall=play(dog),air=play({...dog,jump:102});
  expect(firing.hit('rime_bolt')).toEqual([[37,'path/mob0',36,false],[63,'path/mob1',36,false]]);
  expect(firing.frames[37].post.needle?.starterRimeNeedle).toBe(true);
  expect(firing.frames[63].post.needle?.starterRimeNeedle).toBe(true);
  const timeout=firing.frames.findIndex((f,i)=>i>63&&f.post.needle===undefined);
  expect(timeout).toBeGreaterThan(63);expect(firing.frames[timeout-1].post.needle?.life).toBeGreaterThan(0);
  expect(wall.frames.every(f=>f.post.wall===undefined)).toBe(true);
  expect(air.frames[121].post.needle?.starterRimeNeedle).toBe(true);
  expect(air.frames[121].post.wall).toBeUndefined();
  function points(shot:ProjectileViewState,effects:boolean){
    const ops:Array<[string,...number[]]>=[];
    const ink=new Proxy({},{get:(_target,op)=>(...a:number[])=>{ops.push([String(op),...a]);return ink;}});
    const images=new Set<number>();
    const render=Object.assign(Object.create(CombatEffects.prototype),{ink,settings:{effects,reducedFlash:true}}) as
      {drawShot(b:ProjectileViewState,live:Set<number>,dt:number):void};
    render.drawShot(shot,images,1/60);expect(images.size).toBe(0);
    return ops;
  }
  for(const sample of [firing.frames[29],firing.frames[40],air.frames[121]]){
    const b=sample.post.needle!;
    const low=points(b,false),full=points(b,true);
    expect(low.filter(c=>c[0]==='fillPath')).toHaveLength(2);
    expect(full.slice(0,low.length)).toEqual(low);
    const front=low.find(c=>c[0]==='moveTo')!;
    const r=b.radius*.96,a=b.rotation!;
    expect(front[1]).toBeCloseTo(b.x+r*Math.cos(a),8);
    expect(front[2]).toBeCloseTo(b.y-b.z+r*Math.sin(a),8);
    expect(points({...b,life:0},false)).toEqual([]);
  }
});
