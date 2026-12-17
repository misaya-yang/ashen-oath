import {combatBalance} from './combatBalance';
import {pursuitMove} from './bossPursuit';
import type {BossDefinition} from './content';
import type {BossGraph, GraphBeat, GraphMove} from '../game/ai/BossMoveGraph';
import type {EnemyAffix, EnemyAttackSpec, EnemyDefinition} from '../shared/types';

type FoePreset = Pick<EnemyDefinition,'name'|'kind'|'hp'|'damage'|'speed'|'range'|'poise'|'xp'|'reward'|'scale'|'color'|'material'|'block'|'turnDelay'|'guard'|'tactics'>;
type MovePreset = Omit<EnemyAttackSpec,'id'|'name'> & {name:string};

const ROLES = {
  marauder: {name:'失灯掠卒',kind:'melee',hp:67,damage:12,speed:123,range:118,poise:16,xp:12,reward:12,scale:.99,color:'#b79179',material:'bone'},
  sentinel: {name:'棺门盾兵',kind:'shield',hp:85,damage:15,speed:96,range:125,poise:20,xp:14,reward:14,scale:1.08,color:'#9da1a5',material:'metal',block:.84,turnDelay:.36,guard:{frontalArc:.66,quickPoiseMultiplier:.12}},
  marksman: {name:'墓廊弩手',kind:'ranged',hp:61,damage:14,speed:104,range:398,poise:12,xp:13,reward:12,scale:.96,color:'#b39171',material:'flesh',tactics:{standOff:282,withdrawInside:153,laneOffset:30}},
  acolyte: {name:'祭灰执灯者',kind:'caster',hp:63,damage:15,speed:99,range:352,poise:13,xp:15,reward:13,scale:1,color:'#8cabb5',material:'spirit'},
  hound: {name:'铰角猎犬',kind:'charger',hp:77,damage:13,speed:164,range:263,poise:18,xp:14,reward:13,scale:.88,color:'#ba7568',material:'flesh'},
  summoner: {name:'墓火招魂师',kind:'caster',hp:78,damage:13,speed:91,range:485,poise:16,xp:16,reward:15,scale:1.06,color:'#9bbaba',material:'spirit',tactics:{standOff:315,withdrawInside:179,laneOffset:47,summonPriority:5.8}},
  bombardier: {name:'灌灰爆瓮',kind:'melee',hp:51,damage:26,speed:150,range:123,poise:12,xp:11,reward:11,scale:.91,color:'#e48e62',material:'metal',tactics:{standOff:60}},
} satisfies Record<string,FoePreset>;

const ROLE_ATTACKS:Record<keyof typeof ROLES,MovePreset>={
  marauder:{name:'钝钩横扫',kind:'melee',windup:.46,active:.14,recovery:.50,cooldown:1.89,range:111,depth:34,damage:12},
  sentinel:{name:'棺门盾压',kind:'melee',windup:.57,active:.14,recovery:.76,cooldown:2.25,range:112,depth:42,damage:15},
  marksman:{name:'铁翎短弩',kind:'bolt',windup:.56,active:.14,recovery:.52,cooldown:2.05,range:398,depth:32,damage:14,speed:525},
  acolyte:{name:'灰盏破土',kind:'slam',windup:.72,active:.14,recovery:.68,cooldown:2.58,range:352,depth:58,radius:91,damage:15,targeted:true},
  hound:{name:'白骨突扑',kind:'charge',windup:.52,active:.36,recovery:.49,missRecovery:1.13,cooldown:2.04,range:234,depth:28,damage:13,speed:605,laneRush:true},
  summoner:{name:'墓灯招魂',kind:'summon',windup:.94,active:.16,recovery:.70,cooldown:6.8,range:485,depth:46,damage:0,count:1},
  bombardier:{name:'破瓮焚灰',kind:'slam',windup:.83,active:.16,recovery:.45,cooldown:2.9,range:118,depth:61,damage:26,radius:121,unparryable:true,detonation:{height:61}},
};

export type VaultRole=keyof typeof ROLES;
const WINDUP_CUES:Partial<Record<VaultRole,EnemyDefinition['windupCue']>>={
  sentinel:'shield',acolyte:'lantern',hound:'rush',summoner:'lantern',bombardier:'powder',
};
export const VAULT_ROLES=Object.keys(ROLES) as VaultRole[];
export const VAULT_CORE_ROLES:readonly VaultRole[]=['marauder','sentinel','marksman','acolyte','hound'];

