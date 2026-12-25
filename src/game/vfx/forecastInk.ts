import type Phaser from 'phaser';
import type {CombatSnapshot,VisualSettings} from '../../shared/types';
import {contains,laneSections,layers,radial,subtract,type Pt} from './forecastFootprint';
import {DANGER_LAST,forecasts,type Forecast} from './warningForecast';

type Brush=Phaser.GameObjects.Graphics;
const between=(a:Pt,b:Pt,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const hash01=(x:number,y:number,k:number)=>{
 const v=Math.sin(x*0.0713+y*0.1197+k*3.17)*43758.5453;
 return v-Math.floor(v);
};

function path(g:Brush,pts:Pt[],closed:boolean){
 if(pts.length<2)return;
 g.beginPath().moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)g.lineTo(pts[i].x,pts[i].y);
 if(closed)g.closePath();
}

// Clip painted strokes, not just the translucent wash. The sage-green refuge is
// truly empty even when a large offensive ring sweeps over its centre.
function stroke(g:Brush,pts:Pt[],closed:boolean,holes:Pt[][]){
 if(pts.length<2)return;
 if(!holes.length){path(g,pts,closed);g.strokePath();return;}
 for(let i=0,n=closed?pts.length:pts.length-1;i<n;i++){
  const a=pts[i],b=pts[(i+1)%pts.length],x=b.x-a.x,y=b.y-a.y,cuts=[0,1];
  for(const hole of holes)for(let j=0;j<hole.length;j++){
   const p=hole[j],q=hole[(j+1)%hole.length],dx=q.x-p.x,dy=q.y-p.y,det=x*dy-y*dx;
   if(Math.abs(det)<1e-7)continue;const t=((p.x-a.x)*dy-(p.y-a.y)*dx)/det,s=((p.x-a.x)*y-(p.y-a.y)*x)/det;
   if(t>0&&t<1&&s>=0&&s<=1)cuts.push(t);
  }
  cuts.sort((l,r)=>l-r);for(let j=1;j<cuts.length;j++){
   const lo=cuts[j-1],hi=cuts[j];if(hi-lo<1e-7||holes.some(h=>contains(h,between(a,b,(lo+hi)/2))))continue;
   const p=between(a,b,lo),q=between(a,b,hi);g.lineBetween(p.x,p.y,q.x,q.y);
  }
 }
}

function fillClipped(g:Brush,polys:Pt[][],holes:Pt[][]){
 for(const poly of polys){
  const regions=holes.reduce<Pt[][]>((v,hole)=>v.flatMap(part=>subtract(part,hole)),[poly]);
  for(const part of regions)if(part.length>=3){path(g,part,true);g.fillPath();}
 }
}

// Paint organic, broken rune-ring segments for circular/elliptical areas.
function paintBrokenRing(g:Brush,pts:Pt[],holes:Pt[][],glow:number,core:number,crack:number,alpha:number){
 const n=pts.length;
 g.lineStyle(8,glow,alpha*0.18);stroke(g,pts,true,holes);
 for(let i=0;i<n;i+=2){
  const arc=[pts[i],pts[(i+1)%n],pts[(i+2)%n]];
  if(n>=16&&i%6===4)continue;
  g.lineStyle(3.2,crack,alpha*0.44);stroke(g,arc,false,holes);
  g.lineStyle(1.75,core,alpha*0.84);stroke(g,arc,false,holes);
 }
}

/** A blade leaves an arc. A rush digs two furrows. A missile pulls a
 * twisted filament. They share the same collision masks and guard clock.
 * Screen-space joins between bank and tip are deliberately left open. */
