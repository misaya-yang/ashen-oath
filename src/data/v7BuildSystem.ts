import type { PathId } from './advancedArts';
import type { WeaponForm } from './armaments';

export interface KeystoneRuneDef {
  id: string;
  path: PathId;
  name: string;
  skillName: string;
  mechanism: string;
  tradeoff: string;
  badgeLabel: string;
  badgeColor: string;
  moveId: string;
  mods: Record<string, number | boolean>;
}

export interface WeaponFormTraitDef {
  id: WeaponForm;
  name: string;
  tag: string;
  summary: string;
  detail: string;
  color: string;
  trigger: string;
  effect: string;
}

export type UniversalReactionKind = 'steam' | 'superconduct' | 'overload' | 'spread';
export type ReactionBaseElement = 'fire' | 'frost' | 'lightning' | 'arcane';

export interface UniversalReactionDef {
  kind: UniversalReactionKind;
  label: string;
  color: string;
  elements: readonly [ReactionBaseElement, ReactionBaseElement | 'any'];
  summary: string;
}

export type StatusBadgeKind = 'set' | 'keystone' | 'bond' | 'vow';

export interface StatusBadge {
  id: string;
  kind: StatusBadgeKind;
  label: string;
  color: string;
  stacks?: number;
  remaining?: number;
  max?: number;
}

export interface ReactionFlash {
  kind: UniversalReactionKind;
  label: string;
  color: string;
  time: number;
  x: number;
  y: number;
}

declare module '../shared/types' {
  interface PlayerLoadout {
    /** Equipped mutually-exclusive V7 keystone rune ID for the active path. */
    keystoneId?: string;
    /** Active equipped weapon's form trait (cleave / storm / ember / focus). */
    weaponForm?: WeaponForm;
  }
  interface CombatSnapshot {
    /** Compact multi-channel status strip below player vitals (hard cap: 4). */
    statusBadges?: StatusBadge[];
    /** Most recent universal elemental reaction burst for HUD short tag. */
    lastReaction?: ReactionFlash;
  }
}

