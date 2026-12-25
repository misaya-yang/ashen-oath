import {endlessStamina} from './endlessStamina';
import {nightHunt,nightHunts} from './nightHunts';
import {nightChief} from '../game/ai/nightChief';
import {WATCHES,towerFloor} from './tower';
import {fieldStrength,huntLeaders,readHunt,type Hunt} from './hunts';
import {regionalReserve,flankingReserve,rotations,type March} from './regionalEncounters';
import type {Difficulty, EnemySpawn} from '../shared/types';
import {content,type DungeonDefinition, type RoomDefinition} from './content';
import {BOSS_RUSH_ORDER,DELVE_MODIFIERS} from './endgame';
import {VAULT_AFFIX_PAIRS,VAULT_BOSSES,VAULT_CORE_ROLES,vaultBoss,vaultEnemy,type EnemyScale,type VaultRole} from './vaultEnemies';
import {roomEchoRelic,type RoomArchetype} from './v7ArenaMechanics';
import {vowRank,type AshenVowSelection} from './v7Endgame';

export const VAULT_ID='gloam-vault';
export const CURRENT_DELVE_ROSTER=5;

export const DELVE_MODES={
  dungeon:{name:'暮灯地窟',description:'七间房，三次选赐福。击破双词缀精英；通关后，守军按趟换班。'},
  endless:{name:'无尽地窟',description:'每三波逢精英，每五波遇首领。抢先或留后击破精英，为下一波夺契。'},
  daily:{name:'每日挑战',description:'同一天采用相同的首领、房间顺序和双重词缀。以标准难度刷新本地纪录。'},
  tower:{name:'归灯塔',description:'五层一守，点亮十盏塔灯。取暖疗伤，或执火挑战，追索神话套装。'},
  bossrush:{name:'六执誓者连战',description:'连续迎战全部六位主线执誓者！终局专属高难试炼，掉落大量史诗与神话遗物。'},
} as const;

export type DelveMode=keyof typeof DELVE_MODES;
export type DelveRun=
  ({mode:'dungeon';seed:number;wave:1;patrol?:0|1|2;hunt?:Hunt;v7Branch?:1}
  | {mode:'endless';seed:number;wave:number;edict?:1;gauntlet?:1}
  | {mode:'daily';seed:number;wave:1;date:string}
  | {mode:'tower';seed:number;wave:1;band:number}
  | {mode:'bossrush';seed:number;wave:1})&{roster?:2|3|4|typeof CURRENT_DELVE_ROSTER};

export interface DelveRecords {
  endlessBest:number;
  daily?:{date:string;score:number;seconds:number};
}

type RoomKind='combat'|'elite'|'treasure'|'event'|'boss';
type VaultRoom=RoomDefinition & {vaultKind:RoomKind;archetype?:RoomArchetype;march?:March};
export type VaultDungeon=Omit<DungeonDefinition,'rooms'> & {rooms:VaultRoom[]};

const ROOM_NAMES:Record<RoomKind,string>={
  combat:'闭灯回廊',elite:'披铁守庭',treasure:'遗灯宝室',event:'封烛祭坛',boss:'终烛祭殿',
};

export const DELVE_BALANCE={
  layout:['combat','elite','treasure','combat','event','elite','boss'] as readonly RoomKind[],
  dailyRoomPool:['combat','elite','treasure','event','elite'] as readonly RoomKind[],
  roomWidth:1574,foeStart:670,foeStride:137,lanes:[406,492,447,516,381],
  openingWaveCounts:[3,4],combatWaveCounts:[4,4],eliteWaveCounts:[3,4],eliteIndex:3,
  advancedRoles:{combat:'bombardier',elite:'summoner',firstEndlessWave:2,combatSlot:2,eliteSlot:0},
  dense:{
    openingWaveCounts:[8,9],combatWaveCounts:[9,10],eliteWaveCounts:[8,10],endlessBaseEnemies:8,
    reserveHealth:.68,reserveDamage:.82,
    formation:[[374,448],[408,391],[459,514],[499,454],[541,403],[572,497],
      [633,452],[682,383],[738,512],[795,441],[843,385],[843,508],[609,382],[766,391]],
    centerLane:448,jitterX:10,jitterY:5,
    openingRoles:['marauder','hound','acolyte','marauder','hound'],
    combatRoles:['hound','marauder','bombardier','marauder','sentinel','hound','acolyte'],
    eliteRoles:['marauder','hound','sentinel','marksman','marauder','hound','bombardier'],
    formationOrder:{melee:0,charger:1,shield:2,ranged:3,caster:4,flier:5,boss:6},
  },
  bossX:990,bossY:448,bossXP:78,firstXP:150,replayXP:90,dailyXP:125,
  chestRunes:47,altarRunes:22,
  gradeSDamageRatio:.35,
  roomObject:{x:910,y:447},
  dailyScore:{kills:80,combo:15,secondPenalty:2,damagePenalty:1},
  endless:{hpPerWave:.16,damagePerWave:.09,eliteEvery:3,bossEvery:5,baseEnemies:5,maxEnemies:11},
} as const;

