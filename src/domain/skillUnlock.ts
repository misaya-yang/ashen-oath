import {PROLOGUE_DUNGEON_ID} from '../data/prologue';
import type {CampaignState} from '../domain/types';

export type SkillUnlockStage = 'prologue' | 'act1' | 'full';

export interface SkillUnlockProfile {
  readonly stage: SkillUnlockStage;
  /** Number of primary active skill slots shown (3 = U/I/O, 4 = U/I/O/P). */
  readonly primarySlots: 3 | 4;
  readonly awakeningUnlocked: boolean;
  readonly auxiliaryUnlocked: boolean;
  readonly freeArtUnlocked: boolean;
  readonly parryHintShown: boolean;
  readonly badgeText: string | null;
}

const FULL_PROFILE: SkillUnlockProfile = {
  stage: 'full',
  primarySlots: 4,
  awakeningUnlocked: true,
  auxiliaryUnlocked: true,
  freeArtUnlocked: true,
  parryHintShown: true,
  badgeText: null,
};

const PROLOGUE_PROFILE: SkillUnlockProfile = {
  stage: 'prologue',
  primarySlots: 3,
  awakeningUnlocked: false,
  auxiliaryUnlocked: false,
  freeArtUnlocked: false,
  parryHintShown: false,
  badgeText: '序章 · 先练 3 招核心技，入守火庭解锁第 4 技与觉醒',
};

const ACT1_PROFILE: SkillUnlockProfile = {
  stage: 'act1',
  primarySlots: 4,
  awakeningUnlocked: true,
  auxiliaryUnlocked: false,
  freeArtUnlocked: false,
  parryHintShown: true,
  badgeText: '第一幕 · 击败赫尔或达 4 级解锁副栏招式（1–4 / Y）',
};

export function skillUnlockProfile(
  state: CampaignState | null | undefined,
  training = false,
): SkillUnlockProfile {
  if (!state || training || state.run?.delve) return FULL_PROFILE;
  if (state.run?.dungeon === PROLOGUE_DUNGEON_ID) return PROLOGUE_PROFILE;
  const path = state.profession ?? state.classId;
  const progressed =
    state.defeated.length > 0 ||
    Object.values(state.clears).some(n => n > 0) ||
    state.level >= 4 ||
    !!state.skillPages?.[path]?.slots.some(Boolean) ||
    !!state.numberPins?.[path]?.some(Boolean);
  return progressed ? FULL_PROFILE : ACT1_PROFILE;
}

export function isSkillSlotUnlocked(
  stage: SkillUnlockStage | undefined,
  slot: number | null,
  auxiliaryStart = 5,
  reserveStart = 8,
  signatureSlot = 20,
  freeSlot = 21,
): boolean {
  if (!stage || stage === 'full' || slot === null) return true;
  if (stage === 'prologue') return slot >= 0 && slot < 3;
  // Act 1 unlocks U/I/O/P/G (slots 0..4) and any custom reserve pages, keeping 1-4 & Y gated.
  if (slot === signatureSlot || slot === freeSlot) return false;
  if (slot >= auxiliaryStart && slot < reserveStart) return false;
  return true;
}
