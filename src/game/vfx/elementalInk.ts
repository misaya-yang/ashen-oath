import type {ActorViewState,VisualSettings,ZoneViewState} from '../../shared/types';
import {bolt,coals,rime} from './spellLineInk';
import {arcBolt,clamp,curve,ice,iris,stroke,type Pen,type Point} from './weaponInkBrush';

const tau=Math.PI*2,white=0xedffff;
function glint(g:Pen,x:number,y:number,r:number,c:number,a:number){
 g.fillStyle(c,a*.21).fillCircle(x,y,r*.81);
 stroke(g,x-r,y,x+r,y,.83,c,a*.79);
 stroke(g,x,y-r*1.38,x,y+r*1.38,1,white,a);
 g.fillStyle(white,a).fillCircle(x,y,Math.max(.81,r*.22));
}

// Bright rime grips the ankles and forks up one side. Neither a victim's
// face nor its casting hand should be lost inside a translucent polygon.
export function frostClasp(g:Pen,x:number,y:number,w:number,h:number,time:number,a:number,full:boolean){
 g.fillStyle(0x7de4ff,.17*a).fillEllipse(x,y-h*.17,w*1.76,h*.43);
 for(const d of [-1,1]){
  const k=d<0?.78:.5,wisp=x+w*d*.65;
  curve(g,x-d*14,y-6,wisp+d*w*.55,y-h*.08,wisp,y-h*k,4.1,ice,a*.87);
  rime(g,wisp,y-6,h*.21+7,-d,.06+a*.37,a);
  if(!full)continue;
  rime(g,wisp,y-h*k*.46,h*.19,d,.84,a*.87);
  for(let j=0;j<3;j++){
   const v=(time*.78+j*.37+1)%1;
   const X=wisp+Math.sin(time*3.6+j*4.1)*14,Y=y-h*(.04+k*v);
   glint(g,X,Y,2+2*Math.sin(v*3),ice,Math.sin(v*Math.PI)*a);
  }
 }
}

export function skateWake(g:Pen,p:ActorViewState,ux:number,uy:number,H:Point,a:number,full:boolean){
 const act=p.action!,t=act.elapsed;
 const mage=!p.profession,hot=!mage&&!act.style;
 const c=mage?iris:hot?0xff8742:ice;
 // Both skates cut the path already travelled. The return stroke starts a
 // new curl at its own heel, including when the input is pure depth.
 const span=Math.min(151,Math.max(12,t*1060)),x=mage?H.x:p.x,y=mage?H.y:p.y-p.z-7;
 for(let i=0;i<(full?3:1);i++){
  const side=i===1?-1:1,sweep=span*(1-i*.13);
  const lift=(mage?37:14)+12*Math.sin(i*2+t*15);
  const dx=side*uy*lift,dy=-side*ux*lift;
  const tipY=y-uy*sweep-(mage?0:19+i*9);
  curve(g,x,y,x-ux*sweep*.56-dx,y-uy*sweep*.56-dy+8,x-ux*sweep+dx*.61,tipY+dy*.51,
   i===0?6.4:2.1,i===1?white:c,a*(.82-.16*i));
 }
 if(!full)return;
 for(let i=0;i<8;i++){
  const q=(t*4+i*.384)%1,lift=Math.sin(i*72.3)*12-q*(i%2?41:20);
  const X=x-ux*q*span+Math.sin(i*32)*15,Y=y-uy*q*span+lift;
  glint(g,X,Y,1.6+q*3.6,c,a*(1-q));
 }
 if(!mage&&!hot)rime(g,x-ux*span*.37,y-uy*span*.37,29,-p.dir,t*1.4,a*.75);
}

