import type {UiState} from '../game/Runtime';
import type {CombatSnapshot} from '../shared/types';
import './class-follow.css';

/** Match the active input surface. A paused or departing arena may retain its final snapshot. */
export function liveFollowCombat(view:UiState){
 const b=view.combat;
 return view.screen==='play'&&(view.scene==='Training'||view.scene==='Dungeon')&&view.focused&&
  !view.panels.length&&!view.message&&!view.transfer&&view.prologueStep===undefined&&b&&!b.complete&&!b.player.dead&&!b.bossTransition?b:undefined;
}

/** The ledger contains payable actions, not guessed buttons or timestamps invented by React. */
export function followReady(b:CombatSnapshot|undefined,id?:string):boolean{
 return !!id&&!!b?.activeFollowSkillIds?.includes(id)&&(b.activeFollowRemainingMs?.[id]??0)>0;
}
export function activeConfirmation(b:CombatSnapshot|undefined){
 const receipt=b?.followConfirmation;
 return receipt&&b&&receipt.until>b.time?receipt:undefined;
}

export function FollowRim(){
 return <svg className="class-follow-rim" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" aria-hidden="true" focusable="false">
  <rect x="3" y="3" width="94" height="94" rx="7" stroke="#3f2b11" strokeWidth="4" vectorEffect="non-scaling-stroke"/>
  <rect x="3" y="3" width="94" height="94" rx="7" stroke="#eabe64" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/>
  <rect className="follow-edge-light" x="3" y="3" width="94" height="94" rx="7" pathLength="100" stroke="#fff7c2" strokeWidth="2.5" strokeDasharray="13 11 2 24" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
 </svg>;
}

export function FollowConfirmation({receipt,soft}:{receipt:CombatSnapshot['followConfirmation'];soft?:boolean}){
 return receipt?<span key={receipt.id} className="class-follow-confirm" data-follow-id={receipt.id} data-soft={soft||undefined} role="status" aria-atomic="true">
  <i aria-hidden="true">◆</i> 连携 · {receipt.name}
 </span>:null;
}
