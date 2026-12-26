import type {PathId} from '../data/advancedArts';
import {company} from '../data/company';
import {isValidV7OathChoice,V7_OATH_ACT_IDS} from '../data/v7NarrativeCore';
import type {CampaignState} from './types';

export const RIVER_STOPS = [
  {dungeon:'rootcourt',room:'kiln',boss:'rootwarden',title:'两百枚铜筹',location:'废弃炭窑'},
  {dungeon:'belltower',room:'market',boss:'bellsaint',title:'少了一个人',location:'封蜡墓市'},
  {dungeon:'tidalwell',room:'sluice',boss:'tidalwidow',title:'空碗',location:'盐闸夹道'},
  {dungeon:'bonepass',room:'camp',boss:'frostking',title:'换班',location:'空饷行营'},
  {dungeon:'sunworks',room:'chain',boss:'sunbeast',title:'松手',location:'锁日链廊'},
  {dungeon:'hollowthrone',room:'axis',boss:'ringless',title:'请你上船',location:'环轴之下'},
] as const;

export type RiverReply = 'answer'|'divert';
type RiverRecord = {reply:RiverReply;path:PathId;oath?:string};

// One flag per crossing. Never fill a missing oath from the live character on replay.
function readStop(state:CampaignState,index:number):RiverRecord|undefined{
  const raw=state.flags['river.'+RIVER_STOPS[index].dungeon];
  if(typeof raw!=='string')return;
  const [reply,path,oath,...extra]=raw.split('/');
  if((reply!=='answer'&&reply!=='divert')||!Object.hasOwn(company,path)||extra.length)return;
  const act=V7_OATH_ACT_IDS[index-1];
  if(oath!==undefined&&(!act||!isValidV7OathChoice(act,oath)))return;
  return {reply,path:path as PathId,...(oath?{oath}:{})};
}

export function riverCount(state:CampaignState):number{
  let count=0;
  while(count<RIVER_STOPS.length&&readStop(state,count))count++;
  return count;
}

export function riverRecord(state:CampaignState,index:number):RiverRecord|undefined{
  if(!Number.isInteger(index)||index<0||index>=riverCount(state))return;
  return readStop(state,index);
}

/** Only a contiguous history can be continued. A corrupt tail cannot reveal later chapters. */
export function riverReplyFlags(state:CampaignState,index:number,reply:RiverReply):CampaignState['flags']|undefined{
  if((reply!=='answer'&&reply!=='divert')||index!==riverCount(state)||index>=RIVER_STOPS.length)return;
  const path=state.profession??state.classId;
  if(!Object.hasOwn(company,path))return;
  const act=V7_OATH_ACT_IDS[index-1],oath=act&&state.v7Oaths?.[act];
  const flags={...state.flags};
  for(const later of RIVER_STOPS.slice(index+1))delete flags['river.'+later.dungeon];
  const snapshot=oath&&isValidV7OathChoice(act,oath)?'/'+oath:'';
  flags['river.'+RIVER_STOPS[index].dungeon]=reply+'/'+path+snapshot;
  return flags;
}

/** A choice is an instruction, not a field receipt. Only a living player at
 * the final object after clearing both side rooms may stamp this claim. */
export const riverFieldClaim=(index:number)=>'river:rescued:'+RIVER_STOPS[index].dungeon;
export const RIVER_FIELD_EDITION='river:field:edition:1';
export function riverRescueCleared(s:CampaignState,index:number):boolean{
  return Number.isInteger(index)&&index>=0&&index<RIVER_STOPS.length&&!!riverRecord(s,index)&&s.claims[riverFieldClaim(index)]===true;
}
/** The book may be several conversations ahead of the landing actually reached. */
export function nextRiverRescue(s:CampaignState){
  return RIVER_STOPS.findIndex((_,i)=>!riverRescueCleared(s,i));
}

export function riverBrief(s:CampaignState,dungeon:string){
  const index=RIVER_STOPS.findIndex(x=>x.dungeon===dungeon);
  if(index<0||riverRescueCleared(s,index))return;
  const stop=RIVER_STOPS[index],next=nextRiverRescue(s);
  if(next>=0&&next<index){
    const first=RIVER_STOPS[next];
    return {index,stop,prior:first,text:'先回'+first.location+'敲铃接人。这里的主线照常开放。'};
  }
  const promised=riverRecord(s,index);
  return {index,stop,prior:undefined,text:promised
    ?'约定还在。清空'+stop.location+'，再敲红绳渡铃赴约。'
    :stop.location+'清场后敲红绳渡铃。沿河救援两间，再从铃边回到主路。'};
}
export function riverHomecoming(s:CampaignState){
  // A pre-field edition player who already saw the ending keeps it. No XP,
  // physical receipts or upgrade items are synthesized for that saved ending.
  return !!riverRecord(s,5)&&(riverRescueCleared(s,5)||!!s.ending&&(!s.flags[RIVER_FIELD_EDITION]||s.flags['river:legacy-homecoming']===true));
}
export function riverLegacyEnding(s:CampaignState){
  return !!s.ending&&!!riverRecord(s,5)&&(!s.flags[RIVER_FIELD_EDITION]||s.flags['river:legacy-homecoming']===true);
}

/** A piece of seen history may be read, but cannot mint a new field reward. */
export function riverDeedRecord(s:CampaignState,index:number){
  return riverRescueCleared(s,index)||riverLegacyEnding(s)?riverRecord(s,index):undefined;
}
