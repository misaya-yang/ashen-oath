import type {ActorViewState,CombatEvent} from '../../shared/types';
import type {ActorGeometry} from '../animation/ActorView';
import {releaseSocket} from '../animation/weaponGeometry';
import {bellReel} from '../combat/bellReel';
import {clamp,stroke,tine,type Pen} from './weaponInkBrush';
import type {WeaponReadoutClearance} from './weaponReadoutClearance';

// Keep the authored choreography of the awakening, advanced arts and detached weapons.
// This pass supplies the gesture at the hand, never a second bullet or a target receipt.
const basic=/^(?:(?:ground|air)_\d+|(?:assassin|guardian|priest|paladin|elementalist)_(?:(?:air|run|normal)_\d+|short_charge)|mage_(?:spark|twin|orb))$/;
const shortArts=new Set([
 'stance_draw','sword_draw','sword_pivot','sword_lunge','sword_crosswind','sword_rise','sword_heavy',
 'cinder_slash','sky_break','ashen_step','reed_wave','returning_wave','moon_thrust',
 'paladin_rise','paladin_flame','paladin_vortex','paladin_charge','assassin_rise','assassin_backstab','assassin_lotus',
 'guardian_crush','guardian_ram','guardian_fault','priest_quake','priest_hook','priest_shoulder',
 'cinder_bolt','rime_bolt','spark_chain','storm_lance','hearth_pillar',
 'elementalist_orb','elementalist_spike','elementalist_thunder','elementalist_well',
]);
const hues={swordsman:0xff8034,paladin:0xffbb35,assassin:0xbe60ff,guardian:0xffb510,priest:0xff5420,mage:0x78ddff,elementalist:0xdba6ff};
const luminous=0xfff2cb;
export const hasPlayerStroke=(id:string)=>basic.test(id)||shortArts.has(id);

export function drawReadyEdge(g:Pen,p:ActorViewState,rig:ActorGeometry,quiet:boolean){
 const a=p.action;
 if(!a||a.phase!=='startup'||a.shieldStroke==='fist'||!hasPlayerStroke(a.id))return;
 const u=clamp(1+(a.elapsed-a.startup)/Math.min(.1,Math.max(.001,a.startup)));
 if(!u)return;
 const {hand,tip}=rig.inkSockets??rig,d=a.dir;
 const c=hues[p.profession??p.classId??'swordsman'],alpha=u*(quiet?.67:.90);
 // The catchlight travels down the weapon before the release. A cancelled
 // preparation never paints an arc, a crater or a disconnected impact.
 const caster=p.classId==='mage',r=4+u*(caster?14:8);
 const x=hand.x+(tip.x-hand.x)*u,y=hand.y+(tip.y-hand.y)*u;
 stroke(g,hand.x,hand.y,x,y,6,c,.42*alpha);
 stroke(g,hand.x,hand.y,x,y,1.9,luminous,alpha);
 for(let i=0;i<(caster?3:2);i++){
  const angle=(caster?u*2:-.32)+Math.PI*i/(caster?3:2);
  const dx=d*Math.cos(angle)*r,dy=Math.sin(angle)*r;
  tine(g,x-dx,y-dy,x+dx,y+dy,2.9,c,alpha);
 }
}

export interface StrokeAnchor {
 x:number;y:number;z:number;dir:number;tipX:number;tipY:number;handX:number;handY:number;
}

// Concentrate the colour along a curved cutting edge. The narrow hot edge
// never fills the sector between the chest and the weapon.
function ribbon(g:Pen,avoid:WeaponReadoutClearance,x:number,y:number,bx:number,by:number,X:number,Y:number,
 width:number,c:number,hot:number,alpha:number,peel:number){
 let px=x,py=y,ox=0,oy=0;
 for(let i=0;i<=13;i++){
  const t=peel+(1-peel)*i/13,k=1-t;
  const nx=k*k*x+2*k*t*bx+t*t*X,ny=k*k*y+2*k*t*by+t*t*Y;
  // A continuous tapered strip on the curve normal. Independent wide
  // straight segments left dark stitching through every luminous edge.
  const tx=k*(bx-x)+t*(X-bx),ty=k*(by-y)+t*(Y-by);
  const radius=width*.54*Math.sin(i*Math.PI/13)/Math.max(1,Math.hypot(tx,ty));
  const dx=ty*radius,dy=-tx*radius;
  if(i){
   const w=width*Math.sin((i-.5)*Math.PI/13);
   g.fillStyle(c,.17*alpha);
   g.fillTriangle(px-ox*2,py-oy*2,px+ox*2,py+oy*2,nx+dx*2,ny+dy*2);
   g.fillTriangle(px-ox*2,py-oy*2,nx+dx*2,ny+dy*2,nx-dx*2,ny-dy*2);
   g.fillStyle(c,.65*alpha);
   g.fillTriangle(px-ox,py-oy,px+ox,py+oy,nx+dx,ny+dy);
   g.fillTriangle(px-ox,py-oy,nx+dx,ny+dy,nx-dx,ny-dy);
   stroke(g,px-.06*(nx-px),py-.06*(ny-py),nx,ny,w*.33,hot,alpha);
   avoid.segment(px,py,nx,ny,w*.52);
  }
  px=nx;py=ny;ox=dx;oy=dy;
 }
}

