import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {describe, expect, it} from 'vitest';
import {content} from '../../src/data/content';
import {stanceTally} from '../../src/data/townLife';
import {
  CHAPTER_TITLE_CARDS,
  CORE_PORTRAIT_IDS,
  CORE_TOWN_NPC_IDS,
  DEAD_LEGACY_BRANCH_FLAGS,
  STORY_BOSS_IDS,
  V7_ENDINGS,
  V7_OATHS,
  V7_OATH_ACT_IDS,
  bossColdOpen,
  bossFinalBreath,
  chapterCardForDungeon,
  isCorePortrait,
  npcStorySceneFor,
  pendingTownStoryScene,
  v7BossPortrait,
  v7EndingArt,
  v7EpilogueCards,
  v7ExpressionSheet,
  type StoryScene,
} from '../../src/data/v7Narrative';
import {Campaign} from '../../src/domain/Campaign';
import {freshState} from '../../src/domain/progression';
import {restoreCampaign} from '../../src/save/migrate';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    map,
  };
}

function loadFixture(name: string): unknown {
  return JSON.parse(readFileSync(new URL('../v2/fixtures/' + name + '.raw.json', import.meta.url), 'utf8'));
}

function assertSceneRhythm(scene: StoryScene | null, label: string) {
  expect(scene, label + ' should exist').not.toBeNull();
  const s = scene!;
  expect(s.id.length).toBeGreaterThan(0);
  expect(s.beats.length, `${label} (${s.id}) beat count`).toBeGreaterThanOrEqual(4);
  expect(s.beats.length, `${label} (${s.id}) beat count`).toBeLessThanOrEqual(6);
  for (const [idx, beat] of s.beats.entries()) {
    expect(beat.text.trim().length, `${label} beat #${idx} non-empty`).toBeGreaterThan(0);
    expect(beat.text.length, `${label} beat #${idx} <= 45 chars: "${beat.text}"`).toBeLessThanOrEqual(45);
    expect(['neutral', 'warm', 'grim', 'sorrow']).toContain(beat.expression);
    expect(['left', 'right']).toContain(beat.side);
  }
}