export const DAILY_DELVE_AFFIXES=[
  {id:'rust',name:'锈棺',description:'敌方生命 +25%',hp:1.25,damage:1,speed:1},
  {id:'red-salt',name:'红盐',description:'敌方伤害 +24%',hp:1,damage:1.24,speed:1},
  {id:'vigil',name:'急祷',description:'敌方移速 +21%',hp:1,damage:1,speed:1.21},
  {id:'undertow',name:'底潮',description:'敌方生命 +12%，移速 +10%',hp:1.12,damage:1,speed:1.10},
  {id:'toll',name:'加铸',description:'敌方伤害 +13%，移速 +8%',hp:1,damage:1.13,speed:1.08},
] as const;

function hash(input:string):number{
  let n=2166136261;
  for(let i=0;i<input.length;i++)n=Math.imul(n^input.charCodeAt(i),16777619);
  return n>>>0;
}

function draw(seed:number){
  let n=seed;
  return (count:number)=>{
    n=(Math.imul(n,1664525)+1013904223)>>>0;
    return Math.floor(n/4294967296*count);
  };
}

export function dayKey(now=new Date()):string{
  return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
}

export function validDayKey(value:unknown):value is string{
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\d$/.test(value))return false;
  const date=new Date(value+'T12:00:00Z');
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}

export function isDelveMode(value:unknown):value is DelveMode{
  return typeof value==='string'&&Object.hasOwn(DELVE_MODES,value);
}

export function getDailyDelve(dateKey=dayKey()){
  const seed=hash('gloam-vault:'+dateKey),next=draw(seed);
  const layout:RoomKind[]=['combat'];
  for(let i=1;i<DELVE_BALANCE.layout.length-1;i++)layout.push(DELVE_BALANCE.dailyRoomPool[next(DELVE_BALANCE.dailyRoomPool.length)]);
  layout.push('boss');
  const i=next(DAILY_DELVE_AFFIXES.length),offset=1+next(DAILY_DELVE_AFFIXES.length-1);
  const affixes=[DAILY_DELVE_AFFIXES[i],DAILY_DELVE_AFFIXES[(i+offset)%DAILY_DELVE_AFFIXES.length]] as const;
  return {date:dateKey,seed,layout,affixes,boss:VAULT_BOSSES[next(VAULT_BOSSES.length)]};
}

export function newDelve(mode:DelveMode,serial:number,date?:string):DelveRun{
  if(mode==='daily'){
    const {date:today,seed}=getDailyDelve(date);
    return {mode,seed,wave:1,date:today,roster:CURRENT_DELVE_ROSTER};
  }
  const seed=hash(VAULT_ID+':'+serial);
  if(mode==='tower')return {mode,seed,wave:1,band:1,roster:CURRENT_DELVE_ROSTER};
  return mode==='endless'?{mode,seed,wave:1,roster:CURRENT_DELVE_ROSTER,edict:1,gauntlet:1}:mode==='bossrush'?{mode,seed,wave:1,roster:CURRENT_DELVE_ROSTER}:{mode,seed,wave:1,roster:CURRENT_DELVE_ROSTER};
}

export function nextVaultPatrol(run:DelveRun,completed:number):DelveRun{
  if(run.mode!=='dungeon'||completed<1)return run;
  // Shift once for each successful trip. An early retreat doesn't shuffle
  // the patrol a player just scouted; the daily and older saves stay fixed.
  const patrol=([0,1,2] as const)[completed%3];
  return {...run,patrol};
}

