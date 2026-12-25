import type {ActorViewState as Actor,CombatSnapshot} from '../../shared/types';
import type {ActorGeometry} from '../animation/ActorView';
import type {Accent} from './BossArts';
import {brush,point,tau,unit,type Pen,type Point} from './BossBrush';
import {ribbonBeam} from './BossWake';
import {marshalLanding} from './MarshalRites';
import {dryInk,feather,flick,marshalDyes,shimmer,splinter,sprayDust} from './MarshalBrush';
import {GROUND_DEPTH_SCALE} from '../combat/groundGeometry';

export function paintedOfficer(rig:Readonly<ActorGeometry>|undefined){
  return rig?.texture?.startsWith('actor:officer-')===true;
}

/** On the illustrated officers the weapon already belongs to the body.
 * Run light from the grip towards its actual striking edge, with a brief
 * reflected glint on the tip. Never summon a second floating weapon. */
export function officerGather(g:Pen,floor:Pen,b:Actor,rig:Readonly<ActorGeometry>,
                             army:number,rank:number,power:number){
  const act=b.action;
  if(!act)return;
  const p=marshalDyes[army],d=act.dir,grip=rig.inkSockets??rig;
  if(act.phase==='active'&&act.kind==='charge'){
    const t=unit((act.elapsed-act.startup)/Math.max(.01,act.active));
    sprayDust(floor,p,rig.footX-33*d,rig.footY,73,t,power);
    return;
  }
  if(act.phase!=='startup')return;
  const q=unit(act.elapsed/Math.max(.01,act.startup)),a=power*unit(q*5)*(.51+.46*q);
  const {hand,tip,emit}=grip;
  const head=act.kind==='bolt'||act.kind==='beam'||act.kind==='ritual'?emit:tip;
  const dx=head.x-hand.x,dy=head.y-hand.y,length=Math.max(1,Math.hypot(dx,dy));
  const nx=-dy/length,ny=dx/length,angle=(rank+1)*.83+d*q*4;
  const lean=3+5*(1-q);
  for(const side of [-1,1]){
    const v=side*lean;
    brush(g,p,a*.81,1.2+q*1.35,point(hand.x+dx*.19,hand.y+dy*.19),
      point(hand.x+dx*.37+v*nx,hand.y+dy*.37+v*ny),
      point(hand.x+dx*.8+v*.4*nx,hand.y+dy*.8+v*.4*ny),head,8);
  }
  for(let i=0;i<4+rank%3;i++){
    const t=(q*(1.45+.12*rank)+i*.31)%1;
    const x=hand.x+t*dx,y=hand.y+t*dy;
    const across=Math.sin(i*3.94+angle)*lean*(1-t);
    flick(g,x+across*nx,y+across*ny,dx*8/length,dy*8/length,1.6,p.edge,t*a);
  }
  const radius=10+11*q;
  shimmer(g,p,head.x,head.y,radius,radius*.69,angle,1.64+q,a*.85,2.4);
  if(q>.82)splinter(g,p,head.x,head.y,q,7,a*unit((q-.82)*7));
}

/** The commanders wear their own painted regalia. Their only idle overlay
 * is the wake left at the foot of the body, drawn behind all actors. */
export function marshalFooting(g:Pen,army:number,b:Actor,rig:Readonly<ActorGeometry>|undefined,time:number,
                               detail:boolean,soft:boolean){
  const p=marshalDyes[army],x=rig?.footX??b.x,y=rig?.footY??b.y-b.z;
  const drawing=b.action?.phase==='startup',down=b.statuses.bossCollapse>0;
  const weight=down?.34:drawing?1.25:b.phase===2?1.08:.79;
  const opacity=weight*(soft?.39:.56),span=61+weight*24;
  const flow=time*(army%2===0?1.09:-.93);
  const n=detail?10:4;
  for(let i=0;i<n;i++){
    const theta=i*tau/n+flow,u=(time*.82+i*.31)%1;
    const X=x+Math.cos(theta)*span,Y=y+Math.sin(theta)*span*.21;
    const rise=(army===4||army===0)?-10*u:0;
    flick(g,X,Y+rise,-Math.sin(theta)*10,Math.cos(theta)*2+rise,1.7,
      i%3?p.edge:p.body,opacity*(1-u*.78));
  }
  if(detail&&!down)for(const d of [-1,1])shimmer(g,p,x,y,span,span*.21,flow+d*1.54,1.52,opacity,3);
}

/** Draw at the current painted socket throughout the windup. A change of
 * facing, an interrupted cast and a recoil all move the light with the body. */
