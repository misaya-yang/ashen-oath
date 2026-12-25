import type { PathId } from './advancedArts';
import { company } from './company';
import type { CoreTownNpcId } from './v7NarrativeCore';
import type { CampaignState, CompanionTrialState } from '../domain/types';

export type PartnerBondTier = 1 | 2 | 3;
export type StoryBreakId = 'mia_name' | 'sola_bell';

declare module '../shared/types' {
  interface PlayerLoadout {
    /** Active assist companion bond tier (1 = base assist, 2 = Tier-2 passive synergy, 3 = Tier-3 Dual Oath Link). */
    partnerTier?: PartnerBondTier;
    /** Single-slot Lv5 core NPC mechanical blessing (strictly 1 max, 5-choose-1). */
    npcBlessing?: CoreTownNpcId;
  }
  interface CombatConfig {
    /** One-shot story boss narrative break flag. Never set in balance sims or boss replays. */
    storyBreak?: StoryBreakId;
  }
}

export interface CompanionTier2Synergy {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
}

export interface CompanionDualOath {
  readonly id: string;
  readonly name: string;
  readonly cue: string;
  readonly cooldown: number;
  readonly damageRatio: number;
  readonly poiseRatio: number;
  readonly callout: string;
}

export interface V7CompanionDef {
  readonly job: PathId;
  readonly name: string;
  readonly title: string;
  readonly vow: string;
  readonly voice: string;
  readonly trialTitle: string;
  readonly trialChapterDungeon: string;
  readonly trialBossId: string;
  readonly trialUnlockAfter?: string;
  readonly trialHint: string;
  readonly trialCompleteStory: string;
  readonly tier2Synergy: CompanionTier2Synergy;
  readonly tier3DualOath: CompanionDualOath;
}

export const DUAL_OATH_COOLDOWN = 45;

export const COMPANION_ORDER: readonly PathId[] = [
  'swordsman',
  'mage',
  'paladin',
  'assassin',
  'guardian',
  'priest',
  'elementalist',
];