export function readDelve(raw:unknown):DelveRun|null{
  if(!raw||typeof raw!=='object'||!('mode' in raw)||!isDelveMode(raw.mode))return null;
  const roster:Pick<DelveRun,'roster'>='roster' in raw&&(raw.roster===2||raw.roster===3||raw.roster===4||raw.roster===CURRENT_DELVE_ROSTER)?{roster:raw.roster}:{};
  if(raw.mode==='daily'){
    if(!('date' in raw)||!validDayKey(raw.date))return null;
    const daily=getDailyDelve(raw.date);
    return {mode:'daily',seed:daily.seed,date:daily.date,wave:1,...roster};
  }
  if(!('seed' in raw)||typeof raw.seed!=='number'||!Number.isSafeInteger(raw.seed)||raw.seed<0||raw.seed>0xffffffff)return null;
  if(raw.mode==='dungeon'){
    const patrol='patrol' in raw&&(raw.patrol===0||raw.patrol===1||raw.patrol===2)?raw.patrol:undefined;
    const hunt='hunt' in raw&&roster.roster===CURRENT_DELVE_ROSTER?readHunt(raw.hunt):undefined;
    const v7Branch='v7Branch' in raw&&raw.v7Branch===1&&roster.roster===CURRENT_DELVE_ROSTER?1 as const:undefined;
    return {mode:raw.mode,seed:raw.seed,wave:1,...roster,...(hunt?{hunt}:{}),...(patrol!==undefined?{patrol}:{}),...(v7Branch?{v7Branch}:{})};
  }
  if(raw.mode==='tower'){
    if(roster.roster!==CURRENT_DELVE_ROSTER||!('band' in raw)||typeof raw.band!=='number'||
      !Number.isInteger(raw.band)||raw.band<1||raw.band>WATCHES.length)return null;
    return {mode:'tower',seed:raw.seed,wave:1,band:raw.band,...roster};
  }
  if(raw.mode==='bossrush')return {mode:raw.mode,seed:raw.seed,wave:1,...roster};
  if(!('wave' in raw)||typeof raw.wave!=='number'||!Number.isSafeInteger(raw.wave)||raw.wave<1)return null;
  return {mode:'endless',seed:raw.seed,wave:raw.wave,...roster,...('gauntlet' in raw&&raw.gauntlet===1&&roster.roster===CURRENT_DELVE_ROSTER?{gauntlet:1 as const}:{}),...('edict' in raw&&raw.edict===1?{edict:1 as const}:{})};
}

export function readDelveRecords(raw:unknown):DelveRecords|undefined{
  if(!raw||typeof raw!=='object')return;
  const number=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:0;
  const endlessBest='endlessBest' in raw?Math.floor(number(raw.endlessBest)):0;
  const daily='daily' in raw?raw.daily:null;
  if(daily&&typeof daily==='object'&&'date' in daily&&validDayKey(daily.date)&&'score' in daily&&'seconds' in daily){
    return {endlessBest,daily:{date:daily.date,score:Math.floor(number(daily.score)),seconds:number(daily.seconds)}};
  }
  return {endlessBest};
}

export function delveDifficulty(mode:DelveMode,requested:Difficulty):Difficulty{
  return mode==='daily'||mode==='tower'&&requested==='explore'?'standard':requested;
}

export function delveSceneSeed(run:DelveRun,room:string):number{
  return (run.seed^hash(room))>>>0;
}

export function scoreDelve(progress:{kills:number;maxCombo:number;seconds:number;damageTaken:number}):number{
  const score=DELVE_BALANCE.dailyScore;
  return Math.max(0,Math.round(
    progress.kills*score.kills+progress.maxCombo*score.combo
    -progress.seconds*score.secondPenalty-progress.damageTaken*score.damagePenalty
  ));
}

const ECHO_REGIONS=['ashwood','bellcrypt','drowned','frostpeak','sunforge','throne'] as const;

function defaultArchetype(kind:RoomKind):RoomArchetype{
  if(kind==='boss')return 'boss';
  if(kind==='elite')return 'elite';
  if(kind==='event')return 'altar';
  if(kind==='treasure')return 'echo';
  return 'combat';
}

function vaultRoom(kind:RoomKind,key:string,next:string|undefined,wave?:number):VaultRoom{
  const object=kind==='treasure'?{id:key+'-chest',name:'封存烛匣',prop:'vault-chest',message:'烛匣已开，留下的余火归你。'}
    :kind==='event'?{id:key+'-altar',name:'血誓祭坛',prop:'vault-altar',cursedAltar:true as const,message:'封烛复明。石门后的锁链松开了。'}:undefined;
  const panorama=kind==='boss'?'apse':kind==='elite'?'belfry':kind==='treasure'||kind==='event'||key==='vault-1'||wave&&wave%2===1?'lagoon':undefined;
  return {key,panorama,vaultKind:kind,archetype:defaultArchetype(kind),sceneId:VAULT_ID,name:wave===undefined?ROOM_NAMES[kind]:'第 '+wave+' 波 · '+ROOM_NAMES[kind],
    width:DELVE_BALANCE.roomWidth,foes:[],exits:next?[next]:[],waves:kind==='combat'||kind==='elite',chief:kind==='boss',
    objects:object?[{...object,...DELVE_BALANCE.roomObject}]:undefined};
}

