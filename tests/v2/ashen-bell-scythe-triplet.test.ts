import {expect,it,describe} from 'vitest';
import {chiefBranch as run} from '../v6/support/legacy-chief-branches';
it('三镰各有真接触和收镰再举；站满仍吃旧伤，早格能中且不虚画后续挥',()=>{
 const a=run('bellsaint','bellsaint-4','still'),g=run('bellsaint','bellsaint-4','guard'),s=run('bellsaint','bellsaint-4','side');
 expect(a.mark).toBe(91);expect(a.hits).toEqual([[136,23],[177,23]]);expect(a.views[136]).toMatchObject({frame:19,phase:'active'});
 expect(a.views[177]).toMatchObject({frame:19,phase:'active'});expect(g.answer).toBe(136);expect(g.hits).toEqual([]);expect(s.hits).toEqual([]);
 expect(g.views[136].hitstop).toBeGreaterThan(.09);expect(g.views[137].phase).toBeUndefined();
});
it('同一真前缀：收镰中窄进出无伤，三拍空完可追刀，跨进真正后刃仍吃伤',()=>{
 const a=run('bellsaint','bellsaint-4','gap'),b=run('bellsaint','bellsaint-4','late');
 expect(a.views.slice(135,137).map(v=>v.frame)).toEqual([17,19]);expect(a.views.slice(148,155).map(v=>v.frame)).toEqual([23,24,24,14,16,17,19]);
 expect(a.hits).toEqual([]);expect(a.events.filter(x=>x.e.phase==='opening')).toMatchObject([{tick:191,e:{duration:1}}]);
 expect(a.dealt[0]).toEqual([196,'ground_1',31,1,true]);expect(b.hits).toEqual([[154,23]]);expect(b.dealt[0].at(-1)).toBe(false);
});