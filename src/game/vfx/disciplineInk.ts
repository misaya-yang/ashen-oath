import type Phaser from 'phaser';
import {skateWake} from './elementalInk';
import type {ActionView,ActorViewState,CombatSnapshot,VisualSettings} from '../../shared/types';
import {chainHammerPath} from '../combat/chainHammer';
import {findAdvancedOrPassive,isBodyArt} from '../../data/advancedArts';
import {findLesson} from '../../data/learnable';

type Pen=Phaser.GameObjects.Graphics;
type P={x:number;y:number};
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const bone=0xfff2c6,iron=0x171723,gold=0xffbd41,fire=0xff7437,shade=0xc38fff;
const line=(g:Pen,x:number,y:number,X:number,Y:number,w:number,c:number,a:number)=>{
 if(a>.01)g.lineStyle(w,c,a).lineBetween(x,y,X,Y);
};
// The lesson may replace its source's action entirely (e.g. dash -> two
// steerable shield steps). Resolve the equipped move, never the art key.
function weaponSkill(move:string){
 return move.includes('_adv_')?findAdvancedOrPassive(move):findLesson(move);
}
export function advancedWeapon(move:string|undefined){
 return !!move&&isBodyArt(weaponSkill(move)?.effect);
}

// A thick point of impact gives way to chips and a short dust wake. All
// motion comes from the combat clock, including the initial contact pause.
function chips(g:Pen,x:number,y:number,d:number,t:number,strength:number,c:number,a:number){
 for(let i=0;i<10;i++){
  const f=clamp(t*1.14-i%3*.067),h=(16+(i*37)%42)*strength;
  const X=x+d*(6+f*(22+(i*29)%89)*strength),Y=y-4*f*(1-f)*h+(i%4)*3;
  const w=(1-f)*(i%3+2.6),fade=a*(1-f);
  g.fillStyle(0x361f1c,fade).fillTriangle(X-w,Y-1,X+d*w,Y-w*1.7,X+w,Y+2);
  line(g,X-w,Y-1,X+d*w,Y-w*1.7,1.4,i%3?c:bone,fade);
 }
}