function paintLane(g:Brush,f:Forecast,reduced:boolean,glow:number,core:number,crack:number){
 const {at,span}=laneSections(f.shape),holes=f.holes;
 if(span<.01)return;
 const p=Math.max(0,Math.min(1,f.progress)),danger=f.cue==='danger',gold=f.cue==='parry';
 const sweep=f.motion==='sweep',shot=f.motion==='flight',field=!f.motion||f.motion==='field';
 const hi=danger||gold,heat=hi?.97:.63+.19*p;
 const line=(points:Pt[],width:number,color:number,alpha:number)=>{
  g.lineStyle(width,color,alpha);stroke(g,points,false,holes);
 };
 // Two layers of pigment, both narrowing into the actual ends. The leading
 // point of the bright stroke is on the same cross section as contact.
 function wash(start:number,end:number,weight:number,alpha:number){
  if(end-start<.002)return;
  const front:Pt[]=[],back:Pt[]=[];
  for(let i=0;i<=12;i++){
   const u=i/12,t=start+(end-start)*u;
   const w=Math.sqrt(u*(1-u))*2*weight;
   const drift=sweep?-.15*Math.sin(Math.PI*u*2):0;
   front.push(at(t,drift-w));
   if(i&&i<12)back.push(at(t,drift+w));
  }
  g.fillStyle(glow,alpha);
  fillClipped(g,[front.concat(back.reverse())],holes);
 }
 wash(0,1,.96,hi?.084:.055);
 wash(field?(1-p)/2:0,field?(1+p)/2:p,shot?.37:.64,hi?.106:.067);
 // Fixed, inward-turning flares touch the real banks. The separated pieces
 // make even long, wall-clipped casts readable against a polished floor.
 const count=Math.min(6,Math.ceil(span/265));
 for(const side of [-1,1]){
  for(let i=0;i<count;i++){
   const base=i+(side===1?.12:.03);
   const curl=[at(base/count,side*.48),at((base+.12)/count,side*.83),
    at((base+.28)/count,side*.97),at((base+.43)/count,side),
    at((base+.62)/count,side*.94),at((base+.76)/count,side*.75)];
   line(curl,5,glow,heat*.23);
   line(curl.slice(1,5),1.45,core,heat*.84);
  }
 }
 if(!field){
  // At rest the distal flare still marks the full range, before the
  // growing crest has come anywhere near the defender.
  const far=Math.min(.28,42/span);
  line([at(1-far,.77),at(1-.28*far,.45),at(1,0),at(1-.28*far,-.45),at(1-far,-.77)],1.4,core,heat*.58);
 }
 if(p>.001){
  if(!sweep&&!field){
   for(const side of [-1,1]){
    const furrow:Pt[]=[];
    for(let i=0;i<=10;i++){
     const t=i/10;
     const wobble=shot?.32*Math.sin(8*t+p*5):.52+.087*Math.sin(t*8);
     furrow.push(at(t*p,side*wobble*Math.sin(Math.PI*(.25+.75*t))));
    }
    line(furrow,4.8,glow,heat*.31);line(furrow,1.3,core,heat*.87);
   }
  }
  // Contrasting strokes ride on the crest, narrowing to both ends.
  // A stationary hazard gathers from BOTH sides, never points at a
  // fictitious attacker. A swing bends back further than a projectile.
  function crest(sign:number){
   const arc:Pt[]=[];
   for(let i=-6;i<=6;i++){
    const v=i/6;
    if(field)arc.push(at((v+1)*.5,sign*(1-p)*(.8+.2*v*v)));
    else{
     const bend=Math.min(p,sweep?.51:.27,(sweep?85:49)/span);
     arc.push(at(p-bend*v*v*(sweep?.86+v*.14:1),v*(shot?.46:.91)));
    }
   }
   line(arc,9,glow,heat*.22);
   line(arc.slice(1,-1),4,crack,heat*.69);
   line(arc.slice(1,-1),2.4,core,heat);
   line(arc.slice(3,-3),1.18,gold?0xfffceb:0xffebce,heat);
  }
  crest(1);if(field&&p<.96)crest(-1);
 }
 if(!hi)return;
 // Two contracting teeth mean evade. An open cup catches the blade
 // when K can actually parry. Shape carries the cue without colour.
 const move=reduced?0:.17*(1-Math.max(0,Math.min(1,f.due/DANGER_LAST)));
 const halfWidth=Math.min(.097,11/span);
 for(const side of [-1,1]){
  const rim=side*(.97-(danger?move:0)),t=.51;
  const mark=danger?[at(t-halfWidth,rim),at(t,rim*.52),at(t+halfWidth,rim)]:
   [at(t-halfWidth,rim*.66),at(t-halfWidth*.64,rim),at(t+halfWidth*.64,rim),at(t+halfWidth,rim*.66)];
  line(mark,5,crack,.93);line(mark,2.5,danger?0xff8665:0xfff9da,1);
 }
}

// Etch branching floor cracks creeping inward from circular/elliptical anchors.
function paintRadialFissures(
 g:Brush,edge:Pt[],center:Pt,holes:Pt[][],progress:number,
 crackCol:number,glowCol:number,coreCol:number,alpha:number,
){
 const count=Math.min(8,Math.max(5,Math.floor(edge.length/4)));
 const reach=0.22+0.34*Math.max(0.18,Math.min(1,progress));
 for(let i=0;i<count;i++){
  const idx=Math.floor(i*edge.length/count),origin=edge[idx];
  const dx=center.x-origin.x,dy=center.y-origin.y,dist=Math.hypot(dx,dy);
  if(dist<14)continue;
  const len=Math.min(dist*reach,34),ux=dx/dist,uy=dy/dist,tx=-uy,ty=ux;
  const sway=(hash01(origin.x,origin.y,i+1)-0.5)*9;
  const mid={x:origin.x+ux*len*0.48+tx*sway,y:origin.y+uy*len*0.48+ty*sway*0.65};
  const tip={x:origin.x+ux*len+tx*sway*0.3,y:origin.y+uy*len+ty*sway*0.2};
  g.lineStyle(3.0,crackCol,alpha*0.50);stroke(g,[origin,mid,tip],false,holes);
  g.lineStyle(1.8,glowCol,alpha*0.46);stroke(g,[origin,mid,tip],false,holes);
  g.lineStyle(1.1,coreCol,alpha*0.74);stroke(g,[origin,mid],false,holes);
 }
}

