import {describe,expect,it} from 'vitest';
import {choirCenserContact} from '../v6/support/legacy-choir-censer';
// The pre-v3 tape held J and depended on auto chaining. Isolate the earned third-blade
// death in the real simulation; the corpse, subsequent interruption and follow-up are live.
describe('灰港唱席：贯步的实际倒炉撞正面，后续普攻才有续斩窗口',()=>{
 it.each([[52,35],[61,42]] as const)('两个真实前推脚位均可兑现短窗口',(gap,open)=>{
  const r=choirCenserContact(0,gap);expect(r.killed).toBe(29);expect(r.wind).toBe(17);expect(r.relay).toBe(open);
  expect(r.journal.filter(e=>e.kind==='fallen-censer'&&e.phase==='shield-open')).toMatchObject([{tick:open,actorId:r.priest,targetId:r.guard,duration:.52}]);
  const state=r.states[open];expect(state.dead).toBe(true);expect(state.action).toBeUndefined();expect(state.stagger).toBeGreaterThan(.49);
  expect(state.lane).toBeLessThanOrEqual(32);expect(state.front).toBeLessThanOrEqual(45);expect(state.previous).toBeGreaterThan(45);
  expect(r.journal.find(e=>e.type==='hit'&&e.tick>open&&e.targetId===r.guard)).toMatchObject({moveId:'ground_1',data:{opening:true,blocked:false}});
 });
 it('同一实得存档从外线照样杀司祭，倒炉碰不到盾，后续仍是原真格挡与冲击',()=>{
  for(const r of [choirCenserContact(75),choirCenserContact(0,52,'ground_2'),choirCenserContact(0,52,'ground_3',80)]){
   expect(r.killed).toBeGreaterThan(r.wind);expect(r.relay).toBe(-1);expect(r.journal.filter(e=>e.kind==='fallen-censer')).toEqual([]);
   expect(r.journal.find(e=>e.actorId===r.guard&&e.phase==='strike')).toMatchObject({moveId:'bellpilgrim-1'});
  }
 });
});
