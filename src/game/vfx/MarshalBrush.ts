import {brush,point,tau,unit,type Dye,type Pen,type Point} from './BossBrush';

export const marshalDyes:readonly Dye[]=[
  {shade:0x521720,body:0xf7631f,edge:0xffe093},
  {shade:0x3f243d,body:0xdd9941,edge:0xffefbd},
  {shade:0x0e273b,body:0x1aafbd,edge:0xe0fff5},
  {shade:0x253774,body:0x61c5ff,edge:0xeefaff},
  {shade:0x641322,body:0xff3710,edge:0xffdb70},
  {shade:0x110f24,body:0x582d72,edge:0xfae4ff},
];

/** A sliver of reflected light, tapering to the tangent of the stroke.
 * Neither a fixed screen axis nor a rotated rectangular slash texture. */
export function flick(g:Pen,x:number,y:number,dx:number,dy:number,w:number,c:number,a:number){
  const k=w/Math.max(1,Math.hypot(dx,dy)),nx=dy*k,ny=-dx*k;
  g.fillStyle(c,a).fillTriangle(x+nx,y+ny,x-nx,y-ny,x+dx,y+dy)
   .fillTriangle(x+nx,y+ny,x-nx,y-ny,x-dx*.38,y-dy*.38);
}

/** Partial reflected arcs avoid reading as additional collision rings. */
export function shimmer(g:Pen,p:Dye,x:number,y:number,w:number,h:number,t:number,angle:number,a:number,size:number){
  let X=x+w*Math.cos(t),Y=y+h*Math.sin(t);
  const steps=Math.ceil(Math.abs(angle)*5)+3;
  for(let i=1;i<=steps;i++){
    const u=i/steps,v=t+angle*u,px=x+w*Math.cos(v),py=y+h*Math.sin(v);
    const f=.14+.86*Math.sin(Math.PI*u),glint=a*f;
    g.lineStyle((2+size)*f,p.body,glint*.67).lineBetween(X,Y,px,py);
    g.lineStyle(1.4,p.edge,glint).lineBetween(X,Y,px,py);
    X=px;Y=py;
  }
}

export function feather(g:Pen,p:Dye,x:number,y:number,dx:number,dy:number,w:number,a:number){
  const k=w/Math.max(.1,Math.hypot(dx,dy)),nx=-dy*k,ny=dx*k;
  const at=(f:number,h:number)=>point(x+dx*f+nx*h,y+dy*f+ny*h);
  brush(g,p,a,w*.52,at(0,0),at(.45,.8),at(.72,.48),at(1,0),8);
  for(let i=1;i<5;i++){
    const b=at(i*.16,.44),c=at(i*.16-.14,i%2?1.08:-.29);
    g.lineStyle(1.4,p.edge,a*.91).lineBetween(b.x,b.y,c.x,c.y);
  }
}

/** Broad broken ink and the trailing split hairs of a dry brush. */
export function dryInk(g:Pen,p:Dye,from:Point,to:Point,bend:number,w:number,a:number){
  const dx=to.x-from.x,dy=to.y-from.y,n=1/Math.max(1,Math.hypot(dx,dy));
  const at=(f:number,h:number)=>point(from.x+dx*f-dy*h*n,from.y+dy*f+dx*h*n);
  brush(g,p,a,w,from,at(.18,bend),at(.47,-bend*.26),to,15);
  for(const s of [-1,1]){
    brush(g,p,.73*a,1.83,at(.09,s*w*.48),at(.42,bend+s*w),
      at(.66,-bend*.43+s*w*.62),at(.89,w*s*.24),9);
  }
  for(let i=0;i<9;i++){
    const v=Math.sin(i*82.9+from.x*.38),P=at(.46+i*.054,(w+11)*v);
    g.fillStyle(i%3?p.shade:p.edge,a*(.57+.4*Math.abs(v))).fillCircle(P.x,P.y,1.4+1.8*Math.abs(v));
  }
}

export function sprayDust(g:Pen,p:Dye,x:number,y:number,r:number,t:number,a:number){
  for(let i=0;i<11;i++){
    const u=unit(t*(1+.28*Math.sin(7*i))),angle=i*2.4,dx=Math.cos(angle)*r,dy=-r*(.25+.86*Math.abs(Math.sin(11*i)));
    const tx=x+u*dx,ty=y+u*dy+u*u*r*.72;
    flick(g,tx,ty,dx*.115,(dy+1.44*r*u)*.115,i%2?1.2:2.2,i%3?p.edge:p.body,a*(1-u*u));
  }
}

export function splinter(g:Pen,p:Dye,x:number,y:number,t:number,size:number,a:number){
  const start=t*.75;
  for(let i=0;i<7;i++){
    const theta=start+tau*i/7,dx=Math.cos(theta),dy=Math.sin(theta);
    const length=6+size*(1+.64*Math.cos(i*4));
    flick(g,x+dx*size*.35,y+dy*size*.35,dx*length,dy*length,1.2,p.edge,a);
  }
}
