import {cinders,type GroundEtching} from './GroundEtching';
import type Phaser from 'phaser';
import type {ActorViewState,VisualSettings,ZoneViewState} from '../../shared/types';
import {patrolStrokes} from '../ai/nightSignal';
import {GROUND_DEPTH_SCALE as D} from '../combat/groundGeometry';

type Pen=Phaser.GameObjects.Graphics;
const tau=2*Math.PI;

// Stadiums and hollow rings use the exact endpoints committed by the caller.
// Only small dashes and the moving signal pass in front of the combatants.
export function drawNightSignal(floor:Pen,ink:Pen,z:ZoneViewState,caller:ActorViewState|undefined,settings:VisualSettings,wash?:GroundEtching){
 const c=Number.parseInt(z.color.slice(1),16),hot=z.active?0xffebbb:0xff8f63;
 const t=z.active?1:Math.max(0,1-z.delay/(z.duration-.26));
 const alpha=(settings.reducedFlash?.68:1)*(z.active?1-z.progress:.71+.29*t);
 const last=z.active||z.delay<.23;
 for(const {a,b,r,inner} of patrolStrokes(z)){
  const dx=b.x-a.x,dy=(b.y-a.y)*D;
  const angle=Math.atan2(dy,dx);
  const arc=(x:number,y:number,start:number,end:number,rad:number)=>{
   let X=x+Math.cos(start)*rad,Y=y+Math.sin(start)*rad/D;
   const count=Math.ceil((end-start)*Math.min(settings.effects?9:6,Math.max(4,rad/10)));
   for(let i=1;i<=count;i++){
    const u=start+(end-start)*i/count,U=x+Math.cos(u)*rad,V=y+Math.sin(u)*rad/D;
    const hue=inner&&rad===inner?0x8bf6cd:i%6===1?c:hot;
    floor.lineStyle(3.5,0x280e0e,alpha*.62).lineBetween(X,Y,U,V);
    floor.lineStyle(last?2:1.2,hue,alpha).lineBetween(X,Y,U,V);
    if(i/count<=t&&i%4===1){
     const p=1+(inner&&rad===inner?9:-9)/rad;
     floor.lineStyle(2,c,alpha).lineBetween(X,Y,x+(X-x)*p,y+(Y-y)*p);
    }
    X=U;Y=V;
   }
  };
  if(a===b){
   wash?.rim(a.x,a.y,r,r/D,hot,alpha*.87);
   if(inner){
    arc(a.x,a.y,0,tau,inner);
    const band=inner+(r-inner)*(1-t);
    floor.lineStyle(4,hot,alpha*.69).strokeEllipse(a.x,a.y,2*band,2*band/D);
   }else{
    floor.fillStyle(hot,.17*alpha).fillEllipse(a.x,a.y,r*2,r*2/D);
    floor.lineStyle(3,c,.86*alpha).strokeEllipse(a.x,a.y,r*2*t,r*2*t/D);
   }
   arc(a.x,a.y,0,tau,r);
  }else{
   const ux=-Math.sin(angle)*r,uy=Math.cos(angle)*r/D;
   for(const side of [-1,1]){
    const x=a.x+side*ux,y=a.y+side*uy;
    const half=r*Math.hypot(Math.sin(angle),Math.cos(angle)/D);
    floor.lineStyle(1.2,hot,.61*alpha).lineBetween(x,y,x+dx,y+dy/D);
    cinders(floor,x,y,dx,dy/D,-side*half,hot,c,alpha,wash);
    const head=x+dx*t,lip=y+dy*t/D,tail=Math.min(t,38/Math.max(1,Math.hypot(dx,dy)));
    floor.lineStyle(2.8,c,.91*alpha).lineBetween(head,lip,head-dx*tail,lip-dy*tail/D);
   }
   arc(a.x,a.y,angle+Math.PI/2,angle+Math.PI*1.5,r);
   arc(b.x,b.y,angle-Math.PI/2,angle+Math.PI/2,r);
   for(let i=0;i<11;i++){
    const u=(i+.85*t)/11,x=a.x+u*dx,y=a.y+u*dy/D;
    const wave=Math.sin(23*u+t*8);
    floor.lineStyle(3+i%3,c,.53*alpha).lineBetween(x+ux*wave*.27,y+uy*wave*.27,x+dx*.046,y+dy*.046/D);
   }
  }
  if(z.active&&settings.effects){
   for(let i=0;i<15;i++){
    const u=(i+.5)/15,side=Math.cos(19*i),l=z.progress;
    const X=a.x+dx*u+side*r*.79,Y=a.y+u*dy/D+Math.sin(19*i)*r*.79/D;
    const h=l*(62+50*Math.sin(i*31));
    ink.lineStyle(2+i%2,c,alpha).lineBetween(X,Y-h,X+side*6,Y-h-14);
   }
  }
 }
 if(!z.active&&caller){
  const x=caller.x,y=caller.y-caller.z-82,lead=z.ignitionFrom!;
  const radius=29-13*t;
  for(let i=0;i<4;i++){
   const a=tau*(t*.5+i*.25);
   ink.lineStyle(2.2,c,alpha).beginPath().arc(x,y,radius,a,a+1.1).strokePath();
  }
  for(let i=0;i<14;i++){
   const q=(i+t*5)%14/14;
   const X=x+(lead.x-x)*q,Y=y+(lead.y-55-y)*q-47*Math.sin(Math.PI*q);
   ink.fillStyle(i%2?c:0xffdc9a,alpha).fillCircle(X,Y,1.65+q);
  }
 }
}
