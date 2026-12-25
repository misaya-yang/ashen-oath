import {expect,it,describe} from 'vitest';
import {chiefBranch as run} from '../v6/support/legacy-chief-branches';
describe('首章 · 根刺破土三段追踪取样与命中',()=>{
 it('三次读脚各自锁定，静止吃两次真实伤害，受伤无敌不会刷第三次',()=>{
 const q=run('rootwarden','spike_eruption','still'),z=q.zones.filter((v,i,a)=>a.findIndex(x=>x.id===v.id)===i);
 expect(z.map(x=>[x.t,x.x,x.y,x.r])).toEqual([[16,440,445,104],[33,440,445,104],[50,440,445,104]]);
 expect(q.zones.every(x=>x.depth===104/1.65)).toBe(true);expect(q.hits).toEqual([[63,18],[102,18]]);
 expect(q.events.filter(e=>e.e.type==='hit'&&e.tick<63)).toEqual([]);
 });
 it('持续撤出三枚追踪裂隙无伤，短侧步只避开部分，提示位置不会追着脚滑',()=>{
 const away=run('rootwarden','spike_eruption','away'),side=run('rootwarden','spike_eruption','side');
 expect(away.hits).toEqual([]);expect(side.hits).toEqual([[80,18]]);
 const by=new Map<number,number[]>();for(const z of away.zones){const old=by.get(z.id);if(old)expect([z.x,z.y]).toEqual(old);else by.set(z.id,[z.x,z.y]);}
 expect(by.size).toBe(3);expect(new Set([...by.values()].map(([x])=>x)).size).toBeGreaterThan(1);
 });});