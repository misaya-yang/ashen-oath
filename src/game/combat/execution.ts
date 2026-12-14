import {combatBalance} from '../../data/combatBalance';
import type {ActorViewState} from '../../shared/types';

export function executionOpening(enemy:ActorViewState):boolean{
  return !enemy.dead&&!(enemy.statuses.bossTransition>0)&&(enemy.boss||enemy.elite||enemy.tier==='elite')&&
    enemy.poise<=0&&enemy.statuses.bossCollapse>combatBalance.defense.execution.minimumWindow;
}

export function executionTarget(player:ActorViewState,enemies:readonly ActorViewState[]):ActorViewState|undefined{
  if(player.dead||player.z>=1)return;
  const {range,laneScale}=combatBalance.defense.execution;
  let selected:ActorViewState|undefined;
  let best:number=range;
  for(const enemy of enemies){
    if(!executionOpening(enemy))continue;
    const distance=Math.hypot(enemy.x-player.x,(enemy.y-player.y)*laneScale);
    if(distance<=best){best=distance;selected=enemy;}
  }
  return selected;
}
