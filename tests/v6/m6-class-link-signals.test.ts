import {expect,it} from 'vitest';
import type Phaser from 'phaser';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {CombatCues} from '../../src/game/vfx/CombatCues';
import {Soundscape} from '../../src/game/audio/Soundscape';
import {audioProbe} from './support/offlineAudioProbe';
import type {ClassId,CombatEvent,ProfessionId} from '../../src/shared/types';

const dt=1/60;
type Job=ClassId|ProfessionId;
type Key=[frame:number,code:string,side?:string];
type Trial={job:Job;dx:number;dy?:number;prep:Key[];press:Key;skill:string;kind:string};
const cases:Trial[]=[
 {job:'swordsman',dx:230,prep:[[0,'Digit1']],press:[46,'Digit2','KeyD'],skill:'aux_heel_quake',kind:'hook-lift'},
 {job:'mage',dx:265,prep:[[0,'KeyJ']],press:[44,'Digit3','KeyD'],skill:'aux_frost_sink',kind:'well-lead'},
 {job:'paladin',dx:86,dy:-48,prep:[[0,'Digit3'],[35,'Digit1']],press:[83,'Digit2','KeyD'],skill:'paladin_cross',kind:'cross-brand'},
 {job:'assassin',dx:112,dy:7,prep:[[0,'Digit1']],press:[44,'Digit2'],skill:'assassin_fan',kind:'turn-fan'},
 {job:'guardian',dx:150,prep:[[0,'Digit2']],press:[76,'Digit3','KeyD'],skill:'guardian_drop',kind:'shield-mark'},
 {job:'priest',dx:222,prep:[[0,'KeyI']],press:[48,'KeyU','KeyD'],skill:'priest_quake',kind:'chain-anvil'},
 {job:'elementalist',dx:215,dy:65,prep:[[0,'Digit2']],press:[43,'Digit3','KeyD'],skill:'elementalist_blink',kind:'frost-arc'},
];
const field=(q:Trial)=>{
 const c=Campaign.newGame(q.job==='mage'||q.job==='elementalist'?'mage':'swordsman','standard',null);
 if(q.job!=='mage'&&q.job!=='swordsman')expect(c.switchProfession(q.job)).toBe(true);
 const sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',width:1540,seed:21,spawn:{x:500,y:445},
  enemies:[{id:'foot',x:500+q.dx,y:445+(q.dy??0),pack:0,authoredMoves:true,definition:{...content.enemies.ashbone,hp:7400,poise:3000,speed:0,block:0,moves:[]}}]});
 const io=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
 let n=0;const tap=(k:string,d?:string)=>{if(d)io.setKey(d,true);io.setKey(k,true);io.setKey(k,false);if(d)io.setKey(d,false);};
 const step=()=>{for(const [frame,k,d] of q.prep)if(frame===n)tap(k,d);n++;sim.update(dt,io.sample());const e=sim.drainEvents();events.push(...e);return e;};
 const to=(frame:number)=>{while(n<frame)step();};
 return {c,sim,io,events,tap,step,to,end(){sim.dispose();io.dispose();}};
};
for(const q of cases)it(q.job+': the actual bound action lights before a physical cast, and only the right transfer earns its named receipt',()=>{
 for(const correct of [true,false]){
  const g=field(q);
  try{
   const [at,key,d]=q.press;g.to(at);const v=g.sim.snapshot;
   expect(v.activeFollowSkillIds).toContain(q.skill);
   expect(v.activeFollowRemainingMs?.[q.skill]).toBeGreaterThan(0);
   expect(v.followDirections?.[q.skill]).toBe(d==='KeyD'?'right':'neutral');expect(v.followConfirmation).toBeUndefined();
   expect(g.events.filter(e=>e.phase==='class-link-ready'&&e.moveId===q.skill).length).toBeGreaterThan(0);
   g.tap(key,correct?d:d?'KeyA':'KeyD');
   const confirmations:Array<[number,number,string,number]>=[];
   for(let f=0;f<115;f++){g.step();const b=g.sim.snapshot;if(b.followConfirmation){
     const {id,name,until}=b.followConfirmation;confirmations.push([id,b.time,name,until]);
   }}
   const hit=g.events.filter(e=>e.phase==='class-link'&&e.kind===q.kind);
   if(correct){expect(hit).toHaveLength(1);const first=hit[0];
    expect(confirmations[0]).toEqual([first.id,first.time,first.text,first.time+1.2]);
    expect(confirmations.every(([id,t,name,until])=>id===first.id&&name===first.text&&t<until)).toBe(true);
    expect(v.activeFollowRemainingMs?.[q.skill]).toBeLessThanOrEqual(1501);
   }else{expect(hit).toHaveLength(0);expect(confirmations).toHaveLength(0);}
   expect(g.sim.snapshot.followConfirmation).toBeUndefined();
  }finally{g.end();}
 }
});
it('late or intercepted invitations go dark; the old checkpoint never carries a consumed name or transient contact',()=>{
 const q=cases[0],g=field(q);
 try{
  g.to(66);expect(g.sim.snapshot.activeFollowSkillIds).toContain(q.skill);
  const cp=g.sim.checkpoint();g.to(106);expect(g.sim.snapshot.activeFollowSkillIds??[]).not.toContain(q.skill);
  g.tap(q.press[1],q.press[2]);g.to(160);expect(g.events.some(e=>e.phase==='class-link')).toBe(false);
  g.sim.restore(cp);expect(g.sim.snapshot.activeFollowSkillIds).toBeUndefined();expect(g.sim.snapshot.followConfirmation).toBeUndefined();
  g.step();expect(g.sim.snapshot.activeFollowSkillIds).toBeUndefined();
 }finally{g.end();}
});
it('a fresh held heavy locks an already earned hook: tapping the follow does not release the held heavy or create a link',()=>{
 const q=cases[0],g=field(q);
 try{g.to(55);expect(g.sim.snapshot.activeFollowSkillIds).toContain(q.skill);
  g.io.setKey('MouseHeavy',true);g.to(60);expect(g.sim.player.action?.id).toBe('sword_charge');
  expect(g.sim.snapshot.activeFollowSkillIds??[]).not.toContain(q.skill);g.tap(q.press[1],q.press[2]);g.to(98);
  expect(g.events.some(e=>e.phase==='class-link')).toBe(false);
 }finally{g.end();}
});
const fury:Trial={job:'priest',dx:102,dy:-74,prep:[[0,'Digit2']],press:[37,'Digit3'],skill:'priest_spin',kind:'fury-wheel'};
const shell:Trial={job:'mage',dx:284,prep:[[0,'Digit2']],press:[37,'Digit1','KeyD'],skill:'aux_brazier_fan',kind:'frost-fan'};
it('the last payable release accounts for the exact first active fixed step, not raw fractional startup or an unearned future buff',()=>{
 for(const [q,last] of [[fury,320],[shell,177]] as const){
  for(const at of [1,last,last+1]){const g=field(q);
   try{g.to(at);const lit=!!g.sim.snapshot.activeFollowSkillIds?.includes(q.skill);expect(lit,q.kind+':'+at).toBe(at===last);
    g.tap(q.press[1],q.press[2]);g.to(at+23);if(at!==1)expect(g.events.some(e=>e.phase==='class-link'&&e.kind===q.kind)).toBe(at===last);
   }finally{g.end();}
  }
 }
});
const settings={effects:true,muted:false,reducedFlash:false,reducedShake:false,musicVolume:0,effectsVolume:80};
it('a real arming edge draws a brief hollow ring at the current floor on both graphics presets; the reward emits a distinct 125ms chime only on actual transfer',()=>{
 const g=field(cases[0]),audio=audioProbe(),sound=new Soundscape(audio.scene);
 type Call={name:string;args:unknown[]};type Item={label:string;depth:number;visible:boolean;commandBuffer:Call[];destroyed:boolean};
 const items:Item[]=[];
 const graphic=()=>{const t:Item={label:'',depth:0,visible:true,commandBuffer:[],destroyed:false};items.push(t);
  const proxy=new Proxy(t,{get(o,k){if(k in o)return o[k as keyof Item];return (...a:unknown[])=>{
   if(k==='setName')o.label=String(a[0]);else if(k==='setDepth')o.depth=Number(a[0]);else if(k==='setVisible')o.visible=!!a[0];
   else if(k==='clear')o.commandBuffer=[];else if(k==='destroy')o.destroyed=true;else o.commandBuffer.push({name:String(k),args:a});return proxy;
  };}});return proxy;};
 const view=new CombatCues({add:{graphics:graphic,text:graphic},textures:{exists:()=>false}} as unknown as Phaser.Scene);
 try{
  let ready:CombatEvent|undefined;
  for(let n=0;n<50&&!ready;n++){const e=g.step();view.consume(e);ready=e.find(e=>e.phase==='class-link-ready'&&e.moveId===cases[0].skill);}
  expect(ready).toBeDefined();
  for(const reduced of [false,true]){view.update(g.sim.snapshot,dt,{...settings,effects:!reduced,reducedFlash:reduced});
   const r=items.find(i=>i.label==='combat:follow-foot-ring')!;
   expect(r.visible).toBe(true);expect(r.depth).toBeLessThan(1000+g.sim.player.y);
   const rim=r.commandBuffer.filter(c=>c.name==='strokeEllipse');
   expect(rim.length).toBe(reduced?2:3);
   for(const line of rim)expect(line.args.slice(0,2)).toEqual([g.sim.player.x,g.sim.player.y]);
   expect(r.commandBuffer.some(c=>c.name==='fillEllipse')).toBe(false);
  }
  sound.consume([ready!],settings);expect(audio.tones()).toHaveLength(0);
  g.to(45);view.update(g.sim.snapshot,dt,settings);expect(g.sim.snapshot.activeFollowSkillIds).toContain(cases[0].skill);
  const ring=items.find(i=>i.label==='combat:follow-foot-ring')!;expect(ring.visible).toBe(false);
  g.tap('Digit2','KeyD');g.to(70);const link=g.events.find(e=>e.phase==='class-link')!;expect(link.text).toBe('收索挑空');
  sound.consume([link],settings);const tones=audio.tones();expect(tones).toHaveLength(2);
  expect(tones.map(o=>o.frequency.events[0].v)).toEqual([1318.51,1975.53]);expect(tones.every(t=>t.chain().includes(audio.out))).toBe(true);
  expect(tones[1].stops[0]-tones[0].opens[0]).toBeCloseTo(.137);
  sound.consume([link],settings);expect(audio.tones()).toHaveLength(2);
  view.consume([link]);view.update(g.sim.snapshot,dt,settings);expect(ring.visible).toBe(false);
  view.destroy();expect(ring.destroyed).toBe(true);
 }finally{g.end();sound.destroy();audio.cleanup();}
});
