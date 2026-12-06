import type {CombatEvent} from '../../shared/types';

export interface DamageNumberValue{
 targetId:string;
 moveId:string;
 amount:number;
 age:number;
}

const MERGE_WINDOW=.20;

/** Keep one readable running total for a repeated move on the same body. */
export function mergeableDamage<T extends DamageNumberValue>(values:readonly T[],event:CombatEvent):T|undefined{
 if(!event.targetId||!event.moveId||!(event.amount&&event.amount>0))return undefined;
 for(let i=values.length-1;i>=0;i--){
  const value=values[i];
  if(value.age<=MERGE_WINDOW&&value.targetId===event.targetId&&value.moveId===event.moveId)return value;
 }
 return undefined;
}
