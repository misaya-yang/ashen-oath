import type {DistrictService} from './districtRoster';
export interface LocalDesk {name:string;tag:string;greeting:string;texture:string;height:number;service?:DistrictService;portrait?:string}
const actor=(name:string,tag:string,greeting:string,slug:string,service:DistrictService):LocalDesk=>({name,tag,greeting,texture:'npc:'+slug,height:132,service,portrait:'assets/world/'+slug+'.webp'});
const desk=(name:string,tag:string,greeting:string,texture:string,height:number):LocalDesk=>({name,tag,greeting,texture,height});
export const districts:Record<string,Record<string,LocalDesk>>={
 greyharbor:{
  smith:actor('盘索匠·佟叔','东堤吊货班','码头的绳不是拿来拴船的。船总要走，得让它解得开。我帮你在卷宗库顶上留一根？','harbor-coiler','rope'),
  merchant:desk('潮市寄卖匣','自由船盟 · 兑货','一只敞口的防水木匣，铜牌上用鱼骨划着今日的价。钱投左槽，货从右格拿。','prop:vault-chest-open',72),
  mentor:desk('甲板步轮','搬钟工 · 验步台','不敲钟的时候，搬钟工就踩着轮齿练步。踏空了没关系，木板底下是沙。','prop:wheel',92)},
 moonquay:{
  merchant:actor('量潮人·竹湾','七汊测水所','桩上两道白印，一道是咸水，一道是船吃的水。想先对付铺盾的，还是拿双叉的？我能换泊位，不能把敌人变没。','tide-sounder','sounding'),
  smith:desk('盐棚修具案','退潮行会 · 修具','长钳泡在淡水里，旁边挂着索恩寄来的工单。按旧价修，盐锈不加钱。','prop:desk',66),
  mentor:desk('试潮立桩','退潮行会 · 行步','漂桩上留下几道深脚印。领航人练到不惊动水面的蜻蜓，才准一个人掌舵。','prop:vault-relic',86)},
 frostwatch:{
  mentor:actor('雪线军医·绒枝','归旗营 · 救护棚','我不问你能撑几刀。壕沟背风处有个夹子，清了岗哨才够得着。要是一时没药，把白布解下来。','frost-medic','care'),
  smith:desk('哨火铁墩','归旗营 · 兵器修整','老铁墩烧得比营帐暖和。索恩的寄件压在旗轴下面，别把它当炉纸。','prop:vault-altar',83),
  merchant:desk('远行寄补箱','北线驮队 · 补给','箱盖上刻着一行小字：烬魂压在最后一格，冻硬了也算数。','prop:vault-chest',74)}
};
const hostArt:Record<string,{texture:string;path:string}>={scribe:{texture:'npc:scribe',path:'assets/world/gray-scribe.webp'},pilot:{texture:'npc:pilot',path:'assets/world/moon-pilot.webp'},standard:{texture:'npc:standard',path:'assets/world/snow-standard.webp'}};
export function districtDesk(town:string,id:string):LocalDesk|undefined{return districts[town]?.[id];}
export function districtStation(town:string,service:DistrictService):string|undefined{return Object.entries(districts[town]??{}).find(([,desk])=>desk.service===service)?.[0];}
export function districtHostArt(id:string){return hostArt[id];}
