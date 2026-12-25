import type {CampaignState} from '../domain/types';
import type {BiomeHazardKind} from './v7ArenaMechanics';
import type {V7OathActId} from './v7NarrativeCore';

export type AshenVowId =
  | 'boss_remix'
  | 'volatile_grounds'
  | 'elite_escalation'
  | 'guaranteed_abyss'
  | 'scarce_flasks'
  | 'ashen_timer'
  | 'relentless_cadence'
  | 'narrow_boon'
  | 'fortified_ranks'
  | 'lingering_seal';

export type AshenVowSelection = Partial<Record<AshenVowId, number>>;

export interface AshenVowDef {
  readonly id: AshenVowId;
  readonly name: string;
  readonly tag: string;
  readonly heatPerRank: number;
  readonly maxRank: 1 | 2;
  readonly summary: string;
  readonly counterplay: string;
}

/** 10 modular mechanism-first Ashen Vows totaling 0–20 Heat (no pure sponge tax). */
export const ASHEN_VOWS: readonly AshenVowDef[] = [
  {
    id: 'boss_remix',
    name: '复调首领',
    tag: '变招',
    heatPerRank: 3,
    maxRank: 1,
    summary: '所有首领二阶段启复调变招与跨章场地残响；无王之座解锁「未冠真形·埃瑟」。',
    counterplay: '借场地机关反制残响，破势后收益加倍。',
  },
  {
    id: 'volatile_grounds',
    name: '焦土机关',
    tag: '环境',
    heatPerRank: 2,
    maxRank: 1,
    summary: '地窟战斗房强制注入大区场地机关，且战术可破坏物翻倍（敌我同享）。',
    counterplay: '用强击退与撞墙把怪送进机关与爆炭桶。',
  },
  {
    id: 'elite_escalation',
    name: '精锐巡界',
    tag: '阵型',
    heatPerRank: 2,
    maxRank: 1,
    summary: '普通战斗房必出巡界精英与军旗手，压迫战场节拍。',
    counterplay: '优先斩首军旗核心，触发「斩将溃兵」。',
  },
  {
    id: 'guaranteed_abyss',
    name: '双煞必现',
    tag: '突袭',
    heatPerRank: 2,
    maxRank: 1,
    summary: '每趟暮灯地窟必现深渊余火柱双精英突袭，击败保底高阶遗物胚子。',
    counterplay: '拉扯分隔双煞，优先破防较脆一侧。',
  },
  {
    id: 'scarce_flasks',
    name: '断息血契',
    tag: '续航',
    heatPerRank: 1,
    maxRank: 2,
    summary: '血瓶上限减少 1 / 2 瓶；但每次破势与处决额外回复 6% 最大生命。',
    counterplay: '改以激进破势与精准处决维持血线。',
  },
  {
    id: 'ashen_timer',
    name: '速战焦域',
    tag: '限时',
    heatPerRank: 2,
    maxRank: 1,
    summary: '单房激战超过 45 秒后，左右边缘燃起焦土收圈迫近。',
    counterplay: '高效利用元素反应与合誓技压缩战时。',
  },
  {
    id: 'relentless_cadence',
    name: '急促节拍',
    tag: '节奏',
    heatPerRank: 2,
    maxRank: 1,
    summary: '精英与首领招式间隔缩短 15%、转阶段更快（保留单招前摇可读性）。',
    counterplay: '抓准精准招架与反击窗，反客为主。',
  },
  {
    id: 'narrow_boon',
    name: '孤注一掷',
    tag: '构筑',
    heatPerRank: 1,
    maxRank: 1,
    summary: '局内赐福与血誓赌局由 3 选 1 收紧为 2 选 1，考验临场构筑应变。',
    counterplay: '配合无尽升华台与武器形态主动凑双生共鸣。',
  },
  {
    id: 'fortified_ranks',
    name: '顽铁军阵',
    tag: '壁垒',
    heatPerRank: 2,
    maxRank: 1,
    summary: '盾卫与精英开场附带护主壁垒与 +18% 架势韧性，迫使调整破阵顺序。',
    counterplay: '以超导碎甲或重击撞墙快速拆盾。',
  },
  {
    id: 'lingering_seal',
    name: '残烬封疗',
    tag: '惩戒',
    heatPerRank: 2,
    maxRank: 1,
    summary: '被不可招架危招命中时附加 5 秒「封烬」（禁吸血），放大走位收益。',
    counterplay: '看见紫/红危招预警果断闪避或借位移脱圈。',
  },
];

