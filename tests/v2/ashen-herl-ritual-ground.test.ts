import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import type Phaser from 'phaser';
import {expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {CombatEffects} from '../../src/game/vfx/CombatEffects';
import {herlPulseReceipt,herlRupturedRoots} from '../../src/game/vfx/herlRitualGround';
import type {CombatEvent,ZoneViewState} from '../../src/shared/types';

vi.mock('phaser',()=>({default:{BlendModes:{NORMAL:0,ADD:1},WEBGL:2}}));
vi.mock('../../src/game/animation/ActorView',()=>({actorHand:()=>undefined,actorGeometry:()=>undefined}));
const raw=readFileSync(new URL('./fixtures/first-rootcourt-chief-thorn.raw.json',import.meta.url),'utf8');
const border=0xe9a175,green=0x7ce2c6,gold=0xd4a762,wood=0x3c2720;
type Point={x:number;y:number};
const within=(p:Point,z:ZoneViewState)=>Math.hypot((p.x-z.x)/z.radius,(p.y-z.y)/z.depth);
function play(mode:'green'|'inside'|'outside'|'break',effects:boolean,dangerAssist=false){
 const c=new Campaign(JSON.parse(raw),null);
 expect(c.currentDungeon()?.id).toBe('rootcourt');expect(c.currentRoom()?.key).toBe('chief');expect(c.state.difficulty).toBe('standard');
 const sim=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()?.width||1280,
  difficulty:c.state.difficulty,seed:c.state.runCounter+17});
 sim.restore(c.checkpoint()!);
 const k=new InputController(new EventTarget() as Window),held=new Set<string>(),frames=[];
 const strokes:Array<Array<[string,...unknown[]]>>=[];
 const pen=(record=false)=>{const buf:Array<[string,...unknown[]]>=[];if(record)strokes.push(buf);
  const proxy=new Proxy({},{get:(_target,n)=>n==='commandBuffer'?undefined:n==='clear'?()=>{buf.length=0;return proxy;}: (...args:unknown[])=>{if(record)buf.push([String(n),...args]);return proxy;}});
  return proxy;
 };
 const scene={add:{graphics:()=>pen(true),particles:()=>pen(),image:()=>pen()},registry:{set(){}},
  sys:{updateList:{remove(){}},game:{renderer:{type:1}}},cameras:{main:{worldView:{left:0,top:0,right:1280,bottom:720},shake(){}}}} as unknown as Phaser.Scene;
 const fx=new CombatEffects(scene,{effects,dangerAssist,reducedFlash:true,reducedShake:true,muted:true});
 let anchor:ZoneViewState|undefined,riteStarted=false;
 try{
  for(let t=0;t<960;t++){
   // The v3+ boss graph no longer follows the obsolete v2 strike timetable.
   // Reach its actual ritual with keyboard inputs, not actor/HP/action forcing.
   const f=sim.snapshot,p=f.player,boss=f.enemies[0],want=new Set<string>();
   let aimX=p.x,aimY=p.y;
   if(!riteStarted){
    aimX=boss.x+(t%260<120?455:-455);
    aimY=381+(910+Math.floor(t/295)*63)%140;
    if(t%79<36&&Math.abs(p.x-boss.x)<160)want.add('KeyJ');
    if(t%207===19)want.add('KeyU');if(t%310===100)want.add('KeyI');
    if(p.hp<p.maxHp*.57&&t%280===45)want.add('KeyQ');
   }else{
    const node=f.enemies.find(a=>a.statuses.anchor===1&&!a.dead);
    const area=f.zones.find(z=>z.kind==='ritual-circle'&&z.radius===218);
    if(area&&node){
     aimX=node.x; const dx=(node.x-area.x)/area.radius,sign=node.y>area.y?1:-1;
     const edge=area.y+sign*area.depth*Math.sqrt(Math.max(0,1-dx*dx));
     aimY=mode==='inside'?edge-sign*4:mode==='outside'?edge+sign*4:node.y;
     if(mode==='break'){
      aimX=node.x-39;
      if(Math.abs(p.x-aimX)<7&&Math.abs(p.y-aimY)<6){
       if(p.dir!==1)want.add('KeyD');
       if(t%32===1||t%32===14)want.add('KeyJ');
       if(t%179===50)want.add('KeyU');if(t%159===17)want.add('KeyI');
      }
     }
    }
   }
   if(Math.abs(aimX-p.x)>(riteStarted?3.6:5))want.add(aimX>p.x?'KeyD':'KeyA');
   if(Math.abs(aimY-p.y)>(riteStarted?1.9:3))want.add(aimY>p.y?'KeyS':'KeyW');
   for(const old of held)if(!want.has(old)){held.delete(old);k.setKey(old,false);}
   for(const key of want)if(!held.has(key)){held.add(key);k.setKey(key,true);}
   sim.update(1/60,k.sample());const frame=sim.snapshot,e=sim.drainEvents();
   if(e.some(ev=>ev.type==='action'&&ev.phase==='windup'&&ev.moveId==='rootwarden-rite'))riteStarted=true;
   fx.consume(e);fx.sync(frame,1/60);
   const field=frame.zones.find(z=>z.kind==='ritual-circle'&&z.radius===218);
   const fake=frame.zones.find(z=>z.kind==='ritual-anchor');
   if(fake)anchor=structuredClone(fake);
   const W=strokes[3],G=strokes[0],I=strokes[2],hero=frame.player;
   frames.push({t,e,foot:{x:hero.x,y:hero.y},field:structuredClone(field),fake:!!fake,anchor,clock:frame.time,
    fullEdge:W.filter(s=>s[0]==='strokeEllipse'),warn:W.some(s=>s[0]==='lineStyle'&&s[2]===border),
    planted:G.filter(s=>s[0]==='fillStyle'&&s[1]===wood).length,
    trueGold:I.some(s=>s[0]==='lineStyle'&&s[2]===gold),
    falseGreen:W.some(s=>s[0]==='lineStyle'&&s[2]===green)});
  }
 }finally{fx.destroy();k.dispose();sim.dispose();}
 return frames;
}

