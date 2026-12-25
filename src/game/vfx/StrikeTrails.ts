import {BossArts} from './BossArts';
import {drawAwakeningLoad,drawAwakeningStrike} from './AwakeningInk';
import {drawCrossSeal} from './AwakeningFinale';
import type Phaser from 'phaser';
import type {CombatEvent,CombatSnapshot} from '../../shared/types';
import {actorGeometry} from '../animation/ActorView';
import {findLesson} from '../../data/learnable';
import {lessonSource} from '../../data/lessons';
import {isBodyArt} from '../../data/advancedArts';

type Pen=Phaser.GameObjects.Graphics;
type P={x:number;y:number};
const drives=new Set(['priest_shoulder','guardian_ram','assassin_flurry','paladin_charge']);
const colors:Record<string,number>={
 paladin:0xffc85a,assassin:0xdb86ff,guardian:0xffbc57,priest:0xff7832,elementalist:0xb994ff,
 mage:0x73dcff,swordsman:0xff9253,
};
const clamp=(n:number)=>Math.max(0,Math.min(n,1));
function stroke(g:Pen,x:number,y:number,X:number,Y:number,w:number,c:number,a:number){
 if(a>.01)g.lineStyle(w,c,a).lineBetween(x,y,X,Y);
}
function star(g:Pen,x:number,y:number,r:number,c:number,a:number){
 g.fillStyle(c,a*.2).fillCircle(x,y,r*.58);
 g.fillStyle(c,a).fillTriangle(x-r,y,x+1,y-2,x+r,y).fillTriangle(x-r,y,x-1,y+2,x+r,y);
 g.fillStyle(0xfff6d4,a).fillTriangle(x,y-r,x-2,y+1,x,y+r).fillTriangle(x,y-r,x+2,y-1,x,y+r);
}
// Sweep the leading edge first, then peel away the tail. Both ends taper.
function crescent(g:Pen,x:number,y:number,dir:number,w:number,h:number,u:number,c:number,alpha:number,reverse=false){
 const head=Math.min(1,.19+u*2.4),tail=Math.max(0,(u-.24)/.76),sign=reverse?-1:1;
 let last:P|undefined;
 for(let i=0;i<=18;i++){
  const t=tail+(head-tail)*i/18,angle=(t-.55)*2.97;
  const px=x+dir*w*(Math.cos(angle)-.18),py=y+sign*h*Math.sin(angle);
  if(last){
   const k=Math.sin(Math.PI*(i-.5)/18),weight=1+(1-u)*k*12;
   stroke(g,last.x,last.y,px,py,weight*1.9,c,.16*alpha);
   stroke(g,last.x,last.y,px,py,weight,c,.79*alpha);
   stroke(g,last.x,last.y,px,py,weight*.34,0xfff4d6,alpha);
  }
  last={x:px,y:py};
 }
 if(last&&u<.45)star(g,last.x,last.y,13,c,alpha);
}
function sparks(g:Pen,x:number,y:number,c:number,u:number,size:number,a:number){
 for(let i=0;i<13;i++){
  const v=i*2.4,r=(.32+(i*17%11)*.06)*size,dx=Math.cos(v)*r,dy=Math.sin(v)*r*.75;
  const t=u*(2-u),p=t-.13*(1-u);
  stroke(g,x+dx*p,y+dy*p+u*u*27,x+dx*t,y+dy*t+u*u*27,1+i%3,i%3?c:0xfff7dc,a);
 }
}
type Release={e:CombatEvent;role:string;age:number;life:number;source:P;where:P;dir:number;color:number;detonated?:boolean};
export class StrikeTrails{
 private strokes:Release[]=[];
 private fold?:P&{id:string};
 private readonly bosses=new BossArts();
 clear(){this.fold=undefined;this.strokes.length=0;this.bosses.clear();}
 consume(scene:Phaser.Scene,e:CombatEvent,frame?:CombatSnapshot){
  if(!frame||!e.actorId)return;
  if(e.actorId!=='player'){
   if(e.type==='phase'||e.type==='action'){
    const owner=frame.enemies.find(v=>v.uid===e.actorId);
    if(owner?.boss)this.bosses.consume(scene,e,owner,frame);
   }
   return;
  }
  if(e.phase==='volley'&&e.data?.beat===0&&e.moveId){
   const style=findLesson(e.moveId)?.style;
   if(style==='fold'||style==='close-orbit')this.fold={id:e.moveId,x:e.x!,y:e.y!};
  }
  const a=frame.player;
  const impact=e.type==='hit'&&e.data?.rush;
  const wake=e.kind==='awakening'&&(e.phase==='volley'||e.phase==='finisher');
  const step=e.phase==='blink'&&lessonSource(e.moveId??'')==='assassin_backstab';
  const seal=e.kind==='cross-seal'&&e.phase==='lock';
  if(e.type==='hit'&&e.moveId==='ultimate_final'&&e.actorClass==='assassin'){
   const mark=this.strokes.find(s=>s.e.kind==='cross-seal'&&s.e.targetId===e.targetId);
   if(mark&&e.x!==undefined&&e.y!==undefined){
    mark.detonated=true;mark.where={x:e.x,y:e.y-(e.z??0)};mark.age=0;mark.life=.17;
   }
  }
  if(!wake&&!impact&&!step&&!seal)return;
  if(impact&&this.strokes.some(s=>s.e.time===e.time&&s.e.data?.rush))return;
  const role=a.profession??a.classId!;
  const geo=actorGeometry(scene,a.uid),socket=geo?.inkSockets??geo;
  const dir=e.dir??a.dir;
  const source=socket?.tip??{x:a.x+dir*39,y:a.y-a.z-72};
  const big=e.phase==='finisher'||e.kind==='ritual'||e.kind==='slam';
  const where={x:e.targetX??e.x??a.x,y:e.targetY??e.y??a.y};
  const color=e.element==='fire'&&role==='elementalist'?0xff8430:
    e.element==='frost'&&role==='elementalist'?0x8aeaff:colors[role]??0xffb06b;
  if(this.strokes.length>=14)this.strokes.shift();
  this.strokes.push({e,role,dir,color,source,where,age:0,life:seal?.31:big?.45:impact?.21:wake?.275:.23});
 }
 draw(scene:Phaser.Scene,g:Pen,floor:Pen,frame:CombatSnapshot,dt:number,reduced:boolean){
  const intensity=reduced?.49:1;
  this.bosses.draw(scene,g,floor,frame,intensity);
  const p=frame.player,act=p.action;
  if(this.fold){
   const w=frame.chainWindow;
   if(!w||w.skillId!==this.fold.id)this.fold=undefined;
   else{
    const {x,y}=this.fold,opacity=intensity*clamp(w.remaining*6);
    const h=19+5*Math.sin(frame.time*17),tint=p.classId==='mage'?0x93cfff:0xf8a754;
    floor.lineStyle(2,tint,.8*opacity).strokeEllipse(x,y,43,12);
    star(g,x,y-h,11,tint,opacity);
    for(let j=1;j<7;j++){
     const u=j/7;
     const X=x+u*(p.x-x),Y=y+u*(p.y-y)-9*Math.sin(u*Math.PI);
     stroke(floor,X,Y,X-(p.x-x)*.063,Y-(p.y-y)*.063,1.5,tint,.72*opacity);
    }
   }
  }
  if(act){
   const geo=actorGeometry(scene,p.uid),socket=geo?.inkSockets??geo;
   const r=p.profession??p.classId!,c=colors[r],d=p.dir,x=p.x,y=p.y-p.z;
   if(socket&&act.awakeningTick!==undefined&&act.awakeningTick<30){
    drawAwakeningLoad(g,p,socket,act.awakeningTick/30,c,intensity);
   }
   const source=lessonSource(act.id);
   const style=source!==act.id?findLesson(act.id)?.style:undefined;
   if(style==='withdraw-fire'&&act.phase==='recovery'){
    const f=clamp((act.elapsed-act.startup-act.active)/act.recovery);
    for(let j=-1;j<=1;j++){
     const X=x+d*(15+86*(1-f)),Y=y-16+j*9;
     stroke(floor,x,Y,X,Y-j*13,4-j*j,0xffc565,intensity*(1-f));
    }
   }
   if(act.phase==='active'&&!isBodyArt(act.kind)&&drives.has(source)){
    const u=clamp((act.elapsed-act.startup)/act.active);
    for(let i=0;i<5;i++){
     const py=y-23-i*16;
     stroke(g,x-d*13,py,x-d*(65+84*Math.sin(u*3.14)+i%2*23),py+6-i*2,1.4+i%2,c,.63*intensity);
    }
    if(style==='turning-stab'&&u>.68){
     const k=clamp((u-.68)/.32),X=x+d*(18+82*k),Y=y-59-5*k;
     const grip=socket?.hand??{x,y:y-60};
     for(const side of [-1,1]){
      stroke(g,grip.x,grip.y+side*13,X,Y,9,c,.43*intensity);
      stroke(g,grip.x,grip.y+side*13,X,Y,2,0xffefff,intensity);
     }
     star(g,X,Y,13,c,intensity);
    }else if(style==='backswing'&&u>.8){
     const k=clamp((u-.8)*5);
     crescent(g,x,y-48,d,128,84,k*.62,c,intensity);
     const head=socket?.tip;
     if(head)star(g,head.x,head.y,15,c,intensity);
    }else if(r==='guardian'&&!p.statuses.shieldAway){
     const rim=x+d*(48+12*Math.sin(u*Math.PI)),a=.83*intensity;
     stroke(g,rim,y-107,rim+d*8,y-13,10,c,.37*a);
     stroke(g,rim,y-107,rim+d*8,y-13,3,0xffe18a,a);
     for(const t of [.2,.48,.78])stroke(g,rim+d*8*t,y-107+t*94,rim-d*21,y-103+t*94,3,c,a);
    }else if(r==='priest'){
     // Shoulder leads. Two rows of coals kicked back by the planted boot.
     for(let i=0;i<8;i++){
      const f=(u+i*.37)%1,X=x-d*(29+f*101),Y=y-4-4*f*(1-f)*(11+i%4*9);
      stroke(g,X,Y,X+d*9,Y+2,1.7+i%3,c,(1-f)*intensity);
     }
    }
   }
  }
  for(let i=this.strokes.length-1;i>=0;i--){
   const s=this.strokes[i],u=s.age/s.life;
   if(u>=1){this.strokes.splice(i,1);continue;}
   s.age+=dt;
   const {e,source,where,dir:d,color:c,role}=s;
   const x=where.x,y=where.y,a=intensity*(1-u*u);
   if(e.kind==='cross-seal'){
    if(s.detonated){
     drawCrossSeal(g,x,y,u,a,true);
     continue;
    }
    const foe=frame.enemies.find(v=>v.uid===e.targetId&&!v.dead);
    if(!foe||act?.id!==e.moveId){this.strokes.splice(i,1);continue;}
    // The seal lasts to the final hit, even when the player steers away.
    // A wall-clock timeout would silently drop it during a long hitstop.
    s.age=Math.min(s.age,s.life*.57);
    drawCrossSeal(g,foe.x,foe.y-foe.z-52,u,a);
    continue;
   }
   if(e.data?.rush){
    sparks(g,x,y-63,c,u,151,a);star(g,x,y-63,30*(1-u),c,a);
    floor.lineStyle(3,c,a).strokeEllipse(x,y,69+u*224,17+u*47);continue;
   }
   if(e.phase==='blink'){
    stroke(g,e.x!,e.y!-70,x,y-64,6,c,.5*a);stroke(g,e.x!,e.y!-70,x,y-64,2,0xffebff,a);
    crescent(g,x,y-68,-d,127,74,u,c,a);continue;
   }
   if(e.kind==='awakening'){
    // ActorView has applied this tick's actual facing, footwork and recoil
    // by now. Capture once, so a succeeding wind-up cannot pull a trail.
    if(u===0){
     const geo=actorGeometry(scene,p.uid),socket=geo?.inkSockets??geo;
     if(socket)s.source=role==='priest'?socket.hand:socket.tip;
    }
    drawAwakeningStrike(g,floor,s,u,a);
    continue;
   }
  }
 }
}
