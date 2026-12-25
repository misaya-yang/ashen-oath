import {describe,expect,it} from 'vitest';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {BINDINGS,InputController} from '../../src/game/combat/bindings';
import { currentLoadout,freshState } from '../../src/domain/progression';
import {content} from '../../src/data/content';
import type { ActorViewState,ClassId,CombatEvent } from '../../src/shared/types';

const dt=1/60;
const contact=(e:CombatEvent)=>e.type==='hit'&&['riposte','mage_riposte'].includes(e.moveId||'');
function chamber(job:ClassId='swordsman',options:{actorX?:number,actorY?:number,sideY?:number,sideX?:number,imprint?:boolean,mainFirst?:boolean,boss?:boolean,actorElite?:boolean,sideElite?:boolean}={}){
 const state=freshState(job),book=currentLoadout(state);
 if(options.imprint!==false)book.passives.rootImprintCounter=1;
 // Explicit controlled unit case. Stationary catalog bodies keep real collision
 // and key handling; trigger(A/B) below injects an opposing contact at a known tick.
 const def={...content.enemies.ashbone,hp:600,speed:0,moves:[]};
 const a={id:'A',definition:{...def,...(options.actorElite?{elite:true,tier:'elite' as const}:{}),boss:options.boss??false},x:options.actorX??520,y:options.actorY??445,pack:0};
 const b={id:'B',definition:options.sideElite?{...def,elite:true,tier:'elite' as const}:def,x:options.sideX??495,y:options.sideY??445,pack:0};
 const s=new CombatSystem({player:book,width:1280,difficulty:'standard',spawn:{x:440,y:445},
  enemies:options.mainFirst?[a,b]:[b,a]});
 const A=s.enemies.find(e=>e.uid==='A')!,B=s.enemies.find(e=>e.uid==='B')!,p=s.player;
 const key=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
 const drain=()=>events.push(...s.drainEvents());
 const steps=(n:number)=>{for(let i=0;i<n;i++){s.update(dt,key.sample());drain();}};
 const until=(condition:()=>boolean,n=180)=>{for(let i=0;i<n&&!condition();i++)steps(1);expect(condition()).toBe(true);};
 const tap=(k:string)=>{key.setKey(k,true);key.setKey(k,false);};
 const trigger=(attacker:ActorViewState,piercing=false)=>{
  const prior=p.hp;
  s.hit(p,{attacker,move:'ashbone-0',amount:16,poise:16,knock:0,dir:-1,element:'physical',parryable:!piercing});drain();
  return prior-p.hp;
 };
 const guard=(attacker:ActorViewState)=>{
  tap(BINDINGS.parry[0]);steps(1);
  expect(p.statuses.guard).toBeGreaterThan(0);
  const start=events.length;
  expect(trigger(attacker)).toBe(0);
  expect(events.slice(start).filter(e=>e.type==='parry').map(e=>e.targetId)).toEqual([attacker.uid]);
 };
 const ordinaryBreak=(target:ActorViewState)=>{
  s.hit(target,{attacker:p,move:'reed_wave',amount:7,poise:target.maxPoise+1,knock:0,dir:1,element:'sword'});drain();
  expect(events.some(e=>e.targetId===target.uid&&e.text==='架势崩解')).toBe(true);
 };
 const arcRecords=()=>events.flatMap((e,i)=>e.kind==='imprint-counter'
  ? [{from:events.slice(0,i).reverse().find(contact)?.targetId,to:e.targetId,frame:e.time}]:[]);
 const executions=()=>events.filter(e=>e.type==='hit'&&e.moveId==='boss_execute').map(e=>e.targetId);
 const hitRecords=()=>events.filter(contact).map(e=>[e.targetId,e.amount,e.time]);
 const dispose=()=>{key.dispose();s.dispose();};
 return {s,A,B,p,book,key,events,executions,drain,steps,until,tap,trigger,guard,ordinaryBreak,arcRecords,hitRecords,dispose};
}
const origins=(h:ReturnType<typeof chamber>)=>h.arcRecords().map(({from,to})=>[from,to]);
const jobs:ClassId[]=['swordsman','mage'];
describe('折枝印必须来自同一次招架、同一反击、实际命中原受架者',()=>{
 it.each(jobs)('%s 架A后普通破B仍可对B处决但不能借A的折枝',job=>{
  const h=chamber(job,{sideElite:true});h.guard(h.A);h.ordinaryBreak(h.B);h.tap('KeyE');h.steps(46);
  expect(h.executions()).toEqual(['B']);expect(h.hitRecords()).toEqual([]); // E only takes the genuinely collapsed body.
  expect(origins(h),JSON.stringify({hits:h.hitRecords(),arcs:h.arcRecords()})).toEqual([]);
  h.dispose();
 });
 it('先擦B再同拍命中A时，物理剑扇两命中全保留，但弧必须从A起',()=>{
  const h=chamber();h.B.poise=5;h.guard(h.A);h.tap('KeyJ');h.steps(42);
  expect(h.hitRecords().map(e=>e[0])).toEqual(['B','A']);
  expect(h.hitRecords()[0][2]).toBe(h.hitRecords()[1][2]);
  // B's main fan contact itself breaks poise before the main A contact.
  const breakB=h.events.findIndex(e=>e.targetId==='B'&&e.kind==='stagger'&&e.text==='踉跄');
  expect(breakB).toBeGreaterThan(-1);
  expect(breakB).toBeLessThan(h.events.findIndex(e=>contact(e)&&e.targetId==='A'));
  expect(origins(h),JSON.stringify({hits:h.hitRecords(),arcs:h.arcRecords()})).toEqual([['A','B']]);
  h.dispose();
 });
 it('目标先接触时仍是一道老弧，主扇伤害不受刻印改动',()=>{
  const motion=(imprint:boolean)=>{
   const h=chamber('swordsman',{mainFirst:true,imprint});
   h.guard(h.A);h.tap('KeyJ');h.steps(42);
   const result={hits:h.hitRecords(),origins:origins(h)};h.dispose();return result;
  };
  const on=motion(true),off=motion(false);
  expect(on.hits).toEqual(off.hits);expect(on.origins).toEqual([['A','B']]);
  expect(off.origins).toEqual([]);
 });
 it.each(jobs)('%s 架A后由另一招重新破A，原招架处决已被普通窗口替代，不借印',job=>{
  const h=chamber(job,{mainFirst:true,actorElite:true,sideY:489,sideX:542});h.guard(h.A);
  h.ordinaryBreak(h.A);h.tap('KeyE');h.steps(46);
  expect(h.executions()).toEqual(['A']);expect(h.hitRecords()).toEqual([]);
  expect(origins(h),JSON.stringify({hits:h.hitRecords(),arcs:h.arcRecords()})).toEqual([]);
  h.dispose();
 });
 it('剥离A后的B→A两次独立破势不能复活原折枝',()=>{
  const h=chamber('swordsman',{mainFirst:true,actorElite:true,sideElite:true,sideY:489,sideX:542});h.guard(h.A);
  h.ordinaryBreak(h.B);h.ordinaryBreak(h.A);h.tap('KeyE');h.steps(46);
  expect(h.executions()).toEqual(['A']);expect(origins(h)).toEqual([]);h.dispose();
 });
 it('付费C自身同步追伤若打崩原敌，仍属于同一次成功招架',()=>{
  const h=chamber('swordsman',{mainFirst:true,actorElite:true,sideY:483,sideX:550});
  h.book.skills.bell_counter=1;h.book.equipped[3]='bell_counter';h.s.applyLoadout(h.book);
  h.A.poise=9;const paid=h.p.stamina;h.tap('KeyP');h.until(()=>h.p.statuses.guard>0);
  expect(h.p.stamina).toBeLessThan(paid);expect(h.p.cooldowns.bell_counter).toBeGreaterThan(0);
  expect(h.trigger(h.A)).toBe(0);
  expect(h.events.some(e=>e.type==='hit'&&e.targetId==='A'&&e.moveId==='bell_counter')).toBe(true);
  expect(h.events.some(e=>e.text==='架势崩解'&&e.targetId==='A')).toBe(true);
  h.tap('KeyJ');h.steps(44);expect(h.hitRecords().map(e=>e[0])).toContain('A');
  expect(origins(h)).toEqual([['A','B']]);h.dispose();
 });
 it('原目标处决门内但刀真落空、只擦B时不触发折枝',()=>{
  const h=chamber('swordsman',{actorY:489});
  h.guard(h.A);h.tap('KeyJ');h.steps(42);
  expect(h.hitRecords().map(e=>e[0])).toEqual(['B']);expect(origins(h)).toEqual([]);
  h.dispose();
 });
 it.each(jobs)('%s 原目标及时反击保留，即便受到无关打击后恢复，且换同职业装配不吞',job=>{
  const h=chamber(job,{mainFirst:true,sideY:490,sideX:542,actorX:500});h.guard(h.A);
  h.until(()=>h.p.invulnerable<=0);expect(h.trigger(h.B,true)).toBeGreaterThan(0);
  h.until(()=>h.p.stagger<=0);
  h.s.applyLoadout({...h.book,passives:{...h.book.passives}});
  expect(h.p.statuses.parryImprint).toBeGreaterThan(.08);
  h.tap('KeyJ');h.steps(52);
  expect(origins(h)).toEqual([['A','B']]);h.dispose();
 });
 it.each(jobs)('%s 窗口按命中拍检查，临近过期仍给普通处决但不救印',job=>{
  const h=chamber(job,{mainFirst:true,sideY:490,sideX:542});h.guard(h.A);
  h.until(()=>h.p.statuses.parryImprint>0&&h.p.statuses.parryImprint<=.064);
  h.tap('KeyJ');h.steps(50);
  expect(h.hitRecords().map(e=>e[0])).toContain('A');expect(origins(h)).toEqual([]);
  h.dispose();
 });
 it('已失效的A不会从普通破势B或复位跨场中复活',()=>{
  const h=chamber('swordsman',{sideElite:true});const before=h.s.checkpoint();
  // In the current field rules normal grunts stagger; an elite can actually
  // collapse and receive an ordinary E execution unrelated to the parry.
  const executeB=()=>{
   const offset=h.events.length;
   h.ordinaryBreak(h.B);h.tap(BINDINGS.interact[0]);h.steps(50);
   expect(h.events.slice(offset).filter(e=>e.type==='hit'&&e.moveId==='boss_execute').map(e=>e.targetId)).toEqual(['B']);
   expect(origins(h)).toEqual([]);
  };
  h.guard(h.A);h.until(()=>h.p.statuses.parryImprint===0);executeB();
  h.until(()=>!h.p.action);h.guard(h.A);
  expect(h.p.statuses.parryImprint).toBeGreaterThan(0);
  h.s.restore(before);expect(h.p.statuses.parryImprint||0).toBe(0);
  executeB();h.dispose();
 });
 it('已绑定的J在实际接触前受击中断，后续普通B不可延迟偷印',()=>{
  const h=chamber('swordsman',{mainFirst:true,sideElite:true,sideY:473,sideX:522});h.guard(h.A);
  h.until(()=>h.p.invulnerable<=0);h.tap('KeyJ');h.until(()=>h.p.action?.id==='riposte');
  expect(h.trigger(h.B,true)).toBeGreaterThan(0);
  h.until(()=>h.p.stagger<=0);h.ordinaryBreak(h.B);h.tap('KeyE');h.steps(45);
  expect(h.events.some(e=>e.moveId==='riposte'&&e.phase==='interrupted')).toBe(true);
  expect(h.executions()).toEqual(['B']);expect(origins(h)).toEqual([]);h.dispose();
 });
 it('下一次在冷却后真实接住B，会盖掉尚在倒计时的A并正确从B分枝',()=>{
  const h=chamber('mage');h.guard(h.A);expect(h.p.statuses.parryImprint).toBeGreaterThan(0);h.until(()=>!h.p.cooldowns.parry);
  // Same-key cooldown .62s outlasts .58s of paid imprint; only the actual second catch can arm B.
  expect(h.p.statuses.parryImprint).toBe(0);
  h.guard(h.B);h.tap('KeyJ');h.steps(46);
  expect(h.hitRecords().map(e=>e[0])).toEqual(['B']);expect(origins(h)).toEqual([['B','A']]);h.dispose();
  // Two *different*, legitimately off-cooldown guards can still overlap the first
  // imprint. This is the old crossover failure, not just a replacement after expiry.
  const twice=chamber('swordsman',{mainFirst:false,sideY:466,sideX:501});
  twice.book.skills.bell_counter=1;twice.book.equipped[3]='bell_counter';twice.s.applyLoadout(twice.book);
  twice.guard(twice.A);twice.until(()=>twice.p.invulnerable<=0);
  twice.tap('KeyP');twice.until(()=>twice.p.statuses.guard>0);
  expect(twice.p.statuses.parryImprint).toBeGreaterThan(0);
  expect(twice.trigger(twice.B)).toBe(0);twice.tap('KeyJ');twice.steps(52);
  expect(twice.events.filter(e=>e.type==='parry').map(e=>e.targetId)).toEqual(['A','B']);
  expect(origins(twice)).toEqual([['B','A']]);twice.dispose();
 });
 it('无真正招架时，错按早K或纯破势不产生折枝',()=>{
  const h=chamber('swordsman',{sideElite:true});h.tap(BINDINGS.parry[0]);h.steps(26);
  expect(h.trigger(h.A)).toBeGreaterThan(0);h.until(()=>!h.p.stagger);
  h.ordinaryBreak(h.B);h.tap('KeyE');h.steps(46);
  expect(h.events.filter(e=>e.type==='parry')).toHaveLength(0);
  expect(h.executions()).toEqual(['B']);
  expect(origins(h)).toEqual([]);h.dispose();
 });
 it.each([false,true])('持J政策不变：普通目标允许，首领必须新鲜按 (%s为首领)',boss=>{
  const h=chamber('swordsman',{mainFirst:true,sideY:491,sideX:550,boss});
  h.key.setKey('KeyJ',true);h.guard(h.A);h.steps(48);h.key.setKey('KeyJ',false);
  expect(h.hitRecords()).toEqual([]);expect(origins(h)).toEqual([]);h.dispose();
  const fresh=chamber('swordsman',{mainFirst:true,sideY:491,sideX:550,boss});
  fresh.guard(fresh.A);fresh.tap('KeyJ');fresh.steps(48);
  expect(fresh.hitRecords().map(e=>e[0])).toEqual(['A']);expect(origins(fresh)).toEqual([['A','B']]);fresh.dispose();
 });
 it('A正主的合法旁扫击破B，可开B普通反击而不能再发一次折枝',()=>{
  const h=chamber('mage',{mainFirst:true,sideElite:true,sideY:482,sideX:528});h.B.poise=1;
  h.guard(h.A);h.tap('KeyJ');h.until(()=>origins(h).length===1);
  expect(origins(h)).toEqual([['A','B']]);
  expect(h.events.some(e=>e.targetId==='B'&&e.text==='架势崩解')).toBe(true);
  h.until(()=>!h.p.action);h.tap('KeyE');h.steps(44);
  expect(h.hitRecords().map(e=>e[0])).toEqual(['A']);expect(h.executions()).toEqual(['B']);
  expect(origins(h)).toEqual([['A','B']]);h.dispose();
 });
});
