import {crossing,crossings} from './crossings';
import {nightHunt,nightHunts,huntGate} from './nightHunts';
import {chronicle,chronicles} from './chronicles';
import {aftermathRoutes} from './aftermath';
import {returnee,requestState} from './returnees';
import type {DungeonDefinition,RoomDefinition,RoomObject} from './content';
import type {CampaignState} from '../domain/types';
import type {GearSetId,GearSlot} from './gearConfig';
import type {districtFoes} from './districtRoster';
import type combat from './combat-content.json';
import world from './world-content.json';

export interface Frontier extends DungeonDefinition {
  parent:string;
  deep:boolean;
  objective:string;
  set:GearSetId;
  preferred?:GearSlot;
  elite:Foe;
}

type Foe=keyof typeof combat.enemies|keyof typeof districtFoes;
type Pack=[type:Foe,x:number,y:number][];
type Stage=Omit<RoomDefinition,'sceneId'>;
type Details=Pick<Stage,'objects'|'escort'|'optional'|'exitLabels'|'feature'|'forkHint'|'width'>;

// Pack boundaries are the actual arrival beats. In particular the rear of a
// formation can be in front of the player at entry and behind them by wave 2.
function room(key:string,name:string,exits:string[],packs:Pack[],details:Details={}):Stage{
  const foes=packs.flatMap((group,pack)=>group.map(([type,x,y])=>({type,x,y,pack})));
  const feature=details.feature??details.objects?.map(o=>o.name).join('、')??
    (details.escort?'护送'+details.escort.name:details.forkHint);
  return {key,name,exits,foes,waves:packs.length>1,...details,feature};
}
function chief(name:string,guards:Pack,width=1420):Stage{
  return {...room('chief',name,[],[guards],{width}),chief:true};
}
function mark(key:string,prop:'wheel'|'banner'|'desk'|'vault-votive'|'vault-chest'|'cage',x:number,y:number,name:string,message:string):RoomObject{
  return {id:'frontier-'+key,prop,x,y,name,message};
}

type Route=Pick<Frontier,'name'|'deep'|'objective'|'set'|'hook'|'elite'> & {
  parent:keyof typeof world.dungeons;
  rooms:Stage[];
};
function chart(key:string,{rooms,...route}:Route):Frontier{
  const id='frontier_'+key;
  // Only borrow district identity / progression. Never inherit a story boss,
  // delivery condition, first-clear quest item or a chapter script's scene id.
  const {town,chapter,mission,region,level,salvage,firstXP,bossXP}=world.dungeons[route.parent];
  return {...route,id,town,chapter,mission,region,salvage,side:true,level:level+(route.deep?2:0),
    firstItem:salvage,firstXP:Math.round(firstXP*(route.deep ? .4 : .2)),bossXP:Math.round(bossXP*(route.deep ? .5 : .25)),
    rooms:rooms.map(r=>({...r,sceneId:'d_'+id+'_'+r.key}))};
}

