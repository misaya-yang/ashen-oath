import type {ActorViewState,ZoneViewState} from '../shared/types';
import {combatBalance} from '../data/combatBalance';
import {awaitingBellTail,currentBellDanger} from '../game/vfx/bellWarning';

type ReadableBoss=Pick<ActorViewState,'phase'|'stagger'|'statuses'>&Partial<Pick<ActorViewState,'action'|'pose'|'definitionId'>>;
type BossCue='idle'|'transition'|'windup'|'danger'|'opening'|'approach'|'execute';
type Signal={kind:BossCue;text:string;parryHint?:string};

function baseSignal(boss:ReadableBoss,phaseTwo?:string):Signal {
 if(boss.statuses.bossTransition>0)return {kind:'transition',text:'誓相更迭 · '+(phaseTwo||'第二誓相')};
 if(boss.statuses.opening>0){
  const wall=boss.definitionId==='rootwarden'&&boss.pose==='knockdown'&&boss.action?.kind==='charge'&&boss.action.phase==='recovery';
  return {kind:'opening',text:wall?'撞墙跪地 · 可反击':'露出破绽 · 现在反击'};
 }
 // Brief phase pauses and recoil do not, by themselves, mean the stance broke.
 if(boss.statuses.breakGuard>0&&boss.stagger>0)return {kind:'opening',text:'架势崩解 · 抓住反击窗口'};
 if(boss.action?.phase==='startup')return {kind:'windup',text:boss.action.name+' · 起势'};
 return {kind:'idle',text:boss.phase===2?(phaseTwo||'第二誓相'):'第一誓相'};
}

export function bossReadout(boss:ReadableBoss,phaseTwo?:string){
 return baseSignal(boss,phaseTwo).text;
}

/** Choose text and styling together. An out-of-range broken stance must not
 * advertise an executable input; the simulation, not this view, owns eligibility. */
export function bossSignal(boss:ReadableBoss,opts:{
 phaseTwo?:string;collapse:boolean;inRange:boolean;executeHint:string;
 danger?:string|null;direction?:string|null;parryHint?:string;dodgeHint?:string;
}):Signal {
 if(opts.collapse)return opts.inRange?{kind:'execute',text:'架势崩解 · '+opts.executeHint}:
   {kind:'approach',text:'架势崩解 · 靠近首领可处决'};
 if(opts.danger)return {kind:'danger',text:opts.danger};
 const action=boss.action;
 if(action?.phase==='startup'&&action.unparryable&&opts.dodgeHint)
  return {kind:'danger',text:action.name+' · 危招 · '+opts.dodgeHint};
 if(opts.direction)return {kind:'windup',text:opts.direction};
 const signal=baseSignal(boss,opts.phaseTwo);
 if(signal.kind==='windup'&&action?.parryable===true&&!action.unparryable&&opts.parryHint)
  return {kind:'windup',text:action.name,parryHint:opts.parryHint};
 return signal;
}

export function bossWindowSeconds(boss:ReadableBoss,kind:BossCue):number {
 if(kind==='execute'||kind==='approach'){
  return Math.max(0,(boss.statuses.bossCollapse??0)-combatBalance.defense.execution.minimumWindow);
 }
 if(kind==='opening'){
  if(boss.statuses.opening>0)return boss.statuses.opening;
  if(boss.statuses.breakGuard>0&&boss.stagger>0)return Math.min(boss.statuses.breakGuard,boss.stagger);
 }
 return 0;
}

/** Text alternative to the real ground cue. Never predict an earned opening. */
export function bellDirectionReadout(boss:Pick<ActorViewState,'definitionId'|'uid'|'statuses'|'stagger'|'dead'>,
 zones:readonly ZoneViewState[]):string|null{
 if(boss.definitionId!=='bellsaint'||boss.dead||boss.statuses.opening>0||
    (boss.statuses.breakGuard>0&&boss.stagger>0))return null;
 const current=currentBellDanger(zones,boss.uid);
 if(current===undefined)return null;
 const z=zones.find(q=>q.id===current);
 if(!z?.bellRead||z.delay<=0)return null;
 if(awaitingBellTail(z))return '空拍 · 她还扣着钟舌';
 if(z.delay>1.25)return null;
 if(z.kind==='ritual-circle')return '内钟 · 离开钟心';
 if(z.kind!=='ritual-ring')return null;
 const name=z.radius===275?'尾钟':'外钟';
 return name+(z.bellRead.eligible?' · 贴近钟心争破绽':' · 避开钟环');
}

/** Match the two actually drawn tide tells, not a promise of a counter. */
export function tideDirectionReadout(boss:Pick<ActorViewState,'definitionId'|'uid'|'statuses'|'stagger'|'dead'>,
 zones:readonly ZoneViewState[]):string|null{
 if(boss.definitionId!=='tidalwidow'||boss.dead||boss.statuses.opening>0||
    (boss.statuses.breakGuard>0&&boss.stagger>0))return null;
 const own=zones.filter(z=>z.owner===boss.uid&&z.life>0);
 const lead=own.find(z=>z.tideCue==='lead');
 if(lead)return lead.delay>0&&lead.delay<=1.65?'潮印 · 先离开浪区':null;
 const eye=own.find(z=>z.tideCue==='eye');
 return eye&&eye.delay>0&&eye.delay<=1.65?'回到青眼中心 · 争取反击':null;
}
