import {describe,expect,it} from 'vitest';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {currentLoadout,freshState} from '../../src/domain/progression';

function makePad(index:number,id='controller-'+index){return {index,id,connected:true,mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false}))};}
function apparatus(){
 const win=new EventTarget(),pad=makePad(0);
 const status={attached:true,clears:0,other:null as ReturnType<typeof makePad>|null};
 Object.defineProperty(win,'navigator',{value:{getGamepads:()=>[status.attached?pad:null,status.other]}});
 const s=new CombatSystem({player:currentLoadout(freshState('swordsman')),enemies:[],width:1280,difficulty:'standard'});
 const i=new InputController(win as Window,undefined,()=>{status.clears++;s.clearInput()},()=>s.player.action?.id==='sword_charge');
 const tick=(dt=1/60)=>{const f=i.sample();s.update(dt,f);return f};
 const disconnect=(p=pad)=>{const e=new Event('gamepaddisconnected');Object.defineProperty(e,'gamepad',{value:{...p,connected:false}});win.dispatchEvent(e);};
 return {win,pad,status,s,i,tick,disconnect,dispose:()=>{i.dispose();s.dispose()}};
}
const starts=(s:CombatSystem)=>s.drainEvents().filter(e=>e.actorId==='player'&&e.type==='action'&&e.phase==='start').map(e=>e.moveId);
describe('手柄断连只退役自己；实际失焦仍全清',()=>{
 it('保住键盘持续的上移和同拍触控闪避；真失焦仍清',()=>{
  const h=apparatus();try{
   h.tick();h.i.setKey('KeyW',true);expect(h.tick().y).toBe(-1);
   h.i.setKey('TouchDodge',true);h.i.setKey('TouchDodge',false);h.status.attached=false;
   expect(h.tick()).toMatchObject({y:-1,dodge:true,events:[{kind:'dodge',x:0,y:-1,slot:null}]});
   expect(h.tick()).toMatchObject({y:-1,dodge:false});expect(h.status.clears).toBe(0);
   h.win.dispatchEvent(new Event('blur'));expect(h.tick().y).toBe(0);expect(h.status.clears).toBe(1);
  }finally{h.dispose()}
 });
 it('键盘 J 蓄力遇静默手柄掉线不断；只有真实松 J 才出重刀',()=>{
  const h=apparatus();try{
   h.tick();h.i.setKey('KeyJ',true);for(let i=0;i<89;i++)h.tick();
   h.status.attached=false;const f=h.tick();
   expect([f.light,f.lightCancelled??false,h.s.player.action?.id]).toEqual([true,false,'sword_charge']);
   h.i.setKey('KeyJ',false);expect(h.tick().light).toBe(false);for(let i=0;i<60;i++)h.tick();
   expect(starts(h.s)).toEqual(['ground_1','sword_charge','sword_crescent']);
  }finally{h.dispose()}
 });
 it('只握住 X 时断连：不能伪造重刀，也不能遗留蓄力',()=>{
  const h=apparatus();try{
   h.tick();h.pad.buttons[2].pressed=true;for(let i=0;i<88;i++)h.tick();
   const paid=h.s.player.stamina;expect(h.s.player.action?.id).toBe('sword_charge');h.status.attached=false;
   expect(h.tick()).toMatchObject({light:false,lightCancelled:true,heavyReleased:false,padLost:[{epoch:1}]});
   expect(h.s.player.stamina).toBe(paid);for(let i=0;i<100;i++)h.tick();
   expect(h.s.player.action).toBeFalsy();expect(h.status.clears).toBe(0);
   const ev=h.s.drainEvents().filter(x=>x.actorId==='player'&&x.type==='action');
   expect(ev.filter(x=>x.phase==='start').map(x=>x.moveId)).toEqual(['ground_1','sword_charge']);
   expect(ev.filter(x=>x.moveId==='sword_charge').map(x=>x.phase)).toEqual(['start','interrupted']);
  }finally{h.dispose()}
 });
 it('暂停期间只轮询且设备退役，恢复全清不会漏入按键；新鲜键盘输入仍立即开始',()=>{
  const h=apparatus();try{
   h.tick();h.pad.buttons[2].pressed=true;
   for(let i=0;i<48;i++)h.tick();h.i.setKey('KeyW',true);h.tick();
   expect(h.s.player.action?.id).toBe('sword_charge');
   // Runtime.presentPanel calls clear; Scenes while paused only polls;
   // Runtime.closePanel calls clear again, before returning to sample.
   h.i.clear();expect(h.s.player.action).toBeFalsy();
   const fresh=makePad(1);fresh.buttons[2].pressed=true;
   h.status.attached=false;h.status.other=fresh;h.i.pollGamepad();h.i.clear();
   const f=h.tick();expect(f).toMatchObject({x:0,y:0,heavy:false,heavyPressed:false,heavyReleased:false});
   expect(f.padLost).toBeUndefined();expect(h.status.clears).toBe(2);
   h.i.setKey('KeyJ',true);expect(h.tick()).toMatchObject({lightPressed:true,heavy:false});
   expect(starts(h.s)).toEqual(['ground_1','sword_charge','ground_1']);
  }finally{h.dispose()}
 });
 it('真的松键也不能藏着已退役手柄的未执行缓冲；键盘新命令可照常执行',()=>{
  const h=apparatus();try{
   h.tick();h.pad.buttons[0].pressed=true;h.i.pollGamepad();h.i.setKey('KeyJ',true);h.i.setKey('KeyJ',false);
   const press=h.tick(1/120);expect(press.events).toMatchObject([{kind:'jump',padEpoch:1},{kind:'light'}]);
   expect(h.s.player.action).toBeFalsy();expect(h.s.player.z).toBe(0);
   h.pad.buttons[0].pressed=false;h.i.pollGamepad();h.status.attached=false;
   const f=h.tick(1/120);
   expect(f).toMatchObject({jump:false,lightPressed:false,padLost:[{epoch:1,heavy:'none'}]});
   for(let i=0;i<40;i++)h.tick();
   const events=h.s.drainEvents().filter(e=>e.actorId==='player');
   expect(events.filter(e=>e.type==='action'&&e.phase==='start').map(e=>e.moveId)).toEqual(['ground_1']);
   expect(events.some(e=>e.type==='land'||e.moveId==='jump')).toBe(false);expect(h.status.clears).toBe(0);
   expect(h.s.player.z).toBe(0);
  }finally{h.dispose()}
 });
 it('下标较低的第二手柄不抢已选设备；同槽同型号的新包装对象真实松 X 仍释放满蓄',()=>{
  const h=apparatus();try{
   h.status.attached=false;const active=makePad(1);h.status.other=active;h.tick();
   active.buttons[2].pressed=true;for(let i=0;i<89;i++)h.tick();
   h.status.attached=true;h.pad.buttons[1].pressed=true;
   expect(h.tick()).toMatchObject({light:true,lightPressed:false,dodge:false});expect(h.s.player.action?.id).toBe('sword_charge');
   h.status.other=makePad(1);const up=h.tick();expect(up.light).toBe(false);expect(up.lightCancelled).not.toBe(true);expect(up.padLost).toBeUndefined();
   expect(starts(h.s)).toEqual(['ground_1','sword_charge','sword_crescent']);
  }finally{h.dispose()}
 });
 it.each([false,true])('同槽换接（同型号真实事件=%s）只取消，不以新设备的中立作为松键',sameModel=>{
  const h=apparatus();try{
   h.tick();h.pad.buttons[2].pressed=true;for(let i=0;i<89;i++)h.tick();
   const next=makePad(0,sameModel?h.pad.id:'replaced-player-pad');
   h.status.attached=false;h.status.other=next;next.axes[0]=.82;next.buttons[2].pressed=true;
   if(sameModel)h.disconnect();
   const paid=h.s.player.stamina;
   expect(h.tick()).toMatchObject({x:0,heavyReleased:false,light:false,lightPressed:false,lightCancelled:true,padLost:[{epoch:1}]});
   expect(h.s.player.action).toBeFalsy();expect(h.s.player.stamina).toBe(paid);
   expect(h.tick()).toMatchObject({x:0,light:false,lightPressed:false});
   next.axes[0]=0;next.buttons[2].pressed=false;expect(h.tick()).toMatchObject({x:0,light:false,lightPressed:false});
   next.buttons[2].pressed=true;expect(h.tick()).toMatchObject({light:true,lightPressed:true,events:[{kind:'light',padEpoch:2}]});
   expect(starts(h.s)).toEqual(['ground_1','sword_charge','ground_1']);
  }finally{h.dispose()}
 });
 it.each([false,true])('与触控真共持 X：断连时不吞仍未执行的单一攻击边（已经半步采样=%s）',sampled=>{
  const h=apparatus();try{
   h.tick();h.pad.buttons[2].pressed=true;h.i.pollGamepad();
   if(sampled){expect(h.tick(1/120).events).toMatchObject([{kind:'light',padEpoch:1}]);expect(h.s.player.action).toBeFalsy();}
   h.i.setKey('TouchLight',true);h.status.attached=false;h.disconnect();
   expect(h.tick(sampled?1/120:1/60).light).toBe(true);
   expect(h.s.player.action?.id).toBe('ground_1');
   for(let i=0;i<89;i++)h.tick();
   expect(h.s.player.action?.id).toBe('sword_charge');
   h.i.setKey('TouchLight',false);expect(h.tick().light).toBe(false);
   expect(starts(h.s)).toEqual(['ground_1','sword_charge','sword_crescent']);
  }finally{h.dispose()}
 });
 it('手柄已正常松 X、触控仍持有，此时拔插不能退役半步内已交接的攻击',()=>{
  const h=apparatus();try{
   h.tick();h.pad.buttons[2].pressed=true;h.tick(1/120);
   h.i.setKey('TouchLight',true);h.pad.buttons[2].pressed=false;h.i.pollGamepad();
   h.status.attached=false;h.disconnect();expect(h.tick(1/120).light).toBe(true);
   expect(h.s.player.action?.id).toBe('ground_1');h.i.setKey('TouchLight',false);
   for(let i=0;i<60;i++)h.tick();expect(starts(h.s)).toEqual(['ground_1']);
  }finally{h.dispose()}
 });
 it('只交接真正持续按住的一次 X：同帧早已抬离的旧按压不随它过户',()=>{
  const h=apparatus();try{
   h.tick();h.pad.buttons[2].pressed=true;h.i.pollGamepad();h.pad.buttons[2].pressed=false;h.i.pollGamepad();
   h.pad.buttons[2].pressed=true;h.i.pollGamepad();h.i.setKey('TouchLight',true);h.status.attached=false;h.disconnect();
   expect(h.tick().events?.map(e=>e.kind)).toEqual(['light']);
   h.i.setKey('TouchLight',false);for(let i=0;i<70;i++)h.tick();expect(starts(h.s)).toEqual(['ground_1']);
  }finally{h.dispose()}
 });
 it('X 发起，J 在其掉线前共同按住；只在 J 实际松开扣九点出一刀',()=>{
  const h=apparatus();try{
   h.tick();h.pad.buttons[2].pressed=true;for(let i=0;i<72;i++)h.tick();
   h.i.setKey('KeyJ',true);for(let i=0;i<12;i++)h.tick();
   const before=h.s.player.action?.elapsed;expect(before).toBeGreaterThan(.80);
   const paid=h.s.player.stamina;h.status.attached=false;h.disconnect();
   const f=h.tick();expect(f).toMatchObject({light:true,lightPressed:false,padLost:[{epoch:1}]});expect(f.lightCancelled).not.toBe(true);
   expect(h.s.player.action?.id).toBe('sword_charge');expect(h.s.player.action?.elapsed).toBeGreaterThan(before!);
   expect(h.s.player.stamina).toBe(paid);
   h.i.setKey('KeyJ',false);expect(h.tick().light).toBe(false);
   expect(h.s.player.stamina).toBe(paid-9);expect(starts(h.s)).toEqual(['ground_1','sword_charge','sword_crescent']);
  }finally{h.dispose()}
 });
 it('键盘先发起再松掉，手柄最后持有，真断连不出假重刀',()=>{
  const h=apparatus();try{
   h.tick();h.i.setKey('KeyJ',true);h.tick();h.pad.buttons[2].pressed=true;h.tick();
   h.i.setKey('KeyJ',false);expect(h.tick().light).toBe(true);for(let i=0;i<81;i++)h.tick();
   h.status.attached=false;expect(h.tick()).toMatchObject({light:false,lightCancelled:true,padLost:[{epoch:1}]});
   expect(starts(h.s)).toEqual(['ground_1','sword_charge']);expect(h.s.player.action).toBeFalsy();
  }finally{h.dispose()}
 });
 it('断连后才按 J，即便同一次采样也不能继承旧蓄力进度',()=>{
  const h=apparatus();try{
   h.tick();h.pad.buttons[2].pressed=true;for(let i=0;i<89;i++)h.tick();
   h.status.attached=false;h.disconnect();h.i.setKey('KeyJ',true);
   expect(h.tick()).toMatchObject({light:true,lightPressed:true,lightCancelled:true,padLost:[{epoch:1}]});
   expect(h.s.player.action?.id).toBe('ground_1');expect(h.s.player.action?.elapsed).toBeLessThan(.04);
   const ev=h.s.drainEvents().filter(e=>e.type==='action');
   expect(ev.filter(e=>e.phase==='start').map(e=>e.moveId)).toEqual(['ground_1','sword_charge','ground_1']);
   expect(ev.filter(e=>e.moveId==='sword_charge').map(e=>e.phase)).toEqual(['start','interrupted']);
  }finally{h.dispose()}
 });
 it('同设备已经真正松 X 才断连，先于移除发生的释放不能被吞',()=>{
  const h=apparatus();try{
   h.tick();h.pad.buttons[2].pressed=true;for(let i=0;i<89;i++)h.tick();
   h.pad.buttons[2].pressed=false;h.i.pollGamepad();h.status.attached=false;h.disconnect();
   const f=h.tick();expect(f).toMatchObject({light:false,padLost:[{epoch:1}]});expect(f.lightCancelled).not.toBe(true);
   expect(starts(h.s)).toEqual(['ground_1','sword_charge','sword_crescent']);
  }finally{h.dispose()}
 });
});
