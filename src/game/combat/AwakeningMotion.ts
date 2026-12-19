import {combatBalance} from '../../data/combatBalance';
import {isSecondAwakening} from '../../data/advancedArts';
import type {ActorViewState,ClassId,Direction,InputFrame,ProfessionId} from '../../shared/types';
import type {Action,Arena} from './model';
import {clamp} from './motions';
import {body} from './collision';

// Signed travel and lift at the windup, five contacts and recovery. The last
// pose stays planted for the finisher freeze. A second oath has its own route.
type Job=ClassId|ProfessionId;
const signatures={swordsman:'sheath',paladin:'rift',assassin:'seal',guardian:'bastion',
 priest:'bell',mage:'orbit',elementalist:'prism'} as const;
type Track={stride:number[];lift:number[];cross?:number[]};
const tracks:Record<Job,Track>={
 swordsman:{stride:[-16,58,103,155,119,76,76],lift:[0,0,39,81,116,0,0]},
 paladin:{stride:[-12,45,88,127,141,153,153],lift:[0,0,28,78,137,0,0]},
 assassin:{stride:[-22,89,231,5,248,78,78],lift:[0,9,33,5,46,0,0],cross:[0,15,-22,25,-21,0,0]},
 guardian:{stride:[-17,49,107,172,231,255,255],lift:[0,0,0,0,20,0,0]},
 priest:{stride:[-20,31,9,68,87,111,111],lift:[0,0,8,0,123,0,0]},
 mage:{stride:[-12,-27,-19,-10,1,20,20],lift:[0,23,52,83,115,0,0]},
 elementalist:{stride:[-7,-23,-8,-35,-17,16,16],lift:[0,40,78,68,115,0,0]},
};
const secondTracks:Record<Job,Track>={
 swordsman:{stride:[-24,123,232,29,315,35,35],lift:[0,4,13,9,28,0,0],cross:[0,0,16,-19,15,0,0]},
 paladin:{stride:[-20,54,105,155,161,207,207],lift:[0,0,55,119,179,0,0]},
 assassin:{stride:[-24,193,7,244,47,222,222],lift:[0,21,5,53,6,0,0],cross:[0,-37,35,-36,29,0,0]},
 guardian:{stride:[-24,56,137,215,305,357,357],lift:[0,0,0,0,35,0,0]},
 priest:{stride:[-25,42,-32,24,150,204,204],lift:[0,0,30,86,192,0,0]},
 mage:{stride:[-19,-50,-40,0,55,135,135],lift:[0,34,69,106,140,0,0]},
 elementalist:{stride:[-12,-40,-28,-7,51,123,123],lift:[0,41,87,92,142,0,0]},
};
const at=[0,17,...combatBalance.awakening.beats,combatBalance.awakening.durationFrames];

export function beginAwakening(arena:Arena,action:Action){
 // The knife turns on the foe it crossed, not on the cast socket. A bare
 // ultimate has no ordinary melee range from which to inherit an aim.
 let pivot=action.start.x+action.direction*145;
 let best=Infinity;
 for(const foe of arena.enemies){
   const gap=(foe.x-action.start.x)*action.direction,dy=Math.abs(foe.y-action.start.y);
   if(foe.dead||foe.statuses.anchor||gap<0||gap>320||dy>102)continue;
   const score=gap+dy*1.5;
   if(score<best){best=score;pivot=foe.x;}
 }
 const second=isSecondAwakening(action.motion.id);
 const job=arena.player.profession??arena.player.classId!;
 // All marks and saved poise expire with the cast, including on interruption.
 return {action,tick:0,beat:0,pivot,second,signature:second?signatures[job]:undefined,
   from:{...action.start},steerX:0,steerY:0,aspect:'lightning' as 'frost'|'fire'|'lightning',
   crossings:new Map<string,number>(),pressure:new Map<string,number>(),
   core:undefined as {x:number;y:number}|undefined};
}
export type AwakeningCast=ReturnType<typeof beginAwakening>;

/** Input is sampled during the actual animation, not just on button down.
 * Hold depth to switch lanes or release to stay on the newly chosen line.
 * The last windup locks the landing before the blade/shield comes down. */
