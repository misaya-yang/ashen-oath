import type {RoomDefinition,RoomObject} from './content';
import type {Frontier} from './frontiers';
import {GEAR_SLOT_CONFIG,type GearSlot} from './gearConfig';
import world from './world-content.json';

export type CrossingSlug='comb'|'pendulum'|'keel'|'whiteout'|'sluice'|'masque';
export interface Crossing extends Frontier {
  slug:CrossingSlug;
  preferred:GearSlot;
  roadLabel:string;
  riskLabel:string;
  roadText:string;
  riskText:string;
  roadEnding:string;
  riskEnding:string;
}

type Foe=Frontier['elite'];
type Pack=[type:Foe,x:number,y:number][];
type Stage=Omit<RoomDefinition,'sceneId'>;
type Detail=Pick<Stage,'objects'|'escort'|'archetype'>;
type Contract=Pick<Crossing,'name'|'slug'|'elite'|'set'|'preferred'|'hook'|'objective'|'roadLabel'|'riskLabel'|'roadText'|'riskText'|'roadEnding'|'riskEnding'> & {
  parent:keyof typeof world.dungeons;
  stages:Stage[];
};

function field(key:string,name:string,width:number,next:string,feature:string,packs:Pack[],detail:Detail={}):Stage{
  const foes=packs.flatMap((group,pack)=>group.map(([type,x,y])=>({type,x,y,pack})));
  const exits=next==='fork'?['road','risk']:[next];
  return {key,name,width,exits,feature,foes,waves:packs.length>1,archetype:'combat',...detail};
}
function arena(name:string,feature:string):Stage{
  return {key:'chief',chief:true,name,width:1580,exits:[],feature,foes:[],archetype:'boss'};
}
function act(id:string,prop:'desk'|'wheel'|'vault-votive'|'banner'|'vault-chest'|'cage',x:number,y:number,name:string,message:string):RoomObject{
  return {id:'cross-'+id,prop,x,y,name,message};
}
function route({stages,parent,...story}:Contract):Crossing{
  const d=world.dungeons[parent],id='frontier_cross_'+story.slug;
  const slot=GEAR_SLOT_CONFIG[story.preferred].label;
  const rooms=stages.map(r=>{
    const fork=r.exits.length===2?{
      exitLabels:{road:story.roadLabel+' · 补缺',risk:story.riskLabel+' · '+slot},
      forkHint:'上路'+story.roadLabel+'补缺。下路'+story.riskLabel+'锁定'+slot+'。'
    }:{};
    return {...r,...fork,...(r.key==='risk'?{optional:true}:{}),sceneId:'d_'+id+'_'+r.key};
  });
  return {...story,id,parent,region:d.region,town:d.town,mission:d.mission,chapter:d.chapter,
    side:true,deep:true,level:d.level+3,salvage:d.salvage,firstItem:d.salvage,
    firstXP:Math.round(d.firstXP*.56),bossXP:Math.round(d.bossXP*.65),rooms};
}

