import {expect,it,describe} from 'vitest';
import {chiefBranch as run} from '../v6/support/legacy-chief-branches';
it('真终战第二相，肩后重合仍真架；中立鲜J用原反击，不改已经明确回身的物理命中',()=>{
 const auto=run('ringless','ringless-6','guard'),wrong=run('ringless','ringless-6','wrong'),front=run('ringless','ringless-6','near');
 expect(auto.mark).toBe(91);expect(auto.answer).toBe(133);expect(auto.answer).toBe(wrong.answer);
 expect(auto.frames.slice(0,137)).toEqual(wrong.frames.slice(0,137));expect(auto.hits).toEqual([]);
 expect(auto.dealt).toEqual([[157,'riposte',58,-1,true]]);expect(wrong.dealt).toEqual([[160,'ground_1',37,1,true]]);
 expect(front.dealt).toEqual([[157,'riposte',49,1,true]]);
});
it('未命中的L、预按旧J、窗口晚了和仍在普通正线的反击，各自保持原路径',()=>{
 const late=run('ringless','ringless-6','late'),pre=run('ringless','ringless-6','pre'),delay=run('ringless','ringless-6','away');
 expect(late.answer).toBe(-1);expect(late.hits).toEqual([[133,31],[165,31]]);
 expect(pre.answer).toBe(133);expect(pre.dealt).toEqual([[160,'ground_1',37,1,true]]);
 expect(delay.answer).toBe(133);expect(delay.dealt).toEqual([[191,'ground_1',23,1,false]]);
});