export function awakeningMotion(arena:Arena,cast:AwakeningCast,input:InputFrame){
 const {action,tick,second}=cast;
 const p=arena.player,id=p.profession??p.classId!;
 const {stride,lift,cross}=(second?secondTracks:tracks)[id],d=action.direction;
 const i=at.findIndex(end=>end>=tick)-1;
 if(i<0)return;
 const from=at[i],to=at[i+1],u=clamp((tick-from)/(to-from),0,1);
 const drive=u*u*(3-2*u);
 const start=i?stride[i-1]:0,z0=i?lift[i-1]:action.start.z,z1=lift[i];
 const air=z1<z0?u*u:1-(1-u)**2;
 const nextZ=z0+(z1-z0)*air;
 p.vz=nextZ>0?(nextZ-p.z)*60:0;
 p.z=nextZ;
 const caster=p.classId==='mage';
 if(tick<=at[5]){
   if(cast.signature==='prism'&&tick>=at[4]&&input.y)cast.aspect=input.y<0?'frost':'fire';
   const limit=caster?155:second?120:98;
   cast.steerX=clamp(cast.steerX+input.x*(caster?3.6:1.6),-limit,limit);
   cast.steerY=clamp(cast.steerY+input.y*(id==='guardian'?1.8:2.4),-110,110);
 }
 const side=cross?((i?cross[i-1]:0)*(1-drive)+cross[i]*drive):0;
 const desiredY=action.start.y+side+(caster?0:cast.steerY);
 p.y=clamp(p.y+clamp(desiredY-p.y,-11,11),332,566);
 let x=clamp(action.start.x+d*(start+(stride[i]-start)*drive)+(caster?0:cast.steerX),42,arena.width-42);
 const passes=id==='assassin'||id==='swordsman'&&second;
 if(!passes&&x*d>p.x*d){
   for(const e of arena.enemies){
     const gap=(e.x-p.x)*d;
     if(e.dead||gap<0||Math.abs(e.y-p.y)>45||e.z>90)continue;
     if(id==='guardian'&&!second&&!e.boss&&!e.elite&&!e.statuses.anchor)continue;
     // The second wall advances only as far as the bodies in front of
     // the shield can move, including on the last frame against terrain.
     x=p.x+d*Math.min((x-p.x)*d,Math.max(0,gap-(e.boss?63:39)));
   }
 }
 // Resume from the actual contact after stop frames, not a teleported endpoint.
 const maxStep=Math.max(3,Math.abs(stride[i]-start)*1.9/(to-from));
 p.x=clamp(p.x+clamp(x-p.x,-maxStep,maxStep),42,arena.width-42);
 p.dir=passes&&(p.x-cast.pivot)*d>0?(d===1?-1:1):d;
 if(p.action)p.action.dir=p.dir;
 if(tick===at[6]){p.statuses.bodySlam=.14;p.statuses.land=.105;}
}

interface Contact {
 x:number;y:number;radius:number;depth:number;dir:Direction;shape:'strip'|'ellipse'|'crossing';
 wave?:{endX:number;depth:number};
 trace?:{endX:number;endY:number;depth:number};
}
/** For straight runs the blade covers the segment since the previous
 * contact, including both ends. Other arts originate at the current weapon
 * or a single steerable spell focus. No hit is based on the starting room. */
