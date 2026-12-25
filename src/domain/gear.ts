import {acceptsGearFor,bagOccupancy,storyDefinition,storySlot} from './storyGear';
export {acceptsGearFor,bagOccupancy,legacyStoryMark,storyDefinition,storyGearId,storyStatLine,storyEffectText} from './storyGear';
import {armaments,weaponForms,type Wielder,type WeaponForm} from '../data/armaments';
import type {CrossingSlug} from '../data/crossings';
import {isForgeSoul} from '../data/forgeSouls';
import {
  GEAR_DIFFICULTY_WEIGHTS, GEAR_DROP_SOURCES, GEAR_ENHANCEMENT, GEAR_MATERIALS, GEAR_RARITIES,
  GEAR_RARITY_CONFIG, GEAR_RULES, GEAR_SET_IDS, GEAR_SETS, GEAR_SLOT_CONFIG, GEAR_SLOTS,
  GEAR_STAT_KEYS, GEAR_SUBSTAT_RANGE, RARITY_SUBSTAT_COUNT, RELIC_OATH_IDS, RELIC_OATH_LEVELS, RELIC_OATHS,
  type RelicOath, type GearMaterials, type GearRarity, type GearSetId, type GearSlot,
  type GearSource, type GearStats,
} from '../data/gearConfig';
import {GEAR_UNIQUE_EFFECTS, findUniqueEffect} from '../data/gearEffects';
import type { ClassId, Difficulty, PlayerLoadout,SignatureFamily } from '../shared/types';

export type { GearMaterials, GearRarity, GearSetId, GearSlot, GearStats } from '../data/gearConfig';

export interface GearItem {
  id:string;
  slot:GearSlot;
  /** Authored original; durable ownership, bounded fixed catalogue, never duplicated. */
  storyId?:string;
  /** One old simultaneous flat contribution, attached to this exact legacy worn relic. */
  legacyStory?:Partial<Record<'swordsman'|'mage',string>>;
  form?:WeaponForm;
  rarity:GearRarity;
  setId?:GearSetId;
  roll:number;
  level:number;
  affixes?:Partial<GearStats>;
  uniqueEffectId?:string;
  forgeSoul?:CrossingSlug;
  locked?:boolean;
}

export const CLOSET=['I','II','III'] as const;
export type PageId=typeof CLOSET[number];
export interface GearPage {
  soulId?:string;
  /** V2 presets could leave a relic slot empty while the separate story slot was still worn.
   * These body-specific references fill only old empty slots; a new preset records exact worn IDs. */
  legacyFill?:Partial<Record<ClassId,Partial<Record<'weapon'|'coat'|'charm',string>>>>;
  equipped:Partial<Record<GearSlot,string>>;
  oath?:{id:string;kind:RelicOath};
}
export interface GearState {
  soulId?:string;
  storyUnified?:true;
  pages?:Partial<Record<PageId,GearPage>>;
  version:1;
  items:GearItem[];
  overflow?:GearItem[];
  equipped:Partial<Record<GearSlot,string>>;
  materials:GearMaterials;
  oath?:{id:string;kind:RelicOath};
  pity?:Record<string,number>;
}

export interface GearLootContext {
  runId:string;
  enemyId:string;
  source:GearSource;
  difficulty:Difficulty;
  caster?:boolean;
  rarityBoost?:number;
  guaranteedEpic?:boolean;
  guaranteedMythic?:boolean;
  reserveLastSlot?:boolean;
  quarry?:GearSetId;
  targetSlot?:GearSlot;
}

const emptyMaterials = ():GearMaterials => ({iron:0,dust:0,cores:0});
const emptyStats = ():GearStats => ({
  attackPct:0,maxHp:0,defensePct:0,speedPct:0,maxStamina:0,staminaRegenPct:0,poisePct:0,
  critPct:0,critDmgPct:0,cdrPct:0,maxMana:0,manaRegenPct:0,elemDmgPct:0,
});
const emptyCounts = ():Record<GearSetId,number> => ({hearth:0,vigil:0,gale:0,reliquary:0,astral:0,breaker:0});
const gearMaterials = (value:number) => Math.max(0,Math.min(GEAR_RULES.maxMaterials,Math.floor(value)));
const record = (value:unknown):Record<string,unknown> =>
  typeof value==='object'&&value!==null&&!Array.isArray(value)?value as Record<string,unknown>:{};
const isMember = <T extends string>(values:readonly T[], value:unknown):value is T =>
  typeof value==='string'&&values.some(member=>member===value);
const addMaterials = (a:GearMaterials,b:GearMaterials):GearMaterials => ({
  iron:gearMaterials(a.iron+b.iron),dust:gearMaterials(a.dust+b.dust),cores:gearMaterials(a.cores+b.cores),
});

