import {expect,it,describe} from 'vitest';
import {chiefBranch as run} from '../v6/support/legacy-chief-branches';
describe('赫尔新图谱：深根突刺从提示到真实位移',()=>{
 it('提示贯穿四百像素，敌人实际突进后而非启手帧才伤害',()=>{
 const a=run('rootwarden','root_lunge','still'),z=a.zones.find(z=>z.kind==='tell-charge')!;
 expect(z).toMatchObject({t:16,x:700,y:445,dir:-1});expect(a.fire).toBe(47);
 expect(a.hits).toEqual([[54,25]]);expect(a.frames[46].hp).toBe(a.frames[53].hp);
 expect(a.frames[53].hp-a.frames[54].hp).toBe(25);
 });
 it('错开真实冲锋线后原招仍释放，失手留下零点六秒追击窗',()=>{
 const caught=run('rootwarden','root_lunge','still'),out=run('rootwarden','root_lunge','side');
 expect(out.mark).toBe(caught.mark);expect(out.fire).toBe(caught.fire);expect(out.hits).toEqual([]);
 expect(out.events.filter(v=>v.e.phase==='opening')).toMatchObject([{tick:74,e:{moveId:'root_lunge',duration:.6}}]);
 expect(caught.events.some(v=>v.e.phase==='opening')).toBe(false);
 });
 it('现行深根突刺可以精准格挡，根刺裂缝不能；不混淆两种招式',()=>{
 const guard=run('rootwarden','root_lunge','guard'),cracks=run('rootwarden','spike_eruption','guard');
 expect(guard.answer).toBe(54);expect(guard.hits).toEqual([]);
 expect(cracks.answer).toBe(-1);expect(cracks.hits).toEqual([[63,18],[102,18]]);
 });
});