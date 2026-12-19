import type {CampaignState,Expedition} from '../domain/types';
import {GEAR_SLOTS,type GearSlot,type GearSetId} from './gearConfig';
import type {HuntRule} from './hunts';
import type {VaultBoss} from './vaultEnemies';
import type {BOSS_RUSH_ORDER} from './endgame';

interface Watch {
  name:string;
  chief:VaultBoss|typeof BOSS_RUSH_ORDER[number];
  set:GearSetId;
  order:HuntRule;
}

export const WATCHES=[
  {name:'归火门',chief:'vault-castellan',set:'hearth',order:'iron'},
  {name:'埋根井',chief:'rootwarden',set:'gale',order:'ashes'},
  {name:'逆钟阶',chief:'bellsaint',set:'vigil',order:'bond'},
  {name:'旧唱席',chief:'vault-choirmaster',set:'astral',order:'ashes'},
  {name:'淹星廊',chief:'tidalwidow',set:'reliquary',order:'bond'},
  {name:'冻烛台',chief:'frostking',set:'breaker',order:'iron'},
  {name:'负棺道',chief:'vault-beast',set:'gale',order:'bond'},
  {name:'吞日庭',chief:'sunbeast',set:'hearth',order:'iron'},
  {name:'缄灯狱',chief:'vault-choirmaster',set:'astral',order:'iron'},
  {name:'无王座',chief:'ringless',set:'breaker',order:'ashes'},
] as const satisfies readonly Watch[];

export const towerFloor=(band:number)=>5*band-4;
export const watchName=(band:number)=>towerFloor(band)+'–'+band*5+' 层 · '+WATCHES[band-1].name;
export const towerToll=(band:number)=>({runes:850,cores:band>=7?2:band>=4?3:4});
export const towerMarks={clear:'登顶',risk:'执火',cross:'两层截锋',hard:'挑战难度'};
type Mark=keyof typeof towerMarks;
export const marks=Object.keys(towerMarks) as Mark[];
export const markKey=(band:number,mark:Mark)=>'tower.'+band+'.'+mark;
export function openWatch(s:CampaignState){
  if(!s.vaultPatrolClears&&s.level<20)return 0;
  let band=1;
  while(band<WATCHES.length&&s.claims[markKey(band,'clear')])band++;
  return band;
}
export function nextWatch(band:number,won:boolean){
  return Math.min(WATCHES.length,band+Number(won));
}
export function waitingAtBrazier(run:Expedition){
  return run.delve?.mode==='tower'&&run.room==='vault-2'&&!run.events.towerRisk&&!run.events.towerRest;
}
export function laneCount(r:Expedition){
  return [1,2,3,4,5].filter(n=>r.events['cross.vault-'+n]).length;
}

export function awardWatch(s:CampaignState,r:Expedition,band:number){
  const earned:Record<Mark,boolean>={clear:true,risk:!!r.events.towerRisk,cross:laneCount(r)>=2,hard:r.difficulty==='challenge'};
  for(const mark of marks){
    const key=markKey(band,mark);
    if(!earned[mark]||s.claims[key])continue;
    s.claims[key]=r.events[key]=true;
    s.codexShards=(s.codexShards??0)+(mark==='clear'?3:1);
  }
}

// Only distinct rooms count. Resetting combat, re-entering a room or
// repeating a signal within one pack cannot advance the contract twice.
export function orderCount(run:Expedition){
  return [1,2,3,4,5].filter(n=>run.events['outplay.vault-'+n]).length;
}
export function watchTarget(run:Expedition):GearSlot|undefined{
  if(run.delve?.mode!=='tower'||!run.events.watchOrders||!(run.events.towerRisk||run.events.towerRest))return;
  return GEAR_SLOTS.find(slot=>run.events['target.'+slot]);
}