export const ASHEN_VOW_MAP: Readonly<Record<AshenVowId, AshenVowDef>> = Object.fromEntries(
  ASHEN_VOWS.map(v => [v.id, v]),
) as Record<AshenVowId, AshenVowDef>;

export const MAX_VOW_HEAT = ASHEN_VOWS.reduce((sum, v) => sum + v.heatPerRank * v.maxRank, 0); // 20

/** Lossless V6 DELVE_MODIFIERS -> V7 Ashen Vows migration map. */
export const LEGACY_MODIFIER_TO_VOW: Readonly<Record<string, AshenVowId>> = {
  iron_husk: 'fortified_ranks',
  blood_edge: 'lingering_seal',
  haste_oath: 'relentless_cadence',
  frail_vessel: 'scarce_flasks',
};

export function normalizeAshenVows(raw: unknown, legacyModifiers?: readonly string[]): AshenVowSelection {
  const out: AshenVowSelection = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const vow of ASHEN_VOWS) {
      const val = (raw as Record<string, unknown>)[vow.id];
      if (typeof val === 'number' && Number.isFinite(val) && val >= 1) {
        out[vow.id] = Math.min(vow.maxRank, Math.floor(val));
      } else if (val === true) {
        out[vow.id] = 1;
      }
    }
  } else if (legacyModifiers?.length) {
    for (const mod of legacyModifiers) {
      const mapped = LEGACY_MODIFIER_TO_VOW[mod];
      if (mapped && !out[mapped]) out[mapped] = 1;
    }
  }
  return out;
}

export function computeVowHeat(vows?: AshenVowSelection | null): number {
  if (!vows) return 0;
  let total = 0;
  for (const vow of ASHEN_VOWS) {
    const rank = Math.max(0, Math.min(vow.maxRank, Math.floor(vows[vow.id] ?? 0)));
    total += rank * vow.heatPerRank;
  }
  return Math.min(MAX_VOW_HEAT, total);
}

export function vowRank(vows: AshenVowSelection | undefined | null, id: AshenVowId): number {
  if (!vows) return 0;
  const def = ASHEN_VOW_MAP[id];
  return Math.max(0, Math.min(def.maxRank, Math.floor(vows[id] ?? 0)));
}

export function vowDropBonusPct(heat: number): number {
  return Math.min(180, Math.max(0, Math.floor(heat)) * 9);
}

export function vowGoldFlipBonusPct(heat: number): number {
  return Math.min(60, Math.max(0, Math.floor(heat)) * 3);
}

export interface VowHeatMilestone {
  readonly heat: 4 | 8 | 12 | 16;
  readonly id: string;
  readonly title: string;
  readonly rewardLabel: string;
  readonly cores: number;
  readonly dust: number;
  readonly runes: number;
  readonly lockStones?: number;
  readonly unlocksOtherBranches?: boolean;
  readonly titleId?: string;
}

export const VOW_HEAT_MILESTONES: readonly VowHeatMilestone[] = [
  {
    heat: 4,
    id: 'vow_heat_4',
    title: '初试余烬',
    rewardLabel: '基石淬炼材（余烬核心 ×2 · 铭尘 ×10）+ 掉率阶梯 +36%',
    cores: 2,
    dust: 10,
    runes: 600,
  },
  {
    heat: 8,
    id: 'vow_heat_8',
    title: '淬火誓约',
    rewardLabel: '神话定向锁定石 ×2 · 余烬核心 ×3 · 铭尘 ×16',
    cores: 3,
    dust: 16,
    runes: 1100,
    lockStones: 2,
  },
  {
    heat: 12,
    id: 'vow_heat_12',
    title: '双线补全',
    rewardLabel: '解锁「他线抉择遗物与基石补全契约」（零锁死 Build）+ 核心 ×4',
    cores: 4,
    dust: 24,
    runes: 1800,
    lockStones: 2,
    unlocksOtherBranches: true,
  },
  {
    heat: 16,
    id: 'vow_heat_16',
    title: '无冠余烬',
    rewardLabel: '真·埃瑟极限纪录凭证 · 终局荣誉称号「无冠余烬」+ 核心 ×6',
    cores: 6,
    dust: 36,
    runes: 3000,
    lockStones: 3,
    titleId: 'ashen_sovereign',
  },
];

