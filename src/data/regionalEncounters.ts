import type {BossDefinition} from './content';
import {duelGraph} from './duelCounters';
import {combatBalance} from './combatBalance';
import type {Difficulty,EnemyDefinition} from '../shared/types';
import {vaultEnemy,type EnemyScale} from './vaultEnemies';

type Profile=Pick<EnemyDefinition,'formationRole'|'tactics'|'visualId'|'windupCue'>;
type Specialist='bell'|'tide'|'ram';
const profiles:Record<Specialist,Profile>={
  bell:{visualId:'actor:sentinel-march',windupCue:'shield',formationRole:'vanguard'},
  tide:{visualId:'actor:oracle-march',windupCue:'lantern',formationRole:'skirmisher',tactics:{standOff:321,withdrawInside:171,laneOffset:41}},
  ram:{visualId:'actor:ram-march',windupCue:'rush',formationRole:'outrider'},
};
// Story units keep their authored attacks, tier, health and bounty.
export const districtCombat:Record<string,Partial<Profile>>={
  bellpilgrim:profiles.bell,tidepriest:profiles.tide,furnaceimp:profiles.ram,
  harpooner:{formationRole:'skirmisher'},moltenarcher:{formationRole:'skirmisher'},
  frostdead:{formationRole:'interceptor'},icecharger:{formationRole:'outrider'},
  hollowblade:{formationRole:'hunter'},ringshade:{formationRole:'outrider'},starseer:{formationRole:'skirmisher'},
};
export interface March {name:string;panorama:'belfry'|'moonchannel'|'ramfoundry';hint:string;squads:readonly [readonly Specialist[],readonly Specialist[]]}
export const rotations:readonly March[]=[
  {name:'沉钟卫廊',panorama:'belfry',hint:'钟盾卫拦路 · 绕后，或等落盾再攻',squads:[['bell'],['bell','bell']]},
  {name:'逆潮灯渠',panorama:'moonchannel',hint:'潮灯巫左右换线 · 从双潮之间穿过',squads:[['tide','tide'],['tide','bell']]},
  {name:'熔角长庭',panorama:'ramfoundry',hint:'熔角兽蓄力后锁线 · 侧闪追打',squads:[['ram','ram'],['ram','tide','bell']]},
];
export const tactics={
  sentryGap:94,coverDepth:68,interceptDistance:134,interceptDepth:72,sideStep:83,
  skirmishTime:.68,flankRange:405,chargeLine:74,leadSeconds:.29,maxLead:51,
  openingMargin:14,
} as const;
const specs={
  bell:{base:'sentinel',id:'vault-belltower',name:'钟盾卫',speed:112,range:121,
    moves:[{id:'bell-bash',name:'沉钟压阵',kind:'melee',range:121,depth:43,windup:.59,active:.18,recovery:.84,missRecovery:1.12,cooldown:2.05}]},
  tide:{base:'marksman',id:'vault-tidecaller',name:'潮灯巫',speed:135,range:525,
    moves:[{id:'forked-surf',name:'双潮分流',kind:'bolt',range:525,depth:40,windup:.69,active:.16,recovery:.50,cooldown:2.35,speed:344,projectiles:2,spread:.32},
      {id:'tidal-breach',name:'潮眼翻涌',kind:'slam',range:435,depth:51,windup:.83,active:.15,recovery:.68,cooldown:3.9,radius:88,targeted:true}]},
  ram:{base:'hound',id:'vault-ember-ram',name:'熔角兽',speed:185,range:358,
    moves:[{id:'horn-rush',name:'熔角冲阵',kind:'charge',range:358,depth:29,windup:.62,active:.44,recovery:.64,missRecovery:1.14,cooldown:2.45,speed:695,laneRush:true}]},
} as const;
export const regionalRules={tactics,specs,rotations};
export function regionalReserve(key:Specialist,scale:EnemyScale):EnemyDefinition{
  const spec=specs[key],body=vaultEnemy(spec.base,scale);
  return {...body,...profiles[key],name:spec.name,id:spec.id,xp:0,reward:0,
    speed:spec.speed*scale.speed,range:spec.range,moves:spec.moves.map(m=>({...m,damage:body.damage}))};
}

