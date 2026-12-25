import type Phaser from 'phaser';
import type {ActorGeometry} from '../animation/ActorView';
import type {ActorViewState,CombatSnapshot,VisualSettings} from '../../shared/types';
type Rig=Readonly<ActorGeometry>;
/** Friendly links are thin brush dashes at shield height, never a telegraph painted on the floor. */
export function drawCompanySignal(ink:Phaser.GameObjects.Graphics,ground:Phaser.GameObjects.Graphics,a:ActorViewState,
 frame:Pick<CombatSnapshot,'time'|'enemies'>,get:(uid:string)=>Rig|undefined,settings:Pick<VisualSettings,'effects'|'reducedFlash'>){
 const c=a.companyCue;if(!c||a.dead||a.stagger>0||a.action||c.age>=c.duration)return false;
 const g=get(a.uid);if(!g)return false;
 const t=c.age/c.duration,w=Math.sin(Math.PI*(.16+.84*t)),soft=settings.reducedFlash?.72:1,v=w*soft;
 const s=g.inkSockets??g,h=s.hand,k=s.tip,d=a.dir,H=g.bodyHeight??Math.max(34,Math.abs(h.y-g.footY)*1.55);
 if(c.beat==='cover'){
  const ally=frame.enemies.find(e=>e.uid===c.owner&&!e.dead),mate=ally&&get(ally.uid);
  if(!ally||!mate)return false;
  const face={x:h.x+(k.x-h.x)*.46,y:h.y+(k.y-h.y)*.46};
  const end=mate.inkSockets?.hand??mate.hand,dx=end.x-face.x,dy=end.y-face.y;
  const distance=Math.hypot(dx,dy);
  if(distance>13)for(let from=7;from<distance-5;from+=11){
    const to=Math.min(distance-5,from+5),u=from/distance,q=to/distance;
    ink.lineStyle(1.7,0xd9b783,.68*v).lineBetween(face.x+dx*u,face.y+dy*u+4*Math.sin(u*Math.PI),face.x+dx*q,face.y+dy*q+4*Math.sin(q*Math.PI));
  }
  const half=Math.min(16,H*.145);
  ink.lineStyle(3.4,0xce9153,.46*v).lineBetween(face.x-d*2,face.y-half,face.x+d*4,face.y).lineBetween(face.x+d*4,face.y,face.x,face.y+half);
  ink.lineStyle(1.35,0xffda9d,.81*v).lineBetween(face.x,face.y-half*.68,face.x+d*3,face.y-1);
  return true;
 }
 if(c.beat==='yield'){
  const dx=c.stepX,dy=c.stepY,fx=g.footX,fy=g.groundY??g.footY;
  const spread=t*t*17;
  for(let j=0;j<(settings.effects?5:3);j++){
    const sign=j%2===0?1:-1,n=4+j*3.8,x=fx-dx*(5+spread)+sign*n*(.2+t*.42),y=fy-dy*(4+spread*.55)+sign*(2+j*.47);
    ground.fillStyle(j%2?0xbba98c:0x9b816a,.60*(1-t)*soft).fillEllipse(x,y-Math.sin(t*Math.PI)*(2+j*.86),2.2+(1-t)*3.1,1.9+(1-t)*1.8);
  }
  return true;
 }
 // A tiny warm reflection runs along the drawn bow limb, not a second projectile
 // or an extra attack timer. Mirror from the real hand/tip for either flank.
 const dx=k.x-h.x,dy=k.y-h.y,L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L,reach=Math.min(14,Math.max(7,L*.34));
 const cx=h.x+dx*(.42+.43*t),cy=h.y+dy*(.42+.43*t),pulse=(1-t)*v;
 ink.lineStyle(2.5,0xe6b575,.82*v).lineBetween(cx-ux*reach,cy-uy*reach,cx+ux*reach,cy+uy*reach);
 ink.lineStyle(1.4,0xffe7ae,pulse).lineBetween(cx-uy*4,cy+ux*4,cx+uy*4,cy-ux*4);
 return true;
}
