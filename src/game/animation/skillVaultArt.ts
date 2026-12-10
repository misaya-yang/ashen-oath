import {PROFESSIONS} from '../../data/professions';
import {combatBalance} from '../../data/combatBalance';
import type {ActorViewState, ProfessionId} from '../../shared/types';
import type {FrameModel} from './frameModel';
import registration from './discipline-frames.json';

// Each track is sampled on the action clock. Hit-stop holds the current cel.
// The first active cel owns the release socket, even for a multi-beat cast.
type Track = readonly [draw:number, release:number | readonly number[], settle:number];
interface Score {
  chain: readonly Track[];
  arts: readonly Track[];
  charge: Track;
  channel: readonly [number,number];
}
const scores: Record<ProfessionId,Score> = {
  paladin:{
    chain:[[7,0,7],[0,1,6],[7,2,0],[9,3,7],[1,4,0],[6,5,9]],
    arts:[[9,8,3],[6,9,0],[1,[10,4],7],[7,[11,2,11],5],[8,12,5],[6,13,0],[7,14,7],
      [14,[15,15,3,1,4,13,3,15,5,12],7]],
    charge:[6,9,5],channel:[7,6],
  },
  assassin:{
    chain:[[6,0,5],[5,2,7],[6,1,5],[7,3,6],[5,4,0]],
    arts:[[6,8,3],[12,9,6],[5,[10,4],6],[5,11,5],[6,[12,2,12],9],[7,13,0],[5,[14,4],6],
      [5,[15,8,12,9,14,4,10,8,15,9],6]],
    charge:[7,13,6],channel:[5,6],
  },
  guardian:{
    chain:[[5,0,7],[7,1,0],[5,2,7],[8,3,11]],
    arts:[[5,8,2],[4,9,5],[7,[10,1,10],3],[2,11,5],[7,[12,12,4,12],7],[6,13,13],[5,14,3],
      [4,[15,15,14,2,8,1,15,14,3,11],5]],
    charge:[5,1,3],channel:[4,5],
  },
  priest:{
    chain:[[5,0,7],[4,1,5],[0,2,7],[6,3,8]],
    arts:[[6,8,3],[7,9,1],[5,[10,10,4],7],[4,11,7],[6,12,8],[4,13,7],
      [5,[14,1,5,14,1,5,14,1,5,14],4],[6,[15,15,12,3,6,8,15,12,3,8],7]],
    charge:[6,8,3],channel:[7,6],
  },
  elementalist:{
    chain:[[6,1,0],[0,2,4],[6,3,7],[4,7,0]],
    arts:[[6,8,1],[4,9,0],[2,10,7],[6,11,7],[0,12,4],[4,13,1],[5,14,0],
      [6,[15,15,8,9,10,11,12,15,11,7],6]],
    charge:[6,13,1],channel:[0,6],
  },
};
interface Clip {
  draw:FrameModel;
  active:readonly FrameModel[];
  settle:FrameModel;
  detached:boolean;
}
const cast=new Map<string,Clip>();
const cells={} as Record<ProfessionId,FrameModel[]>;
const heavy={} as Record<ProfessionId,Clip>;
for(const job of Object.values(PROFESSIONS)){
  const id=job.id,score=scores[id];
  // Tuples register foot, visible pixel height, display height, hand and tip.
  // Register the actual silhouette rather than fitting every pose to a box:
  // raising an arm must not shrink the torso, nor a crouch enlarge the head.
  const frames=cells[id]=registration[id].map(([x,y,h,height,hx,hy,tx,ty],frame):FrameModel=>({
    key:'actor:discipline:'+id,frame,layout:[288,288,x,y,h],origin:[x,y],scale:height/h,
    facing:1,hand:[hx,hy],tip:[tx,ty],emit:[tx,ty],
  }));
  const clip=([lead,beats,end]:Track,detached=false):Clip=>({
    draw:frames[lead],active:(typeof beats==='number'?[beats]:beats).map(n=>frames[n]),settle:frames[end],detached,
  });
  job.chain.forEach((move,i)=>cast.set(move.id,clip(score.chain[i])));
  job.skills.forEach((move,i)=>cast.set(move.id,clip(score.arts[i],move.effect==='profession-shield')));
  heavy[id]=clip(score.charge);
  cast.set(id+'_charged',heavy[id]);
}

export function professionSocket(moveId:string):{x:number;z:number}|undefined {
  const frame=cast.get(moveId)?.active[0];
  if(!frame)return;
  return {x:(frame.emit[0]-frame.origin[0])*frame.scale,z:(frame.origin[1]-frame.emit[1])*frame.scale};
}

export function skillVaultFrame(actor:ActorViewState):FrameModel|undefined {
  const job=actor.profession,action=actor.action;
  if(!job||!action||actor.dead||actor.stagger>0||actor.pose==='hurt'||actor.pose==='knockdown')return;
  if(actor.pose==='charge'&&!actor.statuses.shieldAway){
    return cells[job][scores[job].channel[(actor.charge??0)<.35?0:1]];
  }
  const track=cast.get(action.id)??(actor.pose==='heavy'||action.kind==='beam'?heavy[job]:undefined);
  if(!track||actor.statuses.shieldAway>0&&!track.detached)return;
  if(action.awakeningTick!==undefined){
    const tick=action.awakeningTick,{beats,durationFrames}=combatBalance.awakening;
    if(tick<beats[0])return track.draw;
    if(tick>=durationFrames-7)return track.settle;
    // Pair a contact cel and a follow-through with each emitted volley,
    // including the final hit while the underlying action clock is frozen.
    let i=0;
    while(i+1<beats.length&&tick>=beats[i+1])i++;
    const until=beats[i+1]??durationFrames;
    return track.active[i*2+(tick-beats[i]>=(until-beats[i])*.5?1:0)];
  }
  if(action.phase==='startup')return track.draw;
  const elapsed=action.elapsed-action.startup;
  if(action.phase==='recovery'){
    return elapsed-action.active<Math.min(.048,action.recovery*.3)?track.active[track.active.length-1]:track.settle;
  }
  const beat=Math.floor(Math.max(0,elapsed)*track.active.length/Math.max(.001,action.active));
  return track.active[Math.min(beat,track.active.length-1)];
}
