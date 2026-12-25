import type {CombatEvent} from '../../shared/types';

export interface DamageNumberValue{
 targetId:string;
 moveId:string;
 amount:number;
 age:number;
 tone?:DamageTone;
}

const MERGE_WINDOW=.20;

export type DamageTone='normal'|'blocked'|'break'|'counter'|'critical'|'execution';
const styles={
 normal:   {size:25*.70,color:0xd7d2c7,alpha:.85,overshoot:.12},
 blocked:  {size:19*.70,color:0xa5b4bf,alpha:.85,overshoot:.10},
 break:    {size:36,color:0xffad73,alpha:1,overshoot:.48},
 counter:  {size:28,color:0xffb57e,alpha:1,overshoot:.42},
 critical: {size:33,color:0xffdf83,alpha:1,overshoot:.48},
 execution:{size:38,color:0xffdec0,alpha:1,overshoot:.54},
} as const;

export function damageTone(hit:CombatEvent):DamageTone{
 const data=hit.data;
 if(hit.moveId==='boss_execute')return 'execution';
 if(data?.earnedBreak||data?.impact==='break'||data?.feel==='break')return 'break';
 if(data?.blocked)return 'blocked';
 if(data?.crit)return 'critical';
 if(data?.counterHit||data?.opening||data?.riposte||hit.moveId==='riposte'||hit.moveId==='mage_riposte')return 'counter';
 return 'normal';
}
export const damageStyle=(tone:DamageTone)=>styles[tone];
export function damageCaption(tone:DamageTone,amount:number){
 return tone==='blocked'?`格挡 ${amount}`:tone==='critical'?`✦${amount}!`:tone==='normal'?String(amount):`${amount}!`;
}

/** Only like-for-like hits can share a total; an ordinary follow-up cannot overwrite a crit. */
export function mergeableDamage<T extends DamageNumberValue>(values:readonly T[],event:CombatEvent):T|undefined{
 if(!event.targetId||!event.moveId||!(event.amount&&event.amount>0))return undefined;
 for(let i=values.length-1;i>=0;i--){
  const value=values[i];
  if(value.age<=MERGE_WINDOW&&value.targetId===event.targetId&&value.moveId===event.moveId&&
     (value.tone===undefined||value.tone===damageTone(event)))return value;
 }
 return undefined;
}