describe('V7-M1 narrative contracts & pacing', () => {
  it('defines all 6 chapter title cards aligned with world dungeons and rejects non-story dungeons', () => {
    expect(CHAPTER_TITLE_CARDS).toHaveLength(6);
    for (const card of CHAPTER_TITLE_CARDS) {
      expect(content.dungeons[card.dungeonId]).toBeDefined();
      expect(content.regions[card.regionId]).toBeDefined();
      expect(chapterCardForDungeon(card.dungeonId)).toEqual(card);
    }
    expect(chapterCardForDungeon('sevenbridge')).toBeNull();
    expect(chapterCardForDungeon('vault')).toBeNull();
    expect(chapterCardForDungeon('prologue_ambush')).toBeNull();
  });

  it('exposes exact asset helpers and filters only the 8 dead legacy branch flags', () => {
    expect(CORE_PORTRAIT_IDS).toEqual(['keeper', 'smith', 'mentor', 'wanderer', 'xiaohe', 'aether']);
    expect(isCorePortrait('keeper')).toBe(true);
    expect(isCorePortrait('aether')).toBe(true);
    expect(isCorePortrait('merchant')).toBe(false);
    expect(v7ExpressionSheet('keeper')).toBe('assets/v7/expr-keeper.webp');
    expect(v7EndingArt('shared_dawn')).toBe('assets/v7/ending-shared_dawn.webp');
    for (const id of CORE_PORTRAIT_IDS) {
      expect(existsSync(resolve(process.cwd(), v7ExpressionSheet(id))), id + ' expr sheet').toBe(true);
    }
    for (const bossId of STORY_BOSS_IDS) {
      const p = v7BossPortrait(bossId);
      expect(p).toBe('assets/v7/boss-' + bossId + '.webp');
      expect(existsSync(resolve(process.cwd(), p!)), bossId + ' boss portrait').toBe(true);
    }
    for (const endId of ['rekindle', 'break', 'shared_dawn'] as const) {
      expect(existsSync(resolve(process.cwd(), v7EndingArt(endId))), endId + ' ending art').toBe(true);
    }
    expect(v7BossPortrait('toll_sawyer')).toBeNull();
    expect(DEAD_LEGACY_BRANCH_FLAGS).toHaveLength(8);
    expect(DEAD_LEGACY_BRANCH_FLAGS).not.toContain('merchantFriend');
    expect(DEAD_LEGACY_BRANCH_FLAGS).not.toContain('promisedDawn');
  });

  it('keeps every boss cold open, final breath, town dilemma, and NPC intro beat <= 45 chars with reactive variants', () => {
    const base = freshState('swordsman', 'standard');

    // Default + reactive variants for all 6 story bosses
    for (const bossId of STORY_BOSS_IDS) {
      assertSceneRhythm(bossColdOpen(bossId, base), `coldOpen default ${bossId}`);
      assertSceneRhythm(bossFinalBreath(bossId, base), `finalBreath ${bossId}`);
    }
    expect(bossColdOpen('not_a_boss', base)).toBeNull();
    expect(bossFinalBreath('not_a_boss', base)).toBeNull();

    // Act 1 Final Breath must contain Aether's West Bridge half-brick cold twist
    const act1Breath = bossFinalBreath('rootwarden', base)!;
    expect(act1Breath.beats.some(b => b.speakerId === 'aether' && b.text.includes('桥砖'))).toBe(true);

    // Act 2 Bell Saint reacts to original bell roll
    const withRoll = {...base, flags: {...base.flags, bellRollFiled: true}};
    const bellDefault = bossColdOpen('bellsaint', base)!;
    const bellRoll = bossColdOpen('bellsaint', withRoll)!;
    assertSceneRhythm(bellRoll, 'coldOpen bellsaint bellRoll');
    expect(bellRoll.beats.map(b => b.text)).not.toEqual(bellDefault.beats.map(b => b.text));
    expect(bellRoll.beats.some(b => b.text.includes('第十三响原页'))).toBe(true);

    // Act 3 Mia reacts to Alan's burnt-bread wood plaque clue
    const withAlan = {...base, npcBonds: {wanderer: {stage: 2}}};
    const miaDefault = bossColdOpen('tidalwidow', base)!;
    const miaAlan = bossColdOpen('tidalwidow', withAlan)!;
    assertSceneRhythm(miaAlan, 'coldOpen tidalwidow alan');
    expect(miaAlan.beats.map(b => b.text)).not.toEqual(miaDefault.beats.map(b => b.text));
    expect(miaAlan.beats.some(b => b.text.includes('麦饼'))).toBe(true);

    // Act 4 Rod reacts to Guardian (磐岳) as hero or assist partner
    const withPanyue = {...base, assistJob: 'guardian' as const};
    const rodDefault = bossColdOpen('frostking', base)!;
    const rodPanyue = bossColdOpen('frostking', withPanyue)!;
    assertSceneRhythm(rodPanyue, 'coldOpen frostking panyue');
    expect(rodPanyue.beats.map(b => b.text)).not.toEqual(rodDefault.beats.map(b => b.text));
    expect(rodPanyue.beats.some(b => b.text.includes('磐岳'))).toBe(true);

    // Act 5 Sola reacts to Thorne's shared-anvil oath (停炉钟)
    const withSmith = {...base, v7Oaths: {act4_anvil: 'forge_axles'}};
    const solaDefault = bossColdOpen('sunbeast', base)!;
    const solaSmith = bossColdOpen('sunbeast', withSmith)!;
    assertSceneRhythm(solaSmith, 'coldOpen sunbeast smith');
    expect(solaSmith.beats.some(b => b.speakerId === 'smith' && b.text.includes('停炉钟'))).toBe(true);
    expect(solaDefault.beats.some(b => b.speakerId === 'smith')).toBe(false);

    // Act 6 Aether reacts to prior oaths & proofs
    const aetherProofs = bossColdOpen('ringless', {
      ...base,
      flags: {seventhLampHome: true, bellRollFiled: true},
      v7Oaths: {act5_truth: 'shared_dawn_spark'},
    })!;
    const aetherSever = bossColdOpen('ringless', {
      ...base,
      v7Oaths: {act1_lamp: 'open_road', act2_bell: 'post_names', act5_truth: 'sever_hearth'},
    })!;
    assertSceneRhythm(aetherProofs, 'coldOpen ringless proofs');
    assertSceneRhythm(aetherSever, 'coldOpen ringless sever');
    expect(aetherProofs.beats[1].text).not.toBe(aetherSever.beats[1].text);
    expect(aetherProofs.beats[2].text).toContain('不止我一个人');

    // All 5 core NPC intro scenes
    for (const npcId of CORE_TOWN_NPC_IDS) {
      assertSceneRhythm(npcStorySceneFor(npcId, base), `npc intro ${npcId}`);
    }
    expect(npcStorySceneFor('merchant', base)).toBeNull();

    // All 5 town Oath Dilemma scenes
    const townTriggers = [
      {town: 'sanctuary', boss: 'rootwarden', act: 'act1_lamp'},
      {town: 'greyharbor', boss: 'bellsaint', act: 'act2_bell'},
      {town: 'moonquay', boss: 'tidalwidow', act: 'act3_name'},
      {town: 'frostwatch', boss: 'frostking', act: 'act4_anvil'},
      {town: 'sanctuary', boss: 'sunbeast', act: 'act5_truth'},
    ] as const;
    for (const t of townTriggers) {
      const st = {...base, town: t.town, defeated: [t.boss]};
      const scene = pendingTownStoryScene(st);
      assertSceneRhythm(scene, `pending town ${t.act}`);
      const lastBeat = scene!.beats.at(-1)!;
      expect(lastBeat.choices?.length).toBeGreaterThanOrEqual(2);
      expect(lastBeat.choices?.every(ch => ch.oathAct === t.act)).toBe(true);
    }

    // Act 5 spark upgrade scene via Keeper when prereqs later completed
    const sparkReadyState = {
      ...base,
      defeated: ['sunbeast'],
      flags: {seventhLampHome: true, bellRollFiled: true},
      npcBonds: {keeper: {stage: 4}, smith: {stage: 4}},
      v7Oaths: {act5_truth: 'stand_together'},
    };
    const sparkScene = npcStorySceneFor('keeper', sparkReadyState);
    assertSceneRhythm(sparkScene, 'act5 spark upgrade');
    expect(sparkScene!.beats.at(-1)?.choices?.[0].id).toBe('shared_dawn_spark');
  });
});

