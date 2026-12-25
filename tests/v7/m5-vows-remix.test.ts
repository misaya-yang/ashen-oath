import {describe, expect, it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {restoreCampaign} from '../../src/save/migrate';
import {content} from '../../src/data/content';
import {
  ASHEN_VOWS,
  BOSS_REMIX_TABLE,
  LEGACY_MODIFIER_TO_VOW,
  MAX_VOW_HEAT,
  OATH_BRANCH_ECHOES,
  TRUE_AETHER_ECHO_CYCLE,
  VOW_HEAT_MILESTONES,
  bossRemixFor,
  computeVowHeat,
  isTrueAetherUnlocked,
  unlockedBranchRewards,
  vowRank,
} from '../../src/data/v7Endgame';
import {delveDungeon, newDelve} from '../../src/data/delves';
import {boonOffers} from '../../src/data/vaultBoons';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT} from '../../src/shared/types';
import type {EnemyDefinition, EnemySpawn} from '../../src/shared/types';

function makeEnemy(id: string, overrides: Partial<EnemyDefinition> = {}, x = 420): EnemySpawn {
  return {
    id,
    pack: 0,
    x,
    y: 445,
    definition: {
      id: overrides.id ?? 'test_foe',
      name: overrides.name ?? '试炼敌兵',
      visualId: 'skeleton',
      tier: overrides.tier ?? 'grunt',
      kind: 'melee',
      hp: 500,
      poise: 100,
      damage: 25,
      speed: 140,
      xp: 10,
      reward: 10,
      moves: [],
      ...overrides,
    },
  };
}

