import type {Crossing,CrossingSlug} from '../data/crossings';
import {isForgeSoul} from '../data/forgeSouls';
import {huntWins} from './crossingHunt';
import type {GearItem,GearState} from './gear';
import type {CampaignState,Expedition} from './types';
import type {Difficulty} from '../shared/types';
export {forgeSouls} from '../data/forgeSouls';

export const soulCost={sand:6,cores:2,dust:8,runes:360} as const;
export const soulCap=12;
const sandKey=(slug:CrossingSlug)=>'forge.sand.'+slug;
const gainKey=(amount:number)=>'soulSand.'+amount;
export function soulSand(s:Pick<CampaignState,'flags'>,slug:CrossingSlug):number{
  if(!isForgeSoul(slug))return 0;
  const raw=s.flags[sandKey(slug)];
  return typeof raw==='string'&&/^[1-9]\d*$/.test(raw)&&Number.isSafeInteger(Number(raw))?
    Math.min(soulCap,Number(raw)):0;
}

// The real grant, including a partial final stack, stays on this one run.
// Returning to town drops the receipt. The currency itself stays per region.
export function soulGain(s:CampaignState):number{
  const {run:r,result}=s;
  if(s.route!=='results'||!r||r.id!==result?.runId||result.reason!=='victory'||result.dungeon!==r.dungeon)return 0;
  return [1,2,3].find(n=>r.events[gainKey(n)])??0;
}

// For a repeat victory only. The two routes to the bonus never stack.
export function soulYield(difficulty:Difficulty,held:number,bonus=false){
  const earned=difficulty==='challenge'?2+Number(bonus):difficulty==='standard'?1:0;
  return Math.min(Math.max(0,soulCap-held),earned);
}

// Called only in the chief's victory settlement, inside its existing single payout.
// The two objectives share a single bonus, separate from the quarry's catch-up.
export function awardSoulSand(s:CampaignState,r:Expedition,site:Crossing){
  if(s.route!=='dungeon'||s.run!==r||r.dungeon!==site.id||r.room!=='chief'||r.difficulty==='explore'||
    !r.events.forgeHunt||!r.slain.chief?.includes('chief/chief')||!s.claims['settled:'+r.id]||
    !(s.clears[site.id]>=2)||[0,1,2,3].some(n=>r.events[gainKey(n)]))return;
  const owned=soulSand(s,site.slug);
  // A V7.4 checkpoint can already contain proof of a successful ritual.
  const solved=r.events.soulBreak||r.events.quarryBreak;
  const amount=soulYield(r.difficulty,owned,r.difficulty==='challenge'&&(!!solved||huntWins(site,r)===2));
  r.events[gainKey(amount)]=true;
  s.flags[sandKey(site.slug)]=String(owned+amount);
}

export function soulEligible(item:GearItem){
  return !item.storyId&&!item.legacyStory&&(item.rarity==='epic'||item.rarity==='mythic');
}
export function wornSoul(gear:GearState|undefined,id:string|undefined){
  if(!gear||!id)return;
  const item=gear.items.find(x=>x.id===id);
  if(item&&soulEligible(item)&&gear.equipped[item.slot]===id&&isForgeSoul(item.forgeSoul))return item.forgeSoul;
}
export function activeSoul(s:Pick<CampaignState,'gear'>){
  return wornSoul(s.gear,s.gear?.soulId);
}

export function soulPlan(s:CampaignState,id:string,slug:CrossingSlug):boolean{
  const g=s.gear,item=g?.items.find(i=>i.id===id);
  return s.route==='town'&&!!g&&!!item&&soulEligible(item)&&!item.locked&&isForgeSoul(slug)&&
    item.forgeSoul!==slug&&soulSand(s,slug)>=soulCost.sand&&s.runes>=soulCost.runes&&
    g.materials.cores>=soulCost.cores&&g.materials.dust>=soulCost.dust;
}

// No temporary copy of a previous soul is minted. A preset remembers the ID
// of the physical piece so retyping one also changes all its saved outfits.
export function reforge(s:CampaignState,id:string,slug:CrossingSlug){
  const g=s.gear;
  if(!g||!soulPlan(s,id,slug))return;
  const item=g.items.find(i=>i.id===id)!;
  const next:GearState={...g,items:g.items.map(i=>i===item?{...i,forgeSoul:slug}:i),
    materials:{...g.materials,dust:g.materials.dust-soulCost.dust,cores:g.materials.cores-soulCost.cores}};
  if(g.equipped[item.slot]===id)next.soulId=id;
  const flags={...s.flags},sand=soulSand(s,slug)-soulCost.sand;
  if(sand)flags[sandKey(slug)]=String(sand);
  else delete flags[sandKey(slug)];
  return {gear:next,flags};
}