describe('V7-M1 Campaign state machine: seenBeats, oaths & shared_dawn', () => {
  it('persists seenBeats and prevents replay interruptions once marked', () => {
    const store = memoryStorage();
    const c = Campaign.newGame('swordsman', 'standard', store);
    c.state.defeated = ['rootwarden'];

    const townScene = pendingTownStoryScene(c.state);
    expect(townScene?.id).toBe('town_act1_lamp');
    expect(c.hasSeenBeat('town_act1_lamp')).toBe(false);

    c.markBeatSeen('town_act1_lamp');
    expect(c.hasSeenBeat('town_act1_lamp')).toBe(true);
    const revAfterFirst = c.state.revision;
    c.markBeatSeen('town_act1_lamp'); // idempotent no-op
    expect(c.state.revision).toBe(revAfterFirst);

    const reloaded = Campaign.load(store)!;
    expect(reloaded.hasSeenBeat('town_act1_lamp')).toBe(true);
    expect(pendingTownStoryScene(reloaded.state)).toBeNull();

    const keeperIntro = npcStorySceneFor('keeper', reloaded.state);
    expect(keeperIntro?.id).toBe('town_act1_lamp'); // unresolved oath still accessible on NPC talk
    expect(reloaded.resolveV7Oath('act1_lamp', 'open_road')).toBe(true);
    expect(npcStorySceneFor('keeper', reloaded.state)?.id).toBe('npc_intro_keeper');
    reloaded.markBeatSeen('npc_intro_keeper');
    expect(npcStorySceneFor('keeper', reloaded.state)).toBeNull();
  });

  it('resolves V7 oaths idempotently, updates compatible stanceTally flags without clobbering legacy ones', () => {
    const store = memoryStorage();
    const c = Campaign.newGame('mage', 'standard', store);
    // Pre-existing legacy chronicle flag must NOT be overwritten
    c.state.flags.chronicle_third_wick = 'oil';

    expect(c.resolveV7Oath('act1_lamp', 'open_road')).toBe(true);
    expect(c.resolveV7Oath('act1_lamp', 'shelter')).toBe(false);
    expect(c.state.v7Oaths?.act1_lamp).toBe('open_road');
    expect(c.state.flags.chronicle_third_wick).toBe('oil');
    expect(c.hasSeenBeat(V7_OATHS.act1_lamp.sceneId)).toBe(true);

    expect(c.resolveV7Oath('act2_bell', 'post_names')).toBe(true);
    expect(c.resolveV7Oath('act3_name', 'burn_deed')).toBe(true);
    expect(c.state.flags.chronicle_witness_roll).toBe('publish');
    expect(c.state.flags.chronicle_salt_receipt).toBe('copy');
    expect(c.state.telemetry?.lastOath).toBe('act3_name:burn_deed');
    expect(stanceTally(c.state.flags)).toMatchObject({mercy: 1, sever: 2});

    const reloaded = Campaign.load(store)!;
    expect(reloaded.state.v7Oaths).toEqual({
      act1_lamp: 'open_road',
      act2_bell: 'post_names',
      act3_name: 'burn_deed',
    });
  });

  it('gates shared_dawn cleanly without ever blocking legacy rekindle or break endings', () => {
    // Case A: default completed q1..q6 save missing shared_dawn conditions -> rekindle/break remain 100% open
    const allMainComplete = {
      q1: 'complete',
      q2: 'complete',
      q3: 'complete',
      q4: 'complete',
      q5: 'complete',
      q6: 'complete',
    } as const;
    const c1 = Campaign.newGame('swordsman', 'standard', memoryStorage());
    Object.assign(c1.state.quests, allMainComplete);
    c1.state.defeated = [...STORY_BOSS_IDS];

    const lockedStatus = c1.sharedDawnStatus();
    expect(lockedStatus.unlocked).toBe(false);
    expect(lockedStatus.missing).toHaveLength(4);
    expect(c1.canUnlockSharedDawn()).toBe(false);
    expect(c1.resolveV7Oath('act5_truth', 'shared_dawn_spark')).toBe(false);
    expect(c1.chooseEnding('shared_dawn')).toBe(false);
    expect(c1.chooseEnding('rekindle')).toBe(true);
    expect(c1.state.ending).toBe('rekindle');

    // Case B: unlocking shared_dawn via seventhLampHome + bellRollFiled + 2 core bonds (1 via npcBonds, 1 via legacy affinity) + act5 spark
    const store2 = memoryStorage();
    const c2 = Campaign.newGame('mage', 'standard', store2);
    Object.assign(c2.state.quests, allMainComplete);
    c2.state.defeated = [...STORY_BOSS_IDS];
    c2.state.flags.seventhLampHome = true;
    c2.state.flags.bellRollFiled = true;
    c2.state.npcBonds = {keeper: {stage: 4}};
    c2.state.affinity = {smith: 12, merchant: 18}; // merchant is non-core; smith lv4 counts -> bondCount = 2
    c2.state.assistJob = 'guardian';

    expect(c2.sharedDawnStatus()).toMatchObject({
      unlocked: false,
      seventhLamp: true,
      bellRoll: true,
      bondCount: 2,
      act5Ready: false,
    });
    expect(c2.resolveV7Oath('act4_anvil', 'forge_axles')).toBe(true);
    expect(c2.resolveV7Oath('act5_truth', 'stand_together')).toBe(true);
    expect(c2.resolveV7Oath('act5_truth', 'sever_hearth')).toBe(false);
    // Upgrade to shared_dawn_spark is allowed once prereqs are met and ending not yet chosen
    expect(c2.resolveV7Oath('act5_truth', 'shared_dawn_spark')).toBe(true);
    expect(c2.resolveV7Oath('act5_truth', 'shared_dawn_spark')).toBe(false);
    expect(c2.canUnlockSharedDawn()).toBe(true);
    expect(c2.sharedDawnStatus().missing).toEqual([]);

    expect(c2.chooseEnding('shared_dawn')).toBe(true);
    expect(c2.chooseEnding('break')).toBe(false);
    expect(c2.state.ending).toBe('shared_dawn');
    expect(c2.epilogue().length).toBeGreaterThanOrEqual(V7_ENDINGS.shared_dawn.lines.length);
    expect(c2.chapterDialogue('keeper').greeting).toContain('三十六扇门');

    const cold = Campaign.load(store2)!;
    expect(cold.state.ending).toBe('shared_dawn');
    const cards = v7EpilogueCards(cold.state);
    expect(cards).toHaveLength(7);
    expect(cards.map(card => card.portraitId)).toEqual([
      'keeper', 'smith', 'mentor', 'wanderer', 'xiaohe', 'aether', 'player',
    ]);
    expect(cards.find(card => card.id === 'epilogue_smith')?.text).toContain('三十六对');
    expect(cards.find(card => card.id === 'epilogue_hero')?.role).toContain('磐岳');
  });
});

