import type {GroundEtching,Rake} from './GroundEtching';
import type {ActorViewState,VisualSettings,ZoneViewState} from '../../shared/types';
import {brush,chain,point,tau,unit,type Dye,type Pen} from './BossBrush';
import {eruption,smoulder} from './BossWake';
import {dryInk,feather,flick,marshalDyes,shimmer,sprayDust} from './MarshalBrush';

const safe:Dye={shade:0x0d302b,body:0x48ecc7,edge:0xedfff0};
const target:Dye={shade:0x422316,body:0xfabd4b,edge:0xfff6cf};
const danger:Dye={shade:0x33131d,body:0xff7257,edge:0xffe1b3};

function beacon(floor:Pen,g:Pen,p:Dye,z:ZoneViewState,actor:ActorViewState,army:number,
                time:number,q:number,a:number,commander:boolean){
  const {x,y,radius:r,depth:h}=z;
  shimmer(floor,p,x,y,r*.85,h*.85,time*2,3.24,a,3);
  if(z.kind==='ritual-anchor'){
    chain(floor,p,a,point(actor.x,actor.y-68),point(x,y-32),41*(1-q));
    for(const side of [-1,1]){
      shimmer(g,p,x,y-36,31,39,side*1.58+time,1.86,a,4);
      flick(g,x+side*38,y-35,-side*13,0,5,p.edge,a);
    }
    return;
  }
  if(commander&&army===3){
    const sway=Math.sin(time*8)*4;
    g.lineStyle(4,p.shade,a).lineBetween(x,y,x,y-67);
    g.lineStyle(1.4,p.edge,a).lineBetween(x,y,x,y-67);
    brush(g,p,a,11,point(x,y-58),point(x+18,y-40+sway),point(x+32,y-72),point(x+56+sway,y-55),11);
    feather(g,p,x,y-58,-6,-17,4,a);
  }
  for(const side of [-1,1])flick(floor,x+side*.54*r,y,-side*.27*r,1,3,p.edge,a);
  g.lineStyle(2.3,p.edge,a).lineBetween(x-8,y-3,x-2,y+4).lineBetween(x-2,y+4,x+9,y-7);
}

/** A ray can be diagonal or vertical. Project the wake along its actual
 * world-space tangent. Only the clipped collision contour encloses danger. */
