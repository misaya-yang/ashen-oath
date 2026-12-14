import {
  GEAR_DIFFICULTY_WEIGHTS, GEAR_DROP_SOURCES, GEAR_ENHANCEMENT, GEAR_MATERIALS, GEAR_RARITIES,
  GEAR_RARITY_CONFIG, GEAR_RULES, GEAR_SET_IDS, GEAR_SETS, GEAR_SLOT_CONFIG, GEAR_SLOTS,
  GEAR_STAT_KEYS, RELIC_OATH_IDS, RELIC_OATH_LEVELS, RELIC_OATHS, type RelicOath, type GearMaterials, type GearRarity, type GearSetId, type GearSlot,
  type GearSource, type GearStats,
} from '../data/gearConfig';
import type { Difficulty, PlayerLoadout } from '../shared/types';

export type { GearMaterials, GearSlot, GearStats } from '../data/gearConfig';

export interface GearItem {
  id:string;
  slot:GearSlot;
  rarity:GearRarity;
  setId?:GearSetId;
  roll:number;
  level:number;
}

export interface GearState {
  version:1;
  items:GearItem[];
  equipped:Partial<Record<GearSlot,string>>;
  materials:GearMaterials;
  oath?:{id:string;kind:RelicOath};
}

export interface GearLootContext {
  runId:string;
  enemyId:string;
  source:GearSource;
  difficulty:Difficulty;
}

const emptyMaterials = ():GearMaterials => ({iron:0,dust:0,cores:0});
const gearMaterials = (value:number) => Math.max(0,Math.min(GEAR_RULES.maxMaterials,Math.floor(value)));
const record = (value:unknown):Record<string,unknown> =>
  typeof value==='object'&&value!==null&&!Array.isArray(value)?value as Record<string,unknown>:{};
const isMember = <T extends string>(values:readonly T[], value:unknown):value is T =>
  typeof value==='string'&&values.some(member=>member===value);
const addMaterials = (a:GearMaterials,b:GearMaterials):GearMaterials => ({
  iron:gearMaterials(a.iron+b.iron),dust:gearMaterials(a.dust+b.dust),cores:gearMaterials(a.cores+b.cores),
});

export function normalizeGear(raw:unknown):GearState|undefined {
  const gear=record(raw);
  if(gear.version!==1)return undefined;
  const materials=record(gear.materials);
  const materialCount=(key:keyof GearMaterials)=>{
    const value=materials[key];
    return typeof value==='number'&&Number.isFinite(value)?gearMaterials(value):0;
  };
  const items:GearItem[]=[];
  const seen=new Set<string>();
  const equipped:GearState['equipped']={};
  const requested=record(gear.equipped);
  if(Array.isArray(gear.items))for(const entry of gear.items){
    if(items.length>=GEAR_RULES.capacity)break;
    const item=record(entry);
    const {id,slot,rarity,roll,level,setId}=item;
    if(typeof id!=='string'||!id.length||id.length>512||seen.has(id)||
      !isMember(GEAR_SLOTS,slot)||!isMember(GEAR_RARITIES,rarity)||
      typeof roll!=='number'||!Number.isFinite(roll)||roll<0||roll>1)continue;
    const clean:GearItem={id,slot,rarity,roll,level:typeof level==='number'&&Number.isFinite(level)
      ?Math.max(0,Math.min(GEAR_ENHANCEMENT.length,Math.floor(level))):0};
    if(GEAR_RARITY_CONFIG[rarity].set&&isMember(GEAR_SET_IDS,setId))clean.setId=setId;
    items.push(clean);seen.add(id);
    if(requested[slot]===id)equipped[slot]=id;
  }
  const clean:GearState={version:1,items,equipped,materials:{iron:materialCount('iron'),dust:materialCount('dust'),cores:materialCount('cores')}};
  const oath=record(gear.oath);
  if(typeof oath.id==='string'&&isMember(RELIC_OATH_IDS,oath.kind)&&items.some(item=>item.id===oath.id&&item.level>=RELIC_OATH_LEVELS[0]))
    clean.oath={id:oath.id,kind:oath.kind};
  return clean;
}

export function gearName(item:GearItem):string {
  const prefix=item.setId?GEAR_SETS[item.setId].name:GEAR_RARITY_CONFIG[item.rarity].label;
  return prefix+' · '+GEAR_SLOT_CONFIG[item.slot].name;
}