export const V7_COMPANIONS: Record<PathId, V7CompanionDef> = {
  swordsman: {
    job: 'swordsman',
    name: company.swordsman.name,
    title: '巡烬剑士',
    vow: company.swordsman.vow,
    voice: company.swordsman.voice,
    trialTitle: '西桥半刃',
    trialChapterDungeon: 'rootcourt',
    trialBossId: 'rootwarden',
    trialHint: '携燕迟踏入缠根庭院并击败赫尔，取回当年折在西桥的半截断刃。',
    trialCompleteStory: '西桥半刃归鞘。燕迟说，当年折剑是为了替身后人挡住塌桥，这一回不必再独自断后。',
    tier2Synergy: {
      id: 'air_grace',
      name: '踏月余势',
      summary: '空中连段容错放宽，空击末段额外挑空并微幅延长滞空窗。',
    },
    tier3DualOath: {
      id: 'dual_oath_swordsman',
      name: '断桥双月斩',
      cue: '双刃合月 · 贯空破势',
      cooldown: DUAL_OATH_COOLDOWN,
      damageRatio: 2.35,
      poiseRatio: 1.45,
      callout: '燕迟：「桥断不退，这一刀一起斩！」',
    },
  },
  mage: {
    job: 'mage',
    name: company.mage.name,
    title: '星契法师',
    vow: company.mage.vow,
    voice: company.mage.voice,
    trialTitle: '篡改星仪',
    trialChapterDungeon: 'tidalwell',
    trialBossId: 'tidalwidow',
    trialUnlockAfter: 'belltower',
    trialHint: '携泠砂踏入倒月潮井并击败弥娅，校准被师门篡改的潮汐星仪。',
    trialCompleteStory: '星仪复归真潮。泠砂合上旧星图：从今往后，星轨只替活人算归期。',
    tier2Synergy: {
      id: 'tide_reflow',
      name: '潮汐回流',
      summary: '星辉/气力回复效率微增，精准取消后下次技能附加霜冻积蓄。',
    },
    tier3DualOath: {
      id: 'dual_oath_mage',
      name: '逆潮星环爆',
      cue: '星潮合流 · 冻域碎势',
      cooldown: DUAL_OATH_COOLDOWN,
      damageRatio: 2.2,
      poiseRatio: 1.35,
      callout: '泠砂：「星位对齐了——合流！」',
    },
  },
  paladin: {
    job: 'paladin',
    name: company.paladin.name,
    title: '惩戒圣骑',
    vow: company.paladin.vow,
    voice: company.paladin.voice,
    trialTitle: '第十三响誓',
    trialChapterDungeon: 'belltower',
    trialBossId: 'bellsaint',
    trialUnlockAfter: 'rootcourt',
    trialHint: '携贺兰踏入哑钟圣堂并击败伊瑟尔，正面听完被扣下的第十三响。',
    trialCompleteStory: '折断的告解署徽章留在钟台下。贺兰重立新誓：不为王座执剑，只为活人鸣钟。',
    tier2Synergy: {
      id: 'sanctified_break',
      name: '誓火破印',
      summary: '击破敌人架势时额外溅射小范围燃蚀圣火。',
    },
    tier3DualOath: {
      id: 'dual_oath_paladin',
      name: '圣印天刑坠',
      cue: '双誓裁决 · 烈焰碎甲',
      cooldown: DUAL_OATH_COOLDOWN,
      damageRatio: 2.4,
      poiseRatio: 1.55,
      callout: '贺兰：「第十三响，我替他们签下！」',
    },
  },
  assassin: {
    job: 'assassin',
    name: company.assassin.name,
    title: '幽影刺客',
    vow: company.assassin.vow,
    voice: company.assassin.voice,
    trialTitle: '刮去之名',
    trialChapterDungeon: 'belltower',
    trialBossId: 'bellsaint',
    trialUnlockAfter: 'rootcourt',
    trialHint: '携墨灯进入哑钟圣堂并击败伊瑟尔，查验卷宗里被刮去的兄长名录。',
    trialCompleteStory: '名册刮痕下仍是兄长笔迹。墨灯在营火旁添了一盏小灯：这一回，名字不会再丢。',
    tier2Synergy: {
      id: 'shade_followup',
      name: '暗刃追刺',
      summary: '背击命中时微幅缩短闪避冷却，并附带一记轻量暗刃追刺。',
    },
    tier3DualOath: {
      id: 'dual_oath_assassin',
      name: '无烛双影袭',
      cue: '双影夹击 · 断喉绝命',
      cooldown: DUAL_OATH_COOLDOWN,
      damageRatio: 2.45,
      poiseRatio: 1.3,
      callout: '墨灯：「灯灭的瞬间，别眨眼。」',
    },
  },
  guardian: {
    job: 'guardian',
    name: company.guardian.name,
    title: '铁壁守卫',
    vow: company.guardian.vow,
    voice: company.guardian.voice,
    trialTitle: '迟到的归令',
    trialChapterDungeon: 'bonepass',
    trialBossId: 'frostking',
    trialUnlockAfter: 'tidalwell',
    trialHint: '携磐岳踏入白骨军径并直面霜骸王罗德，亲手递上迟了一冬的归令。',
    trialCompleteStory: '归令终于交到北坡旗主手里。磐岳卸下沉霜铁盾：这一回，没人被锁在门外。',
    tier2Synergy: {
      id: 'bulwark_breath',
      name: '山门回气',
      summary: '精准招架额外返还 10 气力，并获得短暂防打断韧性。',
    },
    tier3DualOath: {
      id: 'dual_oath_guardian',
      name: '山门合盾震',
      cue: '壁垒合冲 · 震岳破阵',
      cooldown: DUAL_OATH_COOLDOWN,
      damageRatio: 2.1,
      poiseRatio: 1.6,
      callout: '磐岳：「跟我顶上去——山门不退！」',
    },
  },
  priest: {
    job: 'priest',
    name: company.priest.name,
    title: '狂怒祭司',
    vow: company.priest.vow,
    voice: company.priest.voice,
    trialTitle: '停工之钟',
    trialChapterDungeon: 'sunworks',
    trialBossId: 'sunbeast',
    trialUnlockAfter: 'bonepass',
    trialHint: '携乌铎踏入日核冶场并击败索拉，将矿井丧钟重铸为停工钟。',
    trialCompleteStory: '丧钟的裂口重新浇了铜水。乌铎把小钟挂在营火旁：以后只敲收工，不敲送葬。',
    tier2Synergy: {
      id: 'chain_shock',
      name: '钟链余震',
      summary: '撞墙反弹或破势重击触发小型牵引震波，聚拢近敌。',
    },
    tier3DualOath: {
      id: 'dual_oath_priest',
      name: '赎火双钟鸣',
      cue: '链锤合鸣 · 震地续火',
      cooldown: DUAL_OATH_COOLDOWN,
      damageRatio: 2.3,
      poiseRatio: 1.5,
      callout: '乌铎：「听见没？收工的钟响了！」',
    },
  },
  elementalist: {
    job: 'elementalist',
    name: company.elementalist.name,
    title: '元素魔导士',
    vow: company.elementalist.vow,
    voice: company.elementalist.voice,
    trialTitle: '炉底三敲',
    trialChapterDungeon: 'sunworks',
    trialBossId: 'sunbeast',
    trialUnlockAfter: 'bonepass',
    trialHint: '携曜璃踏入日核冶场并击败索拉，查明炉底三敲的工友去向。',
    trialCompleteStory: '炉底暗渠留着当年敲出的记号——工友们活下来了。曜璃轻笑：三声之后，开炉放晴。',
    tier2Synergy: {
      id: 'elemental_relay',
      name: '三元传火',
      summary: '触发元素反应时缩短当前援护冷却 3 秒。',
    },
    tier3DualOath: {
      id: 'dual_oath_elementalist',
      name: '三元封炉爆',
      cue: '霜火雷合 · 裂穹终爆',
      cooldown: DUAL_OATH_COOLDOWN,
      damageRatio: 2.35,
      poiseRatio: 1.4,
      callout: '曜璃：「三声已满——封炉，爆！」',
    },
  },
};

