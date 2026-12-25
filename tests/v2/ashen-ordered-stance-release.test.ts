import {describe,expect,it} from 'vitest';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {RecordedInput as InputController} from '../v6/support/replayClock';
import {currentLoadout,freshState} from '../../src/domain/progression';
import {content} from '../../src/data/content';
import type {CombatEvent} from '../../src/shared/types';

const dt=1/60;
function apparatus(job:'swordsman'|'mage'='swordsman',enemy=false){
 const s=new CombatSystem({width:1280,difficulty:'standard',player:currentLoadout(freshState(job)),
  enemies:enemy?[{id:'g',x:670,y:450,pack:0,definition:{...content.enemies.ashbone,speed:0,moves:[]}}]:[]});
 const key=new InputController(new EventTarget() as Window),log:CombatEvent[]=[];
 const tick=(d=dt)=>{const f=key.sample();s.update(d,f);log.push(...s.drainEvents());return f;};
 const steps=(n:number)=>{for(let i=0;i<n;i++)tick();};
 const tap=(k:string)=>{key.setKey(k,true);key.setKey(k,false);};
 const hold=(stepsN:number)=>{key.setKey('MouseHeavy',true);steps(stepsN);};
 const split=()=>log.filter(e=>e.type==='action'&&e.actorId==='player'&&e.phase==='start').map(e=>e.moveId);
 const stop=()=>{key.dispose();s.dispose();};
 return {s,key,tap,tick,steps,hold,split,log,stop};
}
describe('右键蓄力：按住中点J不偷换已废止的快拔；跨步、停顿与防御优先',()=>{
 it.each([9,31])('短持及满蓄先J后松右键，都只执行一次合法释放 (%s拍)',turn=>{
  const b=apparatus();b.hold(turn===31?54:turn);const t=b.s.snapshot.time,st=b.s.player.stamina,move=turn===31?'sword_crescent':'sword_heavy';
  b.tap('KeyJ');b.key.setKey('MouseHeavy',false);
  const packet=b.tick();
  expect(packet.events?.map(e=>e.kind)).toEqual(['light','heavy-release']);
  expect(packet.heavy).toBe(false);expect(b.split()).toEqual(['sword_charge',move]);
  expect(b.log.find(q=>q.moveId===move&&q.phase==='start')!.time-t).toBeCloseTo(dt,8);
  expect(st-b.s.player.stamina).toBeCloseTo(9,8);
  b.steps(40);expect(b.split()).toEqual(['sword_charge',move]);b.stop();
 });
 it.each([[9,'sword_heavy'],[31,'sword_crescent']] as const)('先松I仍是释放招而非快拔 (%s拍)',(turn,move)=>{
  const b=apparatus();b.hold(turn===31?54:turn);b.key.setKey('MouseHeavy',false);b.tap('KeyJ');
  expect(b.tick().events?.map(e=>e.kind)).toEqual(['heavy-release','light']);
  b.steps(40);expect(b.split().slice(0,2)).toEqual(['sword_charge',move]);expect(b.split()).not.toContain('stance_draw');b.stop();
 });
 it('从未达.08的前架和同帧才按I不记作已成立',()=>{
  for(const already of [0,3]){
   const a=apparatus();
   if(already)a.hold(already);else a.key.setKey('MouseHeavy',true);
   a.tap('KeyJ');a.key.setKey('MouseHeavy',false);a.tick();a.steps(42);
   expect(a.split().slice(0,2)).toEqual(['sword_charge','sword_heavy']);expect(a.split()).not.toContain('stance_draw');a.stop();
  }
 });
 it('重复J真正下沿只记最先那次，不在长轴高频时叠第二招',()=>{
  const a=apparatus();a.hold(8);a.tap('KeyJ');a.tap('KeyJ');a.key.setKey('MouseHeavy',false);a.tick();a.steps(35);
  expect(a.split()).toEqual(['sword_charge','sword_heavy']);a.stop();
 });
 it('J只有持续没有新边时不取得优先权',()=>{
  const a=apparatus();a.hold(54);a.key.setKey('KeyJ',true);
  // Only the held level reaches combat, not a new press in the release packet.
  a.key.sample();a.key.setKey('MouseHeavy',false);
  const packet=a.tick();expect(packet.light).toBe(true);
  expect(packet.events?.map(e=>e.kind)).toEqual(['heavy-release']);
  a.key.setKey('KeyJ',false);a.steps(50);
  expect(a.split()).not.toContain('stance_draw');expect(a.split()).toContain('sword_crescent');a.stop();
 });
 it.each([[true,'ShiftLeft','dodge'],[false,'ShiftLeft','dodge'],[true,'KeyK','parry'],[false,'KeyK','parry']] as const)
 ('真实防御边仍先清旧进攻且只按一拍一命令 (%s %s)',(first,cmd,move)=>{
  const b=apparatus();b.hold(9);
  if(first)b.tap(cmd);
  b.tap('KeyJ');b.key.setKey('MouseHeavy',false);
  if(!first)b.tap(cmd);
  const t=b.s.snapshot.time;b.tick();
  expect(b.split()).toEqual(['sword_charge',move]);
  expect(b.log.filter(e=>e.phase==='start'&&e.time>t)).toHaveLength(1);
  b.steps(30);expect(b.split()).not.toContain('stance_draw');b.stop();
 });
 it('无固定步时先挂住队列；真实命中停顿后只释放一次重击',()=>{
  const a=apparatus('swordsman',true);a.hold(9);
  const p=a.s.player;
  a.s.hit(a.s.enemies[0],{attacker:p,move:'already-fired',dir:1,element:'physical',amount:4,poise:1});
  expect(a.s.snapshot.hitstop).toBeGreaterThan(0);
  const left=a.s.snapshot.time;
  a.tap('KeyJ');a.key.setKey('MouseHeavy',false);a.tick(dt*.35);
  expect(a.s.snapshot.time).toBe(left);expect(a.split()).toEqual(['sword_charge']);
  a.tick(dt*.65);
  expect(a.s.snapshot.time).toBe(left);
  a.steps(40);expect(a.split()).toEqual(['sword_charge','sword_heavy']);a.stop();
 });
 it.each([[true,false],[false,false],[true,true],[false,true]] as const)
 ('不同采样 .35/.65 未走一步也按先后保留；先J=%s 有停顿=%s',(jFirst,hitstop)=>{
  const a=apparatus('swordsman',hitstop);a.hold(9);
  if(hitstop){
   a.s.hit(a.s.enemies[0],{attacker:a.s.player,move:'already-fired',dir:1,element:'physical',amount:4,poise:1});
   expect(a.s.snapshot.hitstop).toBeGreaterThan(0);
  }
  const t=a.s.snapshot.time;
  const pressJ=()=>a.tap('KeyJ'),up=()=>a.key.setKey('MouseHeavy',false);
  if(jFirst)pressJ();else up();
  expect(a.tick(dt*.35).events?.map(e=>e.kind)).toEqual([jFirst?'light':'heavy-release']);
  expect(a.split()).toEqual(['sword_charge']);expect(a.s.snapshot.time).toBe(t);
  if(jFirst)up();else pressJ();
  expect(a.tick(dt*.65).events?.map(e=>e.kind)).toEqual([jFirst?'heavy-release':'light']);
  if(hitstop)expect(a.s.snapshot.time).toBe(t);
  else expect(a.s.snapshot.time-t).toBeCloseTo(dt,8);
  a.steps(40);
  expect(a.split().slice(0,2)).toEqual(['sword_charge','sword_heavy']);
  expect(a.split().filter(id=>id==='stance_draw')).toHaveLength(0);
  a.stop();
 });
 it('原态被队首限制并已释放时，旧标记不迁移到下一段新抱锋',()=>{
  const a=apparatus();a.hold(9);a.tap('KeyU');a.tap('KeyJ');a.key.setKey('MouseHeavy',false);a.tick();
  expect(a.split()).toEqual(['sword_charge','sword_heavy']);a.steps(45);
  a.hold(10);a.key.setKey('MouseHeavy',false);a.tick();a.steps(30);
  expect(a.split()).toEqual(['sword_charge','sword_heavy','sword_charge','sword_heavy']);a.stop();
 });
 it('键盘和触屏同时按住时只有最终聚合松键才能结束抱锋',()=>{
  const a=apparatus();a.hold(9);a.key.setKey('TouchHeavy',true);a.key.setKey('MouseHeavy',false);
  a.tap('KeyJ');a.key.setKey('TouchHeavy',false);a.tick();a.steps(40);
  expect(a.split()).toEqual(['sword_charge','sword_heavy']);a.stop();
 });
 it('法师仍按现有松I棱光，不接受剑士专用标签',()=>{
  const a=apparatus('mage');a.hold(12);a.tap('KeyJ');a.key.setKey('MouseHeavy',false);a.tick();a.steps(46);
  expect(a.split().slice(0,2)).toEqual(['mage_charge','mage_prism']);expect(a.split()).not.toContain('stance_draw');a.stop();
 });
});
