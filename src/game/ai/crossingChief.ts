import {content,type BossDefinition} from '../../data/content';
import {crossing,type Crossing} from '../../data/crossings';
import type {Frontier} from '../../data/frontiers';
import type {Expedition} from '../../domain/types';
import {attackForBeat,type GraphBeat,type GraphMove,type MoveSignal} from './BossMoveGraph';
import {rematchMoves} from './crossingRematch';

// The room choice destroys a piece of each captain's equipment. The survivor
// changes their fighting style as well as losing a part of the second stance.
const keepers={
  comb:{name:'蜡巢主·金琥',visual:'actor:cross-comb',color:'#ffb534',pace:168,
    phase:'松烟醒蛰',rite:'分巢采蜜',lead:1.14,follow:1.12,
    answer:['依次踏入两枚青色蜜印','毒巢已焚，踏进最后一枚蜜印']},
  pendulum:{name:'逆时吏·迟枢',visual:'actor:cross-pendulum',color:'#e1b5ff',pace:146,
    phase:'停柩一刻',rite:'钟摆过膝',lead:1.08,follow:1.23,
    answer:['在铜索上连跳两次，避开往返钟摆','配重已拆，起跳避开钟摆']},
  keel:{name:'吃水监·锈桅',visual:'actor:cross-keel',color:'#37d8d2',pace:135,
    phase:'干坞倒灌',rite:'两次吃水',lead:1.12,follow:1.07,
    answer:['追随青色船心，别被退潮甩下','深舱已空，守住一次船心']},
  whiteout:{name:'盲旗手·寒翎',visual:'actor:cross-whiteout',color:'#96cfff',pace:150,
    phase:'风雪点卯',rite:'雁行飞矢',lead:1.64,follow:0,
    answer:['别追白旗，等青旗亮起再入圈站稳','假旗已倒，在青旗内站稳']},
  sluice:{name:'铸伪师·烫印',visual:'actor:cross-sluice',color:'#ff8144',pace:129,
    phase:'千钱一面',rite:'赤砂浇金',lead:1.55,follow:1.02,
    answer:['抢攻削去一成架势，退到炉圈外','铸模骤冷，抢攻裂模再离开炉圈']},
  masque:{name:'借影伶·迟幕',visual:'actor:cross-masque',color:'#d697eb',pace:192,
    phase:'影子谢幕',rite:'替身登台',lead:2.02,follow:0,
    answer:['将影子带入青镜，定影后撤出','镜台已拆，直接撤出影圈']},
} as const;

export function crossingChiefName(id:string):string|undefined{
  const route=crossing(id);
  return route?keepers[route.slug].name:undefined;
}