export interface BossRemixProfile {
  readonly bossId: string;
  readonly category: 'story' | 'vault' | 'marshal';
  readonly remixTitle: string;
  readonly borrowedHazard: BiomeHazardKind;
  readonly cadenceBoost: number;
  readonly bannerLine: string;
  readonly counterHint: string;
}

/** Boss Remix covers all 6 Story Bosses, 3 Vault Bosses, and 6 Night Marshals (15 total). */
export const BOSS_REMIX_TABLE: Readonly<Record<string, BossRemixProfile>> = {
  // 6 Story Oathbearers
  rootwarden: {
    bossId: 'rootwarden',
    category: 'story',
    remixTitle: '焦林复调·赫尔',
    borrowedHazard: 'kiln_fire',
    cadenceBoost: 1.14,
    bannerLine: '炭窑火道封锁半场！引赫尔踏入焦道可反制破势。',
    counterHint: '趁火道熄灭空档穿身输出，借爆炭桶打断蓄力。',
  },
  bellsaint: {
    bossId: 'bellsaint',
    category: 'story',
    remixTitle: '移钟复调·伊瑟尔',
    borrowedHazard: 'echo_bell',
    cadenceBoost: 1.15,
    bannerLine: '双层移位丧钟降临！敲响共鸣钟桩反震伊瑟尔。',
    counterHint: '用重击或位移击响场地铜钟，震散静默咏唱。',
  },
  tidalwidow: {
    bossId: 'tidalwidow',
    category: 'story',
    remixTitle: '雷潮复调·弥娅',
    borrowedHazard: 'tide_sluice',
    cadenceBoost: 1.15,
    bannerLine: '涨落潮闸叠雷弧！潮湿状态接冰雷必触发超导碎甲。',
    counterHint: '涨潮前上浮规避，趁退潮以电/霜反应猛削架势。',
  },
  frostking: {
    bossId: 'frostking',
    category: 'story',
    remixTitle: '风雪复调·罗德',
    borrowedHazard: 'frost_wind',
    cadenceBoost: 1.16,
    bannerLine: '暴雪侧风与霜柱齐落！击碎霜晶柱可反冻霜王。',
    counterHint: '把罗德引至霜柱近旁再爆碎，触发反制失衡。',
  },
  sunbeast: {
    bossId: 'sunbeast',
    category: 'story',
    remixTitle: '熔锤复调·索拉',
    borrowedHazard: 'forge_hammer',
    cadenceBoost: 1.16,
    bannerLine: '压床落锤与蒸汽阀连动！诱索拉吃下压床重击。',
    counterHint: '听清落锤拍点，将噬日狮引向压床正下方。',
  },
  ringless: {
    bossId: 'ringless',
    category: 'story',
    remixTitle: '未冠真形·埃瑟（双誓回响）',
    borrowedHazard: 'oath_obelisk',
    cadenceBoost: 1.18,
    bannerLine: '五誓残响齐鸣——击碎空签残碑方能破开真形护壳！',
    counterHint: '优先拆毁残碑破护壳，在五誓轮转间抓处决窗。',
  },
  // 3 Vault Guardians
  warden: {
    bossId: 'warden',
    category: 'vault',
    remixTitle: '回钟复调·钟盾守墓者',
    borrowedHazard: 'echo_bell',
    cadenceBoost: 1.14,
    bannerLine: '古钟回响加固铁盾！以敲钟与超导撕开正盾防线。',
    counterHint: '先敲共鸣钟破盾卫架势，切勿硬拼正面举盾。',
  },
  twins: {
    bossId: 'twins',
    category: 'vault',
    remixTitle: '潮汐复调·双潮守墓者',
    borrowedHazard: 'tide_sluice',
    cadenceBoost: 1.15,
    bannerLine: '潮闸分流双潮！借潮湿触发双人过载与爆汽。',
    counterHint: '借涨潮节奏分隔双潮，优先集火压低一侧血线。',
  },
  kilnlord: {
    bossId: 'kilnlord',
    category: 'vault',
    remixTitle: '焦炉复调·熔角守墓者',
    borrowedHazard: 'forge_hammer',
    cadenceBoost: 1.15,
    bannerLine: '炉压重锤与爆炭桶齐落！把熔角撞向火道反制。',
    counterHint: '在压床降下前闪出落点，诱其硬吃压床震荡。',
  },
  // 6 Night Marshals
  frontier_night07: {
    bossId: 'frontier_night07',
    category: 'marshal',
    remixTitle: '复调军主·焦林铁卫',
    borrowedHazard: 'kiln_fire',
    cadenceBoost: 1.14,
    bannerLine: '焦土军令已下——炭火道与军旗齐燃！',
    counterHint: '先拔军旗再借炭火反烧。',
  },
  frontier_night17: {
    bossId: 'frontier_night17',
    category: 'marshal',
    remixTitle: '复调军主·静默钟司',
    borrowedHazard: 'echo_bell',
    cadenceBoost: 1.14,
    bannerLine: '丧钟列阵封锁回廊！击钟断律。',
    counterHint: '听音闪避连斩，借钟波反打。',
  },
  frontier_night27: {
    bossId: 'frontier_night27',
    category: 'marshal',
    remixTitle: '复调军主·沉月潮将',
    borrowedHazard: 'tide_sluice',
    cadenceBoost: 1.15,
    bannerLine: '潮闸倒灌！顺潮位移规避锁链齐射。',
    counterHint: '潮湿配雷系反应瞬间削平架势。',
  },
  frontier_night37: {
    bossId: 'frontier_night37',
    category: 'marshal',
    remixTitle: '复调军主·霜骸骑长',
    borrowedHazard: 'frost_wind',
    cadenceBoost: 1.15,
    bannerLine: '寒索锁地，冰脊连发！',
    counterHint: '破索后立刻追身连段。',
  },
  frontier_night47: {
    bossId: 'frontier_night47',
    category: 'marshal',
    remixTitle: '复调军主·日核熔官',
    borrowedHazard: 'forge_hammer',
    cadenceBoost: 1.16,
    bannerLine: '大炉压床启动！借炉压震碎熔官霸体。',
    counterHint: '诱敌进压床落区，抓硬直爆发。',
  },
  frontier_night57: {
    bossId: 'frontier_night57',
    category: 'marshal',
    remixTitle: '复调军主·断环总督',
    borrowedHazard: 'oath_obelisk',
    cadenceBoost: 1.16,
    bannerLine: '空签残碑护体——先毁残碑再斩总督！',
    counterHint: '残碑立起即刻转火拆碑。',
  },
};