export function itemGearStats(item:GearItem):Partial<GearStats> {
  const base=GEAR_SLOT_CONFIG[item.slot].stats;
  const rarity=GEAR_RARITY_CONFIG[item.rarity].mult;
  const variance=GEAR_RULES.baseVarianceMin+item.roll*GEAR_RULES.baseVarianceRange;
  const enhancement=1+(GEAR_ENHANCEMENT[item.level-1]?.statIncrease??0);
  const result:Partial<GearStats>={};
  for(const stat of GEAR_STAT_KEYS){
    const value=base[stat];
    if(value!==undefined)result[stat]=Math.round(value*rarity*variance*enhancement*10)/10;
  }
  return result;
}

export function gearBonuses(gear:GearState|undefined) {
  const stats:GearStats={attackPct:0,maxHp:0,defensePct:0,speedPct:0,maxStamina:0,staminaRegenPct:0,poisePct:0};
  const counts:Record<GearSetId,number>={hearth:0,vigil:0,gale:0,reliquary:0};
  const accumulate=(line:Partial<GearStats>)=>{
    for(const key of GEAR_STAT_KEYS)stats[key]+=line[key]??0;
  };
  if(gear)for(const item of gear.items){
    if(gear.equipped[item.slot]!==item.id)continue;
    accumulate(itemGearStats(item));
    if(item.setId)counts[item.setId]++;
  }
  for(const id of GEAR_SET_IDS){
    if(counts[id]>=2)accumulate(GEAR_SETS[id].bonus2);
    if(counts[id]>=4)accumulate(GEAR_SETS[id].bonus4);
  }
  return {stats,counts};
}

export function oathTier(level:number):number{
  return RELIC_OATH_LEVELS.reduce((n,threshold)=>n+Number(level>=threshold),0);
}

export function oathRelic(gear:GearState|undefined){
  const id=gear?.oath?.id;
  return id?gear?.items.find(item=>item.id===id&&oathTier(item.level)>0):undefined;
}

export function inscribeGear(gear:GearState|undefined,id:string,kind:RelicOath|null):GearState|null{
  if(!gear)return null;
  const item=gear.items.find(piece=>piece.id===id);
  if(!item)return null;
  if(kind===null){
    if(gear.oath?.id!==id)return null;
    const next={...gear};delete next.oath;return next;
  }
  if(!isMember(RELIC_OATH_IDS,kind)||gear.equipped[item.slot]!==id||!oathTier(item.level)||
    (gear.oath?.id===id&&gear.oath.kind===kind))return null;
  return {...gear,oath:{id,kind}};
}

export function applyGear(loadout:PlayerLoadout,gear:GearState|undefined):PlayerLoadout {
  if(!gear||!Object.keys(gear.equipped).length)return loadout;
  const {stats:base}=loadout;
  const {stats}=gearBonuses(gear);
  const result:PlayerLoadout={...loadout,gearDamageBonus:stats.attackPct/100,stats:{
    ...base,
    attack:base.attack*(1+stats.attackPct/100),
    maxHp:base.maxHp+Math.round(stats.maxHp),
    defense:Math.max(base.defense,Math.min(GEAR_RULES.defenseCap,base.defense+stats.defensePct/100)),
    speed:base.speed*(1+stats.speedPct/100),
    maxStamina:base.maxStamina+Math.round(stats.maxStamina),
    staminaRegen:base.staminaRegen*(1+stats.staminaRegenPct/100),
    poise:base.poise*(1+stats.poisePct/100),
  }};
  const item=oathRelic(gear),oath=gear.oath;
  if(item&&oath&&gear.equipped[item.slot]===item.id){
    const rule=RELIC_OATHS[oath.kind],amount=rule.yield[oathTier(item.level)-1];
    const pool=oath.kind==='siphon'?'maxHp':'maxStamina';
    result.stats[pool]=Math.max(1,Math.floor(result.stats[pool]*(100-rule.costPct)/100));
    result.passives={...loadout.passives,[oath.kind==='siphon'?'relicOathSiphon':'relicOathWeave']:oath.kind==='siphon'?amount/100:amount};
  }
  return result;
}

function seededRandom(key:string) {
  let state=2166136261;
  for(let i=0;i<key.length;i++)state=Math.imul(state^key.charCodeAt(i),16777619);
  return ()=>{
    state=(state+0x6d2b79f5)|0;
    let mixed=Math.imul(state^(state>>>15),state|1);
    mixed^=mixed+Math.imul(mixed^(mixed>>>7),mixed|61);
    return ((mixed^(mixed>>>14))>>>0)/4294967296;
  };
}

