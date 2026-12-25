import {content,type DungeonDefinition,type RoomDefinition,type Spot} from './content';
import {fieldTactic} from './midroomTactics';
import {isEdictWave} from './delveEdicts';
import {isDelveReserveId} from './delves';
import {deployElitePatrols} from './elitePatrols';
import type {Difficulty,EnemyDefinition,EnemySpawn} from '../shared/types';
import type {Expedition} from '../domain/types';

// A saved departure owns its formation. Older expeditions never acquire
// additional bodies in a room they already visited or cleared.
export const COMPANY_ROSTER='musteredCompanies';
const RESERVE_START=100;
export function isMustered(id:string){return /\/reserve\d+-1\d\d$/.test(id);}

// A regional foot line, a mobile wing and a rear weapon. Each uses the
// same visual/attack pairing as the locals. Only the additional bodies are
// light, easy to juggle and free of commander orders or summon chains.
const kits=[
  ['ashbone','thornhound','cinderbow','拾柴刀卒'],
  ['bellsentinel','moth','censer','送钟刀手'],
  ['brineknight','drownedglider','harpooner','拦潮步卒'],
  ['frostdead','icecharger','frostseer','巡雪刀卒'],
  ['forgesmith','furnaceimp','moltenarcher','守炉锤工'],
  ['hollowblade','ringshade','starseer','执简卫士'],
] as const;
const ranks=[
  [[426,444],[494,389],[516,506],[594,445],[656,514],[688,383],[761,452],[839,392]],
  [[416,386],[456,493],[532,438],[613,514],[636,378],[711,456],[792,399],[855,494]],
  [[431,501],[466,412],[561,483],[599,383],[646,451],[735,513],[780,374],[847,443]],
] as const;

function roll(seed:string){
  let value=0;
  for(let i=0;i<seed.length;i++)value=(Math.imul(value,31)+seed.charCodeAt(i))>>>0;
  return value;
}

function trooper(d:DungeonDefinition,role:0|1|2,difficulty:Difficulty):EnemyDefinition{
  const kit=kits[d.chapter-1]??kits[0],base=content.enemies[kit[role]];
  const hard=difficulty==='challenge',level=Math.min(26,d.level);
  const damage=Math.round(base.damage*(hard?.79:.67));
  return {...base,tier:role===2?'ranged':'grunt',elite:false,xp:0,reward:0,damage,
    name:role===0?kit[3]:base.name,scale:Math.min(1,base.scale),poise:role===0?25:19,
    hp:Math.round((46+level*5.2)*(hard?1.13:1)),speed:Math.max(base.speed,role===2?83:hard?158:138),
    drilled:hard||undefined,block:base.block?Math.min(.24,base.block):undefined,
    moves:base.moves.map(m=>({...m,damage:Math.round(m.damage*damage/base.damage)}))};
}