// The plate is already in the cel. Only the cutting facets of the front
// bevel catch the light. Both end points follow the actor's transformed art.
function wall(g:Pen,p:ActorViewState,a:ActionView,tip:P,sole:P|undefined,opacity:number,full:boolean){
 const s=p.statuses,d=p.dir,idx=s.swingIndex??0;
 const skill=weaponSkill(a.id),last=p.pose==='heavy';
 const march=a.kind==='body-flurry',hold=a.kind==='hold-release',slide=a.kind==='steerable-chain';
 const stance=a.kind==='stance-counter',crush=a.kind==='body-grab'||a.kind==='air-plunge-combo';
 const q=p.charge??0,release=hold&&a.elapsed>=.18&&!q;
 const pulse=clamp(march?(s.bodyBeat||0)/.075:crush?(s.bodySlam||0)/.18:slide?1-a.progress:
  hold?(release?1:q):(s.counterFlash||0)/.18);
 const struck=march&&last&&s.guardCatch>0;
 const foot=p.y-p.z;
 const end=sole&&Math.hypot(tip.x-sole.x,tip.y-sole.y)>22?sole:{x:tip.x+6*d,y:foot-9};
 const dx=end.x-tip.x,dy=end.y-tip.y,L=Math.max(1,Math.hypot(dx,dy));
 const nx=dy/L*d,ny=-dx/L*d;
 const catching=a.id==='guardian_free'&&s.guard>0;
 const fade=opacity*(catching?1:stance?.74:.32+.68*pulse);
 const bloom=2+5*pulse;
 // A very narrow hot core with a soft falloff. No opaque fill, dark line
 // or duplicate rim across the shield face or the captive's silhouette.
 const X=(t:number,h=0)=>tip.x+t*dx+nx*(h+Math.sin(t*Math.PI)*bloom);
 const Y=(t:number,h=0)=>tip.y+t*dy+ny*(h+Math.sin(t*Math.PI)*bloom);
 if(catching){
  const t=clamp(s.guard/.15);
  for(const side of [-1,1]){
   const front=.5+side*.5*t;
   line(g,X(.5,10),Y(.5,10),X(front,10),Y(front,10),8,gold,.30*fade);
   line(g,X(.5,10),Y(.5,10),X(front,10),Y(front,10),2.6,bone,fade);
   line(g,X(front,7),Y(front,7),X(front,19),Y(front,19),2.2,bone,fade);
  }
 }
 line(g,tip.x,tip.y,end.x,end.y,8,0xff9914,.24*fade);
 for(let i=0;i<9;i++){
  const t=i/9,u=(i+1)/9,k=Math.sin((i+.5)/9*Math.PI);
  const x=X(t),y=Y(t),U=X(u),V=Y(u);
  if(full)line(g,x,y,U,V,9+13*k,0xff9600,.14*fade*k);
  line(g,x,y,U,V,1+5*k,gold,.61*fade);
  line(g,x,y,U,V,.85+1.93*k,0xfff8ce,fade);
  if(i%2===1){
   const hot=hold&&!release?clamp(q*5-4+t*4):pulse;
   const x0=X(t,-5),y0=Y(t,-5);
   g.fillStyle(gold,.25*fade).fillCircle(x0,y0,3+hot*2);
   g.fillStyle(bone,.94*fade).fillCircle(x0,y0,1.15+hot*.72);
   line(g,x0,y0,X(t,-11-hot*14),Y(t,-11-hot*14),1.24,gold,.53*hot*fade);
  }
 }
 if(!full)return;
 if(stance||hold&&q){
  const power=stance?.55:q;
  for(const side of [-1,1])for(let k=0;k<3;k++){
   const x=p.x+d*11+side*(18+k*10);
   line(g,x,foot-1,x+side*(12+power*11),foot+3-k*2,2.3-k*.46,gold,opacity*(.58-k*.09)*power);
  }
 }
 if(pulse<=0||hold&&!release)return;
 const t=release?clamp(a.progress):1-pulse;
 const x=end.x;
 chips(g,x,foot,d,t,struck?1.6:crush?1.3:1,gold,opacity);
 if(struck||crush)chips(g,x,foot,-d,t,1.15,0xf19c27,opacity);
 // Fine, staggered slipstream streaks on the approach. The fan only
 // reverses after a supported collision at the wall or a counter.
 const bounce=struck||s.counterFlash>0;
 for(let i=0;i<6;i++){
  const v=(i+.5)/6,len=(13+(i*37)%32)*(.7+pulse);
  const x0=X(v),y0=Y(v);
  const x1=x0+d*(bounce?len:-len),y1=y0+(bounce?8:1)*(i-2);
  g.fillStyle(i%2?gold:bone,pulse*opacity*(bounce?.84:.48))
   .fillTriangle(x0,y0-1.5,x0,y0+1.5,x1,y1);
 }
}

function links(g:Pen,H:P,X:number,Y:number,a:number){
 const dx=X-H.x,dy=Y-H.y,span=Math.hypot(dx,dy),n=Math.min(23,Math.max(1,Math.ceil(span/12)));
 const ux=dx/Math.max(1,span),uy=dy/Math.max(1,span);
 line(g,H.x,H.y,X,Y,4.3,iron,a);
 for(let i=0;i<n;i++){
  const x=H.x+dx*i/n,y=H.y+dy*i/n;
  const k=i%2?1.4:3.3;
  for(const side of [-1,1]){
   const mx=x+dx/n*.5-uy*k*side,my=y+dy/n*.5+ux*k*side;
   line(g,x,y,mx,my,1.8,side===1?0xc56e28:bone,a);
   line(g,mx,my,x+dx/n,y+dy/n,1.8,side===1?0xe9a453:bone,a);
  }
 }
}