export function awakeningContact(arena:Arena,cast:AwakeningCast):Contact{
 const {action,from,beat,second}=cast,p=arena.player,id=p.profession??p.classId!;
 const dir=p.dir,final=beat===4;
 const atHand=(lead:number,radius:number,depth:number,shape:Contact['shape']='strip'):Contact=>({
   x:clamp(p.x+dir*lead,38,arena.width-38),y:p.y,radius,depth,dir,shape
 });
 if(id==='assassin'||id==='swordsman'&&second){
   const pad=final?(id==='assassin'?142:151):id==='assassin'?91:122;
   const cut:Contact={x:(from.x+p.x)*.5,y:(from.y+p.y)*.5,radius:Math.abs(p.x-from.x)*.5+pad,
     depth:final?98:61,dir,shape:'crossing'};
   if(final&&cast.signature==='sheath'){
     cut.trace={endX:clamp(action.start.x-action.direction*250,38,arena.width-38),endY:action.start.y,depth:36};
   }
   return cut;
 }
 // The two walls close from both sides before the one-way ram.
 if(id==='guardian'&&second&&beat===0)return atHand(0,229,99,'ellipse');
 if(id==='guardian')return final?atHand(58,second?262:218,117):
   atHand([61,79,93,115][beat],second?142:125,76);
 if(id==='priest')return final?atHand(63,second?301:243,135,'ellipse'):
   atHand([102,55,77,86][beat],[212,180,134,166][beat],100,'ellipse');
 if(final&&cast.signature==='rift'){
   const drop=atHand(136,282,119);
   drop.trace={endX:clamp(p.x+dir*520,38,arena.width-38),endY:p.y,depth:38};
   return drop;
 }
 if(id==='paladin')return final?atHand(136,216,119):
   atHand([57,81,103,75][beat],[130,146,168,151][beat],77);
 if(id==='swordsman'){
   if(final)return atHand(175,247,120);
   const blade=atHand([76,80,93,73][beat],[124,135,113,138][beat],79);
   // A short, wide edge launches the front rank. The same cut sheds a
   // thin, straight wave that can still pierce the line behind it.
   blade.wave={endX:clamp(p.x+dir*422,38,arena.width-38),depth:24};
   return blade;
 }
 if(cast.signature==='orbit'){
   const core=atHand(0,[391,330,276,206,188][beat],final?140:115,'ellipse');
   core.x=clamp(action.start.x+action.direction*[375,308,227,136,78][beat]+cast.steerX,38,arena.width-38);
   core.y=clamp(action.start.y+cast.steerY,332,566);
   if(!cast.core)cast.core={x:core.x,y:core.y};
   if(final)core.trace={endX:cast.core.x,endY:cast.core.y,depth:60};
   return core;
 }
 const element=id==='elementalist';
 const focus=element?action.target.x:action.start.x+action.direction*175;
 const x=clamp(focus+cast.steerX,38,arena.width-38);
 const y=clamp((element?action.target.y:action.start.y)+cast.steerY,332,566);
 const radius=element?[253,208,186,163,332][beat]:[362,316,271,224,414][beat];
 return {x,y,radius:radius+(second?48:0),depth:final?151:119,dir,shape:'ellipse'};
}
export function awakeningContactKind(cast:AwakeningCast,point:Contact,p:ActorViewState,e:ActorViewState){
 const box=body(e);
 let dx=e.x-point.x,dy=e.y-point.y,r=point.radius;
 if(point.shape==='crossing'){
   const delta=p.x-cast.from.x;
   const t=delta?clamp((e.x-cast.from.x)/delta,0,1):1;
   dx=e.x-(cast.from.x+delta*t);
   dy=e.y-(cast.from.y+(p.y-cast.from.y)*t);
   r-=Math.abs(delta)*.5;
 }
 const lateral=Math.abs(dx)/(r+box.x),depth=Math.abs(dy)/(point.depth+box.y);
 if(point.shape==='strip'?lateral<=1&&depth<=1:lateral*lateral+depth*depth<=1)return 'strike';
 // Overlap belongs to the blade alone, so the same target cannot receive
 // two hits, even where the sword reaches the start of the wake.
 const wave=point.wave;
 if(wave&&(e.x-p.x)*point.dir>=0&&(e.x-wave.endX)*point.dir<=box.x&&
    Math.abs(dy)<=wave.depth+box.y&&e.z<=58+wave.depth)return 'wave';
 // Project onto the real two-dimensional path. In particular moving the
 // star in depth must not hit the two empty corners of its bounding box.
 const trace=point.trace;
 if(trace){
   const vx=trace.endX-point.x,vy=trace.endY-point.y;
   const u=clamp(((e.x-point.x)*vx+(e.y-point.y)*vy)/(vx*vx+vy*vy||1),0,1);
   const width=trace.depth*(cast.signature==='rift'?1-.55*u:1);
   const a=(e.x-point.x-vx*u)/(width+box.x),b=(e.y-point.y-vy*u)/(width+box.y);
   if(a*a+b*b<=1)return 'trace';
 }
 if(cast.beat===4&&cast.crossings.get(e.uid)===3)return 'seal';
}
