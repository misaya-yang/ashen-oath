import {combatBalance} from '../../data/combatBalance';
import type {ActorViewState} from '../../shared/types';
import type {Hit} from './model';

const rules=combatBalance.buildup;
const elements=['fire','frost','lightning'] as const;
type ElementId=typeof elements[number];
function threshold(target:ActorViewState,element:ElementId){
  const base=target.boss?rules.threshold.boss:target.elite||target.tier==='elite'?rules.threshold.elite:rules.threshold.grunt;
  return base*(target.statuses[element+'Resist']>0?rules.multiplier:1);
}

/** Quantities live on their target. A proc cannot recursively build or shatter itself. */
export function inflict(target:ActorViewState,h:Hit,skill:boolean){
  const element=h.element==='ice'?'frost':h.element;
  if(element!=='fire'&&element!=='frost'&&element!=='lightning')return;
  const s=target.statuses,key=element+'Stacks',max=threshold(target,element);
  const stacks=(s[key]||0)+(h.heavy?rules.heavy:skill?rules.skill:rules.light);
  s[key]=stacks>=max?0:stacks;
  s[element+'Buildup']=s[key]/max;
  if(stacks<max)return;
  s[element+'Resist']=rules.resist;
  if(element==='fire'){
    // Refresh the duration without postponing an already scheduled tick.
    if(!(s.ignited>0))s.igniteNext=rules.fire.tick;
    s.ignited=rules.fire.duration;
  }else if(element==='frost'){
    s.frozen=target.boss?rules.frost.bossDuration:rules.frost.duration;
    target.vx=target.vy=0;
  }else s.shocked=rules.lightning.duration;
  return element;
}

/** Return one true damage pulse. The fixed step is much shorter than a tick interval. */
export function advanceBuildup(target:ActorViewState,dt:number):boolean {
  const s=target.statuses;
  const cool=(key:string)=>{
    const next=s[key]-dt;
    s[key]=next<1e-7?0:next;
  };
  for(const element of elements){
    const key=element+'Resist';
    if(!(s[key]>0))continue;
    cool(key);
    if(!s[key]&&s[element+'Stacks']>0){
      // The increased threshold expires without an otherwise unearned proc.
      s[element+'Buildup']=Math.min(1,s[element+'Stacks']/threshold(target,element));
    }
  }
  if(s.shocked>0)cool('shocked');
  if(s.shockDelay>0)cool('shockDelay');
  if(s.frozen>0)cool('frozen');
  if(!(s.ignited>0))return false;
  cool('ignited');
  // A partial status (e.g. after a transferred debuff) cannot turn
  // undefined - dt into a true damage pulse on every simulation tick.
  if(!Number.isFinite(s.igniteNext))s.igniteNext=rules.fire.tick;
  s.igniteNext-=dt;
  if(s.igniteNext>1e-7)return false;
  s.igniteNext+=rules.fire.tick;
  return true;
}
