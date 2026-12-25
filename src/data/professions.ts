import {lessonSource} from './lessons';
import type {ClassId, CommandDirection, PlayerLoadout, ProfessionId, SkillDefinition} from '../shared/types';
import type {BladeShape, Motion} from '../game/combat/motions';
import {advancedSkillsFor, PROFESSION_PASSIVES} from './advancedArts';

export type {CommandDirection, ProfessionId} from '../shared/types';
type CommandSequence=readonly [CommandDirection,CommandDirection];
type SkillOptions=Partial<Omit<SkillDefinition,'id'|'name'|'classId'|'kind'|'effect'>>;
type SkillRow=readonly [slug:string,name:string,description:string,effect:string,options:SkillOptions];
type StrikeRow=readonly [name:string,blade:BladeShape,startup:number,reach:number,power:number,options?:Partial<Motion>];

export const PROFESSION_RULES={
  commandWindowMs:440,commandWindowMinMs:300,commandWindowMaxMs:600,commandTapMs:155,
  manualCost:.65,manualCooldown:.80,manualDamage:1.08,
  normal:{active:.08,recovery:.145,lane:45,travel:17,poise:17,knock:30,chainWindow:.70,cleanStepDamage:1.22},
  reaction:{duration:3.5,steamRadius:114,steamDamage:.33,shatterPoise:48,arcRange:225,arcDamage:.48,arcPoise:.40,arcDepth:.55,height:100},
  stance:{range:145,pulse:.75,duration:5.25,damage:1.23,wardPulse:.03},
  shadow:{dashRange:230,stealth:2.55,backstab:.10,backstabCrit:.10,ambush:1.42,dodgeStealth:1.05,targetDepth:68,behindOffset:70,emptyStride:.55,echoSpeed:355,echoAcquire:330,echoReach:122,echoDepth:62,echoStopFraction:.42,echoStagger:.22},
  fury:{maxDamage:.31,maxSpeed:.16,lifesteal:.055,comboScaling:.013,stanceDamage:1.25,stanceLifesteal:1.65,lifeCost:.14,vulnerability:1.32,lowHpFloor:.18,quakeAdvance:122,quakeHeight:45},
  // Shared shell face value, not a stack of HP bars. A late physical brace costs
  // stamina; the original short, input-timed parry remains a rewarded response.
  guardDiscipline:{maxHealth:.35,longestShell:6,chainWindow:2.2,chainLimit:4,firstCost:.14,chainCost:.095,
    absorbedCost:.42,regenDelay:1.0,breakSeconds:.6,precisionWindow:.24},
  guardian:{parryWindow:.26,returnDamage:.82,returningShieldRadius:22,airborneTargetDepth:70,shieldCruiseZ:52,unarmedDamage:.68,unarmedPoise:.44,unarmedReach:.72,unarmedTravel:.78,withoutShieldGuard:.095,awakeningWardFraction:.32,awakeningWardTime:4.2},
  paladin:{finisher:1.14,parryHeal:.03,crossDelay:.13,crossDamage:[.56,.44],crossAngle:34},
  elementalist:{aimDepth:74,torsoRatio:.51,minimumAimZ:21,awakeningElements:['fire','frost','lightning','fire','arcane']},
  activeArts:{
    reachFallback:235,zoneTail:.25,depthScale:1.65,standardHeight:155,
    follow:{delay:.19,height:150,share:.26,knock:50},
    launchWake:{advance:146,ratio:.25,delay:.14,height:125,knock:38},
    chargeWake:{advance:.87,delay:.19,ratio:.24},
    wardRupture:{ratio:.57,absorbThreshold:.07,delay:.09},
    quake:{step:108,falloff:[1,.76,.54],shares:[.78,.33,.25],interval:.16,tailKnock:91},
    collapse:{leadFraction:.62,share:.43,height:130,extraKnock:104,lightKnock:5,maxDisplacement:14},
    relay:{share:.30,delay:.23,height:165},
  },
  contact:{
    shield:{hand:.22,tip:.94,height:54,endHeight:78,padding:15},
    hammer:{hand:.16,tip:1,height:92,endHeight:20,padding:11},
  },
  awakening:{
    paladin:{choreography:'verdict',finalLaunch:0,finalKnock:108},
    assassin:{choreography:'ambush',finalLaunch:0,finalKnock:63},
    guardian:{choreography:'bulwark',finalLaunch:0,finalKnock:205},
    priest:{choreography:'quake',finalLaunch:365,finalKnock:180},
    elementalist:{choreography:'convergence',finalLaunch:0,finalKnock:100},
    terrainKnock:19,preFinalDamage:.145,finalDamage:.42,
    preFinalPoise:.14,finalPoise:.42,maxAltitude:270,
  },
  hitPresentationHeight:42,
} as const;

