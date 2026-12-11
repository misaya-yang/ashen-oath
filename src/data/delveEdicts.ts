import type {Expedition} from '../domain/types';
import type {EnemySpawn} from '../shared/types';
import {DELVE_BALANCE,type DelveRun} from './delves';

const isCarrierWave=(wave:number)=>wave>0&&wave%DELVE_BALANCE.endless.eliteEvery===0&&wave%DELVE_BALANCE.endless.bossEvery!==0;

/** A new endless run opts in; an in-flight older save keeps its encounter rules. */
export function isEdictWave(delve:DelveRun|undefined):boolean{
  return delve?.mode==='endless'&&delve.edict===1&&isCarrierWave(delve.wave);
}
export type Edict='strike'|'watch';
type Pending=Edict|'missed';
const base='vault.edict.';
const pending=(kind:Pending)=>base+'pending.'+kind;
const active=(kind:Edict)=>base+'active.'+kind;
const outcomes=['strike','watch','missed'] as const;
const styles=['strike','watch'] as const;

export function pendingEdict(run:Expedition):Pending|undefined{
  return isEdictWave(run.delve)?outcomes.find(kind=>run.events[pending(kind)]):undefined;
}
export function activeEdict(run:Expedition):Edict|undefined{
  const delve=run.delve;
  if(delve?.mode!=='endless'||delve.edict!==1||!isCarrierWave(delve.wave-1))return;
  return styles.find(kind=>run.events[active(kind)]);
}

/** Read only accepted ledger entries from this fixed simulation tick, never caller-supplied order.
 * Unpaid summons aren't rivals; reserve fighters are. A multi-KO cannot win via sort order. */
export function recordEdictBeat(run:Expedition,roster:readonly EnemySpawn[],credited:number):void{
  if(!isEdictWave(run.delve)||!credited||pendingEdict(run))return;
  const ledger=run.slain[run.room];
  const carrier=roster.find(s=>s.definition.elite);
  if(!carrier||!ledger)return;
  const previous=ledger.length-credited;
  if(ledger.indexOf(carrier.id,previous)<0)return;
  const outcome=credited===1&&previous===0?'strike':credited===1&&ledger.length===roster.length?'watch':'missed';
  run.events[pending(outcome)]=true;
}

/** Called only after a valid forward door. Clear both slots so the gift lasts one wave. */
export function crossEdictGate(run:Expedition):void{
  if(run.delve?.mode!=='endless'||run.delve.edict!==1)return;
  const earned=pendingEdict(run);
  for(const kind of styles)delete run.events[active(kind)];
  for(const kind of outcomes)delete run.events[pending(kind)];
  if(earned&&earned!=='missed')run.events[active(earned)]=true;
}
