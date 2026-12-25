/** Small convex footprints in world/foot coordinates. Holes are safe: neither
 * the translucent wash nor its travelling front may paint through them. */
export type Pt={x:number;y:number};
export type Footprint={edge:Pt[];from:Pt;to:Pt;center?:Pt;inner?:number};
const dot=(a:Pt,b:Pt)=>a.x*b.x+a.y*b.y;

/** Sample inside the committed polygon, in travel order. World clipping can
 * turn a lane into a triangle, a six-sided hull, or a cut-off capsule. Its
 * point count and the index of its first vertex carry no facing information. */
export function laneSections({from,to,edge}:Footprint){
 const dx=to.x-from.x,dy=to.y-from.y,length=Math.hypot(dx,dy);
 const ux=length?dx/length:1,uy=length?dy/length:0;
 const rotated=edge.map(p=>({x:p.x*ux+p.y*uy,y:p.y*ux-p.x*uy}));
 let lo=Infinity,hi=-Infinity;
 for(const p of rotated){lo=Math.min(lo,p.x);hi=Math.max(hi,p.x);}
 const span=hi-lo;
 // Each x intersects the convex outline in exactly one interval. Work
 // in projection space until the last step, so the tip ends at layers().front.
 function at(t:number,side:number):Pt{
  const x=t<=0?lo:t>=1?hi:lo+span*t;
  let top=Infinity,bottom=-Infinity;
  for(let i=0,j=rotated.length-1;i<rotated.length;j=i++){
   const a=rotated[j],b=rotated[i];
   if(x<Math.min(a.x,b.x)||x>Math.max(a.x,b.x))continue;
   if(a.x===b.x){top=Math.min(top,a.y,b.y);bottom=Math.max(bottom,a.y,b.y);continue;}
   const y=a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x);
   top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  const y=top+(bottom-top)*(.5+.5*Math.max(-1,Math.min(1,side)));
  return {x:x*ux-y*uy,y:x*uy+y*ux};
 }
 return {span,at};
}
const ellipseUnit=Array.from({length:32},(_,i)=>({x:Math.cos(2*Math.PI*i/32),y:Math.sin(2*Math.PI*i/32)}));
export function ellipse(p:Pt,rx:number,ry:number,inner=0):Footprint{
 const edge=ellipseUnit.map(n=>({x:p.x+rx*n.x,y:p.y+ry*n.y}));
 return {edge,center:{x:p.x,y:p.y},from:{x:p.x-rx,y:p.y},to:{x:p.x+rx,y:p.y},inner};
}
export const rect=(p:Pt,rx:number,ry:number):Footprint=>({
 edge:[{x:p.x-rx,y:p.y-ry},{x:p.x+rx,y:p.y-ry},{x:p.x+rx,y:p.y+ry},{x:p.x-rx,y:p.y+ry}],
 from:{x:p.x-rx,y:p.y},to:{x:p.x+rx,y:p.y}
});
export function ritualLineOutline(start:Pt,end:Pt,radius:number,projected=false,scale=1.45):Pt[]{
 const dx=end.x-start.x,dy=end.y-start.y;
 const normal=projected?Math.atan2(dx,-dy*scale):Math.atan2(dx*scale,-dy);
 const half=(p:Pt,t:number)=>Array.from({length:17},(_,i)=>({x:p.x+radius*Math.cos(t-Math.PI*i/16),y:p.y+radius*Math.sin(t-Math.PI*i/16)/scale}));
 return [...half(end,normal),...half(start,normal-Math.PI)];
}
export const radial=(shape:Footprint,k:number)=>shape.edge.map(p=>({x:shape.center!.x+(p.x-shape.center!.x)*k,y:shape.center!.y+(p.y-shape.center!.y)*k}));
/** Keep the negative side of a half-plane; returns the cap/straight progress
 * edge just like the stable outer silhouette, including oblique corridors. */
export function clip(poly:Pt[],distance:(p:Pt)=>number):Pt[]{
 if(!poly.length)return [];const out:Pt[]=[];let a=poly.at(-1)!,da=distance(a);
 for(const b of poly){const db=distance(b);
  if((da<0)!==(db<0)){const t=da/(da-db);out.push({x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)});}
  if(db<=0)out.push(b);a=b;da=db;
 }return out;
}
export function area(poly:Pt[]){let n=0;for(let i=0,j=poly.length-1;i<poly.length;j=i++)n+=poly[j].x*poly[i].y-poly[i].x*poly[j].y;return n/2;}
export function contains(poly:Pt[],p:Pt){if(poly.length<3)return false;let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const a=poly[i],b=poly[j],dx=b.x-a.x,dy=b.y-a.y,atX=p.x-a.x,atY=p.y-a.y;
 const projection=atX*dx+atY*dy,length=dx*dx+dy*dy;
 if(length>1e-9&&Math.abs(atX*dy-atY*dx)<=1e-7*Math.sqrt(length)&&projection>=0&&projection<=length)return true;
 if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
}return inside;}
export function subtract(poly:Pt[],hole:Pt[]):Pt[][]{
 // Strip each outside slice exactly once. Overlapping safe masks can be applied sequentially.
 const out:Pt[][]=[],side=area(hole)>=0?1:-1;let rest=poly;
 for(let i=0;i<hole.length&&rest.length>=3;i++){
  const a=hole[i],b=hole[(i+1)%hole.length],f=(p:Pt)=>side*((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x));
  const slice=clip(rest,f);if(slice.length>=3&&Math.abs(area(slice))>.015)out.push(slice);
  rest=clip(rest,p=>-f(p));
 }return out;
}
export function layers(s:Footprint,t:number):{surface:Pt[][];front:Pt[];closed:boolean}{
 const k=Math.min(1,Math.max(0,t));if(!k||s.edge.length<3)return {surface:[],front:[],closed:false};
 if(s.center){
  const ri=s.inner??0,front=radial(s,ri+(1-ri)*k);
  if(!ri)return {surface:[front],front,closed:true};
  const inner=radial(s,ri),surface=front.map((v,i)=>{const j=(i+1)%front.length;return [inner[i],v,front[j],inner[j]];});
  return {surface,front,closed:true};
 }
 const axis={x:s.to.x-s.from.x,y:s.to.y-s.from.y},extent=s.edge.map(p=>dot(p,axis)),low=Math.min(...extent),high=Math.max(...extent),at=low+(high-low)*k;
 const boundary=clip(s.edge,p=>dot(p,axis)-at),front=boundary.filter(p=>Math.abs(dot(p,axis)-at)<.005);
 return {surface:[boundary],front:front.length>1?[front[0],front.at(-1)!]:[],closed:false};
}
