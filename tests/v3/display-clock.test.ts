import {describe,expect,it} from 'vitest';
import {displayTickBudget} from '../../src/game/rendering/framePacing';

function drive(frames:number[]){
 let phase=0,ticks=0,peak=0;
 for(const delta of frames){
  const debt=displayTickBudget(phase,delta),whole=Math.floor(debt);
  phase=debt-whole;ticks+=whole;peak=Math.max(peak,whole);
 }
 return {ticks,phase,peak};
}
describe('fixed gameplay ticks and display interpolation',()=>{
 for(const hz of [60,90,120,144])it('advances exactly 600 gameplay ticks in 10s at '+hz+'Hz',()=>{
  const clock=drive(Array(hz*10).fill(1000/hz));
  expect(clock.ticks).toBe(600);expect(clock.peak).toBeLessThanOrEqual(1);expect(clock.phase).toBeCloseTo(0,8);
 });
 it('carries a fractional presentation frame through an 88 ms hitch',()=>{
  const ms=1000/60;
  expect(drive([88]).ticks).toBe(5);expect(drive([88]).phase).toBeCloseTo(.28,10);
  expect(drive([88,.72*ms]).ticks).toBe(6);
  expect(drive([88,.72*ms]).phase).toBeCloseTo(0,10);
 });
 it('discards only excess whole ticks on a long stall; no catch-up input burst',()=>{
  const ms=1000/60;
  const c=drive([.25*ms,2100]);expect(c.peak).toBe(5);expect(c.ticks).toBe(5);expect(c.phase).toBeCloseTo(.25,10);
  expect(drive([.25*ms,2100,.75*ms]).ticks).toBe(6);
 });
});
