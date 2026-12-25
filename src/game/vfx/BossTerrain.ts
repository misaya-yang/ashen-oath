import type {FieldMark} from '../combat/EncounterField';
import {bossDyes,briar,brush,chain,point,shard,type Pen} from './BossBrush';

/** The danger edges and progress arrows stay on their original coordinates.
 * Dress the seam from its committed centre instead of centring it on a hero
 * who may already have stepped out of the way. */
export function judgment(g:Pen,l:Pen,m:FieldMark,role:string,a:number){
 const dye=bossDyes[role];
 if(!dye||m.turned)return;
 const {x:cx,y:cy}=m,vertical=m.rx<m.ry,span=vertical?m.ry:m.rx;
 const half=vertical?m.rx:m.ry,q=m.progress;
 const at=(run:number,cross:number)=>vertical?point(cx+cross,cy+run):point(cx+run,cy+cross);
 const ink=a*(m.live?.87:.14+.45*q);
 const side=m.beat===2?1:-1;
 for(let i=0;i<4;i++){
  const u=span*(i*.5-1),r=span*.5,bend=side*half*.36*(i%2?1:-1);
  brush(g,dye,ink,4+7*q,at(u,0),at(u+.29*r,bend),at(u+.76*r,-bend),at(u+r,0),8);
 }
 if(!m.live)return;
 for(let i=-3;i<=3;i++){
  const {x,y}=at(i*span*.29,(i%2)*half*.24),h=77+Math.cos(i*4.5)*29;
  const d=i%2?-side:side;
  if(role==='rootwarden')briar(l,dye,ink,x,y,d,h);
  else if(role==='vault-castellan')chain(l,dye,ink,point(x,y),point(x+d*29,y-h),8);
  else if(role==='frostking'||role==='ringless'||role==='vault-beast'){
   shard(l,dye,ink,x,y,d*33,-h,10);
   shard(l,dye,ink,x+d*14,y+6,-d*19,-h*.64,5);
  }else{
   const w=role==='sunbeast'?48:26;
   brush(l,dye,ink,10,point(x,y+6),point(x-d*w,y-h*.26),point(x+d*w,y-h*.65),point(x+d*16,y-h),8);
  }
 }
}

export function terrain(g:Pen,l:Pen,m:FieldMark,time:number,viewX:number,a:number){
 const {x,y,rx,ry,progress:q}=m;
 const f=m.live?.83:.22+q*.41;
 if(m.kind==='thorns'){
  for(let i=0;i<6;i++){
   const side=m.guest?(i%2?-1:1):x<=rx+1?1:-1,lip=x+rx*side;
   const py=y+ry*((i+.5)/3-1),height=23+q*(30+11*Math.sin(i*4+time*3));
   briar(g,bossDyes.rootwarden,a*f,lip-side*17,py,side,height);
  }
 }else if(m.kind==='frost'){
  const p=bossDyes.frostking;
  for(let i=0;i<9;i++){
   const px=x+rx*((i+.48)*2/9-1),py=y+Math.cos(i*11)*ry*.45;
   const h=(8+q*32)*(1+.47*Math.sin(19*i)),tilt=21*Math.sin(8*i);
   const drift=Math.sin(time*2+i)*5;
   brush(g,p,a*f*.72,6,point(px-23,py+6),point(px+15,py-16),
      point(px+24,py+14),point(px+68,py-4),6);
   shard(g,p,a*f,px,py+7,tilt,-h,11);
   shard(g,p,a*f,px-8,py+9,-tilt*.42-7,-h*.68,6);
   shard(g,p,a*f*.86,px+drift,py-h-5,5,-11,3);
  }
 }else if(m.kind==='tide'){
  const p=bossDyes.tidalwidow;
  const lo=Math.max(x-rx,viewX-770),hi=Math.min(x+rx,viewX+770);
  for(let i=Math.floor(lo/126)*126;i<hi;i+=126){
   const surge=ry*(.54+.32*Math.sin(i*.03+time*4));
   const py=y+ry*.41;
   brush(g,p,a*f,9,point(i,py),point(i+47,py+4),point(i+72,py-2*surge),point(i+125,py-surge*.5),9);
   brush(g,p,a*f,4,point(i+80,py-surge),point(i+112,py-surge),point(i+92,py+9),point(i+90,py-4),6);
  }
 }else if(m.kind==='rift'){
  const p=bossDyes.ringless,h=45+76*q,k=9+14*Math.sin(q*3);
  for(const d of [-1,1])brush(l,p,a*.9,k*.46,point(x-11,y),point(x+d*k*1.26,y-h*.33),
    point(x-d*2,y-h*.43),point(x+16,y-h),10);
 }else if(m.kind==='star'){
  const p=bossDyes.sunbeast,h=17+129*(1-q*q);
  const xx=x+(1-q)*45;
  if(!m.live){
   for(const d of [-1,1])brush(l,p,a*f,11,point(xx+48,y-h-113),point(xx+17+d*21,y-h-67),
     point(xx+d*43,y-h+24),point(xx,y-h),9);
   shard(l,p,a,xx+7,y-h-18,-14,31,14);
  }else for(let i=-2;i<=2;i++)shard(l,p,a*.85,x+i*14,y,i*24,-93+18*Math.abs(i),11);
 }else if(m.kind==='resonance'){
  const p=bossDyes.bellsaint;
  for(let i=0;i<3;i++){
   const w=rx*(.54+.19*i),h=y-45+i*14;
   brush(g,p,a*f,5,point(x-w,h),point(x-w*.46,h+31),point(x+w*.62,h+31),point(x+w,h),9);
  }
 }
}

