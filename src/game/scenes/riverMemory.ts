import type {CampaignState} from '../../domain/types';
import {riverDeedRecord,type RiverReply} from '../../domain/riverWatch';

const stops=['sanctuary','greyharbor','moonquay','frostwatch'];

/** No inferred outcomes from quest completion or the current hero. The four
 * landings preserve their own story even after the last boat makes it in. */
export function riverMemory(state:CampaignState,town=state.town){
  const stop=stops.indexOf(town==='drowned'?'moonquay':town);
  const local=riverDeedRecord(state,stop)?.reply;
  if(!local)return;
  // Sunworks expeditions return to Frostwatch; the keeper also keeps a
  // sample at the Sanctuary when the crew leaves for the final crossing.
  const forge=stop===3||stop===0?riverDeedRecord(state,4)?.reply:undefined;
  const home=riverDeedRecord(state,5)?.reply;
  return {stop,local,forge,home,key:[stop,local,forge,home].join('/')};
}
export type RiverMemory=NonNullable<ReturnType<typeof riverMemory>>;

type Witness={speaker:string;answer:string;divert:string};
const talk:readonly Witness[]=[
  {speaker:'keeper',answer:'铃停了才放下一拨。孩子们都学会等了。',divert:'拿炭棚铺的近路好走。湿炭还得晒两天。'},
  {speaker:'scribe',answer:'那天两百枚铜筹，岸上才一百九十九声答应。',divert:'钟绳拦住了浮桥。我扳着指头，数了三遍。'},
  {speaker:'pilot',answer:'饭温着呢。可别又让守闸的人最后吃。',divert:'你看那只白碗，点盏灯，雾里也找得到桥。'},
  {speaker:'standard',answer:'绳上一个结一刻钟。轮到我了，你歇着。',divert:'撑杆是拆担架做的。来，搭把手抬人。'},
  {speaker:'smith',answer:'等退水那一瞬，活销才肯松口。',divert:'配重两头各有个绳眼。一个人再使劲也没用。'},
  {speaker:'ivra',answer:'轮着牵绳，桑九平安回来了。摘下铜筹一数，正好两百。',divert:'渡棚冲走了。桑九笑着问，木头捞上来没有？'},
];
const market:readonly Record<RiverReply,string>[]=[
  {answer:'我那串铜筹，借给守火人敲铃引路了。',divert:'炭棚都拆去铺桥了。今儿只卖干柴。'},
  {answer:'这回可别称铜筹，得一枚一枚数。',divert:'割了钟绳，就用手数。我来替你记。'},
  {answer:'那碗还冒着热气。给守闸人留的，别端走。',divert:'那盏浮灯？白碗是我的，灯芯是她的。'},
  {answer:'换班绳我打了双结。隔着皮手套也摸得着。',divert:'撑杆抵住了闸，担架没了。抬人的手套，拿去。'},
];
const lampKeeper:readonly Record<RiverReply,string>[]=[
  {answer:'炭工在雨里多站了两趟。火先给他们烤。',divert:'炭棚让给了过路人，湿炭搁灯下慢慢烘。'},
  {answer:'那天我掌灯点人。两百枚铜筹，少一声「到」。',divert:'拦桥的钟绳磨破了，明早我拿灯绳去补。'},
  {answer:'为温那碗饭，晚船摸黑靠岸。夜里我再添盏灯。',divert:'小小一盏碗灯，倒把闸杆底下那双鞋照出来了。'},
  {answer:'换班的人带盏灯来，接手的就知道该歇了。',divert:'拆下的木杠撑住了闸，腾只手替背伤员的照路。'},
  {answer:'活销朝岸上开。等水一退，我照着销孔。',divert:'配重两边都系上绳，这回得两岸一起放闸。'},
];

/** Offer a single local line per decision and visit. A busy quest-giver can
 * keep their ordinary call while a neighbour notices the same object. */
export function riverAsides(state:CampaignState){
  const m=riverMemory(state);
  if(!m)return [];
  const lines:{id:string;line:string;key:string}[]=[];
  function offer(index:number,reply:RiverReply){
    const witness=talk[index],key=index+'/'+reply;
    lines.push({id:witness.speaker,line:witness[reply],key});
    if(index<market.length)lines.push({id:'merchant',line:market[index][reply],key});
    if(index<lampKeeper.length)lines.push({id:'ivra',line:lampKeeper[index][reply],key});
  }
  if(m.home)offer(5,m.home);
  if(m.forge)offer(4,m.forge);
  offer(m.stop,m.local);
  return lines;
}
