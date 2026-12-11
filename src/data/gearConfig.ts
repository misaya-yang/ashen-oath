import type { Difficulty } from '../shared/types';

export const GEAR_SLOTS = ['weapon', 'coat', 'greaves', 'boots', 'charm'] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];

export const GEAR_RARITIES = ['common', 'uncommon', 'rare', 'epic', 'mythic'] as const;
export type GearRarity = (typeof GEAR_RARITIES)[number];
export type GearSource = 'ordinary' | 'elite' | 'boss';

export interface GearMaterials {
  iron: number;
  dust: number;
  cores: number;
}

export const GEAR_MATERIALS = ['iron', 'dust', 'cores'] as const;
export const GEAR_MATERIAL_LABELS: Record<(typeof GEAR_MATERIALS)[number], string> = {
  iron: '炉铁',
  dust: '铭尘',
  cores: '余烬核心',
};

export const GEAR_STAT_KEYS = ['attackPct', 'maxHp', 'defensePct', 'speedPct', 'maxStamina', 'staminaRegenPct', 'poisePct'] as const;
export type GearStats = Record<(typeof GEAR_STAT_KEYS)[number], number>;
type StatLine = Partial<GearStats>;

export const GEAR_STAT_LABELS: Record<keyof GearStats, string> = {
  attackPct: '攻击',
  maxHp: '生命上限',
  defensePct: '减伤',
  speedPct: '移速',
  maxStamina: '气力上限',
  staminaRegenPct: '气力回复',
  poisePct: '架势伤害',
};

export const GEAR_SLOT_CONFIG: Record<GearSlot, { label: string; name: string; stats: StatLine }> = {
  weapon: {label:'武器',name:'契印兵装',stats:{attackPct:6,poisePct:2}},
  coat: {label:'上衣',name:'护心甲',stats:{maxHp:10,defensePct:1.5}},
  greaves: {label:'护腿',name:'缚铁胫甲',stats:{maxHp:7,defensePct:1,maxStamina:3}},
  boots: {label:'战靴',name:'铆皮战靴',stats:{speedPct:2,staminaRegenPct:3}},
  charm: {label:'护符',name:'封火坠',stats:{attackPct:3,maxHp:5,poisePct:3}},
};

export const GEAR_RARITY_CONFIG: Record<GearRarity, {label:string;color:string;mult:number;set:boolean;salvage:GearMaterials}> = {
  common: {label:'普通',color:'#d0c7b9',mult:1,set:false,salvage:{iron:1,dust:0,cores:0}},
  uncommon: {label:'精良',color:'#7ecbcd',mult:1.28,set:false,salvage:{iron:2,dust:1,cores:0}},
  rare: {label:'稀有',color:'#c19afa',mult:1.6,set:true,salvage:{iron:4,dust:2,cores:0}},
  epic: {label:'史诗',color:'#f5bc71',mult:2.1,set:true,salvage:{iron:7,dust:4,cores:1}},
  mythic: {label:'神话',color:'#fd8b9e',mult:2.75,set:true,salvage:{iron:12,dust:7,cores:2}},
};

export const GEAR_SET_IDS = ['hearth', 'vigil', 'gale', 'reliquary'] as const;
export type GearSetId = (typeof GEAR_SET_IDS)[number];

export const GEAR_SETS: Record<GearSetId, {name:string;bonus2:StatLine;bonus4:StatLine}> = {
  hearth: {name:'续火',bonus2:{attackPct:8},bonus4:{attackPct:12,poisePct:15}},
  vigil: {name:'守钟',bonus2:{maxHp:28,defensePct:3},bonus4:{maxHp:40,defensePct:5}},
  gale: {name:'穿廊',bonus2:{speedPct:8,maxStamina:10},bonus4:{speedPct:8,staminaRegenPct:22}},
  reliquary: {name:'镇祷',bonus2:{poisePct:12,staminaRegenPct:8},bonus4:{poisePct:20,maxStamina:18}},
};

// A single removable oath is bound to an owned, tempered relic. The cost is
// a fraction of the final equipped pool, not a flat cost erased by later gear.
export const RELIC_OATH_IDS = ['siphon','weave'] as const;
export type RelicOath = (typeof RELIC_OATH_IDS)[number];
export const RELIC_OATH_LEVELS = [1,4,7] as const;
export const RELIC_OATHS = {
  siphon:{name:'饮烬', costPct:12, yield:[5,7,9]},
  weave:{name:'回梭', costPct:15, yield:[8,11,14]},
} as const;

export interface EnhancementStep {
  chance: number;
  statIncrease: number;
  cost: GearMaterials;
}

export const GEAR_ENHANCEMENT: readonly EnhancementStep[] = [
  {chance:1,statIncrease:.08,cost:{iron:2,dust:0,cores:0}},
  {chance:.95,statIncrease:.16,cost:{iron:3,dust:0,cores:0}},
  {chance:.90,statIncrease:.25,cost:{iron:4,dust:1,cores:0}},
  {chance:.82,statIncrease:.35,cost:{iron:5,dust:2,cores:0}},
  {chance:.74,statIncrease:.46,cost:{iron:7,dust:3,cores:0}},
  {chance:.65,statIncrease:.58,cost:{iron:9,dust:4,cores:0}},
  {chance:.55,statIncrease:.72,cost:{iron:11,dust:5,cores:1}},
  {chance:.45,statIncrease:.88,cost:{iron:14,dust:6,cores:1}},
  {chance:.36,statIncrease:1.06,cost:{iron:18,dust:8,cores:2}},
  {chance:.28,statIncrease:1.30,cost:{iron:24,dust:10,cores:3}},
];

type RarityWeights = Record<GearRarity,number>;
export const GEAR_DIFFICULTY_WEIGHTS: Record<Difficulty,RarityWeights> = {
  explore:{common:38,uncommon:34,rare:20,epic:7,mythic:1},
  standard:{common:20,uncommon:32,rare:28,epic:16,mythic:4},
  challenge:{common:8,uncommon:22,rare:32,epic:28,mythic:10},
};

export const GEAR_DROP_SOURCES: Record<GearSource,{chance:number;rarityScale:RarityWeights;materials:GearMaterials}> = {
  ordinary:{chance:.22,rarityScale:{common:1,uncommon:1,rare:1,epic:1,mythic:1},materials:{iron:1,dust:0,cores:0}},
  elite:{chance:1,rarityScale:{common:.3,uncommon:.6,rare:1,epic:1.55,mythic:1.85},materials:{iron:3,dust:1,cores:0}},
  boss:{chance:1,rarityScale:{common:0,uncommon:0,rare:.65,epic:2.2,mythic:3.2},materials:{iron:6,dust:3,cores:1}},
};

export const GEAR_RULES = {
  capacity:36,
  maxMaterials:99999,
  enhancementRefundIron:2,
  baseVarianceMin:.92,
  baseVarianceRange:.16,
  defenseCap:.55,
} as const;