/** Applies to this cast only. Old saves used a 440 ms window and allowed commands. */
export function directionWindow(ms?:number){
  const r=PROFESSION_RULES;
  return typeof ms==='number'&&Number.isFinite(ms)?Math.round(Math.max(r.commandWindowMinMs,Math.min(r.commandWindowMaxMs,ms))):r.commandWindowMs;
}
const percent=(fraction:number)=>Math.round(100*fraction);
export const MANUAL_REWARD_LABEL=`冷却 −${percent(1-PROFESSION_RULES.manualCooldown)}% · 消耗 −${percent(1-PROFESSION_RULES.manualCost)}% · 伤害 +${percent(PROFESSION_RULES.manualDamage-1)}%`;

type SkillTiming=readonly [startup:number,active:number,recovery:number];
const skillTimings:Readonly<Record<ProfessionId,readonly SkillTiming[]>>={
  paladin:[
    [.10,.10,.17],[.13,.09,.19],[.15,.10,.20],[.075,.245,.14],
    [.17,.10,.24],[.23,.11,.18],[.18,.08,.16],[.10,1.10,.20],
  ],
  assassin:[
    [.082,.085,.12],[.065,.075,.115],[.094,.11,.14],[.12,.08,.13],
    [.052,.225,.12],[.093,.085,.14],[.135,.19,.17],[.10,1.10,.20],
  ],
  guardian:[
    [.127,.105,.19],[.095,.09,.16],[.097,.28,.18],[.16,.10,.20],
    [.056,.67,.16],[.16,.092,.17],[.21,.12,.23],[.10,1.10,.20],
  ],
  priest:[
    [.215,.105,.24],[.117,.105,.18],[.095,.245,.17],[.141,.09,.17],
    [.23,.11,.22],[.185,.10,.16],[.092,.601,.16],[.10,1.10,.20],
  ],
  elementalist:[
    [.155,.088,.17],[.186,.12,.18],[.124,.12,.16],[.21,.10,.19],
    [.22,.105,.24],[.146,.11,.175],[.048,.067,.115],[.10,1.10,.20],
  ],
};
const skillPhases=new Map<string,SkillTiming>();
export const professionSkillTiming=(moveId:string)=>skillPhases.get(lessonSource(moveId));

const sequences:readonly CommandSequence[]=[
  ['up','up'],['right','right'],['down','right'],['down','down'],
  ['left','left'],['right','down'],['left','up'],['up','down']
];

interface Profession {
  id:ProfessionId;
  name:string;
  description:string;
  baseClass:ClassId;
  color:string;
  skills:readonly SkillDefinition[];
  commands:Readonly<Record<string,CommandSequence>>;
  chain:readonly Motion[];
  normalArts?:readonly SkillDefinition[];
  stats:{health:number;attack:number;speed:number;reduction:number};
}

