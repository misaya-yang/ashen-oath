import type {DungeonDefinition} from './content';
import type {CampaignState} from '../domain/types';

// A reply to the girl whose strips of white cloth marked the optional rescue
// in chapter I. No extra item, stat or currency; she changes a later journey.
export const CLOTH_WORD='letter:seventh-lamp:greyharbor';
export const CLOTH_CHART='whiteClothStairOnChart';
export const CLOTH_WALKED='whiteClothStairWalked';
export const whiteClothEligible=(s:CampaignState)=>s.flags.seventhLampHome===true&&s.quests.q1==='complete';
export const whiteClothDelivered=(s:CampaignState)=>whiteClothEligible(s)&&s.claims[CLOTH_WORD]===true;
export const whiteClothBrief={
  title:'弦生标出的搬钟梯',
  detail:'从封蜡墓市走下门，清掉铅封衣室的守卫，取回名单原页。衣室上门仍通无字唱席；下门有白布记号，可直上第十三钟室，省去唱席一战，也不拿那间的战利品。'
};
const charts=new WeakMap<DungeonDefinition,DungeonDefinition>();
/** Compose around the actual departure chart (including return hunts).
 * Older expeditions retain the exits they left town with. No new room IDs. */
export function withWhiteClothStair(base:DungeonDefinition,charted:boolean):DungeonDefinition{
  if(!charted||base.id!=='belltower')return base;
  let marked=charts.get(base);
  if(!marked){
    marked={...base,rooms:base.rooms.map(r=>r.key!=='vestry'?r:{...r,
      exits:[...r.exits,'chief'],exitLabels:{...r.exitLabels,chief:'白布侧梯 · 直上第十三钟室'},
      forkHint:'上门走原来的唱席；下门扶手系着白布，搬钟梯直上第十三钟室。'})};
    charts.set(base,marked);
  }
  return marked;
}
export function whiteClothEpilogue(s:CampaignState):string|undefined{
  if(!whiteClothDelivered(s)||s.flags[CLOTH_WALKED]!==true)return;
  if(s.ending==='break')return '西桥灯熄的那一夜，搬钟梯上还系着白布。弦生摸着布结往下走，听见第七扇窗下的小禾在替他报最后一级台阶。';
  if(s.ending==='rekindle')return '灰港换班的人现在走搬钟梯。扶手上的白布脏了，小禾就拆一截新的系上；值夜簿的背面画着她教人的结。';
}
