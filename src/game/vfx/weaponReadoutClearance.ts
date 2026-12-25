type Point={x:number;y:number};

/** Project the rectangle and triangle on the normal of one triangle edge.
 * Relative coordinates keep the calculation useful at both ends of the dungeon. */
function gap(ax:number,ay:number,bx:number,by:number,cx:number,cy:number,x:number,y:number,w:number,h:number){
 const dx=bx-ax,dy=by-ay,far=(cx-ax)*dy-(cy-ay)*dx,mid=(x-ax)*dy-(y-ay)*dx,r=w*Math.abs(dy)+h*Math.abs(dx);
 return mid+r<Math.min(0,far)||mid-r>Math.max(0,far);
}

/** A per-frame copy of submitted bright weapon strokes and actual filled smear triangles. No sprites, collision boxes,
 * screen reads or placeholder bounds. Entirely independent of the combat solver. */
export class WeaponReadoutClearance{
 private n=0;
 private readonly edges=new Float32Array(96*5);
 // At most 6 transitions × 8 polar steps × 4 faces per swept blade; one reset per rendered frame.
 private triangles=0;
 private readonly surfaces=new Float32Array(6*8*4*10);
 reset(){this.n=0;this.triangles=0;}
 face(ax:number,ay:number,bx:number,by:number,cx:number,cy:number){
  const o=this.triangles,s=this.surfaces;if(o>=s.length||Math.abs((bx-ax)*(cy-ay)-(by-ay)*(cx-ax))<.001)return;
  s[o]=ax;s[o+1]=ay;s[o+2]=bx;s[o+3]=by;s[o+4]=cx;s[o+5]=cy;
  s[o+6]=Math.min(ax,bx,cx);s[o+7]=Math.max(ax,bx,cx);s[o+8]=Math.min(ay,by,cy);s[o+9]=Math.max(ay,by,cy);
  this.triangles+=10;
 }
 record(points:readonly Point[],width:number){
  for(let i=1;i<points.length;i++)this.segment(points[i-1].x,points[i-1].y,points[i].x,points[i].y,width);
 }
 segment(x:number,y:number,X:number,Y:number,width:number){
  const o=this.n;if(o>=this.edges.length)return;
  this.edges[o]=x;this.edges[o+1]=y;this.edges[o+2]=X;this.edges[o+3]=Y;this.edges[o+4]=width/2+2;
  this.n=o+5;
 }
 /** AABB (text ink and stroke) vs each finite line capsule using slab intersection. */
 crosses(x:number,y:number,halfW:number,h:number):boolean{
  const s=this.edges;
  for(let i=0;i<this.n;i+=5){
   const ax=s[i],ay=s[i+1],bx=s[i+2],by=s[i+3],r=s[i+4];
   const left=x-halfW-r,right=x+halfW+r,top=y-h-r,bottom=y+r;
   if(Math.max(ax,bx)<left||Math.min(ax,bx)>right||Math.max(ay,by)<top||Math.min(ay,by)>bottom)continue;
   const dx=bx-ax,dy=by-ay;
   let enter=0,exit=1;
   if(dx!==0){const a=(left-ax)/dx,b=(right-ax)/dx;enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));}
   if(dy!==0){const a=(top-ay)/dy,b=(bottom-ay)/dy;enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));}
   if(enter<=exit)return true;
  }
  const f=this.surfaces,hh=h*.5,midY=y-hh;
  for(let i=0;i<this.triangles;i+=10){
   if(x+halfW<f[i+6]||x-halfW>f[i+7]||y<f[i+8]||y-h>f[i+9])continue;
   const ax=f[i],ay=f[i+1],bx=f[i+2],by=f[i+3],cx=f[i+4],cy=f[i+5];
   if(!gap(ax,ay,bx,by,cx,cy,x,midY,halfW,hh)&&!gap(bx,by,cx,cy,ax,ay,x,midY,halfW,hh)
    &&!gap(cx,cy,ax,ay,bx,by,x,midY,halfW,hh))return true;
  }
  return false;
 }
}