function define(
  id:ProfessionId,name:string,description:string,baseClass:ClassId,color:string,stats:Profession['stats'],
  strikes:readonly StrikeRow[],rows:readonly [SkillRow,SkillRow,SkillRow,SkillRow,SkillRow,SkillRow,SkillRow,SkillRow],
  normalRows:readonly (SkillOptions&{effect:string})[]=[]
):Profession {
  const contact=id==='guardian'?'shield':id==='priest'?'hammer':undefined;
  const skills=rows.map(([slug,label,description,effect,options],index):SkillDefinition=>({
    id:id+'_'+slug,name:label,classId:baseClass,description,effect,color,kind:'active',branch:name,
    level:1,cost:0,maxRank:5,rankPower:.12,rankCooldown:.04,stamina:baseClass==='mage'?0:11,mana:baseClass==='mage'?10:0,
    cooldown:index===7?30:5,ultimate:index===7,icon:'vault/'+id+'-'+(index+1),...options
  }));
  skills.forEach((skill,index)=>skillPhases.set(skill.id,skillTimings[id][index]));
  const chain=strikes.map(([name,blade,startup,reach,power,options],i):Motion=>({
    id:id+'_normal_'+(i+1),name,blade:normalRows.length||options?.shieldStroke?undefined:blade,family:'light',startup,reach,power,
    active:PROFESSION_RULES.normal.active,recovery:PROFESSION_RULES.normal.recovery,
    lane:PROFESSION_RULES.normal.lane,contact,travel:normalRows.length?0:PROFESSION_RULES.normal.travel,
    poise:PROFESSION_RULES.normal.poise,knock:PROFESSION_RULES.normal.knock,...options
  }));
  const normalArts=normalRows.length?normalRows.map((options,index):SkillDefinition=>({
    id:chain[index].id,name:chain[index].name,classId:baseClass,description:'',kind:'active',
    branch:name,level:1,cost:0,maxRank:1,power:chain[index].power,...options
  })):undefined;
  return {id,name,description,baseClass,color,stats,skills,commands:Object.fromEntries(skills.map((s,index)=>[s.id,sequences[index]])),chain,normalArts};
}

export const professionMovementArts={
  paladin:{run:{normal:2,name:'越步贯印',travel:71},air:[
    {normal:0,name:'离地截刃'},{normal:3,name:'上挑接誓'},{normal:5,name:'落刃封径'}]},
  assassin:{run:{normal:1,name:'贴影突刺',travel:95},air:[
    {normal:1,name:'腾身双刺'},{normal:3,name:'空翻交刃'},{normal:4,name:'踏影落刺'}]},
  guardian:{run:{normal:0,name:'持盾顶进',travel:83},air:[
    {normal:0,name:'空中盾顶'},{normal:2,name:'举盾顶抬'},{normal:3,name:'落盾镇地'}]},
  priest:{run:{normal:1,name:'疾步荡钟',travel:64},air:[
    {normal:0,name:'跃身绕钟'},{normal:2,name:'抽链吊钟'},{normal:3,name:'坠钟叩地'}]},
} as const;

export function professionMovementMove(job:keyof typeof professionMovementArts, kind:'run'|'air',stage=0):Motion {
  const path=professionMovementArts[job],spec=kind==='run'?path.run:path.air[stage],base=PROFESSIONS[job].chain[spec.normal];
  const drop=kind==='air'&&stage===2;
  return {...base,id:job+'_'+kind+'_'+(stage+1),name:spec.name,travel:kind==='run'?path.run.travel:drop?base.travel:14,
    launch:kind==='air'&&!drop?Math.max(135,base.launch??0)*.53:undefined,landing:drop||undefined,
    slam:drop||undefined,heavyContact:drop||undefined,knock:kind==='run'?(job==='guardian'?87:57):drop?142:base.knock};
}

export const professionChargeProfiles={
  paladin:{name:'合誓收锋',weak:'圣刃贯印',full:'圣烬断潮',short:{id:'paladin_short_charge',name:'圣刃贯印',family:'heavy',blade:'thrust',startup:.139,active:.10,recovery:.228,reach:149,lane:31,travel:43,power:1.72,poise:55,knock:175,heavyContact:true}},
  assassin:{name:'敛息藏锋',weak:'近身交刃',full:'无烛散锋',short:{id:'assassin_short_charge',name:'近身交刃',family:'heavy',blade:'back',startup:.088,active:.104,recovery:.221,reach:122,lane:34,travel:39,power:1.78,poise:44,knock:93,heavyContact:true}},
  guardian:{name:'沉肩立盾',weak:'铁壁撞击',full:'城门正断',short:{id:'guardian_short_charge',name:'铁壁撞击',family:'heavy',shieldStroke:'drive',contact:'shield',startup:.132,active:.115,recovery:.224,reach:117,lane:34,travel:56,power:1.82,poise:67,knock:191,heavyContact:true}},
  priest:{name:'持链聚响',weak:'坠钟重锤',full:'坠钟地裂',short:{id:'priest_short_charge',name:'坠钟重锤',family:'heavy',blade:'heavy',contact:'hammer',startup:.175,active:.14,recovery:.207,reach:138,lane:41,travel:26,power:1.90,poise:61,knock:163,heavyContact:true}},
  elementalist:{name:'引式聚棱',weak:'折霜双矢',full:'三相雷锋'},
} satisfies Record<ProfessionId,{name:string;weak:string;full:string;short?:Motion}>;

