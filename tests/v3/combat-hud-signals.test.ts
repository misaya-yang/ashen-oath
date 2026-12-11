import {describe,expect,it} from 'vitest';
import {bossSignal} from '../../src/ui/bossReadout';
import {meterReading} from '../../src/ui/hudMeters';
import type {ActorViewState} from '../../src/shared/types';

const wall={definitionId:'rootwarden',phase:1,pose:'knockdown',stagger:.6,statuses:{opening:.6},
 action:{kind:'charge',phase:'recovery',name:'撞击'} as ActorViewState['action']} as const;
const opts={collapse:false,inRange:false,executeHint:'J 处决'};

describe('HUD reflects existing combat windows, never predicts an earned input',()=>{
 it('only calls a wall knockdown for Herl in an actual charge recovery with a paid opening',()=>{
  expect(bossSignal(wall,opts)).toEqual({kind:'opening',text:'撞墙跪地 · 可反击'});
  for(const b of [
   {...wall,definitionId:'bellsaint'}, {...wall,pose:'idle' as const},
   {...wall,action:null}, {...wall,action:{...wall.action,kind:'slam'} as ActorViewState['action']},
   {...wall,action:{...wall.action,phase:'startup'} as ActorViewState['action']},
   {...wall,statuses:{opening:0}},
  ])expect(bossSignal(b,opts).text).not.toContain('撞墙');
 });
 it('distinguishes seeing a broken stance at distance from being in execution range',()=>{
  expect(bossSignal(wall,{...opts,collapse:true,danger:'危招'})).toEqual({kind:'approach',text:'架势崩解 · 靠近首领可处决'});
  expect(bossSignal(wall,{...opts,collapse:true,inRange:true,danger:'危招'})).toEqual({kind:'execute',text:'架势崩解 · J 处决'});
 });
 it('prioritises immediate danger over a directional telegraph or a wall opening',()=>{
  expect(bossSignal(wall,{...opts,danger:'危招 · L 闪避',direction:'外钟'})).toEqual({kind:'danger',text:'危招 · L 闪避'});
  expect(bossSignal(wall,{...opts,direction:'内钟 · 离开钟心'})).toEqual({kind:'windup',text:'内钟 · 离开钟心'});
 });
 it('keeps a named second phase and does not confuse recoil with an earned opening',()=>{
  expect(bossSignal({...wall,phase:2,action:null,statuses:{},stagger:.2},{...opts,phaseTwo:'三钟落誓'}))
   .toEqual({kind:'idle',text:'三钟落誓'});
 });
});
describe('HUD meter bounds',()=>{
 it('renders fractional fill without rounding the visual, but exposes a bounded current value',()=>{
  expect(meterReading(4.9,19)).toEqual({max:19,now:5,fill:4.9/19});
  expect(meterReading(-6,20)).toEqual({max:20,now:0,fill:0});
  expect(meterReading(22,20)).toEqual({max:20,now:20,fill:1});
  expect(meterReading(8.7,8.7)).toEqual({max:8.7,now:8.7,fill:1});
 });
 it('cannot emit an invalid CSS transform or ARIA value when no positive capacity exists',()=>{
  for(const bad of [NaN,Infinity,0,-1])expect(meterReading(7,bad)).toEqual({max:0,now:0,fill:0});
  expect(meterReading(NaN,20)).toEqual({max:20,now:0,fill:0});
 });
});
