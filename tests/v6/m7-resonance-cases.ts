// Engine contract tests used by the migrated v4 link cases and newer freeze/reload gates.
// Room/stats can be deliberately controlled; no write to private engine state or fabricated resonance receipts.
import {expect} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {GearSetId} from '../../src/data/gearConfig';
import type {ClassId,CombatEvent,ProfessionId} from '../../src/shared/types';

export const fixed=1/60;
type Job=ClassId|ProfessionId;
type Room={targets?:{x:number;y?:number;elite?:boolean;boss?:boolean;poise?:number}[];regen?:number;crit?:number;job?:Job};
export function arena(set:GearSetId,count:number,opt:Room={}){
 const job=opt.job??'swordsman',c=Campaign.newGame(job==='mage'||job==='elementalist'?'mage':'swordsman','standard',null);
 if(job!=='mage'&&job!=='swordsman')expect(c.switchProfession(job)).toBe(true);
 const b=c.getLoadout(),player={...b,setCounts:{[set]:count},stats:{...b.stats,...(opt.regen!==undefined?{staminaRegen:opt.regen}:{}),...(opt.crit!==undefined?{critChance:opt.crit}:{})}};
 const spawn={x:400,y:446},targets=opt.targets??[{x:488},{x:505}];
 const make=()=>new CombatSystem({player,spawn,width:1600,seed:57,difficulty:'standard',enemies:targets.map((t,i)=>({id:'foe'+i,pack:0,x:t.x,y:t.y??446,authoredMoves:true,
  definition:{...content.enemies.ashbone,moves:[],block:0,speed:0,hp:40000,poise:t.poise??3000,elite:t.elite,boss:t.boss}}))});
 let s=make();let frame=0;const w=new EventTarget() as Window;Object.defineProperty(w,'performance',{value:{now:()=>frame*1000/60}});
 const io=new InputController(w),events:CombatEvent[]=[];
 function drain(){const batch=s.drainEvents();events.push(...batch);return batch;}
 function step(n=1){for(let i=0;i<n;i++){++frame;s.update(fixed,io.sample());drain();}}
 function tap(code:string){io.setKey(code,true);step();io.setKey(code,false);step();}
 function swingOnPlayer(amount=23){const enemy=s.enemies[0];s.hit(s.player,{attacker:enemy,move:'isolated-incoming-swing',amount,poise:0,element:'physical',dir:-1,parryable:true});drain();}
 function until(check:()=>boolean,max=400){let i=0;while(!check()&&i++<max)step();expect(check()).toBe(true);}
 const triggers=()=>events.filter(e=>e.type==='action'&&e.phase==='resonance'&&e.moveId==='set-'+set);
 function saveAndRestore(){const cp=s.checkpoint();s.dispose();s=make();s.restore(structuredClone(cp));drain();return cp;}
 return {get s(){return s;},book:player,events,step,io,tap,until,drain,swingOnPlayer,triggers,saveAndRestore,close(){s.dispose();io.dispose();}};
}
export function fireFloor(count:number){
 const g=arena('hearth',count,{targets:[{x:488,boss:true},{x:505,boss:true}]});
 try{g.io.setKey('MouseHeavy',true);g.step(57);g.io.setKey('MouseHeavy',false);g.step(260);
  const original=g.events.find(e=>e.type==='hit'&&e.moveId==='sword_crescent'&&e.targetId==='foe0');expect(original).toBeDefined();
  const pulses=g.events.filter(e=>e.type==='zone'&&e.moveId==='set-hearth-trail'),hits=g.events.filter(e=>e.type==='hit'&&e.moveId==='set-hearth-trail');
  expect(g.s.snapshot.zones.some(z=>z.sourceMove==='set-hearth-trail')).toBe(false);
  return {triggers:g.triggers(),pulses,hits,hp:g.s.enemies[0].hp,poise:g.s.enemies[0].poise,
    ignited:g.events.filter(e=>e.type==='hit'&&e.moveId==='status_ignite'),base:original!};
 }finally{g.close();}
}
export function prayerSeal(count:number,elite:boolean){
 const g=arena('reliquary',count,{targets:[{x:470,elite,poise:8}]});
 try{const p=g.s.player,ult=g.book.skillDefinitions.find(s=>s.ultimate)!;
  // This is an accounting fixture: a true enemy contact wounds, real J breaks an active enemy.
  // Two paid skills' clocks + dodge/ult are explicitly seeded to distinguish exact minimum selection.
  // The separate actual town/room playtest exercises acquisition and normal cooldown spending.
  g.swingOnPlayer(p.maxHp*.51);g.step(22);const hp=p.hp;
  const arts=g.book.skillDefinitions.filter(s=>s.kind==='active'&&!s.ultimate).slice(0,2);
  p.cooldowns[arts[0].id]=5;p.cooldowns[arts[1].id]=8;p.cooldowns[ult.id]=2;p.cooldowns.dodge=1;
  g.tap('KeyJ');g.until(()=>g.events.some(e=>e.type==='message'&&['stagger','poise-break'].includes(e.kind??'')),80);
  return{healed:p.hp-hp,expected:p.maxHp*.1,short:p.cooldowns[arts[0].id],long:p.cooldowns[arts[1].id],ultimate:p.cooldowns[ult.id],dodge:p.cooldowns.dodge,events:g.triggers(),id:arts[0].id};
 }finally{g.close();}
}
export function starArrow(count:number){
 const g=arena('astral',count,{job:'elementalist',targets:[{x:575},{x:637,y:481}]});
 try{const p=g.s.player,normal=g.book.skillDefinitions.find(s=>s.kind==='active'&&!s.ultimate)!,ult=g.book.skillDefinitions.find(s=>s.ultimate)!;
  p.cooldowns[normal.id]=9;p.cooldowns[ult.id]=12;p.cooldowns.dodge=8;
  g.tap('KeyJ');g.step(20);g.tap('KeyJ');g.step(51);
  expect(g.events.some(e=>e.type==='zone'&&e.kind==='steam'&&e.targetId==='foe0')).toBe(true);
  return{triggers:g.triggers(),arrows:g.events.filter(e=>e.moveId==='set-astral-bolt'),normal:p.cooldowns[normal.id]+g.s.snapshot.time,ultimate:p.cooldowns[ult.id]+g.s.snapshot.time,dodge:p.cooldowns.dodge+g.s.snapshot.time};
 }finally{g.close();}
}
export function bell(count:number){
 // Heavy rooted probes remain in the same bell radius after both impacts.
 const g=arena('vigil',count,{targets:[{x:452,boss:true},{x:478,boss:true}]});
 try{for(const n of [0,1,2]){
   if(n===1)g.step(60);
   if(n===2)g.until(()=>g.s.snapshot.time>3.2);
   g.tap('KeyK');g.swingOnPlayer();g.step(26);
  }
  return{triggers:g.triggers(),parries:g.events.filter(e=>e.type==='parry'),hits:g.events.filter(e=>e.type==='hit'&&e.moveId==='set-vigil-wave'),ward:g.s.player.statuses.ward??0};
 }finally{g.close();}
}
export function wind(count:number,contact:boolean){
 const g=arena('gale',count,{regen:0,targets:[{x:449},{x:465}]});
 try{g.s.player.stamina=35;g.tap('ShiftLeft');if(contact)g.swingOnPlayer();g.step(14);
  const before=g.s.player.stamina,origin=g.triggers()[0],pending=g.s.checkpoint().resonance?.pending.find(p=>p.kind==='gale');g.step(110);
  return{triggers:g.triggers(),origin,pending,actual:g.s.player.stamina-before,world:g.s.snapshot.time,terminal:g.s.player.x,
   refunds:g.events.filter(e=>e.moveId==='set-gale-echo'&&e.phase==='refund'),hits:g.events.filter(e=>e.type==='hit'&&e.moveId==='set-gale-echo')};
 }finally{g.close();}
}
export function breaker(count:number){
 const g=arena('breaker',count,{targets:Array.from({length:5},(_,i)=>({x:488,y:425+i*6,boss:true})),crit:0});
 try{for(let frame=0;!g.s.snapshot.bloodMoon&&frame<520;frame++){
   if(frame%8===0){g.io.setKey('KeyJ',true);g.io.setKey('KeyJ',false);}g.step();
  }
  const surge=g.events.find(e=>e.type==='action'&&e.kind==='blood-moon'&&e.phase==='surge');expect(surge).toBeDefined();
  // No backstab/ordinary heavy before a real moon is allowed to prime this passive.
  const early=g.triggers().filter(e=>e.id<surge!.id);g.step(53);g.tap('KeyU');g.step(85);
  return{surge:surge!,early,triggers:g.triggers(),events:g.events,hits:g.events.filter(e=>e.type==='hit'&&e.moveId==='set-breaker-echo')};
 }finally{g.close();}
}