export const professionChargedArts={
  paladin:{name:'圣烬断潮',effect:'wave',element:'fire',range:635,speed:755,pierce:8,power:2.39,poiseDamage:60,burn:2.60},
  assassin:{name:'无烛散锋',effect:'fan',element:'arcane',range:460,speed:850,pierce:2,power:2.08,poiseDamage:44,hits:4,spread:.085},
  guardian:{name:'城门正断',effect:'launch',element:'physical',range:166,launch:215,power:2.43,poiseDamage:85},
  priest:{name:'坠钟地裂',effect:'profession-quake',element:'physical',range:175,radius:186,power:2.76,poiseDamage:77},
} satisfies Record<Exclude<ProfessionId,'elementalist'>,Partial<SkillDefinition>>;

export const PROFESSIONS={
  paladin:define('paladin','惩戒圣骑','六段圣刃衔接，靠招架与终结技打出爆发。','swordsman','#ffc977',
    {health:1.08,attack:1.01,speed:1.00,reduction:.05},
    [
      ['燃锋','cut',.065,118,.94,{travel:34}],['回戒','back',.060,126,1.03],['贯印','thrust',.084,143,1.12,{travel:37}],
      ['引烬','rise',.10,122,1.06,{launch:375}],['裁环','wheel',.082,146,1.20],
      ['断禁','heavy',.14,154,1.48,{travel:32,poise:45,knock:182,slam:true,heavyContact:true}]
    ],[
      ['rise','举誓裂刃','圣刃挑空，未近身时仍可用前方圣光接应；随后可将燃誓裂波接向空中。','launch',{style:'launch-wake',element:'fire',power:1.54,launch:420,range:142,radius:178}],
      ['flame','燃誓裂波','斩出贯穿圣火，首个受击点延迟爆燃。','wave',{style:'impact-wake',power:1.36,element:'fire',range:559,speed:760,pierce:8,burn:2.1,radius:157,cooldown:4}],
      ['vortex','裁罪轮','先聚拢杂兵，随后以收束爆发推开敌人。','profession-collapse',{style:'near-center',element:'fire',power:2.30,radius:220,pull:275,hits:4,interval:.19,duration:.90,cooldown:7}],
      ['charge','破令冲锋','以连斩突入，身后留下迟发圣焰。','dash',{style:'charge-wake',element:'fire',power:1.46,range:154,distance:230,radius:150,poiseDamage:38,cooldown:5}],
      ['fall','天刑坠刃','由空中落下，震裂脚下地面。','plunge',{power:2.15,radius:168,airBonus:.40,poiseDamage:54,cooldown:7}],
      ['cross','交焰裁线','两束灼热斩线压过战场。在誓旗内接天刑坠刃后，向前施放，让两束裁线斜穿落点。','profession-cross',{power:2.04,element:'fire',range:485,width:60,poiseDamage:38,cooldown:6}],
      ['blessing','持烬圣祝','立下圣焰誓旗，为近处战斗提供护持和增伤。','profession-stance',{power:1.23,duration:6,cooldown:8}],
      ['awakening','天罚 · 昼烬审断','踏前挑起敌人，跃身追斩，再一剑砸回地面。按住上下可改落点。','ultimate',{power:5.7,poiseDamage:156,element:'fire',stamina:22}]
    ]),
  assassin:define('assassin','幽影刺客','五段快刃，闪避隐身，穿背后维持潜行，遗影会追击。','swordsman','#c99cff',
    {health:.86,attack:.98,speed:1.16,reduction:0},
    [
      ['隐牙','cut',.049,99,.75,{recovery:.10}],['贴刃','thrust',.052,111,.82,{travel:25,recovery:.10}],
      ['反刺','back',.060,110,.92],['残月','wheel',.057,125,1.09],
      ['影尾','back',.068,134,1.24,{travel:26,poise:21,knock:73}]
    ],[
      ['rise','影牙挑空','近身挑空后在同一敌人身后结成影刺；首刀斩空则无追击。','launch',{style:'shadow-wake',element:'arcane',power:1.28,range:132,radius:151,launch:410,cooldown:4}],
      ['backstab','无烛背袭','潜行越过目标，从背后出刃，留下一道延迟回切。潜行持续到时限或受击。','profession-shadow',{style:'impact-wake',power:1.85,range:292,radius:131,poiseDamage:28,cooldown:6}],
      ['lotus','暗刃重莲','暗刃连绞将目标卷入中心，末段交叉斩击。','profession-collapse',{style:'near-center',element:'arcane',power:2.28,radius:190,pull:320,hits:6,interval:.105,duration:.78,cooldown:6}],
      ['decoy','遗影连斩','派出遗影追逐敌人，协同攻击，至多连击四次。','profession-echo',{power:1.93,element:'arcane',style:'shadow-echo',radius:153,range:390,hits:4,delay:.21,interval:.42,duration:2.1,cooldown:7}],
      ['flurry','幻潮连步','穿过前排杂兵，沿路分三次切击。遇首领或稳固目标止步。','dash',{pierceFormation:true,power:1.65,range:98,distance:205,cooldown:5}],
      ['fan','冷影飞锋','散射五柄锋刃压制前方。幻潮连步穿身命中后，松开方向接飞锋可回头扫射。','fan',{power:1.57,range:393,speed:800,pierce:2,hits:5,spread:.091,cooldown:5}],
      ['cross','绝影交裁','双刃交错穿过前排，击穿正面防御。按住上或下调整交会线，正中两刃都能命中。','thrust',{power:2.42,range:210,width:54,waveHeight:138,poiseDamage:55,cooldown:8}],
      ['awakening','幽影 · 无烛回廊','往返穿过敌阵，沿途切割，回到近侧收刀。用上下换线捕捉后排。','ultimate',{power:6.1,poiseDamage:123,element:'arcane',stamina:22}]
    ]),
  guardian:define('guardian','铁壁守卫','四段重盾；连续硬接重击耗气，气空破防 0.6 秒。看准招架可反击。','swordsman','#ffe4a9',
    {health:1.27,attack:.99,speed:.87,reduction:.23},
    [
      ['抵垒','thrust',.075,102,.96,{shieldStroke:'drive',poise:31,travel:20}],
      ['门盾','back',.085,104,1.12,{shieldStroke:'brace',poise:39,travel:10}],
      ['撞钟','rise',.101,113,1.31,{shieldStroke:'lift',launch:300,travel:27,poise:32}],
      ['撞城','heavy',.155,138,1.89,{shieldStroke:'drop',travel:23,poise:64,knock:185,slam:true,heavyContact:true}]
    ],[
      ['crush','壁门震击','以盾沿撞起近敌，同时在低位推出贴地盾波。','launch',{style:'shield-wake',element:'physical',power:1.50,range:141,radius:190,launch:326,poiseDamage:55,cooldown:4,requiresShield:true}],
      ['wall','刻光壁垒','护盾吸收重击后反震一次。各类护盾共用 35% 生命上限，叠盾不续时、不补已损护盾。','ward',{style:'ward-rupture',radius:204,power:1.30,poiseDamage:44,wardFraction:.28,duration:4,cooldown:7}],
      ['ram','铁壁攻城','霸体顶盾推进，挤在盾前的杂兵会被一路推到墙根。末撞震地，撞上硬目标额外破势。','dash',{style:'charge-wake',element:'physical',power:1.66,superArmor:.68,distance:250,range:145,radius:180,poiseDamage:46,requiresShield:true}],
      ['fault','盾根脉冲','三道地裂依次向前推进，后续冲击把敌人压出近身空间。','profession-fronts',{element:'physical',power:2.13,range:342,radius:172,hits:3,interval:.16,duration:.72,poiseDamage:48,cooldown:6,requiresShield:true}],
      ['reflect','逆击圣壁','摆开攻架，格挡时打出反伤。','counter',{power:1.70,duration:.67,cooldown:6,requiresShield:true}],
      ['boomerang','轮壁飞盾','脱手盾飞出后盾击变弱。回程可再次穿击，接盾恢复。逆击圣壁挡下攻击后，向前掷盾追击出手者。','profession-shield',{power:2.30,range:480,speed:731,pierce:12,poiseDamage:54,cooldown:7,requiresShield:true}],
      ['drop','天垒落印','落下一枚重盾，击退攻击点周围敌人。飞盾命中后向前施放，可锁定盾击处。','meteor',{power:2.58,radius:176,range:364,hits:1,poiseDamage:60,cooldown:8}],
      ['awakening','圣盾 · 永固山门','举盾步步推进，把沿路杂兵顶到一起。终击震开敌人并护身，上下可转向。','ultimate',{power:5.1,poiseDamage:195,stamina:21,requiresShield:true}]
    ]),
  priest:define('priest','狂怒祭司','四段链锤，大范围拉拽，低血量提高爆发。','swordsman','#fb785d',
    {health:1.19,attack:.94,speed:.91,reduction:.08},
    [
      ['甩环','wheel',.086,142,.96,{poise:20,recovery:.17,travel:26}],['倒链','back',.092,158,1.08,{travel:14,poise:23}],
      ['锤上','rise',.102,139,1.18,{launch:202,poise:26}],
      ['落砧','heavy',.183,174,1.61,{travel:20,poise:52,knock:192,slam:true,heavyContact:true}]
    ],[
      ['quake','裂殿之锤','重锤击倒近敌，地裂继续向前分两段推进。','profession-quake',{style:'quake-fronts',element:'physical',power:1.85,radius:172,poiseDamage:48,cooldown:5}],
      ['hook','狱链回拽','甩锤串回整排敌兵。命中首领则借力踏近，朝前接裂殿之锤可钉砧。','projectile',{style:'hook',element:'fire',power:1.45,range:498,pierce:3,pull:176,speed:855,cooldown:5}],
      ['shoulder','狂怒肩撞','挺肩撞开近敌，收脚时锤头砸地。按上或下把前排杂兵撞向侧排，锤头也砸向那里。','dash',{style:'charge-wake',element:'fire',power:1.52,range:131,distance:188,radius:155,superArmor:.64,poiseDamage:48,cooldown:5}],
      ['banner','焚铭战旗','插旗震开围攻者；站在圣域内获得护持，归坛净除一次灼烧、冻缚或感电。','profession-stance',{style:'banner-sanctuary',radius:197,power:1.23,duration:6,cooldown:8}],
      ['meteor','陨锤跳劈','砸向落点，短暂震开围攻者。','meteor',{power:2.25,range:390,radius:163,poiseDamage:57,cooldown:7}],
      ['rage','血誓狂化','支付生命进入狂化，攻击和嗜血更强，期间也承受更多伤害。','profession-fury',{power:1.25,duration:5.25,cooldown:8}],
      ['spin','血辙连环','旋挥链锤，边移动边清扫身边敌人。狂化时前四轮收拢杂兵，末轮甩开。','spin',{power:2.34,hits:5,interval:.125,duration:.69,radius:169,poiseDamage:39,cooldown:7}],
      ['awakening','炽怒 · 狱钟倾覆','甩锤勾回杂兵，跃起落砧将其震飞。上下换线，带着敌人砸向下一排。','ultimate',{power:6.2,poiseDamage:178,element:'fire',stamina:26}]
    ]),
  elementalist:define('elementalist','元素魔导士','四段交错咏唱，以火、冰、雷触发反应。','mage','#a8c2ff',
    {health:.92,attack:1.00,speed:1.03,reduction:.04},
    [
      ['焰种','cut',.078,410,.73],['霜弦','back',.074,470,.65],
      ['引雷','thrust',.079,500,.92],['星引','wheel',.091,460,1.10]
    ],[
      ['orb','熔辉陨球','火球撞击飞溅，原爆点再延迟爆燃。','orb',{style:'impact-wake',power:1.42,element:'fire',range:650,speed:515,splash:145,radius:196,burn:2.2,cooldown:4}],
      ['spike','冰墓棱阵','三道冰棱沿锁定方向推进，命中减速。','profession-fronts',{style:'frost-fronts',power:2.0,element:'frost',range:440,radius:163,slow:.36,hits:3,interval:.16,duration:.78,cooldown:6}],
      ['thunder','连锁霆狱','跳雷跨越多个敌人，先中目标的位置还会迟发一次雷爆。','chain',{style:'relay-impact',power:2.10,element:'lightning',range:588,radius:220,hits:5,interval:.115,cooldown:6}],
      ['well','坠星引井','引力井先拉拢远处敌群，闭合时集中爆破。','profession-collapse',{power:2.05,element:'arcane',range:470,radius:249,pull:310,hits:5,interval:.18,duration:.96,cooldown:7}],
      ['meteor','赤昼落星','大范围拖曳火雨，造成三次落点灼击。','meteor',{power:2.80,element:'fire',range:511,radius:182,hits:3,burn:2.3,poiseDamage:46,interval:.16,duration:.83,cooldown:8}],
      ['lance','贯潮冰矛','发出一线可穿透的霜矛，减速沿线敌人。','bolt',{power:2.02,element:'frost',range:580,speed:930,pierce:8,slow:.26,poiseDamage:52,cooldown:6}],
      ['blink','闪雷迁步','闪现到前方，并以落点雷环拒敌。贯潮冰矛命中后，向前迁步斜切冰痕，引爆冰雷。','blink',{power:1.47,element:'lightning',distance:185,radius:113,invulnerable:.22,cooldown:5}],
      ['awakening','元素 · 晦星聚变','火、冰、雷轮流点燃星核，诱发连锁反应。按方向键移动星核，末拍引爆。','ultimate',{power:5.75,poiseDamage:136,element:'lightning',mana:28,range:485}]
    ],[
      {effect:'orb',element:'fire',range:475,speed:595,width:17,splash:68,burn:1.4},
      {effect:'fan',element:'frost',range:515,speed:770,hits:2,spread:.072,slow:.18},
      {effect:'bolt',element:'lightning',range:545,speed:945,pierce:3},
      {effect:'orb',element:'arcane',range:520,speed:525,splash:85}
    ])
} satisfies Record<ProfessionId,Profession>;