// Two unequal banks of frost rise around the actual captive. A clear
// central strip leaves the victim visible through the sides of the shell.
export function rimeShell(g:Pen,x:number,y:number,elapsed:number,a:number,full:boolean){
 const q=clamp((elapsed-.04)*9),h=118*q;
 for(const k of [-1,1]){
  const w=k*(39+7*Math.sin(elapsed*13+k)),X=x+w;
  curve(g,x,y,X+w,y-h*.37,x+w*.27,y-h,7,ice,q*a);
  curve(g,x+w*.39,y-3,X+w*.32,y-h*.59,x-w*.14,y-h*.83,2,white,q*a*.81);
  if(full)for(let i=0;i<3;i++){
   const u=.15+i*.19;
   rime(g,x+w*Math.sin(u*3.5),y-u*h,12+5*i,k,q+u,a*q*.87);
   glint(g,X,y-h*(.08+.84*((elapsed*1.7+i*.33)%1)),4+3*Math.sin(i),ice,q*a);
  }
 }
}

function mirror(g:Pen,floor:Pen,z:ZoneViewState,a:number,full:boolean){
 const x=z.x,t=z.duration-z.life,y=z.y-z.originZ!+Math.sin(t*3)*3;
 const turn=t*1.8,fade=clamp(t*7+.2)*a;
 floor.fillStyle(0x5448bb,.25*fade).fillEllipse(x,z.y,68,18);
 floor.lineStyle(1.1,ice,fade*.73).strokeEllipse(x,z.y,54,12);
 // Open crescent and a moving reflection. Only the two orbiting stars
 // spend ammunition. An empty crescent can still become a spell lattice.
 const side=z.dir;
 const back=side*(29+5*Math.sin(turn));
 floor.fillStyle(0x503ea9,.36*fade).fillEllipse(x,y,36,56);
 curve(g,x+side*10,y-32,x-back*1.57,y-1,x+side*8,y+32,6.2,0xf1ca79,fade);
 curve(g,x+side*12,y-22,x+back,y+1,x+side*11,y+23,2.3,ice,fade*.83);
 glint(g,x,y,8+2*Math.sin(turn*3),iris,fade);
 for(let j=0;j<2;j++){
  const theta=turn*1.56+j*Math.PI;
  const U=x+40*Math.cos(theta),V=y+18*Math.sin(theta)+14*Math.cos(theta);
  if(full){
   const r=j===1?1:-1;
   curve(floor,x-r*39,y-r*13,x+r*8,y+r*35,x+r*39,y+r*13,1.25,iris,fade*.75);
  }
  if(j<(z.mirrorLights??0))glint(g,U,V,7,0xffda8a,fade);
 }
}

// The glints stop at the real footprint before impact. Curling material
// grows from that footpoint only after the corresponding simulation pulse.
function footprint(g:Pen,z:ZoneViewState,time:number,c:number,a:number){
 for(let i=0;i<5;i++){
  const q=i*tau/5+time*.78;
  let X=z.x+Math.cos(q)*z.radius,Y=z.y+Math.sin(q)*z.depth;
  for(let j=1;j<=6;j++){
   const k=q+j*.15,p=Math.sin(j*.46);
   const U=z.x+Math.cos(k)*z.radius,V=z.y+Math.sin(k)*z.depth;
   stroke(g,X,Y,U,V,1+4*p,c,a*.27*p);
   stroke(g,X,Y,U,V,1.4,c,a*p);
   X=U;Y=V;
  }
 }
}

