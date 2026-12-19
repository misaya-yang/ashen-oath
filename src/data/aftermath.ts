import type {RoomDefinition,RoomObject} from './content';
import type {Frontier} from './frontiers';
import {GEAR_SLOT_CONFIG,type GearSlot} from './gearConfig';
import world from './world-content.json';

type Formation=[enemy:Frontier['elite'],x:number,y:number][];
type Stage=Omit<RoomDefinition,'sceneId'>;
type Extras=Pick<Stage,'objects'|'escort'|'width'|'exitLabels'|'forkHint'>;
type Dispatch=Pick<Frontier,'name'|'set'|'elite'|'hook'|'objective'> & {
  parent:keyof typeof world.dungeons;
  preferred:GearSlot;
  choice:[road:string,risk:string];
  rooms:Stage[];
};

function room(key:string,name:string,exits:string[],feature:string,groups:Formation[],extra:Extras={}):Stage{
  const foes=groups.flatMap((group,pack)=>group.map(([type,x,y])=>({type,x,y,pack})));
  return {key,name,exits,feature,foes,waves:groups.length>1,...(key==='risk'?{optional:true}:{}),...extra};
}
function chief(name:string,width:number,guards:Formation):Stage{
  return {...room('chief',name,[],'',[guards],{width}),chief:true};
}
function mark(id:string,prop:'wheel'|'vault-votive'|'vault-chest'|'banner'|'desk'|'cage',x:number,y:number,name:string,message:string):RoomObject{
  return {id:'after-'+id,prop,x,y,name,message};
}

// Both doors lead to a complete ending. Campaign records the first resolved
// branch, so neither map completion nor the payout requires visiting both.
function dispatch(key:string,{rooms,choice,...route}:Dispatch):Frontier{
  const id='frontier_after_'+key;
  const {town,chapter,mission,region,level,salvage,firstXP,bossXP}=world.dungeons[route.parent];
  const [road,risk]=choice,slot=GEAR_SLOT_CONFIG[route.preferred].label;
  return {...route,id,town,chapter,mission,region,side:true,deep:true,level:level+3,
    salvage,firstItem:salvage,firstXP:Math.round(firstXP*.45),bossXP:Math.round(bossXP*.55),
    rooms:rooms.map(r=>{
      const fork=r.exits.includes('road')&&r.exits.includes('risk');
      const decision=fork?{exitLabels:{road:road+' · 补缺',risk:risk+' · '+slot},
        forkHint:'上路'+road+'补缺。下路'+risk+'锁定'+slot+'，守将可召追兵。'}:{};
      return {...r,...decision,sceneId:'d_'+id+'_'+r.key};
    })};
}

