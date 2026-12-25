import {PROFESSION_RULES} from '../../data/professions';
import type {ActorViewState,CombatCheckpoint} from '../../shared/types';

const rule=PROFESSION_RULES.guardDiscipline;
// Store the original issuer on the first grant. A weaker second effect may not
// turn a short personal shell into a six-second party reward across a reload.
const issuers=['skill','support','trigger'] as const;
type Issuer=typeof issuers[number];
export const wardLimit=(p:ActorViewState)=>p.maxHp*rule.maxHealth;
export function grantWard(p:ActorViewState,requested:number,duration:number,issuer:Issuer='skill'){
 const s=p.statuses;if(s.guardBroken>0||p.dead||!(requested>0&&duration>0))return;
 const face=Math.min(wardLimit(p),requested),window=s.wardWindow||s.wardTime||0;
 if(window<=0){
  s.wardSource=issuers.indexOf(issuer)+1;s.ward=s.wardIssued=face;s.wardWindow=s.wardTime=duration;return;
 }
 // One shared shell. A stronger grant can add only the face-value difference;
 // a pulse never buys a fresh timer, nor restores damage the old shell already absorbed.
 const balance=Math.min(wardLimit(p),Math.max(0,s.ward||0));
 const issued=Math.max(s.wardIssued||0,balance);
 s.ward=Math.min(wardLimit(p),balance+Math.max(0,face-issued));
 s.wardIssued=Math.max(issued,face);s.wardWindow=window;
 if(s.ward>0)s.wardTime=window;
}
export function clipWard(p:ActorViewState){
 const s=p.statuses;if(s.ward>0)s.ward=Math.min(s.ward,wardLimit(p));
 if(s.wardIssued>0)s.wardIssued=Math.min(s.wardIssued,wardLimit(p));
}
export function guardLedger(p:ActorViewState):CombatCheckpoint['guardLedger']{
 const s=p.statuses;if(p.dead||!(s.wardWindow>0||s.guardPressure>0||s.guardBroken>0))return;
 const issuer=issuers[s.wardSource-1];
 return {...(issuer&&s.wardWindow>0?{issuer}:{}),face:s.wardWindow>0?s.wardIssued:0,window:s.wardWindow||0,chain:s.guardPressure>0?s.guardChain||0:0,
  pressure:s.guardPressure||0,broken:s.guardBroken||0,regen:s.staminaDelay||0};
}
export function restoreGuard(p:ActorViewState,l:CombatCheckpoint['guardLedger']){
 const s=p.statuses;if(p.dead)return;
 if(!l){if(s.ward>0){s.wardSource=1;s.wardIssued=wardLimit(p);s.wardWindow=s.wardTime;}return;}
 const bound=(n:number,max:number)=>Number.isFinite(n)?Math.max(0,Math.min(max,n)):0;
 s.wardSource=l.issuer?issuers.indexOf(l.issuer)+1:0;
 s.wardWindow=bound(l.window,rule.longestShell);s.wardIssued=bound(l.face,wardLimit(p));
 if(s.ward>0){s.wardWindow=Math.max(s.wardWindow,s.wardTime||0);s.wardIssued=Math.max(s.wardIssued,s.ward);}
 s.guardPressure=bound(l.pressure,rule.chainWindow);s.guardChain=Math.floor(bound(l.chain,rule.chainLimit));
 s.guardBroken=bound(l.broken,rule.breakSeconds);s.staminaDelay=bound(l.regen,rule.regenDelay);
 if(s.guardBroken>0){s.ward=s.wardTime=0;p.stagger=s.guardBroken;p.pose='hurt';}
}
