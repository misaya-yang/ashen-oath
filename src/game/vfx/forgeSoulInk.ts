import type Phaser from 'phaser';
import type {CombatSnapshot,ProjectileViewState,VisualSettings} from '../../shared/types';
import {GROUND_DEPTH_SCALE} from '../combat/groundGeometry';

type G=Phaser.GameObjects.Graphics;
type Soul=NonNullable<CombatSnapshot['forgeSoul']>;
const tau=2*Math.PI;
function glint(g:G,x:number,y:number,u:number,v:number,tint:number,a:number,size=1){
  g.lineStyle(4.6*size,tint,.26*a).lineBetween(x,y,u,v);
  g.lineStyle(1.45*size,tint,a).lineBetween(x,y,u,v);
  g.lineStyle(.8*size,0xfff7d7,.92*a).lineBetween(u-(u-x)*.66,v-(v-y)*.66,u,v);
}

/** The little brass quills ride the actual swept shots until they leave combat. */
export function drawForgeNeedle(g:G,b:ProjectileViewState,s:VisualSettings){
  const x=b.x,y=b.y-b.z,angle=Math.atan2(b.vy,b.vx),u=Math.cos(angle),v=Math.sin(angle);
  const alpha=s.reducedFlash?.73:1;
  glint(g,x-u*(s.effects?33:12),y-v*(s.effects?33:12),x+u*6,y+v*6,0xffb142,alpha,1.4);
  if(s.effects)for(const side of [-1,1]){
    g.lineStyle(1.45,0xffda7b,alpha).lineBetween(x+u*4,y+v*4,x-u*7-side*v*3.5,y-v*7+side*u*3.5);
    g.fillStyle(0xffc456,.75*alpha).fillCircle(x-u*21+side*v*4,y-v*21-side*u*4,1.3);
  }
}

/** Local, clocked accents only. No camera or screen flash; large strokes go on
 * the ground, so live postures and hostile strike tells stay in front. */
export function drawForgeSoul(g:G,floor:G,soul:Soul,reduced:boolean){
  const mark=soul.pulse;if(!mark)return;
  const {x,y:footY,z,dir:d,progress:t}=mark,y=footY-z;
  const fade=(1-t*t)*(reduced?.58:.94),u=1-(1-t)**3;
  switch(soul.id){
    case 'comb':
      for(let i=-2;i<=2;i++){
        const a=i*.46,dx=d*Math.cos(a),dy=Math.sin(a);
        glint(g,x+dx*u*43,y+dy*u*43,x+dx*(21+24*u),y+dy*(21+24*u),0xffb950,fade);
      }
      break;
    case 'whiteout': {
      const end=x+d*241;
      for(let i=-1;i<=1;i++){
        const frost=i===0?0xc4f7ff:0x69c6f6,oy=i*(19-11*u);
        glint(g,x+d*(u*140+i*14),y+oy,end-d*(Math.abs(i)*38+4),y+i*4,frost,fade*(i===0?1:.65),i===0?2:1);
      }
      if(!reduced)for(let i=0;i<9;i++){
        const px=x+d*(24+22*i+18*u),py=y+Math.sin(i*7)*19-12*u;
        g.fillStyle(0xebfcff,fade).fillEllipse(px,py,4,1.7);
      }
      break;
    }
    case 'pendulum': {
      const lean=d*Math.sin(t*tau)*14*(1-t),py=y+12*u;
      glint(g,x-lean,y-46,x+lean,py,0xeaa24a,fade,1.6);
      g.lineStyle(2.4,0xffce72,fade).strokeCircle(x+lean,py,8);
      for(let i=0;i<3;i++){
        const r=21+u*35-i*8;
        g.lineStyle(2.35-i*.56,i===0?0xffcb73:0xf2a34b,fade*(1-.17*i))
          .strokeEllipse(x+lean,py+7-i*6,2*r,r*.46);
      }
      break;
    }
    case 'masque': {
      // A return cut runs from behind the live target to its bow side.
      for(let blade=0;blade<2;blade++)for(let i=0;i<13;i++){
        const q=(i/13),a=(q-.5)*2.34,dot=(k:number)=>x+d*((u-.44)*61-(1-Math.cos(k))*53-16*blade);
        const dy=(k:number)=>y+Math.sin(k)*55+blade*8,edge=a+2.34/13;
        const weight=1-Math.abs(2*q-1);
        g.lineStyle(1+weight*5,blade?0x984785:0xea72af,fade*.65).lineBetween(dot(a),dy(a),dot(edge),dy(edge));
        g.lineStyle(1.6,blade?0xf2a5dc:0xffddd5,fade).lineBetween(dot(a)+d*2,dy(a),dot(edge)+d*2,dy(edge));
      }
      break;
    }
    case 'keel':
    case 'sluice': {
      const pull=soul.id==='keel',r=pull?220-199*u:36+119*u,c=pull?0x7ed3c8:0xff964a;
      const count=pull?8:15,spacing=tau/count;
      for(let i=0;i<count;i++){
        const a=(i+.5)*spacing,dx=Math.cos(a),dy=Math.sin(a)/GROUND_DEPTH_SCALE;
        const px=x+dx*r,py=y+dy*r,alt=7+5*Math.sin(i*2.4);
        if(pull){
          glint(floor,x+dx*(r+38*u),y+dy*(r+38*u),px,py,c,fade);
          for(const side of [-1,1])glint(floor,px+12*dx-16*side*dy,py+12*dy+5*side*dx,px,py,c,fade);
        }else{
          const glow=fade*(.7+alt/42),h=alt*(.9+1.7*Math.sin(t*Math.PI));
          glint(floor,px-16*dy,py+6*dx,px+25*dy,py-9*dx,c,glow,2.45);
          glint(g,px,py,px+dx*11,py-h,c,glow,1.35);
          if(!reduced)g.fillStyle(0xffd476,glow).fillCircle(px+dx*14,py-h-6-17*u,1.75);
        }
      }
      floor.lineStyle(1.4,c,fade*.6).strokeEllipse(x,y,r*2,r*2/GROUND_DEPTH_SCALE);
      break;
    }
  }
}
