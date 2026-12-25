import type {ActorViewState,BossPhaseView} from '../../shared/types';

export const OATH_SHIFT_SECONDS=1.5;
const IMPACT=.35,RELEASE=1.10,EPS=1e-9;
const smooth=(v:number)=>{const t=Math.min(1,Math.max(0,v));return t*t*(3-2*t);};
const clockScale=(t:number)=>.25+.30*smooth((t-IMPACT)/.30)+.45*smooth((t-RELEASE)/(OATH_SHIFT_SECONDS-RELEASE));

// Closed-form integral of the two smooth ramps, shared by physical advancement
// and hazard forecasting. Different fixed/render partitions give the same world horizon.
function rampArea(t:number,start:number,length:number){
 const u=(t-start)/length;
 if(u<=0)return 0;if(u>=1)return t-start-length*.5;
 return length*u*u*u*(1-u*.5);
}
const worldAt=(t:number)=>.25*t+.30*rampArea(t,IMPACT,.30)+.45*rampArea(t,RELEASE,OATH_SHIFT_SECONDS-RELEASE);
const WORLD_TOTAL=worldAt(OATH_SHIFT_SECONDS);

// The normal fixed-step clock slows down; the director's clock never does.
// One mutable view per actual phase, no per-frame allocations on either path.
export class BossPhaseShift{
 readonly view:BossPhaseView;
 constructor(readonly boss:ActorViewState){
  this.view={actorId:boss.uid,bossId:boss.definitionId,elapsed:0,stage:'draw',scale:.25,zoom:1,focus:0,remainingProtectedWorld:WORLD_TOTAL};
 }
 advance(seconds:number){
  const p=this.view,previous=p.elapsed,next=Math.min(OATH_SHIFT_SECONDS,previous+seconds);
  p.elapsed=next+EPS>=OATH_SHIFT_SECONDS?OATH_SHIFT_SECONDS:next+EPS>=RELEASE&&next<RELEASE?RELEASE:next+EPS>=IMPACT&&next<IMPACT?IMPACT:next;
  p.stage=p.elapsed>=RELEASE?'return':p.elapsed>=IMPACT?'break':'draw';
  p.scale=clockScale(p.elapsed);
  p.focus=smooth(p.elapsed/IMPACT)*(1-smooth((p.elapsed-RELEASE)/(OATH_SHIFT_SECONDS-RELEASE)));
  p.zoom=1+.12*p.focus;
  this.boss.statuses.bossTransition=OATH_SHIFT_SECONDS-p.elapsed;
  const world=worldAt(p.elapsed);p.remainingProtectedWorld=WORLD_TOTAL-world;
  return world-worldAt(previous);
 }
}