export function elementalField(g:Pen,floor:Pen,z:ZoneViewState,settings:VisualSettings){
 const {x,y,dir:d,kind,element,radius:r,progress:t}=z;
 const full=settings.effects,time=z.duration-z.life;
 const a=(settings.reducedFlash?.53:.96)*clamp(z.life/.16);
 if(kind==='star-mirror'){mirror(g,floor,z,a,full);return true;}
 if(kind==='ice-fence'){
  // The two pinpoints are the real crossing limits, even on low effects.
  const top=y-z.depth,bottom=y+z.depth,light=(z.active?.87:.48)*a;
  stroke(floor,x,top,x,bottom,4.5,0x184566,light);
  stroke(floor,x,top,x,bottom,1.8,white,light);
  for(const foot of [top,bottom])glint(floor,x,foot,5,ice,light);
  if(z.active)for(let i=0;i<(full?7:3);i++){
   const q=(i+.52+.36*Math.sin(i*2.72))/(full?7:3);
   const Y=top+(bottom-top)*q,side=i%2?1:-1;
   const w=9+6*Math.sin(i*3.71+time*4);
   rime(floor,x,Y,w,side,.43+i*.24,light);
   if(full)glint(g,x+side*w*.72,Y-w,3,ice,light);
  }
  return true;
 }
 if(kind==='ice-burst'){
  if(!z.active)return true;
  const current=22+(r-22)*t;
  for(let j=0;j<10;j++){
   const b=j*tau/10,U=x+Math.cos(b)*current,V=y+Math.sin(b)*current/1.65;
   const X=x+Math.cos(b+.53)*current,Y=y+Math.sin(b+.53)*current/1.65;
   stroke(floor,U,V,X,Y,7,ice,.36*a);stroke(floor,U,V,X,Y,1.4,white,.78*a);
   if(full&&j%2===0)rime(floor,U,V,19+5*Math.sin(b),d,b,a);
   glint(g,U,V-16*Math.sin(t*Math.PI),5,ice,a);
  }
  return true;
 }
 if(kind==='mirror-ray'){
  const X=z.targetX!,Y=z.targetY!,h=z.originZ!;
  stroke(floor,x,y,X,Y,1.7,iris,a*.67);
  if(z.active)arcBolt(g,{x,y:y-h},X,Y-h,t,(1-t)*a);
  else glint(g,x,y-h,14,iris,a);
  return true;
 }
 if(kind==='mirror-well'){
  const radius=r*clamp(1-time/.73);
  for(let i=0;i<3;i++){
   const b=time*6+i*tau/3;
   curve(floor,x+Math.cos(b)*radius,y+Math.sin(b)*radius*.61,x+Math.cos(b+1.8)*radius,y+Math.sin(b+1.8)*radius*.61,x,y,4,iris,a);
  }
  glint(g,x,y-18,10,iris,a);
  return true;
 }
 const construct=kind==='mirror-kiln'||kind==='mirror-snow';
 const field=z.sourceMove?.startsWith('elementalist_')&&
   ['pillar','rupture','meteor','burst','nova','field','storm','vortex'].includes(kind);
 const cold=element==='ice'||element==='frost',fire=element==='fire',spark=element==='lightning';
 if(!construct&&!(cold&&kind==='pillar')&&!(field&&(cold||fire||spark)))return false;
 const c=cold?ice:fire?0xff9542:iris;
 footprint(floor,z,time,c,a*(z.active?.61:.42));
 if(!z.active){
  if(kind==='meteor'&&fire){
   const q=clamp(z.delay/.45),X=x-d*94*q,Y=y-261*q*q;
   curve(floor,X,Y,X-d*39,Y-72,X-d*85,Y-121,11,c,a);
   glint(g,X,Y,15,0xffba52,a);
  }else for(let i=0;i<3;i++){
   const theta=i*tau/3+time*5;
   glint(g,x+Math.cos(theta)*r*.48,y+Math.sin(theta)*z.depth*.48-5,3,c,a*.6);
  }
  return true;
 }
 const n=full?6:3,seed=x*.023+y*.015,falling=kind==='mirror-snow';
 if(spark)bolt(floor,x,y,234,d,a*(1-t),full);
 for(let i=0;i<n;i++){
  const q=(i+.51+.31*Math.sin(i*3.1+seed))/n,theta=i*2.399+seed;
  const X=x+r*(q-.5)*1.61,Y=y+Math.sin(theta)*z.depth*.34;
  const h=25+17*Math.sin(theta*1.5);
  if(cold){
   const u=falling?(time*.82+i*.61)%1:clamp(t*1.56-.15*q);
   const drift=Math.sin(theta+u*7)*16;
   rime(floor,X,Y,h+10,i%2?1:-1,.28+Math.sin(theta),a*.87);
   if(full)floor.fillStyle(0x83e5ff,.14*a).fillEllipse(X,Y-h*.46,32+h,9+h*.65);
   const lift=falling?(1-u)*97:Math.sin(u*Math.PI)*(27+h*1.82);
   glint(g,X+drift,Y-lift,2.7+h*.089,c,a);
  }else if(fire)coals(g,floor,X,Y,21+h*1.43,d,time,i*2.432+1,a,full);
  else if(full)glint(g,X,Y-h*t*1.6,h*.16,c,a);
 }
 return true;
}