export const V7_COMPANION_LIST: readonly V7CompanionDef[] = COMPANION_ORDER.map(job => V7_COMPANIONS[job]);

const PAIR_ASSIST_CALLOUTS: Partial<Record<`${PathId}:${PathId}`, string>> = {
  'swordsman:mage': '燕迟：「左半步让开了！」 泠砂：「星轨接上！」',
  'mage:swordsman': '泠砂：「潮线已定。」 燕迟：「那我顺流斩过去！」',
  'swordsman:guardian': '燕迟：「借盾借力！」 磐岳：「踩稳了，山门不晃！」',
  'paladin:assassin': '贺兰：「正门我来敲响。」 墨灯：「暗门我来收尾。」',
  'assassin:paladin': '墨灯：「灯影遮住了。」 贺兰：「这一剑替你点亮！」',
  'guardian:priest': '磐岳：「铁壁顶住了！」 乌铎：「正好——落锤！」',
  'priest:elementalist': '乌铎：「火候够不够？」 曜璃：「再加一道霜雷！」',
  'elementalist:mage': '曜璃：「三元齐了！」 泠砂：「收束星环！」',
};

const PAIR_DUAL_OATH_CALLOUTS: Partial<Record<`${PathId}:${PathId}`, string>> = {
  'swordsman:mage': '合誓 · 燕迟×泠砂：「桥断潮回，双月同落！」',
  'mage:swordsman': '合誓 · 泠砂×燕迟：「逆潮定轨，断刃贯空！」',
  'paladin:assassin': '合誓 · 贺兰×墨灯：「明钟暗刃，一誓两断！」',
  'guardian:priest': '合誓 · 磐岳×乌铎：「铁壁合鸣，震岳收工！」',
  'priest:elementalist': '合誓 · 乌铎×曜璃：「熔钟封炉，三元同爆！」',
};

export function partnerCombatCallout(playerPath: PathId, partnerJob: PathId, dualOath = false): string {
  const key = `${playerPath}:${partnerJob}` as `${PathId}:${PathId}`;
  const def = V7_COMPANIONS[partnerJob];
  if (dualOath) {
    return PAIR_DUAL_OATH_CALLOUTS[key] ?? def.tier3DualOath.callout;
  }
  return PAIR_ASSIST_CALLOUTS[key] ?? `${def.name}：「${def.voice}」`;
}

export function deriveCompanionTrialState(
  state: Pick<CampaignState, 'companionTrials' | 'clears' | 'defeated' | 'assistJob' | 'classId' | 'profession'>,
  job: PathId,
): CompanionTrialState {
  const explicit = state.companionTrials?.[job];
  if (explicit === 'complete') return 'complete';
  const def = V7_COMPANIONS[job];
  if (!def) return 'locked';
  if (explicit === 'ready' || explicit === 'hinted') return explicit;
  if (!def.trialUnlockAfter || (state.clears?.[def.trialUnlockAfter] ?? 0) > 0) {
    const active = state.assistJob === job || (state.profession ?? state.classId) === job;
    return active ? 'ready' : 'hinted';
  }
  return 'locked';
}

export function companionBondTier(
  state: Pick<CampaignState, 'companionTrials' | 'defeated' | 'clears'>,
  job: PathId,
): PartnerBondTier {
  if (state.companionTrials?.[job] !== 'complete') return 1;
  const completedCount = Object.values(state.companionTrials ?? {}).filter(v => v === 'complete').length;
  if (state.defeated.length >= 3 || state.defeated.includes('ringless') || completedCount >= 2) {
    return 3;
  }
  return 2;
}