function hammer(g:Pen,p:ActorViewState,a:ActionView,H:P,tip:P,lock:P|undefined,opacity:number,full:boolean){
 const s=p.statuses,d=p.dir,i=s.swingIndex??0;
 const skill=weaponSkill(a.id);
 const release=s.bodySlam>0,spin=a.style==='spin-move';
 const phase=clamp((spin&&release?s.bodySlam/.12:(s.bodyBeat||0)/(spin?.1:.075)));
 let X=tip.x,Y=tip.y,r=12;
 if(spin){
  if(!phase)return;
  const side=release||i%2===0?d:d===1?-1:1;
  const points=chainHammerPath(p,side,skill?.range??195,release);
  const u=Math.min(2.999,(1-phase)*3),j=Math.floor(u),f=u-j,A=points[j],B=points[j+1];
  X=A.x+(B.x-A.x)*f;Y=A.y-A.z+(B.y-B.z-A.y+A.z)*f;r=release?21:16;
  if(full)for(let k=0;k<=j;k++){
   const prev=points[k],next=points[k+1];
   line(g,prev.x,prev.y-prev.z,k===j?X:next.x,k===j?Y:next.y-next.z,2+k,fire,(k+1)*.14*opacity);
  }
  links(g,H,X,Y,.78*opacity);
 }else if(a.kind==='body-grab'){
  if(!lock&&!release)return;
  if(lock){
   links(g,tip,lock.x,lock.y,opacity*.79);
   g.lineStyle(1.5,gold,opacity*.7).strokeEllipse(lock.x,lock.y,44,13);
  }
 }else if(a.kind==='hold-release'){
  r=12+(p.charge??0)*14;
 }else if(a.kind==='body-flurry'){
  r=12+phase*(p.pose==='heavy'?12:6);
 }else if(p.vz<0&&full){
  line(g,X,Y,X-d*45,Y-119,3,gold,.52*opacity);
 }
 // Carry heat on the painted iron, never a second weapon on the opposite
 // side of the body during recovery. Only the airborne chain has a free end.
 const heat=spin?1:release?.86:.43+phase*.52;
 for(let j=0;j<4;j++){
  const mix=j/4;
  g.fillStyle(j<2?fire:gold,opacity*heat*(.10+j*.06)).fillCircle(X,Y,r*(1-mix*.95));
 }
 if(spin)g.fillStyle(bone,opacity*.88).fillCircle(X,Y,r*.24);
 if(full)for(let j=0;j<6;j++){
  const v=(a.elapsed*3.5+j*.37)%1;
  const x=X-d*(j%2?1:-1)*(r*.6+v*9),y=Y-v*26;
  line(g,x,y,x-d*4,y+7,1.3,j%2?fire:gold,(1-v)*opacity*heat);
 }
 if(full&&(release||!spin&&phase>0)){
  const t=1-clamp(release?s.bodySlam/.19:phase);
  for(const k of [-1,1])chips(g,X,p.y,k,t,release?1.52:.9,fire,opacity);
 }
}

// Point, fuller and bevel share the weapon's true axis on both facings.
function edge(g:Pen,H:P,X:number,Y:number,width:number,c:number,a:number){
 const dx=X-H.x,dy=Y-H.y,den=Math.max(1,Math.hypot(dx,dy));
 const nx=-dy/den*width,ny=dx/den*width;
 const x=H.x+dx*.23,y=H.y+dy*.23;
 g.fillStyle(c,.25*a).fillTriangle(H.x,H.y,x+nx,y+ny,X,Y);
 g.fillStyle(c,.56*a).fillTriangle(H.x,H.y,x-nx,y-ny,X,Y);
 line(g,H.x,H.y,X,Y,width*.81,c,.33*a);
 line(g,H.x,H.y,X,Y,2.2,bone,a);
 line(g,x+nx,y+ny,X,Y,1.3,c,a);
}

