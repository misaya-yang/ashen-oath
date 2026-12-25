import {patrolBrief} from '../../data/nightPatrol';
import type {ActorViewState as Actor,Difficulty,ZoneViewState} from '../../shared/types';
import type {Effects} from '../combat/Effects';
import {GROUND_DEPTH_SCALE as D,laneDistance} from '../combat/groundGeometry';
import {direction,foot,type Arena} from '../combat/model';
import {clamp} from '../combat/motions';

type Point={x:number;y:number};
type Stroke={a:Point;b:Point;r:number;inner:number};
const center=(a:Point,r:number,inner=0):Stroke=>({a,b:a,r,inner});
const cord=(a:Point,b:Point,r:number):Stroke=>({a,b,r,inner:0});
export function patrolStrokes(z:ZoneViewState):Stroke[]{
 const {x,y,radius:r}=z,end={x:z.targetX!,y:z.targetY!};
 switch(z.kind){
  case 'file-1':return [center(z,r,91)];
  case 'file-0':case 'file-2':case 'file-3':return [cord(z,end,r)];
  case 'file-4':return [center(z,r),center(end,r)];
  case 'file-5':return [-1,1].map(sign=>cord({x:x-sign*163,y:y-86},{x:x+sign*163,y:y+86},r));
 }
 return [];
}

function covers({a,b,r,inner}:Stroke,p:Point){
 const dx=b.x-a.x,dy=(b.y-a.y)*D;
 const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*D*dy)/(dx*dx+dy*dy||1),0,1);
 const distance=Math.hypot(p.x-a.x-t*dx,(p.y-a.y)*D-t*dy);
 return distance>=inner&&distance<=r;
}

const plate=[
 {r:66,z:104,element:'fire',end:'猎火熄灭'},
 {r:286,z:148,element:'arcane',end:'钟裂失律'},
 {r:43,z:42,element:'physical',end:'断缆反拖'},
 {r:32,z:176,element:'frost',end:'失旗乱阵'},
 {r:76,z:91,element:'fire',end:'铁钳崩口'},
 {r:33,z:125,element:'arcane',end:'墨契反噬'},
] as const;
function aim(army:number,p:Point,lead:Point,wing:Point,width:number){
 const side=p.x<width*.5?1:-1;
 const ax=lead.x,ay=lead.y;
 switch(army){
  case 0:return [{x:p.x-side*135,y:p.y},{x:p.x+side*91,y:p.y}];
  case 1:return [lead,lead];
  case 2:{
   const k=Math.min(1,372/Math.max(1,laneDistance(p,wing)));
   const dx=(wing.x-p.x)*k,dy=(wing.y-p.y)*k;
   return [{x:p.x-dx*.58,y:p.y-dy*.58},{x:p.x+dx,y:p.y+dy}];
  }
  case 3:{
   const slope=clamp((p.y-ay)/Math.max(90,Math.abs(p.x-ax)),-.18,.18);
   return [{x:p.x-side*272,y:p.y-slope*272},{x:p.x+side*441,y:p.y+slope*441}];
  }
  case 4:return [p,{x:p.x+side*215,y:p.y}];
  default:return [p,p];
 }
}

