import {weaponForms,type WeaponForm} from '../data/armaments';
import {GEAR_STAT_KEYS,GEAR_SUBSTAT_RANGE,type GearStats} from '../data/gearConfig';
import {findUniqueEffect} from '../data/gearEffects';
import type {GearItem} from './gear';
export {SET_NAMEPLATES as setNameplate} from '../data/gearConfig';

export type Temper={kind:'recast';form:WeaponForm}|{kind:'refine';from:keyof GearStats;to:keyof GearStats}|{kind:'ascend';effect:string};
export function temperPlan(it:GearItem,choice:Temper,codex:readonly string[]){
 if(it.storyId&&choice.kind!=='refine')return null; // Affix refinements preserve the original signature; recasting and ascension do not.
 if(it.locked||!['epic','mythic'].includes(it.rarity))return;
 if(choice.kind==='recast'){
   if(it.slot!=='weapon'||typeof choice.form!=='string'||!Object.hasOwn(weaponForms,choice.form)||it.form===choice.form)return;
   return {item:{...it,form:choice.form},seals:1,iron:8,dust:4,cores:0,runes:200};
 }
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
