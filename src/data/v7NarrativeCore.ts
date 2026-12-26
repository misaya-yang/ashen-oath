import {affinityLevel} from './townLife';
import type {CampaignState} from '../domain/types';

export type StoryExpression = 'neutral' | 'warm' | 'grim' | 'sorrow';
export type CorePortraitId = 'keeper' | 'smith' | 'mentor' | 'wanderer' | 'xiaohe' | 'aether';
export type CoreTownNpcId = 'keeper' | 'smith' | 'mentor' | 'wanderer' | 'xiaohe';
export type V7OathActId = 'act1_lamp' | 'act2_bell' | 'act3_name' | 'act4_anvil' | 'act5_truth';
export type V7EndingId = 'rekindle' | 'break' | 'shared_dawn';

export interface StoryChoice {
  id: string;
  label: string;
  tag: '守火' | '断环' | '隐藏' | '应声' | '改道';
  consequenceHint: string;
  oathAct?: V7OathActId;
  lockedReason?: string;
  river?: {reply: import('../domain/riverWatch').RiverReply; response: StoryBeat[]};
}

export interface StoryBeat {
  speakerId: string;
  speakerName: string;
  speakerTag?: string;
  expression: StoryExpression;
  side: 'left' | 'right';
  text: string;
  cue?: 'shake' | 'flash' | 'ember';
  choices?: StoryChoice[];
}

export interface StoryScene {
  id: string;
  title: string;
  subtitle?: string;
  backdrop?: string;
  beats: StoryBeat[];
  /** The recorded reply, not curtain fall, advances this optional conversation. */
  riverStop?: number;
}

export interface ChapterTitleCardDef {
  id: string;
  actNum: string;
  regionId: string;
  dungeonId: string;
  title: string;
  subtitle: string;
  backdrop: string;
}

export interface V7EndingDef {
  id: V7EndingId;
  title: string;
  subtitle: string;
  choice: string;
  tradeoff: string;
  art: string;
  hidden?: boolean;
  lines: string[];
  keeper?: string;
}

export interface EpilogueCardDef {
  id: string;
  name: string;
  role: string;
  portraitId: string;
  expression: StoryExpression;
  text: string;
}

export interface V7OathOptionDef {
  id: string;
  label: string;
  tag: '守火' | '断环' | '隐藏';
  consequenceHint: string;
  summary: string;
  legacyChronicleId: string;
  legacyChoiceId: string;
}

export interface V7OathDef {
  id: V7OathActId;
  actNum: string;
  title: string;
  subtitle: string;
  bossId: string;
  npcId: CoreTownNpcId;
  townId: string;
  legacyChronicleId: string;
  sceneId: string;
  options: readonly V7OathOptionDef[];
}

export interface SharedDawnStatus {
  unlocked: boolean;
  seventhLamp: boolean;
  bellRoll: boolean;
  bondCount: number;
  act5Ready: boolean;
  missing: string[];
}

export const CORE_PORTRAIT_IDS: readonly CorePortraitId[] = [
  'keeper', 'smith', 'mentor', 'wanderer', 'xiaohe', 'aether',
];

export const CORE_TOWN_NPC_IDS: readonly CoreTownNpcId[] = [
  'keeper', 'smith', 'mentor', 'wanderer', 'xiaohe',
];

/** Personal handovers are voluntary. Everyone can revisit the courtyard between
 * expeditions. The same conditions drive the journal and the write at curtain call. */
export function bondVisit(state: CampaignState, id: CoreTownNpcId) {
  const o = state.v7Oaths;
  const has = (boss: string) => state.defeated.includes(boss);
  const visit = (ready: boolean, title: string, stage = 4) => {
    const sceneId = 'bond_' + id + '_' + stage;
    return ready && !state.seenBeats?.includes(sceneId) ? {sceneId, stage, title} : null;
  };
  switch (id) {
    case 'xiaohe':
      return visit(!!o?.act1_lamp && state.flags.seventhLampHome === true && has('bellsaint'), '蓝布回信');
    case 'mentor':
      return visit(!!o?.act2_bell && has('frostking'), '还一声钟');
    case 'wanderer':
      if (!has('tidalwidow')) return visit(has('bellsaint') && (state.npcBonds?.wanderer?.stage ?? 0) < 2, '焦痕木牌', 2);
      return visit(!!o?.act3_name, '第二张饼');
    case 'smith':
      return visit(!!o?.act4_anvil && has('sunbeast'), '门上的刻痕');
    case 'keeper':
      return visit(!!o?.act5_truth && has('sunbeast'), '值夜簿的背面');
  }
}

