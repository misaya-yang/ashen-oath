import {content} from './content';
import type {DistrictService} from './districtRoster';
import type {ForgeKind} from '../domain/types';

type Topic={title:string;text:string};
export interface LocalDesk {
 name:string;
 tag:string;
 greeting:string;
 texture:string;
 height:number;
 portrait:string;
 topics:readonly Topic[];
 service?:DistrictService;
}
const actor=(name:string,tag:string,greeting:string,slug:string,topics:readonly Topic[],service?:DistrictService):LocalDesk=>({
 name,tag,greeting,texture:'npc:'+slug,height:132,portrait:'assets/world/'+slug+'.webp',topics,service
});
export const districts:Record<string,Record<string,LocalDesk>>={
 greyharbor:{
  smith:actor('铸钟匠·佟叔','东堤吊货班 · 港炉','把打弯的东西搁那儿。我铸钟，也打兵刃。卷宗库那根回货索就是我盘的，你需要的话我还能替你系一根。','harbor-coiler',[
   {title:'听声辨裂',text:'同一口钟，冷时响得尖，热时反倒哑。铁有裂就先换料，不能靠多敲几锤混过去。护甲挨得多，先做加固。'},
   {title:'码头那根吊索',text:'给卷宗库吊箱子时，我在屋脊下多留了一个扣。去前记得找我拴索，往回拉时先腾出双手。'}
  ],'rope'),
  merchant:actor('潮市寄卖人·晚汐','自由船盟 · 潮市','船要是赶上退潮，货就搁我这儿。我只收自己摸过、称过的东西。来，看看我刚擦净的那些。','harbor-trader',[
   {title:'铜秤和鱼骨签',text:'骨签是货主的名字。我称得出货值几个烬魂，总不能把那个在风里撑篙的人也忘了。'}
  ]),
  mentor:actor('甲板教头·木隼','东堤吊货班 · 验步台','木板会晃，眼睛跟着晃的人最容易挨打。来，盯我肩膀。先试一步，再出一刀。','harbor-coach',[
   {title:'练换手',text:'拿木剑先走出对方的刀线，再拧身还手。去演武场能重来几回，练熟了再带真刀上船。'}
  ])},
 moonquay:{
  merchant:actor('量潮人·竹湾','七汊测水所','桩上两道白印，一道是咸水，一道是船吃的水。想先对付铺盾的，还是拿双叉的？我能换泊位，不能把敌人变没。','tide-sounder',[
   {title:'南泊与北泊',text:'想先从矮桥登船就留北泊。那里的叉手先上；靠南泊，第一间先遇见盐盾。出发前告诉我停哪边。'}
  ],'sounding'),
  smith:actor('盐棚铁匠·鹭砂','退潮行会 · 淡水炉','盐藏在刀背的缝里，光把锋口擦亮没用。放到长钳边，我给你过一道淡水；打定主意再开炉。','moon-smith',[
   {title:'淡水里的长钳',text:'行会每天把第一桶淡水留给我。换回去的刀要用来割缆救人，不能刚遇上浪，就断在手里。'},
   {title:'圣露怎么调',text:'经常要喝两口才缓过来？去看看圣露调和。调过之后，每次饮用能回得更多。'}
  ]),
  mentor:actor('试潮师·回澜','退潮行会 · 试潮桩','涨潮把旧脚印都擦了。正好，你从第一根桩开始，退到第三根就转身。咱们练怎么回来。','moon-coach',[
   {title:'跟着潮线换步',text:'盐闸一响就找干道，别跟水拼脚力。想先试身手，就去演武场练闪过冲势，再从侧面回来。'}
  ])},
 frostwatch:{
  mentor:actor('雪线军医·绒枝','归旗营 · 救护棚','我不问你能撑几刀。壕沟背风处有个夹子，清了岗哨才够得着。要是一时没药，把白布解下来。','frost-medic',[
   {title:'夹子上的白布',text:'别在雪里找红瓶，认夹子上露出来的白布。拿完那份伤药，把夹子留给下一个过沟的人。'}
  ],'care'),
  smith:actor('哨火铁匠·冬钉','归旗营 · 哨火炉','手伸过来烤一会儿。你负责把剑带上山，我负责它下回还能带你回来。要是想找下山门的旧门轴，也来找我。','frost-smith',[
   {title:'冻土会崩刃',text:'我用炉口最里面那块铁修刃。冻土里不好收刀，刃够稳，打中就能把招接下去。'},
   {title:'人人能推开的门',text:'守火庭的索恩给我寄了一份轴图。旧轴取回来之后，我照样打三十六对，给下山的村子一户一门。'}
  ]),
  merchant:actor('驮队补给手·阿砾','北线驮队 · 背风补给','先把雪从袖口拍下来。我把药包压在最顶上，冻僵了也能摸到。烬魂放秤边，我替你数。','frost-trader',[
   {title:'怎么打补给包',text:'药放顺手的一边，换下来的东西留在火边。准备好了再去埋旗雪沟，别见着军医才发现药没带。'}
  ])}
};
export const forgeSpecialties:Record<string,{kind:ForgeKind;name:string;detail:string;weaponDiscount?:number;armorDiscount?:number;flaskDiscount?:number;inheritDiscount?:number;rerollCaster?:boolean;pityMult?:number;perk:string}>={
 sanctuary:{kind:'weapon',name:'余火开锋',detail:'索恩先看刀口和杖芯。温锻提升当前职业的武器攻击力。',weaponDiscount:.15,inheritDiscount:.30,perk:'武器强化与温锻 -15%，遗物继承 -30% 炉铁'},
 greyharbor:{kind:'armor',name:'钟炉补甲',detail:'佟叔用听钟的手艺找裂。护甲加固提升防御。',armorDiscount:.15,perk:'防具强化与护甲加固 -15%'},
 moonquay:{kind:'flask',name:'淡水调露',detail:'鹭砂在淡水炉边调和圣露，提高每次饮用的恢复量。',flaskDiscount:.20,rerollCaster:true,perk:'圣露调和 -20%，词条重铸偏重法系/星辉'},
 frostwatch:{kind:'weapon',name:'哨火回锻',detail:'冬钉在背风炉修整兵刃，提升当前职业的武器攻击力。',pityMult:1.25,perk:'遗物强化失败保底进度 +25%'}
};
export function townForgeBonus(town:string){
 return forgeSpecialties[town]??forgeSpecialties.sanctuary;
}
const hostArt:Record<string,{texture:string;path:string}>={scribe:{texture:'npc:scribe',path:'assets/world/gray-scribe.webp'},pilot:{texture:'npc:pilot',path:'assets/world/moon-pilot.webp'},standard:{texture:'npc:standard',path:'assets/world/snow-standard.webp'}};
export function districtDesk(town:string,id:string):LocalDesk|undefined{return districts[town]?.[id];}
export function townResidentName(town:string,id:string){return districtDesk(town,id)?.name??content.npcs[id]?.name??id;}
export function districtStation(town:string,service:DistrictService):string|undefined{return Object.entries(districts[town]??{}).find(([,desk])=>desk.service===service)?.[0];}
export function districtHostArt(id:string){return hostArt[id];}