describe('V7-M1 save migration on frozen v2/v6 fixtures and dirty inputs', () => {
  it('migrates frozen bonepass v2 fixture chronicles into v7Oaths without mutating legacy flags or rewards', () => {
    const raw = loadFixture('earned-mage-bonepass-chief') as Record<string, unknown>;
    const restored = restoreCampaign(raw, null)!;

    expect(restored.version).toBe(2);
    expect(restored.runes).toBe(raw.runes);
    expect(restored.flags.chronicle_third_wick).toBe('cloth');
    expect(restored.flags.chronicle_witness_roll).toBe('publish');
    expect(restored.flags.chronicle_salt_receipt).toBe('return');
    expect(restored.v7Oaths).toEqual({
      act1_lamp: 'open_road',
      act2_bell: 'post_names',
      act3_name: 'keep_well',
    });

    // Already-cleared acts & bosses are seeded into seenBeats so replays cause 0 interruptions
    expect(restored.seenBeats).toContain('chapter_act1');
    expect(restored.seenBeats).toContain('boss_open_rootwarden');
    expect(restored.seenBeats).toContain('boss_breath_rootwarden');
    expect(restored.seenBeats).toContain('boss_breath_tidalwidow');
    expect(restored.seenBeats).toContain('town_act1_lamp');
    expect(restored.seenBeats).not.toContain('boss_open_frostking');

    // Strictly idempotent
    expect(restoreCampaign(JSON.parse(JSON.stringify(restored)), null)).toEqual(restored);
  });

  it('preserves frozen native rekindle/break fixtures and never ambushes ended saves with town scenes', () => {
    for (const [fixture, expectedEnding] of [
      ['cxrp-swordsman-native-ending', 'rekindle'],
      ['cxrp-mage-native-ending', 'break'],
    ] as const) {
      const restored = restoreCampaign(loadFixture(fixture), null)!;
      expect(restored.ending).toBe(expectedEnding);
      expect(pendingTownStoryScene(restored)).toBeNull();
      expect(restoreCampaign(JSON.parse(JSON.stringify(restored)), null)).toEqual(restored);
    }
  });

  it('sanitizes malformed V7 fields safely and preserves shared_dawn ending', () => {
    const cleanBase = freshState('swordsman', 'standard');
    const dirty = {
      ...cleanBase,
      flags: {chronicle_third_wick: 'oil', chronicle_witness_roll: 'publish'},
      ending: 'shared_dawn',
      v7Oaths: {
        act1_lamp: 'open_road', // explicit valid override beats legacy 'oil'
        act2_bell: 'not_a_real_choice', // invalid -> falls back to legacy 'publish' -> 'post_names'
        act99_fake: 'shelter',
      },
      npcBonds: {
        keeper: {stage: 99, route: 'warm', unlockedBlessing: true},
        merchant: {stage: 4}, // non-core -> dropped
        smith: {stage: -3, unlockedBlessing: 'yes'},
      },
      companionTrials: {
        swordsman: 'complete',
        guardian: 'ready',
        paladin: 'bogus_state',
        unknown_class: 'complete',
      },
      seenBeats: ['chapter_act1', 'chapter_act1', 42, '', 'boss_open_rootwarden'],
      telemetry: {
        lastDeathBy: 'rootwarden',
        deathStreak: 1500,
        vowHeat: 99,
        lastBossNoHit: true,
        partnerId: 'invalid_partner',
      },
    };

    const migrated = restoreCampaign(dirty, null)!;
    expect(migrated.ending).toBe('shared_dawn');
    expect(migrated.v7Oaths).toEqual({
      act1_lamp: 'open_road',
      act2_bell: 'post_names',
    });
    expect(migrated.npcBonds).toEqual({
      keeper: {stage: 4, route: 'warm', unlockedBlessing: true},
      smith: {stage: 0},
    });
    expect(migrated.companionTrials).toEqual({
      swordsman: 'complete',
      guardian: 'ready',
    });
    expect(migrated.seenBeats).toEqual(['chapter_act1', 'boss_open_rootwarden']);
    expect(migrated.telemetry).toEqual({
      deathStreak: 999,
      vowHeat: 20,
      lastDeathBy: 'rootwarden',
      lastBossNoHit: true,
    });
    expect(restoreCampaign(JSON.parse(JSON.stringify(migrated)), null)).toEqual(migrated);

    // Invalid ending string is sanitized to null
    const badEnding = restoreCampaign({...cleanBase, ending: 'corrupt_ending'}, null)!;
    expect(badEnding.ending).toBeNull();

    // Explicit empty seenBeats stays empty (not overwritten by legacy seeder)
    const explicitEmptySeen = restoreCampaign({...cleanBase, defeated: ['rootwarden'], seenBeats: []}, null)!;
    expect(explicitEmptySeen.seenBeats).toEqual([]);
  });

  it('keeps V7_OATH_ACT_IDS in strict Act 1..5 order', () => {
    expect(V7_OATH_ACT_IDS).toEqual(['act1_lamp', 'act2_bell', 'act3_name', 'act4_anvil', 'act5_truth']);
  });
});
