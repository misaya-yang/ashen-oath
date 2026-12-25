import worldData from './world-content.json';
import type { Direction } from '../shared/types';

/** Departure flag edition for V7-M3 arena hazards, tactical props, dual doors & echoes. */
export const V7_ARENA_EDITION = 1 as const;

export type RoomArchetype = 'combat' | 'elite' | 'altar' | 'hazard' | 'echo' | 'boss';

export const ROOM_ARCHETYPES: readonly RoomArchetype[] = [
  'combat',
  'elite',
  'altar',
  'hazard',
  'echo',
  'boss',
] as const;

export function isRoomArchetype(value: unknown): value is RoomArchetype {
  return typeof value === 'string' && (ROOM_ARCHETYPES as readonly string[]).includes(value);
}

export interface RoomArchetypeMeta {
  readonly label: string;
  readonly tag: string;
  readonly color: string;
  readonly shape: 'arch' | 'shield' | 'chalice' | 'hex' | 'lantern' | 'crown';
  readonly desc: string;
}

/** 1:1 mapping with docs/v7/03-ui-art-and-presentation.md §3.4 door crests & Minimap nodes. */
export const ROOM_ARCHETYPE_META: Record<RoomArchetype, RoomArchetypeMeta> = {
  combat: {
    label: '暖金拱门',
    tag: '常规清敌',
    color: '#eab308',
    shape: 'arch',
    desc: '常规遭遇与战术可破坏物，保持高速清场节奏。',
  },
  elite: {
    label: '绯红断剑门',
    tag: '强敌·高掉落',
    color: '#ef4444',
    shape: 'shield',
    desc: '精锐围猎伏击，高阶遗物与赐福收益提升。',
  },
  altar: {
    label: '淡紫圣杯门',
    tag: '血誓·代价换强',
    color: '#c084fc',
    shape: 'chalice',
    desc: '血誓赌局祭坛，三选一真实代价换取局内质变。',
  },
  hazard: {
    label: '琥珀符纹门',
    tag: '机关·定向胚子',
    color: '#f59e0b',
    shape: 'hex',
    desc: '强化大区场地机关与限时破阵，产出定向锻材与高额烬魂。',
  },
  echo: {
    label: '碧玉灯笼门',
    tag: '残响·隐藏秘路',
    color: '#2dd4bf',
    shape: 'lantern',
    desc: '实体化叙事残响、隐藏密室与实时抢救微事件。',
  },
  boss: {
    label: '炽金王冠门',
    tag: '执誓者殿',
    color: '#fbbf24',
    shape: 'crown',
    desc: '执誓者或地窟首领决战场。',
  },
};

export type TacticalPropKind = 'cask' | 'frost_pillar' | 'bell_post' | 'barricade';

export type V7PropAtlasKey =
  | TacticalPropKind
  | 'altar'
  | 'ritual_beacon'
  | 'lore_echo'
  | 'steam_valve'
  | 'oath_obelisk'
  | 'forge_anvil';

export const V7_PROP_ATLAS_KEY = 'v7:props-atlas' as const;
export const V7_PROP_ATLAS_PATH = 'assets/v7/props-atlas.webp' as const;

/** Frame indices inside assets/v7/props-atlas.webp (frames 0..9). */
export const V7_PROP_FRAMES: Record<V7PropAtlasKey, number> = {
  cask: 0,
  frost_pillar: 1,
  bell_post: 2,
  barricade: 3,
  altar: 4,
  ritual_beacon: 5,
  lore_echo: 6,
  steam_valve: 7,
  oath_obelisk: 8,
  forge_anvil: 9,
};

export interface TacticalPropMeta {
  readonly kind: TacticalPropKind;
  readonly name: string;
  readonly frame: number;
  readonly color: string;
  readonly hitsToBreak: number;
  readonly desc: string;
}

export const TACTICAL_PROP_META: Record<TacticalPropKind, TacticalPropMeta> = {
  cask: {
    kind: 'cask',
    name: '爆炭桶',
    frame: V7_PROP_FRAMES.cask,
    color: '#fb923c',
    hitsToBreak: 1,
    desc: '受击引爆灼热火浪并强制挑空近敌，敌我皆可规避。',
  },
  frost_pillar: {
    kind: 'frost_pillar',
    name: '霜晶柱',
    frame: V7_PROP_FRAMES.frost_pillar,
    color: '#67e8f9',
    hitsToBreak: 1,
    desc: '击碎后沿打击方向扇形喷霜，减速并冻结前方敌群。',
  },
  bell_post: {
    kind: 'bell_post',
    name: '共鸣钟桩',
    frame: V7_PROP_FRAMES.bell_post,
    color: '#fbbf24',
    hitsToBreak: 2,
    desc: '受击荡开广域声波，打断前摇并削减 25 点架势。',
  },
  barricade: {
    kind: 'barricade',
    name: '石木盾障',
    frame: V7_PROP_FRAMES.barricade,
    color: '#cbd5e1',
    hitsToBreak: 3,
    desc: '完好时阻挡敌方直线弹幕，并可作为撞墙反弹支点。',
  },
};