const interactive={hp:1,poise:1,damage:1,speed:1,windup:1} as const;
export const VAULT_AFFIXES={
  aegis_aura:{...interactive,name:'护主壁垒'},
  snare_chain:{...interactive,name:'缚影锁链'},
  rebound_shell:{...interactive,name:'反震外壳'},
  cinder_martyr:{...interactive,name:'焚骸余爆'},
  tether_twin:{...interactive,name:'共生牵引'},
  plated:{name:'披铁',hp:1.12,poise:1.25,damage:1,speed:1,windup:1,block:.46},
  rabid:{name:'嗜斗',hp:1,poise:1,damage:1.22,speed:1.08,windup:1},
  swift:{name:'迅行',hp:1,poise:1,damage:1,speed:1.16,windup:.88},
  echo:{name:'回声',hp:1.06,poise:1,damage:1,speed:1,windup:1},
} as const;

export type VaultAffix=EnemyAffix;
export const VAULT_AFFIX_PAIRS:readonly (readonly [VaultAffix,VaultAffix])[]=[
  ['aegis_aura','snare_chain'],['rebound_shell','echo'],['cinder_martyr','tether_twin'],
  ['snare_chain','cinder_martyr'],['echo','tether_twin'],['aegis_aura','rebound_shell'],
];

export const VAULT_ENEMY_SCALING={
  elite:{hp:1.9,damage:1.13,poise:2.3,reward:2,scale:1.12},
  eliteFollowup:{hits:2,interval:.36,active:.53,recovery:.74},
  echo:{projectiles:3,spread:.14,zoneRadius:1.24},
  summoned:{hp:.64,damage:.73,speed:.96,limit:1,fieldLimit:2,lifetime:7.5},
} as const;

export const ENEMY_STEALTH_RESPONSE={
  patrolRate:1.9,patrolWidth:.20,patrolLane:447,bossSpeed:.82,normalSpeed:.45,stopDistance:14,
} as const;

export interface EnemyScale { hp:number; damage:number; speed:number }

function vaultReinforcement(role:'marauder'|'hound',scale:EnemyScale):NonNullable<EnemyDefinition['reinforcement']>{
  const cfg=VAULT_ENEMY_SCALING.summoned;
  const definition=vaultEnemy(role,{hp:scale.hp*cfg.hp,damage:scale.damage*cfg.damage,speed:scale.speed*cfg.speed});
  return {definition,limit:cfg.limit,fieldLimit:cfg.fieldLimit,lifetime:cfg.lifetime};
}

export function vaultEnemy(role:VaultRole, scale:EnemyScale, affixes?:readonly [VaultAffix,VaultAffix]):EnemyDefinition{
  const base:FoePreset=ROLES[role],id='vault-'+role;
  const hasEcho=affixes?.includes('echo');
  const modifiers=affixes?.map(key=>VAULT_AFFIXES[key])??[];
  const strongestBlock=Math.max(base.block??0,...modifiers.map(a=>'block' in a?a.block:0));
  const mult=(stat:'hp'|'poise'|'damage'|'speed'|'windup')=>modifiers.reduce((n,a)=>n*a[stat],1);
  const elite=affixes?VAULT_ENEMY_SCALING.elite:undefined;
  const damage=Math.round(base.damage*scale.damage*mult('damage')*(elite?.damage??1));
  const attack:EnemyAttackSpec={...ROLE_ATTACKS[role],id:id+'-strike',damage,
    windup:ROLE_ATTACKS[role].windup*mult('windup')};
  if(elite&&attack.kind==='melee'){
    attack.kind='combo';
    Object.assign(attack,VAULT_ENEMY_SCALING.eliteFollowup);
  }
  if(hasEcho){
    if(attack.kind==='bolt')Object.assign(attack,{projectiles:VAULT_ENEMY_SCALING.echo.projectiles,spread:VAULT_ENEMY_SCALING.echo.spread});
    if(attack.kind==='slam')attack.radius=(attack.radius??91)*VAULT_ENEMY_SCALING.echo.zoneRadius;
    if(attack.kind==='charge')attack.depth*=VAULT_ENEMY_SCALING.echo.zoneRadius;
    if(attack.kind==='combo')attack.depth*=VAULT_ENEMY_SCALING.echo.zoneRadius;
  }
  const reinforcement=role==='summoner'?vaultReinforcement('marauder',scale):undefined;
  return {...base,id,visualId:id,name:affixes?base.name+' · '+affixes.map(a=>VAULT_AFFIXES[a].name).join(' / '):base.name,
    affixes,windupCue:WINDUP_CUES[role],tier:elite?'elite':base.kind==='caster'||base.kind==='ranged'?'ranged':'grunt',elite:!!elite,
    hp:Math.round(base.hp*scale.hp*mult('hp')*(elite?.hp??1)),
    speed:base.speed*scale.speed*mult('speed'),
    poise:Math.round(base.poise*mult('poise')*(elite?.poise??1)),damage,
    xp:Math.round(base.xp*(elite?.reward??1)),reward:Math.round(base.reward*(elite?.reward??1)),
    scale:base.scale*(elite?.scale??1),block:strongestBlock,reinforcement,
    moves:reinforcement?[attack,{...ROLE_ATTACKS.acolyte,id:id+'-embers',name:'散灯灰',damage}]:[attack]};
}

