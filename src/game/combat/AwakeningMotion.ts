import {combatBalance} from '../../data/combatBalance';
import type {ClassId,ProfessionId} from '../../shared/types';
import type {Action,Arena} from './model';
import {clamp} from './motions';

// Signed travel and lift at the windup, five strike frames, and recovery.
// The attack's original point and facing stay fixed for all damage queries.
type Track={stride:number[];lift:number[]};
const tracks:Record<ClassId|ProfessionId,Track>={
 swordsman:{stride:[-16,58,103,155,119,76,76],lift:[0,0,39,81,116,0,0]},
 paladin:{stride:[-9,42,73,105,93,115,115],lift:[0,0,25,65,119,0,0]},
 assassin:{stride:[-22,89,231,5,248,78,78],lift:[0,9,33,5,46,0,0]},
 guardian:{stride:[-12,41,92,149,210,244,244],lift:[0,0,0,0,20,0,0]},
 priest:{stride:[-15,31,22,69,83,103,103],lift:[0,0,15,0,99,0,0]},
 mage:{stride:[-12,-27,-19,-10,1,20,20],lift:[0,23,52,83,115,0,0]},
 elementalist:{stride:[-7,-23,-8,-35,-17,16,16],lift:[0,40,78,68,115,0,0]},
};
const at=[0,17,...combatBalance.awakening.beats,combatBalance.awakening.durationFrames];
export function awakeningMotion(arena:Arena,action:Action,tick:number,second:boolean){
 const p=arena.player,id=p.profession??p.classId!;
 const {stride,lift}=tracks[id],d=action.direction;
 const i=at.findIndex(end=>end>=tick)-1;
 if(i<0)return;
 const from=at[i],to=at[i+1],u=clamp((tick-from)/(to-from),0,1);
 const drive=u*u*(3-2*u);
 const gain=second?1.22:1;
 const start=i?stride[i-1]:0,z0=i?lift[i-1]*gain:action.start.z,z1=lift[i]*gain;
 // Accelerate down into the floor, without an extra gravity step during the pause.
 const air=z1<z0?u*u:1-(1-u)**2;
 const nextZ=z0+(z1-z0)*air;
 p.vz=nextZ>0?(nextZ-p.z)*60:0;
 p.z=nextZ;
 let x=clamp(action.start.x+d*gain*(start+(stride[i]-start)*drive),42,arena.width-42);
 if(id!=='assassin'&&x*d>p.x*d){
   for(const e of arena.enemies){
     const gap=(e.x-p.x)*d;
     if(e.dead||gap<0||Math.abs(e.y-p.y)>45||e.z>90)continue;
     if(e.boss||e.statuses.anchor>0||id!=='guardian'){
       x=p.x+d*Math.min((x-p.x)*d,Math.max(0,gap-(e.boss?63:39)));
     }
   }
 }
 // Don't snap back when a planted step had to stop at a nearer body.
 const maxStep=Math.max(1,Math.abs(stride[i]-start)*gain*1.6/(to-from));
 p.x=clamp(p.x+clamp(x-p.x,-maxStep,maxStep),42,arena.width-42);
 p.dir=id==='assassin'&&(p.x-action.start.x)*d>151?(d===1?-1:1):d;
 if(p.action)p.action.dir=p.dir;
 if(tick===at[6]){p.statuses.bodySlam=.14;p.statuses.land=.105;}
}