export const V7_OATH_ACT_IDS: readonly V7OathActId[] = [
  'act1_lamp', 'act2_bell', 'act3_name', 'act4_anvil', 'act5_truth',
];

export const V7_ENDING_IDS: readonly V7EndingId[] = [
  'rekindle', 'break', 'shared_dawn',
];

export const STORY_BOSS_IDS = [
  'rootwarden', 'bellsaint', 'tidalwidow', 'frostking', 'sunbeast', 'ringless',
] as const;

export const isCorePortrait = (id: string): id is CorePortraitId =>
  (CORE_PORTRAIT_IDS as readonly string[]).includes(id);

export const v7ExpressionSheet = (id: CorePortraitId): string =>
  'assets/v7/expr-' + id + '.webp';

export const v7BossPortrait = (bossId: string): string | null =>
  (STORY_BOSS_IDS as readonly string[]).includes(bossId)
    ? 'assets/v7/boss-' + bossId + '.webp'
    : null;

export const v7EndingArt = (id: V7EndingId): string =>
  'assets/v7/ending-' + id + '.webp';

/** Eight legacy NPC dialogue flags that were never read anywhere; hidden in V7 UI while preserving merchantFriend & promisedDawn. */
export const DEAD_LEGACY_BRANCH_FLAGS: readonly string[] = [
  'seekingTruth',
  'smithConfession',
  'smithHope',
  'mentorPower',
  'mentorSurvival',
  'merchantStory',
  'namesPromised',
  'namesTruth',
];

export const CHAPTER_BEAT_DUNGEONS: readonly (readonly [id: string, dungeonId: string])[] = [
  ['chapter_act1', 'rootcourt'],
  ['chapter_act2', 'belltower'],
  ['chapter_act3', 'tidalwell'],
  ['chapter_act4', 'bonepass'],
  ['chapter_act5', 'sunworks'],
  ['chapter_act6', 'hollowthrone'],
];

export const V7_OATH_RULES: Record<V7OathActId, {
  sceneId: string;
  legacyChronicleId: string;
  choices: Record<string, string>;
}> = {
  act1_lamp: {sceneId: 'town_act1_lamp', legacyChronicleId: 'third_wick', choices: {shelter: 'oil', open_road: 'cloth'}},
  act2_bell: {sceneId: 'town_act2_bell', legacyChronicleId: 'witness_roll', choices: {private_copies: 'copies', post_names: 'publish'}},
  act3_name: {sceneId: 'town_act3_name', legacyChronicleId: 'salt_receipt', choices: {keep_well: 'return', burn_deed: 'copy'}},
  act4_anvil: {sceneId: 'town_act4_anvil', legacyChronicleId: 'thirty_hinges', choices: {forge_axles: 'share', old_ring_edge: 'watch'}},
  act5_truth: {sceneId: 'town_act5_truth', legacyChronicleId: 'empty_chair', choices: {sever_hearth: 'stand', stand_together: 'open', shared_dawn_spark: 'open'}},
};

export const SHARED_DAWN_LINES: readonly string[] = [
  '你没有独吞火种，也没有任它在寒夜里熄灭。长桌前，第七盏窗灯、东岸二十九名抄本与三十六对新铸门轴并列案上。',
  '火种被分成无数簇，顺着西桥与东岸亮成一条不属任何王冠的晨线。早船鸣笛时，两岸山门同时被人从里面推开。',
  '埃瑟坐在长桌尽头，第一次没有伸手去碰王冠。他接过弦生的名册，听两岸亲属把每一个乳名补写完整。',
  '晨光洒满水面时，璃灯笑着合上千年值夜簿。从今往后，守火庭的门廊上再也不必只亮着她一个人的灯。',
];

