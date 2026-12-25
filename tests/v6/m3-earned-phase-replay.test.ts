import type Phaser from 'phaser';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {describe,expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {chosenBoons} from '../../src/data/vaultBoons';
import {nightHunts} from '../../src/data/nightHunts';
import {bossPhaseCue} from '../../src/data/bossPhaseCues';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {forecasts} from '../../src/game/vfx/warningForecast';
import {BossPhaseArt} from '../../src/game/vfx/BossPhaseArt';
import {SAVE_KEY} from '../../src/save/storage';
import type {CombatEvent,VisualSettings} from '../../src/shared/types';

vi.mock('phaser',()=>({default:{TintModes:{MULTIPLY:0,FILL:1},BlendModes:{NORMAL:0,ADD:1},WEBGL:2,
 Renderer:{WebGL:{RenderNodes:{BatchHandlerQuadSingle:class{},RenderNode:class{}}}}}}));
const directory=new URL('../../design/playtest/v6/M3/',import.meta.url);
const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
type Trace={id:string;definition:string;threshold:number;source:{checkpointSha:string};crossing:{tick:number};keyChanges:[number,string[]][]};
const specs=(JSON.parse(readFileSync(new URL('baseline-prep.json',directory),'utf8')) as {scenarios:Trace[]}).scenarios;
const opts:VisualSettings={effects:true,reducedFlash:false,reducedShake:false,muted:true};
const rawFor=(s:Trace)=>readFileSync(new URL(s.id+'-earned.json',directory),'utf8');
function reload(raw:string){
 const mem=new Map([[SAVE_KEY,raw]]);
 const c=Campaign.load({getItem:k=>mem.get(k)??null,setItem:(k,v)=>{mem.set(k,v);}})!;
 const r=c.state.run!,room=c.currentRoom()!,fight=c.roomBattle()!;
 const sim=new CombatSystem({roomTactic:c.currentRoomTactic(),autoExecute:c.state.settings.autoExecute,
  player:c.getLoadout(),boons:chosenBoons(r),enemies:fight.enemies,width:room.width??1280,difficulty:r.difficulty||c.state.difficulty,
  spawn:{x:176,y:445},waves:room.waves,seed:c.state.runCounter+17,wavePacks:fight.wavePacks,announceOpeningPack:fight.announceOpeningPack});
 sim.restore(c.checkpoint()!);
 return {mem,c,sim};
}
function keyboard(){
 const io=new InputController(new EventTarget() as Window),held=new Set<string>();
 return{io,keys(next:readonly string[]){
  for(const k of held)if(!next.includes(k)){io.setKey(k,false);held.delete(k);}
  for(const k of next)if(!held.has(k)){io.setKey(k,true);held.add(k);}
 }};
}
function earned(s:Trace){
 const raw=rawFor(s);expect(digest(raw)).toBe(s.source.checkpointSha);
 const q=reload(raw),k=keyboard(),steps=new Map(s.keyChanges),boss=q.sim.enemies.find(e=>e.boss)!;
 expect(boss.definitionId).toBe(s.definition);expect(boss.phase).toBe(1);
 expect(boss.hp).toBeGreaterThanOrEqual(boss.maxHp*s.threshold);
 const hits:CombatEvent[]=[],phaseEvents:CombatEvent[]=[];
 // Use the captured PHYSICAL key transitions, not adaptive AI, synthetic pain or a manual phase flag.
 for(let i=0;i<=s.crossing.tick;i++){
  if(steps.has(i))k.keys(steps.get(i)!);
  q.sim.update(1/60,k.io.sample());
  for(const e of q.sim.drainEvents()){
   if(e.type==='phase'&&e.actorId===boss.uid)phaseEvents.push(e);
   if(e.type==='hit'&&e.actorId==='player'&&e.targetId===boss.uid)hits.push(e);
  }
 }
 expect(phaseEvents).toHaveLength(1);expect(hits.length).toBeGreaterThan(0);
 expect(boss.hp).toBeLessThan(boss.maxHp*s.threshold);expect(boss.phase).toBe(2);
 expect(q.sim.snapshot.bossTransition?.elapsed).toBe(0);
 expect(q.mem.get(SAVE_KEY)).toBe(raw);
 k.keys([]);
 return {...q,...k,boss};
}
type DrawNode={name:string;visible:boolean;dead:boolean;depth:number;text:string;width:number;height:number;alpha:number;x:number;y:number;data:string[]};
/** Record REAL draw commands, not WebGL pixels. Standardised camera only in
 * this isolated renderer receipt; timing/hits/actor state originate in a real game. */
function recorder(){
 const nodes:DrawNode[]=[];
 const make=(x=0,y=0)=>{
  const n:DrawNode={name:'',visible:true,dead:false,depth:0,text:'',width:0,height:30,alpha:1,x,y,data:[]};
  nodes.push(n);const p=new Proxy(n,{get(o,k){
   if(k in o)return Reflect.get(o,k);
   return (...v:unknown[])=>{
    const num=(i:number)=>Number(v[i]);
    switch(k){
     case 'setName':o.name=String(v[0]);break;case 'setVisible':o.visible=!!v[0];break;
     case 'setDepth':o.depth=num(0);break;case 'setAlpha':o.alpha=num(0);break;case 'destroy':o.dead=true;break;
     case 'setPosition':o.x=num(0);o.y=num(1);break;
     case 'setText':o.text=String(v[0]);o.width=Array.from(o.text).length*20+18;break;
     case 'clear':o.data.length=0;break;
     case 'lineStyle':case 'fillStyle':break; // Colour is deliberately excluded.
     case 'lineBetween':case 'beginPath':case 'moveTo':case 'lineTo':case 'fillRect':case 'fillTriangle':case 'strokePath':
      o.data.push(String(k)+'('+v.map(a=>Number(a).toFixed(1)).join(',')+')');break;
    }
    return p;
   };
  }});return p;
 };
 const view={left:0,right:1280,top:0,bottom:720};
 const scene={add:{rectangle:make,graphics:()=>make(),text:make},cameras:{main:{worldView:view}},game:{}} as unknown as Phaser.Scene;
 return{nodes,view,art:new BossPhaseArt(scene),node:(name:string)=>nodes.find(n=>n.name===name)};
}
describe('M3 · earned old campaign under the actual twelve threshold hits',()=>{
 it.each(specs)('$definition: real 90-tick wall clock, one live accent, midpoint speech, no ghost replay from save',s=>{
  const q=earned(s),r=recorder(),hp=q.sim.player.hp,fx={...opts};
  const times:number[]=[],voices=new Set<string>(),soundAt:number[]=[],drawn:number[]=[];
  let saved='',started=q.sim.snapshot.time;
  try{
   for(let n=0;n<=99;n++){
    if(n)q.sim.update(1/60,q.io.sample());
    const snap=q.sim.snapshot,t=snap.bossTransition;
    for(const e of q.sim.drainEvents()){
     if(e.type==='sound'&&e.kind==='oath-phase-impact'){expect(e.actorId).toBe(q.boss.uid);soundAt.push(n);}
     expect(e.type==='phase').toBe(false);
    }
    r.view.left=q.boss.x-640;r.view.right=q.boss.x+640;
    r.art.draw(t,q.boss,fx,1/60);
    const text=r.node('oath:phase-voice'),ink=r.node('oath:phase-impression'),stage=r.node('oath:phase-atmosphere');
    if(text?.visible&&text.alpha>.02){expect(text.y).toBeLessThan(q.boss.y-100);voices.add(text.text);}
    if(n<21){expect(text?.visible??false).toBe(false);expect(ink?.visible??false).toBe(false);}
    if(ink?.visible&&ink.data.length)drawn.push(n);
    if(n<90){
     expect(t?.elapsed).toBeCloseTo(n/60,6);expect(t?.actorId).toBe(q.boss.uid);expect(t?.bossId).toBe(s.definition);
     expect(t?.stage).toBe(n<21?'draw':n<66?'break':'return');expect(q.sim.player.hp).toBe(hp);expect(snap.guardLead).toBe(0);
     times.push(snap.time-started);
    }else{expect(t).toBeUndefined();expect(text?.visible).toBe(true);expect(ink?.visible).toBe(false);expect(stage?.visible).toBe(true);}
    if(n===0){expect(t!.zoom).toBeCloseTo(1);expect(t!.scale).toBeCloseTo(.25);}
    if(n===21||n===65)expect(t!.zoom).toBeCloseTo(1.12,5);
    if(n===70){expect(q.c.saveCheckpoint(q.sim.checkpoint())).toBe(true);saved=q.mem.get(SAVE_KEY)!;}
   }
   // The scene is no longer frozen, but an already witnessed word lasts its own three seconds.
   for(let n=100;n<208;n++)r.art.draw(undefined,q.boss,fx,1/60);
   expect(r.node('oath:phase-voice')?.visible).toBe(false);
   expect(times[20]).toBeCloseTo(20/60*.25,4);
   expect(soundAt).toEqual([21]);expect(drawn.length).toBeGreaterThan(17);expect(voices.size).toBe(1);
   const cold=reload(saved);
   try{
    const b=cold.sim.enemies.find(e=>e.boss)!;expect(b.phase).toBe(2);expect(cold.sim.snapshot.bossTransition).toBeUndefined();
    const rr=recorder();rr.art.draw(cold.sim.snapshot.bossTransition,b,opts);
    expect(rr.nodes.filter(n=>n.visible).map(n=>n.name)).toEqual(['oath:phase-atmosphere']);rr.art.destroy();
    const k=keyboard();try{for(let n=0;n<100;n++){
     cold.sim.update(1/60,k.io.sample());expect(cold.sim.drainEvents().some(e=>e.type==='phase'||e.kind==='oath-phase-impact')).toBe(false);
    }}finally{k.io.dispose();}
   }finally{cold.sim.dispose();}
   r.art.destroy();expect(r.nodes.every(n=>n.dead)).toBe(true);
  }finally{q.io.dispose();q.sim.dispose();}
 });
 it('twelve distinct silhouettes and voices at the actual midpoint; shared officer art does not opt in',()=>{
  const grammar=new Set<string>(),lines=new Set<string>();
  for(const s of specs){
   const q=earned(s),r=recorder();
   try{
    for(let n=0;n<40;n++)q.sim.update(1/60,q.io.sample());
    r.art.draw(q.sim.snapshot.bossTransition,q.boss,opts);
    const ink=r.node('oath:phase-impression')!,voice=r.node('oath:phase-voice')!,wash=r.node('oath:phase-atmosphere')!;
    // Ignore all paint coordinates AND colour. Different postures alone would otherwise fake uniqueness.
    grammar.add(ink.data.map(op=>op.split('(')[0]).join(' '));
    lines.add(voice.text);expect(voice.text.length).toBeLessThanOrEqual(14);
    expect(wash.depth).toBeLessThan(740);expect(ink.depth).toBeLessThan(1000);expect(voice.depth).toBeLessThan(4210);
    r.art.draw(q.sim.snapshot.bossTransition,q.boss,{...opts,reducedFlash:true,effects:false});
    expect(ink.visible).toBe(false);expect(voice.visible).toBe(true);expect(wash.alpha).toBeLessThan(.18);
    r.art.draw(undefined,undefined,opts);expect(r.nodes.some(n=>n.visible)).toBe(false);
   }finally{r.art.destroy();q.io.dispose();q.sim.dispose();}
  }
  expect(grammar.size).toBe(12);expect(lines.size).toBe(12);
  const officers=nightHunts.filter(h=>h.rank!==7);expect(officers).toHaveLength(42);
  for(const o of officers)expect(bossPhaseCue(o.id)).toBeUndefined();
  for(const id of ['vault-beast','vault-choirmaster','vault-castellan','rootguard','__proto__','constructor'])
   expect(bossPhaseCue(id)).toBeUndefined();
 });
 it('one real tap held across a long shift; same crowd with no tap never jumps',()=>{
  const s=specs.find(t=>t.definition==='frontier_night07')!;
  for(const tap of [false,true]){
   const q=earned(s),jumps:number[]=[];let zAtEnd=0;
   try{
    for(let n=1;n<=110;n++){
     if(tap&&n===11)q.keys(['Space']);if(n===12)q.keys([]);
     q.sim.update(1/60,q.io.sample());
     if(n===110)zAtEnd=q.sim.player.z;
     for(const e of q.sim.drainEvents())if(e.type==='action'&&e.actorId==='player'&&e.moveId==='jump'&&e.phase==='start')jumps.push(n);
    }
    if(tap){expect(jumps).toHaveLength(1);expect(jumps[0]).toBeGreaterThanOrEqual(90);expect(jumps[0]).toBeLessThan(101);expect(zAtEnd).toBeGreaterThan(5);}
    else {expect(jumps).toHaveLength(0);expect(zAtEnd).toBe(0);}
   }finally{q.io.dispose();q.sim.dispose();}
  }
 });
 it('real damage entry point: an actual living rank-and-file ally cannot deal damage during the shift, then can after it',()=>{
  const q=earned(specs.find(t=>t.definition==='frontier_night37')!),mob=q.sim.enemies.find(e=>!e.dead&&!e.boss)!;
  // Fault-inject one identical confirmed hostile contact on either side of
  // the boundary. This checks the guard regardless of the mob's choice of lane;
  // it does not claim its animation naturally intersected the player.
  const real=q.c.roomBattle()!.enemies.find(s=>s.id===mob.uid)!.definition.moves.find(m=>m.damage>0)!;
  const contact={attacker:mob,move:real.id,amount:real.damage,poise:1,dir:mob.dir,element:'physical' as const,parryable:false};
  try{
   expect(real.damage).toBeGreaterThan(0);
   for(let n=0;n<90;n++){
    if(n===2||n===45||n===89){
     const hp=q.sim.player.hp;expect(q.sim.hit(q.sim.player,contact)).toBe(false);expect(q.sim.player.hp).toBe(hp);
     expect(q.sim.drainEvents().some(e=>e.type==='hit'||e.type==='parry'||e.phase==='evade')).toBe(false);
    }
    q.sim.update(1/60,q.io.sample());q.sim.drainEvents();
   }
   const hp=q.sim.player.hp;expect(q.sim.snapshot.bossTransition).toBeUndefined();
   expect(q.sim.hit(q.sim.player,contact)).toBe(true);expect(q.sim.player.hp).toBeLessThan(hp);
  }finally{q.io.dispose();q.sim.dispose();}
 });
});


describe('M3 · independent return-of-control probes',()=>{
 it('a held jump and one tap both lift exactly once; released directions do not launch a ghost run',()=>{
  const s=specs.find(t=>t.definition==='frontier_night07')!;
  const play=(mode:'none'|'jumpHold'|'jumpTap'|'shortRight'|'right'|'left')=>{
   const q=earned(s),jumps:number[]=[],x:number[]=[],z:number[]=[];
   try{
    const key=mode==='right'||mode==='shortRight'?'KeyD':mode==='left'?'KeyA':'Space';
    for(let n=1;n<=185;n++){
     if(n===11&&mode!=='none')q.keys([key]);
     if(n===(mode==='jumpTap'?12:mode==='shortRight'?45:150))q.keys([]);
     q.sim.update(1/60,q.io.sample());x[n]=q.sim.player.x;z[n]=q.sim.player.z;
     for(const e of q.sim.drainEvents())if(e.type==='action'&&e.phase==='start'&&e.actorId==='player'&&e.moveId==='jump')jumps.push(n);
    }
    return {x,z,jumps};
   }finally{q.io.dispose();q.sim.dispose();}
  };
  const idle=play('none'),held=play('jumpHold'),tap=play('jumpTap'),partial=play('shortRight'),right=play('right'),left=play('left');
  expect(held.jumps).toEqual([91]);expect(tap.jumps).toEqual(held.jumps);expect(idle.jumps).toEqual([]);
  expect(held.z[90]).toBe(0);expect(held.z[111]).toBeGreaterThan(90);expect(held.z[149]).toBe(0);
  expect(held.z.slice(1,150)).toEqual(tap.z.slice(1,150));
  // Direction is not an action edge; it steers through the slowed scene and only while held.
  expect(right.x[44]).toBeGreaterThan(idle.x[44]+35);expect(left.x[44]).toBeLessThan(idle.x[44]-35);
  expect(right.x[111]).toBeGreaterThan(right.x[89]+40);expect(left.x[111]).toBeLessThan(left.x[89]-40);
  expect(partial.x[149]).toBeCloseTo(partial.x[44],2);expect(partial.x[44]).toBeCloseTo(right.x[44],6);
 });
 it.each(specs)('$definition: first genuine post-cut strike has a windup; no unearned hit or parry window during the cut',s=>{
  const q=earned(s);let earliestWind=Infinity,earliestStrike=Infinity,firstDamage=Infinity;
  try{
   for(let n=0;n<=460;n++){
    if(n)q.sim.update(1/60,q.io.sample());const frame=q.sim.snapshot;
    if(frame.bossTransition)expect(forecasts(frame).some(z=>z.cue==='parry')).toBe(false);
    for(const e of q.sim.drainEvents()){
     if(e.actorId===q.boss.uid&&e.type==='action'&&e.phase==='windup')earliestWind=Math.min(n,earliestWind);
     if(e.actorId===q.boss.uid&&e.type==='action'&&e.phase==='strike')earliestStrike=Math.min(n,earliestStrike);
     if(e.targetId==='player'&&e.type==='hit'&&(e.amount??0)>0)firstDamage=Math.min(n,firstDamage);
    }
    if(Number.isFinite(earliestStrike)&&Number.isFinite(firstDamage))break;
   }
   expect(earliestWind).toBeGreaterThanOrEqual(90);expect(earliestStrike).toBeGreaterThan(earliestWind);
   expect(earliestStrike).toBeLessThan(200);expect(firstDamage).toBeGreaterThanOrEqual(90);expect(firstDamage).toBeLessThan(300);
  }finally{q.io.dispose();q.sim.dispose();}
 });
 it('the tide-marshal aide’s locked chain resolves during immunity. Keep its footprint, not a false last-warning cue; the later physical hit is real',()=>{
  const q=earned(specs.find(s=>s.definition==='frontier_night27')!);const planned:number[]=[],urgent:number[]=[];
  let spentAt=0;const hurt:{n:number;id:string|undefined}[]=[];
  try{
   for(let n=1;n<=105;n++){
    q.sim.update(1/60,q.io.sample());const f=q.sim.snapshot,chain=f.field?.marks.find(m=>m.kind==='chain');
    if(chain?.spent&&!spentAt)spentAt=n;
    if(n<90)for(const cue of forecasts(f).filter(c=>c.id.endsWith(':chain'))){
     planned.push(n);if(cue.cue==='danger'||cue.cue==='parry')urgent.push(n);
    }
    for(const e of q.sim.drainEvents())if(e.type==='hit'&&e.targetId==='player')hurt.push({n,id:e.moveId});
   }
   expect(planned.length).toBeGreaterThan(10);expect(spentAt).toBeGreaterThan(70);expect(spentAt).toBeLessThan(90);
   expect(hurt[0]).toMatchObject({id:'night-check-2'});expect(hurt[0].n).toBeGreaterThan(90);
   expect(urgent,'The chain was spent without being able to hurt the player before controls returned').toEqual([]);
  }finally{q.io.dispose();q.sim.dispose();}
 });
});

it('same tide marshal, slightly earlier physical follow-up: preserve a real red cue before unlock for the chain that will hit just after it',()=>{
 const s=specs.find(t=>t.definition==='frontier_night27')!,raw=rawFor(s),original=digest(raw);
 const q=reload(raw),k=keyboard(),schedule=new Map<number,string[]>();
 // Same earned checkpoint. Play the opening normally, skip its final 3 idle ticks
 // before sample 78 and advance every later physical edge by three. No poked timers.
 for(const [n,keys] of s.keyChanges)if(n<75||n>=78)schedule.set(n<75?n:n-3,keys);
 let cross=-1;const red:number[]=[],hit:number[]=[];
 try{
  for(let i=0;i<250;i++){
   if(cross===-1&&schedule.has(i))k.keys(schedule.get(i)!);else if(cross>=0)k.keys([]);
   q.sim.update(1/60,k.io.sample());const f=q.sim.snapshot;
   for(const e of q.sim.drainEvents()){
    if(e.type==='phase'&&q.sim.enemies.find(a=>a.uid===e.actorId)?.definitionId===s.definition)cross=i;
    if(cross>=0&&e.type==='hit'&&e.targetId==='player'&&e.moveId==='field-chain'&&(e.amount??0)>0)hit.push(i-cross);
   }
   if(cross>=0&&f.bossTransition&&forecasts(f).some(x=>x.id.endsWith(':chain')&&x.cue==='danger'))red.push(i-cross);
   if(cross>=0&&i-cross===110)break;
  }
  expect(cross).toBe(106);expect(red).toEqual([83,84,85,86,87,88,89]);expect(hit).toEqual([95]);
  expect(digest(q.mem.get(SAVE_KEY)!)).toBe(original);
 }finally{k.io.dispose();q.sim.dispose();}
});