const routes=[
  chart('wick',{
    parent:'rootcourt',name:'盲灯林道',deep:false,set:'hearth',elite:'cinderbow',
    hook:'炭工们昨夜沿灯下山，天亮却又绕回了原地。树梢上有个猎手，每晚把路灯倒挂。',
    objective:'扶正路灯，护送引路火穿过犬群',
    rooms:[
      room('bend','倒挂的岔灯',['trail'],[
        [['ashbone',409,443],['thornhound',629,511]],
        [['thornhound',546,392],['ashbone',730,470],['cinderbow',962,406]],
      ],{objects:[mark('wick','vault-votive',853,451,'扶正路灯','灯芯跳出盏口，停在向阳的小路上。它在等你跟上。')]}),
      room('trail','衔火兽径',['chief'],[
        [['thornhound',495,390],['thornhound',672,499]],
        [['ashbone',415,496],['thornhound',875,438],['cinderbow',1050,389]],
      ],{escort:{name:'引路火',body:'window-lamp',start:272,end:983,y:452},feature:'清开犬群，陪引路火落到林口'}),
      chief('倒灯猎台',[['thornhound',517,496]],1280),
    ],
  }),
  chart('kilns',{
    parent:'rootcourt',name:'黑炭连窑',deep:true,set:'gale',elite:'rootguard',
    hook:'山北的窑熄了三年，风口却还飘出热炭。有人在下面替缠根骑士烧一副活甲。',
    objective:'关风门断火。下窑救匠可破反震，骑士将转为迅行。',
    rooms:[
      room('vent','吞风井口',['flue','pit'],[
        [['ashbone',435,456],['ember_pot',598,410],['thornhound',723,507]],
        [['cinderbow',356,499],['ashbone',811,451],['ember_pot',914,383]],
      ],{objects:[mark('vent','wheel',784,411,'合上风门','火势低了。下面敲了三声，有人还活着。')],
        exitLabels:{flue:'烟道 · 近路',pit:'险路 · 救匠'},forkHint:'上走烟道。下窑救匠可破骑士反震，代价是迅行。'}),
      room('pit','焙甲暗窑',['coals'],[
        [['ember_pot',537,446],['ashbone',710,395],['ashbone',722,509]],
        [['thornhound',395,490],['ember_pot',735,394],['cinderbow',992,498]],
        [['ember_pot',366,408],['thornhound',924,507],['ember_pot',1081,426]],
      ],{optional:true,objects:[mark('smith','cage',944,478,'放出烧甲匠','匠人抽走了活甲的簧片。骑士失去反震，转为迅行。')]}),
      room('coals','运炭斜坡',['flue'],[
        [['cinderbow',597,389],['thornhound',685,493],['thornhound',986,428],['cinderbow',1145,514]],
      ],{width:1470,feature:'猎犬先至，两侧猎手随后封路'}),
      room('flue','积灰烟道',['chief'],[
        [['ashbone',464,426],['ashbone',567,465],['ember_pot',736,447],['cinderbow',954,451]],
      ],{feature:'引亡卒进瓮火圈，再闪开'}),
      chief('活甲炉膛',[['ember_pot',560,484],['thornhound',989,396]]),
    ],
  }),
  chart('rope',{
    parent:'belltower',name:'断索钟廊',deep:false,set:'vigil',elite:'wick_choirmaster',
    hook:'钟楼的绳索断在半空，底下传来求救的哨声。有人把修钟人当成了新的钟舌。',
    objective:'松开缆笼，带修钟人躲过追兵',
    rooms:[
      room('pulley','折轴吊架',['span'],[
        [['bellpilgrim',425,450],['moth',660,506],['moth',716,385]],
        [['censer',948,504],['bellpilgrim',680,403],['bellpilgrim',511,488]],
      ],{objects:[mark('rope','cage',858,439,'松开缆笼','修钟人落在断索上。“别听那铃声。每响一次，它就能唤来一条狗。”')]}),
      room('span','高空绳廊',['chief'],[
        [['moth',468,413],['censer',804,495]],
        [['bellpilgrim',365,509],['moth',775,384],['bellpilgrim',1037,436]],
      ],{width:1440,escort:{name:'修钟人',body:'wanderer',start:329,end:1065,y:460}}),
      chief('续芯钟座',[['bellpilgrim',561,396],['moth',904,509]],1330),
    ],
  }),
  chart('choir',{
    parent:'belltower',name:'沉声剧院',deep:true,set:'reliquary',elite:'bellsentinel',
    hook:'最后一场演出没有谢幕。席间坐满了封口的观众，地下的风琴还在替他们唱。',
    objective:'截断风琴。夺回原谱可断锁链，执刑人将转为迅行。',
    rooms:[
      room('house','缄口观众席',['pipes','box'],[
        [['bellpilgrim',517,389],['bellpilgrim',518,501],['moth',702,444],['censer',942,447]],
      ],{exitLabels:{pipes:'琴管 · 近路',box:'险路 · 禁席'},forkHint:'上走琴管。下闯禁席夺谱，执刑人失去锁链，转为迅行。'}),
      room('pipes','铜管夹层',['bellows'],[
        [['moth',522,390],['moth',706,493],['censer',967,413]],
        [['moth',431,472],['bellpilgrim',722,404],['censer',945,501]],
      ],{feature:'蛾群掩护司祭，先冲出包围'}),
      room('box','封金禁席',['bellows'],[
        [['bellpilgrim',414,435],['wick_choirmaster',944,395],['moth',678,497]],
        [['censer',429,504],['bellpilgrim',659,393],['wick_choirmaster',998,470],['moth',838,415]],
      ],{optional:true,objects:[mark('score','vault-chest',855,489,'取回原谱','纸页上全是听众的名字。执刑人失去锁链，转为迅行。')]}),
      room('bellows','剧场风箱',['chief'],[
        [['wick_choirmaster',933,459],['bellpilgrim',681,448],['bellpilgrim',522,453]],
      ],{objects:[mark('wind','wheel',787,398,'截断风琴','琴声停了，幕布后传来沉重的铁靴声。')]}),
      chief('无人谢幕台',[['censer',1042,399],['moth',511,501]]),
    ],
  }),
  chart('raft',{
    parent:'tidalwell',name:'萤筏浅洲',deep:false,set:'gale',elite:'moon_fork',
    hook:'浅洲的萤火逆风排成一列。筏工在芦丛留了两道走法，一道贴水，一道穿过沉船。',
    objective:'择路过洲，在筏头拔掉拦河双叉',
    rooms:[
      room('reed','芦根水道',['shoal','wreck'],[
        [['harpooner',464,421],['drownedglider',621,494],['harpooner',851,395]],
        [['moon_fork',1013,460],['drownedglider',608,389],['drownedglider',568,504]],
      ],{exitLabels:{shoal:'浅滩 · 浮灵群',wreck:'沉船 · 破盾'},forkHint:'上滩追浮灵，下船绕过盐盾。两条水路都到筏头。'}),
      room('shoal','逐萤滩',['chief'],[
        [['drownedglider',454,445],['drownedglider',801,391],['drownedglider',948,511]],
        [['harpooner',383,508],['drownedglider',686,405],['moon_fork',1090,481]],
      ],{width:1490,feature:'浮灵从两侧掠来，留意次波背后的叉手'}),
      room('wreck','断桅内舱',['chief'],[
        [['brineknight',453,440],['harpooner',680,492],['brineknight',859,397],['moon_fork',990,454]],
      ],{feature:'船舱挤满盐盾，绕到背后突袭叉手'}),
      chief('拦河筏头',[['brineknight',532,447],['drownedglider',965,498]],1310),
    ],
  }),
  chart('locks',{
    parent:'tidalwell',name:'逆潮三闸',deep:true,set:'astral',elite:'tidepriest',
    hook:'潮退了，三座闸还在往岸上灌海水。看闸人把最后一只手轮沉在了井底。',
    objective:'逆转三闸。捞起旧轮可消除余爆，咏者将转为迅行。',
    rooms:[
      room('outer','吞潮外闸',['divide'],[
        [['brineknight',512,468],['harpooner',752,406],['moon_fork',948,500]],
        [['drownedglider',401,400],['drownedglider',582,487],['brineknight',871,445]],
      ],{objects:[mark('outer','wheel',881,470,'反转外闸','石槽里露出两道水线。靠海那道还在涨。')]}),
      room('divide','分水闸桥',['inner','well'],[
        [['moon_fork',616,396],['moon_fork',823,503],['harpooner',478,444],['brineknight',967,445]],
      ],{objects:[mark('middle','wheel',755,398,'落下分水闸','末闸还能用应急绞盘。井下的旧轮边，缠着一串铜牌。')],
        exitLabels:{inner:'绞盘 · 登岸',well:'险路 · 潜井'},forkHint:'上桥开末闸。下井捞旧轮，咏者失去余爆，转为迅行。'}),
      room('well','沉轮深井',['inner'],[
        [['brineknight',543,389],['brineknight',553,509],['moon_fork',869,445]],
        [['harpooner',385,417],['drownedglider',663,496],['moon_fork',915,383],['moon_fork',1081,505]],
      ],{optional:true,objects:[mark('sunken','wheel',866,483,'打捞旧轮','旧轮绞灭了水底的火种。逆潮咏者失去余爆，转为迅行。')]}),
      room('inner','内港末闸',['chief'],[
        [['harpooner',512,448],['drownedglider',795,399],['harpooner',915,498]],
      ],{objects:[mark('inner','wheel',877,439,'绞起末闸','潮声退远。歌声还在闸底，水是被它唤来的。')]}),
      chief('倒灌潮眼',[['harpooner',492,485],['moon_fork',1067,399]],1530),
    ],
  }),
  chart('beacon',{
    parent:'bonepass',name:'孤烽台',deep:false,set:'reliquary',elite:'icecharger',
    hook:'远征队的求援旗冻在半山。烽火迟迟不亮，山口的援军还以为这里无人活着。',
    objective:'升旗引敌，守三拨冲锋后点起烽火',
    rooms:[
      room('foot','卷旗坡',['pyre'],[
        [['frostdead',485,391],['frostdead',590,505],['frostseer',882,447]],
      ],{objects:[mark('flag','banner',870,457,'升起求援旗','旗面打了个响。山下回应了三声号角，雪坡也跟着震起来。')]}),
      room('pyre','守烽石垒',['chief'],[
        [['icecharger',628,406],['frostdead',838,490]],
        [['icecharger',901,506],['icecharger',1083,392],['frostseer',1172,451]],
        [['frostdead',421,481],['flag_buckler',746,438],['frostseer',1058,395],['icecharger',1202,512]],
      ],{width:1530,objects:[mark('pyre','vault-votive',978,446,'引燃孤烽','山口一盏一盏亮了起来。快去截住冲向援军的领兽。')]}),
      chief('烽烟豁口',[['frostseer',1076,393],['icecharger',619,509]],1590),
    ],
  }),
  chart('tusk',{
    parent:'bonepass',name:'象牙峡',deep:true,set:'breaker',elite:'bonewyrm',
    hook:'巨兽的牙根下冻着整支辎重队。雪洞能慢慢绕过翼龙，抄近路就得正面撞上守巢的盾阵。',
    objective:'可绕雪洞，也可夺回辎重箱斩断共生，让翼龙转为迅行。',
    rooms:[
      room('split','断牙岭',['drift','cache'],[
        [['icecharger',548,450],['flag_buckler',733,389],['frostseer',889,493]],
        [['frostdead',404,413],['frostdead',417,506],['icecharger',1018,449]],
      ],{exitLabels:{drift:'雪洞 · 迂回',cache:'险路 · 冲阵'},forkHint:'雪洞有两段伏兵。冲阵夺箱直达龙巢，翼龙失去共生，转为迅行。'}),
      room('drift','积雪空腔',['rib'],[
        [['frostseer',523,492],['icecharger',772,392],['icecharger',973,475]],
      ],{feature:'奔兽合围前先打断冻星卜者'}),
      room('rib','避风牙床',['chief'],[
        [['frostdead',482,389],['frostdead',543,477],['frostseer',929,433],['frostdead',718,514]],
      ],{feature:'远征兵结阵掩护卜者，侧移绕后'}),
      room('cache','辎重盾墙',['chief'],[
        [['flag_buckler',469,395],['flag_buckler',482,500],['frostseer',826,452],['icecharger',1009,411]],
        [['icecharger',415,509],['flag_buckler',718,442],['frostseer',972,394],['icecharger',1126,510]],
      ],{optional:true,width:1460,objects:[mark('sled','vault-chest',1038,467,'起出辎重箱','铁箱压断了系在牙根的共生索。翼龙不能再牵连随从，转为迅行。')]}),
      chief('折牙龙巢',[['flag_buckler',545,441],['frostseer',1062,507]],1580),
    ],
  }),
  chart('ladle',{
    parent:'sunworks',name:'流火栈桥',deep:false,set:'breaker',elite:'moltenarcher',
    hook:'满载铁水的吊斗卡在夜班工棚上方。一支弩箭钉死了绞车，第二支正瞄着承重索。',
    objective:'松开双绞车，追上栈桥弩卫',
    rooms:[
      room('hoist','双臂卷扬机',['gantry'],[
        [['forgesmith',504,491],['furnaceimp',698,392],['moltenarcher',921,474]],
        [['ember_pot',472,398],['forgesmith',822,449],['furnaceimp',983,510],['moltenarcher',1160,392]],
      ],{width:1490,objects:[
        mark('brake','wheel',611,394,'松开左绞车','左索上的铁锈簌簌落下，吊斗开始晃动。'),
        mark('spool','wheel',1096,494,'松开右绞车','右索下滑了一格。工人们抓住副索，稳住了吊斗。'),
      ]}),
      room('gantry','长吊臂',['chief'],[
        [['furnaceimp',469,405],['furnaceimp',627,498],['moltenarcher',1134,387],['moltenarcher',1250,509]],
      ],{width:1610,feature:'两侧弩箭交叉，沿中线追击'}),
      chief('引火弩座',[['forgesmith',581,494],['furnaceimp',1018,389]],1490),
    ],
  }),
  chart('piston',{
    parent:'sunworks',name:'地脉锤宫',deep:true,set:'hearth',elite:'suncolossus',
    hook:'锻锤每落一次，山脚的水井就冒出红烟。两组炉工守着各自的停锤法子，谁也不肯先动。',
    objective:'任选冷却或卸压。拔芯可破反震，巨卫将转为迅行。',
    rooms:[
      room('feed','送坯轨道',['cool','vent'],[
        [['forgesmith',519,421],['moltenarcher',948,507],['furnaceimp',686,480]],
        [['ember_pot',341,403],['forgesmith',736,495],['forgesmith',824,400],['moltenarcher',1094,457]],
      ],{exitLabels:{cool:'冷却 · 穿火线',vent:'卸压 · 破工阵'},forkHint:'冷却槽有弩手，卸压井有重兵。两条路都可直上锤座或绕道拔芯。'}),
      room('cool','白汽冷却槽',['chief','core'],[
        [['furnaceimp',615,445],['moltenarcher',843,391],['moltenarcher',1102,502]],
        [['moltenarcher',467,514],['furnaceimp',921,408],['moltenarcher',1190,439]],
      ],{width:1560,objects:[mark('cool','wheel',1082,469,'放冷却水','锤头结了硬壳。蒸汽里露出一条通往炉芯的阶梯。')],
        exitLabels:{chief:'登上锤座',core:'险路 · 拔芯'},forkHint:'上登锤座。下取炉芯，巨卫失去反震，转为迅行。'}),
      room('vent','卸压井',['chief','core'],[
        [['forgesmith',460,396],['forgesmith',510,507],['ember_pot',813,445],['forgesmith',937,505]],
        [['furnaceimp',401,470],['forgesmith',806,413],['ember_pot',962,504]],
      ],{objects:[mark('bleed','wheel',787,398,'拧开泄压阀','井下最后一口气吐尽了，炉芯失去了外壳。')],
        exitLabels:{chief:'登上锤座',core:'险路 · 拔芯'},forkHint:'上登锤座。下取炉芯，巨卫失去反震，转为迅行。'}),
      room('core','裸芯坩埚',['chief'],[
        [['ember_pot',493,384],['furnaceimp',629,502],['forgesmith',763,449],['moltenarcher',1025,401]],
        [['moltenarcher',369,503],['furnaceimp',826,397],['furnaceimp',912,499],['moltenarcher',1089,441]],
      ],{optional:true,objects:[mark('heart','vault-votive',810,459,'拔出烧红的炉芯','锤下的地脉平静了。巨卫失去反震，转为迅行。')]}),
      chief('地脉锤座',[['ember_pot',545,404],['moltenarcher',1050,494]],1470),
    ],
  }),
  chart('veil',{
    parent:'hollowthrone',name:'褪名长街',deep:false,set:'astral',elite:'starseer',
    hook:'长街上每家都挂着一块空招牌。只剩最后一位刻字匠，还记得街坊们原来的名字。',
    objective:'护送刻字匠，或亲手挂回街坊名幡',
    rooms:[
      room('stalls','无字铺面',['alley','shrine'],[
        [['hollowblade',487,441],['ringshade',731,395],['ringshade',731,505],['starseer',984,438]],
        [['ringshade',417,493],['hollowblade',678,401],['starseer',963,482]],
      ],{objects:[mark('ledger','desk',828,430,'取下街坊名册','刻字匠按住了翻飞的纸页。“带我去街尾，或者把这面幡挂上去。再晚就没人记得了。”')],
        exitLabels:{alley:'白幡巷 · 护送',shrine:'祠堂 · 挂幡'},forkHint:'上路保护刻字匠，下路带名幡去祠堂挡住三波游影。'}),
      room('alley','白幡巷',['chief'],[
        [['ringshade',544,412],['hollowblade',749,492],['starseer',988,447]],
        [['ringshade',408,511],['ringshade',524,383],['hollowblade',909,467],['starseer',1158,403]],
      ],{width:1500,escort:{name:'刻字匠',body:'wanderer',start:378,end:1156,y:436}}),
      room('shrine','百姓名祠',['chief'],[
        [['ringshade',471,397],['ringshade',578,498],['ringshade',929,442]],
        [['ringshade',415,499],['starseer',892,390],['ringshade',1024,503]],
        [['hollowblade',541,444],['ringshade',720,505],['ringshade',852,396],['starseer',1042,464]],
      ],{objects:[mark('veil','banner',884,453,'挂回名幡','幡下的影子渐渐有了轮廓。卖饼的婆婆第一个认出了自家孙女。')]}),
      chief('观星人书摊',[['hollowblade',539,410],['ringshade',979,497]],1310),
    ],
  }),
  chart('eclipse',{
    parent:'hollowthrone',name:'蚀冠星台',deep:true,set:'vigil',elite:'oathbreaker',
    hook:'暗日掠过星台，王冠的影子却一分为二。一面照着立誓者，一面照着毁誓者。',
    objective:'向日镜破护阵，背日镜断锁链，禁军转为迅行。仅首镜生效。',
    rooms:[
      room('dial','逆转星仪',['axis','dawn'],[
        [['hollowblade',490,481],['ringshade',755,403],['starseer',967,484]],
        [['ringshade',396,404],['starseer',762,490],['hollowblade',931,433],['ringshade',1123,505]],
      ],{width:1460,objects:[mark('dial','wheel',1028,449,'校准星仪','两面蚀镜先后亮起。向日一面列着盾阵，背日一面满是游影。')],
        exitLabels:{axis:'正路 · 观测环',dawn:'险路 · 破护阵'},forkHint:'下闯向日镜破护阵，上走观测环可选断锁链。禁军转为迅行，仅首镜生效。'}),
      room('dawn','向日蚀镜',['chief'],[
        [['flag_buckler',528,389],['flag_buckler',529,503],['hollowblade',717,449],['starseer',1009,406]],
        [['hollowblade',367,502],['flag_buckler',685,444],['hollowblade',893,394],['starseer',1087,506]],
        [['hollowblade',473,391],['hollowblade',676,497],['starseer',1044,444]],
      ],{optional:true,feature:'破禁军护阵，转为迅行 · 仅首镜生效'}),
      room('axis','近地观测环',['chief','dusk'],[
        [['ringshade',452,490],['hollowblade',731,395],['starseer',938,509],['hollowblade',1017,413]],
        [['ringshade',476,400],['hollowblade',871,466],['starseer',1078,386]],
      ],{exitLabels:{chief:'直抵冠影',dusk:'险路 · 断锁链'},forkHint:'下闯背日镜断禁军锁链，转为迅行。仅首镜生效。'}),
      room('dusk','背日蚀镜',['chief'],[
        [['ringshade',515,504],['ringshade',616,394],['starseer',928,463],['starseer',1197,383]],
        [['starseer',359,447],['ringshade',670,501],['ringshade',1078,394],['starseer',1259,486]],
      ],{optional:true,width:1620,feature:'断禁军锁链，转为迅行 · 仅首镜生效'}),
      chief('无主冠影',[['starseer',1109,404],['ringshade',526,505]],1570),
    ],
  }),
];