export function professionLoadout(base:PlayerLoadout,id:ProfessionId,equipped?:readonly (string|null)[],learned?:Readonly<Record<string,number>>,training=false,lessons:readonly SkillDefinition[]=[]):PlayerLoadout {
  const profession=PROFESSIONS[id],active=profession.skills.slice(0,4),ultimate=profession.skills[7];
  const adv=advancedSkillsFor(id),passives=PROFESSION_PASSIVES[id];
  const pool=[...profession.skills,...adv,...passives,...lessons];
  const known:Record<string,number>=Object.fromEntries(profession.skills.map(s=>[s.id,Math.max(1,learned?.[s.id]??1)]));
  for(const s of adv)if(training||(learned?.[s.id]??0)>0)known[s.id]=training?Math.max(3,learned?.[s.id]??3):learned![s.id];
  for(const s of passives)if((learned?.[s.id]??0)>0)known[s.id]=learned![s.id];
  const slots=equipped?.map((key,index)=>{
    const art=pool.find(s=>s.id===key);
    return art&&art.kind==='active'&&!!art.ultimate===(index===4)?art.id:null;
  });
  const pMap:Record<string,number>={...base.passives};
  let bonusHp=0,bonusStam=0,bonusMana=0;
  for(const s of passives){
    const r=known[s.id]||0;if(!r)continue;
    const val=(s.bonus??0)*r;
    if(s.effect==='vitality')bonusHp+=val;
    else if(s.effect==='stamina')bonusStam+=val;
    else if(s.effect==='mana')bonusMana+=val;
    else pMap[s.effect]=(pMap[s.effect]||0)+val;
  }
  return {...base,classId:profession.baseClass,profession:id,skillDefinitions:[...pool],passives:pMap,
    equipped:slots?.length===5?slots:[...active.map(a=>a.id),ultimate.id],skills:{...base.skills,...known},
    stats:{...base.stats,maxHp:Math.round((base.stats.maxHp+bonusHp)*profession.stats.health),
      maxStamina:base.stats.maxStamina+bonusStam,maxMana:base.stats.maxMana+bonusMana,
      attack:base.stats.attack*profession.stats.attack,
      speed:base.stats.speed*profession.stats.speed,defense:1-(1-base.stats.defense)*(1-profession.stats.reduction),
      poise:base.stats.poise+(pMap.poise||0),
      critChance:(base.stats.critChance??0)+(pMap.critBonus||0),
      critDamage:(base.stats.critDamage??0)+(pMap.critDamageBonus||0),
      cdr:Math.min(.35,(base.stats.cdr??0)+(pMap.cdrBonus||0)),
      elemDamage:(base.stats.elemDamage??0)+(pMap.elementPower||0)}};
}

