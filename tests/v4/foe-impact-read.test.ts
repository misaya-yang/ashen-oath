import {expect,it} from 'vitest';
import {foeImpactRead,receivedImpact} from '../../src/game/animation/foeImpactRead';
import {hitFeel} from '../../src/game/feel/hitFeel';

it('separates a guarded light, a body hit and a real posture break without shaking back toward the weapon',()=>{
 const levels=[receivedImpact(hitFeel.guard,'guard'),receivedImpact(hitFeel.light,'tap'),receivedImpact(hitFeel.heavy,'heavy'),receivedImpact(hitFeel.break,'guard')];
 expect(levels).toEqual(['guard','tap','heavy','guard']);
 expect(receivedImpact(hitFeel.guard,'guard',true)).toBe('break');
 expect(receivedImpact(hitFeel.break,'tap')).toBe('break');
 const impulses=(['guard','tap','heavy','break'] as const).map(kind=>foeImpactRead(kind,0,1,1).x);
 expect(impulses).toEqual([...impulses].sort((a,b)=>a-b));
 expect(new Set(impulses).size).toBe(4);
 for(const dir of [-1,1])for(let frame=0;frame<16;frame++){
  const reaction=foeImpactRead('heavy',frame/60,1,dir);
  expect(reaction.x*dir).toBeGreaterThanOrEqual(0);
  expect(reaction.scaleY).toBeGreaterThan(.8);
 }
 expect(foeImpactRead('heavy',.02,.45,1).x).toBeLessThan(foeImpactRead('heavy',.02,1,1).x);
 expect(foeImpactRead('break',.18,1,1)).toEqual({x:0,y:0,scaleX:1,scaleY:1,roll:0});
});