it('赫尔真门：旧假绿圈内侧仍中22，真椭圆界外9u不伤；绿圈消而真金结始终存在到实际消耗',()=>{
 expect(createHash('sha256').update(raw).digest('hex')).toBe('74ac707e61b10e19edba1ea1c679110302ae379b0254ff054079e2b0bfe905b2');
 for(const effects of [false,true]){
  const f=play('green',effects),before=f[932],at=f[936],field=at.field!,anchor=at.anchor!;
  expect(before).toMatchObject({fake:true,warn:true,trueGold:true,falseGreen:false,planted:0});
  expect(anchor.safe).toBe(false);
  expect(at).toMatchObject({fake:false,trueGold:false,warn:true,planted:7});
  expect(within(at.foot,anchor)).toBeLessThan(.10);
  expect(within(at.foot,field)).toBeLessThan(1);
  expect(at.e.find(e=>e.type==='hit'&&e.moveId==='rootwarden-rite')).toMatchObject({amount:22,targetId:'player'});
  // The exact measuring ellipse is opt-in; the actual occupied ground and hit still agree without it.
  const overlay=play('green',effects,true)[936];
  expect(overlay.fullEdge).toContainEqual(['strokeEllipse',field.x,field.y,436,190]);
  expect(overlay.e).toEqual(at.e);
  const actual=at.e.find(e=>e.kind==='ritual-circle'&&e.phase==='pulse')!,event=herlPulseReceipt(actual);
  expect(herlRupturedRoots(field,event,at.clock)?.roots.every(r=>within(r.foot,field)<1)).toBe(true);
  expect(herlPulseReceipt({...actual,kind:'ritual-anchor'})).toBeUndefined();
  expect(herlPulseReceipt({...actual,moveId:'rootwarden-thorn'})).toBeUndefined();
  expect(f.every(v=>!v.falseGreen)).toBe(true);
 }
 for(const [mode,hit] of [['inside',true],['outside',false]] as const){
  const at=play(mode,false)[936];
  expect(within(at.foot,at.anchor!)).toBeLessThan(1);
  expect(within(at.foot,at.field!)<1).toBe(hit);
  expect(at.e.some(e=>e.type==='hit'&&e.moveId==='rootwarden-rite')).toBe(hit);
  expect(at.e.find(e=>e.type==='heal'&&e.moveId==='rootwarden-rite')?.amount).toBe(80);
 }
});
it('按键真破坏：中断同拍撤圈，无假破土、假回血或锁地',()=>{
 const f=play('break',true),all=f.flatMap(r=>r.e);
 expect(all.some(e=>e.text==='誓结破裂 · 反击')).toBe(true);
 expect(f[773].trueGold).toBe(true);
 expect(f[774]).toMatchObject({trueGold:false,warn:false,planted:0,falseGreen:false});
 expect(all.filter((e:CombatEvent)=>e.type==='heal'&&e.moveId==='rootwarden-rite')).toEqual([]);
 expect(f.every(v=>v.planted===0)).toBe(true);
});