function repertoire(route:Crossing,damage:number,risk:boolean,hard:boolean,easy:boolean){
  const {slug,id}=route,style=keepers[slug];
  const moves:GraphMove[]=[];
  const beat=(key:string,attack:GraphBeat['attack'],pose:GraphBeat['pose'],windup:number,range:number,
    extra:Partial<GraphBeat>={}):GraphBeat=>({id:key,attack,pose,windup,range,damage,color:style.color,
      depth:44,active:.17,recovery:.63,missRecovery:.89,...extra});
  const cut=(key:string,pose:GraphBeat['pose'],range=168)=>beat(key,'melee',pose,.43,range);
  const grab=()=>beat('grip','melee','lift',.57,164,{footprint:'throw',unparryable:true,missRecovery:1.11});
  const rush=(length:number)=>beat('rush','charge','lunge',length>300?.63:.48,length,
    {move:length,depth:36,active:length>300?.4:.27,wallRecovery:1.24});
  const fan=(shots:number,speed=452)=>beat('fan','bolt','brace',.59,849,
    {speed,spread:shots===2?.39:.22,projectiles:shots,damage:Math.round(damage*.78)});
  const ray=()=>beat('ray','beam','brace',.75,826,{depth:47,active:.33});
  const wave=(range:number,gaps=false)=>beat('wave','ring','crown',.76,range,
    {radius:range,active:.66,unparryable:true,footprint:gaps?'crown-gaps':undefined});
  const pin=(radius:number)=>beat('drop','slam','overhead',.83,875,{radius,targeted:true,unparryable:true});
  const chase=()=>beat('trace','slam','root-cast',.82,885,
    {radius:84,active:.85,footprint:'tracking-cracks',damage:Math.round(.76*damage)});
  // Reconsider at the end of a beat. Some replies only happen on contact,
  // others punish staying close or spending a second dodge too early.
  function phrase(label:string,name:string,cooldown:number,first:GraphBeat,reply?:GraphBeat,when?:MoveSignal,late=false){
    const beats=reply?[{...first,next:[{to:reply.id,when}],missRecovery:undefined,recovery:.18},reply]:[first];
    const low=first.attack==='bolt'?88:first.attack==='charge'?102:0;
    moves.push({id:id+'-'+label,name,window:[low,first.range],beats,starts:first.id,
      phases:late?[2]:[1,2],weight:late?2.05:1.45,cooldown});
  }
  function check(name:string,counterHint:string,first:GraphBeat,reply:GraphBeat){
    if(easy)return;
    phrase('answer',name,hard?5.2:6.7,first,reply,reply.attack==='melee'?'near':undefined);
    Object.assign(moves.at(-1)!,{reacts:'dug-in',counterHint,earliest:1.35});
  }
  // Offered only after the hero actually caught or evaded successive blows.
  function turn(name:string,counterHint:string,first:GraphBeat,reply:GraphBeat){
    if(!hard)return;
    phrase('turnback',name,7.4,first,reply,reply.attack==='melee'?'near':undefined);
    Object.assign(moves.at(-1)!,{reacts:'clash',counterHint,earliest:2.1});
  }
  switch(slug){
    case 'comb':
      turn('返巢扑翅','诱蜂撞墙 · 再迎向针隙',rush(491),fan(2,532));
      check('花心刺','离开蜜窝 · 贴身防挑刺',pin(102),grab());
      phrase('sting','针尾回刺',2.3,cut('sting','lift'),rush(238),'last-hit');
      phrase('dart','钻木投针',3.4,rush(422),fan(3));
      phrase('honey','封足蜜',4.6,chase(),pin(91),'dodged-twice');
      if(risk)phrase('ember','余蜂扑火',3.3,wave(205),cut('wing','return'),'near');
      else phrase('brood','五房放蜂',3.9,fan(5,389),pin(78));
      phrase('briar','百针穿叶',4.8,pin(106),fan(5,519),undefined,true);
      break;
    case 'pendulum':
      turn('丧钟错拍','近身躲开钟环，再纵向让过摆臂',wave(322),{...ray(),unparryable:true});
      check('悬钟索','沿缝穿过钟环 · 小心身前铜索',wave(318,true),cut('toll','lift',184));
      phrase('tick','分秒倒走',2.7,cut('tick','sweep',185),cut('tock','return',195),'near');
      phrase('knell','扶棺顶肩',3.2,rush(388),grab(),'near');
      phrase('wake','送葬钟声',4.8,ray(),wave(248),'near');
      if(risk)phrase('chain','断链夺步',3.6,grab(),rush(260),'last-hit');
      else phrase('weight','配重坠地',4.6,pin(120),wave(225),'near');
      phrase('reverse','逆摆扫堂',5.8,wave(312,true),ray(),undefined,true);
      break;
    case 'keel':
      turn('泊船入港','让开落锚 · 纵移躲过船首',pin(115),rush(455));
      check('锚链横拖','侧移过锚链 · 躲开船钩',{...ray(),unparryable:true},grab());
      phrase('hull','龙骨撞岸',3.4,rush(476),cut('helm','brace',207),'near');
      phrase('hook','铁钩系缆',2.8,grab(),pin(92),'last-hit');
      phrase('bow','船头分浪',3.7,fan(2),rush(335));
      if(risk)phrase('beach','搁浅横桨',3.8,cut('row','sweep',203),grab(),'near');
      else phrase('swash','舱底翻浪',4.5,wave(290),chase());
      phrase('stern','船尾涡流',6.2,pin(115),wave(324,true),undefined,true);
      break;
    case 'whiteout':
      turn('封旗乱阵','离开落箭点 · 避开身后冰裂',chase(),{...pin(93),afterimage:'fracture'});
      check('冰下飞羽','冰层会碎两次 · 及时离开',{...pin(96),afterimage:'fracture'},fan(3));
      phrase('pole','旗角刮骨',2.3,cut('pole','return',166),wave(229),'near');
      phrase('sleet','白羽齐射',3.8,fan(5,409),chase(),'dodged-twice');
      phrase('path','封山雪锥',4.3,chase(),cut('stab','lift'),'near');
      if(risk)phrase('spear','折旗为矛',3.2,rush(410),ray());
      else phrase('flight','引哨错射',3.9,ray(),fan(3));
      phrase('hush','踏雪无声',5.7,wave(339,true),pin(85),undefined,true);
      break;
    case 'sluice':
      turn('赤炉回火','沿炉缝躲避 · 跳过火路',wave(312,true),{...rush(471),afterimage:'wake'});
      check('烧尽钱纹','跳过熔金 · 走出铸印',{...rush(357),afterimage:'wake'},pin(98));
      phrase('tong','烙铁夹指',2.8,cut('clip','brace'),grab(),'near');
      phrase('press','铜钱压模',4.1,pin(121),cut('hammer','overhead',192),'near');
      phrase('mint','抛钱问路',3.7,fan(3,500),ray(),'last-hit');
      if(risk)phrase('steam','骤冷迸裂',4,wave(275,true),fan(2));
      else phrase('flow','熔金灌槽',4.8,ray(),chase());
      phrase('seal','错版双印',5.4,rush(361),pin(100),undefined,true);
      break;
    case 'masque':
      turn('穿镜夺影','横移切断倒影 · 躲开反身刺',{...pin(73),afterimage:'split'},rush(248));
      check('切开映身','横移躲过镜缝 · 别停步',{...wave(269,true),afterimage:'split'},chase());
      phrase('turn','转身换角',2.3,cut('draw','return',186),grab(),'last-hit');
      phrase('dash','穿帘亮相',3,rush(406),cut('turn','sweep',195),'near');
      phrase('silk','水袖缚足',4,ray(),rush(305));
      if(risk)phrase('glass','碎镜飞花',3.7,fan(5),cut('knife','lift'),'near');
      else phrase('double','镜中双身',4.6,chase(),rush(314));
      phrase('encore','谢幕返场',5.1,pin(86),grab(),'near',true);
      break;
  }
  const follow=risk&&slug!=='sluice'?0:style.follow;
  const rite=beat('seal','ritual',slug==='sluice'?'overhead':'root-cast',style.lead,2100,{
    mechanic:'cross-'+slug+(risk?'-broken':''),active:follow+.36,interval:follow,recovery:.82,
    damage:Math.round(damage*1.33),unparryable:true,
  });
  moves.push({id:id+'-rite',name:style.rite,window:[0,rite.range],beats:[rite],starts:'seal',
    phases:[2],weight:3.2,cooldown:hard?9.6:12});
  return moves;
}