function expandPack(d:DungeonDefinition,room:RoomDefinition,run:Expedition,original:EnemySpawn[],pack:number){
  if(original.length<2)return original;
  const seed=roll(run.id+'/'+d.id+'/'+room.key+'/'+pack);
  const hard=run.difficulty==='challenge',easy=run.difficulty==='explore';
  const total=easy?5:(hard?6:5)+seed%3;
  if(original.length>=total)return original;
  const group=original.slice(),added:EnemySpawn[]=[];
  const mirror=seed%2===1,width=room.width??1280;
  // A defeated standard removes the officers' tactics, not members of
  // the saved roster. Count their original billets before any promotion.
  const billets=original.map(a=>content.enemies[a.definition.id]?.kind??a.definition.kind);
  let flank=billets.filter(kind=>kind==='charger'||kind==='flier').length;
  let support=billets.filter(kind=>kind==='caster'||kind==='ranged').length;
  // Fill the open front and sides first. A bow never occupies the new
  // most forward spot, even when the paid line spawned far down the room.
  const points:Spot[]=ranks[seed%ranks.length].map(([x,y])=>({x,y:mirror?896-y:y}));
  for(const y of [366,446,528])for(const x of [355,557,739,932,1021])points.push({x,y});
  for(const at of points){
    if(group.length>=total)break;
    if(at.x>width-83||group.some(g=>Math.hypot(at.x-g.x,(at.y-g.y)*1.65)<81)||
      room.objects?.some(o=>Math.hypot(at.x-o.x,(at.y-o.y)*1.65)<65))continue;
    const role=added.length&&flank===0?1:at.x>=596&&!support?2:0;
    if(role===1)flank++;
    if(role===2)support++;
    const definition=trooper(d,role,run.difficulty);
    const spawn:EnemySpawn={...at,id:room.key+'/reserve'+pack+'-'+(RESERVE_START+added.length),pack,definition,
      authoredMoves:true,...(room.waves?{wave:true as const}:{})};
    group.push(spawn);added.push(spawn);
  }
  // Only a vacant challenge rank can promote one of these unpaid fighters.
  // Never displace a patrol, an affix pair, a story target or a paid ID.
  if(hard&&pack>0&&seed%3===0&&!d.id.startsWith('frontier_night')&&
      !original.some(f=>f.definition.elite||f.definition.tier==='elite'||f.definition.watchOrder)){
    deployElitePatrols(added,seed,run.difficulty,1);
  }
  return group;
}

export function musterRoom(d:DungeonDefinition,room:RoomDefinition,run:Expedition,list:EnemySpawn[]):EnemySpawn[]{
  if(!run.events[COMPANY_ROSTER]||run.delve||room.chief||room.escort||fieldTactic(d.id,room.key))return list;
  // Keep authored rescue and witness encounters intact, including their
  // return visits (the object may have disappeared). In the two movement
  // lessons, reinforcements would intercept the demonstrated dodge path.
  if(d.id==='rootcourt'&&(room.key==='path'||room.key==='hollow')||
     d.id==='belltower'&&room.key==='vestry'||
     d.id==='hollowthrone'&&room.key==='namegate'&&run.difficulty!=='challenge')return list;
  if(!room.waves)return expandPack(d,room,run,list,0);
  const packs=[...new Set(list.map(s=>s.pack))].sort((a,b)=>a-b);
  return packs.flatMap(pack=>expandPack(d,room,run,list.filter(s=>s.pack===pack),pack));
}


// Tag billets BEFORE removing the dead from the campaign roster. A new arrival
// belongs to the same company even if its commander was in an earlier pack.
export function routFormation(room:RoomDefinition,list:EnemySpawn[],run:Expedition):EnemySpawn[]{
  // The edict explicitly awards first/last actual kill of its carrier; its
  // protected order and story escort cannot be changed by a formation shortcut.
  if(!run.events.musterBalanceV6||room.chief||room.escort||isEdictWave(run.delve)||
      !(room.waves||list.some(s=>s.wave)||room.objects?.some(s=>s.prop==='banner')))return list;
  const role=(s:EnemySpawn):EnemySpawn['routRole']=>{
    const d=s.definition;
    if(s.chief||d.boss||s.id.startsWith(room.key+'/abyss-'))return;
    if(d.watchOrder||d.command||d.elite||d.tier==='elite'||d.reinforcement||
      d.moves.some(m=>m.kind==='summon'||/^night-lead-[0-5]$/.test(m.id)))return 'core';
    if(isDelveReserveId(s.id)&&d.xp===0&&d.reward===0&&!d.affixes&&!d.huntsFooting&&
      !d.moves.some(m=>m.detonation||/^night-wing-/.test(m.id)))return 'reserve';
  };
  const roles=list.map(role);
  if(!roles.includes('core')||!roles.includes('reserve'))return list;
  return list.map((s,i)=>roles[i]?{...s,routRole:roles[i]}:s);
}
