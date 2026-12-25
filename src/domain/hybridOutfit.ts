import {GEAR_SET_IDS,GEAR_SLOTS,type GearSetId,type GearSlot} from '../data/gearConfig';
import type {ClassId} from '../shared/types';
import type {Hybrid} from '../shared/hybridSets';
import {acceptsGearFor,gearPower,type GearItem,type GearState} from './gear';

interface Fit {
  pieces:{slot:GearSlot;set:GearSetId;item?:GearItem}[];
  equipped:GearState['equipped'];
  filled:number;
  score:number;
  same:number;
}

/** A weapon available in both sets can block the only valid 3 + 2 split.
 * Enumerate the ten pairs of secondary slots, even when showing missing pieces. */
export function hybridOutfit(gear:GearState|undefined,body:ClassId,{lead,echo}:Hybrid):Fit|undefined{
  if(lead===echo||!GEAR_SET_IDS.includes(lead)||!GEAR_SET_IDS.includes(echo))return;
  const bySlot:Record<string,Partial<Record<GearSlot,{item:GearItem;power:number}>>>={[lead]:{},[echo]:{}};
  for(const item of gear?.items??[]){
    if((item.setId!==lead&&item.setId!==echo)||!acceptsGearFor(item,body))continue;
    const slots=bySlot[item.setId],old=slots[item.slot],power=gearPower(item,body==='mage');
    if(!old||power>old.power||power===old.power&&item.id===gear?.equipped[item.slot])slots[item.slot]={item,power};
  }
  let best:Fit|undefined;
  for(let a=0;a<GEAR_SLOTS.length-1;a++)for(let b=a+1;b<GEAR_SLOTS.length;b++){
    const fit:Fit={pieces:[],equipped:{},filled:0,score:0,same:0};
    GEAR_SLOTS.forEach((slot,i)=>{
      const set=i===a||i===b?echo:lead,pick=bySlot[set][slot];
      fit.pieces.push({slot,set,item:pick?.item});
      if(!pick)return;
      fit.equipped[slot]=pick.item.id;
      fit.filled++;fit.score+=pick.power;
      if(gear?.equipped[slot]===pick.item.id)fit.same++;
    });
    if(!best||fit.filled>best.filled||fit.filled===best.filled&&
       (fit.score>best.score||fit.score===best.score&&fit.same>best.same))best=fit;
  }
  return best;
}