// The woods, pass and theatre have two independent stretches after the fork.
// In the other three districts both crews must still finish the same job.
export const crossings:Crossing[]=[
  route({
    slug:'comb',parent:'rootcourt',name:'蜜烬蜂场',set:'hearth',preferred:'weapon',elite:'moth',
    hook:'蜂农借你的刀削下一角蜜蜡。蜡还没落地，里面传出了他女儿的咳嗽声。',
    objective:'顺着病蜂找到封住孩子声音的母巢，把那声咳嗽带回家。',
    roadLabel:'送蜂农',riskLabel:'焚毒巢',
    roadText:'护送蜂农走树洞，决战依次踩亮两枚蜜印。',
    riskText:'抢下炭火烧巢，决战只需踩一枚蜜印。',
    roadEnding:'蜂农贴着树皮吹了声口哨。女儿隔着院墙吹了回来，调子还跑得和从前一样远。',
    riskEnding:'火里飞出最后一只蜂。它停在女孩掌心，等她说完第一句话，才抖落翅膀上的灰。',
    stages:[
      field('hives','倒悬蜂箱',1340,'press','截犬再追弓手',[
        [['thornhound',463,442],['ashbone',624,503],['cinderbow',842,388],['cinderbow',985,511]],
        [['moth',364,390],['thornhound',534,505],['rootguard',711,434],['ember_pot',935,491]]
      ]),
      field('press','压蜡坊',1440,'fork','火道击敌溅燃',[
        [['ashbone',531,450],['ember_pot',678,397],['moth',764,495],['ashbone',894,434]],
        [['rootguard',586,444],['thornhound',396,507],['moth',843,382],['cinderbow',1052,507]]
      ],{objects:[act('wax','desk',813,422,'捻开蜡封','一颗乳牙陷在蜡里。蜂农把火折子递给你，自己摸向树洞。')]}),
      field('road','细根小径',1420,'hollow','护送养蜂人',[
        [['thornhound',438,399],['thornhound',512,504],['ember_pot',678,448],['cinderbow',922,410]]
      ],{escort:{name:'养蜂人',body:'wanderer',start:286,end:1058,y:453}}),
      field('risk','悬巢火梯',1510,'thorn','碎双灯再焚巢',[
        [['moth',489,442],['ember_pot',643,515],['rootguard',780,418],['moth',991,396]],
        [['thornhound',354,391],['moth',564,501],['moth',712,410],['ember_pot',948,451],['cinderbow',1121,501]]
      ],{archetype:'hazard',objects:[act('nest','vault-votive',1051,426,'引火焚巢','第一枚蜜印蜷成了灰。松烟里传来一声短促的咳嗽。')]}),
      field('hollow','藏声树洞',1310,'grove','绕盾追蛾',[
        [['rootguard',507,387],['moth',725,408],['moth',733,515],['thornhound',457,502]]
      ]),
      field('thorn','焦刺蜂径',1410,'grove','打断火瓮引线',[
        [['ember_pot',506,472],['thornhound',598,393],['moth',802,484]],
        [['moth',304,397],['rootguard',631,451],['ember_pot',849,508],['ember_pot',1026,390]]
      ]),
      field('grove','返蜜深林',1550,'chief','追击弓手',[
        [['rootguard',513,418],['cinderbow',804,390],['cinderbow',814,505],['thornhound',681,468]],
        [['cinderbow',281,482],['moth',525,389],['rootguard',793,438],['cinderbow',1102,510]]
      ]),
      arena('琥珀树心','踩亮青色蜜印')
    ]
  }),
  route({
    slug:'pendulum',parent:'belltower',name:'逆摆钟楼',set:'reliquary',preferred:'charm',elite:'bellsentinel',
    hook:'抬棺的人已经从巷口经过了九次。第十次，棺材里伸出一只手，把挽联翻了个面。',
    objective:'找到被偷走的一刻钟，让这支送葬队走到巷尾。',
    roadLabel:'转响钟',riskLabel:'拆配重',
    roadText:'用旧钟唤醒抬棺人，决战跳过往返两摆。',
    riskText:'穿过摆锤卸下配重，决战只需躲开去程。',
    roadEnding:'巷尾的孩子终于等到了送葬队。他把一枚铜扣放上棺盖，说这是父亲借给他的最后一刻钟。',
    riskEnding:'配重触地，九声钟响叠成一声。抬棺人踏出巷口时，都下意识地多等了半步。',
    stages:[
      field('procession','九过长巷',1580,'rope','截住司铃',[
        [['bellpilgrim',480,457],['censer',636,411],['censer',713,507],['wick_choirmaster',939,436]],
        [['moth',392,505],['bellpilgrim',640,389],['bellpilgrim',751,459],['censer',1022,488]]
      ]),
      field('rope','铅索厅',1400,'loft','钟响前击圈内敌',[
        [['bellpilgrim',508,393],['bellpilgrim',583,500],['bellsentinel',705,444],['censer',896,496]],
        [['moth',416,410],['wick_choirmaster',763,512],['moth',892,447]]
      ]),
      field('loft','迟到的报时台',1360,'fork','查挽联',[
        [['bellsentinel',512,416],['bellpilgrim',617,499],['moth',775,395],['bellpilgrim',880,489]]
      ],{objects:[act('hour','banner',872,462,'翻看挽联','两边都是一个人的名字，一边写着午时三刻，一边写着午时四刻。')]}),
      field('road','旧钟摇架',1360,'dial','碎灯震纸犬',[
        [['wick_choirmaster',547,399],['bellpilgrim',639,486],['moth',784,447],['censer',897,507]]
      ],{archetype:'hazard',objects:[act('chime','wheel',939,453,'转动钟架','棺木外传来九声哈欠。有人说，再往前走就该下坡了。')]}),
      field('risk','砝码竖井',1550,'dial','拆下配重',[
        [['bellsentinel',520,456],['bellpilgrim',648,384],['censer',785,512],['wick_choirmaster',956,443]],
        [['censer',340,505],['moth',529,396],['bellsentinel',736,441],['bellpilgrim',1002,494]]
      ],{objects:[act('counterweight','wheel',991,430,'解开铅索','铅块一落，钟摆撞进了石墙。它再也摆不回来了。')]}),
      field('dial','表盘背面',1460,'bier','逼敌入钟圈',[
        [['censer',431,396],['censer',499,512],['bellpilgrim',650,442],['moth',841,516]],
        [['bellpilgrim',504,481],['bellsentinel',682,403],['moth',928,448]]
      ]),
      field('bier','下坡道',1540,'chief','截住巡铃人',[
        [['bellpilgrim',476,514],['moth',583,395],['wick_choirmaster',753,463],['bellsentinel',922,409]]
      ]),
      arena('逆时悬厅','起跳避开钟摆')
    ]
  }),
  route({
    slug:'keel',parent:'tidalwell',name:'潮腹船坞',set:'gale',preferred:'boots',elite:'brineknight',
    hook:'检修船坞抽干了水，船底却响起了叩门声。三短一长，是船工要人放下吊梯的暗号。',
    objective:'从龙骨下面找回困在隔舱的铆工，别让最后一记锤声淹在水里。',
    roadLabel:'接吊梯',riskLabel:'放舱水',
    roadText:'保住吊梯直接接人，决战顺着两道退潮追击。',
    riskText:'闯入深舱拉开泄水闸，决战只留一道退潮。',
    roadEnding:'铆工脚刚落地，就沿着船壳又敲了三短一长。整条街的船一艘接一艘地答了。',
    riskEnding:'水里露出了失踪多年的船名。铆工摘下生锈的铜牌，说要把它钉回父亲的门楣上。',
    stages:[
      field('pier','空泊位',1480,'bilge','穿过双叉间隙',[
        [['harpooner',511,416],['drownedglider',664,501],['moon_fork',843,450],['drownedglider',1005,397]]
      ]),
      field('bilge','龙骨下的河',1450,'winch','站干道卷敌',[
        [['brineknight',526,388],['drownedglider',675,448],['harpooner',711,508],['moon_fork',927,406]],
        [['harpooner',348,510],['harpooner',601,399],['tidepriest',862,473]]
      ]),
      field('winch','断缆绞盘',1330,'fork','敲响绞盘',[
        [['moon_fork',467,503],['harpooner',694,408],['drownedglider',784,500],['moon_fork',966,444]]
      ],{objects:[act('knock','wheel',826,431,'敲响绞盘','三短一长。还有气力。吊梯卡在左舷，右边黑洞洞的舱里全是水。')]}),
      field('road','左舷吊梯',1380,'rib','挂回吊梯',[
        [['brineknight',473,463],['moon_fork',631,389],['harpooner',762,513],['drownedglider',911,444]]
      ],{objects:[act('ladder','wheel',923,461,'放下吊梯','梯绳忽地绷紧了。那人攥着柄断锤，一步一步爬上来。')]}),
      field('risk','右舷深舱',1610,'rib','碎灯再放水',[
        [['brineknight',497,506],['brineknight',650,390],['drownedglider',761,459],['tidepriest',994,485]],
        [['harpooner',368,392],['moon_fork',627,517],['moon_fork',877,394],['brineknight',954,458]]
      ],{archetype:'hazard',objects:[act('ballast','wheel',1073,427,'放掉压舱水','水线降了一道。一柄断锤从门缝里伸出来，死死勾住了门框。')]}),
      field('rib','翻船肋骨',1480,'plank','护送铆工',[
        [['drownedglider',522,460],['moon_fork',690,403],['drownedglider',714,517],['harpooner',905,472]]
      ],{escort:{name:'断锤铆工',body:'wanderer',start:283,end:1118,y:425}}),
      field('plank','最后一块跳板',1320,'chief','先攻咏者',[
        [['harpooner',487,498],['tidepriest',671,433],['brineknight',831,388],['drownedglider',964,512]]
      ]),
      arena('沉底的船心','追逐青色船心')
    ]
  }),
  route({
    slug:'whiteout',parent:'bonepass',name:'雪盲哨线',set:'vigil',preferred:'coat',elite:'frostseer',
    hook:'昨日巡哨的七个人都回来了，山上却还在挥第八面旗。下一班人已经跟着它走进了雪里。',
    objective:'赶在换岗之前找出多出来的旗，给雪里的巡哨指路。',
    roadLabel:'传炭火',riskLabel:'拔假旗',
    roadText:'把哨火送到山脊，决战认准短暂亮起的青旗。',
    riskText:'穿过伏兵拔掉假旗，决战真旗将持续发亮。',
    roadEnding:'山脊上的炭火亮起来，巡哨排成一列往回走。最后那人停了一下，替你守完了这班岗。',
    riskEnding:'假旗是七块旧披风缝的。哨兵认出了自己的补丁。他把旗拆开，一人分回一块。',
    stages:[
      field('tracks','八道脚印',1440,'drift','躲奔兽绕盾卒',[
        [['icecharger',524,406],['flag_buckler',633,493],['frostdead',789,447],['frostseer',966,394]],
        [['frostseer',319,505],['bonewyrm',710,405],['icecharger',892,451]]
      ]),
      field('drift','翻雪槽',1490,'ridge','借风跳起霜封',[
        [['frostdead',478,490],['frostdead',632,411],['icecharger',763,467],['frostseer',940,514]],
        [['icecharger',419,400],['frostseer',680,516],['bonewyrm',860,430]]
      ]),
      field('ridge','失向脊',1370,'fork','检查绳结',[
        [['flag_buckler',534,386],['frostdead',579,507],['icecharger',772,457],['flag_buckler',955,397]],
        [['icecharger',351,398],['bonewyrm',607,451],['frostseer',945,511],['frostseer',1040,393]]
      ],{objects:[act('signal','banner',843,432,'摸清绳结','七个人都用左手打结。第八面的结在右边，迎风怎么也解不开。')]}),
      field('road','风口炭盆',1340,'relay','点起哨火',[
        [['flag_buckler',487,481],['icecharger',636,418],['frostseer',789,502],['frostdead',956,388]]
      ],{objects:[act('coals','vault-votive',873,421,'捧起哨火','火星让风托上半空，有人从山的另一边晃了晃灯。')]}),
      field('risk','第八旗阵',1580,'ravine','碎灯拔旗',[
        [['flag_buckler',476,482],['flag_buckler',636,409],['frostseer',858,462],['frostseer',1019,386]],
        [['icecharger',384,406],['frostdead',568,513],['bonewyrm',785,450],['frostseer',987,395]]
      ],{archetype:'hazard',objects:[act('falseflag','banner',1035,448,'拔倒假旗','旗后有一块磨亮的冰，专偷青旗的光。真旗终于不再忽明忽暗了。')]}),
      field('relay','传火雪线',1480,'chief','护送哨火',[
        [['icecharger',463,504],['bonewyrm',653,435],['frostseer',907,390],['frostdead',958,499]]
      ],{escort:{name:'巡哨的火',body:'window-lamp',start:294,end:1140,y:464}}),
      field('ravine','碎冰窄口',1310,'chief','霜封奔兽',[
        [['icecharger',518,506],['icecharger',661,395],['frostdead',883,458]],
        [['frostseer',297,403],['icecharger',624,491],['icecharger',879,436],['bonewyrm',1061,383]]
      ]),
      arena('哨线尽头','青旗内站稳')
    ]
  }),
  route({
    slug:'sluice',parent:'sunworks',name:'赤砂铸渠',set:'breaker',preferred:'greaves',elite:'moltenarcher',
    hook:'矿工拿来一袋工钱。每花掉一枚，欠条上就多出一天工。袋底那枚还带着他拇指的纹路。',
    objective:'沿赤砂渠追到铸币炉，毁掉用手印刻成的钱模。',
    roadLabel:'夺底账',riskLabel:'开冷闸',
    roadText:'抢回炉工的底账，决战趁开炉击破铸模。',
    riskText:'逆砂渠引入冷水，决战铸模更容易击碎。',
    roadEnding:'工人把底账铺在炉前，一人认回一枚指印。轮到最后一个人时，师傅替他按了个沾灰的手掌。',
    riskEnding:'冷水把钱模激成碎片。孩子们在废砂里挑出那些不再烫手的铜钱，串成了工棚的第一串风铃。',
    stages:[
      field('wage','散钱坡',1400,'sieve','绕过火鬼追弩卫',[
        [['furnaceimp',470,443],['forgesmith',601,505],['moltenarcher',801,395],['furnaceimp',957,495]]
      ]),
      field('sieve','筛砂斗',1510,'prints','中线跃起借锤',[
        [['forgesmith',528,394],['furnaceimp',690,448],['forgesmith',788,510],['moltenarcher',979,420]],
        [['ember_pot',452,501],['suncolossus',712,448],['moltenarcher',891,386]]
      ]),
      field('prints','指纹浇床',1370,'vault','打散苦工',[
        [['forgesmith',490,395],['forgesmith',525,504],['ember_pot',711,408],['moltenarcher',909,503]]
      ],{objects:[act('print','desk',861,451,'取出废钱模','掌纹一圈套着一圈。最小的那枚，只够印出半个铜钱。')]}),
      field('vault','扣饷库',1520,'fork','借锤挑空巨卫',[
        [['suncolossus',628,457],['moltenarcher',839,388],['moltenarcher',906,503],['furnaceimp',451,488]]
      ]),
      field('road','藏账炉',1300,'cast','拦住火鬼',[
        [['furnaceimp',454,419],['furnaceimp',571,501],['forgesmith',715,444],['ember_pot',891,393]]
      ],{objects:[act('ledger','vault-chest',855,458,'夺回底账','第一页写着工钱，第二页写着棺钱。两个数一模一样。')]}),
      field('risk','返砂闸',1630,'cast','碎灯开闸',[
        [['furnaceimp',456,506],['suncolossus',689,445],['moltenarcher',846,393],['ember_pot',1013,517]],
        [['ember_pot',382,397],['forgesmith',605,511],['moltenarcher',789,446],['moltenarcher',989,511]]
      ],{archetype:'hazard',objects:[act('canal','wheel',1110,428,'开启冷闸','一声脆响沿着铸渠传过来。炉膛里的模子裂了。')]}),
      field('cast','铸渠尽头',1490,'chief','避瓮借锤',[
        [['flag_buckler',494,393],['flag_buckler',658,510],['ember_pot',821,443],['forgesmith',1052,401]],
        [['furnaceimp',415,502],['furnaceimp',560,398],['moltenarcher',827,450]]
      ]),
      arena('千手钱炉','破模后撤离')
    ]
  }),
  route({
    slug:'masque',parent:'hollowthrone',name:'倒影剧院',set:'astral',preferred:'weapon',elite:'hollowblade',
    hook:'女伶来敲门时，屋里已经坐着一模一样的她。一个说自己忘了词，另一个说自己从来没上过台。',
    objective:'穿过台前与幕后，查明最后一句台词该由谁来唱。',
    roadLabel:'送真身',riskLabel:'拆镜台',
    roadText:'陪女伶去台口，决战把追来的影子引进青镜。',
    riskText:'攻破镜台，决战影子会直接锁进青镜。',
    roadEnding:'女伶把最后一句留给了影子。灯灭以后，幕布后面传出两个人道晚安的声音。',
    riskEnding:'碎镜里映出了满堂空椅。她拣起半面镜子，说下次演出要给另一个自己留个座。',
    stages:[
      field('ticket','对折戏票',1340,'wing','打断观星者',[
        [['hollowblade',482,455],['ringshade',638,395],['ringshade',760,505],['starseer',963,430]]
      ]),
      field('wing','两面侧台',1500,'fork','隔碑击敌聚怪',[
        [['ringshade',517,400],['hollowblade',631,496],['starseer',776,385],['ringshade',942,463]],
        [['hollowblade',412,509],['oathbreaker',751,450],['starseer',948,390]]
      ],{objects:[act('script','desk',943,444,'拼合两张戏票','同排同座。背面一张写着「入场」，另一张写着「回家」。')]}),
      field('road','卸妆阁',1400,'booth','护送女伶',[
        [['ringshade',467,413],['hollowblade',615,493],['hollowblade',753,398],['starseer',1017,478]]
      ],{escort:{name:'失声女伶',body:'wanderer',start:288,end:1040,y:451}}),
      field('risk','背光镜台',1630,'mirror','碎灯拆镜',[
        [['oathbreaker',543,453],['starseer',758,394],['ringshade',909,515],['starseer',1015,432]],
        [['ringshade',375,397],['ringshade',565,521],['hollowblade',709,446],['starseer',1040,403]]
      ],{archetype:'hazard',objects:[act('mirror','wheel',1120,446,'卸下镜台','镀银的背板滑了下来。台上只剩一小面青镜，留给无处可去的影子。')]}),
      field('booth','无人提词间',1320,'chorus','先击观星者',[
        [['starseer',493,389],['ringshade',674,457],['ringshade',787,500],['starseer',881,403]]
      ]),
      field('mirror','镜片回廊',1470,'chorus','碎镜聚敌',[
        [['ringshade',514,514],['ringshade',615,387],['ringshade',786,452]],
        [['ringshade',359,439],['ringshade',617,512],['ringshade',785,381],['hollowblade',937,453]]
      ]),
      field('chorus','末幕合唱席',1550,'chief','绕后破剑阵',[
        [['hollowblade',492,392],['hollowblade',588,516],['oathbreaker',774,458],['starseer',1028,408]]
      ]),
      arena('缺席的主角','定影后撤离')
    ]
  }),
];
const index=new Map(crossings.map(site=>[site.id,site]));
export const crossing=(id:string):Crossing|undefined=>index.get(id);
