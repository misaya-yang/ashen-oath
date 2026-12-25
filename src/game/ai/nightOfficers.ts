import type {BossDefinition} from '../../data/content';
import type {NightHunt} from '../../data/nightHunts';
import type {Expedition} from '../../domain/types';
import {attackForBeat,type BeatShape,type GraphBeat,type GraphMove} from './BossMoveGraph';
import {playOfficerArt,type OfficerCast} from './nightOfficerFloor';

type Move=readonly [name:string,hint:string,pose:BeatShape,tell:number,tail?:number];
// Roster order follows each company's seven named officers. Their army's
// stance and the shared rank examination in phase two remain independent.
const moves:readonly (readonly Move[])[]=[
  [
    ['十字猎钉','斜穿两排猎钉，落脚青角','brace',1.34],
    ['草身替命','砍倒草人，别让替身点燃','root-cast',2.18],
    ['吹灯弩','把弩线引向侧灯，锁线后离开','snare',1.91],
    ['断尾剪','沿犬影翻滚，穿过刀口','return',1.08],
    ['两轮炭辙','跳越头车，落地后换线','lunge',1.04,1.23],
    ['窑口添薪','站上工牌拦下回火，别让他回血','root-cast',1.18],
    ['嗅迹反扑','离开旧脚印，诱出第二扑再折返','lunge',.91,1.17],
  ],[
    ['抬棺夹道','沿路闯出合拢的两扇栅门','brace',1.22],
    ['双口逆令','先夺正面青旗，再沿原路倒退','return',1.17,1.48],
    ['对钹合声','两道声环相交时跃起','lift',1.12],
    ['哭丧缝线','绕到纸人背后，让哭线落空','snare',1.58],
    ['踏窖三锣','留在锣心，一跳越过三声','overhead',1.08,.64],
    ['一息收声','进入青幕后收招静立，忍过尾音','brace',1.52,.63],
    ['复丧回音','走出钟影，回响时招架第二响','crown',.93,1.34],
  ],[
    ['绞锚沉舟','走到锚链一侧，斩断锚头','snare',2.42],
    ['浮标易色','先纵移到浮标，再踏进退潮后的水心','crown',1.11,1.16],
    ['倒礁镜','让倒影离身，站到镜浪外缘','root-cast',1.37],
    ['卷网收口','顶住回拖，挣脱网口','snare',1.47],
    ['折桨侧倾','赶到未断的船头，第二击跳过横桨','lift',1.25,1.14],
    ['盐闩封门','躲开盐池，趁门闩露出击碎它','overhead',.86,2.02],
    ['退水割滩','避开涨潮，在退潮时向浪头翻滚','return',1.03,1.08],
  ],[
    ['坠桥残桩','起跳越过冰刺，落到前方桥桩','lift',1,1.13],
    ['双烽岔路','两道冰路夹击，站进侧面狭缝','brace',1.18],
    ['月轮囚钉','进入月心，在冰轮合上前招架','crown',1.47],
    ['逆雪埋痕','朝侧线走，让倒印埋掉另一侧雪标','snare',1.2],
    ['三重雪崩','纵移避开滚雪，莫退回旧路','overhead',.93,1.83],
    ['夺毡留火','打碎冻毡，站到余温上','root-cast',2.28,.92],
    ['假哨追凶','让狼影扑空，随即回身迎击','lunge',1.58,1.08],
  ],[
    ['掌心铜印','先引开热印，锁定后进水槽','root-cast',1.81],
    ['钳轨绞杀','冲进两钳张开的斜口','brace',1.39],
    ['灼眼巡工','沿任一方向持续移动，甩掉灼光','crown',1.33],
    ['锁影冲床','打断脚边锁钉，再逃出冲床','snare',2.23],
    ['两面大砧','头锤跳过，二锤迎面招架','overhead',1.09,1.28],
    ['引焰过芯','把火种带往青圈，再离开火池','root-cast',1.21,1.03],
    ['折铁回炉','侧避去刃，踩进回刃内圈','return',.96,1.13],
  ],[
    ['朱笔勾销','避开横笔，沿竖笔的缺口穿过去','sweep',.92,1.14],
    ['双生同契','砍破共名碑，在另一端接住真名','snare',2.09,1.29],
    ['倒星追名','连走两次避开星落，末星锁定再跳','crown',.85,1.94],
    ['无言之刻','引开剜字刀，反手斩断空白字牌','return',1.37,1.93],
    ['碎阶登殿','沿青阶斜走两步，避开崩塌','lift',1.08,1.26],
    ['庭前禁声','避开跪石，站在青圈里挥刀作证','brace',1.69],
    ['退简飞书','迎面挡下退书，别让刀锋越过原处','sweep',1.23],
  ],
];
type Site=Pick<NightHunt,'army'|'rank'>;
export function nightOfficer(site:Site){
  const move=moves[site.army]?.[site.rank];
  if(!move)return;
  const [name,hint]=move;
  return {name,hint};
}

export function officerChief(site:NightHunt,run:Pick<Expedition,'events'|'difficulty'|'entryLevel'>,base:BossDefinition):BossDefinition{
  const profile=moves[site.army]?.[site.rank],graph=base.graph;
  if(!profile||!graph)return base;
  const [name,hint,pose,tell,tail=0]=profile;
  const beat:GraphBeat={id:'officer',attack:'ritual',pose,windup:tell*(run.difficulty==='explore'?1.17:1),
    active:tail+.29,recovery:.59,range:2200,depth:58,color:base.color,
    damage:Math.round(base.damage*1.08),mechanic:'night-officer'};
  const debut:GraphMove={id:site.id+'-officer',name,starts:beat.id,beats:[beat],phases:[1],
    window:[0,beat.range],cooldown:run.difficulty==='challenge'?7.9:10.5,weight:2.1};
  // Give the named opener the first approach; later rotations use the live
  // threat director. No phase-two move or counter is replaced.
  const rotations=graph.moves.map(m=>m.phases.includes(1)?{...m,earliest:Math.max(1,m.earliest??0)}:m);
  return {...base,tell:hint,moves:[...base.moves,attackForBeat(debut,beat)],
    graph:{...graph,moves:[...rotations,debut]}};
}
export function startOfficerArt(...args:OfficerCast){
  const id=args[2].definitionId;
  const army=Number(id.at(-2)),rank=Number(id.at(-1)),profile=moves[army]?.[rank];
  if(profile)playOfficerArt(army*10+rank,profile[1],...args);
}