export function drawForecast(g:Brush,f:Forecast,reduced:boolean){
 const s=f.shape,e=s.edge,h=f.holes,parry=f.cue==='parry',danger=f.cue==='danger';
 if(e.length<3)return;
 const glow=danger?0xe6392e:parry?0xf4c456:0xc96b2e;
 const core=danger?0xff846b:parry?0xfff2be:0xeeae66;
 const scorch=danger?0x5c1116:parry?0x523614:0x361810;
 const crack=danger?0x26090c:parry?0x2a1b0c:0x22100e;
 if(!s.center){paintLane(g,f,reduced,glow,core,crack);return;}
 const center=s.center,p=layers(s,f.progress);
 const basePolys=s.inner?layers(s,1).surface:[e];
 g.fillStyle(scorch,danger?0.055:parry?0.045:0.038);
 fillClipped(g,basePolys,h);
 g.fillStyle(glow,danger?0.108:parry?0.092:0.068);
 fillClipped(g,p.surface,h);

 const alpha=danger||parry?0.96:0.80;
 paintBrokenRing(g,e,h,glow,core,crack,alpha);
 // Keep the full eye of a hollow ring clear of inward cracks.
 if(s.inner)paintBrokenRing(g,radial(s,s.inner),h,glow,core,crack,alpha*0.9);
 else paintRadialFissures(g,e,center,h,f.progress,crack,glow,core,alpha*0.92);

 if(p.front.length>=2){
  const wave=p.front;
  g.lineStyle(8,glow,parry?0.26:danger?0.28:0.18);stroke(g,wave,p.closed,h);
  g.lineStyle(2.8,core,parry?0.88:danger?0.86:0.68);stroke(g,wave,p.closed,h);
  g.lineStyle(1.2,parry?0xfffbe2:0xffe8c6,parry?0.95:0.62);stroke(g,wave,p.closed,h);
 }

 // Accessible high-contrast parry sigils vs unguardable crimson fracture fangs.
 if(!parry&&!danger)return;
 if(danger){
  const phase=1-Math.max(0,Math.min(1,f.due/DANGER_LAST)),k=reduced?0.945:1-0.14*phase;
  const contracted=radial(s,Math.max(s.inner??0,k));
  g.lineStyle(4.2,glow,reduced?0.26:0.34);stroke(g,contracted,true,h);
  g.lineStyle(1.8,0xff594a,reduced?0.78:0.94-0.24*phase);stroke(g,contracted,true,h);
 }
 const n=Math.min(4,e.length);
 for(let i=0;i<n;i++){
  const a=e[Math.floor(i*e.length/n)],len=Math.hypot(a.x-center.x,a.y-center.y)||1;
  const nx=(a.x-center.x)/len,ny=(a.y-center.y)/len,tx=-ny,ty=nx;
  const scale=Math.min(1,len*(1-(s.inner??0))/11);
  const anchor=(u:number,v:number)=>({x:a.x+(u*tx+v*nx)*scale,y:a.y+(u*ty+v*ny)*scale});
  if(danger){
   g.lineStyle(3.8,crack,0.78);stroke(g,[anchor(-6,-1),anchor(0,-10),anchor(6,-1)],false,h);
   g.lineStyle(2.3,core,0.98);stroke(g,[anchor(-5,-1),anchor(0,-9),anchor(5,-1)],false,h);
  }else{
   g.lineStyle(3.6,glow,0.44);stroke(g,[anchor(-8,-1),anchor(-5,4.5),anchor(5,4.5),anchor(8,-1)],false,h);
   g.lineStyle(2.0,0xfff9da,0.98);stroke(g,[anchor(-7,-0.5),anchor(-4.5,4),anchor(4.5,4),anchor(7,-0.5)],false,h);
  }
 }
}

export function paintForecasts(g:Brush,frame:CombatSnapshot,settings:Pick<VisualSettings,'reducedFlash'>){
 for(const f of forecasts(frame))drawForecast(g,f,settings.reducedFlash);
}