export function manualProfessionSkill(profession:ProfessionId,directions:readonly CommandDirection[]):string|undefined {
  const last=directions.at(-1),previous=directions.at(-2);
  if(!last||!previous)return;
  return Object.entries(PROFESSIONS[profession].commands).find(([,sequence])=>sequence[0]===previous&&sequence[1]===last)?.[0];
}

const normalPose:Record<BladeShape,string>={
  cut:'ground_1',back:'ground_2',thrust:'ground_3',rise:'ground_4',wheel:'ground_5',heavy:'ground_6',fall:'air_3'
};
const elementalistNormals=['mage_spark','mage_twin','storm_lance','mage_orb'];
const elementalistPose:Record<string,string>={
  orb:'ember_orb',pillar:'ice_spire','profession-fronts':'ice_spire',chain:'spark_chain','profession-collapse':'winter_well',vortex:'winter_well',
  meteor:'falling_sun',bolt:'rime_bolt',blink:'storm_step',ultimate:'falling_sun'
};
const skillPose:Record<string,string>={
  launch:'sky_break',wave:'reed_wave',vortex:'frost_storm','profession-collapse':'frost_storm','profession-fronts':'root_shatter',dash:'ashen_step',
  plunge:'grave_dive',beam:'ember_lance','profession-cross':'ember_lance','profession-stance':'sword_altar',
  'profession-shadow':'sword_draw','profession-echo':'star_cage','profession-quake':'grave_dive',storm:'star_cage',fan:'needle_rain',thrust:'moon_thrust',
  ward:'orbit_ward',counter:'bell_counter','profession-shield':'returning_wave',meteor:'sun_fall',
  'profession-fury':'sword_altar',spin:'silent_wheel',projectile:'ember_hook',ultimate:'oath_wake',
  'body-flurry':'ground_5','steerable-chain':'ashen_step','hold-release':'sword_heavy',
  'body-grab':'moon_thrust','stance-counter':'bell_counter','air-plunge-combo':'grave_dive',
};