function blades(g:Pen,p:ActorViewState,a:ActionView,H:P,tip:P,lock:P|undefined,opacity:number,full:boolean){
 const s=p.statuses,d=p.dir,i=s.swingIndex??0,side=i%2?-1:1;
 const x=p.x,y=p.y-p.z,beat=clamp((s.bodyBeat||0)/.075),swing=1-beat;
 const paladin=p.profession==='paladin',knife=p.profession==='assassin';
 const c=paladin?gold:knife?shade:0x83e9e3;
 if(a.kind==='body-grab'){
  if(!lock&&!s.bodySlam)return;
  const X=lock?.x??x+d*70,Y=lock?.y??y-48;
  if(knife){
   const cross=16*Math.sin(47*a.elapsed);
   for(const k of [-1,1])edge(g,{x:H.x,y:H.y+k*19},X+d*27,Y-k*(19+cross),4,shade,opacity);
  }else if(paladin){
   const far=X+d*97;
   line(g,H.x,H.y,far,Y-4,9,c,opacity*.61);
   edge(g,{x:X-d*18,y:Y},far,Y-4,12,gold,opacity);
   for(const k of [-1,1])line(g,X,Y+k*19,X+d*41,Y,2.8,bone,opacity);
  }else{
   // The sword is driven across the captive's torso, tang leading.
   edge(g,H,tip.x,tip.y,5,fire,opacity);
   line(g,X-d*14,Y-29,X+d*19,Y+18,2.4,gold,opacity);
  }
 }else if(a.kind==='body-flurry'){
  if(knife){
   const dx=d*(32+91*beat);
   for(const k of [-1,1])edge(g,{x:H.x,y:H.y+12*k},x+d*57+dx*(side===k?1:.33),y-66-k*(6+12*beat),4.2,k===side?shade:0xfb6eaf,opacity);
  }else if(paladin){
   if(beat>0){
    const skill=weaponSkill(a.id);
    const final=p.pose==='heavy'&&!skill?.launch,X=x+d*(final?98:142),Y=final?y-9:y-58+side*(swing-.5)*96;
    edge(g,final?{x:H.x,y:y-151}:H,X,Y,12,gold,opacity);
    if(final)line(g,X-d*64,Y-43,X+d*63,Y-43,4,bone,opacity*beat);
   }
  }else{
   edge(g,H,tip.x+(tip.x-H.x)*.24,tip.y+(tip.y-H.y)*.24,5+beat*4,c,opacity);
   if(beat>0)line(g,H.x,H.y+side*(62-swing*44),x+d*(128+beat*47),y-64-side*36,2.8,fire,opacity*beat);
  }
 }else if(a.kind==='hold-release'){
  const q=p.charge??0,fade=1-clamp(p.poseTime/.18);
  if(knife){
   const cut=!q&&a.elapsed>=.18;
   for(const side of [-1,1])edge(g,{x:H.x,y:H.y+side*21},H.x+d*(cut?135:54),H.y+side*(cut?-37:19+q*28),5,shade,opacity);
  }else if(q||a.elapsed<.18){
   if(paladin){
    const dx=tip.x-H.x,dy=tip.y-H.y,scale=(9+15*q)/Math.max(1,Math.hypot(dx,dy));
    edge(g,H,tip.x,tip.y,5+q*4,c,opacity);
    line(g,H.x-dy*scale,H.y+dx*scale,H.x+dy*scale,H.y-dx*scale,1.7,bone,opacity);
   }else{
    line(g,H.x,H.y,tip.x,tip.y,5,c,opacity*(.4+.48*q));
    line(g,H.x,H.y,H.x+(tip.x-H.x)*q,H.y+(tip.y-H.y)*q,2,bone,opacity);
   }
  }else if(paladin){
   const X=x+d*160;
   edge(g,{x:X-d*188*fade,y:y-4-174*fade},X,y-4,14,c,opacity*fade);
   line(g,H.x,H.y,tip.x,tip.y,3.8,bone,opacity*(.32+.65*fade));
   if(full)chips(g,X,p.y,d,1-fade,1.24,c,opacity);
  }else{
   const X=x+d*Math.max(60,(weaponSkill(a.id)?.range??360)-44);
   edge(g,H,X,H.y-18,9,c,opacity*fade);line(g,H.x,H.y+9,X,H.y-19,2,fire,opacity*fade);
  }
 }else if(a.kind==='air-plunge-combo'){
  const b=a.elapsed*32;
  if(!knife)edge(g,H,x+d*66,y+4,9,c,opacity);
  else for(const k of [-1,1]){
   const X=99*Math.cos(b)*k,Y=Math.sin(b)*45*k;
   edge(g,{x:x-X*.47,y:y-61-Y},x+X,y-41+Y,5,shade,opacity);
  }
  if(full&&s.bodySlam>0)for(const k of [-1,1])chips(g,x,p.y,k,1-clamp(s.bodySlam/.2),.97,c,opacity);
 }
}