export const SHARED_DAWN_KEEPER = '三十六扇门今晨全开了。桌上的麦饼刚出炉——这一回，天亮不需要谁一个人去扛了。';

export function isValidV7OathChoice(actId: V7OathActId, choiceId: string): boolean {
  return Object.hasOwn(V7_OATH_RULES[actId].choices, choiceId);
}

export function coreBondCount(state: Pick<CampaignState, 'npcBonds' | 'affinity'>): number {
  let count = 0;
  for (const id of CORE_TOWN_NPC_IDS) {
    const stage = state.npcBonds?.[id]?.stage ?? 0;
    const affLv = affinityLevel(state.affinity?.[id] ?? 0);
    if (stage >= 4 || affLv >= 4) count++;
  }
  return count;
}

export function sharedDawnPrereqsMet(state: Pick<CampaignState, 'flags' | 'npcBonds' | 'affinity'>): boolean {
  return (
    state.flags.seventhLampHome === true &&
    state.flags.bellRollFiled === true &&
    coreBondCount(state) >= 2
  );
}

export function computeSharedDawnStatus(
  state: Pick<CampaignState, 'flags' | 'npcBonds' | 'affinity' | 'v7Oaths'>,
): SharedDawnStatus {
  const seventhLamp = state.flags.seventhLampHome === true;
  const bellRoll = state.flags.bellRollFiled === true;
  const bondCount = coreBondCount(state);
  const act5Ready = state.v7Oaths?.act5_truth === 'shared_dawn_spark';
  const missing: string[] = [];
  if (!seventhLamp) missing.push('点亮第七盏窗灯（救回小禾并护送窗灯归庭）');
  if (!bellRoll) missing.push('将东岸 29 名原页交由弦生抄录');
  if (bondCount < 2) missing.push(`至少 2 位守火庭同伴完成心结或羁绊达 Lv.4（当前 ${bondCount}/2）`);
  if (!act5Ready) missing.push('第五幕后找璃灯立下「众火同明」引信');
  return {
    unlocked: seventhLamp && bellRoll && bondCount >= 2 && act5Ready,
    seventhLamp,
    bellRoll,
    bondCount,
    act5Ready,
    missing,
  };
}

// Old saves had only chronicle answers. In a current journal an answer may
// precede the boss, so reloading must not turn it into an on-site oath.
export const chronicleAnswerKey = (id: string) => 'journal.answer.' + id;

export function mapLegacyChroniclesToOaths(
  flags: Record<string, boolean | string>,
): Partial<Record<V7OathActId, string>> {
  const mapped: Partial<Record<V7OathActId, string>> = {};
  const legacy = (id: string) => flags[chronicleAnswerKey(id)] === true ? undefined : flags['chronicle_' + id];
  const lamp = legacy('third_wick'), bell = legacy('witness_roll'), salt = legacy('salt_receipt');
  const hinges = legacy('thirty_hinges'), order = legacy('return_order'), chair = legacy('empty_chair');
  if (lamp === 'oil') mapped.act1_lamp = 'shelter';
  else if (lamp === 'cloth') mapped.act1_lamp = 'open_road';

  if (bell === 'copies') mapped.act2_bell = 'private_copies';
  else if (bell === 'publish') mapped.act2_bell = 'post_names';

  if (salt === 'return') mapped.act3_name = 'keep_well';
  else if (salt === 'copy') mapped.act3_name = 'burn_deed';

  if (hinges === 'share') mapped.act4_anvil = 'forge_axles';
  else if (hinges === 'watch') mapped.act4_anvil = 'old_ring_edge';
  else if (order === 'signal') mapped.act4_anvil = 'forge_axles';
  else if (order === 'inspect') mapped.act4_anvil = 'old_ring_edge';

  if (chair === 'open') mapped.act5_truth = 'stand_together';
  else if (chair === 'stand') mapped.act5_truth = 'sever_hearth';

  return mapped;
}
