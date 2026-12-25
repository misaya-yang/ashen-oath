import type {Frontier} from './frontiers';
import type {RoomDefinition} from './content';
import type {CampaignState} from '../domain/types';
import {GEAR_SLOTS,type GearSetId} from './gearConfig';
import world from './world-content.json';

// A new expedition can opt into the siege-length duel. Officer hunts, Explore,
// and excursions already in an older save keep their original authored contract.
export const marshalStamina={
 standard:{health:5.15,guard:2.6,strike:1.48,verdict:2.7,secondAt:.46},
 challenge:{health:4.60,guard:1.40,strike:.64,verdict:3,secondAt:.48},
} as const;
// Red Crown's overlapping attacks use a lower base than Snow Banner's
// telegraphed verdict. These are encounter values, not per-hero adjustments.
export const standardMarshalPressure=(army:number)=>army===4?.97:army===3?1.35:1;


type Company={
 key:keyof typeof world.dungeons;name:string;story:string;set:GearSetId;ink:string;
 soldiers:Frontier['elite'][];roster:[captain:string,place:string,crime:string][];
};
export const armies:Company[]=[
 {key:'rootcourt',name:'逐火牙军',set:'hearth',ink:'#eda15e',story:'盗火者带着犬群走在炭车前面。它们嗅到的不是火，是灯下写着的人名。',
  soldiers:['thornhound','ashbone','cinderbow','ember_pot','rootguard','wick_choirmaster'],
  roster:[
   ['青鬣','猎坑','把林里的路钉成一座笼子'],['结草娘','草人坡','给失踪的孩子各扎了一个替身'],
   ['熏烛','守灰亭','用弩箭挨家射灭门灯'],['剪尾','长根洞','割走了猎犬的影子'],
   ['走山','背炭岭','赶着炭车从难民背后碾过'],['吞薪客','无烟窑','把炭工的工牌投进火里'],
   ['返牙','归巢道','顺着猎人的足迹追杀家属'],['巢母槐音','万枝巢','拿失踪者的名字孵出新的猎群']
  ]},
 {key:'belltower',name:'缄声仪仗',set:'vigil',ink:'#d5b7fe',story:'一支送葬队伍走了三年。队末的人把街上的声音都收走，队首的人却始终不肯下葬。',
  soldiers:['bellpilgrim','moth','censer','toll_sawyer','bellsentinel','wick_choirmaster'],
  roster:[
   ['栅门生','抬棺井','截断了最后的出殡路'],['双唇使','回声阁','用两张嘴发出相反的撤退令'],
   ['裂钹','唱经桥','拿孩童的尖叫试音'],['替哭人','倒吊堂','把哭声缝在活人的影子上'],
   ['锣背','沉音甬道','用脚步震塌地窖'],['止乐','息声井','逼唱诗班一口气唱到失声'],
   ['折返钟','长索间','让每次报丧都再响一遍'],['仪典官弦柩','空棺礼堂','要你替她走完送葬的最后一步']
  ]},
 {key:'tidalwell',name:'逆帆众',set:'gale',ink:'#75daca',story:'船底朝上，旗子在水里飘。每夜潮水漫过渡口，码头就少一户人家。',
  soldiers:['harpooner','drownedglider','moon_fork','salt_lamplighter','brineknight','tidepriest'],
  roster:[
   ['拔锚','枯港','把船锚钉进难民的筏子'],['旗鳐','涡眼桥','调换了深浅水标'],
   ['水镜夫人','观潮座','用镜光把船引向礁石'],['拖鳞','水下街','用网兜走没来得及上岸的人'],
   ['断舷','折桨台','掀翻过江的药船'],['白沫','盐水池','封住了避潮门的门闩'],
   ['回潮刃','赶海滩','在退潮时逆袭打捞队'],['倒悬船长泊夜','倒桅湾','把整条街写进了船员名册']
  ]},
 {key:'bonepass',name:'白脊哨队',set:'reliquary',ink:'#92caff',story:'他们先为行军的人指路，再把过岭的人头换成军饷。如今风雪里仍有人举着白旗。',
  soldiers:['frostdead','icecharger','frostseer','white_flag','bonewyrm','flag_buckler'],
  roster:[
   ['刺雪','断桥头','拔掉雪桥的最后一根桩'],['旗眼','双烽岗','给冻僵的人指向两条死路'],
   ['冰轮','照夜塔','把送信人钉在月光下'],['雪埋人','封喉崖','让雪里的脚印走反方向'],
   ['鸣峭','碎骨隘','赶在援兵抵达前制造雪崩'],['借暖鬼','褪色营','收走了伤员的最后一块毡'],
   ['狼哨','倒旗峡','假借换防令折返追杀'],['总旗寒骨','无归雪关','把长眠的同袍也算在了饷册里']
  ]},
 {key:'sunworks',name:'铸日囚军',set:'breaker',ink:'#fa9264',story:'逃工的人都被铸进新的兵器。找到他们的编号，把那些仍然发烫的铁送回故乡。',
  soldiers:['forgesmith','furnaceimp','moltenarcher','ember_pot','suncolossus','chain_custodian'],
  roster:[
   ['烙印师','铜字库','把编号烙在新生儿的手心'],['掌钳','交错轨','焊死了废料场的大门'],
   ['长昼眼','聚光室','监视每一双停下的手'],['封钉','合模巷','把工人的影子压在冲床下'],
   ['大砧','炉腹','将逃亡者锻成脚镣'],['引火芯','流焰池','烧掉了调离工棚的命令'],
   ['折铁','返料道','劫回运送遗物的队伍'],['监工赤冕','烈日行刑场','正等着最后一炉兵器开口说话']
  ]},
 {key:'hollowthrone',name:'无字近卫',set:'astral',ink:'#dfacd9',story:'他们曾宣誓不向空位跪拜。誓纸被撕去了一个字，所有人就这样跪了三百年。',
  soldiers:['hollowblade','ringshade','starseer','flag_buckler','oathbreaker','unwritten_shadow'],
  roster:[
   ['石笔','题名台','把离城人的名字勾掉'],['二心','合誓廊','强令双生子共用一个名字'],
   ['墨瞳','倒星台','以星光寻找擅自改名的人'],['剜字匠','失语堂','抹去所有拒绝的字句'],
   ['碎阶使','万阶梯','拆掉了平民登殿的石阶'],['寂誓','跪石庭','让所有证人永远保持沉默'],
   ['返书刀','藏简阁','把所有上诉原路退回'],['末席空言','无字王庭','仍在等你替空位写下第一道诏书']
  ]}
];
export interface NightHunt extends Frontier {
 army:number;rank:number;captain:string;crime:string;
}
const paths=[
 ['入口','栅门','巡狩'],['前哨','分水岭','断旗台','合流'],['暗道','镜廊','灯盏','远射台'],
 ['营外','背街','密哨','追迹'],['长坡','断阶','低谷','鸣地'],['灰场','风口','炉栅','风眼','寂地'],
 ['下道','伏哨','狭口','折返','绝路'],['前庭','执旗阵','传令间','长夜','候刑台','近卫庭']
];
const packs=['ab ca','bcda ba','aae dc','cb af cb','dbc edb','ed ca fb','abd fd ae','bf caa edc'];
const required=[0,0,0,2,2,2,4,6];
// Each company has one early scout and one specialist: the remaining five are
// optional contracts. IDs, room definitions, earned seals and old six-seat keys stay intact.
const commandRanks:readonly (readonly [number,number])[]=[[0,4],[1,5],[2,4],[0,5],[1,4],[2,5]];
export function nightRole(site:NightHunt):'captain'|'marshal'|'bounty'{
 return site.rank===7?'marshal':commandRanks[site.army].includes(site.rank)?'captain':'bounty';
}
export function nightCommand(army:number){
 return commandRanks[army].map(rank=>nightHunts[army*8+rank]);
}
export function preferNight(posts:readonly NightHunt[]){
 return posts.find(h=>nightRole(h)==='marshal')??posts.find(h=>nightRole(h)==='captain')??posts[0];
}
export function huntGate(site:NightHunt,state:Pick<CampaignState,'clears'>){
 if(site.army!==0&&!(state.clears[site.parent]>0))return '通关「'+world.dungeons[armies[site.army].key].name+'」';
 const cleared=(h:NightHunt)=>state.clears[h.id]>0;
 if(cleared(site))return '';
 const command=nightCommand(site.army),[first,second]=command;
 const legacy=nightHunts.filter(h=>h.army===site.army&&h.rank<site.rank&&cleared(h)).length;
 if(legacy>=required[site.rank]||command.every(cleared)||cleared(nightHunts[site.army*8+7]))return '';
 if(site.id===second.id&&cleared(first))return '';
 if(site.rank===7||site.id===second.id)return '先击破核心领队 · '+(cleared(first)?second:first).captain;
 return '再击破前列 '+(required[site.rank]-legacy)+' 席';
}
function operation(army:number,rank:number):NightHunt{
 const faction=armies[army],parent=faction.key,d=world.dungeons[parent];
 const [captain,name,crime]=faction.roster[rank],id='frontier_night'+army+rank;
 const route=paths[rank],local=faction.soldiers;
 const rooms:RoomDefinition[]=route.map((title,index)=>{
   const key='post'+index,groups=packs[(index*3+rank+army)%packs.length].split(' ');
   const foes=groups.flatMap((g,pack)=>Array.from(g,(ch,i)=>{
     const offset=(pack+army+rank)%3;
     const x=[483,676,925,1094][i]+((index+army)%3-1)*51;
     const y=[383,447,512][(i+offset)%3];
     return {type:local[ch.charCodeAt(0)-97],pack,x,y};
   }));
   return {key,sceneId:'d_'+id+'_'+key,name:name+' · '+title,foes,width:1340+70*((index+rank)%4),
     waves:true,exits:[index===route.length-1?'chief':'post'+(index+1)]};
 });
 // Long routes contain a detour to destroy the commander's honour guard.
 // Fighters bypassing the detour face that guard together with the boss.
 if(rank>=3){
   const gate=rooms[1],next=gate.exits[0];
   gate.exits.push('ward');gate.exitLabels={[next]:'直取主将',ward:'拆阵 · 锁定部位'};
   gate.forkHint='下路拆除亲卫，锁定掉落部位。上路直接迎战。';
   rooms.splice(2,0,{key:'ward',sceneId:'d_'+id+'_ward',name:'截断援路',width:1510,exits:[next],
     optional:true,waves:true,feature:'拔掉军旗，遣散亲卫',
     objects:[{id:id+'-standard',name:'拔旗',prop:'banner',message:'军旗已倒，亲卫正在撤离。',x:880,y:436}],
     foes:[{type:local[4],x:566,y:466,pack:0},{type:local[2],x:954,y:388,pack:0},
       {type:local[1],x:502,y:403,pack:1},{type:local[3],x:813,y:480,pack:1},{type:local[0],x:1051,y:395,pack:1}]});
 }
 rooms.push({key:'chief',sceneId:'d_'+id+'_chief',name:'决战 · '+captain,chief:true,feature:crime,width:1650,exits:[],
   foes:rank>=3?[{type:local[1],x:533,y:507,pack:0},{type:local[2],x:1208,y:383,pack:0}]:[]});
 return {id,army,rank,rooms,captain,crime,parent,name,town:d.town,mission:d.mission,chapter:d.chapter,region:d.region,
  side:true,deep:rank>=3,level:d.level+Math.floor(rank*1.6),elite:local[[0,1,2,3,4,5,0,4][rank]],
  set:faction.set,preferred:GEAR_SLOTS[(rank+army)%GEAR_SLOTS.length],hook:faction.story,objective:'讨伐'+captain,
  salvage:d.salvage,firstItem:d.salvage,bossXP:Math.ceil(d.bossXP*.46),firstXP:Math.ceil(d.firstXP*.37)};
}
export const nightHunts=armies.flatMap((a,i)=>a.roster.map((_,r)=>operation(i,r)));
const index=new Map(nightHunts.map(h=>[h.id,h]));
export const nightHunt=(id:string)=>index.get(id);
