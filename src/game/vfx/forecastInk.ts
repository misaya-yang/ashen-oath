import type Phaser from 'phaser';
import type {CombatSnapshot,VisualSettings} from '../../shared/types';
import {contains,layers,radial,subtract,type Pt} from './forecastFootprint';
import {DANGER_LAST,forecasts,type Forecast} from './warningForecast';

type Brush=Phaser.GameObjects.Graphics;
const between=(a:Pt,b:Pt,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
function path(g:Brush,pts:Pt[],closed:boolean){
 if(pts.length<2)return;
 g.beginPath().moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)g.lineTo(pts[i].x,pts[i].y);
 if(closed)g.closePath();
}
// Clip painted strokes, not just the translucent wash. The sage-green refuge is
// truly empty even when a large offensive ring sweeps over its centre.
function stroke(g:Brush,pts:Pt[],closed:boolean,holes:Pt[][]){
 if(pts.length<2)return;
 if(!holes.length){path(g,pts,closed);g.strokePath();return;}
 for(let i=0,n=closed?pts.length:pts.length-1;i<n;i++){
  const a=pts[i],b=pts[(i+1)%pts.length],x=b.x-a.x,y=b.y-a.y,cuts=[0,1];
  for(const hole of holes)for(let j=0;j<hole.length;j++){
   const p=hole[j],q=hole[(j+1)%hole.length],dx=q.x-p.x,dy=q.y-p.y,det=x*dy-y*dx;
   if(Math.abs(det)<1e-7)continue;const t=((p.x-a.x)*dy-(p.y-a.y)*dx)/det,s=((p.x-a.x)*y-(p.y-a.y)*x)/det;
   if(t>0&&t<1&&s>=0&&s<=1)cuts.push(t);
  }
  cuts.sort((l,r)=>l-r);for(let j=1;j<cuts.length;j++){
   const lo=cuts[j-1],hi=cuts[j];if(hi-lo<1e-7||holes.some(h=>contains(h,between(a,b,(lo+hi)/2))))continue;
   const p=between(a,b,lo),q=between(a,b,hi);g.lineBetween(p.x,p.y,q.x,q.y);
  }
 }
}
export function drawForecast(g:Brush,f:Forecast,reduced:boolean){
 const s=f.shape,e=s.edge,h=f.holes,parry=f.cue==='parry',danger=f.cue==='danger';
 if(e.length<3)return;
 const col=danger?0xff6554:parry?0xffe5a1:0xe5b484,ink=0x261c20;
 const p=layers(s,f.progress);
 g.fillStyle(col,danger?.115:parry?.105:.066);
 for(const poly of p.surface){
  const regions=h.reduce<Pt[][]>((v,hole)=>v.flatMap(part=>subtract(part,hole)),[poly]);
  for(const part of regions)if(part.length>=3){path(g,part,true);g.fillPath();}
 }
 // The same two quiet, engraved edges persist in reduced-FX. Colour is
 // supplemental: danger closes in with inward teeth; guard opens with gold brackets.
 g.lineStyle(3.6,ink,.86);stroke(g,e,true,h);
 if(s.inner&&s.center)stroke(g,radial(s,s.inner),true,h);
 g.lineStyle(parry||danger?2:1.45,col,danger||parry?.98:.84);stroke(g,e,true,h);
 if(s.inner&&s.center)stroke(g,radial(s,s.inner),true,h);
 g.lineStyle(parry?1.75:1.15,parry?0xfff6d8:col,.64);stroke(g,p.front,p.closed,h);
 if(!parry&&!danger)return;
 const center=s.center??e.reduce((prev,pt)=>({x:prev.x+pt.x/e.length,y:prev.y+pt.y/e.length}),{x:0,y:0});
 if(danger){
  const phase=1-Math.max(0,Math.min(1,f.due/DANGER_LAST)),k=reduced?.952:1-.12*phase;
  const contracted=e.map(v=>between(center,v,k));g.lineStyle(1.6,0xfb594a,reduced?.74:.90-.27*phase);stroke(g,contracted,true,h);
 }
 const n=Math.min(4,e.length);
 for(let i=0;i<n;i++){
  const index=Math.floor(i*e.length/n),vertex=e[index],next=e[(index+1)%e.length];
  const a=(e.length===4?between(vertex,next,.5):vertex),len=Math.hypot(a.x-center.x,a.y-center.y)||1;
  const nx=(a.x-center.x)/len,ny=(a.y-center.y)/len,tx=-ny,ty=nx;
  const anchor=(u:number,v:number)=>({x:a.x+u*tx+v*nx,y:a.y+u*ty+v*ny});
  if(danger){g.lineStyle(2.3,col,.98);stroke(g,[anchor(-4,-1),anchor(0,-7),anchor(4,-1)],false,h);}
  else{g.lineStyle(2,0xfff8d7,.98);stroke(g,[anchor(-5,-.5),anchor(-5,3),anchor(5,3),anchor(5,-.5)],false,h);}
 }
}
export function paintForecasts(g:Brush,frame:CombatSnapshot,settings:Pick<VisualSettings,'reducedFlash'>){
 for(const f of forecasts(frame))drawForecast(g,f,settings.reducedFlash);
}