function sanitizeItem(entry:unknown,seen:Set<string>):GearItem|null {
  const item=record(entry);
  const {id,slot,rarity,roll,level,setId,uniqueEffectId,locked,affixes}=item;
  if(typeof id!=='string'||!id.length||id.length>512||seen.has(id)||
    !isMember(GEAR_SLOTS,slot)||!isMember(GEAR_RARITIES,rarity)||
    typeof roll!=='number'||!Number.isFinite(roll)||roll<0||roll>1)return null;
  const clean:GearItem={id,slot,rarity,roll,level:typeof level==='number'&&Number.isFinite(level)
    ?Math.max(0,Math.min(GEAR_ENHANCEMENT.length,Math.floor(level))):0};
  if(GEAR_RARITY_CONFIG[rarity].set&&isMember(GEAR_SET_IDS,setId))clean.setId=setId;
  if(typeof uniqueEffectId==='string'&&findUniqueEffect(uniqueEffectId))clean.uniqueEffectId=uniqueEffectId;
  if(slot==='weapon'&&typeof item.form==='string'&&Object.hasOwn(weaponForms,item.form))clean.form=item.form as WeaponForm;
  const definition=typeof item.storyId==='string'?storyDefinition(item.storyId):undefined;
  if(definition&&storySlot(definition)===slot){
    clean.storyId=definition.id;clean.rarity='epic';clean.setId=definition.relic!.setId;clean.uniqueEffectId=definition.relic!.effect;
  }else{
    const legacy=record(item.legacyStory);
    for(const body of ['swordsman','mage'] as const){
      const src=typeof legacy[body]==='string'?storyDefinition(legacy[body]):undefined;
      if(src&&storySlot(src)===slot&&(!src.classId||src.classId===body))(clean.legacyStory??={})[body]=src.id;
    }
  }
  if(locked===true)clean.locked=true;
  if(!clean.storyId&&!clean.legacyStory&&(clean.rarity==='epic'||clean.rarity==='mythic')&&isForgeSoul(item.forgeSoul))
    clean.forgeSoul=item.forgeSoul;
  const rawAff=record(affixes);
  const cleanAff:Partial<GearStats>={};
  for(const k of GEAR_STAT_KEYS){
    const v=rawAff[k];
    if(typeof v==='number'&&Number.isFinite(v)&&v>0)cleanAff[k]=Math.round(v*10)/10;
  }
  if(Object.keys(cleanAff).length)clean.affixes=cleanAff;
  seen.add(id);
  return clean;
}

export function normalizeGear(raw:unknown):GearState|undefined {
  const gear=record(raw);
  if(gear.version!==1)return undefined;
  const materials=record(gear.materials);
  const materialCount=(key:keyof GearMaterials)=>{
    const value=materials[key];
    return typeof value==='number'&&Number.isFinite(value)?gearMaterials(value):0;
  };
  const items:GearItem[]=[];
  const overflow:GearItem[]=[];
  const seen=new Set<string>();
  const equipped:GearState['equipped']={};
  const requested=record(gear.equipped);
  let packed=0;const signed=new Set<string>();
  if(Array.isArray(gear.items))for(const entry of gear.items){
    const clean=sanitizeItem(entry,seen);
    if(!clean)continue;
    if(clean.storyId){if(signed.has(clean.storyId))continue;signed.add(clean.storyId);}
    else {if(packed>=GEAR_RULES.capacity){seen.delete(clean.id);continue;}packed++;}
    items.push(clean);
    if(requested[clean.slot]===clean.id)equipped[clean.slot]=clean.id;
  }
  if(Array.isArray(gear.overflow))for(const entry of gear.overflow){
    if(overflow.length>=GEAR_RULES.overflowCapacity)break;
    const clean=sanitizeItem(entry,seen);
    if(clean)overflow.push(clean);
  }
  const clean:GearState={version:1,items,equipped,materials:{iron:materialCount('iron'),dust:materialCount('dust'),cores:materialCount('cores')}};
  if(gear.storyUnified===true)clean.storyUnified=true;
  if(overflow.length)clean.overflow=overflow;
  if(typeof gear.soulId==='string'&&items.some(item=>item.id===gear.soulId&&item.forgeSoul))clean.soulId=gear.soulId;
  const oath=record(gear.oath);
  if(typeof oath.id==='string'&&isMember(RELIC_OATH_IDS,oath.kind)&&items.some(item=>item.id===oath.id&&item.level>=RELIC_OATH_LEVELS[0]))
    clean.oath={id:oath.id,kind:oath.kind};
  const rawPity=record(gear.pity);
  const pity:Record<string,number>={};
  for(const [k,v] of Object.entries(rawPity)){
    if(typeof v==='number'&&Number.isFinite(v)&&v>0&&items.some(i=>i.id===k))pity[k]=Math.min(100,Math.floor(v));
  }
  if(Object.keys(pity).length)clean.pity=pity;
  for(const id of CLOSET){
    const page=record(record(gear.pages)[id]),refs=record(page.equipped);
    const valid:GearPage={equipped:{}};
    for(const slot of GEAR_SLOTS){
      const ref=refs[slot];
      if(typeof ref==='string'&&items.some(it=>it.id===ref&&it.slot===slot))valid.equipped[slot]=ref;
    }
    if(!Object.keys(valid.equipped).length||Object.keys(refs).length!==Object.keys(valid.equipped).length)continue;
    const oldFill=record(page.legacyFill);
    for(const body of ['swordsman','mage'] as const){
      const raw=record(oldFill[body]);
      for(const slot of ['weapon','coat','charm'] as const){
        const id=raw[slot];if(!valid.equipped[slot]&&typeof id==='string'&&items.some(i=>i.id===id&&i.slot===slot&&i.storyId&&acceptsGearFor(i,body)))
          ((valid.legacyFill??={})[body]??={})[slot]=id;
      }
    }
    if(typeof page.soulId==='string'&&items.some(i=>i.id===page.soulId&&i.forgeSoul&&valid.equipped[i.slot]===i.id))
      valid.soulId=page.soulId;
    const seal=record(page.oath);
    if(typeof seal.id==='string'&&isMember(RELIC_OATH_IDS,seal.kind)&&Object.values(valid.equipped).includes(seal.id)
       &&items.some(it=>it.id===seal.id&&it.level>0))valid.oath={id:seal.id,kind:seal.kind};
    (clean.pages??={})[id]=valid;
  }
  return clean;
}

