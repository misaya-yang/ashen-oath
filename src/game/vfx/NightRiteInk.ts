import {marchMark} from './MarshalRites';
import type {ActorViewState,VisualSettings,ZoneViewState} from '../../shared/types';
import type {GroundEtching,Rake} from './GroundEtching';
import {brush,chain,point,shard,tau,unit,type Dye,type Pen,type Point} from './BossBrush';

const cold:Dye={shade:0x14343e,body:0x5deabd,edge:0xd4fff3};
const warning:Dye={shade:0x401826,body:0xfb5d3f,edge:0xffda9f};
const latch:Dye={shade:0x30191f,body:0xeeb549,edge:0xfff6a4};

function pennant(g:Pen,x:number,y:number,dir:number,wind:number,a:number){
  const tip=x+dir*(34+wind);
  g.lineStyle(4,cold.shade,a).lineBetween(x,y,x,y-59);
  g.lineStyle(1.5,cold.edge,a).lineBetween(x,y,x,y-59);
  g.fillStyle(cold.body,a*.89).fillTriangle(x,y-56,x,y-36,tip,y-47+wind);
  g.fillStyle(cold.edge,a).fillTriangle(x,y-52,x,y-45,tip-dir*5,y-47+wind);
  shard(g,cold,a,x,y-53,0,-16,4);
}

/** A line's two rounded caps are sampled by the same projection as all
 * other ground lanes. Its interior communicates the required response. */
function line(floor:Pen,g:Pen,p:Dye,z:ZoneViewState,end:Point,u:number,a:number){
  const {x,y,active}=z,{rank}=p.night!,dx=end.x-x,dy=end.y-y;
  const span=Math.hypot(dx,dy)||1,nx=-dy/span,ny=dx/span;
  const at=(f:number,n:number)=>point(x+dx*f+nx*n,y+dy*f+ny*n);
  switch(rank){
    case 0:{
      // Each opening in the gate narrows before the bars bite the ground.
      for(let i=0;i<5;i++){
        const atY=(i+.5)/5,h=(active?87:15+u*u*31)*(1+.28*Math.cos(i*5.18));
        for(const s of [-1,1]){
          const gap=z.depth*(.10+.72*(1-u)),P=at(atY,s*gap);
          const peak=point(P.x+s*8,P.y-h);
          brush(g,p,a,5.8,P,point(P.x-s*19,P.y-h*.23),point(P.x+s*27,P.y-h*.68),peak,7);
          shard(g,warning,a,peak.x,peak.y+4,s*7,-10,3);
        }
      }
      break;
    }
    case 1:
    case 4:{
      const n=Math.min(12,Math.ceil(span/102));
      for(let i=0;i<n;i++){
        const f=i/n,r=1/n,drift=Math.sin(17.1*i+u*3.8);
        if(rank===1){
          const lead=.22+drift*.09,fall=7+5*drift;
          brush(floor,p,a,4.7+u*2,at(f,fall),at(f+r*lead,-fall),at(f+r*.46,-fall),at(f+r*.9,fall+5),8);
          const P=at(f+r*lead,-fall);
          g.lineStyle(1.5,p.edge,a).lineBetween(P.x,P.y,P.x+8,P.y-7);
        }else{
          const h=(active?39:8+9*u)*(1+drift*.35);
          const tip=.66+.18*drift;
          brush(floor,p,a,6.8,at(f,5),at(f+r*.64,8),at(f+r*.24,-h),at(f+r*tip,-h*.75),8);
          const P=at(f+r*tip,-h*.75);
          brush(floor,p,a,3,point(P.x-16,P.y+2),point(P.x+9,P.y-8),point(P.x+15,P.y+10),point(P.x+7,P.y+8),6);
        }
      }
      break;
    }
    case 2:{
      const fire=z.delay<=.15&&z.delay>.15-2/60;
      const flare=fire?1:active?.84:.35+.37*u;
      const ray=(f:number,n=0)=>point(x+dx*f+nx*n,y+dy*f+ny*n-68);
      for(const d of [-1,1]){
        const n=d*(1-u)*23;
        brush(g,latch,a*flare,active?9:3,ray(0),ray(.34,n),ray(.62,n),ray(1),10);
      }
      const P=ray(0);
      if(fire){
        g.fillStyle(latch.body,.22*a).fillCircle(P.x,P.y,39);
        for(const d of [-1,1]){
          shard(g,latch,a,P.x,P.y,d*56,d*9,8);
          shard(g,latch,a,P.x,P.y,d*7,-d*33,5);
        }
      }
      if(!active)for(let i=0;i<4;i++){
        const pos=(i+.86)/4,Q=ray(pos*(1-u));
        shard(g,latch,a,Q.x,Q.y,nx*13,ny*13,4);
      }
      break;
    }
    case 6:{
      const bend=(1-u)*z.dir*41;
      brush(floor,p,a,active?17:5,at(0,0),at(.27,bend),at(.76,bend),at(1,0),11);
      const P=at(u,0);
      shard(g,warning,a,P.x,P.y,z.dir*18,-47,8);
    }
  }
}