const BOSSES={
  'vault-castellan':{
    name:'锁墓堡主 · 沃铎',phaseName:'锁链脱铆',tell:'举盾是连招起手。锁链脱铆后，走出铁门椭圆，或等门合拢的一刻招架破势。',
    hp:575,damage:24,poise:73,speed:156,range:218,xp:75,reward:87,scale:1.22,color:'#cca483',material:'metal',
    firstChain:'墓门连锁',secondChain:'铆钉断环',delay:'铜闩落锁',rush:'撞关',signature:'锁墓钟摆',phaseMove:'镣铐断裂',
    poses:['brace','return','overhead'] as const,alternate:['sweep','lift','return'] as const,
    timing:[.62,.43,.59] as const,travel:282,signatureKind:'ring',phaseKind:'slam',
  },
  'vault-choirmaster':{
    name:'丧诗领唱 · 烬伊',phaseName:'空龛复调',tell:'亮灯即下个危险圈。击碎亮灯可消一拍，清完三灯可让领唱崩解。',
    hp:495,damage:22,poise:63,speed:181,range:202,xp:72,reward:85,scale:1.14,color:'#a3c6cc',material:'spirit',
    firstChain:'盏影复唱',secondChain:'挽歌回拍',delay:'叹息休止',rush:'灭灯换位',signature:'灰词裂笺',phaseMove:'三盏齐鸣',
    poses:['lift','sweep','snare'] as const,alternate:['root-cast','return','crown'] as const,
    timing:[.55,.39,.51] as const,travel:318,signatureKind:'slam',phaseKind:'bolt',reinforcement:'marauder',
  },
  'vault-beast':{
    name:'负棺巨兽 · 钉脊',phaseName:'铁棺开裂',tell:'前爪撑地便会跃扑。开棺后三道裂地落点逐拍锁定，跳起或走出警戒带。',
    hp:680,damage:26,poise:79,speed:197,range:225,xp:80,reward:94,scale:1.24,color:'#cb9292',material:'flesh',
    firstChain:'棺链啮合',secondChain:'背匣扫庭',delay:'驻足咬杀',rush:'推棺直扑',signature:'沉棺践踏',phaseMove:'开匣震荡',
    poses:['lunge','lift','overhead'] as const,alternate:['brace','sweep','return'] as const,
    timing:[.43,.36,.46] as const,travel:352,signatureKind:'slam',phaseKind:'ring',
  },
} as const satisfies Record<string,Omit<FoePreset,'kind'>&{
  phaseName:string;tell:string;firstChain:string;secondChain:string;delay:string;rush:string;signature:string;phaseMove:string;
  poses:readonly [GraphBeat['pose'],GraphBeat['pose'],GraphBeat['pose']];
  alternate:readonly [GraphBeat['pose'],GraphBeat['pose'],GraphBeat['pose']];
  timing:readonly [number,number,number];travel:number;signatureKind:GraphBeat['attack'];phaseKind:GraphBeat['attack'];
  reinforcement?:'marauder'|'hound';
}>;

export const VAULT_PRESETS={roles:ROLES,attacks:ROLE_ATTACKS,bosses:BOSSES} as const;
export type VaultBoss=keyof typeof BOSSES;
export const VAULT_BOSSES=Object.keys(BOSSES) as VaultBoss[];
export const VAULT_BOSS_TIMING={phaseAt:.5,transition:1.5,execution:combatBalance.defense.execution.bossWindow,delay:.58,phaseTwo:{damage:1.15,speed:1.17},
  liveness:{approach:126,maxBeats:4,afterInterrupt:.16,afterBeat:.12},
  summon:{windup:1.02,range:535,recovery:.73,cooldown:7.6,earliest:2.5}} as const;