function rollRarity(difficulty:Difficulty,source:GearSource,random:()=>number):GearRarity {
  const weights=GEAR_DIFFICULTY_WEIGHTS[difficulty];
  const scale=GEAR_DROP_SOURCES[source].rarityScale;
  const total=GEAR_RARITIES.reduce((sum,rarity)=>sum+weights[rarity]*scale[rarity],0);
  let roll=random()*total;
  for(const rarity of GEAR_RARITIES){
    roll-=weights[rarity]*scale[rarity];
    if(roll<0)return rarity;
  }
  return 'mythic';
}

export function gearFromRun(gear:GearState|undefined,runId:string):GearItem[]{
  const prefix='['+JSON.stringify(runId)+',';
  return gear?.items.filter(item=>item.id.startsWith(prefix))??[];
}

export function grantGearLoot(state:GearState|undefined,context:GearLootContext) {
  const gear:GearState=state??{version:1,items:[],equipped:{},materials:emptyMaterials()};
  const {runId,enemyId,source,difficulty}=context;
  const id=JSON.stringify([runId,enemyId]);
  if(gear.items.some(item=>item.id===id))return {gear,item:undefined,materials:emptyMaterials(),autoSalvaged:false};
  const random=seededRandom(id);
  const drop=GEAR_DROP_SOURCES[source];
  const materials=drop.materials;
  let nextMaterials=addMaterials(gear.materials,materials);
  if(random()>=drop.chance)return {gear:{...gear,materials:nextMaterials},item:undefined,materials,autoSalvaged:false};
  const rarity=rollRarity(difficulty,source,random);
  const slot=GEAR_SLOTS[Math.floor(random()*GEAR_SLOTS.length)];
  const item:GearItem={id,slot,rarity,roll:random(),level:0};
  if(GEAR_RARITY_CONFIG[rarity].set)item.setId=GEAR_SET_IDS[Math.floor(random()*GEAR_SET_IDS.length)];
  if(gear.items.length>=GEAR_RULES.capacity){
    const recovered=salvageValue(item);
    nextMaterials=addMaterials(nextMaterials,recovered);
    return {gear:{...gear,materials:nextMaterials},item,materials:addMaterials(materials,recovered),autoSalvaged:true};
  }
  return {gear:{...gear,materials:nextMaterials,items:[...gear.items,item]},item,materials,autoSalvaged:false};
}

export function equipGear(gear:GearState|undefined,id:string):GearState|null {
  const item=gear?.items.find(piece=>piece.id===id);
  if(!gear||!item||gear.equipped[item.slot]===id)return null;
  return {...gear,equipped:{...gear.equipped,[item.slot]:id}};
}

export function unequipGear(gear:GearState|undefined,slot:GearSlot):GearState|null {
  if(!gear?.equipped[slot])return null;
  const equipped={...gear.equipped};
  delete equipped[slot];
  return {...gear,equipped};
}

export function salvageValue(item:GearItem):GearMaterials {
  const base=GEAR_RARITY_CONFIG[item.rarity].salvage;
  return {...base,iron:base.iron+item.level*GEAR_RULES.enhancementRefundIron};
}

export function salvageGear(gear:GearState|undefined,id:string):GearState|null {
  const item=gear?.items.find(piece=>piece.id===id);
  if(!gear||!item||gear.equipped[item.slot]===id)return null;
  const next={...gear,items:gear.items.filter(piece=>piece.id!==id),materials:addMaterials(gear.materials,salvageValue(item))};
  if(next.oath?.id===id)delete next.oath;
  return next;
}

export function canEnhanceGear(gear:GearState,item:GearItem):boolean {
  const step=GEAR_ENHANCEMENT[item.level];
  return !!step&&GEAR_MATERIALS.every(key=>gear.materials[key]>=step.cost[key]);
}

export function enhanceGear(gear:GearState|undefined,id:string,random:()=>number=Math.random):{gear:GearState;success:boolean}|null {
  const item=gear?.items.find(piece=>piece.id===id);
  if(!gear||!item||!canEnhanceGear(gear,item))return null;
  const step=GEAR_ENHANCEMENT[item.level];
  const success=step.chance===1||random()<step.chance;
  const materials={
    iron:gear.materials.iron-step.cost.iron,
    dust:gear.materials.dust-step.cost.dust,
    cores:gear.materials.cores-step.cost.cores,
  };
  const items=success?gear.items.map(piece=>piece===item?{...item,level:item.level+1}:piece):gear.items;
  return {gear:{...gear,items,materials},success};
}
