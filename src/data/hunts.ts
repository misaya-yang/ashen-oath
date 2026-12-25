import {GEAR_SET_IDS,type GearSetId} from './gearConfig';
import type {Difficulty,EnemyAffix,EnemySpawn} from '../shared/types';

export const MAX_HUNT=6;
export const HUNTS={
 ashes:{title:'焚骨',captain:'葬火使',tell:'散开躲火种，击杀队长后离开余爆。',affixes:['snare_chain','cinder_martyr']},
 bond:{title:'连祷',captain:'缚誓使',tell:'先斩紫线另一端的护卫，打断束阵并震晕队长。',affixes:['tether_twin','aegis_aura']},
 iron:{title:'震甲',captain:'撞钟使',tell:'跳出锁脚重锤，半血时打断队长的蓄力重踏。',affixes:['rebound_shell','snare_chain']},
} as const satisfies Record<string,{title:string;captain:string;tell:string;affixes:readonly [EnemyAffix,EnemyAffix]}>;
export type HuntRule=keyof typeof HUNTS;
export type Hunt={tier:number;rule:HuntRule;set:GearSetId};
export function readHunt(raw:unknown):Hunt|undefined{
 if(!raw||typeof raw!=='object')return;
 const {tier,rule,set}=raw as Hunt;
 if(Number.isInteger(tier)&&tier>=1&&tier<=MAX_HUNT&&typeof rule==='string'&&Object.hasOwn(HUNTS,rule)&&GEAR_SET_IDS.includes(set))
   return {tier,rule,set};
}
export function unlockedTier(s:{vaultPatrolClears?:number;huntBest?:number}){
 return s.vaultPatrolClears?Math.min(MAX_HUNT,(s.huntBest??0)+1):0;
}
export const sealYield=(tier:number)=>1+Math.floor(tier/3);

// Change one non-paying reinforcement per wave, without creating another loot roll.
// In particular, the contract must not turn normal rewarded enemies into elite drops.
export function huntLeaders(spawns:EnemySpawn[],hunt:Pick<Hunt,'rule'|'tier'>,isReserve:(id:string)=>boolean){
 const job=HUNTS[hunt.rule],handled=new Set<number>();
 for(const foe of spawns){
  const d=foe.definition;
  if(!isReserve(foe.id)||handled.has(foe.pack)||d.elite||d.boss||d.reinforcement||d.moves.some(m=>m.detonation))continue;
  handled.add(foe.pack);
  foe.definition={...d,elite:true,command:hunt.rule,tier:'elite',name:job.captain+' · '+d.name,affixes:job.affixes,
   poise:Math.max(72,Math.round(d.poise*(2.1+.16*hunt.tier))),hp:Math.round(d.hp*3.7),scale:d.scale*1.09};
  foe.authoredMoves=true;
 }
}

export function fieldStrength(difficulty:Difficulty,level:number,tier:number){
 const hard=difficulty==='challenge',growth=Math.min(34,Math.max(0,level-1));
 const factor=hard?1.27:1.09;
 return {
   hp:factor*(1+growth*.107)*(1+tier*.32),
   damage:(hard?1.18:1.04)*(1+growth*.049)*(1+tier*.135),
   speed:1+(hard?.13:.06)+tier*.022,
 };
}

export const orders=Object.keys(HUNTS) as HuntRule[];
export const orderFlag=(rule:HuntRule)=>'vault.order.'+rule;
export function crownProgress(flags:Record<string,unknown>,hunt:Hunt,difficulty:Difficulty){
 const held=orders.filter(rule=>flags[orderFlag(rule)]===true);
 const earns=difficulty==='challenge'&&hunt.tier>=4&&!held.includes(hunt.rule);
 return {held,earns,completes:earns&&held.length===orders.length-1};
}
