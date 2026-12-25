import {describe,expect,it} from 'vitest';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {currentLoadout,freshState} from '../../src/domain/progression';
import type {ClassId,CombatEvent} from '../../src/shared/types';

function apparatus(hero:ClassId='swordsman'){
 const host=new EventTarget(),c=new CombatSystem({player:currentLoadout(freshState(hero)),enemies:[],width:1280,difficulty:'standard'});
 const input=new InputController(host as Window,undefined,()=>c.clearInput());
 const events:CombatEvent[]=[];
 const tick=(d=1/60)=>{const f=input.sample();c.update(d,f);events.push(...c.drainEvents());return f;};
 const steps=(n:number)=>{for(let i=0;i<n;i++)tick();};
 const pressed=(code:string)=>input.setKey(code,true),up=(code:string)=>input.setKey(code,false);
 const start=(e:CombatEvent)=>e.actorId==='player'&&e.type==='action'&&e.phase==='start';
 const starts=()=>events.filter(start).map(e=>e.moveId!);
 const pointer=(kind:string)=>{
  const p=new Event(kind,{cancelable:true});
  Object.defineProperties(p,{pointerType:{value:'mouse'},button:{value:2},target:{value:{tagName:'CANVAS'}}});host.dispatchEvent(p);
 };
 return {host,c,input,tick,steps,pressed,up,starts,events,pointer,dispose:()=>{input.dispose();c.dispose();}};
}

describe('指针中断不是抬起',()=>{
 it.each(['swordsman','mage'] as const)('满蓄 %s 意外取消没有资源或延迟释放，新键盘移动不断',hero=>{
  const h=apparatus(hero);try{
   const charge=hero==='mage'?'mage_charge':'sword_charge',jab=hero==='mage'?'mage_spark':'ground_1';
   h.pressed('TouchLight');h.steps(89);h.pressed('KeyW');h.tick();
   expect(h.c.player.action?.id).toBe(charge);
   const {y,mana,stamina}=h.c.player;h.input.cancelPointerKey('TouchLight');
   expect(h.tick()).toMatchObject({light:false,lightCancelled:true,heavyReleased:false,y:-1});
   expect(h.c.player.y).toBeLessThan(y);expect([h.c.player.mana,h.c.player.stamina]).toEqual([mana,stamina]);
   expect(h.c.player.action).toBeFalsy();h.steps(75);
   expect(h.starts()).toEqual([jab,charge]);expect(h.events.some(e=>e.type==='action'&&e.moveId===charge&&e.phase==='interrupted')).toBe(true);
  }finally{h.dispose();}
 });
 it('同采样触下又中断不造重击；独立 J 与真实首次普攻边均保留',()=>{
  const h=apparatus();try{
   h.pressed('TouchLight');h.input.cancelPointerKey('TouchLight');h.pressed('KeyJ');h.up('KeyJ');
   const f=h.tick();expect(f.events?.map(e=>e.kind)).toEqual(['light','light']);expect(f.light).toBe(false);
   h.steps(45);expect(h.starts()).toEqual(['ground_1','ground_2']);
  }finally{h.dispose();}
 });
 it('已真实抬起的蓄力与同采样后来的触下取消分开；只有第一次合法满刀',()=>{
  const h=apparatus();try{
   h.pressed('TouchLight');h.steps(89);expect(h.c.player.action?.id).toBe('sword_charge');
   h.up('TouchLight');h.pressed('TouchLight');h.input.cancelPointerKey('TouchLight');h.tick();
   h.steps(90);expect(h.starts().filter(x=>x==='sword_crescent')).toHaveLength(1);
   expect(h.events.filter(e=>e.moveId==='sword_charge'&&e.phase==='interrupted')).toHaveLength(0);
   expect(h.starts().filter(x=>x==='sword_charge')).toHaveLength(1);
  }finally{h.dispose();}
 });
 it('反序：先 cancel 老满蓄，再次按下并真实松手，不可让后一个 release 救回旧满刀',()=>{
  const h=apparatus();try{
   h.pressed('TouchLight');h.steps(89);h.input.cancelPointerKey('TouchLight');
   h.pressed('TouchLight');h.up('TouchLight');h.tick();h.steps(90);
   expect(h.starts().filter(x=>x==='sword_crescent')).toHaveLength(0);
   expect(h.events.filter(e=>e.moveId==='sword_charge'&&e.phase==='interrupted')).toHaveLength(1);
  }finally{h.dispose();}
 });
 it('真正抬起已付费释放后，迟来的 cancel 不能撤回攻击/再次扣费',()=>{
  const h=apparatus();try{
   h.pressed('TouchLight');h.steps(89);const before=h.c.player.stamina;h.up('TouchLight');h.tick();
   expect(h.starts().at(-1)).toBe('sword_crescent');expect(h.c.player.stamina).toBe(before-9);
   h.input.cancelPointerKey('TouchLight');expect(h.tick().lightCancelled).not.toBe(true);
   h.steps(80);expect(h.starts()).toEqual(['ground_1','sword_charge','sword_crescent']);
   expect(h.events.some(e=>e.type==='action'&&e.phase==='strike'&&e.moveId==='sword_crescent')).toBe(true);
  }finally{h.dispose();}
 });
 it('触摸中断但 J 早已共同按住；仅 J 真实松开出一次满刀',()=>{
  const h=apparatus();try{
   h.pressed('TouchLight');h.steps(72);h.pressed('KeyJ');h.steps(14);
   h.input.cancelPointerKey('TouchLight');const f=h.tick();expect(f.light).toBe(true);expect(f.lightCancelled).not.toBe(true);expect(f.events).toBeUndefined();
   expect(h.c.player.action?.id).toBe('sword_charge');h.up('KeyJ');h.tick();h.steps(50);
   expect(h.starts()).toEqual(['ground_1','sword_charge','sword_crescent']);
  }finally{h.dispose();}
 });
 it.each([['pointerup',33,'sword_heavy'],['pointerup',56,'sword_crescent'],['pointercancel',56,null]] as const)
 ('鼠标右键保留直接蓄力及独立终止契约：%s @%i 帧',(terminal,ticks,expected)=>{
  const h=apparatus();try{
   h.pointer('pointerdown');h.steps(ticks);h.pointer(terminal);const f=h.tick();h.steps(60);
   expect(f.events?.map(e=>e.kind)).toEqual([expected?'heavy-release':'heavy-cancel']);
   expect(f.heavyReleased).toBe(!!expected);expect(h.starts()).toEqual(expected?['sword_charge',expected]:['sword_charge']);
  }finally{h.dispose();}
 });
});
