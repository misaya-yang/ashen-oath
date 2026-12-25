import {crossing,type Crossing,type CrossingSlug} from '../data/crossings';
import {GEAR_SLOTS,GEAR_STAT_KEYS,GEAR_SUBSTAT_RANGE,type GearSlot,type GearStats} from '../data/gearConfig';
import {hasForgeMark} from './crossingForge';
import {huntWins} from './crossingHunt';
import {itemGearStats,type GearItem} from './gear';
import type {CampaignState,Expedition} from './types';
import type {CombatEvent} from '../shared/types';

type Stat=keyof GearStats;
export type QuarryWork={kind:'base'}|{kind:'line';from:Stat;to:Stat};
export const quarryFee={runes:180,iron:6,dust:3} as const;
export const quarryLines:Record<CrossingSlug,readonly [Stat,Stat]>={
  comb:['attackPct','critDmgPct'],
  pendulum:['cdrPct','critPct'],
  keel:['speedPct','poisePct'],
  whiteout:['maxHp','defensePct'],
  sluice:['poisePct','critDmgPct'],
  masque:['elemDmgPct','cdrPct'],
};

// Record the actual slot of this chief's single drop, before the new stamp
// can be granted. The opportunity survives overflow or automatic salvage.
const receipt=(slot:GearSlot)=>'quarry.'+slot;
// The forge uses a solved phase-two mechanic even without the local stamp.
// Only a stamped run below the two-order cap also receives a quarry tier.
export function readQuarryBreak(s:CampaignState,event:CombatEvent){
  const r=s.run;
  if(s.route!=='dungeon'||!r||r.room!=='chief'||r.difficulty!=='challenge'||!r.events.forgeHunt||
    r.events.soulBreak||r.events.quarryBreak||!s.claims['first:'+r.dungeon])return false;
  if(event.type!=='message'||event.kind!=='ritual-break'||event.actorId!=='chief/chief'||
    event.moveId!==r.dungeon+'-rite'||r.slain.chief?.includes('chief/chief'))return false;
  const site=crossing(r.dungeon);
  if(!site)return false;
  r.events.soulBreak=true;
  if(!hasForgeMark(s,r.dungeon)||huntWins(site,r)>=2)return false;
  r.events.quarryBreak=true;
  return true;
}
export function bankQuarry(s:CampaignState,r:Expedition,d:Crossing,drop?:GearItem){
  if(drop&&r.difficulty==='challenge'&&r.events.forgeHunt&&hasForgeMark(s,d.id))
    r.events[receipt(drop.slot)]=true;
}

export function quarryDesk(s:CampaignState){
  const {run:r,result,gear}=s;
  if(s.route!=='results'||!gear||!r||r.delve||r.room!=='chief'||!r.slain.chief?.includes('chief/chief')||
    result?.reason!=='victory'||result.first||result.runId!==r.id||result.dungeon!==r.dungeon||
    !s.claims['settled:'+r.id]||!(s.clears[r.dungeon]>=2)||r.difficulty!=='challenge'||
    !r.events.forgeHunt||r.events.forgeMark||!hasForgeMark(s,r.dungeon))return;
  const site=crossing(r.dungeon);
  const slots=GEAR_SLOTS.filter(key=>r.events[receipt(key)]);
  if(!site||slots.length!==1||!!r.events.returnRoad===!!r.events.frontierRisk)return;
  const slot=slots[0],claim='quarry:'+r.id;
  if(r.events.frontierRisk&&slot!==site.preferred)return;
  const dropId=JSON.stringify([r.id,'chief/chief']);
  // An extra card or merchant purchase must never become a new chief roll.
  const fresh='['+JSON.stringify(r.id)+',';
  const pieces=[...gear.items,...gear.overflow??[]].filter(i=>
    i.slot===slot&&!i.storyId&&!i.legacyStory&&!i.locked&&(i.rarity==='epic'||i.rarity==='mythic')&&
    (i.id===dropId||!i.id.startsWith(fresh)));
  const rank=(i:GearItem)=>i.id===dropId?0:i.id===gear.equipped[slot]?1:2;
  pieces.sort((a,b)=>rank(a)-rank(b));
  const orders=huntWins(site,r);
  const catchup=!!r.events.quarryBreak&&orders<2;
  const gradeSteps=orders+(catchup?1:0);
  return {site,orders,claim,used:s.claims[claim],pieces,slot,dropId,runId:r.id,
    catchup,gain:20+gradeSteps*10,grade:80+gradeSteps*10,lines:quarryLines[site.slug]};
}
export type QuarryDesk=NonNullable<ReturnType<typeof quarryDesk>>;

// Both uses work within existing gear limits. Copy the piece rather than
// re-rolling it so form, rarity, ID, preset links, pity and inscription survive.
export function quarryPreview(desk:QuarryDesk,item:GearItem,choice:QuarryWork):GearItem|undefined{
  if(choice.kind==='base'){
    const next={...item,roll:Math.min(1,item.roll+desk.gain/100)};
    const after=itemGearStats(next),before=itemGearStats(item);
    if(GEAR_STAT_KEYS.some(key=>(after[key]??0)>(before[key]??0)))return next;
    return;
  }
  if(choice.kind!=='line'||!item.affixes)return;
  const {from,to}=choice;
  if(!GEAR_STAT_KEYS.includes(from)||!item.affixes[from]||!desk.lines.includes(to)||
    (from!==to&&item.affixes[to]))return;
  const max=GEAR_SUBSTAT_RANGE[to][1]*(item.rarity==='mythic'?1.35:1.18);
  const amount=Math.round(max*desk.grade/10)/10;
  if((item.affixes[to]??0)>=amount)return;
  const affixes={...item.affixes};
  delete affixes[from];
  affixes[to]=amount;
  return {...item,affixes};
}

export function workQuarry(s:CampaignState,runId:string,id:string,choice:QuarryWork){
  const desk=quarryDesk(s),g=s.gear;
  if(!desk||desk.used||desk.runId!==runId||!g||!choice)return;
  const item=desk.pieces.find(i=>i.id===id);
  if(!item)return;
  const next=quarryPreview(desk,item,choice);
  if(!next)return;
  const materials={...g.materials};
  if(choice.kind==='base')materials.iron-=quarryFee.iron;
  else materials.dust-=quarryFee.dust;
  if(materials.dust<0||materials.iron<0||s.runes<quarryFee.runes)return;
  const replace=(i:GearItem)=>i===item?next:i;
  return {claim:desk.claim,gear:{...g,materials,items:g.items.map(replace),
    ...(g.overflow?{overflow:g.overflow.map(replace)}:{})}};
}
