import {PROFESSIONS, professionChargeProfiles, professionMovementArts} from '../../data/professions';
import {isBodyArt} from '../../data/advancedArts';
import {lessonSource} from '../../data/lessons';
import {bloodMoonMove, combatBalance} from '../../data/combatBalance';
import type {ActorViewState, ProfessionId} from '../../shared/types';
import type {FrameModel} from './frameModel';
import registration from './discipline-frames.json';

// Each track is sampled on the action clock. Hit-stop holds the current cel.
// The first active cel owns the release socket, even for a multi-beat cast.
type Track = readonly [draw:number, release:number | readonly number[], settle:number];
type ChainTrack = readonly [draw:number, contact:number, follow:number, settle:number, load?:number];
interface Score {
  chain: readonly ChainTrack[];
  arts: readonly Track[];
  charge: Track;
  channel: readonly [number,number];
}
const scores: Record<ProfessionId,Score> = {
  paladin:{
    // Short cut, cross-body reverse, low thrust, rising cut, wheel, downstroke.
    chain:[[7,0,9,7],[1,10,13,6],[7,2,10,0],[9,3,14,7],[1,4,10,0],[14,5,9,7,6]],
    arts:[[9,8,3],[6,9,0],[1,[10,4],7],[7,[11,2,11],5],[8,12,5],[6,[13,15],0],[7,14,7],
      [14,[15,15,3,1,4,13,3,15,5,12],7]],
    charge:[6,9,5],channel:[7,6],
  },
  assassin:{
    // Low slash, double jab, rising reverse, split sweep, knee-up finish.
    chain:[[6,0,7,5],[5,2,9,6],[6,1,0,7],[7,4,0,5],[5,3,7,0]],
    arts:[[6,8,3],[12,9,6],[5,[10,4],6],[5,11,5],[6,[12,2,12],9],[7,13,0],[5,[14,4],6],
      [5,[15,8,12,9,14,4,10,8,15,9],6]],
    charge:[7,13,6],channel:[5,6],
  },
  guardian:{
    // Shield straight ahead, across the body, up into the target, down to the floor.
    chain:[[0,1,10,5],[4,12,7,0],[5,2,8,0],[14,3,11,5,8]],
    arts:[[5,8,2],[4,9,5],[7,[10,1,10],3],[2,11,5],[7,[4,12,4],7],[6,13,13],[5,14,3],
      [4,[15,15,14,2,8,1,15,14,3,11],5]],
    charge:[5,14,3],channel:[4,5],
  },
  priest:{
    // Circle the censer, pull it back low, lift from the knees, then drive down.
    chain:[[4,14,0,7,0],[7,0,1,4,7],[0,2,11,7,1],[6,3,8,0,15]],
    arts:[[6,8,3],[7,9,1],[5,[10,10,4],7],[4,11,7],[6,12,8],[4,13,7],
      [7,[5,14,1,5,14,1,5,14,1,5],4],[6,[15,15,12,3,6,8,15,12,3,8],7]],
    charge:[6,8,3],channel:[7,6],
  },
  elementalist:{
    // Palm spark, two-finger frost, high lightning release, open-hand star.
    chain:[[6,0,8,4],[0,2,0,4],[4,3,2,0],[6,7,5,0]],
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
  normal?:true;
  load?:FrameModel;
}
// Shared combat actions still wield the selected profession's gear.
// Keep the raised shield and overhead hammer through their own windups.
const commonTracks:Record<ProfessionId,Readonly<Record<string,Track>>>={
  paladin:{
    sword_lunge:[7,2,11],air_1:[7,4,0],air_2:[0,1,7],air_3:[8,12,5],
    riposte:[9,13,7],boss_execute:[6,5,14],[bloodMoonMove.id]:[14,[15,5],7],
  },
  assassin:{
    sword_lunge:[12,2,9],air_1:[6,0,3],air_2:[5,1,7],air_3:[8,9,6],
    riposte:[5,2,6],boss_execute:[12,9,4],[bloodMoonMove.id]:[5,[15,14],6],
  },
  guardian:{
    sword_lunge:[7,10,1],air_1:[5,1,0],air_2:[7,2,5],air_3:[2,11,3],
    riposte:[4,8,5],boss_execute:[14,11,3],[bloodMoonMove.id]:[4,[15,11],5],
  },
  priest:{
    sword_lunge:[7,10,1],air_1:[7,2,0],air_2:[4,14,5],air_3:[12,8,3],
    riposte:[6,3,7],boss_execute:[12,8,3],[bloodMoonMove.id]:[15,[12,8],7],
  },
  elementalist:{
    mage_riposte:[6,13,7],boss_execute:[9,10,1],[bloodMoonMove.id]:[10,[15,12],6],
  },
};
const cast=new Map<string,Clip>();
const commonCasts=new Map<string,Clip>();
const cells={} as Record<ProfessionId,FrameModel[]>;
const heavy={} as Record<ProfessionId,Clip>;
const contactArt=new Map<string,{lead:ReturnType<typeof contactSockets>;head:ReturnType<typeof contactSockets>;follow:ReturnType<typeof contactSockets>} >();
export const disciplineFollowFrame=.52;
export const priestHammerDropContact=.34;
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
  job.chain.forEach((move,i)=>{
    const [draw,contact,follow,settle,load]=score.chain[i];
    cast.set(move.id,{...clip([draw,[contact,follow],settle]),normal:true,load:load===undefined?undefined:frames[load]});
    contactArt.set(move.id,{lead:contactSockets(frames[move.id==='priest_normal_4'?load??draw:draw]),head:contactSockets(frames[contact]),follow:contactSockets(frames[follow])});
  });
  job.skills.forEach((move,i)=>cast.set(move.id,clip(score.arts[i],move.effect==='profession-shield')));
  for(const [move,track] of Object.entries(commonTracks[id]))commonCasts.set(id+'/'+move,clip(track));
  heavy[id]=clip(score.charge);
  if(id!=='elementalist'){
    const path=professionMovementArts[id];
    for(const [move,index] of [[id+'_run_1',path.run.normal],...path.air.map(({normal},i)=>[id+'_air_'+(i+1),normal] as const)] as const){
      const [draw,touch,follow,settle,load]=score.chain[index];
      cast.set(move,{...clip([draw,[touch,follow],settle]),normal:true,load:load===undefined?undefined:frames[load]});
      contactArt.set(move,{lead:contactSockets(frames[draw]),head:contactSockets(frames[touch]),follow:contactSockets(frames[follow])});
    }
  }
  if(id==='elementalist')cast.set('elementalist_prism',heavy[id]);
  cast.set(id+'_charged',id==='priest'?clip([score.chain[3][0],score.chain[3][1],score.chain[3][3]]):heavy[id]);
  const profile=professionChargeProfiles[id];
  if('short' in profile){
    const i={paladin:2,assassin:1,guardian:0,priest:3,elementalist:0}[id];
    const [draw,touch,follow,settle,load]=score.chain[i];
    const track:Clip={...clip([draw,[touch,follow],settle]),normal:true,load:load===undefined?undefined:frames[load]};
    cast.set(profile.short.id,track);
    contactArt.set(profile.short.id,{lead:contactSockets(frames[draw]),head:contactSockets(frames[touch]),follow:contactSockets(frames[follow])});
  }
  // Each pair is a contact and recovery cel. Borrow the discipline's registered
  // sockets so a flurry re-cocks between hits and a throw follows its victim.
  const blows=score.chain.flatMap(([,strike,follow])=>[strike,follow]);
  const [draw,,end]=score.charge;
  cast.set(id+'_ult2',clip([draw,blows.slice(0,8).concat(blows.slice(-2)),end]));

}

