import type {ActorViewState,AIIntent,CompanyBeat,CompanyPose} from '../../shared/types';
import {foot,type Arena} from '../combat/model';
export const companySeconds:Readonly<Record<CompanyBeat,number>>={cover:.4,yield:.245,'bow-loose':.33,'bow-wing':.33};
/** Only a director-owned committed zone/step can create a cue. Same cast may be chosen for forty ticks. */
export function signalCompanyStep(arena:Arena,a:ActorViewState,choice:AIIntent,now:number,seen:WeakMap<ActorViewState,string>){
  const signal=choice.company;
  if(!signal){delete a.companyCue;return;}
  const key=signal.beat+':'+(signal.owner??'')+':'+signal.key;
  if(seen.get(a)===key)return;
  seen.set(a,key);
  const cover=choice.state==='护锋'?arena.enemies.find(e=>e.uid===signal.owner)?.action:null;
  const duration=cover?cover.startup-cover.elapsed:companySeconds[signal.beat];
  a.companyCue={...signal,start:now,age:0,duration,stepX:choice.x,stepY:choice.y};
  arena.emit('action',{...foot(a),actorId:a.uid,targetId:signal.owner,moveId:'company-'+signal.beat,kind:'company-cue',phase:'signal',dir:a.dir,duration,
    data:{order:signal.key,stepX:choice.x,stepY:choice.y}});
}
/** Screen-only foot lift. Never changes world-plane feet, rig hitboxes, time-to-attack or move velocity. */
export function yieldHop(cue:CompanyPose|undefined,now:number){
  if(cue?.beat!=='yield')return;
  const t=(now-cue.start)/cue.duration;if(t<=0||t>=1)return;
  const wave=Math.sin(Math.PI*t),sign=cue.stepX||cue.stepY;
  return {lift:wave*9,lean:sign*wave*.072,compress:Math.sin(t*Math.PI*2)*.035};
}
