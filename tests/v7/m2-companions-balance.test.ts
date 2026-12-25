import { describe, expect, it } from 'vitest';
import {
  COMPANION_ORDER,
  DUAL_OATH_COOLDOWN,
  V7_COMPANIONS,
  V7_COMPANION_LIST,
  companionBondTier,
  partnerCombatCallout,
} from '../../src/data/v7Companions';
import { company } from '../../src/data/company';
import { content } from '../../src/data/content';
import { Campaign } from '../../src/domain/Campaign';
import { freshState } from '../../src/domain/progression';
import { activeV7NpcBlessing } from '../../src/domain/letters';
import { CombatSystem } from '../../src/game/combat/CombatSystem';
import { wardLimit, grantWard } from '../../src/game/combat/wardDiscipline';
import { EMPTY_INPUT, type EnemyDefinition, type EnemySpawn } from '../../src/shared/types';
import type { SaveStorage } from '../../src/save/storage';

function memoryStorage(): SaveStorage {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
}

function newCampaign() {
  return new Campaign(freshState('swordsman'), memoryStorage());
}

function makeGruntSpawn(id = 'grunt-1', x = 240, y = 453): EnemySpawn {
  const def: EnemyDefinition = {
    id: 'ashbone',
    name: '灰骨卒',
    kind: 'melee',
    visualId: 'ashbone',
    hp: 400,
    damage: 18,
    speed: 120,
    range: 70,
    poise: 80,
    xp: 20,
    reward: 10,
    scale: 1,
    color: '#c8b79f',
    moves: [
      {
        id: 'ashbone-0',
        name: '斩击',
        kind: 'melee',
        windup: 0.3,
        active: 0.12,
        recovery: 0.35,
        cooldown: 1.0,
        damage: 18,
        range: 95,
        depth: 45,
      },
    ],
  };
  return { id, definition: def, x, y, pack: 0 };
}

function makeBossSpawn(bossId: 'tidalwidow' | 'sunbeast'): EnemySpawn {
  const raw = content.bosses[bossId];
  return {
    id: 'chief/chief',
    definition: { ...raw, id: bossId, boss: true },
    x: 420,
    y: 453,
    pack: 0,
    chief: true,
  };
}