// One caller channels while the other soldier fights normally. The order
// commits to world coordinates once. Breaking either body cancels both the
// pending damage and the signal, including on a same-tick killing blow.
export class NightSignal {
 private lead?:Actor;
 private wing?:Actor;
 private strength=0;
 private next=.95;
 private casting=false;
 private broken=false;
 constructor(private army:number,private arena:Arena,private fx:Effects,private difficulty:Difficulty){}
 admit(a:Actor,lead:boolean,strength:number){
  if(lead)this.lead=a;
  else{this.wing=a;this.strength=strength;}
 }
 reset(){
  this.casting=false;this.broken=false;
  this.next=-1;
 }
 fallen(a:Actor,interrupt:(other:Actor)=>void){
  if(!this.lead||!this.wing||this.broken||a!==this.lead&&a!==this.wing)return;
  this.broken=true;
  this.casting=false;
  const mate=a===this.lead?this.wing:this.lead;
  if(mate.dead)return;
  delete this.wing.statuses.patrolCalling;
  this.fx.clearOwner(this.wing.uid);
  interrupt(mate);
  const s=mate.statuses,army=this.army;
  const wait=army===5?1.48:army===0?1.2:.84;
  s.opening=Math.max(s.opening||0,wait);
  mate.stagger=Math.max(mate.stagger,wait);
  if(army===1||army===4)mate.poise=Math.min(mate.poise,Math.ceil(mate.maxPoise*(army===4?.24:.5)));
  if(army===2){
   mate.vx=clamp((a.x-mate.x)*3,-620,620);mate.vy=clamp((a.y-mate.y)*3,-460,460);
  }
  if(army===3)s.frozen=Math.max(s.frozen||0,1.38);
  this.arena.emit('message',{...foot(mate),actorId:mate.uid,kind:'file-fall',text:plate[army].end+' · '+mate.name+'露出破绽'});
 }
 tick(time:number){
  const {lead,wing,arena,army}=this,p=arena.player;
  if(this.next<0)this.next=time+.95;
  if(!lead||!wing||this.broken||this.casting||time<this.next||p.dead||p.statuses.stealth>0)return;
  const unavailable=()=>lead.dead||wing.dead||wing.stagger>0||wing.statuses.frozen>0||
    lead.statuses.bossCollapse>0||lead.statuses.frozen>0||wing.statuses.bossCollapse>0||
    arena.enemies.some(e=>e.boss&&!e.dead&&(e.action?.kind==='ritual'||e.statuses.bossTransition>0));
  if(wing.action||lead.statuses.entering>0||wing.statuses.entering>0||unavailable()||
    laneDistance(p,lead)>(army===1?248:535)||laneDistance(p,wing)>910)return;
  const {cross,counter}=patrolBrief(army),{r,element,z}=plate[army];
  const [a,b]=aim(army,p,lead,wing,arena.width);
  const move='file-'+army,dir=direction(p.x-wing.x,wing.dir);
  const hard=this.difficulty==='challenge',easy=this.difficulty==='explore';
  // The bell soldier's own ripple resolves before the final outer
  // chime. Give a player knocked off the centre time to step back in.
  const delay=(easy?1.48:hard?.91:1.13)+(army===1?.34:0);
  this.next=time+(easy?9:hard?5.7:7.1);
  this.casting=true;
  wing.statuses.patrolCalling=1;
  wing.dir=dir;
  this.arena.emit('message',{...foot(wing),actorId:wing.uid,moveId:move,kind:'file-call',text:cross+' · '+counter});
  const stop=()=>{this.casting=false;delete wing.statuses.patrolCalling;};
  const mark=this.fx.zone({kind:move,move,warningContact:'danger',owner:wing,dir,element,color:lead.color,x:a.x,y:a.y,endX:b.x,endY:b.y,
   radius:r,depth:r/D,delay,duration:delay+.26,ignitionFrom:foot(lead),
   cancel:()=>{
    if(this.broken||lead.dead||wing.dead)return true;
    if(!this.casting)return false;
    if(!unavailable())return false;
    stop();
    this.arena.emit('message',{...foot(wing),actorId:wing.uid,moveId:move,kind:'file-break',text:'传令打断 · 联阵瓦解'});
    return true;
   },pulse:()=>{
    if(this.broken||lead.dead||wing.dead)return;
    stop();
    if(p.dead||p.z>z||!patrolStrokes(mark).some(s=>covers(s,p)))return;
    const landed=arena.hit(p,{attacker:wing,move,dir,element,poise:17,amount:Math.round(this.strength*1.12),
      parryable:false,heavy:army===4,point:{x:p.x,y:p.y,z:p.z+38}});
    if(landed&&army===2&&!p.dead)p.vx=direction(lead.x-p.x,dir)*570;
   }});
 }
}