export type BiomeHazardKind =
  | 'kiln_fire'
  | 'echo_bell'
  | 'tide_sluice'
  | 'frost_wind'
  | 'forge_hammer'
  | 'oath_obelisk';

export interface BiomeHazardMeta {
  readonly kind: BiomeHazardKind;
  readonly name: string;
  readonly region: string;
  readonly color: string;
  readonly desc: string;
}

export const BIOME_HAZARD_META: Record<BiomeHazardKind, BiomeHazardMeta> = {
  kiln_fire: {
    kind: 'kiln_fire',
    name: '炭窑滚火道',
    region: 'ashwood',
    color: '#fb923c',
    desc: '周期灼热风道扫过半场，将敌人推入可附加燃蚀与破势。',
  },
  echo_bell: {
    kind: 'echo_bell',
    name: '回声挂钟桩',
    region: 'bellcrypt',
    color: '#fbbf24',
    desc: '铜钟共振声波打断敌方施法与举盾并施加破隙。',
  },
  tide_sluice: {
    kind: 'tide_sluice',
    name: '涨落潮闸',
    region: 'drowned',
    color: '#38bdf8',
    desc: '周期双向潮道冲刷半场，将敌人逼入使其潮湿失衡。',
  },
  frost_wind: {
    kind: 'frost_wind',
    name: '冻索侧风',
    region: 'frostpeak',
    color: '#67e8f9',
    desc: '周期暴风雪侧风，顺风助推突袭、逆风缓滞敌阵。',
  },
  forge_hammer: {
    kind: 'forge_hammer',
    name: '落锤压床',
    region: 'sunforge',
    color: '#f97316',
    desc: '定时重锤砸落压床区，诱敌入区可瞬间削空架势。',
  },
  oath_obelisk: {
    kind: 'oath_obelisk',
    name: '空签残碑',
    region: 'throne',
    color: '#c084fc',
    desc: '残碑庇护近身敌军；将敌撞碎其上或击破可触发誓碎震晕。',
  },
};

const REGION_TO_HAZARD: Record<string, BiomeHazardKind> = {
  ashwood: 'kiln_fire',
  sanctuary: 'kiln_fire',
  bellcrypt: 'echo_bell',
  greyharbor: 'echo_bell',
  drowned: 'tide_sluice',
  moonquay: 'tide_sluice',
  frostpeak: 'frost_wind',
  frostwatch: 'frost_wind',
  sunforge: 'forge_hammer',
  throne: 'oath_obelisk',
};

export function biomeHazardForRegion(region: string): BiomeHazardKind {
  return REGION_TO_HAZARD[region] ?? 'kiln_fire';
}

export interface CursedBargainDef {
  readonly id: string;
  readonly title: string;
  readonly costLabel: string;
  readonly rewardLabel: string;
  readonly costKind: 'flask' | 'maxHp' | 'ambush' | 'runes';
  readonly rewardKind: 'boon' | 'vampiric' | 'relic_luck' | 'heal_ward';
  readonly flavor?: string;
}

export const CURSED_BARGAINS: readonly CursedBargainDef[] = [
  {
    id: 'flask_for_boon',
    title: '折瓶求火',
    costLabel: '本趟血瓶上限 -1',
    rewardLabel: '立刻获得 1 枚共鸣赐福并刷新技能冷却',
    costKind: 'flask',
    rewardKind: 'boon',
    flavor: '倾尽冷药，以余烬代血。',
  },
  {
    id: 'blood_debt',
    title: '血债速清',
    costLabel: '本趟最大生命临时 -25%',
    rewardLabel: '攻击附带 12% 吸血且暴击伤害 +30%',
    costKind: 'maxHp',
    rewardKind: 'vampiric',
    flavor: '舍去护身余量，换取锋刃嗜血。',
  },
  {
    id: 'wake_twins',
    title: '惊醒双煞',
    costLabel: '立刻惊醒一对深渊怨灵伏击',
    rewardLabel: '击败后必掉高阶遗物并赠铭尘与烬魂',
    costKind: 'ambush',
    rewardKind: 'relic_luck',
    flavor: '敲碎封蜡，以险境博重宝。',
  },
  {
    id: 'ember_ward',
    title: '换血续灯',
    costLabel: '献出 45 烬魂（不足则倾囊）',
    rewardLabel: '回复 45% 生命并获得 22% 护盾与满气力',
    costKind: 'runes',
    rewardKind: 'heal_ward',
    flavor: '以所积烬魂续起一盏护身灯。',
  },
] as const;

