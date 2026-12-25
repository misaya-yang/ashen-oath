import type Phaser from 'phaser';
import type {VisualSettings,ZoneViewState} from '../../shared/types';
import {lineFront} from '../combat/SpellLines';

type Ink=Phaser.GameObjects.Graphics;
const unit=(v:number)=>Math.max(0,Math.min(1,v));

// A hoarfrost branch grows sideways, then sheds its small flakes.
export function rime(ink:Ink,x:number,y:number,r:number,d:number,phase:number,opacity:number){
 let X=x,Y=y;
 for(let i=0;i<5;i++){
  const t=(i+1)/5,a=t*1.79+phase;
  const U=x+d*r*(Math.sin(a)-Math.sin(phase)),V=y-r*.48*(Math.cos(phase)-Math.cos(a));
  ink.lineStyle(4-t*3,0x8be6ff,opacity*.68).lineBetween(X,Y,U,V);
  const side=i%2===0?1:-1;
  ink.lineStyle(1.7-t,0xe3fcff,opacity).lineBetween(U,V,U+side*d*(V-Y)*.85,V-side*(U-X)*.56);
  X=U;Y=V;
 }
}
// Grow a broken leader from the floor, with irregular elbows, lateral
// branches and a soft, tapered ion trail. Stable geometry through hitstop.
export function bolt(g:Ink,x:number,y:number,h:number,d:number,o:number,full:boolean){
 let X=x,Y=y;
 const seed=x*.03+h*.004;
 const steps=full?18:10;
 for(let j=1;j<=steps;j++){
  const q=j/steps,bend=Math.sin(seed+q*8)*17+Math.sin(seed*2+q*19)*8;
  const end=x+d*(q*24+(bend+Math.sin(j*23.12+seed)*10)*unit(q*9));
  const top=y-h*(q+.016*Math.sin(j*2.1+seed));
  const spread=1.1-q*.91,alpha=o*(1-.94*q*q);
  if(full)g.lineStyle(17*spread,0x8540fc,.22*alpha).lineBetween(X,Y,end,top);
  g.lineStyle(6*spread,0xc599ff,.76*alpha).lineBetween(X,Y,end,top);
  g.lineStyle(2.6*spread,0xfefbff,alpha).lineBetween(X,Y,end,top);
  if(full&&j%5===2){
   let A=X,B=Y;
   const side=Math.sin(j*5+seed)>0?1:-1;
   for(let k=1;k<=5;k++){
    const U=X+side*(k*10+Math.sin(seed+k*5+j)*9),V=Y-h*(k*.052+.035*Math.cos(k+seed+j));
    g.lineStyle(2-k*.27,0xe4c8ff,alpha*(1-k*.13)).lineBetween(A,B,U,V);
    A=U;B=V;
   }
  }
  X=end;Y=top;
 }
}

// A curling brush of incandescent coals with two interwoven curves.
// The bright part stays below the knee, and the ash lifts behind the body.
export function coals(g:Ink,floor:Ink,x:number,y:number,h:number,d:number,t:number,seed:number,o:number,full:boolean){
 const L=(32+31*Math.sin(seed))*d;
 let X=x+d*12,Y=y;
 // A warm footprint and rounded joins keep the wide base from cutting
 // off like a flat-ended orange strip when seen against dark terrain.
 const count=full?9:5;
 floor.fillStyle(0xff510f,.2*o).fillCircle(X,Y,11);
 floor.fillStyle(0xffab31,.34*o).fillCircle(X,Y,6.4);
 for(let j=1;j<=count;j++){
  const k=j/count,r=1-k;
  const end=x+d*12*r-L*k+Math.sin(seed+7*k-t*15)*18*k*d;
  const top=y-h*k*(.83+.17*Math.sin(seed+3*k+t*17));
  const w=.9+21*r*r*unit(k*3.88);
  floor.lineStyle(w*1.85,0xe8460b,o*.23).lineBetween(X,Y,end,top);
  floor.lineStyle(w,0xff8126,o*.64).lineBetween(X,Y,end,top);
  if(full&&k<.58){
   floor.fillStyle(0xf64813,o*.26).fillCircle(X,Y,w*.82);
   floor.fillStyle(0xff9436,o*.37).fillCircle(X,Y,w*.45);
  }
  g.lineStyle(w*.24,0xffec96,o*(.86-.68*k)).lineBetween(X,Y,end,top);
  X=end;Y=top;
 }
 if(!full)return;
 for(let i=0;i<4;i++){
  const a=(t*1.4+i*.31+seed)%1,b=i*54+seed;
  const U=x+d*(Math.sin(b+a*6)*21-a*31),V=y-a*(86+49*Math.sin(b*2));
  const c=i%2?0xffbd59:0xff7330;
  floor.fillStyle(c,.23*o*(1-a)).fillCircle(U,V,3.8);
  g.lineStyle(2.3-i*.34,i===1?0xfff4c0:c,(1-a)*o).lineBetween(U,V,U+d*(1+a*4),V+4+a*4);
 }
}