export function gearName(item:GearItem,job?:Wielder):string {
  const signed=storyDefinition(item.storyId);if(signed)return signed.name;
  const name=item.slot==='weapon'&&job?(item.form?weaponForms[item.form].name:'')+armaments[job]:GEAR_SLOT_CONFIG[item.slot].name;
  const unique=findUniqueEffect(item.uniqueEffectId);
  if(unique&&item.rarity==='mythic')return (item.setId?GEAR_SETS[item.setId].name+' · ':'')+unique.name+' · '+name;
  const prefix=item.setId?GEAR_SETS[item.setId].name:GEAR_RARITY_CONFIG[item.rarity].label;
  return prefix+' · '+name;
}

export function itemGearStats(item:GearItem):Partial<GearStats> {
  const base:Partial<GearStats>=item.slot==='weapon'&&item.form?weaponForms[item.form].base:GEAR_SLOT_CONFIG[item.slot].stats;
  const rarity=GEAR_RARITY_CONFIG[item.rarity].mult;
  const variance=GEAR_RULES.baseVarianceMin+item.roll*GEAR_RULES.baseVarianceRange;
  const growth=GEAR_ENHANCEMENT[item.level-1]?.statIncrease??0;
  // A signed item's native stats already enter before class multipliers. +0 has no duplicate random base.
  const factor=item.storyId?growth:1+growth;
  const result:Partial<GearStats>={};
  for(const stat of GEAR_STAT_KEYS){
    const value=base[stat];
    if(value!==undefined&&factor>0)result[stat]=Math.round(value*rarity*variance*factor*10)/10;
  }
  if(item.affixes){
    for(const stat of GEAR_STAT_KEYS){
      const extra=item.affixes[stat];
      if(extra!==undefined)result[stat]=Math.round(((result[stat]??0)+extra)*10)/10;
    }
  }
  return result;
}

