import type {EnemySpawn} from '../../shared/types';
import {laneDistance} from './groundGeometry';

export const WAVE_REST_SECONDS=.40;
export const WAVE_ENTER_SECONDS=.28;

/** Presentation progress for an announced, not yet targetable reinforcement. */
export function arrivalProgress(nextIn:number):number{
 return Math.max(0,Math.min(1,1-nextIn/WAVE_REST_SECONDS));
}

export const wavePacks=(spawns:readonly EnemySpawn[])=>[...new Set(spawns.map(s=>s.pack))].sort((a,b)=>a-b);
const buffer=100;
const spread=45;

/** Move only feet that would land on the player; choose the nearest free
 * part of the same formation and hold it from the first visible warning. */
export function planArrivals(foes:readonly EnemySpawn[],hero:{x:number;y:number},width:number):EnemySpawn[]{
  const clear=foes.filter(foe=>laneDistance(foe,hero)>=buffer);
  const occupied:{x:number;y:number}[]=[...clear];
  return foes.map(foe=>{
    if(clear.includes(foe))return foe;
    let best:{x:number;y:number}|undefined,min=Infinity;
    for(const dx of [0,70,-70,126,-126,188,-188]){
      for(const dy of [0,44,-44,83,-83]){
        const x=Math.max(52,Math.min(width-52,foe.x+dx)),y=Math.max(360,Math.min(532,foe.y+dy));
        const p={x,y};
        if(laneDistance(p,hero)<buffer||occupied.some(q=>laneDistance(p,q)<spread))continue;
        const cost=laneDistance(p,foe);
        if(cost<min){best=p;min=cost;}
      }
    }
    const ready=best?{...foe,...best}:foe;occupied.push(ready);return ready;
  });
}
