import {content} from '../data/content';
import type {CampaignState,RunResult} from './types';
import {creditItem} from './progression';

type Desk=Readonly<{npc:string;purpose:string;reward:string;count:number;invite:string;thanks:string;elsewhere:string}>;
type Errand=Readonly<{town:string;material:string;source:string;desks:readonly [Desk,Desk]}>;
const errands:Readonly<Record<string,Errand>>={
  sanctuary:{town:'sanctuary',material:'soot_token',source:'缠根庭院 · 拾炭小径',desks:[
    {npc:'keeper',purpose:'补好夜灯',reward:'ember_vial',count:2,invite:'灯油还有，拎环却烧断了。你带回来的旧铜扣正好。',thanks:'这下提得稳了。窗边那两瓶药你带走。',elsewhere:'阿兰说铜扣上有个姓。能送回去，比挂在灯上好。'},
    {npc:'wanderer',purpose:'认领失物',reward:'stamina_leaf',count:3,invite:'扣子背面像是个「禾」字。把它留给我，我去问桥下那几户。',thanks:'我记下笔画了。这撮长息叶给你，返程多走一段也不怕。',elsewhere:'我看见那盏灯了。扣子又随人回家，也好。'}
  ]},
  greyharbor:{town:'greyharbor',material:'bell_chip',source:'哑钟圣堂 · 封蜡墓市',desks:[
    {npc:'scribe',purpose:'留一份钟纹拓片',reward:'rune_shard',count:1,invite:'纸上的线缺了一角。给我一片带铸纹的钟片，档案馆照约付酬。',thanks:'这道裂纹能接上旧图。残响结晶是给拾回人的。',elsewhere:'我去索恩那里拓新铸的纹，不必再从你手里收一片。'},
    {npc:'smith',purpose:'试一次老钟合金',reward:'forge_shard',count:1,invite:'看这钟口，锤痕比我师父还老。料给我，我拿整块古炉余铁换。',thanks:'有这道回火纹就够了。余铁收好，配齐材料再来找我。',elsewhere:'进了抄钟人的夹册？那就让它留在纸上。'}
  ]},
  moonquay:{town:'moonquay',material:'salt_bead',source:'倒月潮井 · 退水井阶',desks:[
    {npc:'pilot',purpose:'配引渡灯的压绳',reward:'stamina_leaf',count:3,invite:'退潮的绳子太轻。沉甸甸的青盐珠，挂上正好。',thanks:'绳子压住了。渡工把今天的长息叶分你一份。',elsewhere:'九枚认出了旧货号？那珠子就该先跟货船走。'},
    {npc:'merchant',purpose:'配回旧货单',reward:'rune_shard',count:1,invite:'这颜色我记得。搁秤上，一颗盐珠换一枚结晶，价我来补。',thanks:'货单齐了。这枚结晶归你，缺烬魂时再打开。',elsewhere:'在灯绳上？那正好，退潮时船还得认它。'}
  ]},
  frostwatch:{town:'frostwatch',material:'bone_pin',source:'白骨军径 · 埋旗雪沟',desks:[
    {npc:'standard',purpose:'装回营旗',reward:'ember_vial',count:3,invite:'旗角一直响，是少了一根钉。把军径里的旧钉还给队里吧。',thanks:'旗不再拍人耳朵了。领三瓶伤药，路上别逞强。',elsewhere:'白鸦拿去校步了？会踩准雪路的新人，比一面不倒的旗有用。'},
    {npc:'mentor',purpose:'为新兵标雪下的步点',reward:'stamina_leaf',count:4,invite:'尖木扎不透冻土。旧旗钉打得进去，新兵才摸得到转身的点。',thanks:'听见了？这一声是回身的位置。带上长息叶，替我跑下一段。',elsewhere:'营旗收住了风。也好，今天的步子可以听得更清。'}
  ]}
};
const entry=(s:CampaignState)=>Object.hasOwn(errands,s.town)?errands[s.town]:undefined;
const key=(e:Errand)=>'keepsake:'+e.town;
function hasSpace(s:CampaignState,offer:Desk){
  const item=content.items[offer.reward],cap=item?.kind==='consumable'?99:item?.kind==='material'?99999:0;
  return (s.inventory[offer.reward]||0)+offer.count<=cap;
}
function inReach(s:CampaignState,who:string){
  const town=content.towns[s.town],pos=town?.peoplePositions[who],p=s.townPosition;
  return !!pos&&town.people.includes(who)&&Math.hypot(p.x-pos.x,(p.y-pos.y)*1.35)<125;
}
export function keepsakeDesk(s:CampaignState,npc:string){
  if(s.route!=='town'||!inReach(s,npc))return;
  const e=entry(s),offer=e?.desks.find(o=>o.npc===npc);
  if(!e||!offer)return;
  const other=e.desks.find(o=>o!==offer)!;
  const settled=s.flags[key(e)],stock=s.inventory[e.material]||0,space=hasSpace(s,offer);
  return {e,offer,other,settled,stock,space,canGive:settled===undefined&&stock>=1&&space};
}
export function giveKeepsake(s:CampaignState,npc:string):boolean{
  const desk=keepsakeDesk(s,npc);if(!desk?.canGive)return false;
  const {e,offer}=desk;
  // Whole bundle or no exchange: a full pocket must not consume a trophy.
  if(!creditItem(s,offer.reward,offer.count))return false;
  s.inventory[e.material]--;s.flags[key(e)]=npc;return true;
}
export function keepsakeReturn(s:CampaignState,r:RunResult){
  if(r.delve||s.route!=='results'||r.runId!==s.result?.runId||r.runId!==s.run?.id||!Object.hasOwn(errands,r.town))return;
  const e=errands[r.town];
  if(content.dungeons[r.dungeon]?.salvage!==e.material||s.flags[key(e)]!==undefined||
     (r.drops[e.material]||0)<1||(s.inventory[e.material]||0)<1)return;
  const desks=e.desks.filter(d=>hasSpace(s,d));return desks.length?{...e,desks}:undefined;
}