export const V7_KEYSTONES: Record<PathId, readonly [KeystoneRuneDef, KeystoneRuneDef]> = {
  swordsman: [
    {
      id: 'swordsman_ks_shadow_return',
      path: 'swordsman',
      name: '无影折返',
      skillName: '焚影拔刀斩',
      mechanism: '焚影拔刀斩蓄满改为瞬移穿身并在路径留 3 拍延迟剑影。',
      tradeoff: '移除蓄力霸体，冷却 +1s。',
      badgeLabel: '无影',
      badgeColor: '#fb7185',
      moveId: 'swordsman_adv_1',
      mods: { shadowTeleport: true, echoBeats: 3, removeSuperArmor: true, cooldownAdd: 1 },
    },
    {
      id: 'swordsman_ks_moon_step',
      path: 'swordsman',
      name: '滞空踏月',
      skillName: '挑月式',
      mechanism: '挑月式与空中连段命中刷新二段跳并令坠星下砸附带破势震波。',
      tradeoff: '地面重击倍率 -15%。',
      badgeLabel: '踏月',
      badgeColor: '#f59e0b',
      moveId: 'sky_break',
      mods: { airJumpRefresh: true, plungeShockPoise: 24, groundHeavyMul: 0.85 },
    },
  ],
  mage: [
    {
      id: 'mage_ks_twin_prism',
      path: 'mage',
      name: '双镜折射',
      skillName: '折月棱镜',
      mechanism: '折月棱镜允许同时布设 2 面形成法弹往复弹射光网。',
      tradeoff: '单发法弹基础倍率 -22%。',
      badgeLabel: '双镜',
      badgeColor: '#60a5fa',
      moveId: 'ice_mirror',
      mods: { maxMirrors: 2, mirrorRefract: true, boltDamageMul: 0.78 },
    },
    {
      id: 'mage_ks_star_collapse',
      path: 'mage',
      name: '星核坍缩',
      skillName: '重力星枷',
      mechanism: '寒井与重力星枷闭合瞬间强拉周遭轻敌并引发近中距内爆。',
      tradeoff: '施放射程缩短 30%。',
      badgeLabel: '星核',
      badgeColor: '#a78bfa',
      moveId: 'mage_adv_4',
      mods: { collapseImplode: true, implodeRadius: 195, castRangeMul: 0.7 },
    },
  ],
  paladin: [
    {
      id: 'paladin_ks_banner_chain',
      path: 'paladin',
      name: '誓旗连锁',
      skillName: '持烬圣祝',
      mechanism: '在持烬圣祝旗域内打出重击或天刑坠刃，自动沿旗心折射一道交焰裁线。',
      tradeoff: '离开旗域时主动技冷却恢复放缓 15%。',
      badgeLabel: '誓旗',
      badgeColor: '#ffc977',
      moveId: 'paladin_blessing',
      mods: { bannerCrossRefract: true, offBannerCdrScale: 0.85 },
    },
    {
      id: 'paladin_ks_sky_verdict',
      path: 'paladin',
      name: '空降裁决',
      skillName: '逐光二段跃',
      mechanism: '逐光二段跃与天刑坠刃命中彼此缩短对方 2.5s 冷却，形成高频空砸循环。',
      tradeoff: '地面普攻末段破势降低 25%。',
      badgeLabel: '空裁',
      badgeColor: '#fbbf24',
      moveId: 'paladin_adv_4',
      mods: { airLoopCdrRefund: 2.5, groundFinisherPoiseMul: 0.75 },
    },
  ],
  assassin: [
    {
      id: 'assassin_ks_twin_oath',
      path: 'assassin',
      name: '双影同契',
      skillName: '遗影连斩',
      mechanism: '遗影连斩激活期间，遗影以 45% 效能同步复刻主角下一次非觉醒主动技。',
      tradeoff: '主角本体该次技能直伤 -25%（需双人夹角命中才净赚）。',
      badgeLabel: '双影',
      badgeColor: '#c084fc',
      moveId: 'assassin_decoy',
      mods: { echoCopyRatio: 0.45, selfCopyDamageMul: 0.75 },
    },
    {
      id: 'assassin_ks_fatal_step',
      path: 'assassin',
      name: '绝命刷步',
      skillName: '无烛背袭',
      mechanism: '背击叠「绝命印」，满 3 层引爆高额破势并立刻刷新闪避与短暂潜行。',
      tradeoff: '正面直击伤害 -12%。',
      badgeLabel: '绝命',
      badgeColor: '#e879f9',
      moveId: 'assassin_backstab',
      mods: { fatalMarkMax: 3, fatalMarkPoise: 42, frontDamageMul: 0.88 },
    },
  ],
  guardian: [
    {
      id: 'guardian_ks_saw_shield',
      path: 'guardian',
      name: '驻留锯盾',
      skillName: '轮壁飞盾',
      mechanism: '轮壁飞盾落地滞留旋转 3.5s 持续绞杀并牵引，徒手高攻速蓄能、召回引爆。',
      tradeoff: '盾外期间无法触发格挡反震。',
      badgeLabel: '锯盾',
      badgeColor: '#fde68a',
      moveId: 'guardian_boomerang',
      mods: { sawDuration: 3.5, unarmedSpeedMul: 1.18, disableUnarmedCounter: true },
    },
    {
      id: 'guardian_ks_wall_rebound',
      path: 'guardian',
      name: '绝壁反震',
      skillName: '铁山崩撞',
      mechanism: '精准招架将所挡伤害的 120% 蓄入下一次铁山崩撞/盾推爆发。',
      tradeoff: '常规普攻伤害 -15%，强导向纯防反大核。',
      badgeLabel: '绝壁',
      badgeColor: '#facc15',
      moveId: 'guardian_adv_1',
      mods: { parryStoreRatio: 1.2, normalDamageMul: 0.85 },
    },
  ],
  priest: [
    {
      id: 'priest_ks_blood_burn',
      path: 'priest',
      name: '血誓狂燃',
      skillName: '血誓狂化',
      mechanism: '血誓狂化期间溢出吸血自动转化为暴击护盾（计入 35% 公共上限）并提攻速。',
      tradeoff: '狂化承伤易伤由 1.32 升至 1.45。',
      badgeLabel: '狂燃',
      badgeColor: '#fb7185',
      moveId: 'priest_rage',
      mods: { overhealToWard: true, furySpeedMul: 1.12, furyVulnerability: 1.45 },
    },
    {
      id: 'priest_ks_chain_throw',
      path: 'priest',
      name: '铁链摔投',
      skillName: '铁链锁头砸',
      mechanism: '狱链回拽与铁链锁头砸扩大拉扯，被摔飞的敌人撞击其他敌人触发连环震波。',
      tradeoff: '单目标纯站桩锤击倍率 -10%。',
      badgeLabel: '链摔',
      badgeColor: '#f97316',
      moveId: 'priest_adv_2',
      mods: { chainPullBonus: 1.25, slamChainWave: true, singleTargetNormalMul: 0.9 },
    },
  ],
  elementalist: [
    {
      id: 'elementalist_ks_tri_cycle',
      path: 'elementalist',
      name: '三元轮转',
      skillName: '三相共鸣',
      mechanism: '严格按火 → 冰 → 雷顺序触发反应时，每次轮转递减全主动技冷却 0.8s 并提升末环破势。',
      tradeoff: '同元素连续施放伤害递减 15%。',
      badgeLabel: '轮转',
      badgeColor: '#38e8ff',
      moveId: 'elementalist_adv_1',
      mods: { cycleCdrRefund: 0.8, cyclePoiseBonus: 26, repeatElementMul: 0.85 },
    },
    {
      id: 'elementalist_ks_ice_coffin',
      path: 'elementalist',
      name: '冰棺核爆',
      skillName: '冰棺爆裂握',
      mechanism: '冰棺爆裂握延迟碎裂时将 200px 内减速/冰冻目标同步卷入碎冰爆破。',
      tradeoff: '冰棺冷却 +1.5s。',
      badgeLabel: '冰棺',
      badgeColor: '#7dd3fc',
      moveId: 'elementalist_adv_4',
      mods: { coffinChainRadius: 200, cooldownAdd: 1.5 },
    },
  ],
};

