import type Phaser from 'phaser';
import type {CombatEvent} from '../../shared/types';

type Pen=Phaser.GameObjects.Graphics;
type Point={x:number;y:number};
type Strike={e:CombatEvent;role:string;source:Point;dir:number;where:Point};
const clamp=(n:number)=>Math.min(1,Math.max(0,n));
const gold=0xffb837,ivory=0xfff5d5,ember=0xff6337,mint=0x62f5e7;
function stroke(g:Pen,x:number,y:number,X:number,Y:number,w:number,c:number,a:number){
 if(a>.01&&w>.1)g.lineStyle(w,c,a).lineBetween(x,y,X,Y);
}
// Bevel the coloured light around a narrow, bright centre. Ends are exact
// points on a committed trajectory, including wall-clipped lane attacks.
function edge(g:Pen,x:number,y:number,X:number,Y:number,w:number,c:number,a:number){
 const dx=X-x,dy=Y-y,L=Math.max(1,Math.hypot(dx,dy)),nx=dy*w/L,ny=-dx*w/L;
 const hx=x+dx*.32,hy=y+dy*.32;
 g.fillStyle(c,a*.38).fillTriangle(x,y,hx+nx,hy+ny,X,Y);
 g.fillStyle(c,a*.64).fillTriangle(x,y,hx-nx*.64,hy-ny*.64,X,Y);
 stroke(g,x,y,X,Y,w*.7,c,a*.46);
 stroke(g,x,y,X,Y,Math.min(3,w*.28),ivory,a);
}
function eject(g:Pen,x:number,y:number,d:number,u:number,w:number,h:number,c:number,a:number){
 for(let i=0;i<11;i++){
  const dx=d*w*(.17+(i*7%11)*.08),dy=h*(.36+(i*13%7)*.12);
  const t=clamp(u*1.35-i%4*.052),k=clamp(t-.065);
  stroke(g,x+dx*k,y-dy*k*(1.52-k),x+dx*t,y-dy*t*(1.52-t),1.4+i%3,i%3?c:ivory,a*(1-t*t));
 }
}

/** A seam at the actual foe crossed in both directions. Its two cuts
 * pinch shut about the same centre, even if the target is airborne. */
export function drawCrossSeal(g:Pen,x:number,y:number,u:number,a:number,detonated=false){
 const r=detonated?18+u*39:13+22*(1-u)**3;
 for(const side of [-1,1]){
  edge(g,x-r,y+r*side,x+r,y-r*side,4,side<0?0xfa4d87:0xb37aff,a);
 }
}

