import {expect,it} from 'vitest';
import coverage from '../../src/game/animation/visibility-data.json';
import {coversPlayer,type BodySample} from '../../src/game/animation/occlusion';

const masks=Object.entries(coverage.sheets).map(([key,encoded])=>({key,bytes:Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))}));
const cols=coverage.columns,rows=coverage.rows,bytesPerFrame=cols*rows/8;
const bits=new Map(masks.map(m=>[m.key,m.bytes]));
const at=(v:BodySample,c:number,r:number)=>
  c>=0&&c<cols&&r>=0&&r<rows&&!!(bits.get(v.atlas)![v.frame*bytesPerFrame+r*cols/8+(c>>3)]&1<<(c%8));

// Independent exhaustive projection: no bounds shortcut, no reusable shape, no
// early three-cell/share exit. Decode the actual authored opacity, not fake fixtures.
function reference(subject:BodySample,front:BodySample,share:number){
 const [w,h,,,bodyH]=subject.layout,[fw,fh]=front.layout;
 let occupied=0,overlap=0;
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   if(!at(subject,c,r))continue;
   const sx=(c+.5)*w/cols-subject.originX,sy=(r+.5)*h/rows-subject.originY;
   if(Math.abs(sx)>bodyH*.47||sy< -1.08*bodyH||sy> -.20*bodyH)continue;
   occupied++;
   const x=subject.x+subject.dir*sx*subject.scale,y=subject.y+sy*subject.scale;
   const column=Math.floor(((x-front.x)*front.dir/front.scale+front.originX)*cols/fw);
   const row=Math.floor(((y-front.y)/front.scale+front.originY)*rows/fh);
   if(at(front,column,row))overlap++;
 }
 return overlap>=3&&overlap>=occupied*share;
}

it('retains opaque-cell overlap for both facings, fractional scales, moving rigs and re-registered frame origins',()=>{
 let seed=139542;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/0x100000000;};
 const sample=(m:typeof masks[number],frame:number):BodySample=>{
  const w=190+random()*85,h=190+random()*88,x=w*(.45+.13*random()),y=h*(.74+.19*random());
  return {atlas:m.key,frame,originX:x,originY:y,layout:[w,h,x,y,h*(.54+.3*random())],
   x:500+random()*85,y:440+random()*40,dir:random()>.5?1:-1,scale:.33+random()*.7};
 };
 let yes=0,no=0;
 for(let i=0;i<400;i++){
  const m=masks[Math.floor(random()*masks.length)],n=masks[Math.floor(random()*masks.length)];
  const frame=Math.floor(random()*(m.bytes.length/bytesPerFrame));
  const a=sample(m,frame),b=sample(n,Math.floor(random()*(n.bytes.length/bytesPerFrame)));
  for(const change of [false,true]){
   if(change){a.originY-=6.25;a.layout=[...a.layout];a.layout[4]*=.85;}
   for(const share of [0,.28,.38,1]){
    const exact=reference(a,b,share);
    if(exact)yes++;else no++;
    expect(coversPlayer(a,b,share)).toBe(exact);
   }
  }
 }
 expect(yes).toBeGreaterThan(80);expect(no).toBeGreaterThan(80);
});