function trace(floor:Pen,g:Pen,p:Dye,z:ZoneViewState,army:number,q:number,a:number){
  const {x,y,active}=z,X=z.targetX??x,Y=z.targetY??y;
  const dx=X-x,dy=Y-y,r=Math.hypot(dx,dy);
  if(r<.01){
    const h=z.depth*.72;
    dryInk(floor,p,point(x-h,y+4),point(x+h,y-9),h*.54,8,a);
    return;
  }
  const at=(u:number,v:number)=>point(x+u*dx-dy*v/r,y+u*dy+dx*v/r);
  const fade=a*(active?.94:.31+.46*q);
  switch(army){
    case 0:{
      // Three curving claw furrows converge from different bearings.
      for(const i of [-1,0,1]){
        const h=(1-q)*z.depth*.54*i;
        brush(floor,p,fade,active?8:4,at(.03,h*.57),at(.19,h*1.37+4),at(.74,h*.82),at(.98,0),13);
      }
      break;
    }
    case 1:{
      // Fading overtones echo outwards from the middle of the chime.
      for(const side of [-1,1]){
        const depth=side*z.depth*.38;
        brush(floor,p,fade,5,at(.06,0),at(.22,depth),at(.7,-depth),at(.94,0),14);
        for(let i=0;i<3;i++){
          const t=(i+q*1.45)%3/3,run=.5+t*.43*side,w=side*Math.min(39/r,.139);
          brush(floor,p,fade*(1-.72*t),4,at(run,-z.depth*.4),at(run+w,-z.depth*.28),
            at(run+w,z.depth*.25),at(run,z.depth*.41),8);
        }
      }
      break;
    }
    case 2:{
      const n=Math.min(4,Math.max(1,Math.ceil(r/260)));
      for(let i=0;i<n;i++)chain(floor,p,fade,at(i/n,0),at((i+1)/n,0),active?0:3);
      const from=at(q,0);
      shimmer(floor,p,from.x,from.y,32,8,-q*8,3.56,a,4);
      break;
    }
    case 3:{
      const root=at(.11,0),tip=at(.88,0);
      brush(floor,p,fade,5,root,at(.25,6),at(.63,-5),tip,14);
      for(const side of [-1,1]){
        const h=side*z.depth*(.66-.29*q);
        for(let i=0;i<4;i++){
          const u=.34+i*.141-.031*q,from=at(u-.19,h*(1-.12*i)),to=at(u,0);
          feather(floor,p,from.x,from.y,to.x-from.x,to.y-from.y,6,fade);
        }
      }
      break;
    }
    case 4:{
      const n=Math.min(14,Math.max(3,Math.round(r/88)));
      for(let i=0;i<n;i++){
        const t=i/n,v=(i+1)/n;
        const h=(active?31:8+q*8)*(.92+.31*Math.cos(i*17.4));
        brush(floor,p,fade,active?10:4,at(t,0),at(t+.76/n,-h),at(v-.51/n,h*.48),at(v,0),6);
        if(active){
          const A=at(v-.32/n,0);
          flick(g,A.x,A.y,-7,-h,3,p.edge,fade);
        }
      }
      break;
    }
    case 5:
      dryInk(floor,p,at(.05,0),at(.96,0),z.depth*.62,active?16:10,fade);
      break;
  }
  // The flash at 150 ms is pinned to the same point as the warning sound.
  if(!active&&z.delay>.15)return;
  const u=active?1:unit(1-z.delay/.15),intensity=active?.4:1;
  const n=Math.min(10,Math.max(2,Math.ceil(r/132)));
  for(let i=0;i<n;i++){
    const v=Math.cos(i*9.32+army),angle=i*13.7+u*2.4;
    const d=Math.sin(angle),drift=(1-u)*d*z.depth*.31;
    const H=at((i+.52+.26*v)/n,drift+v*3),length=7+6*d;
    const strength=intensity*a*(.79+.19*v);
    flick(g,H.x,H.y,(dx*length-dy*drift)/r,(dy*length+dx*drift)/r,1.6,p.edge,strength);
    g.fillStyle(p.edge,strength).fillCircle(H.x,H.y,1.6+.7*d);
  }
}

export function marshalLanding(floor:Pen,g:Pen,army:number,x:number,y:number,radius:number,d:number,u:number,a:number){
  const p=marshalDyes[army],r=Math.min(153,radius),f=1-(1-u)**3;
  switch(army){
    case 0:
      for(const i of [-1,0,1]){
        const left=x+d*(i*.18-.81)*r;
        brush(g,p,a,8,point(left,y-102),point(left+d*r*.65,y-110),
          point(x+i*21,y-13),point(x+d*r*.51+i*27,y+9),10);
      }
      sprayDust(floor,p,x,y,r,u,a);
      break;
    case 1:
      for(let i=0;i<3;i++)shimmer(g,p,x,y-i*17,(.59+i*.16)*r*f,(.26+i*.08)*r*f,i*1.66+u,4.94,a,4);
      break;
    case 2:
      for(const d of [-1,1]){
        const end=point(x+d*r*.82,y-13);
        brush(g,p,a,13,point(x,y),point(x+d*r*.83,y+13),point(x+d*r*.36,y-122*f),end,12);
        shimmer(floor,p,x,y,r*.97,r*.36,d*1.54+u,2.35,a,4);
      }
      sprayDust(g,p,x,y,87,u,a);
      break;
    case 3:
      for(let i=-2;i<=2;i++){
        const tx=x+i*f*r*.29;
        feather(g,p,tx,y,11*i,-91+18*Math.abs(i),10,a);
      }
      break;
    case 4:
      eruption(g,floor,p,x,y,r,u,a);
      break;
    case 5:
      dryInk(g,p,point(x-r*.66,y-89),point(x+r*.62,y+7),-42,14,a);
      dryInk(g,p,point(x+r*.81,y-71),point(x-r*.77,y+13),13,7,a);
      break;
  }
}

