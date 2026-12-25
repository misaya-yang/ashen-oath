import type Phaser from 'phaser';
import type {ActorViewState} from '../../shared/types';
import type {ActorGeometry} from '../animation/ActorView';
import type {WeaponReadoutClearance} from './weaponReadoutClearance';

const ash={base:0x914840,metal:0xffae74,edge:0xfff0ce},rise={base:0x476965,metal:0x8bdbc6,edge:0xedfff0},
 oath={base:0x92602b,metal:0xfbc570,edge:0xfff7da},shade={base:0x64457c,metal:0xd0a1f2,edge:0xf7eaff},
 hammer={base:0x8e442d,metal:0xf9a153,edge:0xffecc6};
const capacity=7,lifetime=.070;
type Pen=Phaser.GameObjects.Graphics;
function quad(g:Pen,ax:number,ay:number,bx:number,by:number,cx:number,cy:number,dx:number,dy:number,mask?:WeaponReadoutClearance){
 g.fillTriangle(ax,ay,bx,by,cx,cy).fillTriangle(ax,ay,cx,cy,dx,dy);
 mask?.face(ax,ay,bx,by,cx,cy);mask?.face(ax,ay,cx,cy,dx,dy);
}

/** Temporary swept steel over two *drawn* cels. The tip turns around its moving hand
 * rather than cutting a chord through the chest. No effect for still air in a held
 * pose. A fixed ring provides all history; no new display objects or per-frame arrays. */
export class WeaponSmear{
 private readonly rows=new Float64Array(capacity*5); // hand, tip and action-clock timestamp
 private first=0;private size=0;
 private move='';private dir=0;private clock=-1;
 clear(){this.move='';this.dir=0;this.size=this.first=0;this.clock=-1;}
 private append(hx:number,hy:number,tx:number,ty:number,t:number){
  if(this.size===capacity){this.first=(this.first+1)%capacity;this.size--;}
  const i=((this.first+this.size++)%capacity)*5,s=this.rows;
  s[i]=hx;s[i+1]=hy;s[i+2]=tx;s[i+3]=ty;s[i+4]=t;
 }
 draw(g:Pen,p:ActorViewState,rig:ActorGeometry|undefined,quiet:boolean,clearance?:WeaponReadoutClearance):boolean{
  const a=p.action,s=this.rows,socket=rig?.inkSockets??rig,kind=a?.weaponSmear;
  if(!kind||!a||!socket||p.dead||a.awakeningTick!==undefined||a.phase==='recovery'){this.clear();return false;}
  const {hand:h,tip:T}=socket,t=a.elapsed;
  if(!Number.isFinite(h.x+h.y+T.x+T.y)||Math.hypot(T.x-h.x,T.y-h.y)<5){this.clear();return false;}
  if(this.move!==a.id||this.dir!==a.dir||t<this.clock||t-this.clock>.11){this.clear();this.move=a.id;this.dir=a.dir;}
  // Keep exactly the last preparation pose, never ink the wind-up or a cancelled swing.
  if(a.phase==='startup'){this.first=this.size=0;this.append(h.x,h.y,T.x,T.y,t);this.clock=t;return false;}
  if(!this.size||t>this.clock+1e-7){
   const i=((this.first+this.size-1+capacity)%capacity)*5;
   if(this.size&&Math.hypot(h.x-s[i],h.y-s[i+1])>120)this.first=this.size=0;
   this.append(h.x,h.y,T.x,T.y,t);this.clock=t;
  }
  while(this.size>=2&&t-s[((this.first+1)%capacity)*5+4]>=lifetime){this.first=(this.first+1)%capacity;this.size--;}
  const dye=p.profession==='guardian'||p.profession==='paladin'?oath:p.profession==='assassin'?shade:p.profession==='priest'?hammer:kind==='launcher'?rise:ash;
  const span=kind==='finisher'?31:kind==='launcher'?24:28,light=quiet?.49:1;
  let visible=false,prev=this.first*5;
  for(let q=1;q<this.size;q++){
   const next=((this.first+q)%capacity)*5;
   const hx=s[prev],hy=s[prev+1],dx=s[next]-hx,dy=s[next+1]-hy;
   const x0=s[prev+2]-hx,y0=s[prev+3]-hy,x1=s[next+2]-s[next],y1=s[next+3]-s[next+1];
   const a0=Math.atan2(y0,x0),turn=Math.atan2(x0*y1-y0*x1,x0*x1+y0*y1);
   const r0=Math.hypot(x0,y0),r1=Math.hypot(x1,y1),len=Math.hypot(s[next+2]-s[prev+2],s[next+3]-s[prev+3]);
   const age0=s[prev+4],dt=s[next+4]-age0;
   prev=next;
   if(dt<=0||len<1.7||len/dt<115)continue; // do not turn idle socket drift into an attack
   const start=Math.max(0,(t-lifetime-age0)/dt),steps=Math.min(8,Math.max(1,Math.ceil(Math.abs(turn)*(1-start)/.31)));
   let X=0,Y=0,Xi=0,Yi=0,Xe=0,Ye=0;
   for(let k=0;k<=steps;k++){
    const u=start+(1-start)*k/steps,angle=a0+turn*u,c=Math.cos(angle),v=Math.sin(angle),r=r0+(r1-r0)*u;
    // Preserve the submitted endpoints exactly, even while the sprite mirrors or leans.
    const x=k===steps?s[next+2]:hx+dx*u+c*r,y=k===steps?s[next+3]:hy+dy*u+v*r;
    const fade=Math.max(0,1-(t-(age0+dt*u))/lifetime);
    const width=Math.min(r*.48,span)*(.22+.78*fade)*Math.min(1,len/14);
    const xi=x-c*width,yi=y-v*width,xe=x-c*width*.40,ye=y-v*width*.40;
    if(k){
     g.fillStyle(dye.base,(.08+.25*fade)*light);quad(g,Xi,Yi,Xe,Ye,xe,ye,xi,yi,clearance);
     g.fillStyle(dye.metal,(.12+.48*fade)*light);quad(g,Xe,Ye,X,Y,x,y,xe,ye,clearance);
     const edge=(1.0+1.5*fade)*(quiet?.80:1);
     g.lineStyle(edge,dye.edge,(.24+.57*fade)*light).lineBetween(X,Y,x,y);
     clearance?.segment(X,Y,x,y,edge+2);
     visible=true;
    }
    X=x;Y=y;Xi=xi;Yi=yi;Xe=xe;Ye=ye;
   }
  }
  return visible;
 }
}