// Separate registry keeps chapter rewards, quest enumeration and old save
// validation independent of the number of additional regional destinations.
export const frontiers:Record<string,Frontier>=Object.fromEntries(routes.map(d=>[d.id,d]));
export const districtDungeons:Record<string,Frontier>={...frontiers,...Object.fromEntries(nightHunts.map(d=>[d.id,d])),...Object.fromEntries(chronicles.map(d=>[d.id,d])),...Object.fromEntries(aftermathRoutes.map(d=>[d.id,d])),...Object.fromEntries(crossings.map(d=>[d.id,d]))};
export function frontier(id:string):Frontier|undefined{
  return Object.hasOwn(districtDungeons,id)?districtDungeons[id]:undefined;
}
export function frontierOpen(d:Frontier,st:Pick<CampaignState,'quests'|'clears'|'flags'>){
  if(crossing(d.id))return st.clears[d.parent]>0;
  const night=nightHunt(d.id);
  if(night)return !huntGate(night,st);
  const chapter=chronicle(d.id);
  if(chapter)return st.clears[chapter.requiresClear]>0;
  const person=returnee(d.id);
  if(person){
    const state=requestState(st,person);
    return state==='sent'||state==='ready'||state==='done';
  }
  const status=st.quests[d.mission];
  if(status==='complete'||status==='ready'||st.clears[d.parent]>0)return true;
  if(d.chapter!==1&&status!=='active')return false;
  return !d.deep||routes.some(f=>f.parent===d.parent&&!f.deep&&st.clears[f.id]>0);
}

// Patrons at the inn can point to the district beyond the one just
// explored. Nothing here creates a quest, issues loot or changes tracking.
const innDispatches:Record<string,string>={
 rootcourt:'炭工们顺着引路火回来了。有人把一块滚烫的甲片放在桌上，说是从北坡的冷窑里捡的。',
 belltower:'修钟人拆下了缆笼。他敲了敲空酒杯，杯底传出的却是剧院风琴的声音。',
 tidalwell:'筏工把折断的双叉扎在岸边。今早，水位已经漫过了叉尖。',
 bonepass:'援兵看见了烽火。辎重队却还没到，最后一串车辙拐进了象牙峡。',
 sunworks:'绞车重新转动，工棚的人来喝酒了。每当山上传来锤响，桌上的水就泛红。',
 hollowthrone:'街上又能听见人们互相叫名字了。可一到午后，所有招牌都投下两道影子。',
};
export function innDispatch(s:CampaignState){
 const destination=routes.find(d=>d.deep&&d.town===s.town&&!s.clears[d.id]&&frontierOpen(d,s)&&
   routes.some(v=>!v.deep&&v.parent===d.parent&&s.clears[v.id]));
 return destination?{destination,news:innDispatches[destination.parent]}:undefined;
}