function vaultBossGraph(id:VaultBoss,damage:number):BossGraph{
  const p=BOSSES[id], phases=[1,2] as const;
  const summon=VAULT_BOSS_TIMING.summon;
  const strike=(id:string,pose:GraphBeat['pose'],windup:number,more:Partial<GraphBeat>={}):GraphBeat=>({
    id,pose,windup,attack:'melee',range:p.range,depth:45,damage,active:.14,recovery:.14,...more,
  });
  const combo=(suffix:string,name:string,poses:typeof p.poses|typeof p.alternate,reprise:boolean):GraphMove=>({
    id:id+'-'+suffix,name,starts:'lead',phases,window:[0,p.range+25],weight:reprise?2.2:2.9,cooldown:reprise?5:4.3,
    beats:[
      strike('lead',poses[0],p.timing[0],{next:[{to:'turn',when:'last-hit'},{to:'turn',when:'near'},{to:'step'}]}),
      strike('turn',poses[1],p.timing[1],{next:[{to:'finish'}]}),
      strike('step','lunge',p.timing[1],{attack:'charge',move:105,active:.24,next:[{to:'hang',when:'dodged-twice'},{to:'finish'}]}),
      strike('finish',poses[2],p.timing[2],{damage:Math.round(damage*1.17),recovery:.68,missRecovery:.98}),
      strike('hang',poses[2],p.timing[2]+VAULT_BOSS_TIMING.delay,{damage:Math.round(damage*1.22),recovery:.76,missRecovery:1.07}),
    ],
  });
  const single=(suffix:string,name:string,beat:GraphBeat,window:number,cooldown:number,more:Partial<GraphMove>={}):GraphMove=>({
    id:id+'-'+suffix,name,phases,starts:beat.id,window:[0,window],cooldown,weight:1.5,beats:[beat],...more,
  });
  const special=(kind:GraphBeat['attack'],power:number):GraphBeat=>strike('release',kind==='ring'?'crown':kind==='bolt'?'brace':'overhead',.83,{
    attack:kind,damage:Math.round(damage*power),range:kind==='ring'?230:410,
    radius:kind==='ring'?228:kind==='slam'?125:undefined,depth:58,active:kind==='ring'?.44:.22,
    recovery:.89,targeted:kind==='slam',speed:kind==='bolt'?460:undefined,
    projectiles:kind==='bolt'?3:undefined,spread:kind==='bolt'?.14:undefined,
    footprint:kind==='ring'?'crown-gaps':undefined,
  });
  return {
    transition:VAULT_BOSS_TIMING.transition,executeTime:VAULT_BOSS_TIMING.execution,phaseTwo:VAULT_BOSS_TIMING.phaseTwo,
    liveness:VAULT_BOSS_TIMING.liveness,pursuit:true,
    moves:[
      combo('cadence',p.firstChain,p.poses,false),
      combo('reprise',p.secondChain,p.alternate,true),
      single('delay',p.delay,strike('wait','overhead',p.timing[2]+VAULT_BOSS_TIMING.delay,{
        recovery:.74,missRecovery:1.02,damage:Math.round(damage*1.27),
      }),p.range,4.6,{reacts:'dodged-twice'}),
      single('rush',p.rush,strike('dash','lunge',.54,{
        attack:'charge',move:p.travel,range:p.travel,active:.41,recovery:.72,missRecovery:.97,wallRecovery:1.12,
      }),p.travel+95,4.5,{reacts:'heal-near'}),
      single('signature',p.signature,special(p.signatureKind,1.08),p.signatureKind==='ring'?250:460,5.8),
      pursuitMove(id,damage),
      single('phase-two',p.phaseMove,special(p.phaseKind,1.27),p.phaseKind==='ring'?250:460,6.2,{phases:[2],weight:4}),
      ...('reinforcement' in p?[single('summon','空龛接唱',
        strike('sustain','root-cast',summon.windup,{attack:'summon',range:summon.range,damage:0,recovery:summon.recovery,count:1}),
        summon.range,summon.cooldown,{earliest:summon.earliest,weight:2.6})]:[]),
    ],
  };
}

export function vaultBoss(id:VaultBoss,scale:EnemyScale):BossDefinition{
  const p=BOSSES[id],damage=Math.round(p.damage*scale.damage);
  return {id,visualId:id,name:p.name,kind:'boss',boss:true,windupCue:'boss',phaseGate:true,phaseAt:VAULT_BOSS_TIMING.phaseAt,phaseName:p.phaseName,tell:p.tell,
    hp:Math.round(p.hp*scale.hp),damage,speed:p.speed*scale.speed,range:p.range,poise:p.poise,xp:p.xp,reward:p.reward,
    scale:p.scale,color:p.color,material:p.material,moves:[],graph:vaultBossGraph(id,damage),
    reinforcement:'reinforcement' in p?vaultReinforcement(p.reinforcement,scale):undefined};
}