export function professionContactFrames(moveId:string){
  return contactArt.get(lessonSource(moveId));
}
function contactSockets(f:FrameModel){
  return {handX:(f.hand[0]-f.origin[0])*f.scale,handZ:(f.origin[1]-f.hand[1])*f.scale,
    tipX:(f.tip[0]-f.origin[0])*f.scale,tipZ:(f.origin[1]-f.tip[1])*f.scale};
}

export function professionSocket(moveId:string):{x:number;z:number}|undefined {
  moveId=lessonSource(moveId);
  // Independent emitters for the three-lane advanced salvo and held rail.
  // Redrawing the regular fire seed must not shift either combat ray.
  const frame=moveId==='elementalist_adv_3'?cells.elementalist[1]:
    moveId==='elementalist_adv_1'?cells.elementalist[0]:cast.get(moveId)?.active[0];
  if(!frame)return;
  return {x:(frame.emit[0]-frame.origin[0])*frame.scale,z:(frame.origin[1]-frame.emit[1])*frame.scale};
}

export function skillVaultFrame(actor:ActorViewState):FrameModel|undefined {
  const job=actor.profession,action=actor.action;
  if(!job||!action||actor.dead||actor.stagger>0||actor.pose==='hurt'||actor.pose==='knockdown')return;
  if(actor.pose==='charge'&&!actor.statuses.shieldAway){
    if(job==='elementalist')return cells[job][(actor.charge??0)<.4?6:(actor.charge??0)<.96?10:15];
    if(action.kind==='hold-release'&&job==='priest')return cells[job][[5,14,1,7][Math.floor(action.elapsed*13)%4]];
    return cells[job][scores[job].channel[(actor.charge??0)<.35?0:1]];
  }
  // A short follow-up dash or a held lesson may use an ordinary skill's art.
  // Its timing still belongs to the live action and each confirmed beat.
  if(isBodyArt(action.kind)&&!(actor.statuses.shieldAway>0)){
    const poses=scores[job],frames=cells[job],t=action.elapsed;
    if(job==='elementalist'){
      if(action.kind==='body-flurry'){
        const beat=(actor.statuses.swingIndex??0)%3;
        // The salvo publishes its first release one simulation tick before
        // the generic active phase. Use the same emitting cel as the shot,
        // then open the arm into its element-specific follow-through.
        if(actor.statuses.bodyBeat>.05)return frames[0];
        return frames[t<.05?6:actor.statuses.bodyBeat>0?8+beat:1+beat];
      }
      if(action.kind==='body-grab')return frames[t<.09?6:t<.28?12:t<.38?15:9];
      if(action.kind==='steerable-chain')return frames[t<.15?14:5];
      if(action.kind==='hold-release')return frames[action.phase==='recovery'?6:action.elapsed>=.20&&actor.charge===0?1:13];
    }
    if(action.kind==='body-grab'){
      const [,strike,carry]=poses.chain[0];
      return t<.13?frames[strike]:t<.25?frames[carry]:t<.34?heavy[job].draw:heavy[job].active[0];
    }
    if(action.kind==='air-plunge-combo')return actor.z>0?heavy[job].draw:t<.53?heavy[job].active[0]:heavy[job].settle;
    if(action.kind==='stance-counter')return actor.statuses.counterFlash>0?heavy[job].active[0]:frames[poses.channel[0]];
    if(action.kind==='steerable-chain'){
      const track=poses.chain[(actor.statuses.swingIndex??0)%poses.chain.length];
      return frames[track[t<.11?1:2]];
    }
    if(action.kind==='body-flurry'){
      const beat=actor.statuses.swingIndex??0,track=poses.chain[beat%poses.chain.length];
      return t<.05?frames[track[0]]:frames[track[actor.statuses.bodyBeat>0?1:2]];
    }
    if(action.kind==='hold-release')return action.phase==='recovery'?heavy[job].settle:heavy[job].active[0];
  }
  const source=lessonSource(action.id);
  // A grounded adaptation of a plunge still needs a raised weapon and a
  // planted follow-through when it no longer takes the airborne branch.
  const track=cast.get(source)??commonCasts.get(job+'/'+source)??
    (actor.pose==='heavy'||action.kind==='beam'||source.startsWith(job+'_adv_')?heavy[job]:undefined);
  if(!track||actor.statuses.shieldAway>0&&!track.detached||action.shieldStroke==='fist')return;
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
  if(track.normal){
    const sinceContact=action.elapsed-action.startup;
    if(action.phase==='startup'&&sinceContact<-.000001){
      // Give the loaded windup the last three simulation frames. Longer
      // finishers have enough time to show the preceding lift as well.
      return track.load&&sinceContact>=-3/60?track.load:track.draw;
    }
    // The first active frame is the authored contact (and cast emitter).
    // The outgoing cel is visible before a light-to-light link can open.
    if(action.phase!=='recovery'){
      const u=sinceContact/Math.max(.001,action.active);
      if(job==='priest'&&action.id==='priest_normal_4'&&u<priestHammerDropContact)return track.load??track.draw;
      if(job==='priest'&&action.id==='priest_normal_4')return u<.73?track.active[0]:track.active[1];
      return u<disciplineFollowFrame?track.active[0]:track.active[1];
    }
    return sinceContact-action.active<.034?track.active[1]:track.settle;
  }
  if(action.phase==='startup')return track.draw;
  const elapsed=action.elapsed-action.startup;
  if(action.phase==='recovery'){
    return elapsed-action.active<Math.min(.048,action.recovery*.3)?track.active[track.active.length-1]:track.settle;
  }
  const beat=Math.floor(Math.max(0,elapsed)*track.active.length/Math.max(.001,action.active));
  return track.active[Math.min(beat,track.active.length-1)];
}