// Through the last beat the ground and hand layers stay independent. Only
// secondary rays on the newly struck lanes use endX/endY. Never project
// through the far wall if a route terminates at the edge of the room.
export function drawSecondFinale(g:Pen,floor:Pen,s:Strike,u:number,a:number){
 const {e,role,where:{x,y},dir:d,source}=s,data=e.data;
 const t=u*(2-u),fade=1-u,ax=Number(data?.actorX??x),ay=Number(data?.actorY??y);
 const fromX=Number(data?.fromX??ax),fromY=Number(data?.fromY??ay)-Number(data?.fromZ??0);
 const X=Number(data?.endX??x),Y=Number(data?.endY??y);
 const radius=e.radius??220;
 if(role==='swordsman'){
  // Close the scabbard. The seam retraces the first step, then a rake of
  // short reverse cuts flares up from the path taken on the previous beat.
  // The point can be down beside the knee on the landing cel. Light the
  // whole planted blade, rather than connecting its tip with a right angle.
  edge(g,source.x,source.y,ax,ay-46,5,mint,a*fade);
  edge(g,x,y-58,X,Y-58,13*fade+3,mint,a);
  for(let i=0;i<7;i++){
   const k=(i+.45)/7,side=i%2?1:-1;
   const px=fromX+(ax-fromX)*k,py=fromY+(ay-fromY)*k-53;
   const q=clamp(t*2.3-i*.14),w=(22+31*q)*d;
   const h=side*(41+(i%3)*20)*(.58+q*.68);
   edge(g,px-w,py+h,px+w,py-h,3+5*(1-q),i%2?gold:mint,a*(1-q*.69));
  }
  for(const k of [-1,1])stroke(floor,x,y+k*29*t,X,Y+k*29*t,2,mint,a*fade);
 }else if(role==='paladin'){
  // The blade comes down out of the aerial windup. Its lit fuller stops
  // at the ground, then the split in the floor opens down the actual row.
  const sx=fromX-d*58,sy=fromY-144;
  edge(g,sx,sy,x,y,20,gold,a);
  edge(g,sx+d*15,sy-8,x,y,6,ember,.77*a);
  stroke(g,sx-d*43,sy+76,sx+d*91,sy+4,5,ivory,a*.88);
  edge(floor,x,y,X,Y,9+7*fade,gold,a);
  for(let i=0;i<8;i++){
   const k=(i+.37)/8,q=clamp(t*2.2-k),h=(37+(i*23%44))*Math.sin(Math.PI*q);
   const xx=x+k*(X-x),yy=y+k*(Y-y);
   if(h>1)edge(g,xx,yy,xx+d*h*.32,yy-h,7,i%2?gold:ember,a*.88);
  }
  eject(g,x,y,d,u,173,274,gold,a);
 }else if(role==='assassin'){
  // Two opposite passes meet on the struck lane. The outer tips separate
  // again with the recoil rather than lingering as a circular glyph.
  for(const k of [-1,1]){
   const h=(74+67*t)*k,w=Math.min(206,radius)*d;
   const c=k<0?0xfe417f:0xab74ff;
   edge(g,x-w,y-57+h,x+w,y-57-h,10*fade+3,c,a);
   edge(g,source.x,source.y,x+k*d*67,y-53-k*42,6,c,a);
   for(let i=0;i<5;i++){
    const phase=clamp(u*1.55-.1*i),L=w*(.34+.55*phase);
    const xx=x+L*k,yy=y-62-h*(L/w)*k+(i-2)*13;
    edge(g,xx,yy,xx+w*.27*k,yy-h*.24*k,3.8,c,a*(1-phase));
   }
  }
 }else if(role==='guardian'){
  // A front rank of pressure surges out of the actual shield. Braced
  // against an immovable foe, the returning pressure travels back instead.
  const braced=data?.braced===true,reach=braced?43:radius*.87;
  for(let i=0;i<3;i++){
   const q=clamp(t*1.28-i*.13),U=x+d*reach*q,h=(177-i*28)*(1-.4*q);
   const power=(1-q*.66)*a;
   edge(g,U-d*11,y-h,U+d*9,y-9,8,gold,power);
   stroke(g,U-d*11,y-h,U-d*39,y-h+22,2,ivory,power);
   for(const side of [-1,1])edge(floor,U+d*9,y,U-d*66,y+side*(33+48*q),4,gold,power*.7);
  }
  for(let i=0;i<9;i++){
   const Y=y-16-i*16,X=x+d*reach*t;
   edge(g,X,Y,X-d*(47+(i*19%57)+t*(braced?123:24)),Y+i-4,4.1,gold,a*.58);
  }
  eject(g,x,y,braced?-d:d,u,braced?225:152,211,gold,a);
 }else if(role==='priest'){
  // The weight falls onto the centre of a spreading, double bell peal.
  // The chain from hand to hammer is drawn by the weapon renderer.
  for(const k of [-1,1]){
   for(let j=0;j<2;j++){
    const q=clamp(t*1.33-j*.26),r=radius*q;
    const h=(49+j*17)*Math.sin(q*Math.PI);
    const pulse=a*(1-q*.75);
    const xx=x+k*r;
    for(let i=-3;i<=3;i++){
     const v=i/3,dx=k*22*v*v;
     stroke(floor,xx-dx,y+v*32,xx-dx-k*13,y+v*32+2,2.8,gold,pulse);
     const height=h*(.19+((i+4)*13%7)*.14);
     edge(g,xx-dx,y+v*22,xx+k*(height*.35-dx*k),y+v*22-height,3.4,i%2?ember:gold,pulse);
    }
   }
   eject(g,x,y,k,u,radius,258,ember,a);
  }
 }else if(role==='mage'){
  // Two stellar cores linked by the mage's real steering line. The outer
  // points leave their orbits inwards, then the remaining core blinks out.
  const focus=y-30;
  edge(g,source.x,source.y,x,focus,5,0x8fefff,a*.72);
  edge(g,x,focus,X,Y-30,11,0xc399ff,a*.91);
  const r=14+15*(1-t);
  floor.fillStyle(0x120e25,a*.76).fillCircle(x,focus,r);
  for(let j=0;j<3;j++){
   const k=j*2.0944+u*3.2;
   let px=x+Math.cos(k)*r,py=focus+Math.sin(k)*r;
   for(let i=1;i<=14;i++){
    const q=i/14,v=k+q*2.2,R=r+q*q*217*(1-t);
    const xx=x+Math.cos(v)*R,yy=focus+Math.sin(v)*R*(1-q*.56);
    stroke(g,px,py,xx,yy,1+(1-q)*5,j===1?0xffb669:0x8aeaff,a*(1-q*.53));
    px=xx;py=yy;
   }
  }
 }else if(role==='elementalist'){
  const ice=e.element==='frost'||e.element==='ice',fire=e.element==='fire';
  const c=ice?0x7fefff:fire?0xff8424:0xb69cff;
  edge(g,source.x,source.y,x,y-17,8,c,a);
  for(const side of [-1,1]){
   if(fire)eject(g,x,y,side,u,radius*.93,314,c,a);
   for(let i=0;i<5;i++){
    const k=(i+.35)/5,q=clamp(t*1.33-k*.33);
    const xx=x+side*k*radius*.86,yy=y+Math.sin(i*9.67)*12;
    if(ice){
     const h=(152-62*k)*Math.sin(q*Math.PI);
     if(h>1)edge(g,xx,yy,xx+side*h*.34,yy-h,16,c,a*.9);
    }else if(fire){
     const len=(.08+q)*radius*.76;
     edge(g,x+side*len*.52,y-8-i*7,x+side*len,y-8-(i*24+41)*(1-q),9,ember,a*(1-q));
    }else{
     if(i%2)continue;
     const sx=x+side*(95+i*21),sy=y-238+(i*23%37);
     let px=sx,py=sy;
     for(let j=1;j<=11;j++){
      const v=j/11,jitter=Math.sin(Math.PI*v)*Math.sin(16*j+i*7+side*2+u*8);
      const U=sx+(xx-sx)*v+jitter*(24+5*i),V=sy+(yy-sy)*v+9*jitter;
      const power=a*(.76+.24*Math.cos(v*19-u*7));
      stroke(g,px,py,U,V,8,c,.22*power);
      stroke(g,px,py,U,V,2.1,0xede3ff,power);
      if(j===4||j===8){
       const fx=U+side*(j===4?-29:42);
       stroke(g,U,V,fx,V+14,2,c,power);
       stroke(g,fx,V+14,fx-side*8,V+48,1.3,ivory,power*.7);
      }
      px=U;py=V;
     }
     eject(floor,xx,yy,side,u,67,55,c,a*.8);
    }
   }
  }
 }
}
