import {it,expect} from 'vitest';
import {phaseCaptionPosition} from '../../src/game/vfx/phaseCaptionLayout';

it('剧院后线开血月的短暂空隙不足时，二阶段对白绕到两人身侧',()=>{
  const canvas={left:0,top:0,right:1280,bottom:720};
  const space={canvas,aperture:canvas,blocked:[{left:438,right:850,top:0,bottom:194}]};
  const speaker={head:{x:575,y:147},foot:{x:575,y:312},protectStance:true};
  const hero={head:{x:507,y:195},foot:{x:507,y:314},protectStance:true};
  const pos=phaseCaptionPosition(space,canvas,speaker,hero,214,36,14)!;
  expect(pos).toBeDefined();
  expect(pos.x+107<452||pos.x-107>645||pos.y-36>340).toBe(true);
  expect(pos.x).toBeGreaterThan(107);
  expect(pos.x).toBeLessThan(1173);
});
