import {nightSigils,type Heraldry} from './NightHeraldry';
import {chronicles,type Chronicle} from '../../data/chronicles';
import type Phaser from 'phaser';

export type Pen=Phaser.GameObjects.Graphics;
export type Point={x:number;y:number};
export type Dye={shade:number;body:number;edge:number;seal?:Chronicle['pattern'];volume?:1|2;night?:Heraldry};
// Southern bronze, cold silver and the other local materials carry from
// the weapon into every projectile and phase transition.
const district:Record<string,Dye>={
  rootcourt:{shade:0x42181c,body:0xec6325,edge:0xffe599},
  belltower:{shade:0x523025,body:0xe5962e,edge:0xfff0c8},
  tidalwell:{shade:0x133d51,body:0x2ea996,edge:0xd1fff2},
  bonepass:{shade:0x1e3254,body:0x5ca5f1,edge:0xdfedff},
  sunworks:{shade:0x5e1625,body:0xff4624,edge:0xffca64},
  hollowthrone:{shade:0x331644,body:0xc44acc,edge:0xfee6ff},
};
const armies=[district.rootcourt,district.belltower,district.tidalwell,district.bonepass,district.sunworks,district.hollowthrone];
export const bossDyes:Readonly<Record<string,Dye>>={
 ...Object.fromEntries(Object.entries(nightSigils).map(([id,night])=>[id,{...armies[night.army],night}])),
 ...Object.fromEntries(chronicles.map(site=>[site.id+'-chief',{
    ...district[site.parent],seal:site.pattern,volume:site.volume}])),
 rootwarden:{shade:0x381717,body:0xe95c25,edge:0xffdc8b},
 bellsaint:{shade:0x552a1f,body:0xe29735,edge:0xfff1c6},
 tidalwidow:{shade:0x103047,body:0x18a7ae,edge:0xc9fff7},
 frostking:{shade:0x25355b,body:0x6cacf2,edge:0xe3ffff},
 sunbeast:{shade:0x61121e,body:0xff651a,edge:0xffef95},
 ringless:{shade:0x261639,body:0xa03fe0,edge:0xffd0fd},
 'vault-castellan':{shade:0x462117,body:0xed8027,edge:0xffecb8},
 'vault-choirmaster':{shade:0x183f48,body:0x23c9b5,edge:0xf0ffd1},
 'vault-beast':{shade:0x450f1b,body:0xd8281c,edge:0xffb783}
};
export const unit=(v:number)=>Math.max(0,Math.min(1,v));
export const point=(x:number,y:number):Point=>({x,y});
export const tau=2*Math.PI;

/** Short, tapered brush stroke. Tessellate both sides of a cubic with the
 * same sample points so the lit cutting edge stays bound to the pigment.
 * Each cross section is projected onto the tangent's normal. */
export function brush(g:Pen,dye:Dye,alpha:number,width:number,a:Point,b:Point,c:Point,d:Point,steps=10){
 if(alpha<.015||width<.6)return;
 let x=a.x,y=a.y,lx=x,ly=y,rx=x,ry=y;
 for(let i=1;i<=steps;i++){
  const t=i/steps,v=1-t,s=v*v*v,w=3*v*v*t,h=3*v*t*t,k=t*t*t;
  const X=s*a.x+w*b.x+h*c.x+k*d.x,Y=s*a.y+w*b.y+h*c.y+k*d.y;
  const dx=X-x,dy=Y-y;
  const radius=width*4*t*v*(.72+.56*t)/Math.max(.01,Math.hypot(dx,dy));
  const left=X-dy*radius,top=Y+dx*radius,right=X+dy*radius,bottom=Y-dx*radius;
  const fade=alpha*(.4+.6*t);
  g.fillStyle(dye.shade,.77*fade).fillTriangle(lx,ly,left,top,x,y).fillTriangle(x,y,left,top,X,Y);
  g.fillStyle(dye.body,.82*fade).fillTriangle(rx,ry,right,bottom,x,y).fillTriangle(x,y,right,bottom,X,Y);
  g.lineStyle(1+4*t*v*Math.min(3,width*.25),dye.edge,fade).lineBetween(x,y,X,Y);
  lx=left;ly=top;rx=right;ry=bottom;x=X;y=Y;
 }
}