export function bossRemixFor(bossId: string | undefined, active: boolean): BossRemixProfile | undefined {
  if (!active || !bossId) return undefined;
  return BOSS_REMIX_TABLE[bossId];
}

export const TRUE_AETHER_ECHO_CYCLE: readonly {
  readonly id: BiomeHazardKind;
  readonly oathbearer: string;
  readonly callout: string;
}[] = [
  {id: 'kiln_fire', oathbearer: '赫尔残响', callout: '「灰林初火，于此复燃！」'},
  {id: 'echo_bell', oathbearer: '伊瑟尔残响', callout: '「静默丧钟，替众生收声！」'},
  {id: 'tide_sluice', oathbearer: '弥娅残响', callout: '「沉月怒潮，吞没虚誓！」'},
  {id: 'frost_wind', oathbearer: '罗德残响', callout: '「霜骸冻界，封锁退路！」'},
  {id: 'forge_hammer', oathbearer: '索拉残响', callout: '「日核重锤，锻尽空环！」'},
];

export function countCollectedRegionEchoes(state: CampaignState): number {
  const seen = state.seenBeats ?? [];
  const regions = new Set<string>();
  for (const beat of seen) {
    if (beat.startsWith('echo:')) {
      const reg = beat.split(':')[1];
      if (reg) regions.add(reg);
    }
  }
  return regions.size;
}

export function isTrueAetherUnlocked(state: CampaignState, activeVows?: AshenVowSelection): boolean {
  const vows = activeVows ?? state.ashenVows;
  return (
    vowRank(vows, 'boss_remix') > 0 ||
    computeVowHeat(vows) >= 12 ||
    countCollectedRegionEchoes(state) >= 4 ||
    (state.vowBestHeat ?? 0) >= 12
  );
}