export function crossingChief(site:Frontier,run:Pick<Expedition,'difficulty'|'entryLevel'|'events'>):BossDefinition|undefined{
  const route=crossing(site.id);
  if(!route)return;
  const style=keepers[route.slug],base=content.enemies[route.elite];
  const hard=run.difficulty==='challenge',easy=run.difficulty==='explore',risk=run.events.frontierRisk===true;
  const level=route.level+.5*Math.min(16,Math.max(0,run.entryLevel-route.level));
  // First clear loadouts gain their smith weapon in the fourth region.
  // These are regional budgets fixed at departure, never scaled to gear.
  const forged=route.chapter>=4;
  // The dock guard's frontal block already forces a longer exposure. Reserve the
  // increased melee punishment for the lighter fighters.
  const impact=route.slug==='keel'?1.74:forged?3.06:2.02;
  const damage=Math.round((23+level*1.51)*(easy?1:impact)*(hard?1.29:1));
  const poise=Math.round((182+level*13)*(easy?1:forged?3.21:2.55));
  const endurance=easy?.73:(forged?6.18:4.14)*(hard?1.22:1);
  const moves=repertoire(route,damage,risk,hard,easy);
  const warrant=hard&&run.events.forgeHunt?(run.events.firstMark?'first':'last'):undefined;
  if(warrant)moves.push(...rematchMoves(route,warrant==='first',damage,style.color));
  return {...base,id:route.id,visualId:style.visual,name:style.name,color:style.color,
    kind:'boss',boss:true,elite:true,tier:'elite',altitude:0,scale:1.12,damage,poise,reprisal:!easy,
    speed:style.pace*(hard?1.12:easy?.88:1),hp:Math.round((1460+207*level)*endurance),
    phaseAt:.57,phaseGate:true,phaseTwoPoise:Math.round(poise*.77),phaseName:style.phase,signatureName:style.rite,
    counter:style.answer[risk?1:0],tell:style.answer[risk?1:0],
    moves:moves.flatMap(move=>move.beats.map(b=>attackForBeat(move,b))),
    graph:{openWithRite:true,pursuit:true,transition:.77,warrant,
      echo:!easy?{name:style.phase+' · 回响',damage:Math.round(damage*1.19),radius:104,delay:1.06,color:style.color}:undefined,executeTime:hard?1.61:2.04,moves,
      phaseTwo:{speed:1.14,damage:1.07},liveness:{approach:106,maxBeats:2,
        afterBeat:hard?.08:easy?.32:.17,afterInterrupt:.33}}};
}