export function marshalGather(g:Pen,floor:Pen,army:number,b:Actor,rig:Readonly<ActorGeometry>|undefined,
                              frame:CombatSnapshot,power:number){
  const act=b.action,d=act?.dir??b.dir,p=marshalDyes[army];
  const socket=rig?.inkSockets??rig;
  const source=socket?.emit??point(b.x+d*68,b.y-b.z-105);
  const tip=socket?.tip??source,t=frame.time;
  if(act?.phase==='startup'){
    const u=unit(act.elapsed/Math.max(.01,act.startup)),f=Math.sqrt(u);
    const a=power*(.61+.38*f)*unit(u*8),r=(act.kind==='ritual'?49:34)*(.52+.48*f);
    const {x,y}=act.kind==='melee'||act.kind==='combo'?tip:source;
    const at=(dx:number,dy:number)=>point(x+d*dx*r,y+dy*r);
    switch(army){
      case 0:
        // Embers drawn back along the muzzle into the branching horns.
        for(let i=0;i<4;i++){
          const v=i*.27-.38,n=.3*Math.sin(t*13+i);
          brush(g,p,a,.16*r,at(0,v),at(.71,n+v),at(-.71,-.6+v),at(.18+n,v-1.08),8);
        }
        break;
      case 1:
        for(let i=0;i<3;i++){
          const q=(u*1.8+i/3)%1;
          shimmer(g,p,x,y+q*24,r*(.63+.96*q),r*(.22+.34*q),t*3+i*2.1,4.93,a*(1-q*.69),4);
        }
        break;
      case 2:
        for(const s of [-1,1]){
          const drift=Math.cos(t*7+s)*.24;
          brush(g,p,a,6,at(1.3,drift+.61*s),at(.31,1.62*s),at(-.47,-.87*s),at(.02,0),11);
          for(let j=0;j<4;j++){
            const q=(u*1.6+j*.25)%1,H=at((1-q)*1.45,s*(1-q)*.73+drift);
            g.fillStyle(p.edge,a*.8).fillCircle(H.x,H.y,1+q*2.1);
          }
        }
        break;
      case 3:
        for(let i=0;i<4;i++){
          const v=t*3+i*1.57,dx=Math.cos(v),dy=Math.sin(v);
          feather(g,p,x+r*dx,y+.58*r*dy,-r*(dx+.38*dy),r*(.38*dx-.58*dy),6,a);
        }
        break;
      case 4:
        for(let i=0;i<9;i++){
          const q=(t*2+i*.39)%1,dx=Math.sin(i*17.13);
          const H=at(dx*.65*(1-q),.41-1.39*q);
          flick(g,H.x,H.y,dx*11,-14-21*q,1+3*(1-q),i%3?p.edge:p.body,a*(1-q*.7));
        }
        shimmer(g,p,x,y,r*.86,r*.68,t*7,3.85,a,6);
        break;
      case 5:
        dryInk(g,p,at(.34,-1.10),at(.03,0),r*(.48+Math.sin(t*7)*.29),r*.15,a);
        shimmer(g,p,x,y,r,r*.67,-t*4,3.89,a,5);
        break;
    }
    for(let i=0;i<8;i++){
      const v=i*2.39+t,q=1-(u*1.6+i*.28)%1;
      const dx=Math.cos(v)*q*r,dy=Math.sin(v)*q*r*.74;
      g.lineStyle(i%2?1.3:2.1,p.edge,a*.86).lineBetween(x+dx,y+dy,x+1.41*dx,y+1.41*dy);
    }
  }else if(act?.phase==='active'&&act.kind==='charge'){
    const u=unit((act.elapsed-act.startup)/Math.max(.01,act.active)),a=power*unit(6*(1-u));
    const X=rig?.footX??b.x,Y=rig?.footY??b.y-b.z;
    for(let i=-1;i<=1;i++){
      const h=Y-42+i*19;
      brush(floor,p,a*.72,4,point(X-d*(145+27*i),h),point(X-d*87,h-35*i),point(X-d*74,h+23*i),point(X-d*28,h),9);
    }
    sprayDust(floor,p,X-32*d,Y,75,(u*2)%1,a);
  }
  for(const shot of frame.projectiles){
    if(shot.owner!==b.uid)continue;
    const theta=shot.rotation??Math.atan2(shot.vy,shot.vx),dx=Math.cos(theta),dy=Math.sin(theta);
    const h=Math.min(76,(shot.duration-shot.life)*Math.hypot(shot.vx,shot.vy));
    if(h<=3)continue;
    const X=shot.x,Y=shot.y-shot.z;
    if(army===3)feather(g,p,X-dx*h,Y-dy*h,dx*h,dy*h,9,power);
    else brush(g,p,power,5,point(X-dx*h,Y-dy*h),point(X-dx*h*.72+dy*12,Y-dy*h*.72-dx*12),
      point(X-dx*h*.42-dy*9,Y-dy*h*.42+dx*9),point(X,Y),8);
  }
  for(const z of frame.zones){
    if(z.owner!==b.uid||z.life<=0)continue;
    if(z.kind==='graph-crack'&&z.active){
      marshalLanding(floor,g,army,z.x,z.y,z.radius,z.dir,unit(z.progress),power*(1-z.progress*z.progress));
      continue;
    }
    if(z.kind==='ritual-circle'&&!z.active&&army===2&&z.delay<.41){
      const q=1-z.delay/.41;
      // A falling weight casts a shadow and sheds surf before landing.
      // Never draw a lit line through the distant caster's body.
      for(const sign of [-1,1]){
        const lift=135*(1-q),lx=z.x+sign*29;
        brush(g,p,power*q,3.4,point(lx,z.y-lift-63),point(lx+sign*15,z.y-lift-41),
           point(lx-sign*6,z.y-lift+7),point(lx,z.y-lift),8);
      }
    }
    if(!z.active||z.kind!=='ring')continue;
    const r=z.radius*z.progress;
    if(r>9)for(let i=0;i<3;i++)
      shimmer(floor,p,z.x,z.y,r,r/GROUND_DEPTH_SCALE,t*3+i*2.09,1.67,power,7);
  }
}

