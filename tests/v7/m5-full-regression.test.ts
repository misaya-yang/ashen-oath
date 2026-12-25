import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {restoreCampaign} from '../../src/save/migrate';
import {V7_OATH_RULES, computeSharedDawnStatus} from '../../src/data/v7NarrativeCore';
import {activeV7NpcBlessing} from '../../src/domain/letters';
import {computeVowHeat, unlockedBranchRewards} from '../../src/data/v7Endgame';

describe('V7-M5 Full Release Regression & Budget Audit', () => {
  it('cold-migrates v1 legacy, V5 chronicle+modifiers, and frozen V6-M3 active run without data loss or contamination', () => {
    // 1. Minimal v1 legacy save
    const v1 = {
      version: 1,
      classId: 'swordsman',
      level: 8,
      runes: 900,
      kills: 40,
      defeated: ['rootwarden'],
      clears: {rootcourt: 1},
      flags: {prologueRescued: true},
    };
    const r1 = restoreCampaign(null, v1)!;
    expect(r1.version).toBe(2);
    expect(r1.level).toBe(8);
    expect(r1.defeated).toContain('rootwarden');
    expect(r1.seenBeats).toContain('boss_open_rootwarden');

    // 2. V5 save with chronicle choices & legacy delveModifiers
    const seed = Campaign.newGame('mage', 'standard', null).state;
    const v5 = {
      ...structuredClone(seed),
      revision: 12,
      level: 22,
      runes: 3200,
      delveModifiers: ['iron_husk', 'frail_vessel'],
      flags: {
        chronicle_third_wick: 'oil',
        chronicle_witness_roll: 'copies',
        merchantFriend: true,
        promisedDawn: true,
      },
      defeated: ['rootwarden', 'bellsaint', 'tidalwidow'],
      clears: {rootcourt: 1, belltower: 1, tidalwell: 1},
    };
    const r5 = restoreCampaign(v5, null)!;
    expect(r5.v7Oaths?.act1_lamp).toBeDefined();
    expect(r5.v7Oaths?.act2_bell).toBeDefined();
    expect(r5.flags.merchantFriend).toBe(true);
    expect(r5.flags.promisedDawn).toBe(true);
    expect(computeVowHeat(r5.ashenVows)).toBe(3); // fortified_ranks (2) + scarce_flasks (1)

    // 3. Frozen V6-M3 in-progress run stays isolated from V7 arena/vows via departure flags
    const frozenV6Raw = readFileSync(new URL('../../design/playtest/v6/M3/rootwarden-earned.json', import.meta.url), 'utf8');
    const r6 = restoreCampaign(JSON.parse(frozenV6Raw), null)!;
    expect(r6.run?.v7Arena).toBeUndefined();
    expect(r6.run?.ashenVows).toBeUndefined();
    expect(r6.run?.vowHeat).toBeUndefined();
    expect(r6.run?.bossRemix).toBeUndefined();
  });

  it('connects full M1->M5 chain end-to-end (5 Oaths -> Bond Blessing -> Keystone -> High Heat -> Shared Dawn)', () => {
    const c = Campaign.newGame('swordsman', 'standard', null);
    c.state.level = 25;
    c.state.defeated = ['rootwarden', 'bellsaint', 'tidalwidow', 'frostking', 'sunbeast', 'ringless'];
    c.state.clears = {rootcourt: 1, belltower: 1, tidalwell: 1, bonepass: 1, sunworks: 1, hollowthrone: 1};
    c.state.quests = {q1: 'complete', q2: 'complete', q3: 'complete', q4: 'complete', q5: 'complete', q6: 'complete'};

    // M1: 5 Oath dilemmas via Campaign.resolveV7Oath + M2 bonds/trials for Shared Dawn unlock
    c.state.npcBonds = {
      keeper: {stage: 4, giftCount: 3},
      smith: {stage: 4, giftCount: 3},
      mentor: {stage: 4, giftCount: 3},
      wanderer: {stage: 4, giftCount: 3},
      xiaohe: {stage: 4, giftCount: 3},
    };
    c.state.flags.seventhLampHome = true;
    c.state.flags.bellRollFiled = true;
    for (const [actId, rule] of Object.entries(V7_OATH_RULES)) {
      const choice = actId === 'act5_truth' ? 'shared_dawn_spark' : Object.keys(rule.choices)[0];
      expect(c.resolveV7Oath(actId as keyof typeof V7_OATH_RULES, choice)).toBe(true);
    }

    // M2: Core NPC bond Lv5 single-slot blessing
    c.state.flags.carrier = 'smith';
    c.state.flags.carrierTown = 'sanctuary';
    expect(activeV7NpcBlessing(c.state)).toBe('smith');

    // M4: Keystone Rune
    expect(c.setKeystoneRune('swordsman', 'swordsman_ks_shadow_return')).toBe(true);
    expect(c.getLoadout().keystoneId).toBe('swordsman_ks_shadow_return');

    // M5: High Heat clear unlocks all 10 branch completions + Shared Dawn while keeping rekindle/break intact
    c.state.vowBestHeat = 12;
    expect(unlockedBranchRewards(c.state)).toHaveLength(10);
    const dawn = computeSharedDawnStatus(c.state);
    expect(dawn.unlocked).toBe(true);
    expect(c.chooseEnding('shared_dawn')).toBe(true);
    expect(c.state.ending).toBe('shared_dawn');
  });

  it('enforces V7 cumulative new WebP media budget <= 4.0 MB and manifest registration', () => {
    const v7Dir = join(process.cwd(), 'assets', 'v7');
    const files = readdirSync(v7Dir).filter(f => f.endsWith('.webp'));
    expect(files.length).toBeGreaterThanOrEqual(20);
    const totalBytes = files.reduce((sum, f) => sum + statSync(join(v7Dir, f)).size, 0);
    // Strict PRD guardrail: <= 4.0 MB (4,194,304 bytes)
    expect(totalBytes).toBeLessThanOrEqual(4 * 1024 * 1024);

    const manifestText = readFileSync(join(process.cwd(), 'assets', 'manifest-v2.json'), 'utf8');
    for (const f of files) {
      expect(manifestText).toContain('"assets/v7/' + f + '"');
    }
  });
});
