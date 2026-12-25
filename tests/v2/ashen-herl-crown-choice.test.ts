import {expect,it,describe} from 'vitest';
import {chiefBranch as run} from '../v6/support/legacy-chief-branches';
describe('赫尔二相 · 万棘加冕的真实缺口和环锋',()=>{
 it('缺口两侧实测：同一半径，偏角0.25无伤，偏角0.45被环锋打中',()=>{
 const yes=run('rootwarden','thorn_crown','near'),no=run('rootwarden','thorn_crown','outside');
 expect(yes.mark).toBe(91);expect(yes.fire).toBe(141);expect(yes.zones.filter(z=>z.t===141)).toEqual(no.zones.filter(z=>z.t===141));
 const ring=yes.zones.find(z=>z.kind==='graph-crown')!;expect(ring.r).toBe(305);expect(ring.gap).toBeCloseTo(Math.PI+.56,8);
 expect(yes.hits).toEqual([]);expect(no.hits).toEqual([[156,29]]);
 });
 it('垂直起跳越过环锋不会凭空制造反击，原地吃伤；从缺口步行也安全',()=>{
 const jump=run('rootwarden','thorn_crown','jump'),rest=run('rootwarden','thorn_crown','still'),gap=run('rootwarden','thorn_crown','gap');
 expect(jump.events.filter(v=>v.e.moveId==='jump'&&v.e.phase==='start')).toMatchObject([{tick:134}]);
 expect(jump.hits).toEqual([]);expect(rest.hits).toEqual([[156,29]]);expect(gap.hits).toEqual([]);
 expect(jump.events.some(v=>v.e.phase==='opening')).toBe(false);
 });});