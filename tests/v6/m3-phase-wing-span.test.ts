import type Phaser from 'phaser';
import {readFileSync} from 'node:fs';
import {describe,expect,it,vi} from 'vitest';
import {bossPhaseCue} from '../../src/data/bossPhaseCues';
import {drawPhaseImpression} from '../../src/game/vfx/BossPhaseArt';
vi.mock('phaser',()=>({default:{TintModes:{MULTIPLY:0,FILL:1},BlendModes:{NORMAL:0,ADD:1},WEBGL:2,
 Renderer:{WebGL:{RenderNodes:{BatchHandlerQuadSingle:class{},RenderNode:class{}}}}}}));
type Screen={x:number;y:number};
function paint(){
 const pts:Screen[]=[];let x=0,y=0,s=1,d=0;const p=new Proxy({},{get:(_,method)=>(...a:number[])=>{
  if(method==='save'){++d;}else if(method==='restore'){--d;}else if(method==='translateCanvas'){x=a[0];y=a[1];}
  else if(method==='scaleCanvas'){s=a[0];}else if(['fillTriangle','moveTo','lineBetween','lineTo','fillRect'].includes(String(method))){
   const count=method==='fillRect'?2:a.length;
   for(let i=0;i<count;i+=2)pts.push({x:x+s*a[i],y:y+s*a[i+1]});
  }
  return p;
 }});return {p:p as Phaser.GameObjects.Graphics,pts,balanced:()=>d===0};
}
describe('M3 · readable mid-air core outside actual sampled giant bodies',()=>{
 for(const id of ['frostking','marshal4'])it(id+' under mid-zoom: both shoulders break silhouette while floor stays open',()=>{
  // Published desktop replay geometry only; no renderer debug flags or writing a fake boss pose.
  const {frames}=JSON.parse(readFileSync(new URL('../../design/playtest/v6/M3/candidate-frames-'+id+'.json',import.meta.url),'utf8'));
  const q=frames.find((f:{label:string})=>f.label==='quote').sample,{shape}=q.boss,foot={x:shape.foot[0],y:shape.foot[1]},height=foot.y-shape.head.y;
  const g=paint();drawPhaseImpression(g.p,bossPhaseCue(q.boss.id)!,foot,shape.head.y,(q.transition.elapsed-.35)/.82,1,q.boss.dir);
  const exposed=g.pts.filter(p=>p.y<foot.y-height*.11);expect(exposed.length).toBeGreaterThan(7);
  expect(exposed.some(p=>p.x<foot.x-height*.47)).toBe(true);expect(exposed.some(p=>p.x>foot.x+height*.47)).toBe(true);
  expect(g.pts.every(p=>p.y<foot.y)).toBe(true);expect(g.balanced()).toBe(true);
 });
});