const signatureRule={
  ember_chain:'cancelDamageBonus',executioner_seal:'lowHpBonus',titan_grip:'grabDamageBonus',dawn_draw:'chargeBonus',
  bell_verdict:'counterCdr',frost_echo:'shatterRefund',shadow_step:'critBonus',
} as const satisfies Record<SignatureFamily,keyof NonNullable<ReturnType<typeof findUniqueEffect>>>;
export function gearBonuses(gear:GearState|undefined,body?:ClassId) {
  const stats=emptyStats();
  const counts=emptyCounts();
  const uniqueIds:string[]=[];
  const signatures:NonNullable<PlayerLoadout['signatureStrength']>={};
  const regular=new Set<string>();
  const accumulate=(line:Partial<GearStats>)=>{
    for(const key of GEAR_STAT_KEYS)stats[key]=Math.round((stats[key]+(line[key]??0))*10)/10;
  };
  if(gear)for(const item of gear.items){
    if(gear.equipped[item.slot]!==item.id||body&&!acceptsGearFor(item,body))continue;
    accumulate(itemGearStats(item));
    if(item.setId)counts[item.setId]++;
    if(item.uniqueEffectId&&!uniqueIds.includes(item.uniqueEffectId))uniqueIds.push(item.uniqueEffectId);
    const signature=storyDefinition(item.storyId)?.relic;
    if(signature)signatures[signature.effect]=Math.max(signatures[signature.effect]??0,signature.strength);
    else if(item.uniqueEffectId)regular.add(item.uniqueEffectId);
  }
  for(const id of GEAR_SET_IDS){
    if(counts[id]>=2)accumulate(GEAR_SETS[id].bonus2);
    if(counts[id]>=4)accumulate(GEAR_SETS[id].bonus4);
  }
  // A lower first-act inscription must never dilute an already worn random legendary in the same family.
  for(const family of Object.keys(signatures) as Array<keyof typeof signatures>){
    const normal=regular.has(family)?findUniqueEffect(family):undefined;
    if(normal)signatures[family]=Math.max(signatures[family]!,normal[signatureRule[family]]??0);
  }
  return {stats,counts,uniqueIds,signatures};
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
  const {stats,counts,uniqueIds,signatures}=gearBonuses(gear,loadout.classId);
  let extraCrit=stats.critPct/100;
  let extraCritDmg=stats.critDmgPct/100;
  let extraCdr=stats.cdrPct/100;
  let extraElem=stats.elemDmgPct/100;
  let extraTactical=0;
  for(const uid of uniqueIds){
    const fx=findUniqueEffect(uid);if(!fx)continue;
    if(fx.critBonus)extraCrit+=uid==='shadow_step'?(signatures.shadow_step??fx.critBonus):fx.critBonus;
    if(fx.critDmgBonus)extraCritDmg+=fx.critDmgBonus;
    if(fx.cdrBonus)extraCdr+=fx.cdrBonus;
    if(fx.tacticalBonus)extraTactical+=fx.tacticalBonus;
  }
  const rawDef=base.defense+stats.defensePct/100;
  const clampedDef=Math.max(base.defense,Math.min(GEAR_RULES.defenseCap,rawDef));
  const excessDef=Math.max(0,rawDef-GEAR_RULES.defenseCap);
  const ironConvertAtk=excessDef*GEAR_RULES.overflowDefenseToAtk;
  const totalAtkBonus=stats.attackPct/100+extraTactical+ironConvertAtk;
  const result:PlayerLoadout={...loadout,gearDamageBonus:totalAtkBonus,setCounts:counts,uniqueEffects:uniqueIds,...(Object.keys(signatures).length?{signatureStrength:signatures}:{}),stats:{
    ...base,
    attack:base.attack*(1+totalAtkBonus),
    maxHp:base.maxHp+Math.round(stats.maxHp),
    defense:clampedDef,
    speed:base.speed*(1+stats.speedPct/100),
    maxStamina:base.maxStamina+Math.round(stats.maxStamina),
    staminaRegen:base.staminaRegen*(1+stats.staminaRegenPct/100),
    maxMana:base.maxMana>0?base.maxMana+Math.round(stats.maxMana):0,
    manaRegen:base.manaRegen>0?base.manaRegen*(1+stats.manaRegenPct/100):0,
    poise:base.poise*(1+stats.poisePct/100),
    critChance:(base.critChance??0)+extraCrit,
    critDamage:(base.critDamage??0)+extraCritDmg,
    cdr:Math.min(.35,(base.cdr??0)+extraCdr),
    elemDamage:(base.elemDamage??0)+extraElem,
  }};
  const item=oathRelic(gear),oath=gear.oath;
  if(item&&oath&&gear.equipped[item.slot]===item.id&&acceptsGearFor(item,loadout.classId)){
    const rule=RELIC_OATHS[oath.kind],amount=rule.yield[oathTier(item.level)-1];
    if(oath.kind==='siphon'){
      result.stats.maxHp=Math.max(1,Math.floor(result.stats.maxHp*(100-rule.costPct)/100));
      result.passives={...loadout.passives,relicOathSiphon:amount/100};
    }else if(oath.kind==='weave'){
      result.stats.maxStamina=Math.max(1,Math.floor(result.stats.maxStamina*(100-rule.costPct)/100));
      result.passives={...loadout.passives,relicOathWeave:amount};
    }else if(oath.kind==='lucid'){
      result.stats.maxHp=Math.max(1,Math.floor(result.stats.maxHp*(100-rule.costPct)/100));
      result.stats.cdr=Math.min(.35,(result.stats.cdr??0)+amount/100);
      if(result.stats.manaRegen>0)result.stats.manaRegen*=1.2;
    }else if(oath.kind==='fervor'){
      result.stats.defense=Math.max(0,result.stats.defense-.05);
      result.stats.critChance=(result.stats.critChance??0)+amount/100;
      result.stats.critDamage=(result.stats.critDamage??0)+.15;
    }else if(oath.kind==='ruin'){
      result.stats.speed*=.96;
      result.stats.poise*=1+amount/100;
    }else if(oath.kind==='echo'){
      result.stats.maxHp=Math.max(1,Math.floor(result.stats.maxHp*(100-rule.costPct)/100));
      result.stats.attack*=1+amount/100;
      result.gearDamageBonus=(result.gearDamageBonus??0)+amount/100;
      result.stats.elemDamage=(result.stats.elemDamage??0)+amount/100;
    }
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

function rollRarity(difficulty:Difficulty,source:GearSource,random:()=>number,boost=1,guaranteedEpic=false):GearRarity {
  if(guaranteedEpic)return random()<.05?'mythic':'epic';
  const weights=GEAR_DIFFICULTY_WEIGHTS[difficulty];
  const scale=GEAR_DROP_SOURCES[source].rarityScale;
  const total=GEAR_RARITIES.reduce((sum,rarity)=>{
    const mult=(rarity==='epic'||rarity==='mythic')?boost:1;
    return sum+weights[rarity]*scale[rarity]*mult;
  },0);
  let roll=random()*total;
  for(const rarity of GEAR_RARITIES){
    const mult=(rarity==='epic'||rarity==='mythic')?boost:1;
    roll-=weights[rarity]*scale[rarity]*mult;
    if(roll<0)return rarity;
  }
  return 'mythic';
}

function rollAffixes(rarity:GearRarity,random:()=>number,caster=false):Partial<GearStats>|undefined {
  const count=RARITY_SUBSTAT_COUNT[rarity];
  if(count<=0)return undefined;
  const pool:Array<keyof GearStats>=caster
    ?['attackPct','critPct','critDmgPct','cdrPct','maxMana','manaRegenPct','elemDmgPct','maxHp','speedPct','poisePct','defensePct']
    :['attackPct','critPct','critDmgPct','cdrPct','maxStamina','staminaRegenPct','poisePct','maxHp','speedPct','defensePct','elemDmgPct'];
  const remaining=[...pool];
  const out:Partial<GearStats>={};
  const scale=rarity==='mythic'?1.35:rarity==='epic'?1.18:1;
  for(let i=0;i<count&&remaining.length>0;i++){
    const idx=Math.floor(Math.max(0,Math.min(.999999,random()))*remaining.length);
    const [key]=remaining.splice(idx,1);
    const [lo,hi]=GEAR_SUBSTAT_RANGE[key];
    out[key]=Math.round((lo+random()*(hi-lo))*scale*10)/10;
  }
  return out;
}

export function freeLootSpace(gear:GearState|undefined){
  return GEAR_RULES.capacity-bagOccupancy(gear)+GEAR_RULES.overflowCapacity-(gear?.overflow?.length??0);
}

export function gearFromRun(gear:GearState|undefined,runId:string,source:'items'|'overflow'='items'):GearItem[]{
  const prefix='['+JSON.stringify(runId)+',';
  return gear?.[source]?.filter(item=>item.id.startsWith(prefix))??[];
}

function weaponForm(id:string,caster:boolean):WeaponForm{
  const pick=seededRandom('form/'+id)();
  return pick<.32?'storm':pick<.63?'ember':caster?'focus':'cleave';
}

export function grantGearLoot(state:GearState|undefined,context:GearLootContext) {
  const gear:GearState=state??{version:1,items:[],equipped:{},materials:emptyMaterials()};
  const {runId,enemyId,source,difficulty,caster,rarityBoost,guaranteedEpic}=context;
  const id=JSON.stringify([runId,enemyId]);
  if(gear.items.some(item=>item.id===id)||gear.overflow?.some(item=>item.id===id))
    return {gear,item:undefined,materials:emptyMaterials(),autoSalvaged:false,overflowed:false};
  const random=seededRandom(id);
  const drop=GEAR_DROP_SOURCES[source];
  const materials=drop.materials;
  let nextMaterials=addMaterials(gear.materials,materials);
  if(!guaranteedEpic&&!context.guaranteedMythic&&random()>=drop.chance)return {gear:{...gear,materials:nextMaterials},item:undefined,materials,autoSalvaged:false,overflowed:false};
  const rarity=context.guaranteedMythic?'mythic':rollRarity(difficulty,source,random,rarityBoost??1,!!guaranteedEpic);
  const quarry=context.quarry;
  // Count the unclaimed chest too. Complete four distinct epic-grade slots
  // before dropping duplicate slots, then rotate through the entire set.
  const owned=quarry?new Set([...gear.items,...gear.overflow??[]]
    .filter(g=>g.setId===quarry&&(g.rarity==='epic'||g.rarity==='mythic')).map(g=>g.slot)):null;
  const missing=owned?GEAR_SLOTS.filter(slot=>!owned.has(slot)):[];
  const pool=missing.length?missing:GEAR_SLOTS;
  const rolled=pool[Math.floor(random()*pool.length)];
  const slot=source==='boss'&&quarry&&context.targetSlot?context.targetSlot:rolled;
  const item:GearItem={id,slot,rarity,roll:random(),level:0};
  if(GEAR_RARITY_CONFIG[rarity].set)item.setId=quarry??GEAR_SET_IDS[Math.floor(random()*GEAR_SET_IDS.length)];
  const affixes=rollAffixes(rarity,random,caster);
  if(affixes)item.affixes=affixes;
  if(rarity==='mythic'||(rarity==='epic'&&random()<.40)){
    item.uniqueEffectId=GEAR_UNIQUE_EFFECTS[Math.floor(random()*GEAR_UNIQUE_EFFECTS.length)].id;
  }
  // Draw after affixes and signatures so the extra choice cannot change those rolls.
  if(slot==='weapon'&&item.setId)item.form=weaponForm(id,!!caster);
  // Paid summits keep the last available space, even after reloading mid-climb.
  const reserved=context.reserveLastSlot&&freeLootSpace(gear)<=1;
  if(reserved||bagOccupancy(gear)>=GEAR_RULES.capacity){
    if(!reserved&&(rarity==='epic'||rarity==='mythic')&&(gear.overflow?.length??0)<GEAR_RULES.overflowCapacity){
      return {gear:{...gear,materials:nextMaterials,overflow:[...(gear.overflow??[]),item]},item,materials,autoSalvaged:false,overflowed:true};
    }
    const recovered=salvageValue(item);
    nextMaterials=addMaterials(nextMaterials,recovered);
    return {gear:{...gear,materials:nextMaterials},item,materials:addMaterials(materials,recovered),autoSalvaged:true,overflowed:false};
  }
  return {gear:{...gear,materials:nextMaterials,items:[...gear.items,item]},item,materials,autoSalvaged:false,overflowed:false};
}

export function equipGear(gear:GearState|undefined,id:string):GearState|null {
  const item=gear?.items.find(piece=>piece.id===id);
  if(!gear||!item||gear.equipped[item.slot]===id)return null;
  return {...gear,equipped:{...gear.equipped,[item.slot]:id}};
}

export function gearPower(item:GearItem,caster=false):number {
  const s=itemGearStats(item),signed=storyDefinition(item.storyId??item.legacyStory?.[caster?'mage':'swordsman']);
  const heritage=signed?(signed.attack??0)*13+(signed.hp??0)*.45+(signed.stamina??0)*(caster?.3:2.2)+(signed.defense??0)*6+(signed.poiseBonus??0)*600:0;
  const score=
    (s.attackPct??0)*18+
    (s.elemDmgPct??0)*(caster?17:10)+
    (s.critPct??0)*20+
    (s.critDmgPct??0)*7+
    (s.cdrPct??0)*(caster?15:11)+
    (s.poisePct??0)*6+
    (s.speedPct??0)*10+
    (s.defensePct??0)*6+
    (s.maxHp??0)*0.45+
    (s.maxStamina??0)*(caster?0.3:2.2)+
    (s.staminaRegenPct??0)*(caster?0.5:3.5)+
    (s.maxMana??0)*(caster?2.4:0)+
    (s.manaRegenPct??0)*(caster?4.5:0)+
    (item.setId?25:0)+
    (item.uniqueEffectId?45:0);
  return Math.round(score+heritage);
}

export function equipBestGear(gear:GearState|undefined,caster=false):{gear:GearState;changed:number} {
  if(!gear||!gear.items.length){
    return {gear:gear??{version:1,items:[],equipped:{},materials:emptyMaterials()},changed:0};
  }
  const equipped:GearState['equipped']={...gear.equipped};
  let changed=0;
  for(const slot of GEAR_SLOTS){
    let best:GearItem|undefined;
    let bestScore=-1;
    const currentId=equipped[slot];
    for(const item of gear.items){
      if(item.slot!==slot||!acceptsGearFor(item,caster?'mage':'swordsman'))continue;
      const sc=gearPower(item,caster);
      if(sc>bestScore||(sc===bestScore&&item.id===currentId)){
        best=item;bestScore=sc;
      }
    }
    if(best&&best.id!==currentId){
      equipped[slot]=best.id;
      changed++;
    }
  }
  return {gear:changed?{...gear,equipped}:gear,changed};
}

export function unequipGear(gear:GearState|undefined,slot:GearSlot):GearState|null {
  if(!gear?.equipped[slot])return null;
  const equipped={...gear.equipped};
  delete equipped[slot];
  return {...gear,equipped};
}

export function salvageValue(item:GearItem):GearMaterials {
  const base=GEAR_RARITY_CONFIG[item.rarity].salvage;
  let spentDust=0,spentCores=0;
  for(let i=0;i<item.level;i++){
    const st=GEAR_ENHANCEMENT[i];
    if(st){spentDust+=st.cost.dust;spentCores+=st.cost.cores;}
  }
  return {
    iron:base.iron+item.level*GEAR_RULES.enhancementRefundIron,
    dust:base.dust+Math.floor(spentDust*GEAR_RULES.salvageRefundRatio),
    cores:base.cores+Math.floor(spentCores*GEAR_RULES.salvageRefundRatio),
  };
}

export function salvageCodexShards(item:GearItem):number {
  return item.rarity==='mythic'?3:item.rarity==='epic'?1:0;
}

export function salvageGear(gear:GearState|undefined,id:string):GearState|null {
  const item=gear?.items.find(piece=>piece.id===id);
  if(!gear||!item||item.storyId||item.locked||gear.equipped[item.slot]===id)return null;
  const next:GearState={...gear,items:gear.items.filter(piece=>piece.id!==id),materials:addMaterials(gear.materials,salvageValue(item))};
  if(next.oath?.id===id)delete next.oath;
  if(next.soulId===id)delete next.soulId;
  if(next.pages)next.pages=Object.fromEntries(Object.entries(next.pages).filter(([,page])=>!Object.values(page.equipped).includes(id)));
  if(next.pity?.[id]){const p={...next.pity};delete p[id];next.pity=Object.keys(p).length?p:undefined;}
  return next;
}

export function toggleLockGear(gear:GearState|undefined,id:string):GearState|null {
  if(!gear)return null;
  const item=gear.items.find(p=>p.id===id);
  if(!item)return null;
  return {...gear,items:gear.items.map(p=>p.id===id?{...p,locked:!p.locked||undefined}:p)};
}

type SalvageLimit='common'|'uncommon'|'rare';
export function quickSalvagePlan(gear:GearState|undefined,limit:SalvageLimit,caster=false){
  const ids=new Set<string>();
  let gain=emptyMaterials();
  const cap=(['common','uncommon','rare'] as const).indexOf(limit);
  if(gear&&cap>=0){
    // Protect the same upgrade the adjacent "equip best" action recommends,
    // even when the slot is empty. Explicit single-item salvage stays available.
    const best=equipBestGear(gear,caster).gear.equipped;
    const saved=new Set(Object.values(gear.pages??{}).flatMap(page=>Object.values(page.equipped)));
    for(const it of gear.items){
      if(it.storyId||saved.has(it.id)||it.locked||it.level>0||gear.pity?.[it.id]||gear.oath?.id===it.id||
        gear.equipped[it.slot]===it.id||best[it.slot]===it.id||ids.has(it.id))continue;
      const rank=GEAR_RARITIES.indexOf(it.rarity);
      if(rank<0||rank>cap)continue;
      ids.add(it.id);gain=addMaterials(gain,salvageValue(it));
    }
  }
  return {ids,gain};
}
export function batchSalvageGear(gear:GearState|undefined,maxRarity:SalvageLimit,caster=false):{gear:GearState;count:number;shards:number} {
  if(!gear)return {gear:{version:1,items:[],equipped:{},materials:emptyMaterials()},count:0,shards:0};
  const {ids,gain}=quickSalvagePlan(gear,maxRarity,caster);
  if(!ids.size)return {gear,count:0,shards:0};
  return {gear:{...gear,items:gear.items.filter(it=>!ids.has(it.id)),materials:addMaterials(gear.materials,gain)},
    count:ids.size,shards:0};
}

export function claimOverflowGear(gear:GearState|undefined,id:string):GearState|null {
  if(!gear?.overflow?.length||bagOccupancy(gear)>=GEAR_RULES.capacity)return null;
  const item=gear.overflow.find(p=>p.id===id);
  if(!item)return null;
  const rest=gear.overflow.filter(p=>p.id!==id);
  return {...gear,items:[...gear.items,item],overflow:rest.length?rest:undefined};
}

export function enhanceCost(level:number,discount=0):GearMaterials|null {
  const step=GEAR_ENHANCEMENT[level];
  if(!step)return null;
  const mult=1-Math.max(0,Math.min(.5,discount));
  return {
    iron:step.cost.iron>0?Math.max(1,Math.ceil(step.cost.iron*mult)):0,
    dust:step.cost.dust>0?Math.max(1,Math.ceil(step.cost.dust*mult)):0,
    cores:step.cost.cores>0?Math.max(1,Math.ceil(step.cost.cores*mult)):0,
  };
}

export function canEnhanceGear(gear:GearState,item:GearItem,discount=0):boolean {
  const cost=enhanceCost(item.level,discount);
  return !!cost&&GEAR_MATERIALS.every(key=>gear.materials[key]>=cost[key]);
}

export function enhanceGear(
  gear:GearState|undefined,
  id:string,
  random:()=>number=Math.random,
  discount=0,
  pityMult=1
):{gear:GearState;success:boolean;pity:number}|null {
  const item=gear?.items.find(piece=>piece.id===id);
  if(!gear||!item||!canEnhanceGear(gear,item,discount))return null;
  const step=GEAR_ENHANCEMENT[item.level];
  const cost=enhanceCost(item.level,discount)!;
  const curPity=gear.pity?.[id]??0;
  const success=curPity>=100||step.chance===1||random()<step.chance;
  const materials={
    iron:gear.materials.iron-cost.iron,
    dust:gear.materials.dust-cost.dust,
    cores:gear.materials.cores-cost.cores,
  };
  const items=success?gear.items.map(piece=>piece===item?{...item,level:item.level+1}:piece):gear.items;
  const nextPityVal=success?0:Math.min(100,curPity+Math.round((item.level>=6?GEAR_RULES.pityStepHigh:GEAR_RULES.pityStep)*pityMult));
  const nextPityMap={...(gear.pity??{})};
  if(nextPityVal>0)nextPityMap[id]=nextPityVal;else delete nextPityMap[id];
  const next:GearState={...gear,items,materials};
  if(Object.keys(nextPityMap).length)next.pity=nextPityMap;else delete next.pity;
  return {gear:next,success,pity:nextPityVal};
}

export function inheritGear(gear:GearState|undefined,fromId:string,toId:string,discount=0):GearState|null {
  if(!gear||fromId===toId)return null;
  const from=gear.items.find(p=>p.id===fromId),to=gear.items.find(p=>p.id===toId);
  if(!from||!to||from.slot!==to.slot||from.level<=to.level||from.storyId||from.locked)return null;
  const ironCost=Math.max(1,Math.ceil(GEAR_RULES.inheritIronCost*(1-discount)));
  if(gear.materials.iron<ironCost)return null;
  const items=gear.items.map(p=>p.id===fromId?{...p,level:0}:p.id===toId?{...p,level:from.level}:p);
  // Pity belongs to a specific enhancement step, not a transferable coupon.
  const next={...gear,items,materials:{...gear.materials,iron:gear.materials.iron-ironCost}};
  if(next.pity){
    const left={...next.pity};delete left[fromId];delete left[toId];
    next.pity=Object.keys(left).length?left:undefined;
  }
  if(next.oath?.id===fromId)delete next.oath;
  if(gear.pages)next.pages=Object.fromEntries(Object.entries(gear.pages).map(([key,p])=>
    [key,p.oath?.id===fromId?{...p,oath:undefined}:p]));
  return next;
}

export function rerollGearAffix(gear:GearState|undefined,id:string,casterBias=false,random:()=>number=Math.random):GearState|null {
  if(!gear||gear.materials.dust<GEAR_RULES.rerollDustCost)return null;
  const item=gear.items.find(p=>p.id===id);
  if(!item||RARITY_SUBSTAT_COUNT[item.rarity]<=0)return null;
  const nextAff=rollAffixes(item.rarity,random,casterBias);
  if(!nextAff)return null;
  const items=gear.items.map(p=>p.id===id?{...p,affixes:nextAff}:p);
  return {...gear,items,materials:{...gear.materials,dust:gear.materials.dust-GEAR_RULES.rerollDustCost}};
}

export function craftCodexMythic(gear:GearState|undefined,slot:GearSlot,uniqueEffectId:string,setId:GearSetId,serial:number):{gear:GearState;item:GearItem}|null {
  const base:GearState=gear??{version:1,items:[],equipped:{},materials:emptyMaterials()};
  if(bagOccupancy(base)>=GEAR_RULES.capacity||!findUniqueEffect(uniqueEffectId)||!GEAR_SLOTS.includes(slot)||!GEAR_SET_IDS.includes(setId))return null;
  const id=`codex:${serial}:${slot}:${uniqueEffectId}`;
  const random=seededRandom(id);
  const item:GearItem={id,slot,...(slot==='weapon'?{form:weaponForm(id,setId==='astral')}:{}),rarity:'mythic',setId,uniqueEffectId,roll:.82,level:0,affixes:rollAffixes('mythic',random,setId==='astral')};
  return {gear:{...base,items:[...base.items,item]},item};
}