// Long uninterrupted rules read as health bars. Disperse light through
// short cuts at uneven intervals, rolling off at both ends.
function seam(g:Ink,x:number,y:number,dx:number,dy:number,t:number,c:number,hot:number,alpha:number){
 const n=Math.max(4,Math.min(18,Math.ceil(Math.hypot(dx,dy)/29)));
 let U=x,V=y;
 for(let i=1;i<=n;i++){
  const q=i/n,lift=Math.sin(q*Math.PI),w=lift*(.72+.28*Math.sin(q*37+t*10));
  const X=x+dx*q,Y=y+dy*q+lift*(4*Math.sin(q*39+t*4)+3*Math.sin(q*16));
  g.lineStyle(2+22*w,c,.22*alpha*lift).lineBetween(U,V,X,Y);
  g.lineStyle(2+5*w,c,.74*alpha*lift).lineBetween(U,V,X,Y);
  if(i%4!==2)g.lineStyle(1+1.5*w,hot,alpha*w).lineBetween(U,V,X,Y);
  U=X;V=Y;
 }
}

export function drawSpellLine(g:Ink,floor:Ink,z:ZoneViewState,settings:VisualSettings){
 const {kind,x,y,dir:d,progress:t}=z;
 if(kind==='paired-lightning'){
  const a=(settings.reducedFlash?.48:1)*(z.active?1-t:.74);
  const q=z.active?t:1-z.delay/.21;
  floor.lineStyle(2,0xcab7ff,a).strokeEllipse(x,y,z.radius*2,z.depth*2);
  if(z.active)bolt(g,x,y,159,d,a,settings.effects);
  else for(let i=0;i<5;i++){
   const u=i*Math.PI*.4+q;
   const X=x+Math.cos(u)*z.radius,Y=y+Math.sin(u)*z.depth;
   floor.lineStyle(2,0xa4efff,a).lineBetween(X,Y,X+(x-X)*q*.55,Y+(y-Y)*q*.55);
  }
  return true;
 }
 if(kind==='star-seal'||kind==='star-fold'){orbit(g,floor,z,settings);return true;}
 const frost=kind==='ice-ridge',sky=kind==='sky-split',gate=kind==='frost-gate';
 const thread=kind==='mirror-thread',trace=kind==='star-trace';
 if(!(frost||sky||gate||thread||trace||kind==='fire-seam'||kind==='cinder-trace'))return false;
 const dx=z.targetX!-x,dy=z.targetY!-y,full=settings.effects;
 const n=gate?6:thread?5:Math.max(3,Math.round(Math.hypot(dx,dy)/43));
 const edge=z.active?lineFront(kind,t):0;
 const opacity=(settings.reducedFlash?.56:1)*unit((1-t)*4);
 const c=frost||gate||thread?0x6bdeff:sky||trace?0xb08fff:0xff5727;
 const hot=frost||gate||thread?0xdeffff:sky||trace?0xf4e8ff:0xffea97;
 const start=frost?1:0,at=z.active?edge:1;
 const X=x+dx*at,Y=y+dy*at;
 const strength=opacity*(z.active?1:.32);
 seam(floor,x+dx*start,y+dy*start,dx*(at-start),dy*(at-start),t,c,hot,strength);
 if(!z.active)return true;

 if(trace){
  let U=x,V=y-51;
  for(let i=1;i<=12;i++){
   const q=i/12,A=x+q*(X-x),B=y+(Y-y)*q-51+Math.sin(19*t+5*i)*15*Math.sin(q*Math.PI);
   g.lineStyle(9,c,.42*opacity).lineBetween(U,V,A,B);
   g.lineStyle(2.4,hot,opacity).lineBetween(U,V,A,B);
   U=A;V=B;
  }
  bolt(g,U,Y,106,d,opacity,full);
  return true;
 }

 if(sky){
  // Forks terminate on the same chord which actually struck at t=0.
  for(let j=0;j<3;j++){
   const u=(j+.61)/3.1,dx1=x+dx*u,dy1=y+dy*u;
   const life=unit(1-t*(1+j*.32));
   if(life<=0)continue;
   const flash=(.87+.13*Math.cos(t*30+j))*life*opacity;
   bolt(floor,dx1,dy1,j===1?262:173,j===1?-d:d,flash,full);
   if(full)for(let i=0;i<9;i++){
    const a=i*2.4+j*1.2,b=unit(.32+t*(1.1+i%3*.24));
    const width=Math.cos(a)*(51+i*5),height=-Math.abs(Math.sin(a))*(32+i*7);
    const X=dx1+width*b,Y=dy1+height*b+t*t*79;
    g.lineStyle(1.2+i%3,i%2?c:hot,flash*.90).lineBetween(X,Y,X-width*.19,Y-height*.18);
   }
  }
  return true;
 }

 for(let i=0;i<n;i++){
  const u=(i+.5+.37*Math.sin(5.81*i+i*i*1.1))/n;
  if(frost?u<edge:u>edge)continue;
  const x1=x+dx*u,y1=y+dy*u;
  const age=gate?t-u/6:t-(frost?1-u:u)/2.45;
  const peak=unit(age*10+.2)*unit((1-age)*1.55);
  const grain=Math.sin(i*14.77);
  if(gate||frost||thread){
   const crack=gate?1:unit((1-t)*2.4);
   const ice=opacity*crack,bank=18+14*grain;
   const breath=unit(age*4);
   // The translucent mist stays behind the legs. Only the irregular
   // facets breaking free of the ground cast pinpoints in front.
   if(full){
    floor.fillStyle(0x98eeff,.17*ice).fillEllipse(x1,y1-11-breath*12,45+bank,12+bank);
    floor.fillStyle(0xc8fdff,.23*ice).fillEllipse(x1+d*bank*.5,y1-6,60+bank,9+bank*.37);
   }
   rime(floor,x1,y1+grain*7,bank*peak+10,d,.16+grain*.85,ice);
   rime(floor,x1,y1,bank*.8+5,-d,grain-.7,ice);
   for(let k=0;k<(full?3:1);k++){
    const spin=i*7.9+k*4.43;
    const shatter=unit((age-.06+k*.04)*(gate?1.2:2.3));
    const U=x1+Math.sin(spin)*(14+37*shatter),V=y1-4-(thread?23:43)*(1+.6*Math.sin(spin*3))*Math.sin(shatter*Math.PI);
    const a=spin+shatter*6,R=(2.4+Math.sin(spin*3.49))*peak;
    const A=R*Math.cos(a),B=R*Math.sin(a);
    const front=k===0?g:floor;
    front.fillStyle(hot,ice).fillTriangle(U-A,V-B,U-B*2.6,V+A*2.6,U+A,V+B);
    front.fillStyle(0x7ac9fb,.8*ice).fillTriangle(U-A,V-B,U+B*2,V-A*2,U+A,V+B);
   }
  }else{
   const h=(49+27*grain+12*Math.sin(t*18+i))*peak;
   coals(g,floor,x1,y1,h,d,age,i*2.451,opacity*unit((1-age)*1.65),full);
  }
 }
 return true;
}

