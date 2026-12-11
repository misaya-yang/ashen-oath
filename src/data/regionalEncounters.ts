import type {EnemyDefinition} from '../shared/types';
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