describe('V7-M5 Ashen Vows (0–20 Heat), Boss Remix & True Aether', () => {
  it('defines 10 modular vows summing to 20 Heat and toggles cleanly in town only', () => {
    expect(ASHEN_VOWS).toHaveLength(10);
    expect(MAX_VOW_HEAT).toBe(20);
    const c = Campaign.newGame('swordsman', 'standard', null);
    expect(c.vowHeat()).toBe(0);

    // Cycle scarce_flasks 0 -> 1 -> 2 -> 0
    expect(c.toggleAshenVow('scarce_flasks')).toBe(true);
    expect(vowRank(c.ashenVows(), 'scarce_flasks')).toBe(1);
    expect(c.vowHeat()).toBe(1);
    expect(c.toggleAshenVow('scarce_flasks')).toBe(true);
    expect(vowRank(c.ashenVows(), 'scarce_flasks')).toBe(2);
    expect(c.vowHeat()).toBe(2);
    expect(c.toggleAshenVow('scarce_flasks')).toBe(true);
    expect(vowRank(c.ashenVows(), 'scarce_flasks')).toBe(0);
    expect(c.vowHeat()).toBe(0);

    // Max out all 10 vows -> exact 20 Heat
    for (const v of ASHEN_VOWS) {
      expect(c.setAshenVow(v.id, v.maxRank)).toBe(true);
    }
    expect(c.vowHeat()).toBe(20);

    // Cannot change vows mid-dungeon
    c.state.level = 25;
    expect(c.enterDelve('dungeon', 'standard')).toBe(true);
    expect(c.toggleAshenVow('boss_remix')).toBe(false);
    expect(c.clearAshenVows()).toBe(false);
    expect(c.state.run?.vowHeat).toBe(20);
    expect(c.state.run?.bossRemix).toBe(true);
  });

  it('losslessly migrates legacy DELVE_MODIFIERS into Ashen Vows without losing legacy field', () => {
    const c = Campaign.newGame('mage', 'standard', null);
    const raw = {
      ...structuredClone(c.state),
      delveModifiers: ['iron_husk', 'blood_edge', 'haste_oath'],
    };
    const restored = restoreCampaign(raw, null)!;
    expect(restored.delveModifiers).toEqual(['iron_husk', 'blood_edge', 'haste_oath']);
    expect(restored.ashenVows).toEqual({
      [LEGACY_MODIFIER_TO_VOW.iron_husk]: 1,
      [LEGACY_MODIFIER_TO_VOW.blood_edge]: 1,
      [LEGACY_MODIFIER_TO_VOW.haste_oath]: 1,
    });
    expect(computeVowHeat(restored.ashenVows)).toBe(6);
  });

  it('enforces vow gameplay hooks: scarce_flasks, lingering_seal, fortified_ranks, elite_escalation, narrow_boon, guaranteed_abyss, ashen_timer', () => {
    const c = Campaign.newGame('swordsman', 'standard', null);
    c.state.level = 25;
    c.state.maxFlasks = 5;
    c.setAshenVow('scarce_flasks', 2);
    c.setAshenVow('narrow_boon', 1);
    c.setAshenVow('guaranteed_abyss', 1);
    c.setAshenVow('fortified_ranks', 1);
    c.setAshenVow('elite_escalation', 1);
    c.setAshenVow('lingering_seal', 1);
    c.setAshenVow('ashen_timer', 1);

    // guaranteed_abyss forces an Abyss Pillar room across seeds
    for (let seed = 1; seed <= 8; seed++) {
      const dungeon = delveDungeon(newDelve('dungeon', seed), 'sanctuary', 'standard', c.ashenVows());
      expect(dungeon.rooms.some(r => r.objects?.some(o => o.id.endsWith('-abyss')))).toBe(true);
    }

    expect(c.enterDelve('dungeon', 'standard')).toBe(true);
    // scarce_flasks rank 2 cuts 5 -> 3 flasks
    expect(c.getLoadout().maxFlasks).toBe(3);
    // narrow_boon shrinks boon offers from 3 -> 2
    expect(boonOffers(c.state.run!)).toHaveLength(2);

    // Live CombatSystem vow hooks
    const sim = new CombatSystem({
      player: c.getLoadout(),
      width: 1280,
      difficulty: 'standard',
      seed: 7,
      ashenVows: c.state.run!.ashenVows,
      vowHeat: c.state.run!.vowHeat,
      enemies: [
        makeEnemy('e1', {hp: 800, poise: 100}),
        makeEnemy('e2', {hp: 400, poise: 100, kind: 'shield'}, 520),
      ],
    });
    // elite_escalation promoted highest-HP enemy into patrolling core elite
    expect(sim.enemies[0].elite).toBe(true);
    expect(sim.enemies[0].routRole).toBe('core');
    expect(sim.enemies[0].name).toContain('巡界');
    // fortified_ranks raised shielded enemy poise +18%
    expect(sim.enemies[1].maxPoise).toBe(118);
    // statusBadges reflects vow heat cleanly (<= 4)
    expect(sim.snapshot.statusBadges?.some(b => b.id === 'vow:heat')).toBe(true);

    // scarce_flasks heals +6% maxHp on poise break
    sim.player.hp = Math.round(sim.player.maxHp * 0.5);
    const hpBefore = sim.player.hp;
    sim.enemies[0].poise = 10;
    sim.hit(sim.enemies[0], {attacker: sim.player, move: 'test_break', amount: 40, poise: 40, dir: 1, element: 'sword', heavy: true});
    expect(sim.player.hp).toBeGreaterThan(hpBefore);

    // lingering_seal applies 5s vowSeal on unparryable hit
    sim.hit(sim.player, {attacker: sim.enemies[0], move: 'danger_hit', amount: 20, poise: 0, dir: -1, element: 'fire', parryable: false});
    expect(sim.player.statuses.vowSeal).toBeCloseTo(5, 1);

    // ashen_timer activates after 45s
    for (let i = 0; i < 60 * 46; i++) sim.update(1 / 60, EMPTY_INPUT);
    expect(sim.snapshot.ashenTimer?.active).toBe(true);
    expect(sim.snapshot.ashenTimer?.inset).toBeGreaterThan(0);
    sim.dispose();
  });

  it('covers all 15 remixed bosses and drives Phase-2 Boss Remix + True Aether 5-Oath Echo cycle', () => {
    expect(Object.keys(BOSS_REMIX_TABLE)).toHaveLength(15);
    const storyBosses = ['rootwarden', 'bellsaint', 'tidalwidow', 'frostking', 'sunbeast', 'ringless'];
    const vaultBosses = ['warden', 'twins', 'kilnlord'];
    const marshals = ['frontier_night07', 'frontier_night17', 'frontier_night27', 'frontier_night37', 'frontier_night47', 'frontier_night57'];
    for (const id of [...storyBosses, ...vaultBosses, ...marshals]) {
      expect(bossRemixFor(id, true)).toBeDefined();
      expect(bossRemixFor(id, false)).toBeUndefined();
    }

    // Unlock True Aether via 4 region echoes OR boss_remix vow
    const c = Campaign.newGame('swordsman', 'standard', null);
    expect(isTrueAetherUnlocked(c.state)).toBe(false);
    c.state.seenBeats = ['echo:ashwood:0', 'echo:bellcrypt:0', 'echo:drowned:0', 'echo:frostbone:0'];
    expect(isTrueAetherUnlocked(c.state)).toBe(true);

    // Live Phase-2 True Aether Dual-Oath Echo cycle
    const ringlessDef = content.bosses.ringless;
    const sim = new CombatSystem({
      player: c.getLoadout(),
      width: 1280,
      difficulty: 'standard',
      seed: 7,
      bossRemix: true,
      trueAether: true,
      enemies: [{id: 'chief/chief', pack: 0, x: 700, y: 445, definition: {...ringlessDef, moves: []}}],
    });
    expect(sim.enemies[0].name).toBe('未冠真形·埃瑟（双誓回响）');
    expect(sim.snapshot.bossRemixTitle).toBe('未冠真形·埃瑟（双誓回响）');

    // Enter Phase 2 -> triggers boss-remix + first echo, then cycles after 14s
    sim.enemies[0].phase = 2;
    sim.player.invulnerable = 20;
    sim.update(1 / 60, EMPTY_INPUT);
    const ev1 = sim.drainEvents();
    expect(ev1.some(e => e.kind === 'boss-remix')).toBe(true);
    expect(ev1.some(e => e.kind === 'true-aether-echo')).toBe(true);
    expect(sim.snapshot.trueAetherEcho?.id).toBe(TRUE_AETHER_ECHO_CYCLE[0].id);

    for (let i = 0; i < 60 * 15; i++) {
      sim.player.invulnerable = 20;
      sim.update(1 / 60, EMPTY_INPUT);
    }
    expect(sim.snapshot.trueAetherEcho?.id).toBe(TRUE_AETHER_ECHO_CYCLE[1].id);
    sim.dispose();
  });

  it('pays 4/8/12/16 Heat milestones idempotently and unlocks all 10 other-branch oath rewards at >=12 Heat', () => {
    const c = Campaign.newGame('swordsman', 'standard', null);
    c.state.level = 25;
    c.state.clears = {rootcourt: 1, belltower: 1, tidalwell: 1, bonepass: 1, sunworks: 1};
    c.state.defeated = ['rootwarden', 'bellsaint', 'tidalwidow', 'frostking', 'sunbeast'];
    c.state.quests = {q1: 'complete', q2: 'complete', q3: 'complete', q4: 'complete', q5: 'complete', q6: 'active'};
    c.state.v7Oaths = {act1_lamp: 'shelter', act2_bell: 'post_names'};
    expect(unlockedBranchRewards(c.state)).toHaveLength(2);

    // Enable 16 Heat (including boss_remix)
    for (const id of ['boss_remix', 'volatile_grounds', 'elite_escalation', 'guaranteed_abyss', 'ashen_timer', 'relentless_cadence', 'fortified_ranks', 'narrow_boon'] as const) {
      c.setAshenVow(id, 1);
    }
    expect(c.vowHeat()).toBe(16);

    expect(c.enterDungeon('hollowthrone', 'standard')).toBe(true);
    expect(c.state.run?.trueAether).toBe(true);
    // Clear final boss room & settle victory
    const run = c.state.run!;
    run.room = 'chief';
    const chiefSpawn = c.spawns();
    for (const s of chiefSpawn) run.slain['chief'] = [...(run.slain['chief'] ?? []), s.id];
    const res = c.finishRun('victory');
    expect(res?.reason).toBe('victory');

    // All 4 Heat milestones claimed, mythicLockStones awarded, True Aether cleared, title unlocked, all 10 branches unlocked
    for (const m of VOW_HEAT_MILESTONES) {
      expect(c.state.claims[m.id]).toBe(true);
    }
    expect(c.state.vowBestHeat).toBe(16);
    expect(c.state.trueAetherCleared).toBe(true);
    expect(c.state.mythicLockStones).toBe(7); // 0 + 2 + 2 + 3
    expect(c.unlockedTitles().some(t => t.id === 'ashen_sovereign')).toBe(true);
    expect(unlockedBranchRewards(c.state)).toHaveLength(OATH_BRANCH_ECHOES.length);
    expect(c.state.telemetry?.vowHeat).toBe(16);
  });
});