function orbit(g:Ink,floor:Ink,z:ZoneViewState,settings:VisualSettings){
 const closing=z.kind==='star-fold',t=z.progress;
 const alpha=(settings.reducedFlash?.47:.91)*unit((1-t)*5);
 const {x}=z,y=z.y-(z.originZ??0)-48;
 const rings=closing?3:z.element==='fire'?1:2;
 const palette=[0xff894d,0x70fbff,0xd4a1ff];
 for(let i=0;i<rings;i++){
  const w=closing?Math.max(8,z.radius*(1-t*1.22)):52;
  const slope=(i-1)*.53,phase=t*(closing?5:13)+i*2.1;
  const color=palette[i];
  let X=0,Y=0;
  for(let j=0;j<=13;j++){
   const a=phase+j*.239,dx=Math.cos(a)*w;
   const dy=Math.sin(a)*w*.43+slope*dx;
   const U=x+dx,V=y+dy;
   const pen=Math.sin(a)>0?g:floor;
   if(j>0){
    if(settings.effects)pen.lineStyle(5.4,color,.21*alpha).lineBetween(X,Y,U,V);
    pen.lineStyle(1.7,color,alpha*j/13).lineBetween(X,Y,U,V);
   }
   X=U;Y=V;
  }
  g.fillStyle(color,.38*alpha).fillCircle(X,Y,7);
  g.fillStyle(0xfffcea,alpha).fillTriangle(X-9,Y,X,Y-2,X+9,Y).fillTriangle(X,Y-9,X+2,Y,X,Y+9);
 }
 if(closing)floor.lineStyle(2.2,0xc1c9ff,alpha*.86).strokeEllipse(x,z.y,2*z.radius*(1-t),2*z.depth*(1-t));
}