function release(g:Pen,e:CombatEvent,b:StrokeAnchor,u:number,a:number,scale:number){
 const d=b.dir,x=b.tipX,y=b.tipY;
 const color=e.element==='fire'?0xff6c21:e.element==='frost'?0x56e6ff:e.element==='lightning'?0xb897ff:0xff7dd4;
 const star=e.actorClass==='mage',fan=e.kind==='fan',n=star?5:3;
 // Star-mage strings pull taut, elemental facets open around the muzzle.
 const r=scale*(star?24:33)*(.64+u*.85);
 for(let i=0;i<n;i++){
  const angle=i*Math.PI*2/n+(star?u:-u)*1.7;
  const dx=Math.cos(angle)*r*.62*d,dy=Math.sin(angle)*r;
  if(star){
   const X=x+dx,Y=y+dy;
   tine(g,X-dy*.61*d,Y+dx*.65*d,X,Y,3.4,color,a);
   stroke(g,X,Y,x+d*r*.68,y,1.3,luminous,.57*a);
  }else{
   const X=x+dx,Y=y+dy;
   tine(g,X-.59*dy*d,Y+.73*dx*d,X+.36*dy*d,Y-.56*dx*d,6.5,color,a);
   stroke(g,X,Y,x+1.43*dx,y+1.43*dy,1.8,luminous,a);
  }
 }
 const spread=fan?13:0;
 for(let k=fan?-1:0;k<=1;k+=2){
  tine(g,x-11*d,y+k*spread*.4,x+d*(30+r*.73),y+k*spread,fan?5.5:9,color,a);
 }
}