export const aftermathRoutes:Frontier[]=[
  dispatch('wick',{
    parent:'rootcourt',name:'余烬驿站',elite:'thornhound',set:'vigil',preferred:'weapon',choice:['守货','追车'],
    hook:'石砚认得灯柱下的三道炭印。那是驮队的求救记号。最后一道刻在封死的换马驿里。',
    objective:'守住驮队的货箱，或追上引开猎犬的空车。',
    rooms:[
      room('post','三道炭印',['road','risk'],'从两股犬群之间切入，截住放箭的人',[
        [['thornhound',557,393],['thornhound',622,493],['cinderbow',937,445]],
        [['ashbone',374,507],['ember_pot',662,410],['cinderbow',920,490]],
      ],{objects:[mark('tracks','banner',834,461,'解开驿旗','“货在后院。我驾着空车往前跑，能引开几条算几条。”车夫把字写在了旗背上。')]}),
      room('road','留守货棚',['stable'],'守三拨扑袭，别让火瓮逼进角落',[
        [['ashbone',427,444],['thornhound',767,505]],
        [['ember_pot',409,394],['ashbone',783,450],['ashbone',911,503]],
        [['cinderbow',363,494],['thornhound',780,403],['thornhound',986,468]],
      ],{objects:[mark('cargo','vault-chest',659,414,'收好名牌箱','一整箱炭工名牌，最上面那块刻着石砚的名字。马厩里有人小声叫他。')]}),
      room('risk','脱辕长坡',['stable'],'穿过箭线追上马车，提防身后扑来的猎犬',[
        [['cinderbow',736,388],['thornhound',815,502],['cinderbow',1198,502],['ashbone',1051,415]],
        [['thornhound',395,398],['ember_pot',898,487],['rootguard',1108,440],['thornhound',1301,504]],
      ],{width:1660,objects:[mark('brake','wheel',1243,426,'扳住车闸','空车在崖边停住。车夫从底下爬出来，怀里死死抱着一副烧红的狗项圈。')]}),
      room('stable','无马的厩舍',['chief'],'让追兵踩进炭火，再去开马栏',[
        [['ashbone',418,502],['ember_pot',603,455],['ashbone',736,407],['cinderbow',939,444]],
      ],{objects:[mark('stable','cage',892,465,'卸下栏栅','失踪的驮队都躲在草料底下。最后一人钻出来时，门外响起了拖链声。')]}),
      chief('焦蹄跑场',1580,[['cinderbow',1072,398],['ashbone',562,507]]),
    ],
  }),
  dispatch('rope',{
    parent:'belltower',name:'悬音船坞',elite:'censer',set:'astral',preferred:'coat',choice:['拆舷','救人'],
    hook:'弦伯把耳朵贴上新接的钟索，听见三短两长。港工被封在倒悬的船腹里，正拿扳手敲船骨。',
    objective:'沿钟索找人。从外侧拆舷，或跟着领班往船腹深处搜。',
    rooms:[
      room('keel','吊船龙骨',['hull'],'近处盾墙挡路，先绕到司铃的身后',[
        [['bellpilgrim',457,443],['bellpilgrim',604,489],['wick_choirmaster',949,409]],
        [['moth',391,506],['censer',791,396],['moth',960,465]],
      ],{objects:[
        mark('port','wheel',488,392,'锁紧左索','左舷的晃动停住了。一把扳手从缝里递出来。'),
        mark('starboard','wheel',945,500,'锁紧右索','右索咬紧了齿轮。现在能从龙骨爬进船舱。'),
      ]}),
      room('hull','倒扣底舱',['road','risk'],'冲过食音蛾群，找到敲船的领班',[
        [['moth',488,390],['moth',610,503],['moth',820,435],['censer',984,505]],
      ],{objects:[mark('foreman','cage',793,463,'撬开隔仓','领班伸出一只满是油污的手。“拆掉外舷让大家滑下去，或者跟我钻进去，一个个接。”')]}),
      room('road','铆钉架',['chief'],'绕盾拆去外舷，给港工铺一条滑道',[
        [['bellpilgrim',494,407],['censer',827,504],['bellpilgrim',932,432]],
      ],{objects:[mark('rivets','wheel',828,453,'卸下铆钉','舷板接成一座浮桥。一个孩子抱着铜钟跑在最前头，身后跟着满船的工人。')]}),
      room('risk','船腹人梯',['chief'],'护送领班，司铃一抬手就贴身打断',[
        [['wick_choirmaster',803,395],['bellpilgrim',533,447],['moth',971,503]],
        [['censer',379,492],['moth',674,389],['wick_choirmaster',1107,442],['bellpilgrim',977,512]],
      ],{width:1510,escort:{name:'船坞领班',body:'wanderer',start:303,end:1072,y:451}}),
      chief('铸钟绞盘',1480,[['moth',481,391],['bellpilgrim',665,505]]),
    ],
  }),
  dispatch('raft',{
    parent:'tidalwell',name:'沉帆鱼市',elite:'brineknight',set:'hearth',preferred:'charm',choice:['截舟','夺网'],
    hook:'晚萤递来一截鱼线，线头绑着一张泡烂的粮票。退潮后，有人在废鱼市把口粮装船运走。',
    objective:'拦下运粮船或兜起沉网，在鱼市找到收走粮票的人。',
    rooms:[
      room('pier','断帆浮埠',['road','risk'],'双叉分向两侧，沿中线逼近',[
        [['moon_fork',937,448],['drownedglider',493,388],['drownedglider',630,502]],
        [['harpooner',407,397],['brineknight',814,438],['moon_fork',1105,503]],
      ],{width:1480}),
      room('road','横渡盐舟',['auction'],'截断船队，身后还有第二批叉手',[
        [['brineknight',458,445],['harpooner',828,397],['harpooner',952,499]],
        [['harpooner',369,489],['drownedglider',733,397],['moon_fork',953,449]],
      ],{objects:[mark('anchor','wheel',901,420,'拧落船锚','船身猛地一歪，谷粒从舱板夹缝里漏了出来。有人踩着船舷往叫价台逃。')]}),
      room('risk','鱼骨吊楼',['net'],'冲破双盾封口，夺回沉网的绞索',[
        [['brineknight',494,396],['brineknight',578,488],['moon_fork',871,453],['drownedglider',1036,502]],
        [['drownedglider',403,452],['tidepriest',853,408],['harpooner',1077,488]],
      ],{objects:[mark('net','wheel',902,457,'摇起沉网','铅坠砸在地板上，声音是空的。秤房里还堆着一箱。')]}),
      room('net','漏水秤房',['auction'],'先压住秤台两头的远射，再取粮票',[
        [['moon_fork',416,402],['drownedglider',623,490],['harpooner',1018,489]],
      ],{objects:[mark('tokens','vault-chest',779,490,'剖开铅坠','粮票裹成一卷又一卷，各自盖着三个码头的印章。最外层是拍卖人的青铜印。')]}),
      room('auction','潮下叫价台',['chief'],'躲开浮灵后扑，逼退拍卖人的护卫',[
        [['harpooner',613,392],['drownedglider',725,505],['brineknight',904,437]],
        [['drownedglider',483,491],['moon_fork',933,407],['drownedglider',1090,496]],
      ],{objects:[mark('buyers','desk',953,461,'核对买主','每一笔都写着同一个买主。晚萤把账簿翻到末页，摁印的手套还滴着盐水。')]}),
      chief('空网税关',1450,[['harpooner',994,389],['moon_fork',1155,497]]),
    ],
  }),
  dispatch('beacon',{
    parent:'bonepass',name:'星陨雪营',elite:'frostseer',set:'gale',preferred:'boots',choice:['熄火','救援'],
    hook:'朔羽带回一截冻裂的旗杆。援军跟着另一簇烽火走进了冰裂谷。雪地上，只有进山的脚印。',
    objective:'灭掉山脊的假信号，或从冰下穿过兽群救出掉队人。',
    rooms:[
      room('sign','北偏星标',['road','risk'],'先看雪线两侧的冲锋，再夺回星标',[
        [['icecharger',730,389],['icecharger',934,504],['frostdead',483,452]],
        [['frostseer',1048,397],['flag_buckler',777,451],['frostdead',479,513]],
      ],{width:1450,objects:[mark('star','banner',1010,453,'对准北星','星旗重新指向山口。雪坡背面冒起了几缕青烟，底下传来急促的敲冰声。')]}),
      room('road','冷焰哨口',['ridge'],'在卜者身边打断施法，熄掉冷焰',[
        [['frostdead',430,436],['frostseer',829,393],['icecharger',1009,502]],
      ],{objects:[mark('decoy','vault-votive',887,462,'罩住假烽火','蓝火一暗，山下的队伍便停住了脚步。还差一面指路的旗。')]}),
      room('ridge','回望山脊',['chief'],'顶住迎头冲锋，给援军指路',[
        [['icecharger',758,429],['frostdead',871,503],['icecharger',1133,388]],
      ],{width:1560,objects:[mark('trail','banner',1116,461,'立起归营旗','风把旗吹展。远处一盏、两盏、三盏提灯转过头来，跟上了朔羽。')]}),
      room('risk','蓝冰裂谷',['chief'],'三拨奔兽挤在窄谷，借盾卒转身时换边',[
        [['icecharger',691,397],['flag_buckler',478,463],['icecharger',968,510]],
        [['frostseer',366,399],['icecharger',876,487],['icecharger',1066,397]],
        [['flag_buckler',454,498],['frostdead',658,392],['frostseer',912,511],['icecharger',1051,429]],
      ],{objects:[mark('scouts','cage',824,452,'抬开冰栅','冻僵的斥候抱住朔羽的披风，指向自己额头。“他拿我们的眼睛看路。”')]}),
      chief('落星营盘',1590,[['icecharger',669,493],['flag_buckler',545,394]]),
    ],
  }),
  dispatch('ladle',{
    parent:'sunworks',name:'赤铁铸币局',elite:'forgesmith',set:'reliquary',preferred:'greaves',choice:['护模','碎模'],
    hook:'柘火掰开一枚欠薪钱，里面还露着自己的工号。夜班交上去的工牌，第二天都成了欠铸币局的债。',
    objective:'从冷渠或火道潜入铸币局，保住铜模作证或当场砸碎。',
    rooms:[
      room('chute','废牌漏斗',['cool','fire'],'把短腿的火鬼引到炭瓮旁，再抽身',[
        [['furnaceimp',625,399],['ember_pot',495,474],['forgesmith',801,460]],
        [['furnaceimp',437,397],['furnaceimp',810,505],['moltenarcher',1027,448]],
      ],{exitLabels:{cool:'冷渠 · 越弩阵',fire:'火道 · 破重围'},forkHint:'冷渠远射交叉，火道短兵相接。进了模房再决定铜模去留。'}),
      room('cool','淬钱冷渠',['road','risk'],'分头压制三名弩卫，别在一条直线上追',[
        [['moltenarcher',664,395],['moltenarcher',958,491],['moltenarcher',1249,441]],
        [['moltenarcher',391,506],['furnaceimp',742,401],['forgesmith',1048,448]],
      ],{width:1580,objects:[mark('cool','wheel',1116,450,'截断冷水','钱模没了冷水，终于停下来了。铁案下堆着几百块没熔净的工牌。')]}),
      room('fire','灌铁短廊',['road','risk'],'破开苦工人墙，把火瓮留给身后追兵',[
        [['forgesmith',431,396],['forgesmith',489,495],['furnaceimp',858,451]],
        [['ember_pot',393,504],['furnaceimp',677,397],['forgesmith',886,472],['ember_pot',975,389]],
      ],{objects:[mark('fire','wheel',872,459,'切断炉压','铁流一点点凝住了。铜模上反刻着一行字，恰好是柘火的工号。')]}),
      room('road','印样库',['chief'],'守住模匣，等柘火拓下工号',[
        [['forgesmith',537,492],['furnaceimp',723,397],['moltenarcher',992,450]],
        [['furnaceimp',439,411],['furnaceimp',898,501],['forgesmith',1034,399]],
      ],{objects:[mark('die','vault-chest',774,426,'封存铜模','柘火在封条上按了一个黑手印。“下回他们再说没雇过我，就拿这个给他们看。”')]}),
      room('risk','压印机膛',['chief'],'巨卫堵住压床，先解决两侧弩卫',[
        [['suncolossus',603,446],['moltenarcher',962,390],['moltenarcher',1122,503]],
        [['ember_pot',412,395],['forgesmith',702,500],['furnaceimp',907,421],['moltenarcher',1058,502]],
      ],{width:1450,objects:[mark('press','wheel',980,443,'反转压床碎模','钱模在齿间裂成两半。柘火拾起刻有自己名字的那块，丢进了炉里。')]}),
      chief('末班点名台',1430,[['furnaceimp',565,505],['moltenarcher',1028,391]]),
    ],
  }),
  dispatch('veil',{
    parent:'hollowthrone',name:'借姓客栈',elite:'ringshade',set:'breaker',preferred:'weapon',choice:['抄名','追影'],
    hook:'迟墨在客栈簿上认出了自己的笔迹。明天来住店的那位迟墨，要再过三十年才出生。',
    objective:'抄下真名送还住客，或沿屋檐追查替人落款的影子。',
    rooms:[
      room('inn','过夜檐灯',['road','risk'],'先斩靠近的游影，趁间隙切向观星者',[
        [['ringshade',461,389],['ringshade',763,493],['starseer',973,404]],
        [['hollowblade',526,458],['ringshade',824,401],['starseer',983,503]],
      ],{objects:[mark('stay','desk',796,422,'翻到明天','账页还在自己写字。迟墨把一张白纸塞给你，墨迹却顺着窗棂爬了出去。')]}),
      room('road','旧客房',['book'],'卡在两列誓剑之间，击退看守后抄名',[
        [['hollowblade',498,390],['hollowblade',544,504],['starseer',936,451]],
      ],{objects:[
        mark('surname','desk',482,402,'拓下姓氏','纸上的姓氏少了一个角。有人总把这一笔拖得很长。'),
        mark('given','banner',915,487,'拓下小名','纸幡背面全是小名。有个孩子连自己的大名都没来得及取。'),
      ]}),
      room('book','旧簿回廊',['chief'],'护着迟墨把纸送到走廊尽头',[
        [['ringshade',690,389],['ringshade',871,488],['hollowblade',1042,444]],
        [['starseer',393,502],['hollowblade',845,392],['ringshade',1121,461]],
      ],{width:1480,escort:{name:'刻字匠迟墨',body:'wanderer',start:340,end:1045,y:446}}),
      room('risk','隔窗纸影',['roof'],'两侧游影逼近，先突破一侧再折回',[
        [['starseer',571,396],['ringshade',751,448],['ringshade',890,506],['starseer',1154,389]],
        [['ringshade',391,440],['ringshade',705,512],['hollowblade',914,400],['starseer',1211,495]],
      ],{width:1500}),
      room('roof','倒行屋脊',['chief'],'打穿守檐的誓剑，截住借名灯',[
        [['hollowblade',443,449],['ringshade',693,393],['hollowblade',913,495],['starseer',1118,433]],
      ],{width:1460,objects:[mark('lamp','vault-votive',1031,458,'扣住借名灯','“谁送的刻刀？”那团影子顿了一下。一把沾着新泥的刻刀从灯底掉了下来。')]}),
      chief('无人房',1420,[['hollowblade',565,401],['starseer',1008,504]]),
    ],
  }),
];
