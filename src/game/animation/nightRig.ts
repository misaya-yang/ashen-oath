import {officerFrame} from './nightOfficerRig';
import {crossingFrame,crossingKeys,crossingWeight} from './crossingRig';
import type {ActorViewState} from '../../shared/types';
import type {FrameModel} from './frameModel';
import sockets from './night-sockets.json';

const seals=['替身草偶','倒吊纸人','绞索锚头','盐门闩','冻毡','锁影钉','共名碑','空白字牌','影扣'];
export function sealFrame(name:string):FrameModel|undefined{
 const frame=seals.indexOf(name);
 if(frame<0)return;
 const h=frame===4?54:frame===5||frame===6?82:71;
 return {key:'prop:night-seals',frame,layout:[192,192,96,191,192],origin:[96,frame===4?186:191],
  scale:h/192,facing:1,hand:[96,96],tip:[96,38],emit:[96,72]};
}
const height=[184,232,213,220,228,222,111,148,147,151,158,150];
const lords=Array.from({length:6},(_,i)=>'actor:night-lord-'+i);
const troops=Array.from({length:6},(_,i)=>'actor:night-lead-'+i);
const keys=[...lords,...troops];
const portraits=new Map<string,string>();
for(let army=0;army<6;army++)for(let rank=0;rank<=7;rank++){
 const tag=''+army+rank;
 portraits.set('frontier_night'+tag,rank===7?lords[army]:'actor:officer-'+tag);
}

// The expedition and the endless bag retain the same definition id. A
// promoted patrolman retains the original soldier's id for its kill ledger.
export function armyRig(id:string,visual:string){
 if(visual.startsWith('actor:night-lead-'))return visual;
 if(id.startsWith('frontier_cross_'))return crossingKeys.get(id);
 return portraits.get(id);
}

const unit=(t:number)=>Math.min(1,Math.max(0,t));
function cel(a:ActorViewState,role:number,stride:number){
 if(a.dead||a.statuses.bossCollapse>0||a.pose==='knockdown'||a.pose==='rise')return 5;
 if(a.statuses.bossTransition>0)return 2;
 const act=a.action;
 if(!act){
  if(a.pose==='hurt'&&a.stagger>.19)return 5;
  if(a.pose==='run'||Math.hypot(a.vx,a.vy)>4)return stride%1<.53?1:0;
  return 0;
 }
 const downward=act.kind==='slam'||act.kind==='ring'||act.graphPose==='overhead'||act.graphPose==='root-cast';
 const release=downward?4:3;
 if(act.phase==='startup'){
  const t=unit(act.elapsed/Math.max(.001,act.startup));
  if(t<.17)return 1;
  // The jaws load low for a bite whereas a pounce starts reared up.
  if(role===0&&act.kind==='melee'&&t<.71)return 1;
  return 2;
 }
 if(act.phase==='active'){
  const t=act.elapsed-act.startup;
  if(act.kind==='ritual'&&role<6){
   const cue=a.marshalBeat;
   if(!cue||cue.move!==act.id)return release;
   const since=act.elapsed-cue.last,until=cue.due-act.elapsed;
   if(until>0&&until<.25)return 2;
   const hit=cue.index||1;
   switch(role){
    case 0:return since<.14?3:since<.32?4:1; // spring, bite, crouch
    case 1:return since<.24?(hit%2?3:4):1; // swinging clapper
    case 2:return since<.29?(hit===1?3:4):1; // throw, reel
    case 3:return since<.23?3:4; // extend then plant the standard
    case 4:return since<.3?4:1;
    case 5:return since<.25?(hit%2?4:3):0; // vertical and horizontal strokes
   }
  }
  if(act.repeatInterval&&t>=act.repeatInterval)return (Math.floor(t/act.repeatInterval)%2)?4:3;
  return release;
 }
 const u=unit((act.elapsed-act.startup-act.active)/Math.max(.001,act.recovery));
 if(u<.16)return act.kind==='ritual'?(role===1||role===3?2:role===4||role===2?4:1):release;
 if(u<.42&&act.kind==='charge')return 4;
 return u<.69?1:0;
}

export function armyFrame(a:ActorViewState,key:string,stride:number):FrameModel{
 if(key.startsWith('actor:cross-'))return crossingFrame(a,key,stride);
 if(key.startsWith('actor:officer-'))return officerFrame(a,key);
 const role=keys.indexOf(key),frame=cel(a,role,stride);
 const [ax,ay,h,hx,hy,tx,ty]=sockets[role][frame],edge=role<6?384:256;
 // Use the resting body to calibrate every cel. Normalizing a bent pose
 // to standing height makes the actor grow as the hammer comes down.
 return {key,frame,layout:[edge,edge,ax,ay,h],origin:[ax,ay],facing:-1,
  scale:height[role]/sockets[role][0][2],hand:[hx,hy],tip:[tx,ty],emit:[tx,ty]};
}

export function armyWeight(a:ActorViewState,key:string,stride:number,time:number){
 if(key.startsWith('actor:cross-'))return crossingWeight(a,key,stride);
 const role=keys.indexOf(key);
 const s=a.action,step=Math.abs(Math.sin(stride*Math.PI));
 const mass=role===4||role===10?1.2:role===0||role===6?.85:1;
 if(a.dead||a.statuses.bossCollapse>0||a.pose==='knockdown')return {turn:0,lift:0,press:0};
 if(!s){
  if(a.pose==='run')return {turn:.036*step,lift:(role===3?6:3)*step/mass,press:.018*(1-step)};
  return {turn:0,lift:0,press:Math.sin(time*3.1+role)*.011};
 }
 const thrust=s.kind==='charge'||s.kind==='melee'||s.kind==='combo';
 const wind=unit(s.elapsed/Math.max(.001,s.startup));
 const age=s.elapsed-s.startup;
 const cue=s.kind==='ritual'&&a.marshalBeat?.move===s.id?a.marshalBeat:undefined;
 const delay=cue?cue.due-s.elapsed:0;
 const recoil=unit(1-Math.max(0,cue?s.elapsed-cue.last:age)/.19);
 const airborne=(role===0||role===6||role===3)&&s.kind==='charge'&&s.phase==='active';
 if(cue&&s.phase==='active'&&delay>0&&delay<.25){
  const load=Math.sin(Math.PI*(1-delay/.25));
  return {turn:-.065*load,lift:role===0?load*8:0,press:load*.035};
 }
 const lift=airborne?Math.sin(Math.PI*unit(age/Math.max(.001,s.active)))*(role===3?29:12):0;
 if(s.phase==='startup'){
  return {turn:-.066*Math.sin(wind*Math.PI*.82),lift:0,press:.027*Math.sin(wind*Math.PI)};
 }
 return {turn:(thrust?.075:.041)*recoil,lift,press:.062*mass*recoil*(1-recoil)*4};
}