// A second rank acts on different timings from the ordinary grave guard.
// The bodies already have complete attack, hit, walk and defeat sheets.
export function flankingReserve(index:number,scale:EnemyScale):EnemyDefinition{
  const body=vaultEnemy((['marauder','marksman','acolyte'] as const)[index%3],scale);
  const base={...body,xp:0,reward:0};
  const damage=Math.round(body.damage*.76);
  if(index%3===0)return {...base,id:'vault-twin-hook',name:'断绳双钩卫',visualId:'enemy:melee',speed:148*scale.speed,
    range:130,moves:[{id:'twin-hook',name:'绞索双切',kind:'combo',range:130,depth:38,windup:.52,
      active:.46,interval:.29,hits:2,damage,recovery:.82,cooldown:2.6}]};
  if(index%3===1)return {...base,id:'vault-shard-bow',name:'碎灯弓手',visualId:'enemy:ranged',speed:117*scale.speed,
    range:448,tactics:{standOff:302,withdrawInside:150,laneOffset:36},
    moves:[{id:'shard-flight',name:'碎灯散射',kind:'bolt',range:448,depth:44,windup:.74,
      active:.11,recovery:.71,cooldown:3.2,speed:344,projectiles:3,spread:.36,damage}]};
  return {...base,id:'vault-dirge',name:'葬烛司祭',visualId:'enemy:caster',range:418,
    moves:[{id:'cold-censer',name:'冷烛坠地',kind:'slam',range:418,depth:62,windup:.89,
      active:.12,recovery:.78,cooldown:3.25,radius:100,damage:body.damage,targeted:true},
      {id:'wick-burst',name:'熄灯环',kind:'ring',range:173,depth:75,windup:.76,
      active:.15,recovery:.82,cooldown:4,radius:148,damage}]};
}

// Preserve the authored sequence, movement and timing of the core attacks. At
// the learning gate only, let the shoulder drop for a clear beat before each
// full-body charge. Its missed-charge recovery remains a real punish window.
function firstDuel(foe:BossDefinition){
  if(foe.id!=='rootwarden'||!foe.graph)return {};
  const lesson=combatBalance.storyDuels.firstLesson;
  const power=(n:number)=>Math.round(n*lesson.strikePower);
  const graph={...foe.graph,openWithRite:true,moves:foe.graph.moves.map(m=>({...m,
    beats:m.beats.map(b=>({...b,damage:power(b.damage),
      ...(b.attack==='charge'?{windup:b.windup+lesson.chargeRead,
        ...(b.missRecovery?{missRecovery:b.missRecovery+lesson.lateRecovery}:{}),
        ...(b.wallRecovery?{wallRecovery:b.wallRecovery+lesson.lateRecovery}:{})}:{})}))}))};
  return {damage:Math.round(foe.damage*lesson.groundPower),graph};
}

// Scale once from the departure level, never from mid-run equipment changes.
export function marchingChief(foe:BossDefinition,difficulty:Difficulty,levelGap:number,renewedDuel=false):BossDefinition{
  const factor=(difficulty==='explore'?1.08:difficulty==='challenge'?1.75:1.36)+Math.max(0,levelGap)*.046;
  // Enter the second stance while the bar is still contested. Once there,
  // breaking the lighter stance is easier. An earned collapse still carries.
  const stance=difficulty==='explore'||!foe.graph?{}:{
    reprisal:true,phaseAt:difficulty==='challenge'?.62:.58,
    phaseTwoPoise:Math.round(foe.poise*(difficulty==='challenge'?1.16:1)),
    graph:{...foe.graph,openWithRite:true},
  };
  const profile=combatBalance.storyDuels,chapter=profile.byBoss[foe.id];
  if(renewedDuel&&difficulty!=='explore'&&chapter&&foe.graph){
    const budget=profile[difficulty],life=budget.life*chapter*(difficulty==='challenge'?profile.challengeLife[foe.id]??1:1);
    const lesson=firstDuel(foe);
    return {...foe,...stance,...lesson,graph:duelGraph(foe.id,lesson.graph??foe.graph),hp:Math.round(foe.hp*(life+Math.max(0,levelGap)*.046)),
      poise:Math.round(foe.poise*budget.openingPoise),
      phaseTwoPoise:Math.round(foe.poise*budget.finalPoise)};
  }
  return {...foe,...stance,hp:Math.round(foe.hp*factor),
    poise:Math.round(foe.poise*Math.min(factor,1.35))};
}