/** Anchor fracture grain to world coordinates. Scrolling only changes
 * which teeth are visible, never the positions of the teeth themselves. */
export function fracture(g:Pen,l:Pen,m:FieldMark,left:number,right:number,a:number){
 const tree=m.kind==='sunder',dye=tree?bossDyes.rootwarden:bossDyes['vault-beast'];
 const {y,ry,live,progress:q}=m;
 const heat=a*(live?.95:.47+.43*q),split=live?10:2+5*q;
 // Offset each joint as well as the depth. Evenly spaced samples of a
 // single wave looked like a saw running across the whole playfield.
 const seed=(m.beat??1)*761+(tree?41:509);
 const grain=(i:number)=>{
  const v=Math.sin(i*17.713+seed)*43758.5453;
  return 2*(v-Math.floor(v))-1;
 };
 const joint=(i:number)=>i*43+grain(i+96)*12;
 const height=(i:number)=>y+ry*(.23*grain(i)+.1*grain(i>>2));
 for(let i=Math.floor((left-12)/43);i*43-12<right;i++){
  const n=grain(i),x=joint(i),Y=height(i),X=joint(i+1),next=height(i+1);
  const k=grain(i+35),width=split*(.8+.35*k);
  const bend=x+(X-x)*(.48+.18*n),rise=(next+Y)*.5+9*k;
  g.lineStyle(width*2+8,dye.shade,heat*.54).lineBetween(x,Y,bend,rise).lineBetween(bend,rise,X,next);
  g.lineStyle(width+1,dye.body,heat*.77).lineBetween(x,Y,bend,rise).lineBetween(bend,rise,X,next);
  g.lineStyle(1.8,dye.edge,heat*(.78+.22*n)).lineBetween(x,Y,bend,rise).lineBetween(bend,rise,X,next);
  const side=n>0?1:-1;
  const end=point(x+47*k,Y+side*ry*(.17+.29*q));
  if(k>-.1)brush(g,dye,heat,2.6+1.9*n,point(x,Y),point(x-15*side,Y-10*n),
   point(x+19*side,end.y-8*n),end,5);
  if(i%3!==0)continue;
  const h=(live?74:9+17*q)*(1+.35*n),py=Y-5*(1-q);
  if(tree)briar(l,dye,heat,x,py,side,h);
  else{
   shard(l,dye,heat,x,py+5,24*n,-h,7);
   shard(l,dye,heat,x+13,py-3,21,-h*.53,5);
   if(live)shard(l,dye,heat,x-12,py-h-4,11,-13,6);
  }
 }
}

export function portcullis(g:Pen,x:number,y:number,sign:number,q:number,a:number){
 const p=bossDyes['vault-castellan'];
 const top=point(x,y-96);
 shard(g,p,a,x,y,0,-122,13);
 chain(g,p,a,point(x+sign*(79*q+16),y-36),top,16*(1-q));
 shard(g,p,a,top.x,top.y-20,-sign*12,51,9);
}
