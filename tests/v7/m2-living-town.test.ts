import {describe, expect, it} from 'vitest';
import {
  CORE_NPC_BONDS,
  TOWN_DUAL_BANTER,
  V7_NPC_BLESSINGS,
  campfireCompanions,
  normalizeTownId,
  npcGiftReaction,
  pickDualTownBanter,
  pickTelemetryReaction,
  townMemoryFlags,
} from '../../src/data/v7LivingWorld';
import {CORE_TOWN_NPC_IDS} from '../../src/data/v7NarrativeCore';
import {activeBlessing, activeV7NpcBlessing, favorite} from '../../src/domain/letters';
import {freshState} from '../../src/domain/progression';
import {npcMoodBadgeKind} from '../../src/game/scenes/townSpeech';

describe('V7-M2 living town, telemetry reactions, core bonds & 4-town memory', () => {
  it('prioritizes telemetry reactions and deduplicates via seenBeats', () => {
    const s = freshState('swordsman');
    s.telemetry = {
      lastOath: 'act2_bell:post_names',
      deathStreak: 2,
      lastDeathBy: 'bellsaint',
      lastBossId: 'bellsaint',
      lastBossNoHit: true,
      lastBossClutch: true,
      vowHeat: 7,
      partnerId: 'paladin',
    };

    // 1. Highest priority: recent oath choice
    const r1 = pickTelemetryReaction(s, 'mentor');
    expect(r1).not.toBeNull();
    expect(r1!.tag).toBe('oath');
    expect(r1!.id).toBe('tel:oath:mentor:act2_bell:post_names');

    // Mark r1 seen -> should never repeat; next should be deathStreak >= 2
    s.seenBeats = [r1!.id];
    const r2 = pickTelemetryReaction(s, 'mentor');
    expect(r2).not.toBeNull();
    expect(r2!.tag).toBe('streak');
    expect(r2!.id).not.toBe(r1!.id);

    // Mark r2 seen -> next should be specific boss death reaction
    s.seenBeats.push(r2!.id);
    const r3 = pickTelemetryReaction(s, 'mentor');
    expect(r3).not.toBeNull();
    expect(r3!.tag).toBe('death');
    expect(r3!.lines.join('')).toContain('伊瑟尔');

    // Mark r3 seen -> next should be no-hit triumph
    s.seenBeats.push(r3!.id);
    const r4 = pickTelemetryReaction(s, 'mentor');
    expect(r4).not.toBeNull();
    expect(r4!.tag).toBe('nohit');

    // Mark r4 seen -> next should be clutch win
    s.seenBeats.push(r4!.id);
    const r5 = pickTelemetryReaction(s, 'mentor');
    expect(r5).not.toBeNull();
    expect(r5!.tag).toBe('clutch');

    // Mark r5 seen -> next should be high vowHeat >= 6
    s.seenBeats.push(r5!.id);
    const r6 = pickTelemetryReaction(s, 'mentor');
    expect(r6).not.toBeNull();
    expect(r6!.tag).toBe('heat');

    // Mark r6 seen -> next should be partner recognition (paladin)
    s.seenBeats.push(r6!.id);
    const r7 = pickTelemetryReaction(s, 'mentor');
    expect(r7).not.toBeNull();
    expect(r7!.tag).toBe('partner');

    // Mark r7 seen -> next should be active class recognition (swordsman)
    s.seenBeats.push(r7!.id);
    const r8 = pickTelemetryReaction(s, 'mentor');
    expect(r8).not.toBeNull();
    expect(r8!.tag).toBe('class');

    // Mark r8 seen -> exhausted, returns null (never repeats)
    s.seenBeats.push(r8!.id);
    expect(pickTelemetryReaction(s, 'mentor')).toBeNull();
  });

  it('defines all 5 core NPC 4-stage bond arcs and exact Lv5 mechanical blessings', () => {
    for (const id of CORE_TOWN_NPC_IDS) {
      const bond = CORE_NPC_BONDS[id];
      expect(bond).toBeDefined();
      expect(bond.stages).toHaveLength(4);
      bond.stages.forEach((st, idx) => {
        expect(st.stage).toBe(idx + 1);
        expect(st.title.length).toBeGreaterThan(0);
        expect(st.summary.length).toBeGreaterThan(0);
        expect(st.hint.length).toBeGreaterThan(0);
      });
      expect(V7_NPC_BLESSINGS[id]).toEqual(bond.blessing);
    }

    expect(V7_NPC_BLESSINGS.mentor.name).toBe('听风');
    expect(V7_NPC_BLESSINGS.smith.name).toBe('余火淬刃');
    expect(V7_NPC_BLESSINGS.wanderer.name).toBe('记名');
    expect(V7_NPC_BLESSINGS.keeper.name).toBe('长明余温');
    expect(V7_NPC_BLESSINGS.xiaohe.name).toBe('窗灯引路');
  });

  it('enforces 5-choose-1 single-slot mutual exclusion for activeV7NpcBlessing', () => {
    const s = freshState('swordsman');
    // Max out ALL 5 core NPCs at Lv5 affinity (18+ points) and bond stage 4
    s.affinity = {keeper: 20, smith: 20, mentor: 20, wanderer: 20, xiaohe: 20, merchant: 20};
    s.npcBonds = {
      keeper: {stage: 4, unlockedBlessing: true},
      smith: {stage: 4, unlockedBlessing: true},
      mentor: {stage: 4, unlockedBlessing: true},
      wanderer: {stage: 4, unlockedBlessing: true},
      xiaohe: {stage: 4, unlockedBlessing: true},
    };

    // No carrier selected -> null
    expect(activeV7NpcBlessing(s)).toBeNull();

    // Carrying mentor -> ONLY 'mentor' is active
    s.flags.carrier = 'mentor';
    s.flags.carrierTown = 'sanctuary';
    expect(activeV7NpcBlessing(s)).toBe('mentor');

    // Switching carrier to xiaohe -> ONLY 'xiaohe' is active (mutually exclusive)
    s.flags.carrier = 'xiaohe';
    s.flags.carrierTown = 'sanctuary';
    expect(activeV7NpcBlessing(s)).toBe('xiaohe');

    // Non-core NPC carrier -> legacy activeBlessing still works, but activeV7NpcBlessing is null
    s.flags.carrier = 'merchant';
    s.flags.carrierTown = 'sanctuary';
    expect(activeBlessing(s)).toBeDefined();
    expect(activeV7NpcBlessing(s)).toBeNull();

    // Core NPC below Lv5 and bond stage < 4 -> null
    const low = freshState('swordsman');
    low.affinity = {smith: 12}; // Lv4 only
    low.npcBonds = {smith: {stage: 3}};
    low.flags.carrier = 'smith';
    low.flags.carrierTown = 'sanctuary';
    expect(activeBlessing(low)?.level).toBe(4);
    expect(activeV7NpcBlessing(low)).toBeNull();

    // Reaching bond stage 4 unlocks the single-slot blessing even before 18 gift points
    low.npcBonds.smith = {stage: 4};
    expect(activeV7NpcBlessing(low)).toBe('smith');
  });

  it('derives 4-town TownMemory flags purely from campaign state (including drowned/moonquay alias)', () => {
    const s = freshState('swordsman');
    s.flags.seventhLampHome = true;
    s.flags.prologueRescued = true;
    s.v7Oaths = {
      act1_lamp: 'open_road',
      act2_bell: 'post_names',
      act3_name: 'burn_deed',
      act4_anvil: 'forge_axles',
    };
    s.defeated = ['rootwarden', 'bellsaint', 'tidalwidow', 'frostking'];

    const sanc = townMemoryFlags('sanctuary', s);
    expect(sanc.townId).toBe('sanctuary');
    expect(sanc.lampLit).toBe(true);
    expect(sanc.smithAxles).toBe(true);
    expect(sanc.oathStance).not.toBe('unsettled');
    expect(sanc.campPartners).toHaveLength(3);

    const gh = townMemoryFlags('greyharbor', s);
    expect(gh.townId).toBe('greyharbor');
    expect(gh.bellPosted).toBe(true);
    expect(gh.whiteClothStair).toBe(true);

    const drowned = townMemoryFlags('drowned', s);
    const moonquay = townMemoryFlags('moonquay', s);
    expect(normalizeTownId('drowned')).toBe('moonquay');
    expect(drowned).toEqual(moonquay);
    expect(moonquay.saltBurned).toBe(true);
    expect(moonquay.ferryHome).toBe(true);

    const fw = townMemoryFlags('frostwatch', s);
    expect(fw.townId).toBe('frostwatch');
    expect(fw.southBanner).toBe(true);
    expect(fw.openGate).toBe(true);
  });

  it('returns active assistJob plus 2 rotating campfire companions without duplicates', () => {
    const s = freshState('swordsman');
    s.assistJob = 'paladin';
    s.runCounter = 0;

    const first = campfireCompanions(s);
    expect(first).toHaveLength(3);
    expect(first[0]).toBe('paladin');
    expect(new Set(first).size).toBe(3);
    expect(first).not.toContain('swordsman');

    s.runCounter = 2;
    const rotated = campfireCompanions(s);
    expect(rotated).toHaveLength(3);
    expect(rotated[0]).toBe('paladin');
    expect(new Set(rotated).size).toBe(3);
    expect(rotated.slice(1)).not.toEqual(first.slice(1));
  });

  it('provides per-NPC gift reactions, 4-town dual ambient banter, and mood badges', () => {
    for (const id of CORE_TOWN_NPC_IDS) {
      const fav = favorite(id);
      const likedLine = npcGiftReaction(id, fav, true);
      const otherItem = fav === 'ember_vial' ? 'forge_shard' : 'ember_vial';
      const normalLine = npcGiftReaction(id, otherItem, false);
      expect(likedLine.length).toBeGreaterThan(4);
      expect(normalLine.length).toBeGreaterThan(4);
      expect(likedLine).not.toBe(normalLine);
    }

    const s = freshState('swordsman');
    for (const townId of ['sanctuary', 'greyharbor', 'moonquay', 'drowned', 'frostwatch']) {
      const banter = pickDualTownBanter(townId, s, 0);
      expect(banter).not.toBeNull();
      expect(banter!.turns).toHaveLength(2);
      expect(banter!.turns[0].speakerId).not.toBe(banter!.turns[1].speakerId);
      expect(banter!.turns[0].text.length).toBeGreaterThan(2);
      expect(banter!.turns[1].text.length).toBeGreaterThan(2);
    }
    expect(TOWN_DUAL_BANTER.length).toBeGreaterThanOrEqual(12);

    // Mood badge checks
    const badgeState = freshState('swordsman');
    badgeState.telemetry = {deathStreak: 2, vowHeat: 0};
    expect(npcMoodBadgeKind(badgeState, 'keeper')).toBe('reaction');

    badgeState.telemetry = undefined;
    badgeState.npcBonds = {smith: {stage: 4}};
    expect(npcMoodBadgeKind(badgeState, 'smith')).toBe('blessing');

    badgeState.flags.carrier = 'smith';
    badgeState.flags.carrierTown = 'sanctuary';
    expect(npcMoodBadgeKind(badgeState, 'smith')).toBeNull();

    badgeState.npcBonds = {wanderer: {stage: 2}};
    expect(npcMoodBadgeKind(badgeState, 'wanderer')).toBe('bond');
  });
});