function counter(floor:Pen,g:Pen,p:Dye,z:ZoneViewState,actor:ActorViewState,q:number,a:number,t:number){
  const {rank}=p.night!,{x,y}=z,r=z.radius;
  switch(rank){
    case 0:
    case 6:{
      for(const s of [-1,1]){
        const offset=s*r*(.69-.28*q);
        shard(floor,cold,a,x+offset,y+5,-offset,-9,5);
      }
      break;
    }
    case 1: pennant(g,x,y,1,Math.sin(8*t)*4,a);break;
    case 3:{
      chain(floor,latch,a,point(actor.x,actor.y-76),point(x,y-37),47*(1-q));
      g.lineStyle(3,latch.edge,a).strokeEllipse(x,y-41,22,28);
      g.fillStyle(latch.shade,a).fillTriangle(x-15,y-39,x+15,y-39,x,y-12);
      shard(g,latch,a,x,y-11,0,-29,10);
      break;
    }
    case 4:
      for(const d of [-1,1])shard(g,cold,a,x+d*23,y-38+q*17,-d*18,19,5);
      break;
    case 5:{
      // The plate measures uninterrupted stillness. Its energy drains
      // immediately when the combat simulation sees a step or a jump.
      const held=z.active?0:unit(z.progress);
      for(let i=0;i<5;i++){
        const lit=held+1e-5>=(i+1)*.2;
        shard(g,lit?cold:latch,a*(lit?1:.42),x+(i-2)*11,y-34,0,lit?-20:-9,4);
      }
      if(held>=1)g.lineStyle(2,cold.edge,a).strokeEllipse(x,y,r*1.59,z.depth*1.59);
      break;
    }
  }
}

export function drawNightRite(floor:Pen,g:Pen,edge:Pen,p:Dye,z:ZoneViewState,actor:ActorViewState,
                              settings:VisualSettings,time:number,outline:Rake,wash?:GroundEtching){
  if(z.life<=0)return;
  const {army,rank}=p.night!;
  if(rank===7||z.sourceMove?.endsWith('-officer')){
    marchMark(floor,g,edge,army,z,actor,settings,time,outline,rank===7,wash);
    return;
  }
  const active=z.active,soft=settings.reducedFlash;
  const q=active?1:unit(1-z.delay/Math.max(.01,z.duration-z.life+z.delay));
  const a=(soft?.75:1)*(active?.94-.43*z.progress:.66+.33*q);
  const tint=z.kind==='ritual-anchor'||rank===2?latch:z.safe?cold:warning;
  if(z.kind==='ritual-line'){
    const end=point(z.targetX??z.x,z.targetY??z.y);
    outline(tint.body,tint.edge,a);
    if(settings.effects||rank===2)line(floor,g,p,z,end,q,a);
    return;
  }
  const {x,y}=z,r=z.groundContactAxes?.x??z.radius,h=z.groundContactAxes?.y??z.depth;
  const rim=(scale:number)=>{
    edge.lineStyle(2.8,tint.shade,.51).strokeEllipse(x,y,r*2*scale,h*2*scale);
    edge.lineStyle(1.4,tint.body,a).strokeEllipse(x,y,r*2*scale,h*2*scale);
  };
  const ring=z.kind==='ritual-ring';
  if(ring){rim(1.12);rim(.88);}
  else{
    wash?.rim(x,y,r,h,tint.body,a*.89);rim(1);
    floor.fillStyle(tint.body,a*(z.safe?.20:.09)).fillEllipse(x,y,r*2,h*2);
  }
  if(!active){
    for(let i=0;i<8;i++){
      const angle=i*tau/8+q*.58,dx=Math.cos(angle),dy=Math.sin(angle);
      const px=x+r*dx,py=y+h*dy;
      const k=6+11*(1-q);
      edge.lineStyle(2.1,tint.edge,a).lineBetween(px,py,px-k*dx,py-k*dy*.58);
    }
  }
  if(z.safe){
    counter(floor,g,p,z,actor,q,a,time);
    if(z.kind!=='ritual-anchor'&&rank!==5)
      edge.lineStyle(2.6,cold.edge,a).lineBetween(x-8,y+2,x-2,y+8).lineBetween(x-2,y+8,x+10,y-6);
    return;
  }
  if(!settings.effects)return;
  if(active)for(let i=0;i<8;i++){
    const angle=i*tau/8,dx=Math.cos(angle),dy=Math.sin(angle),k=ring?1:.72;
    shard(g,p,a,x+r*k*dx,y+h*k*dy,dx*19,-45-17*dy,7);
  }
}