describe('V7-M2: 7 Oath Company Companions, Blessings, Telemetry & Boss Breaks', () => {
  it('defines all 7 companions with vows matching company.ts, trials, Tier-2 synergies, Tier-3 Dual Oaths, and callouts', () => {
    expect(COMPANION_ORDER).toHaveLength(7);
    expect(V7_COMPANION_LIST).toHaveLength(7);
    for (const job of COMPANION_ORDER) {
      const def = V7_COMPANIONS[job];
      expect(def.name).toBe(company[job].name);
      expect(def.vow).toBe(company[job].vow);
      expect(def.trialTitle.length).toBeGreaterThan(0);
      expect(content.dungeons[def.trialChapterDungeon]).toBeTruthy();
      expect(def.trialHint.length).toBeGreaterThan(0);
      expect(def.trialCompleteStory.length).toBeGreaterThan(0);
      expect(def.tier2Synergy.name.length).toBeGreaterThan(0);
      expect(def.tier3DualOath.cooldown).toBe(DUAL_OATH_COOLDOWN);
      expect(def.tier3DualOath.cooldown).toBe(45);
      expect(def.tier3DualOath.damageRatio).toBeLessThanOrEqual(2.6);
      expect(partnerCombatCallout('swordsman', job, false).length).toBeGreaterThan(0);
      expect(partnerCombatCallout('swordsman', job, true).length).toBeGreaterThan(0);
    }
  });

  it('tracks companion trials idempotently, derives Tier 1/2/3, and auto-completes matching trial on dungeon clear', () => {
    const c = newCampaign();
    expect(c.companionTrialStatus('swordsman')).toBe('ready');
    expect(c.companionTier('swordsman')).toBe(1);
    expect(c.companionTrialStatus('paladin')).toBe('locked');

    expect(c.completeCompanionTrial('swordsman')).toBe(true);
    expect(c.completeCompanionTrial('swordsman')).toBe(false);
    expect(c.companionTrialStatus('swordsman')).toBe('complete');
    expect(c.companionTier('swordsman')).toBe(2);

    // Completing a second trial promotes completed companions to Tier 3 Dual Oath Link
    expect(c.completeCompanionTrial('mage')).toBe(true);
    expect(c.companionTier('swordsman')).toBe(3);
    expect(companionBondTier(c.snapshot(), 'mage')).toBe(3);

    // Organic auto-completion when clearing rootcourt with paladin/swordsman
    const c2 = newCampaign();
    c2.acceptQuest('q1');
    c2.enterDungeon('rootcourt');
    const st = c2.snapshot();
    const bossRoom = content.dungeons.rootcourt.rooms.find(r => r.chief)!;
    st.run!.room = bossRoom.key;
    st.run!.visited = [bossRoom.key];
    st.run!.slain[bossRoom.key] = [
      ...bossRoom.foes.map((_, i) => `${bossRoom.key}/foe-${i}`),
      'chief/chief',
    ];
    const res = c2.finishRun('victory');
    expect(res?.reason).toBe('victory');
    expect(c2.companionTrialStatus('swordsman')).toBe('complete');
  });

  it('enforces Tier-2 mutual exclusion (only active assistJob & partnerTier >= 2)', () => {
    const c = newCampaign();
    const baseLoadout = c.getLoadout();

    // Mage Tier-2 gives +10% stamina/mana regen when partnerTier >= 2 and assistJob === 'mage'
    const simBase = new CombatSystem({
      player: { ...baseLoadout, assistJob: 'mage', partnerTier: 1 },
      enemies: [makeGruntSpawn()],
      width: 1280,
      difficulty: 'standard',
    });
    const simTier2 = new CombatSystem({
      player: { ...baseLoadout, assistJob: 'mage', partnerTier: 2 },
      enemies: [makeGruntSpawn()],
      width: 1280,
      difficulty: 'standard',
    });
    const simOther = new CombatSystem({
      player: { ...baseLoadout, assistJob: 'guardian', partnerTier: 2 },
      enemies: [makeGruntSpawn()],
      width: 1280,
      difficulty: 'standard',
    });

    for (const sim of [simBase, simTier2, simOther]) {
      sim.snapshot.player.stamina = 10;
      sim.update(0.5, EMPTY_INPUT);
    }
    expect(simTier2.snapshot.player.stamina).toBeGreaterThan(simBase.snapshot.player.stamina);
    expect(simOther.snapshot.player.stamina).toBeCloseTo(simBase.snapshot.player.stamina, 4);
  });

  it('fires Tier-3 Dual Oath Link only when eligible, emits dualOath event payload, and enforces 45s CD', () => {
    const c = newCampaign();
    const loadout = { ...c.getLoadout(), assistJob: 'paladin' as const, partnerTier: 3 as const };
    const sim = new CombatSystem({
      player: loadout,
      enemies: [makeGruntSpawn('grunt-1', 210, 453)],
      width: 1280,
      difficulty: 'standard',
      training: true,
    });
    sim.drainEvents();

    // Without Blood Moon or execution target: normal assist fires (dualOath: false)
    expect(sim.triggerAssist()).toBe(true);
    let assistMsg = sim.drainEvents().find(e => e.type === 'message' && e.kind === 'assist');
    expect(assistMsg?.data).toMatchObject({ partnerJob: 'paladin', bondTier: 3, dualOath: false });
    expect(sim.snapshot.player.cooldowns.dualOath ?? 0).toBe(0);

    // Activate Blood Moon and reset assist CD -> Dual Oath fires with 45s CD!
    sim.trainingCommand('fill-moon');
    sim.snapshot.player.cooldowns.assist = 0;
    sim.drainEvents();
    expect(sim.triggerAssist()).toBe(true);
    assistMsg = sim.drainEvents().find(e => e.type === 'message' && e.kind === 'assist');
    expect(assistMsg?.data).toMatchObject({ partnerJob: 'paladin', bondTier: 3, dualOath: true });
    expect(sim.snapshot.player.cooldowns.dualOath).toBe(45);

    // Resetting assist CD while dualOath CD > 0 must fall back to normal assist (dualOath: false)
    sim.snapshot.player.cooldowns.assist = 0;
    sim.drainEvents();
    expect(sim.triggerAssist()).toBe(true);
    assistMsg = sim.drainEvents().find(e => e.type === 'message' && e.kind === 'assist');
    expect(assistMsg?.data).toMatchObject({ partnerJob: 'paladin', bondTier: 3, dualOath: false });
  });

  it('enforces single-slot 5-choose-1 NPC blessing cap and V6-M5 35% shield ceiling', () => {
    const c = newCampaign();
    // Advance keeper to stage 4 (Lv5 blessing) and carry keeper
    expect(c.advanceNpcBond('keeper', 4)).toBe(true);
    c.snapshot().affinity = { keeper: 30, smith: 30 };
    expect(c.carryWord('keeper')).toBe(true);
    expect(activeV7NpcBlessing(c.snapshot())).toBe('keeper');
    expect(c.getLoadout().npcBlessing).toBe('keeper');

    // Switching carrier to smith replaces keeper (strictly 1 slot, never stacked)
    expect(c.advanceNpcBond('smith', 4)).toBe(true);
    c.snapshot().affinity = { keeper: 30, smith: 30 };
    expect(c.carryWord('smith')).toBe(true);
    expect(activeV7NpcBlessing(c.snapshot())).toBe('smith');
    expect(c.getLoadout().npcBlessing).toBe('smith');

    // Keeper 8% room-start ward must respect the V6-M5 35% shield ceiling even if extra ward is granted
    const keeperLoadout = { ...c.getLoadout(), npcBlessing: 'keeper' as const };
    const sim = new CombatSystem({
      player: keeperLoadout,
      enemies: [makeGruntSpawn()],
      width: 1280,
      difficulty: 'standard',
    });
    const p = sim.snapshot.player;
    expect(p.statuses.ward).toBeGreaterThan(0);
    expect(p.statuses.ward).toBeLessThanOrEqual(wardLimit(p));

    // Attempt to over-stack shield past 35% ceiling
    grantWard(p, Math.round(p.maxHp * 0.5), 6, 'skill');
    expect(p.statuses.ward).toBeLessThanOrEqual(wardLimit(p));
    expect(p.statuses.ward).toBeLessThanOrEqual(Math.round(p.maxHp * 0.35));
  });

  it('records telemetry on death, resets deathStreak on victory, deduplicates reactions, and preserves giftNpc', () => {
    const c = newCampaign();
    c.acceptQuest('q1');
    c.enterDungeon('rootcourt');
    c.recordTelemetry({ lastDeathBy: 'rootwarden' });
    c.finishRun('death');
    expect(c.snapshot().telemetry?.deathStreak).toBe(1);
    expect(c.snapshot().telemetry?.lastDeathBy).toBe('rootwarden');

    // Return to town, re-enter, and win with 0 damage -> deathStreak resets to 0 & lastBossNoHit = true
    c.returnTown();
    c.enterDungeon('rootcourt');
    const st = c.snapshot();
    const bossRoom = content.dungeons.rootcourt.rooms.find(r => r.chief)!;
    st.run!.room = bossRoom.key;
    st.run!.visited = [bossRoom.key];
    st.run!.slain[bossRoom.key] = [
      ...bossRoom.foes.map((_, i) => `${bossRoom.key}/foe-${i}`),
      'chief/chief',
    ];
    st.run!.damageTaken = 0;
    c.finishRun('victory');
    expect(c.snapshot().telemetry?.deathStreak).toBe(0);
    expect(c.snapshot().telemetry?.lastBossId).toBe('rootwarden');
    expect(c.snapshot().telemetry?.lastBossNoHit).toBe(true);

    // Telemetry reaction consumption marks beat as seen once
    expect(c.hasSeenBeat('telemetry:test_beat')).toBe(false);
    c.consumeTelemetryReaction('telemetry:test_beat');
    expect(c.hasSeenBeat('telemetry:test_beat')).toBe(true);

    // giftNpc still works identically for v2 compatibility
    c.returnTown();
    c.snapshot().inventory.ember_vial = 2;
    const beforeAff = c.snapshot().affinity?.keeper ?? 0;
    expect(c.giftNpc('keeper', 'ember_vial')).toBe(true);
    expect(c.snapshot().affinity?.keeper).toBeGreaterThan(beforeAff);
  });

  it('isolates Act 3 Mia & Act 5 Sola story narrative breaks strictly behind explicit one-shot storyBreak flag', () => {
    const c = newCampaign();
    const loadout = c.getLoadout();

    // Baseline Mia (no storyBreak): Phase 2 emits NO story-break event and grants NO free collapse
    const miaNormal = new CombatSystem({
      player: loadout,
      enemies: [makeBossSpawn('tidalwidow')],
      width: 1280,
      difficulty: 'standard',
    });
    miaNormal.drainEvents();
    const normalBoss = miaNormal.snapshot.enemies[0];
    normalBoss.phase = 2;
    miaNormal.startBossTransition(normalBoss);
    expect(miaNormal.drainEvents().some(e => e.kind === 'story-break:mia_name')).toBe(false);
    expect(normalBoss.statuses.bossCollapse ?? 0).toBe(0);

    // Story-break Mia: Phase 2 grants one-shot 2.5s collapse opening + emits cue event
    const miaStory = new CombatSystem({
      player: loadout,
      enemies: [makeBossSpawn('tidalwidow')],
      width: 1280,
      difficulty: 'standard',
      storyBreak: 'mia_name',
    });
    miaStory.drainEvents();
    const storyBoss = miaStory.snapshot.enemies[0];
    storyBoss.phase = 2;
    miaStory.startBossTransition(storyBoss);
    const miaEvents = miaStory.drainEvents();
    expect(miaEvents.some(e => e.kind === 'story-break:mia_name')).toBe(true);
    expect(storyBoss.statuses.bossCollapse).toBeGreaterThanOrEqual(2.5);
    // One-shot: calling again must NOT emit a second break
    miaStory.startBossTransition(storyBoss);
    expect(miaStory.drainEvents().some(e => e.kind === 'story-break:mia_name')).toBe(false);

    // Baseline Sola (no storyBreak): full initial poise, no story-break event
    const solaNormal = new CombatSystem({
      player: loadout,
      enemies: [makeBossSpawn('sunbeast')],
      width: 1280,
      difficulty: 'standard',
    });
    const normalSola = solaNormal.snapshot.enemies[0];
    expect(normalSola.poise).toBe(normalSola.maxPoise);
    expect(solaNormal.drainEvents().some(e => e.kind === 'story-break:sola_bell')).toBe(false);

    // Story-break Sola: 15% initial poise chip + emits story-break:sola_bell
    const solaStory = new CombatSystem({
      player: loadout,
      enemies: [makeBossSpawn('sunbeast')],
      width: 1280,
      difficulty: 'standard',
      storyBreak: 'sola_bell',
    });
    const storySola = solaStory.snapshot.enemies[0];
    expect(storySola.poise).toBe(storySola.maxPoise - Math.round(storySola.maxPoise * 0.15));
    expect(solaStory.drainEvents().some(e => e.kind === 'story-break:sola_bell')).toBe(true);
  });
});