export function findCursedBargain(id: string): CursedBargainDef | undefined {
  return CURSED_BARGAINS.find(b => b.id === id);
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) h = Math.imul(h ^ input.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Deterministic 3-choose-1 cursed bargain offers for a given run seed and room key. */
export function cursedBargainOffers(seed: number, roomKey: string): CursedBargainDef[] {
  const pool = [...CURSED_BARGAINS];
  let s = hashSeed(`${seed}:${roomKey}:cursed_bargain`);
  for (let i = pool.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((s / 4294967296) * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

export type MidCombatEventKind = 'ritual_beacons' | 'live_rescue' | 'pincer_ambush';

export interface MidCombatEventMeta {
  readonly kind: MidCombatEventKind;
  readonly name: string;
  readonly timerSec: number;
  readonly desc: string;
}

export const MID_COMBAT_EVENT_META: Record<MidCombatEventKind, MidCombatEventMeta> = {
  ritual_beacons: {
    kind: 'ritual_beacons',
    name: '限时破阵',
    timerSec: 25,
    desc: '在倒计时结束前摧毁仪式灯柱，震溃全场敌军架势。',
  },
  live_rescue: {
    kind: 'live_rescue',
    name: '实时抢救',
    timerSec: 30,
    desc: '护住正在受袭的灯火结界，抵御敌军冲击直至清场。',
  },
  pincer_ambush: {
    kind: 'pincer_ambush',
    name: '双侧围猎',
    timerSec: 0,
    desc: '左右两侧同时封门合围，优先斩首领队引发溃兵。',
  },
};

export interface RoomEchoRelic {
  readonly id: string;
  readonly name: string;
  readonly text: string;
}

const REGIONS = worldData.regions as Record<
  string,
  { name: string; echoes?: ReadonlyArray<{ x: number; text: string }> }
>;

/** Materialize world-content `region.echoes` into an inspectable glowing relic. */
export function roomEchoRelic(region: string, roomIndex: number): RoomEchoRelic | null {
  if (!Number.isInteger(roomIndex) || roomIndex < 0) return null;
  const echoes = REGIONS[region]?.echoes;
  if (!echoes || echoes.length === 0) return null;
  const idx = roomIndex % echoes.length;
  const raw = echoes[idx];
  if (!raw?.text) return null;
  const sep = raw.text.indexOf('：');
  const name = sep > 0 ? raw.text.slice(0, sep) : '残响遗物';
  return {
    id: `v7_echo:${region}:${idx}`,
    name,
    text: raw.text,
  };
}

export interface CombatBarricade {
  id: string;
  x: number;
  y: number;
  intact: boolean;
}

declare module '../shared/types' {
  interface CombatConfig {
    /** V7-M3 6-biome shared hazard (opt-in only for v7Arena runs; never enabled in balance sims). */
    biomeHazard?: BiomeHazardKind;
    /** Optional intact tactical barricades for projectile blocking & wall_slam checks. */
    barricades?: CombatBarricade[];
  }
  interface CombatPort {
    /** Trigger a tactical destructible prop's combat effect at (x, y) along attack direction. */
    triggerTacticalProp?(kind: TacticalPropKind, x: number, y: number, dir?: Direction): boolean;
    /** Update live intact barricade descriptors for projectile blocking and wall_slam. */
    setBarricades?(barricades: CombatBarricade[]): void;
  }
}

declare module './content' {
  interface RoomObject {
    /** Allow inspecting/triggering this object even while enemies are still alive. */
    midCombat?: true;
    /** Marks this object as a V7 Cursed Bargain altar trigger. */
    cursedAltar?: true;
    /** Marks this object as a materialized region echo relic. */
    echoRelic?: true;
  }
  interface RoomDefinition {
    /** Unified 6-enum room archetype for door crests & Minimap icons. */
    archetype?: RoomArchetype;
    /** Optional V7 mid-combat micro-event active in this room. */
    midCombatEvent?: MidCombatEventKind;
  }
}