function slash(g:Pen,army:number,s:Accent,u:number,a:number){
  const {x,y,dir:d,reach:r,pose}=s,p=marshalDyes[army],f=1-(1-unit(u*1.74))**3;
  const cut=pose==='lift'||pose==='return'?-1:1;
  const tip=s.tip;
  const end=point(x+d*r*(.6+.39*f),y-68+cut*44*f);
  const elbow=point(x+d*r*.72,y-76-cut*93),wrist=point(x+d*r*1.08,y-54-cut*46);
  if(army===5){
    dryInk(g,p,tip,end,cut*76,15,a);
    return;
  }
  if(army===0){
    for(let j=-1;j<=1;j++){
      const off=(A:Point)=>point(A.x+d*j*8,A.y+j*19);
      brush(g,p,a,j?5.4:8.9,off(tip),off(elbow),off(wrist),off(end),13);
    }
  }else if(army===3){
    brush(g,p,a,8,tip,elbow,wrist,end,13);
    for(let j=0;j<3;j++)feather(g,p,end.x-d*(17+j*26),end.y-j*18,d*(42+j*12),-15-13*j,6,a);
  }else{
    brush(g,p,a,army===4?17:12,tip,elbow,wrist,end,15);
    if(army===1)for(let i=0;i<2;i++)shimmer(g,p,end.x,end.y,21+u*72+i*13,18+u*39+i*8,u*6+i,3.43,a*.75,3);
    else sprayDust(g,p,end.x,end.y,army===4?83:57,u,a);
  }
}

export function marshalRelease(g:Pen,floor:Pen,s:Accent,army:number,u:number,a:number){
  const p=marshalDyes[army],d=s.dir;
  if(s.kind==='phase'||s.kind==='break'){
    const f=1-(1-u)**3,breaking=s.kind==='break',r=(breaking?136:181)*f;
    for(let i=0;i<3;i++)shimmer(floor,p,s.x,s.y,r+i*8,r*.28+i*4,u*3+2.1*i,1.91,a,8);
    sprayDust(floor,p,s.x,s.y-71,breaking?134:161,u,a);
    if(!breaking)for(const side of [-1,1]){
      const h=170*Math.sin(Math.PI*u);
      brush(floor,p,a,10,point(s.x,s.y),point(s.x+side*168,s.y-47),
        point(s.x+side*57,s.y-h),point(s.x+side*128,s.y-h-74),14);
    }
  }else if(s.kind==='melee'||s.kind==='combo')slash(g,army,s,u,a);
  else if(s.kind==='beam')ribbonBeam(g,floor,p,s.x,s.y-72,d,s.reach,u,a);
  else if(s.kind==='slam')marshalLanding(floor,g,army,s.land.x,s.land.y,s.reach,d,u,a);
  else{
    // The independent ritual zones own the impacts. Don't announce a
    // second damage location at the caster when the tell expires.
    const {x,y}=s.tip;
    splinter(g,p,x,y,u,24*(1-u),a);
    sprayDust(g,p,x,y,55,u,a);
  }
}
