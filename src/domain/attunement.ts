import type {GearSetId} from '../data/gearConfig';
import {GEAR_STAT_KEYS,GEAR_SUBSTAT_RANGE,type GearStats} from '../data/gearConfig';
import {findUniqueEffect} from '../data/gearEffects';
import type {GearItem} from './gear';
export const setNameplate:Record<GearSetId,{title:string;hint:string}>={
 hearth:{title:'炉火连锋',hint:'普攻三次蓄火，下一招技能附加破势和灼烧。'},
 vigil:{title:'回钟护壁',hint:'精准防御或闪避后，下一击叠起短时护盾。'},
 gale:{title:'掠风回步',hint:'闪避后出手命中，返还闪避冷却和气力。'},
 reliquary:{title:'击节',hint:'先以普攻敲印，再以重击或技能击穿架势。'},
 astral:{title:'交星',hint:'交替两种属性命中，缩短非觉醒冷却并回蓝。'},
 breaker:{title:'穷追',hint:'背击或破招后，下一次暴击或重击获得追伤。'},
};


export type Temper={kind:'refine';from:keyof GearStats;to:keyof GearStats}|{kind:'ascend';effect:string};
export function temperPlan(it:GearItem,choice:Temper,codex:readonly string[]){
 if(it.locked||!['epic','mythic'].includes(it.rarity))return;
 if(choice.kind==='refine'){
   const {from,to}=choice;
   if(!GEAR_STAT_KEYS.includes(from)||!GEAR_STAT_KEYS.includes(to)||!it.affixes?.[from]||
     from!==to&&it.affixes[to])return;
   const value=Math.round(GEAR_SUBSTAT_RANGE[to][1]*(it.rarity==='mythic'?1.35:1.18)*10)/10;
   if(from===to&&(it.affixes[from]??0)>=value)return;
   const affixes={...it.affixes};delete affixes[from];affixes[to]=value;
   return {item:{...it,affixes},seals:2,iron:12,dust:6,cores:1,runes:360};
 }
 if(choice.kind!=='ascend'||it.level<4||!findUniqueEffect(choice.effect)||!codex.includes('u:'+choice.effect)||
    it.rarity==='mythic'&&it.uniqueEffectId===choice.effect)return;
 const affixes={...it.affixes};
 // Retain every paid affix on the original object. The fourth line is
 // visible in the quotation before committing the irreversible upgrade.
 if(it.rarity==='epic'){
   const extra=GEAR_STAT_KEYS.find(key=>!affixes[key]);
   if(!extra||Object.keys(affixes).length!==3)return;
   affixes[extra]=Math.round(GEAR_SUBSTAT_RANGE[extra][1]*13.5)/10;
 }
 const item:GearItem={...it,affixes,rarity:'mythic',uniqueEffectId:choice.effect};
 return {item,seals:4,iron:24,dust:10,cores:2,runes:720};
}

export const smeltingCost={iron:60,runes:600} as const;
