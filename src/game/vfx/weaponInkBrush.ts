import type Phaser from 'phaser';

export type Pen=Phaser.GameObjects.Graphics;
export type Point={x:number;y:number};
export type WeaponSockets={hand:Point;tip:Point;emit?:Point};
export const clamp=(v:number)=>Math.max(0,Math.min(1,v));
export const gold=0xffb642,ember=0xff6137,mint=0x66e9da,ivory=0xfff2c9,ice=0x6edfff,iris=0xc796ff;
export function stroke(g:Pen,x:number,y:number,X:number,Y:number,w:number,c:number,a:number){
 if(a>.012&&w>.1)g.lineStyle(w,c,a).lineBetween(x,y,X,Y);
}

// Colour on the two bevels, with a tapered spine through the middle.
export function tine(g:Pen,x:number,y:number,X:number,Y:number,w:number,c:number,a:number){
 const dx=X-x,dy=Y-y,L=Math.hypot(dx,dy);
 if(L<1||a<.02)return;
 const nx=dy*w/L,ny=-dx*w/L,hx=x+dx*.31,hy=y+dy*.31;
 g.fillStyle(c,a*.42).fillTriangle(x,y,hx+nx,hy+ny,X,Y);
 g.fillStyle(c,a*.18).fillTriangle(x,y,hx-nx,hy-ny,X,Y);
 stroke(g,x,y,X,Y,w*.75,c,a*.77);
 stroke(g,x,y,X,Y,Math.min(2.7,w*.29),ivory,a);
}

export function curve(g:Pen,x:number,y:number,u:number,v:number,X:number,Y:number,w:number,c:number,a:number){
 let ox=x,oy=y;
 for(let i=1;i<=12;i++){
  const s=i/12,k=1-s,U=x*k*k+2*u*s*k+X*s*s,V=y*k*k+2*v*s*k+Y*s*s;
  const r=Math.sin(Math.PI*(i-.5)/12)*w*1.28;
  stroke(g,ox,oy,U,V,2.6*r,c,a*.24);
  stroke(g,ox,oy,U,V,r,c,a*.78);
  stroke(g,ox,oy,U,V,r*.34,ivory,a);
  ox=U;oy=V;
 }
}

export function motes(g:Pen,x:number,y:number,w:number,h:number,t:number,c:number,a:number){
 for(let i=0;i<14;i++){
  const u=clamp(t*1.25-(i%4)*.036),v=clamp(u-.067),dx=w*Math.sin(i*2.4),dy=h*(.3+(i*11%17)/20);
  stroke(g,x+dx*v,y-dy*v*(1.36-v),x+dx*u,y-dy*u*(1.36-u),1+i%3,i%3?c:ivory,a*(1-u*u));
 }
}

export function arcBolt(g:Pen,H:Point,x:number,y:number,t:number,a:number){
 let X=H.x,Y=H.y;
 const dx=x-X,dy=y-Y,L=Math.max(1,Math.hypot(dx,dy)),scale=Math.min(1,L/160);
 const seed=H.x*.087+H.y*.11,segments=Math.max(9,Math.min(25,Math.round(L/16)));
 for(let i=1;i<=segments;i++){
  const f=i/segments,s=Math.sin(f*Math.PI)*scale;
  const current=seed+9*t;
  const jitter=(Math.sin(f*12+current)*13+Math.sin(f*31+current)*7+Math.sin(i*9.53+seed+18*t)*10)*s;
  const U=H.x+f*dx-dy/L*jitter,V=H.y+f*dy+dx/L*jitter;
  stroke(g,X,Y,U,V,15,0x783ddb,.18*a);
  stroke(g,X,Y,U,V,6.2,0xa998ff,.61*a);
  stroke(g,X,Y,U,V,1.9,0xe8f6ff,a);
  if(i%6===2&&i<segments-2){
   const side=Math.sin(seed+i)>0?1:-1;
   let A=U,B=V;
   for(let j=1;j<=5;j++){
    const axis=(j*8+Math.sin(current+j*7)*7)*s;
    const sideStep=side*(j*10+Math.sin(j*4+seed+i)*11)*s;
    const ex=U+(axis*dx-sideStep*dy)/L,ey=V+(axis*dy+sideStep*dx)/L;
    stroke(g,A,B,ex,ey,5-j*.81,iris,a*.47);
    stroke(g,A,B,ex,ey,2-j*.33,ivory,a*(1-j*.13));
    A=ex;B=ey;
   }
  }
  X=U;Y=V;
 }
}

// The four points in the advancing metal lip remain on actual shield
// sockets. Never substitute an airborne projectile's release for its toe.
export function rim(g:Pen,top:Point,foot:Point,d:number,power:number,a:number){
 const mx=(top.x+foot.x)*.5+d*(8+power*10),my=(top.y+foot.y)*.5;
 curve(g,top.x,top.y,mx,my,foot.x,foot.y,5+power*5,gold,a);
 for(let i=1;i<=4;i++){
  const k=i/5,j=1-k;
  const x=top.x*j*j+2*mx*k*j+foot.x*k*k,y=top.y*j*j+2*my*k*j+foot.y*k*k;
  stroke(g,x,y,x-d*(9+power*24),y-2,2.2,gold,a*.7);
  g.fillStyle(ivory,a*.97).fillCircle(x,y,1.7);
 }
}

export function chain(g:Pen,H:Point,x:number,y:number,sag:number,a:number){
 const n=Math.min(26,Math.max(2,Math.floor(Math.hypot(H.x-x,H.y-y)/12)));
 let X=H.x,Y=H.y;
 for(let i=1;i<=n;i++){
  const k=i/n,U=H.x+(x-H.x)*k,V=H.y+(y-H.y)*k+4*sag*k*(1-k);
  const t=(i%2?1.2:3.1)/Math.max(1,Math.hypot(X-U,Y-V));
  stroke(g,X,Y,U,V,4.3,0x292022,a);
  for(const sign of [-1,1]){
   const mx=(X+U)*.5+sign*(Y-V)*t,my=(Y+V)*.5-sign*(X-U)*t;
   stroke(g,X,Y,mx,my,1.6,sign>0?gold:0xca7645,a);
   stroke(g,mx,my,U,V,1.6,sign>0?ivory:gold,a);
  }
  X=U;Y=V;
 }
 for(let j=0;j<4;j++)g.fillStyle(j===3?ivory:j===2?gold:ember,a*(.12+.14*j)).fillCircle(x,y,18-j*5);
}