// A complete bag before repeats. Keep it independent of drop rolls and
// wave composition so leaving and reloading cannot scout a different boss.
const challengers=[...VAULT_BOSSES,...BOSS_RUSH_ORDER,...nightHunts.map(site=>site.id)];
function challenger(seed:number,wave:number){
  const nth=Math.max(0,Math.floor((wave-1)/DELVE_BALANCE.endless.bossEvery));
  const cycle=Math.floor(nth/challengers.length);
  function bag(n:number){
    const pick=draw(hash(seed+'/challengers/'+n)),list=[...challengers];
    for(let i=list.length-1;i>0;i--){
      const j=pick(i+1);
      [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  }
  const roster=bag(cycle);
  if(cycle&&bag(cycle-1).at(-1)===roster[0])[roster[0],roster[1]]=[roster[1],roster[0]];
  return roster[nth%roster.length];
}

function endlessRoom(wave:number):VaultRoom{
  const cfg=DELVE_BALANCE.endless;
  const kind=wave%cfg.bossEvery===0?'boss':wave%cfg.eliteEvery===0?'elite':'combat';
  return vaultRoom(kind,'wave-'+wave,'wave-'+(wave+1),wave);
}

export function abyssGuardians(run:DelveRun,key:string,entryLevel:number,modifiers?:readonly string[]):EnemySpawn[]{
  const scale=enemyScale(run,modifiers);
  // Freeze scaling at departure. Levelling up mid-room never heals a survivor.
  const growth=Math.max(0,Math.min(39,entryLevel-1));
  if(run.mode==='dungeon'&&run.hunt){
    scale.hp*=1+run.hunt.tier*.18;
    scale.damage*=1+run.hunt.tier*.095;
  }
  scale.hp*=1+growth*.19;
  scale.damage*=1+growth*.055;
  return (['marauder','marksman'] as const).map((role,i)=>{
    const body=vaultEnemy(role,scale,i?['snare_chain','cinder_martyr']:['rebound_shell','echo']);
    return {id:key+'/abyss-'+i,definition:{...body,name:'余火 · '+body.name,hp:Math.round(body.hp*1.55)},
      x:i?1360:867,y:i?480:411,pack:0,authoredMoves:true};
  });
}

export function delveDungeon(run:DelveRun,origin:string,difficulty:Difficulty='standard',ashenVows?:AshenVowSelection):VaultDungeon{
  if(run.mode==='bossrush'){
    const rooms:VaultRoom[]=BOSS_RUSH_ORDER.map((bossId,i)=>{
      const def=content.bosses[bossId];
      return {key:'rush-'+(i+1),vaultKind:'boss',archetype:'boss',sceneId:VAULT_ID,panorama:'apse',
        name:`第 ${i+1} 战 · ${def?.name??bossId}`,width:DELVE_BALANCE.roomWidth,foes:[],
        exits:i<BOSS_RUSH_ORDER.length-1?['rush-'+(i+2)]:[],chief:true,feature:'执誓者连战'};
    });
    return {id:VAULT_ID,name:DELVE_MODES.bossrush.name,region:'ringheart',town:origin,mission:'',level:30,chapter:6,side:true,
      boss:BOSS_RUSH_ORDER[BOSS_RUSH_ORDER.length-1],hook:DELVE_MODES.bossrush.description,rooms,
      bossXP:180,firstXP:450,firstItem:'',salvage:''};
  }
  const daily=run.mode==='daily'?getDailyDelve(run.date):undefined;
  const watch=run.mode==='tower'?WATCHES[run.band-1]:null;
  const layout:readonly RoomKind[]=watch?['combat','elite',watch.order==='iron'?'elite':'combat',watch.order==='iron'?'combat':'elite','boss']:daily?.layout??DELVE_BALANCE.layout;
  const abyss=draw(delveSceneSeed(run,'abyss'));
  const guaranteedAbyss=vowRank(ashenVows,'guaranteed_abyss')>0;
  const pillarRoom=run.mode==='dungeon'&&run.hunt?[1,3,5][abyss(3)]:
    run.mode==='dungeon'&&(guaranteedAbyss||abyss(100)<(difficulty==='challenge'?28:15))?[0,1,3,4,5][abyss(5)]:-1;
  const rooms=run.mode==='endless'?[endlessRoom(run.wave),endlessRoom(run.wave+1)]
    :layout.map((kind,i)=>{
      const rm=vaultRoom(kind,'vault-'+(i+1),i<layout.length-1?'vault-'+(i+2):undefined);
      if(i===pillarRoom){
        rm.objects=[...(rm.objects??[]),{id:rm.key+'-abyss',name:'深渊余火柱 · 双煞守宝',prop:'vault-altar',x:1120,y:447,optional:true,message:'余火双煞现身 · 击败两者必出史诗或神话遗物！'}];
      }
      return rm;
    });
  if(run.roster===4||run.roster===CURRENT_DELVE_ROSTER){
    let battle=0;
    for(const [i,room] of rooms.entries()){
      if(room.vaultKind==='event')room.panorama='votive';
      if(!room.waves)continue;
      const n=run.mode==='endless'?run.wave+i-1:battle++;
      if(n===0)continue;
      const shift=run.mode==='tower'?run.band-1:run.mode==='dungeon'?run.patrol??0:0;
      const offset=run.mode==='endless'&&run.gauntlet
        ?draw(delveSceneSeed(run,'march/'+Math.floor((n-1)/rotations.length)))(rotations.length):shift;
      const rotation=rotations[(n-1+offset)%rotations.length];
      room.march=rotation;room.panorama=rotation.panorama;
      room.name=(run.mode==='endless'?'第 '+(run.wave+i)+' 波 · ':'')+rotation.name;
      room.feature=rotation.hint;
    }
  }
  if(run.mode==='dungeon'&&run.roster===CURRENT_DELVE_ROSTER&&rooms.length>=7){
    // V7-M3 dual-door visual branching & 6-archetype diversity while preserving
    // legacy exits[0] progression and exact 7-room encounter/loot indices.
    rooms[0].archetype='combat';
    rooms[1].archetype='elite';
    rooms[2].archetype='echo';
    rooms[3].archetype='hazard';
    rooms[3].midCombatEvent='ritual_beacons';
    rooms[4].archetype='altar';
    rooms[5].archetype='elite';
    rooms[6].archetype='boss';
    rooms[0].exits=['vault-2','vault-3'];
    rooms[3].exits=['vault-5','vault-6'];
    const echoSeed=delveSceneSeed(run,'vault-3/echo');
    const echoRegion=ECHO_REGIONS[echoSeed%ECHO_REGIONS.length];
    const relic=roomEchoRelic(echoRegion,Math.floor(echoSeed/ECHO_REGIONS.length)%3);
    if(relic){
      rooms[2].objects=[...(rooms[2].objects??[]),{
        id:'vault-3-echo',name:relic.name,prop:'vault-relic',x:736,y:408,optional:true,echoRelic:true,message:relic.text,
      }];
    }
  }
  if(run.mode==='tower'&&watch)rooms.forEach((r,i)=>{
    r.name='第 '+(towerFloor(run.band)+i)+' 层 · '+(r.chief?watch.name:r.name);
    if(i===2&&!r.chief&&r.vaultKind==='combat')r.archetype='hazard';
  });
  const boss=run.mode==='endless'&&run.gauntlet?challenger(run.seed,run.wave):watch?.chief??daily?.boss??VAULT_BOSSES[draw(delveSceneSeed(run,String(run.mode==='endless'?Math.floor(run.wave/DELVE_BALANCE.endless.bossEvery):0)))(VAULT_BOSSES.length)];
  return {id:VAULT_ID,name:DELVE_MODES[run.mode].name,region:'ashwood',town:origin,mission:'',level:1,chapter:0,side:true,boss,
    hook:DELVE_MODES[run.mode].description,rooms,bossXP:DELVE_BALANCE.bossXP,firstXP:DELVE_BALANCE.firstXP,firstItem:'',salvage:''};
}

function enemyScale(run:DelveRun,modifiers?:readonly string[]):EnemyScale{
  const scale:EnemyScale={hp:1,damage:1,speed:1};
  if(run.mode==='daily'){
    for(const affix of getDailyDelve(run.date).affixes){
      scale.hp*=affix.hp;scale.damage*=affix.damage;scale.speed*=affix.speed;
    }
  }else if(run.mode==='endless'){
    // Crossfire takes over part of the late health curve. Keep classic
    // contracts and the exploration difficulty on their original curve.
    scale.hp+=DELVE_BALANCE.endless.hpPerWave*(run.wave-1);
    scale.damage+=DELVE_BALANCE.endless.damagePerWave*(run.wave-1);
  }
  if(modifiers?.length){
    for(const mid of modifiers){
      const m=DELVE_MODIFIERS.find(d=>d.id===mid);if(!m)continue;
      scale.hp*=m.hpMult;scale.damage*=m.dmgMult;scale.speed*=m.speedMult;
    }
  }
  return scale;
}

function classicSpawns(run:DelveRun,kind:'combat'|'elite',room:RoomDefinition,scale:EnemyScale):EnemySpawn[]{
  const cfg=DELVE_BALANCE,roll=draw(delveSceneSeed(run,room.key));
  const counts=run.mode==='endless'?[Math.min(cfg.endless.maxEnemies,cfg.endless.baseEnemies+run.wave-1)]
    :kind==='elite'?cfg.eliteWaveCounts:room.key==='vault-1'?cfg.openingWaveCounts:cfg.combatWaveCounts;
  let index=0;
  return counts.flatMap((count,pack)=>Array.from({length:count},(_,slot)=>{
    const elite=kind==='elite'&&pack===counts.length-1&&slot===Math.min(cfg.eliteIndex,count-1);
    // Spread roles around each formation, retaining a different lane layout per seed.
    const offset=(run.mode==='endless'||room.key!=='vault-1')?roll(VAULT_CORE_ROLES.length):0;
    const advanced=cfg.advancedRoles;
    const canDeployAdvanced=run.roster!==undefined&&pack===counts.length-1&&
      (run.mode==='endless'?run.wave>=advanced.firstEndlessWave:room.key!=='vault-1');
    let role:VaultRole=VAULT_CORE_ROLES[(index+offset)%VAULT_CORE_ROLES.length];
    if(canDeployAdvanced&&kind==='elite'&&slot===advanced.eliteSlot)role=advanced.elite;
    if(canDeployAdvanced&&kind==='combat'&&slot===advanced.combatSlot)role=advanced.combat;
    const affixes=elite?VAULT_AFFIX_PAIRS[roll(VAULT_AFFIX_PAIRS.length)]:undefined;
    const x=cfg.foeStart+(slot%5)*cfg.foeStride+(slot>=5?cfg.foeStride/2:0);
    const y=cfg.lanes[(slot+pack+(slot>=5?2:0))%cfg.lanes.length];
    return {id:room.key+'/mob'+index++,definition:vaultEnemy(role,scale,affixes),x,y,pack,wave:true,authoredMoves:true};
  }));
}

export function isDelveReserveId(id:string):boolean{
  return /\/reserve\d+-\d+$/.test(id);
}

function denseSpawns(run:DelveRun,kind:'combat'|'elite',room:VaultRoom,rewarding:EnemySpawn[],base:EnemyScale):EnemySpawn[]{
  const cfg=DELVE_BALANCE,formation=cfg.dense;
  const opening=room.key==='vault-1';
  const counts=run.mode==='endless'?[Math.min(cfg.endless.maxEnemies,formation.endlessBaseEnemies+run.wave-1)]
    :kind==='elite'?formation.eliteWaveCounts:opening?formation.openingWaveCounts:formation.combatWaveCounts;
  const scale:EnemyScale={hp:base.hp*formation.reserveHealth,damage:base.damage*formation.reserveDamage,speed:base.speed};
  const rolls=draw(delveSceneSeed(run,room.key+'/formation'));
  // Keep the old pack and paid IDs. New reserves join its rear, never the loot table.
  const extra=run.roster===CURRENT_DELVE_ROSTER;
  return counts.flatMap((originalCount,pack)=>{
    const count=extra?Math.round(originalCount*1.3):originalCount;
    const members=rewarding.filter(foe=>foe.pack===pack);
    const early=pack===0&&(opening||run.mode==='endless'&&run.wave===1);
    const roles=early?formation.openingRoles:kind==='elite'?formation.eliteRoles:formation.combatRoles;
    const offset=early?0:rolls(roles.length);
    const reserveCount=count-members.length,oldReserves=originalCount-members.length;
    const type=pack+room.key.charCodeAt(room.key.length-1)+(run.seed%3);
    for(let i=0;i<reserveCount;i++){
      const role=roles[(i+offset)%roles.length];
      const specialist=room.march?.squads[pack%2][i];
      const flank=i-oldReserves;
      const definition=flank===0?flankingReserve(type,scale):
        specialist?regionalReserve(specialist,scale):{...vaultEnemy(role,scale),xp:0,reward:0};
      members.push({id:room.key+'/reserve'+pack+'-'+i,definition,x:0,y:0,pack,wave:true,authoredMoves:true});
    }
    const mirror=rolls(2)===1;
    return members.sort((a,b)=>formation.formationOrder[a.definition.kind]-formation.formationOrder[b.definition.kind])
      .map((foe,slot)=>{
        const [x,y]=formation.formation[slot];
        return {...foe,x:x+rolls(2*formation.jitterX+1)-formation.jitterX,
          y:(mirror?2*formation.centerLane-y:y)+rolls(2*formation.jitterY+1)-formation.jitterY};
      });
  });
}

function scaledGraph(foe:typeof content.bosses[string],damage:(n:number)=>number){
  const graph=foe.graph;
  return graph?{graph:{...graph,moves:graph.moves.map(move=>({...move,
    beats:move.beats.map(beat=>({...beat,damage:damage(beat.damage)}))}))}}:{};
}

/** Stable, reward-bearing roster. Its IDs are also the deterministic loot keys. */
export function delveSpawns(run:DelveRun,dungeon:VaultDungeon,room:RoomDefinition,modifiers?:readonly string[],scale=enemyScale(run,modifiers),nightDifficulty:Difficulty='standard'):EnemySpawn[]{
  const night=run.mode==='endless'&&run.gauntlet&&room.chief&&nightHunt(dungeon.boss??'');
  if(night){
    const foe=nightChief(night,{difficulty:nightDifficulty,entryLevel:1,events:{}});
    const strike=(n:number)=>Math.round(n*scale.damage*24/foe.damage);
    return [{id:room.key+'/chief',pack:0,chief:true,authoredMoves:true,x:DELVE_BALANCE.bossX,y:DELVE_BALANCE.bossY,
      definition:{...foe,hp:Math.round((523+night.rank*18)*scale.hp),poise:66+night.rank*3,reward:94,
        damage:strike(foe.damage),speed:foe.speed*scale.speed,moves:foe.moves.map(m=>({...m,damage:strike(m.damage)})),
        ...scaledGraph(foe,strike)}}];
  }
  if(run.mode==='endless'&&run.gauntlet&&room.chief&&content.bosses[dungeon.boss??'']){
    // Chapter bosses have very different story levels. Fit them to the
    // Vault's budget while retaining ratios between light and lethal beats.
    const foe=content.bosses[dungeon.boss!];
    const strike=(n:number)=>Math.round(n*scale.damage*25/foe.damage);
    return [{id:room.key+'/chief',pack:0,chief:true,authoredMoves:true,x:DELVE_BALANCE.bossX,y:DELVE_BALANCE.bossY,
      definition:{...foe,phaseGate:true,phaseAt:.59,reprisal:true,
        hp:Math.round((521+foe.hp*.024)*scale.hp),poise:Math.round(68+foe.poise*.04),
        reward:94,damage:strike(foe.damage),speed:foe.speed*scale.speed,
        moves:foe.moves.map(m=>({...m,damage:strike(m.damage)})),...scaledGraph(foe,strike)}}];
  }
  if(run.mode==='bossrush'||run.mode==='tower'&&room.chief&&content.bosses[dungeon.boss??'']){
    const idx=run.mode==='tower'?BOSS_RUSH_ORDER.findIndex(id=>id===dungeon.boss):Number(room.key.slice('rush-'.length))-1;
    const bossId=BOSS_RUSH_ORDER[idx];
    const base=bossId?content.enemies[bossId]:undefined;
    if(!base)return [];
    const ranked=run.roster===CURRENT_DELVE_ROSTER;
    const factor=ranked?1+.06*idx:1;
    const damage=(n:number)=>Math.round(n*scale.damage*factor);
    const definition={...base,hp:Math.round(base.hp*scale.hp),damage:damage(base.damage),
      ...(ranked?{reward:160+idx*32,speed:base.speed*scale.speed,
        moves:base.moves.map(move=>({...move,damage:damage(move.damage)})),...scaledGraph(base,damage)}:{})};
    return [{id:room.key+'/chief',definition,x:DELVE_BALANCE.bossX,y:DELVE_BALANCE.bossY,pack:0,chief:true}];
  }
  const kind=dungeon.rooms.find(candidate=>candidate.key===room.key)?.vaultKind;
  if(!kind||kind==='treasure'||kind==='event')return [];
  if(kind==='boss'){
    const id=VAULT_BOSSES.find(key=>key===dungeon.boss);
    if(!id)return [];
    const foe=vaultBoss(id,scale);
    if(run.mode==='endless'&&run.gauntlet){foe.reprisal=true;foe.phaseAt=.59;}
    return [{id:room.key+'/chief',definition:foe,x:DELVE_BALANCE.bossX,y:DELVE_BALANCE.bossY,pack:0,chief:true,authoredMoves:true}];
  }
  return classicSpawns(run,kind,room,scale);
}

/** Resolve the actual encounter, keeping reinforcements separate from the reward roster. */
export function deployDelve(run:DelveRun,dungeon:VaultDungeon,room:RoomDefinition,modifiers?:readonly string[],
  departure?:{difficulty:Difficulty;level:number;risk?:boolean;staminaV9?:boolean}):EnemySpawn[]{
  const scale=enemyScale(run,modifiers);
  const hunt=run.mode==='dungeon'?run.hunt:undefined;
  if(departure&&run.mode==='tower'){
    const pressure=fieldStrength(departure.difficulty,departure.level,(run.band-1)*.56);
    const risk=departure.risk&&Number(room.key.slice(6))>=3;
    scale.hp*=(room.chief?1:pressure.hp)*(risk?1.18:1);
    scale.damage*=pressure.damage*(risk?1.22:1);
    scale.speed*=pressure.speed;
  }
  if(departure&&run.mode==='dungeon'&&departure.difficulty!=='explore'){
    const tier=hunt?.tier??0;
    const pressure=fieldStrength(departure.difficulty,departure.level,tier);
    // Construct the actual moves with this scale so their damage and the
    // advertised stats agree. Boss health already has a separate level curve.
    scale.hp*=room.chief?1+.19*tier:pressure.hp;
    scale.damage*=pressure.damage;
    scale.speed*=pressure.speed;
  }
  if(run.mode==='endless'&&run.gauntlet&&departure&&departure.difficulty!=='explore'){
    // Roll at departure level. New gear found on the way never levels the enemy.
    const growth=Math.min(30,Math.max(0,departure.level-1));
    const danger=Math.min(5,Math.floor(run.wave/5));
    const onset=departure.difficulty==='challenge'?10:15;
    const curve=1+DELVE_BALANCE.endless.hpPerWave*(run.wave-1);
    if(run.wave>onset)scale.hp*=(curve-.072*(run.wave-onset))/curve;
    scale.hp*=room.chief?1:1+growth*.064;
    scale.damage*=(1+growth*.025)*(departure.difficulty==='challenge'?1.16:1);
    scale.speed*=1+.047*danger+(departure.difficulty==='challenge'?.10:.035);
  }
  const original=delveSpawns(run,dungeon,room,modifiers,scale,departure?.difficulty);
  if(run.mode==='endless'&&run.gauntlet&&room.chief&&run.wave>=15&&departure?.difficulty!=='explore'){
    const chief=original.find(s=>s.chief);
    if(chief)chief.definition={...chief.definition,huntsFooting:true};
    const pick=draw(delveSceneSeed(run,room.key+'/bodyguards'));
    const roles=['marksman','hound','sentinel','bombardier'] as const;
    const start=pick(roles.length);
    for(let i=0;i<(run.wave>=25?2:1);i++){
      const guard=vaultEnemy(roles[(start+i)%roles.length],{...scale,hp:scale.hp*1.32,damage:scale.damage*.78});
      original.push({id:room.key+'/reserve0-'+i,pack:0,x:i?575:1080,y:i?506:388,authoredMoves:true,
        definition:{...guard,drilled:true,xp:0,reward:0}});
    }
  }
  const kind=dungeon.rooms.find(candidate=>candidate.key===room.key)?.vaultKind;
  if((run.roster!==3&&run.roster!==4&&run.roster!==CURRENT_DELVE_ROSTER)||(kind!=='combat'&&kind!=='elite'))return original;
  const authored=dungeon.rooms.find(r=>r.key===room.key)!;
  const squad=denseSpawns(run,kind,authored,original,scale);
  if(hunt)huntLeaders(squad,hunt,isDelveReserveId);
  if(run.mode==='tower'&&kind==='elite')huntLeaders(squad,{rule:WATCHES[run.band-1].order,tier:Math.ceil(run.band/2)},isDelveReserveId);
  if(run.mode==='endless'&&run.gauntlet&&!room.chief&&departure?.staminaV9){
    for(const foe of squad){
      const d=foe.definition;
      foe.definition={...d,hp:Math.round(d.hp*endlessStamina(d,run.wave,departure?.difficulty??'standard',isDelveReserveId(foe.id)))};
    }
  }
  return squad;
}
