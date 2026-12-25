import type {School} from './types';

export const swordsman:School[]=[
  {name:'西桥断流',moves:[
    ['试桥钉',1,'moon_thrust','贴地进半步，直刺穿过正面格挡。留在盾敌身前接轻击。',{icon:'clear_edge',effect:'thrust',power:1.08,cooldown:2.7,stamina:6,poiseDamage:35,distance:54,range:133,width:32,waveHeight:67}],
    ['折渡',4,'swordsman_adv_3','持方向穿阵，再按一次退回起点出刀。折返时按上或下，将落脚点移到侧排。',{icon:'ashen_step',effect:'steerable-chain',style:'fold',power:1.62,cooldown:4.6,stamina:10,poiseDamage:34,distance:148,range:129,hits:2,launch:0}],
    ['落闸',8,'root_shatter','倒持断剑震开脚边一圈盾阵。出手时可硬扛一拍，适合被前后夹击时脱身。',{icon:'grave_dive',effect:'burst',style:'rupture',power:1.52,cooldown:5.8,stamina:12,poiseDamage:75,range:138,radius:138,delay:.07,superArmor:.26}],
    ['送客过桥',15,'swordsman_adv_4','扣住近敌过肩掷向身后，砸翻另一侧的追兵。遇首领则贴身破势重击。',{icon:'reed_wave',effect:'body-grab',style:'back-slam',element:'sword',power:2.16,cooldown:7.6,stamina:16,poiseDamage:59,range:139,distance:0,radius:147}],
    ['西桥一线',25,'swordsman_adv_1','按住收剑，沿纵深挪步对准敌列。亮光一闪时松手，踏前破防，点燃一线敌人。',{icon:'moon_thrust',effect:'hold-release',power:2.23,cooldown:7,stamina:17,poiseDamage:64,duration:.52,channelStride:.72,superArmor:.52,distance:94,range:276,burn:1.3}],
  ]},
  {name:'挑灯追影',moves:[
    ['剔灯芯',1,'sky_break','用剑尖挑起身前的杂兵，命中起飞后立刻接空中轻击。',{icon:'sky_break',effect:'launch',power:1.06,cooldown:3.1,stamina:7,poiseDamage:19,distance:28,range:151,width:37,waveHeight:144,launch:439}],
    ['攀枝',4,'swordsman_adv_2','第一剑收拢前方散兵，第二剑把人挑离地面。留在地上追斩，或跳起追击。',{icon:'slipstream',effect:'body-flurry',power:1.53,cooldown:4.3,stamina:10,poiseDamage:29,range:141,hits:2,pull:86,distance:46,duration:.34,launch:318}],
    ['剪灯落',8,'grave_dive','收剑下坠，砸中脚下一小圈敌人。空中施放伤害提高 55%，看准落点再出手。',{icon:'sword_comet',effect:'burst',style:'dive',power:1.46,cooldown:4.8,stamina:11,poiseDamage:46,range:133,radius:133,airBonus:.55}],
    ['双燕回巷',15,'swallow_blades','掷出两道错开的剑光，穿敌后飞回手中。横移改变回程，截击另一排。',{icon:'sword_recall',effect:'projectile',style:'plain',returning:true,power:1.38,cooldown:6.5,stamina:13,poiseDamage:63,range:384,width:12,speed:895,spread:.106,pierce:3,hits:2}],
    ['踏檐惊雀',25,'sword_comet','迎着后排跃起，向前俯冲，以落地震荡再挑起一群敌人。紧跟攀枝把散兵收回来。',{icon:'swallow_blades',effect:'air-plunge-combo',power:2.62,cooldown:8.3,stamina:21,poiseDamage:72,distance:203,range:163,radius:163,superArmor:.55}],
  ]},
  {name:'巡河剑阵',moves:[
    ['分汊',1,'reed_wave','一挥剑分出三道潮锋，贴近可叠中同一目标，隔远可同时截击三线来敌。',{icon:'ember_lance',effect:'wave',power:1.57,cooldown:3.2,stamina:8,poiseDamage:30,range:406,speed:790,width:17,spread:.21,pierce:2,hits:3}],
    ['系舟',4,'swallow_blades','放出两把追身短剑，命中时把杂兵往身边牵。出手后可先走位，再迎着回剑接斩。',{icon:'silent_wheel',effect:'blades',power:1.26,cooldown:4.9,stamina:10,poiseDamage:24,range:359,speed:722,hits:2,interval:.24,pull:1}],
    ['沉网',8,'star_cage','在敌群脚下布三拍剑涡，将杂兵向涡心拉拢。趁最后一拍出手，顺势切入近身。',{icon:'star_cage',effect:'vortex',power:1.62,cooldown:6.4,stamina:14,poiseDamage:37,range:298,radius:177,duration:1.08,hits:3,interval:.39,pull:201}],
    ['回橹三拍',15,'silent_wheel','贴身旋剑三周，前两剑留人，末剑重推。把追兵赶回沉网的涡心。',{icon:'returning_wave',effect:'spin',power:2.18,cooldown:5.8,stamina:14,poiseDamage:42,range:159,radius:159,hits:3,duration:.57,interval:.18,superArmor:.25}],
    ['河灯照夜',25,'sword_altar','在前方留一列火剑，稍后四度落下，灼伤经过的敌人。可先封住退路，再将敌人摔进阵中。',{icon:'oath_wake',effect:'field',element:'fire',color:'#ffad64',power:2.45,cooldown:8.8,stamina:19,poiseDamage:48,range:335,radius:157,delay:.36,duration:2.2,hits:4,interval:.56,burn:1.16}],
  ]},
];
