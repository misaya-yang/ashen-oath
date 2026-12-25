import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {content} from '../../src/data/content';
import {SAVE_KEY} from '../../src/save/storage';
import {endlessStamina} from '../../src/data/endlessStamina';
import {hostileProjectile,hostileContact,drawHostileContact,hostileGround} from '../../src/game/vfx/hostileStroke';
import type {CombatEvent,CombatSnapshot,ProjectileViewState,VisualSettings,ZoneViewState} from '../../src/shared/types';
import type {Pen} from '../../src/game/vfx/BossBrush';
const town=readFileSync(new URL('../../design/playtest/v6/M7/earned/astral-town.json',import.meta.url),'utf8');
function prepared(){const memory=new Map([[SAVE_KEY,town]]),store={getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>{memory.set(k,v);}};
 const c=Campaign.load(store)!;expect(c.enterDelve('endless','standard')).toBe(true);
 const r=c.currentRoom()!,sim=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),difficulty:'standard',width:r.width||1280,seed:7});
 // This is an explicit campaign-boundary test, not a claimed playthrough. Real door footage is independent.
 for(const s of c.spawns())c.recordKill(s.id,s.definition.id);expect(c.doorOpen('wave-2')).toBe(true);
 return {c,sim,store};}
function pen(){const ops:{kind:string;args:number[]}[]=[];const obj=new Proxy({},{get:(_t,k)=>(...args:number[])=>{ops.push({kind:String(k),args});return obj;}}) as Pen;return {obj,ops};}
const full:VisualSettings={effects:true,reducedFlash:false,reducedShake:false,muted:true},low:VisualSettings={effects:false,reducedFlash:true,reducedShake:true,muted:true};
describe('M9 boundary: a wave is not a heal, not even when re-entered cold',()=>{
 it('two legal resources and earned rewards survive without an implicit heal or refill, then a cold restore can read the same values',()=>{
  const {c,sim,store}=prepared();try{const cp=sim.checkpoint(),hp=cp.player.hp-37,mp=cp.player.mana-14,st=cp.player.stamina-9;Object.assign(cp.player,{hp,mana:mp,stamina:st});
  const purse=structuredClone(c.state.run!.earned);expect(c.enterRoom('wave-2',cp)).toBe(true);
  expect(c.checkpoint()!.player).toMatchObject({hp,mana:mp,stamina:st});expect(c.enterRoom('wave-1',cp,true)).toBe(false);
  const resumed=Campaign.load(store)!;expect(resumed.state.run?.delve).toMatchObject({wave:2});expect(resumed.checkpoint()?.player).toMatchObject({hp,mana:mp,stamina:st});expect(resumed.state.run?.earned).toEqual(purse);
  }finally{sim.dispose();}
 });
 it('a cleared-room call with no live checkpoint and no persisted hero cannot invent full HP or commit a new wave',()=>{
  const {c,sim,store}=prepared();try{expect(c.checkpoint()).toBeNull();const raw=store.getItem(SAVE_KEY);expect(c.enterRoom('wave-2')).toBe(false);expect(store.getItem(SAVE_KEY)).toBe(raw);expect(c.state.run?.delve).toMatchObject({wave:1});}finally{sim.dispose();}
 });
 it('pre-V9 active expedition retains the old HP budget and path after a load; only a genuinely new departure opts in',()=>{
  const mem=new Map([[SAVE_KEY,town]]),st={getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>{mem.set(k,v);}};
  const fresh=Campaign.load(st)!;expect(fresh.enterDelve('endless','standard')).toBe(true);expect(fresh.state.run?.companySteps).toBe(9);
  const stored=mem.get(SAVE_KEY)!,old=JSON.parse(stored);delete old.run.companySteps;
  const reopened=Campaign.load({getItem:()=>JSON.stringify(old),setItem:()=>undefined})!;
  const at=fresh.spawns().find(e=>e.definition.id==='vault-marauder'&&e.id.includes('/mob'))!,prior=reopened.spawns().find(e=>e.id===at.id)!;
  expect(prior.definition.hp).toBe(157);expect(at.definition.hp).toBe(208);expect(prior.definition.individualFootwork).not.toBe(true);expect(at.definition.individualFootwork).toBe(true);
  expect(at.definition.damage).toBe(prior.definition.damage);expect(at.definition.reward).toBe(prior.definition.reward);
  const again=Campaign.load(st)!;expect(again.spawns().map(x=>[x.id,x.definition.hp,x.definition.individualFootwork])).toEqual(fresh.spawns().map(x=>[x.id,x.definition.hp,x.definition.individualFootwork]));
 });
 it('an invalid HP receipt cannot advance or spend a reward; a fallen hero never revives at the gate',()=>{
  for(const bad of [NaN,Infinity,-1,0]){const {c,sim}=prepared();try{const k=sim.checkpoint();k.player.hp=bad;
   const ledger=structuredClone(c.state.run!.earned);const ok=c.enterRoom('wave-2',k);
   if(bad===0){if(ok)expect(c.checkpoint()?.player.hp).toBe(0);else expect(c.state.run?.delve?.wave).toBe(1);}
   else{expect(ok).toBe(false);expect(c.state.run?.delve?.wave).toBe(1);}
   expect(c.state.run?.earned).toEqual(ledger);
  }finally{sim.dispose();}}
 });
 it('durability changes by role/difficulty, never inflates a boss or inverts a fragile carrier vs shield',()=>{
  const example=content.enemies.ashbone,shield={...example,kind:'shield' as const},powder={...example,kind:'melee' as const,windupCue:'powder' as const};
  expect(endlessStamina(shield,1,'standard',false)).toBeGreaterThan(endlessStamina(powder,1,'standard',false));
  expect(endlessStamina(shield,12,'challenge',true)).toBeGreaterThan(endlessStamina(shield,1,'explore',false));
  expect(endlessStamina({...shield,boss:true},42,'challenge',true)).toBe(1);
 });
});
describe('M9 effects separate real hit, warning and active projectile even in reduced effects',()=>{
 for(const [id,settings] of [['normal',full],['reduced',low]] as const){
  it(id+': enemy projectiles follow their true flight vector, cannot double-paint friendly, expired, or stationary warning fixtures',()=>{
   const {c,sim}=prepared();try{const snap=sim.snapshot,a=snap.enemies[0],ink=pen(),p={id:3,team:'enemy',owner:a.uid,kind:'arrow',x:200,y:443,z:72,vx:340,vy:0,life:.5,element:'physical'} as ProjectileViewState;
    const missile=structuredClone(p);expect(hostileProjectile(ink.obj,p,a,.37,settings)).toBe(true);
    expect(ink.ops.some(x=>x.kind==='lineBetween'&&x.args[1]===371&&x.args[0]<200&&x.args[2]>200)).toBe(true);expect(ink.ops.some(x=>['fillCircle','fillRect'].includes(x.kind))).toBe(false);expect(p).toEqual(missile);
    const before=ink.ops.length;expect(hostileProjectile(ink.obj,{...p,team:'player'},a,.37,settings)).toBe(false);expect(hostileProjectile(ink.obj,{...p,life:0},a,.37,settings)).toBe(false);
    const warning={owner:a.uid,team:'enemy',kind:'fire',x:300,y:450,sourceMove:'hearth-fire',active:false,life:1} as unknown as ZoneViewState;
    hostileGround(ink.obj,ink.obj,warning,a,settings);hostileGround(ink.obj,ink.obj,{...warning,active:true,safe:true},a,settings);expect(ink.ops.length).toBe(before);expect(c.state.run!.delve?.mode).toBe('endless');
   }finally{sim.dispose();}
  });
  it(id+': miss / unrelated event is silent; actual damage and blocked contact have distinct lifetimes',()=>{
   const {sim}=prepared();try{const snap:CombatSnapshot=sim.snapshot,a=snap.enemies[0],e:CombatEvent={id:1,time:1,type:'hit',actorId:a.uid,targetId:'player',moveId:'plain-edge',amount:18,x:733,y:440,z:53,dir:-1,element:'physical'};
   expect(hostileContact({...e,amount:0},snap)).toBeUndefined();expect(hostileContact({...e,targetId:'ally'},snap)).toBeUndefined();
   const paid=hostileContact(e,snap)!,blocked=hostileContact({...e,amount:0,data:{blocked:true}},snap)!;expect(paid).toMatchObject({x:733,y:387,blocked:false,dir:-1});expect(blocked.blocked).toBe(true);
   const ink=pen();expect(drawHostileContact(ink.obj,paid,1.13,settings)).toBe(true);const n=ink.ops.length;expect(n).toBeGreaterThan(0);expect(drawHostileContact(ink.obj,blocked,1.13,settings)).toBe(false);expect(drawHostileContact(ink.obj,paid,1.18,settings)).toBe(false);expect(ink.ops.length).toBe(n);
   }finally{sim.dispose();}
  });
 }
});