function travel(g:Pen,p:ActorViewState,H:P,opacity:number,full:boolean){
 const dx=p.x-p.previous.x,dy=p.y-p.z-(p.previous.y-p.previous.z),dist=Math.hypot(dx,dy);
 if(dist<.1)return;
 const ux=dx/dist,uy=dy/dist,role=p.profession??p.classId;
 const x=p.x,y=p.y-p.z,d=p.dir;
 if(role==='elementalist'||role==='mage'){
  skateWake(g,p,ux,uy,H,opacity,full);
 }else if(role==='assassin'){
  for(const k of [-1,1]){
   const L=k<0?151:107;
   edge(g,{x:x-ux*L-uy*k*27,y:y-58-uy*L+ux*k*27},x+ux*44,y-69-k*11,5,shade,opacity);
  }
 }else if(role==='paladin'){
  const rising=(p.statuses.swingIndex??0)===0;
  edge(g,H,x+d*118,y-57+(rising?-82:48),10,gold,opacity);
  line(g,x-ux*83,y-uy*83-59,H.x,H.y,4,fire,opacity*.65);
 }else{
  edge(g,{x:x-ux*97,y:y-51-uy*97},x+ux*111,y-66+uy*111,7,0x83e9e3,opacity);
 }
}

export function drawDiscipline(g:Pen,frame:CombatSnapshot,settings:VisualSettings,H:P,tip:P,lock?:P,sole?:P){
 const p=frame.player,a=p.action!;
 // Preserve the small highlights at the implement during a low-flash run.
 // Full-screen strobes and the scenery glow retain their separate limits.
 const opacity=settings.effects?(settings.reducedFlash?.79:1):(settings.reducedFlash?.48:.55);
 const full=settings.effects;
 if(p.profession==='guardian'){
  if(!p.statuses.shieldAway)wall(g,p,a,tip,sole,opacity,full);
 }else if(p.profession==='priest'){
  hammer(g,p,a,H,tip,lock,opacity,full);
 }else if(a.kind==='steerable-chain'){
  travel(g,p,H,opacity,full);
 }else if(p.classId==='mage'){
  // Keep the orbit count, rail charges, crystal prison and gravity rings
  // tied to the original projectile and capture code in drawBodyArt.
  return false;
 }else blades(g,p,a,H,tip,lock,opacity,full);
 // CombatEffects already paints the timing ring on the floor with effects on.
 if(!full&&a.kind==='steerable-chain'){
  if(frame.chainWindow?.skillId===a.id&&frame.chainWindow.segmentsLeft>0){
   const t=frame.chainWindow.remaining/.48;
   g.lineStyle(1.8,0xffeb9c,opacity*.82).beginPath().arc(p.x,p.y+2,21,-Math.PI/2,Math.PI*(2*t-.5)).strokePath();
  }
 }
 return true;
}