export const ALL_V7_KEYSTONES: readonly KeystoneRuneDef[] = Object.values(V7_KEYSTONES).flat();
const KEYSTONE_BY_ID = new Map<string, KeystoneRuneDef>(ALL_V7_KEYSTONES.map(k => [k.id, k]));

export function findKeystoneRune(id: string | undefined): KeystoneRuneDef | undefined {
  return id ? KEYSTONE_BY_ID.get(id) : undefined;
}

export function keystonesForPath(path: PathId): readonly [KeystoneRuneDef, KeystoneRuneDef] {
  return V7_KEYSTONES[path];
}

export const V7_WEAPON_FORM_TRAITS: Record<WeaponForm, WeaponFormTraitDef> = {
  cleave: {
    id: 'cleave',
    name: '裂阵',
    tag: '撞墙破盾',
    summary: '撞墙、破盾与普攻末击额外 +15% 架势伤害',
    detail: '强化撞墙与破盾：普攻末段、重击或撞墙反弹时额外造成 +15% 架势伤害并扩大震波半径。',
    color: '#fbbf24',
    trigger: '普攻末段 / 重击 / 撞墙',
    effect: '+15% 额外架势伤害',
  },
  storm: {
    id: 'storm',
    name: '疾风',
    tag: '取消风刃',
    summary: '技能取消或精准闪避后下次普攻附带风刃并返还 6 气力/星辉',
    detail: '强化取消节奏：技能取消衔接或精准闪避后，下次普攻附带一道穿透风刃并返还 6 气力/星辉。',
    color: '#38bdf8',
    trigger: '技能取消 / 精准闪避',
    effect: '穿透风刃 + 返还 6 资源',
  },
  ember: {
    id: 'ember',
    name: '追焰',
    tag: '末击挂火',
    summary: '普攻末段或重击附带火属性积蓄，稳定启动元素反应',
    detail: '赋予物理与奥术职业稳定挂火手段：普攻末段或重击命中附带火属性积蓄，随时起手四元反应。',
    color: '#fb923c',
    trigger: '普攻末段 / 重击',
    effect: '附加火属性积蓄',
  },
  focus: {
    id: 'focus',
    name: '聚星',
    tag: '技击霜雷',
    summary: '非觉醒主动技首击附带霜冻/感电积蓄，降低跨职反应门槛',
    detail: '赋予全职业挂冰/雷手段：非觉醒主动技首击交替附加霜冻或感电积蓄，轻松构建跨职反应链。',
    color: '#a78bfa',
    trigger: '非觉醒主动技首击',
    effect: '附加霜冻/感电积蓄',
  },
};

export function weaponFormTrait(form: WeaponForm | undefined): WeaponFormTraitDef | undefined {
  return form ? V7_WEAPON_FORM_TRAITS[form] : undefined;
}

export const V7_REACTIONS: Record<UniversalReactionKind, UniversalReactionDef> = {
  steam: {
    kind: 'steam',
    label: '爆汽',
    color: '#d8f8ff',
    elements: ['fire', 'frost'],
    summary: '中等范围震爆并致盲附近远程/施法敌 2.5s。',
  },
  superconduct: {
    kind: 'superconduct',
    label: '超导',
    color: '#7dd3fc',
    elements: ['frost', 'lightning'],
    summary: '立刻削减 35 点架势并施加 5s 碎甲（物理与破势 +15%）。',
  },
  overload: {
    kind: 'overload',
    label: '过载',
    color: '#fb923c',
    elements: ['fire', 'lightning'],
    summary: '强击退并挑空轻敌，对精英/首领造成高顿帧打断冲击。',
  },
  spread: {
    kind: 'spread',
    label: '誓散',
    color: '#c084fc',
    elements: ['arcane', 'any'],
    summary: '将目标当前元素状态扩散至 180px 内邻近敌人。',
  },
};

export function normalizeReactionElement(el: string | undefined): ReactionBaseElement | null {
  if (!el) return null;
  if (el === 'ice' || el === 'frost') return 'frost';
  if (el === 'fire' || el === 'lightning' || el === 'arcane') return el;
  return null;
}

export function resolveUniversalReaction(
  existing: string | undefined,
  incoming: string | undefined,
): UniversalReactionDef | null {
  const a = normalizeReactionElement(existing);
  const b = normalizeReactionElement(incoming);
  if (!a || !b || a === b) return null;
  if ((a === 'fire' && b === 'frost') || (a === 'frost' && b === 'fire')) {
    return V7_REACTIONS.steam;
  }
  if ((a === 'frost' && b === 'lightning') || (a === 'lightning' && b === 'frost')) {
    return V7_REACTIONS.superconduct;
  }
  if ((a === 'fire' && b === 'lightning') || (a === 'lightning' && b === 'fire')) {
    return V7_REACTIONS.overload;
  }
  if (a === 'arcane' || b === 'arcane') {
    return V7_REACTIONS.spread;
  }
  return null;
}
