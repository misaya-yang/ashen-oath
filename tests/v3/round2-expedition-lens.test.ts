import {describe,it,expect} from 'vitest';
import {ExpeditionLens} from '../../src/game/rendering/expeditionLens';
import type {ActorViewState} from '../../src/shared/types';

const inert=(x:number,y:number,boss=false):Pick<ActorViewState,'x'|'y'|'z'|'dead'|'boss'|'action'>=>({x,y,z:0,boss,dead:false,action:null});
const hero={x:800,y:445,z:0,dir:1 as const};
function bounds(s:ExpeditionLens){
 const hw=640/s.zoom,hh=360/s.zoom;return {left:s.x+640-hw,right:s.x+640+hw,top:s.y+360-hh,bottom:s.y+360+hh};
}
describe('可玩的镜头边界，不放大世界里的刀或判定',()=>{
 it('贴墙也看得到脚前的路，人物和敌人的世界距离不被更改',()=>{
  for(const [w,x] of [[1280,38],[1280,1242],[1880,1839],[1880,38]]){
   const shot=new ExpeditionLens().sample(w,{...hero,x,y:566},[],0),b=bounds(shot);
   expect(b.left).toBeGreaterThanOrEqual(-.001);expect(b.right).toBeLessThanOrEqual(w+.001);
   expect(x-b.left).toBeGreaterThan(34);expect(b.right-x).toBeGreaterThan(34);
   expect(b.bottom-566).toBeGreaterThan(76);expect(shot.zoom).toBeGreaterThan(1.15);
  }
 });
 it('前后同时起手留住双方，窄走廊不露黑边，击中结束后不开合抽搐',()=>{
  const f=new ExpeditionLens(),enemies=[inert(295,350),inert(1334,553,true)];
  f.sample(1640,hero,[],0);
  for(let i=0;i<58;i++)f.sample(1640,hero,enemies,1/60);
  const b=bounds(f);expect(b.left).toBeLessThan(222);expect(b.right).toBeGreaterThan(1454);
  const combat=f.zoom;f.sample(1640,hero,[],1/60);
  expect(f.zoom-combat).toBeLessThan(.009);expect(b.top).toBeGreaterThanOrEqual(0);expect(b.bottom).toBeLessThanOrEqual(720);
 });
 it('腾空仍能看到头顶及落地点，而不是把镜头系在手脚的动画上',()=>{
  const f=new ExpeditionLens();const elevated={...hero,y:386,z:174};
  for(let i=0;i<45;i++)f.sample(1450,elevated,[inert(919,510)],1/60);
  const b=bounds(f);expect(b.top).toBeLessThan(elevated.y-elevated.z-144);
  expect(b.bottom).toBeGreaterThan(553);
 });
});