export function marchMark(floor:Pen,g:Pen,edge:Pen,army:number,z:ZoneViewState,actor:ActorViewState,
                          settings:VisualSettings,time:number,outline:Rake,commander:boolean,wash?:GroundEtching){
  const {x,y,active}=z;
  const p=marshalDyes[army],latch=z.kind==='ritual-anchor';
  const reflect=z.color==='#ffdf8a';
  const hue=latch||reflect?target:z.safe?safe:danger;
  const q=active?1:unit(1-z.delay/Math.max(.01,z.duration-z.life+z.delay));
  const warning=!active&&z.delay<=.15;
  const a=(settings.reducedFlash?.73:1)*(active?1-.58*z.progress:warning?1:.54+.34*q);
  if(z.kind==='ritual-line'){
    outline(hue.body,reflect?target.edge:p.edge,a);
    if(settings.effects)trace(floor,g,p,z,army,q,a);
    return;
  }
  const r=z.groundContactAxes?.x??z.radius,h=z.groundContactAxes?.y??z.depth;
  const rim=(scale:number)=>{
    floor.lineStyle(3.3,hue.shade,a*.64).strokeEllipse(x,y,2*r*scale,2*h*scale);
    floor.lineStyle(warning?2:1.3,hue.body,a*.82).strokeEllipse(x,y,2*r*scale,2*h*scale);
  };
  if(z.kind==='ritual-ring'){
    rim(.88);rim(1.12);
    for(let i=0;i<3;i++)shimmer(floor,p,x,y,r,h,time*(1+q)+i*tau/3,1.36,a,active?8:4);
    return;
  }
  wash?.rim(x,y,r,h,hue.body,a*.98);rim(1);
  if(z.safe||latch){
    floor.fillStyle(hue.body,a*.14).fillEllipse(x,y,2*r,2*h);
    beacon(floor,edge,hue,z,actor,army,time,q,a,commander);
    return;
  }
  if(!active){
    for(const d of [-1,1]){
      const theta=-Math.PI/2+d*q*Math.PI;
      shimmer(floor,p,x,y,r*.93,h*.93,theta,-d*(.39+1.79*q),a,warning?8:4);
      flick(edge,x+r*Math.cos(theta),y+h*Math.sin(theta),-8*d*Math.sin(theta),8*d*Math.cos(theta),2.7,hue.edge,a);
    }
    if(!settings.effects)return;
    if(army===0){
      for(let i=-1;i<=1;i++){
        const px=x+i*20+14*z.dir;
        brush(floor,p,a*.8,3+q*3,point(px-z.dir*r*.61,y-14),point(px-7,y+h*.23),
          point(px+27,y+h*.16),point(px+z.dir*r*.15,y+h*.37),7);
      }
    }else if(army===1)shimmer(floor,p,x,y,r*(1-q*.79),h*(1-q*.79),time*3,5.63,a,5);
    else if(army===4)smoulder(floor,x,y,r,h,p,q,a);
    else if(army===5){
      const reach=r*.71;
      dryInk(floor,p,point(x-reach,y-h*.39),point(x+reach*(q*2-1),y+h*q*.57),h*.55,7,a*.78);
    }else if(army===2){
      shimmer(floor,p,x,y,r*(1-q*.56),h*(1-q*.56),time*3,4.45,a,3);
    }else if(army===3){
      for(const d of [-1,1])feather(floor,p,x+d*r*.42,y-58*(1-q),-d*r*.42,51*(1-q),6,a);
    }
  }else if(settings.effects)marshalLanding(floor,g,army,x,y,r,z.dir,z.progress,a);
}