export function drawPlayerStroke(g:Pen,avoid:WeaponReadoutClearance,b:StrokeAnchor,e:CombatEvent,
 p:ActorViewState,pose:ActorGeometry,quiet:boolean):boolean{
 const act=p.action;
 if(!act||p.dead||act.id!==e.moveId||act.dir!==b.dir||act.phase==='startup')return false;
 const active=Math.min(.19,act.active);
 const overtime=act.elapsed-act.startup-active,fade=clamp(overtime/(e.heavy?.115:.082));
 if(fade>=1)return false;
 const id=act.id,role=e.actorClass??'swordsman',d=b.dir;
 const caster=role==='mage'||role==='elementalist',skill=shortArts.has(id);
 const heavy=e.heavy||act.weaponSmear==='finisher'||act.shieldStroke==='drop'||id==='priest_quake';
 const u=clamp((act.elapsed-act.startup)/Math.max(.01,active));
 const alpha=(quiet?.86:1)*(1-fade)**1.32*(1-.24*u*u);
 const power=(heavy?1.31:skill?1.21:1);
 // Use the displayed weapon rather than its combat proxy. Once it starts
 // withdrawing, leave the exhaust in the world. A turn discards this slot.
 if(!caster&&act.phase==='active'&&overtime<=0){
  const {hand,tip}=pose.inkSockets??pose;
  b.x=pose.footX;b.y=pose.footY;b.z=0;
  b.tipX=tip.x;b.tipY=tip.y;b.handX=hand.x;b.handY=hand.y;
  if(id==='priest_normal_2'){
   const head=bellReel(u);
   b.tipX=pose.footX+d*head.x;b.tipY=pose.footY-head.z;
  }
 }
 if(caster){release(g,e,b,u+fade*.46,alpha,power);return true;}
 const x=b.tipX,y=b.tipY,h=b.handX,k=b.handY,c=hues[role];
 const lift=e.kind==='rise'||e.kind==='launch'||id==='sky_break'||act.shieldStroke==='lift';
 const peel=.35*u*u+.61*fade;
 if(role==='guardian'){
  if(act.shieldStroke==='fist'||p.statuses.shieldAway>0)return false;
  const drop=act.shieldStroke==='drop',brace=act.shieldStroke==='brace';
  // Two curved pressure fronts, across the face of the shield. The uppercut
  // and falling rim expel air in opposite directions, never a sword slice.
  const angle=lift?-1.02:drop?1.11:brace?-.3:0;
  const nx=Math.cos(angle),ny=Math.sin(angle);
  for(let j=0;j<2;j++){
   const r=(brace?65:50)*power*(.72+.45*u-j*.19);
   const s=(u+fade)*32+j*14-14,t=s+(brace?43:62);
   ribbon(g,avoid,x+d*(nx*s+ny*r),y+ny*s-nx*r,x+d*nx*t,y+ny*t,
    x+d*(nx*s-ny*r),y+ny*s+nx*r,j?6:15,c,0xfffbc1,alpha*(j?.72:1),0);
  }
  return true;
 }
 if(role==='priest'){
  // Coals trail the flail head. The second swing pulls back at shin height.
  const pull=id==='priest_normal_2',rise=lift?-1:1;
  const length=(pull?82:heavy?142:102)*power;
  const X=x+d*(pull?length*(.52+.54*u):-length*.48);
  const Y=y-(pull?-13:heavy?length*.81:rise*56);
  ribbon(g,avoid,X,Y,x+d*(pull?38:49),y-(pull?-26:rise*37),x,y,heavy?24:15,c,0xffd968,alpha,peel);
  for(let i=-1;i<=1;i++){
   const dy=i*12,dx=d*(13-4*i*i)*power;
   tine(g,x-dx,y+dy,x+dx*1.52,y+dy-(lift?11:heavy?-14:1),6.4,c,alpha);
  }
  return true;
 }
 const dagger=role==='assassin',holy=role==='paladin';
 const reverse=e.kind==='back'||lift||id==='assassin_normal_5';
 const wheel=e.kind==='wheel'||id==='paladin_vortex'||id==='assassin_lotus';
 const side=reverse?-1:1;
 const thrust=e.kind==='thrust'||e.kind==='dash'||id==='paladin_short_charge'||id==='moon_thrust';
 const hue=holy||dagger?c:lift||reverse||thrust?0x39cfff:heavy?0xff4039:c;
 const hot=dagger?0xffdbff:holy?0xfffbb4:0xfffaf0;
 const w=(dagger?12:holy?21:18)*power;
 const reach=(dagger?65:83)*power;
 // Illuminate actual grip → tip only while the weapon is present. The
 // fading wake is free to stay behind, the grip must never float there.
 if(act.phase==='active'&&overtime<=0)tine(g,h,k,x,y,w*.36,hue,alpha);
 const tipX=x+d*6,tipY=y+side*3;
 if(thrust){
  // A piercing edge extends from the point, on the weapon axis. Two
  // staggered wisps run back from the head instead of enclosing an oval.
  const slope=(x-h)*d>8?Math.max(-.33,Math.min(.33,(y-k)/Math.abs(x-h))):0;
  const distance=reach*(.52+.64*u*(2-u)+fade*.22);
  const endX=x+d*distance,endY=y+slope*distance;
  ribbon(g,avoid,x-d*8,y-slope*8,x+d*distance*.25,y+slope*distance*.25,endX,endY,
   w*.78,hue,hot,alpha,peel);
  for(let j=-1;j<=1;j+=2){
   const spread=(dagger?16:22)*power*j*(.65+.35*u);
   const tail=j===1?27:43,at=distance*(j===1?.72:.55);
   ribbon(g,avoid,x-d*tail,y-slope*tail+spread,x,y+spread*.39,
    x+d*at,y+slope*at+spread*.18,w*.24,j===1&&dagger?0x70dfff:hue,hot,alpha*.92,peel);
  }
 }else if(wheel){
  const far=x+d*reach*(.95+.35*u);
  // A waist-high cut rolls around the target. Keep the long side in front
  // and let the returning lip die away before the guard resets.
  ribbon(g,avoid,b.x+d*24,y-36,far+d*47,y-52,tipX,tipY,w,hue,hot,alpha,peel);
  ribbon(g,avoid,b.x+d*16,y-21,far+d*38,y-7,tipX,tipY+12,
   w*.52,dagger?0x70dfff:holy?0xff6540:0xff3358,hot,alpha*.86,peel);
 }else{
  const length=lift||heavy?127:dagger?78:98;
  const y0=heavy?Math.min(y-96,b.y-b.z-148):y-side*length;
  const x0=b.x+d*Math.max(35,(x-b.x)*d-(lift?0:heavy?68:dagger?42:64));
  const bx=x+d*reach*(.87+.24*u),by=y-side*length*.61;
  ribbon(g,avoid,x0,y0,bx,by,tipX,tipY,w,hue,hot,alpha,peel);
  if(dagger){
   ribbon(g,avoid,x0+11*d,y0+side*25,bx+d*24,by-side*10,tipX-11*d,tipY+side*13,
    6,0x41cfff,0xf1ffff,alpha*.94,peel);
  }else if(holy){
   // Feathered wakes fan out from the gilded blade.
   for(let i=1;i<=4;i++){
    const t=i*.16,q=1-t;
    const X=x0*q*q+2*q*t*bx+t*t*tipX,Y=y0*q*q+2*q*t*by+t*t*tipY;
    tine(g,X-d*(38-i*4),Y-side*(22+i*2),X,Y,4.8,hue,alpha*(1-peel));
   }
  }else{
   ribbon(g,avoid,x0+14*d,y0-side*9,bx+22*d,by,tipX+5*d,tipY+side*17,
    4.5,heavy?0xffaa30:hue,hot,alpha*.8,peel);
  }
 }
 return true;
}

export function anchorStroke(b:StrokeAnchor,e:CombatEvent){
 const emitter=e.actorClass==='mage'||e.actorClass==='elementalist'?releaseSocket(e.moveId!):undefined;
 b.handX=b.x+b.dir*27;b.handY=b.y-b.z-58;
 b.tipX=b.x+b.dir*(emitter?.x??78);b.tipY=b.y-b.z-(emitter?.z??62);
}
