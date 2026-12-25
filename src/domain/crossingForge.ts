import {crossing,type Crossing} from '../data/crossings';
import {GEAR_RULES} from '../data/gearConfig';
import {huntWins} from './crossingHunt';
import type {CampaignState,Expedition} from './types';

export const forgeCost={dust:6,cores:1,runes:360} as const;
export const forgeMarkKey=(id:string)=>'forge.stamp.'+id;
export function hasForgeMark(st:Pick<CampaignState,'flags'>,id:string){
  return st.flags[forgeMarkKey(id)]===true;
}

// Called inside Campaign's single victory receipt. One unspent impression per
// region. Extra challenge seals use the existing currency and its existing cap.
export function awardCrossing(st:CampaignState,run:Expedition,site:Crossing){
  if(run.difficulty==='explore')return;
  if(run.events.forgeHunt&&st.gear){
    const wins=huntWins(site,run),m=st.gear.materials;
    if(wins&&m.dust<=GEAR_RULES.maxMaterials-2){
      m.dust+=2;
      run.events.forgeDust=true;
    }
    if(wins===2&&m.cores<GEAR_RULES.maxMaterials){
      ++m.cores;
      run.events.forgeCore=true;
    }
  }
  if(!hasForgeMark(st,site.id)){
    st.flags[forgeMarkKey(site.id)]=true;
    run.events.forgeMark=true;
  }
  if(run.difficulty==='challenge'&&run.events.frontierRisk&&(st.huntSeals??0)<99999){
    st.huntSeals=(st.huntSeals??0)+1;
    run.events.forgeSeal=true;
  }
}

// Retune the original piece in place. In particular a preset, its enhancement
// pity, its inscription and the signature on a mythic all follow the same ID.
export function forgePlan(st:CampaignState,id:string,target:string,supports:readonly string[]){
  const g=st.gear,item=g?.items.find(i=>i.id===id),dest=crossing(target);
  if(!g||!item||item.locked||item.storyId||!dest||item.setId===dest.set||
    (item.rarity!=='epic'&&item.rarity!=='mythic')||!Array.isArray(supports)||supports.length!==2)return;
  const marks=[target,...supports];
  if(new Set(marks).size!==3||marks.some(key=>typeof key!=='string'||!crossing(key)||!hasForgeMark(st,key)))return;
  if(st.runes<forgeCost.runes||g.materials.cores<forgeCost.cores||g.materials.dust<forgeCost.dust)return;
  return {marks,item:{...item,setId:dest.set}};
}
