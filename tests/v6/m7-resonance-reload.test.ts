import {readFileSync} from 'node:fs';
import {describe,expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {SAVE_KEY} from '../../src/save/storage';
import {Dungeon} from '../../src/game/scenes/Scenes';
import {runtime} from '../../src/game/Runtime';
import {arena} from './m7-resonance-cases';
import type {CombatEvent} from '../../src/shared/types';
vi.mock('phaser',()=>({default:{Scene:class{},Renderer:{WebGL:{RenderNodes:{RenderNode:class{},BatchHandlerQuadSingle:class{}}}},Loader:{File:class{}},WEBGL:2,BlendModes:{NORMAL:0,ADD:1},TintModes:{MULTIPLY:0,FILL:1}}}));
describe('already earned four-piece work',()=>{
 it('a real charged trail resumes from pulse two across two cold encounter restores and never repeats the initial award',()=>{
  const g=arena('hearth',4,{targets:[{x:488,boss:true},{x:500,boss:true}]});
  try{g.io.setKey('MouseHeavy',true);g.step(57);g.io.setKey('MouseHeavy',false);
   const pulses=()=>g.events.filter(e=>e.type==='zone'&&e.moveId==='set-hearth-trail').map(e=>e.data?.beat);
   g.until(()=>pulses().length===2);const before=g.s.checkpoint().resonance!.pending[0];expect(before.paid).toBe(2);
   g.saveAndRestore();expect(g.s.checkpoint().resonance?.pending[0]).toEqual(before);
   g.until(()=>pulses().length===4);g.saveAndRestore();g.step(120);
   expect(pulses()).toEqual([1,2,3,4,5,6]);expect(g.triggers()).toHaveLength(1);expect(g.s.checkpoint().resonance).toBeUndefined();
  }finally{g.close();}
 });
 it('a half-lived dodge echo pays once after a cold restore; a second load after expiry yields neither hit nor stamina',()=>{
  const g=arena('gale',4,{regen:0,targets:[{x:455},{x:470}]});
  try{g.s.player.stamina=38;g.tap('ShiftLeft');g.swingOnPlayer();g.step(31);
   const before=g.s.player.stamina,proof=g.saveAndRestore();expect(proof.resonance?.pending[0]).toMatchObject({kind:'gale',paid:0,x:400});
   expect(g.s.player.stamina).toBe(before);g.step(115);
   expect(g.s.player.stamina).toBe(before+12);expect(g.s.checkpoint().resonance).toBeUndefined();
   g.saveAndRestore();g.step(112);expect(g.s.player.stamina).toBe(before+12);
   expect(g.events.filter(e=>e.phase==='refund'&&e.moveId==='set-gale-echo')).toHaveLength(1);
   expect(g.events.filter(e=>e.type==='hit'&&e.moveId==='set-gale-echo')).toHaveLength(2);
  }finally{g.close();}
 });
 it('fourteen actual critical contacts cannot echo; the fifteenth in the same combo enables one delayed hit per swing and an expired combo starts at zero',()=>{
  const g=arena('breaker',4,{crit:1,targets:[{x:488,boss:true},{x:488,y:451,boss:true}]});
  try{
   const crits=()=>g.events.filter(e=>e.type==='hit'&&e.actorId==='player'&&e.data?.crit===true&&e.data?.secondary===false);
   const held=()=>{g.io.setKey('KeyJ',true);g.io.setKey('KeyJ',false);};
   for(let f=0;f<1000&&crits().length<14;f++){if(f%8===0)held();g.step();}
   expect(crits()).toHaveLength(14);expect(g.triggers()).toHaveLength(0);expect(g.s.snapshot.bloodMoon).toBeFalsy();
   const save=g.saveAndRestore();expect(save.resonance).toEqual({critical:14,pending:[]});expect(g.s.checkpoint().resonance).toEqual(save.resonance);
   for(let f=0;f<180&&!g.triggers().length;f++){if(f%8===0)held();g.step();}
   const r=g.triggers()[0];expect(r?.data).toMatchObject({trigger:'critical-chain',fraction:.25});
   expect(crits().filter(e=>e.time<r.time||e.time===r.time&&e.id<r.id)).toHaveLength(15);
   expect(crits().find(e=>e.time===r.time&&e.targetId===r.targetId)?.moveId).toBe(r.data!.sourceMove);
   expect(g.triggers()).toHaveLength(1);expect(g.s.snapshot.bloodMoon).toBeFalsy();
   g.step(220);expect(g.s.snapshot.combo).toBe(0);
   const echoes=g.events.filter(e=>e.type==='hit'&&e.moveId==='set-breaker-echo');
   expect(echoes).toHaveLength(1);expect(echoes[0].amount).toBe(Math.round(Number(r.data!.base)*.25));expect(echoes[0].time-r.time).toBeCloseTo(.24,1);
   expect(g.s.checkpoint().resonance).toBeUndefined();g.saveAndRestore();g.tap('KeyJ');g.step(32);
   expect(g.triggers()).toHaveLength(1);expect(g.s.checkpoint().resonance!.critical).toBeLessThan(15);
  }finally{g.close();}
 });
 it('a real ally shield that covers all damage never releases a bell wave; only a later contact that actually overflows can do it',()=>{
  const g=arena('vigil',4,{targets:[{x:453,boss:true}]});
  try{
   const p=g.s.player;g.s.supportCrew('rally',p.x,p.y);g.drain();
   const hp=p.hp,ward=p.statuses.ward;expect(ward).toBeGreaterThan(10);
   g.swingOnPlayer(7);expect(p.hp).toBe(hp);expect(p.statuses.ward).toBeLessThan(ward);expect(g.triggers()).toHaveLength(0);
   g.step(12);expect(p.invulnerable).toBe(0);g.swingOnPlayer(ward+60);expect(p.hp).toBeLessThan(hp);expect(p.statuses.ward||0).toBe(0);
   expect(g.triggers()).toHaveLength(1);expect(g.triggers()[0].data).toMatchObject({trigger:'overflow'});g.step(40);
   expect(g.events.filter(e=>e.type==='zone'&&e.moveId==='set-vigil-wave')).toHaveLength(1);
   expect(g.events.filter(e=>e.type==='hit'&&e.moveId==='set-vigil-wave').map(e=>e.targetId)).toEqual(['foe0']);
  }finally{g.close();}
 });
 it('a loadout below four pieces or a corrupt off-map origin cannot smuggle a saved refund into the encounter',()=>{
  const g=arena('gale',4,{regen:0,targets:[{x:453}]});const other=arena('gale',3,{regen:0});
  try{g.s.player.stamina=38;g.tap('ShiftLeft');g.swingOnPlayer();g.step(2);const before=g.s.checkpoint(),cp=structuredClone(before);
   expect(cp.resonance?.pending[0].kind).toBe('gale');other.s.restore(cp);expect(other.s.checkpoint().resonance).toBeUndefined();
   expect(cp.resonance).toEqual(before.resonance);cp.resonance!.pending[0].x=1e6;
   g.s.restore(cp);expect(g.s.checkpoint().resonance).toBeUndefined();const stam=g.s.player.stamina;
   g.step(140);expect(g.events.some(e=>e.phase==='refund')).toBe(false);expect(g.s.player.stamina).toBe(stam);
  }finally{g.close();other.close();}
 });
});

it('a public M6 loot-roller wardrobe worn in town produces a genuine AI parry in a main-story room, survives pause and an ashen_oath_v2 relaunch without a second payout',()=>{
 // This is the declared **inventory stress** save. The room, movement, enemy swing,
 // parry and runtime accounting below are native. It is not a claim the 80 drops were farmed by hand.
 const raw=readFileSync(new URL('../../design/playtest/v6/M7/independent/legacy/capacity-80-plus-20.json',import.meta.url),'utf8');
 const m=new Map([[SAVE_KEY,raw]]),store={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};
 const c=Campaign.load(store)!;expect(c.wearSet('vigil')).toBe(true);expect(c.getLoadout().setCounts?.vigil).toBe(5);
 expect(c.enterDungeon('rootcourt','standard')).toBe(true);
 const make=(d:Campaign)=>new CombatSystem({player:d.getLoadout(),difficulty:'standard',seed:d.state.runCounter+17,width:d.currentRoom()!.width??1280,
  waves:d.currentRoom()!.waves,roomTactic:d.currentRoomTactic(),spawn:{x:176,y:445},...d.roomBattle()});
 const s=make(c),io=new InputController(new EventTarget() as Window),ev:CombatEvent[]=[],held=new Set<string>();
 const handles=(d:Campaign,battle:CombatSystem,events:CombatEvent[])=>{runtime.campaign=d;runtime.combat=battle;runtime.handleCombat(events,1/60,0);};
 try{for(let n=0;n<1200&&!ev.some(e=>e.moveId==='set-vigil');n++){
   const p=s.player,foe=s.enemies.filter(e=>!e.dead).sort((a,b)=>Math.hypot(a.x-p.x,(a.y-p.y)*1.7)-Math.hypot(b.x-p.x,(b.y-p.y)*1.7))[0];
   const want=new Set<string>();if(foe){const dx=foe.x-p.x,dy=foe.y-p.y;if(Math.abs(dx)>54||Math.abs(dx)>10&&Math.sign(dx)!==p.dir)want.add(dx<0?'KeyA':'KeyD');if(Math.abs(dy)>5)want.add(dy<0?'KeyW':'KeyS');}
   if(n%31===0)want.add('KeyK');
   for(const k of held)if(!want.has(k)){io.setKey(k,false);held.delete(k);}for(const k of want)if(!held.has(k)){io.setKey(k,true);held.add(k);}
   s.update(1/60,io.sample());const batch=s.drainEvents();ev.push(...batch);handles(c,s,batch);
  }
  expect(ev.filter(e=>e.type==='parry')).toHaveLength(1);
  const cp=s.checkpoint();expect(cp.resonance?.pending[0]).toMatchObject({kind:'vigil',paid:0});expect(cp.player.cooldowns['set-vigil-wave']).toBe(3);
  const scene=new Dungeon();Object.assign(scene,{sim:s,sys:{settings:{key:'Dungeon'}},mode:'dungeon',campaign:c,appliedSettings:c.state.settings,actors:new Map(),audio:{update:vi.fn()}});
  runtime.pause.add('gear-test-pause');try{for(let i=0;i<180;i++)scene.update(i*1000/60,1000/60);}finally{runtime.pause.remove('gear-test-pause');}
  expect(s.checkpoint()).toEqual(cp);expect(s.drainEvents()).toEqual([]);
  expect(c.saveCheckpoint(cp)).toBe(true);const balance={kills:c.state.kills,runes:c.state.runes,earned:structuredClone(c.state.run!.earned)};
  const after=m.get(SAVE_KEY),again=Campaign.load(store)!;expect(m.get(SAVE_KEY)).toBe(after);expect(again.checkpoint()?.resonance).toEqual(cp.resonance);
  const loaded=make(again),in2=new InputController(new EventTarget() as Window);try{
   loaded.restore(again.checkpoint()!);expect(loaded.drainEvents().some(e=>e.moveId==='set-vigil')).toBe(false);
   const afterEvents:CombatEvent[]=[];for(let i=0;i<24;i++){loaded.update(1/60,in2.sample());const b=loaded.drainEvents();handles(again,loaded,b);afterEvents.push(...b);}
   expect(afterEvents.filter(e=>e.type==='zone'&&e.moveId==='set-vigil-wave')).toHaveLength(1);
   expect(afterEvents.some(e=>e.type==='hit'&&e.moveId==='set-vigil-wave')).toBe(true);
   expect(afterEvents.some(e=>e.phase==='resonance')).toBe(false);expect(loaded.player.cooldowns['set-vigil-wave']).toBeLessThan(3);
   expect(loaded.player.cooldowns['set-vigil-wave']).toBeGreaterThan(2.5);
   // The one wave actually resolves two named ashbones. Campaign applies its ordinary room
   // economy (23 XP, 23 runes, one token), not the raw encounter's suggested kill values twice.
   const paid=afterEvents.filter(e=>e.type==='kill');expect(paid.map(e=>[e.targetId,e.moveId,e.data?.definitionId])).toEqual([
    ['path/mob0','set-vigil-wave','ashbone'],['path/mob1','set-vigil-wave','ashbone']]);
   expect(again.state.kills).toBe(balance.kills+2);expect(again.state.runes-balance.runes).toBe(23);
   expect(again.state.run!.earned).toEqual({...balance.earned,xp:balance.earned.xp+23,runes:balance.earned.runes+23,drops:{...balance.earned.drops,soot_token:1}});
   expect(again.saveCheckpoint(loaded.checkpoint())).toBe(true);
   const reopen=Campaign.load(store)!;const end=make(reopen);try{
    end.restore(reopen.checkpoint()!);const afterPaid:CombatEvent[]=[];
    for(let i=0;i<36;i++){end.update(1/60,in2.sample());const b=end.drainEvents();handles(reopen,end,b);afterPaid.push(...b);}
    expect(afterPaid.some(e=>e.moveId==='set-vigil-wave')).toBe(false);expect(reopen.state.kills).toBe(again.state.kills);
    expect(reopen.state.runes).toBe(again.state.runes);expect(reopen.state.run!.earned).toEqual(again.state.run!.earned);
   }finally{end.dispose();}
  }finally{loaded.dispose();in2.dispose();}
 }finally{s.dispose();io.dispose();runtime.campaign=null;runtime.combat=null;}
});