/** 5-Oath consequence & >=12 Heat non-locking other-branch completion catalog. */
export interface OathBranchReward {
  readonly act: V7OathActId;
  readonly choice: string;
  readonly title: string;
  readonly dungeonEffect: string;
  readonly completionFlag: string;
  readonly codexNote: string;
}

export const OATH_BRANCH_ECHOES: readonly OathBranchReward[] = [
  {
    act: 'act1_lamp',
    choice: 'shelter',
    title: '护民余灯印',
    dungeonEffect: '灰林残响房点亮避难暖灯，回复少量气力与护罩。',
    completionFlag: 'v7_branch_act1_shelter',
    codexNote: '灰林老炉幸存者的证言已收归无王之书。',
  },
  {
    act: 'act1_lamp',
    choice: 'open_road',
    title: '追炉灰烬印',
    dungeonEffect: '灰林焦道爆炭桶伤害提升，提前显露炭炉捷径。',
    completionFlag: 'v7_branch_act1_chase',
    codexNote: '赫尔留下的半页熄炉账册已补全。',
  },
  {
    act: 'act2_bell',
    choice: 'post_names',
    title: '明册回钟印',
    dungeonEffect: '钟墓共鸣钟桩震波扩大，小禾提前标出残响。',
    completionFlag: 'v7_branch_act2_reveal',
    codexNote: '钟墓失名者名册已公开归档。',
  },
  {
    act: 'act2_bell',
    choice: 'private_copies',
    title: '封册静默印',
    dungeonEffect: '钟墓封存遗物室开启隐藏祭坛捷径。',
    completionFlag: 'v7_branch_act2_seal',
    codexNote: '伊瑟尔封印的旧钟铭文已由高烬度契约补录。',
  },
  {
    act: 'act3_name',
    choice: 'keep_well',
    title: '潮汐记名印',
    dungeonEffect: '沉月潮闸室显露阿兰与弥娅的双誓刻痕。',
    completionFlag: 'v7_branch_act3_deliver',
    codexNote: '弥娅的沉船名牌终得归位。',
  },
  {
    act: 'act3_name',
    choice: 'burn_deed',
    title: '焚名破潮印',
    dungeonEffect: '沉月潮道爆汽与超导破势节奏加快。',
    completionFlag: 'v7_branch_act3_burn',
    codexNote: '化灰名牌背后的另一半航志已在高烬度补全。',
  },
  {
    act: 'act4_anvil',
    choice: 'forge_axles',
    title: '共炉分铁印',
    dungeonEffect: '霜骸与熔炉商路补给增强，锻造余铁返还提升。',
    completionFlag: 'v7_branch_act4_share',
    codexNote: '索恩与四城工匠共签的炉契已补全。',
  },
  {
    act: 'act4_anvil',
    choice: 'old_ring_edge',
    title: '先驱锻刃印',
    dungeonEffect: '熔炉压床室提前显露破甲残响遗物。',
    completionFlag: 'v7_branch_act4_vanguard',
    codexNote: '先驱重铠炉谱已由高烬度契约补录。',
  },
  {
    act: 'act5_truth',
    choice: 'stand_together',
    title: '公誓破晓印',
    dungeonEffect: '王座空签残碑提前显露破碑弱点，直通共燃破晓。',
    completionFlag: 'v7_branch_act5_public',
    codexNote: '无王之环的真相已公之于四城。',
  },
  {
    act: 'act5_truth',
    choice: 'sever_hearth',
    title: '孤誓守夜印',
    dungeonEffect: '王座决战场首轮残响护盾削弱，直面孤火终局。',
    completionFlag: 'v7_branch_act5_silence',
    codexNote: '白鸦封存的守夜人密卷已由高烬度契约补录。',
  },
];

export function unlockedBranchRewards(state: CampaignState): OathBranchReward[] {
  const highHeat = (state.vowBestHeat ?? 0) >= 12 || state.claims['vow_heat_12'] === true;
  const oaths = state.v7Oaths ?? {};
  return OATH_BRANCH_ECHOES.filter(item => highHeat || oaths[item.act] === item.choice || state.flags[item.completionFlag] === true);
}