/** An asymmetric, four-faced shard aligned with the actual travel vector. */
export function shard(g:Pen,p:Dye,a:number,x:number,y:number,dx:number,dy:number,w:number){
 const span=Math.max(.1,Math.hypot(dx,dy)),nx=-dy*w/span,ny=dx*w/span;
 const rx=x+dx*.34+nx,ry=y+dy*.34+ny,lx=x+dx*.19-nx,ly=y+dy*.19-ny;
 g.fillStyle(p.shade,a).fillTriangle(x,y,rx,ry,x+dx,y+dy);
 g.fillStyle(p.body,a*.87).fillTriangle(x,y,lx,ly,x+dx,y+dy);
 g.lineStyle(Math.min(2.4,w*.4),p.edge,a*.94).lineBetween(lx,ly,x+dx,y+dy);
}

/** Ballistic fragments. A stable phase per fragment keeps them attached
 * through repeat renders of a single combat tick. */
export function spray(g:Pen,p:Dye,a:number,x:number,y:number,dir:number,u:number,span:number,count:number){
 for(let i=0;i<count;i++){
  const theta=i*2.4,r=(.48+.46*Math.abs(Math.sin(i*17)))*span;
  const dx=r*(Math.cos(theta)+dir*.38),dy=-r*(.25+Math.abs(Math.sin(theta))*.86);
  const t=unit(u*(1+.19*Math.cos(theta))),tail=t*.75+.01;
  const gravity=span*.94;
  const ax=x+dx*tail,ay=y+dy*tail+gravity*tail*tail;
  g.lineStyle(i%3?1.6:3.2,i%3?p.edge:p.body,a*(1-t*t)).lineBetween(ax,ay,x+dx*t,y+dy*t+gravity*t*t);
 }
}

/** Three independent twists of the grain, with short spurs on alternate
 * sides. Used by the Warden and his field fractures. */
export function briar(g:Pen,p:Dye,a:number,x:number,y:number,side:number,height:number){
 if(height<3)return;
 const bend=side*height;
 brush(g,p,a,height*.105,point(x,y),point(x+bend*.42,y-height*.31),point(x-bend*.24,y-height*.38),point(x+bend*.51,y-height),9);
 for(let j=1;j<=3;j++){
  const sign=j===2?-1:1,z=j*.19;
  const ax=x+bend*(j===1?.14:j===2?.13:.15),ay=y-height*z;
  shard(g,p,a,ax,ay,bend*.23*sign,-height*(.14+z*.14),height*.043);
 }
}

export function chain(g:Pen,p:Dye,a:number,from:Point,to:Point,sag:number){
 const dx=to.x-from.x,dy=to.y-from.y,count=Math.min(18,Math.max(2,Math.ceil(Math.hypot(dx,dy)/16)));
 let x=from.x,y=from.y;
 for(let j=1;j<=count;j++){
  const u=j/count,X=from.x+dx*u,Y=from.y+dy*u+sag*4*u*(1-u);
  const span=Math.hypot(X-x,Y-y)||1,w=(j%2?3.2:1.15)/span;
  const nx=(Y-y)*w,ny=(x-X)*w,mx=(x+X)*.5,my=(y+Y)*.5;
  g.lineStyle(6,p.shade,a*.9).lineBetween(x,y,X,Y);
  g.lineStyle(2,p.body,a).lineBetween(x,y,mx+nx,my+ny).lineBetween(mx+nx,my+ny,X,Y);
  g.lineStyle(1.55,p.edge,a).lineBetween(x,y,mx-nx,my-ny).lineBetween(mx-nx,my-ny,X,Y);
  x=X;y=Y;
 }
}
