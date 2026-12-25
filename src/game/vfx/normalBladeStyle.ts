import type {CombatEvent} from '../../shared/types';

export type InkPoint={x:number;y:number};
export type BladeInkSample=InkPoint&{hx:number;hy:number};
const normal={
 ground_1:{kind:'nick',tail:4,band:.22,stem:.30,width:2.4,life:.115,ray:28,count:5,edge:0xfff6e5,shell:0xffb86c},
 ground_2:{kind:'reverse',tail:5,band:.24,stem:.34,width:2.6,life:.128,ray:32,count:6,edge:0xecfeff,shell:0x38bdf8},
 ground_3:{kind:'thrust',tail:5,band:.16,stem:.58,width:2.5,life:.128,ray:42,count:6,edge:0xf0f9ff,shell:0x60a5fa},
 ground_4:{kind:'rise',tail:6,band:.28,stem:.42,width:3.0,life:.15,ray:46,count:7,edge:0xfefce8,shell:0xfbbf24},
 ground_5:{kind:'wheel',tail:6,band:.30,stem:.40,width:3.0,life:.14,ray:40,count:7,edge:0xfff1f2,shell:0xfb7185},
 ground_6:{kind:'heel',tail:6,band:.36,stem:.54,width:3.6,life:.185,ray:62,count:10,edge:0xffffff,shell:0xf43f5e},
} as const;
type NormalMove=keyof typeof normal;
type Style=(typeof normal)[NormalMove];
export const normalBladeStyle=(id:string|undefined):Style|undefined=>
 id&&Object.hasOwn(normal,id)?normal[id as NormalMove]:undefined;

// Fill just the interval between two actually rendered cels. The hand
// translates with the root. A jab keeps a straight edge; cuts rotate around
// the hand instead of drawing a chord through the wielder's body.
export function steelInbetweens(id:string,before:BladeInkSample,after:BladeInkSample):BladeInkSample[]{
 const q=normalBladeStyle(id);if(!q)return [];
 const x0=before.x-before.hx,y0=before.y-before.hy,x1=after.x-after.hx,y1=after.y-after.hy;
 const a0=Math.atan2(y0,x0),turn=Math.atan2(x0*y1-y0*x1,x0*x1+y0*y1);
 const radius0=Math.hypot(x0,y0),radius1=Math.hypot(x1,y1);
 const paint=Math.min(4,Math.ceil(Math.abs(turn)/.43));
 // The v3 wind-up may hold the sword behind the hip and switch to
 // full extension in one cel. Interpolating that jump draws through the
 // thigh, and invents a second blade opposite the real striking edge.
 if(paint<2||q.kind==='thrust'||x0*x1+y0*y1<=0||
   Math.hypot(after.hx-before.hx,after.hy-before.hy)>Math.min(radius0,radius1))return [];
 return Array.from({length:paint-1},(_,i)=>{
   const t=(i+1)/paint,hx=before.hx+(after.hx-before.hx)*t,hy=before.hy+(after.hy-before.hy)*t;
   const r=radius0+(radius1-radius0)*t,angle=a0+turn*t;
   return {hx,hy,x:hx+r*Math.cos(angle),y:hy+r*Math.sin(angle)};
 });
}

export function normalBladeStrip(id:string,samples:readonly BladeInkSample[]){
 const q=normalBladeStyle(id);if(!q||!samples.length)return undefined;
 const fresh=samples.at(-1)!,dx=fresh.x-fresh.hx,dy=fresh.y-fresh.hy,len2=dx*dx+dy*dy;
 // Keep a contiguous forward sweep. Discard old points behind the hand
 // or beyond a sharp reversal. Subpixel drift is not another stroke.
 // A stab lights the live blade only; the axial slipstream is drawn separately.
 const raw=[fresh];
 if(q.kind!=='thrust'&&len2>=25){
  for(let i=samples.length-2;i>=Math.max(0,samples.length-q.tail);i--){
   const p=samples[i],next=raw[0],after=raw[1];
   const x=next.x-p.x,y=next.y-p.y,span=x*x+y*y;
   if((p.x-fresh.hx)*dx+(p.y-fresh.hy)*dy<len2*.23||span>len2)break;
   if(span<4)continue;
   if(after&&x*(after.x-next.x)+y*(after.y-next.y)<=0)break;
   raw.unshift(p);
  }
 }
 const edge=raw.map(({x,y})=>({x,y}));
 const inward=raw.map((p,i)=>{
  const w=q.band*Math.sin(Math.PI*(i+.54)/(raw.length+.10));
  return {x:p.x+(p.hx-p.x)*w,y:p.y+(p.hy-p.y)*w};
 }).reverse();
 // A stationary stab says "point", not a drawn horizontal attack lane.
 // All segment endpoints stay on the current blade.
 const mark=[{x:fresh.x+(fresh.hx-fresh.x)*q.stem,y:fresh.y+(fresh.hy-fresh.y)*q.stem},
  {x:fresh.x,y:fresh.y}];
 return {strip:edge.length>1?[...edge,...inward]:[],edge,mark,style:q};
}

export type SteelContact={x:number;y:number;ax:number;ay:number;start:number;style:Style;launch:boolean};
export function cleanNormalContact(e:CombatEvent,blade?:{x:number;y:number;tipX:number;tipY:number}):SteelContact|undefined{
 const style=normalBladeStyle(e.moveId);
 if(!style||e.actorId!=='player'||e.type!=='hit'||!e.targetId||e.data?.blocked!==false||e.data.secondary||
  e.data.earnedBreak===true||e.data.impact==='break'||e.data.impact==='slam'||!((e.amount??0)>0)||
  !Number.isFinite(e.x)||!Number.isFinite(e.y)||!Number.isFinite(e.z))return undefined;
 const dx=blade?blade.tipX-blade.x:e.dir??1,dy=blade?blade.tipY-blade.y:0,n=Math.hypot(dx,dy)||1;
 return {x:e.x!,y:e.y!-e.z!,ax:dx/n,ay:dy/n,start:e.time,style,launch:e.data.impact==='launch'};
}
export function contactRays(mark:SteelContact,time:number):{alpha:number;rays:InkPoint[][]}|undefined{
 const {style:s,x,y,ax,ay}=mark,u=(time-mark.start)/s.life;
 if(u<-.0001||u>=1)return undefined;
 const t=Math.max(0,u),scale=.42+.58*Math.sqrt(t),alpha=.77*(1-t)**.78;
 const bias=mark.launch?-.57:0;
 return {alpha,rays:Array.from({length:s.count},(_,i)=>{
  const side=(i-(s.count-1)/2)*(.28+(s.kind==='wheel'?.15:0)),span=s.ray*scale*(1-.17*Math.abs(side));
  const a={x,y},b={x:x+(ax-ay*side)*span,y:y+(ay+ax*side+bias)*span};
  return [a,b];
 })};
}