const visualMoves=new Map<string,string>();
for(const profession of Object.values(PROFESSIONS)){
  profession.chain.forEach((motion,i)=>visualMoves.set(motion.id,profession.baseClass==='mage'?elementalistNormals[i]:normalPose[motion.blade!]));
  profession.skills.forEach(skill=>visualMoves.set(skill.id,profession.baseClass==='mage'?elementalistPose[skill.effect]:skillPose[skill.effect]));
}
for(const job of Object.keys(professionChargedArts) as (keyof typeof professionChargedArts)[])
  visualMoves.set(job+'_charged',skillPose[professionChargedArts[job].effect]);
/** Current rig animation and its collision sockets use the same authored track. */
export function professionVisualMove(moveId:string):string {
  moveId=lessonSource(moveId);
  const direct=visualMoves.get(moveId);
  if(direct)return direct;
  if(moveId.endsWith('_ult2'))return moveId.startsWith('mage_')||moveId.startsWith('elementalist_')?'falling_sun':'oath_wake';
  if(moveId.includes('_adv_')){
    const caster=moveId.startsWith('mage_')||moveId.startsWith('elementalist_');
    const path=moveId.split('_')[0] as keyof typeof PROFESSIONS;
    const found=advancedSkillsFor(caster&&(path as string)==='mage'?'mage':(path as string)==='swordsman'?'swordsman':path).find(s=>s.id===moveId);
    if(found)return caster?(elementalistPose[found.effect]??'storm_lance'):(skillPose[found.effect]??'sword_heavy');
  }
  return moveId;
}
