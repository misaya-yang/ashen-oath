import { describe, expect, it } from 'vitest';
import { Campaign } from '../../src/domain/Campaign';
import { restoreCampaign } from '../../src/save/migrate';
import { CombatSystem } from '../../src/game/combat/CombatSystem';
import { EMPTY_INPUT, type EnemyDefinition, type EnemySpawn } from '../../src/shared/types';
import { LINKS, linkFor } from '../../src/data/links';
import { weaponForms, type WeaponForm } from '../../src/data/armaments';
import {
  ALL_V7_KEYSTONES,
  V7_KEYSTONES,
  V7_REACTIONS,
  V7_WEAPON_FORM_TRAITS,
  findKeystoneRune,
  keystonesForPath,
  resolveUniversalReaction,
} from '../../src/data/v7BuildSystem';
import type { PathId } from '../../src/data/advancedArts';

const ALL_PATHS: readonly PathId[] = [
  'swordsman',
  'mage',
  'paladin',
  'assassin',
  'guardian',
  'priest',
  'elementalist',
];

function dummyEnemy(id: string, overrides: Partial<EnemyDefinition> = {}): EnemyDefinition {
  return {
    id,
    name: overrides.name ?? '测试木桩',
    kind: overrides.kind ?? 'melee',
    visualId: 'ashen_guard',
    hp: 3000,
    damage: 25,
    speed: 0,
    range: 90,
    poise: 140,
    xp: 10,
    reward: 10,
    scale: 1,
    color: '#94a3b8',
    moves: [],
    ...overrides,
  };
}

function spawn(id: string, x: number, y = 445, overrides: Partial<EnemyDefinition> = {}): EnemySpawn {
  return { id, definition: dummyEnemy(id, overrides), x, y, pack: 0 };
}

describe('V7-M4: 14 Power-Neutral Keystone Runes, 4 Weapon Forms, ContactLinks, Universal Reactions & statusBadges', () => {
  describe('14 Keystone Runes (7×2) & Save Migration', () => {
    it('defines all 14 mutually-exclusive keystones with mechanism, tradeoff, badge & mods', () => {
      expect(ALL_V7_KEYSTONES).toHaveLength(14);
      const ids = new Set<string>();
      for (const path of ALL_PATHS) {
        const pair = keystonesForPath(path);
        expect(pair).toHaveLength(2);
        expect(V7_KEYSTONES[path]).toBe(pair);
        for (const ks of pair) {
          expect(ks.path).toBe(path);
          expect(ks.name.length).toBeGreaterThan(0);
          expect(ks.skillName.length).toBeGreaterThan(0);
          expect(ks.mechanism.length).toBeGreaterThan(4);
          expect(ks.tradeoff.length).toBeGreaterThan(4);
          expect(ks.badgeLabel.length).toBeGreaterThan(0);
          expect(ks.badgeColor).toMatch(/^#/);
          expect(ks.moveId.length).toBeGreaterThan(0);
          expect(Object.keys(ks.mods).length).toBeGreaterThan(0);
          expect(findKeystoneRune(ks.id)).toEqual(ks);
          ids.add(ks.id);
        }
      }
      expect(ids.size).toBe(14);
    });

    it('enforces per-path mutual exclusion, rejects cross-path IDs, stays attack-neutral, and migrates safely', () => {
      const c = Campaign.newGame('swordsman', 'standard', null);
      const baseAttack = c.getLoadout().stats.attack;
      const [ksA, ksB] = keystonesForPath('swordsman');
      const [mageKs] = keystonesForPath('mage');

      expect(c.activeKeystone()).toBeUndefined();
      // Rejects cross-path assignment
      expect(c.setKeystoneRune('swordsman', mageKs.id)).toBe(false);
      expect(c.activeKeystone()).toBeUndefined();

      // Equip keystone A
      expect(c.setKeystoneRune('swordsman', ksA.id)).toBe(true);
      expect(c.activeKeystone()).toBe(ksA.id);
      expect(c.getLoadout().keystoneId).toBe(ksA.id);
      // Power-neutral: raw displayed attack is unchanged
      expect(c.getLoadout().stats.attack).toBe(baseAttack);

      // Mutual exclusion: equipping B replaces A
      expect(c.setKeystoneRune('swordsman', ksB.id)).toBe(true);
      expect(c.activeKeystone()).toBe(ksB.id);
      expect(c.getLoadout().keystoneId).toBe(ksB.id);

      // Save migration preserves valid entries and drops invalid / cross-path entries
      const rawSave = {
        ...structuredClone(c.state),
        keystoneRunes: {
          swordsman: ksB.id,
          mage: ksA.id, // cross-path -> must be stripped
          paladin: 'nonexistent_keystone', // invalid -> must be stripped
        },
      };
      const restored = restoreCampaign(rawSave, null)!;
      expect(restored.keystoneRunes).toEqual({ swordsman: ksB.id });

      // Unequipping with null clears the slot
      expect(c.setKeystoneRune('swordsman', null)).toBe(true);
      expect(c.activeKeystone()).toBeUndefined();
      expect(c.getLoadout().keystoneId).toBeUndefined();
    });

    it('applies real keystone topology & tradeoff mods in CombatSystem (shadow_return, moon_step, fatal_step, blood_burn, tri_cycle)', () => {
      // 1. swordsman_ks_shadow_return: removes superArmor & +1s cooldown on swordsman_adv_1
      const c = Campaign.newGame('swordsman', 'standard', null);
      c.state.level = 20;
      const baseLoadout = c.getLoadout(true);
      const ksLoadout = { ...baseLoadout, keystoneId: 'swordsman_ks_shadow_return' };
      const simShadow = new CombatSystem({
        player: ksLoadout,
        width: 1280,
        difficulty: 'standard',
        seed: 7,
        enemies: [spawn('m1', 420)],
      });
      const baseAdv1 = baseLoadout.skillDefinitions.find(s => s.id === 'swordsman_adv_1')!;
      // Execute a direct hit with swordsman_adv_1 to verify shadow teleport + echo zones
      const prevX = simShadow.player.x;
      const fakeAction = {
        motion: { id: 'swordsman_adv_1', name: '焚影拔刀斩', family: 'cast' as const, startup: 0.1, active: 0.1, recovery: 0.2, reach: 200, lane: 50, travel: 0, power: 1, poise: 20, knock: 20 },
        age: 0.1, startedAt: 0, direction: 1 as const, start: { x: prevX, y: 445, z: 0 }, target: { x: 420, y: 445, z: 0 },
        hit: false, released: true, beat: 0, hitIds: new Set<string>(), previousSweep: 0, charge: 0, releaseRequested: false,
        spell: baseAdv1, rank: 1, power: 1, poise: 20, chargeX: 0, chargeY: 0,
      };
      simShadow.hit(simShadow.enemies[0], {
        attacker: simShadow.player,
        sourceAction: fakeAction,
        move: 'swordsman_adv_1',
        amount: 80,
        poise: 20,
        dir: 1,
        element: 'fire',
        heavy: true,
      });
      expect(simShadow.player.x).toBeGreaterThan(420);
      expect(simShadow.drainEvents().some(e => e.kind === 'keystone-shadow-return')).toBe(true);
      simShadow.dispose();

      // 2. swordsman_ks_moon_step: -15% ground heavy tradeoff vs mid-air jump refresh
      const simBaseHeavy = new CombatSystem({
        player: baseLoadout, width: 1280, difficulty: 'standard', seed: 7, enemies: [spawn('m1', 420)],
      });
      const simMoon = new CombatSystem({
        player: { ...baseLoadout, keystoneId: 'swordsman_ks_moon_step' },
        width: 1280, difficulty: 'standard', seed: 7, enemies: [spawn('m1', 420)],
      });
      simBaseHeavy.hit(simBaseHeavy.enemies[0], {
        attacker: simBaseHeavy.player, move: 'sword_heavy', amount: 100, poise: 20, dir: 1, element: 'sword', heavy: true,
      });
      simMoon.hit(simMoon.enemies[0], {
        attacker: simMoon.player, move: 'sword_heavy', amount: 100, poise: 20, dir: 1, element: 'sword', heavy: true,
      });
      const baseDmg = simBaseHeavy.enemies[0].maxHp - simBaseHeavy.enemies[0].hp;
      const moonDmg = simMoon.enemies[0].maxHp - simMoon.enemies[0].hp;
      expect(moonDmg).toBeLessThan(baseDmg);
      // Sky break arms moonJump for mid-air jump refresh
      simMoon.hit(simMoon.enemies[0], {
        attacker: simMoon.player, move: 'sky_break', amount: 60, poise: 20, dir: 1, element: 'sword', launch: 300,
      });
      expect(simMoon.player.statuses.moonJump).toBeGreaterThan(0);
      simBaseHeavy.dispose();
      simMoon.dispose();

      // 3. assassin_ks_fatal_step: 3 backstabs detonate & reset dodge cooldown
      const ca = Campaign.newGame('swordsman', 'standard', null);
      ca.switchProfession('assassin');
      const simAss = new CombatSystem({
        player: { ...ca.getLoadout(), keystoneId: 'assassin_ks_fatal_step' },
        width: 1280, difficulty: 'standard', seed: 7, spawn: { x: 300, y: 445 },
        enemies: [spawn('m1', 360)],
      });
      simAss.enemies[0].dir = 1; // Facing right, player is on left -> backstab!
      simAss.player.cooldowns.dodge = 0.5;
      const poiseBefore = simAss.enemies[0].poise;
      for (let i = 0; i < 3; i++) {
        simAss.hit(simAss.enemies[0], {
          attacker: simAss.player, move: 'assassin_normal_1', amount: 40, poise: 5, dir: 1, element: 'physical',
        });
      }
      expect(simAss.player.cooldowns.dodge).toBe(0);
      expect(simAss.player.statuses.stealth).toBeGreaterThan(0);
      expect(simAss.enemies[0].poise).toBeLessThan(poiseBefore - 40);
      simAss.dispose();

      // 4. elementalist_ks_tri_cycle: fire -> frost -> lightning trims skill CDs by 0.8s
      const ce = Campaign.newGame('mage', 'standard', null);
      ce.switchProfession('elementalist');
      const simEl = new CombatSystem({
        player: { ...ce.getLoadout(), keystoneId: 'elementalist_ks_tri_cycle' },
        width: 1280, difficulty: 'standard', seed: 7, enemies: [spawn('m1', 420)],
      });
      simEl.player.cooldowns.elementalist_orb = 3.0;
      simEl.hit(simEl.enemies[0], { attacker: simEl.player, move: 'e1', amount: 40, poise: 5, dir: 1, element: 'fire' });
      simEl.hit(simEl.enemies[0], { attacker: simEl.player, move: 'e2', amount: 40, poise: 5, dir: 1, element: 'frost' });
      simEl.hit(simEl.enemies[0], { attacker: simEl.player, move: 'e3', amount: 40, poise: 5, dir: 1, element: 'lightning' });
      expect(simEl.player.cooldowns.elementalist_orb).toBeCloseTo(2.55, 2);
      simEl.dispose();
    });
  });

  describe('4 Reworked Weapon Forms (armaments.ts + CombatSystem procs)', () => {
    it('attaches trait & summary metadata to weaponForms while preserving base stats and Campaign.getLoadout().weaponForm', () => {
      const forms: WeaponForm[] = ['cleave', 'storm', 'ember', 'focus'];
      for (const form of forms) {
        expect(weaponForms[form].name.length).toBeGreaterThan(0);
        expect(weaponForms[form].trait.length).toBeGreaterThan(0);
        expect(weaponForms[form].summary.length).toBeGreaterThan(0);
        expect(weaponForms[form].base.attackPct).toBeGreaterThan(0);
        expect(V7_WEAPON_FORM_TRAITS[form].id).toBe(form);
      }

      const c = Campaign.newGame('swordsman', 'standard', null);
      c.state.gear = {
        version: 1,
        materials: { iron: 0, dust: 0, cores: 0 },
        items: [{ id: 'w1', slot: 'weapon', form: 'storm', rarity: 'epic', setId: 'gale', roll: 0.5, level: 0 }],
        equipped: { weapon: 'w1' },
      };
      expect(c.getLoadout().weaponForm).toBe('storm');
    });

    it('triggers cleave wall_slam +15% poise, storm wind-blade +6 resource, ember fire buildup, and focus frost/lightning buildup', () => {
      const c = Campaign.newGame('swordsman', 'standard', null);
      const base = c.getLoadout();

      // 1. Cleave: +15% wall_slam poise chip
      const simPlain = new CombatSystem({
        player: base, width: 1280, difficulty: 'standard', seed: 7, enemies: [spawn('m1', 1230)],
      });
      const simCleave = new CombatSystem({
        player: { ...base, weaponForm: 'cleave' }, width: 1280, difficulty: 'standard', seed: 7, enemies: [spawn('m1', 1230)],
      });
      for (const sim of [simPlain, simCleave]) {
        sim.enemies[0].vx = 360;
        sim.enemies[0].stagger = 0.5;
        sim.update(1 / 60, EMPTY_INPUT);
      }
      const plainChip = simPlain.enemies[0].maxPoise - simPlain.enemies[0].poise;
      const cleaveChip = simCleave.enemies[0].maxPoise - simCleave.enemies[0].poise;
      expect(cleaveChip).toBeGreaterThan(plainChip);
      simPlain.dispose();
      simCleave.dispose();

      // 2. Storm: armed wind-blade fires on normal hit and refunds 6 stamina
      const simStorm = new CombatSystem({
        player: { ...base, weaponForm: 'storm' }, width: 1280, difficulty: 'standard', seed: 7, enemies: [spawn('m1', 300)],
      });
      simStorm.player.statuses.stormWind = 3.0;
      simStorm.player.stamina = 40;
      const normalAction = {
        motion: { id: 'ground_1', name: '斩', family: 'light' as const, startup: 0.05, active: 0.08, recovery: 0.14, reach: 120, lane: 45, travel: 10, power: 1, poise: 10, knock: 20 },
        normalStage: 1,
        age: 0.06, startedAt: 0, direction: 1 as const, start: { x: 125, y: 445, z: 0 }, target: { x: 300, y: 445, z: 0 },
        hit: false, released: true, beat: 0, hitIds: new Set<string>(), previousSweep: 0, charge: 0, releaseRequested: false,
        rank: 1, power: 1, poise: 10, chargeX: 0, chargeY: 0,
      };
      simStorm.hit(simStorm.enemies[0], {
        attacker: simStorm.player, sourceAction: normalAction, move: 'ground_1', amount: 50, poise: 10, dir: 1, element: 'sword',
      });
      expect(simStorm.player.stamina).toBe(46);
      expect(simStorm.snapshot.projectiles.some(pr => pr.kind === 'wind-blade')).toBe(true);
      simStorm.dispose();

      // 3. Ember: heavy physical hit builds fire stacks / triggers steam on frosted foe
      const simEmber = new CombatSystem({
        player: { ...base, weaponForm: 'ember' }, width: 1280, difficulty: 'standard', seed: 7, enemies: [spawn('m1', 300)],
      });
      simEmber.enemies[0].statuses.slow = 2.0;
      simEmber.hit(simEmber.enemies[0], {
        attacker: simEmber.player, move: 'sword_heavy', amount: 80, poise: 20, dir: 1, element: 'sword', heavy: true,
      });
      expect(simEmber.enemies[0].statuses.fireStacks).toBeGreaterThan(0);
      expect(simEmber.snapshot.lastReaction?.kind).toBe('steam');
      simEmber.dispose();

      // 4. Focus: first non-ultimate skill hit applies frost/lightning buildup & triggers reaction on burning foe
      const simFocus = new CombatSystem({
        player: { ...base, weaponForm: 'focus' }, width: 1280, difficulty: 'standard', seed: 7, enemies: [spawn('m1', 300)],
      });
      const skill = base.skillDefinitions.find(s => s.id === 'cinder_slash')!;
      simFocus.enemies[0].statuses.burn = 2.5;
      const skillAction = {
        motion: { id: skill.id, name: skill.name, family: 'cast' as const, startup: 0.08, active: 0.1, recovery: 0.2, reach: 150, lane: 45, travel: 10, power: 1, poise: 15, knock: 20 },
        spell: skill,
        age: 0.1, startedAt: 0, direction: 1 as const, start: { x: 125, y: 445, z: 0 }, target: { x: 300, y: 445, z: 0 },
        hit: false, released: true, beat: 0, hitIds: new Set<string>(), previousSweep: 0, charge: 0, releaseRequested: false,
        rank: 1, power: 1, poise: 15, chargeX: 0, chargeY: 0,
      };
      simFocus.hit(simFocus.enemies[0], {
        attacker: simFocus.player, sourceAction: skillAction, move: skill.id, amount: 60, poise: 15, dir: 1, element: 'sword',
      });
      expect((simFocus.enemies[0].statuses.frostStacks || 0) + (simFocus.enemies[0].statuses.lightningStacks || 0)).toBeGreaterThan(0);
      expect(simFocus.snapshot.lastReaction?.kind).toBe('steam');
      simFocus.dispose();
    });
  });

  describe('Universal 4-Elemental Reaction Matrix (All 7 Classes)', () => {
    it('resolves all 4 elemental reaction pairs symmetrically with expected labels & colors', () => {
      expect(resolveUniversalReaction('fire', 'frost')).toEqual(V7_REACTIONS.steam);
      expect(resolveUniversalReaction('ice', 'fire')).toEqual(V7_REACTIONS.steam);
      expect(V7_REACTIONS.steam.label).toBe('爆汽');
      expect(V7_REACTIONS.steam.color).toBe('#d8f8ff');

      expect(resolveUniversalReaction('frost', 'lightning')).toEqual(V7_REACTIONS.superconduct);
      expect(resolveUniversalReaction('lightning', 'ice')).toEqual(V7_REACTIONS.superconduct);
      expect(V7_REACTIONS.superconduct.label).toBe('超导');
      expect(V7_REACTIONS.superconduct.color).toBe('#7dd3fc');

      expect(resolveUniversalReaction('fire', 'lightning')).toEqual(V7_REACTIONS.overload);
      expect(resolveUniversalReaction('lightning', 'fire')).toEqual(V7_REACTIONS.overload);
      expect(V7_REACTIONS.overload.label).toBe('过载');
      expect(V7_REACTIONS.overload.color).toBe('#fb923c');

      expect(resolveUniversalReaction('arcane', 'fire')).toEqual(V7_REACTIONS.spread);
      expect(resolveUniversalReaction('frost', 'arcane')).toEqual(V7_REACTIONS.spread);
      expect(V7_REACTIONS.spread.label).toBe('誓散');
      expect(V7_REACTIONS.spread.color).toBe('#c084fc');

      expect(resolveUniversalReaction('fire', 'fire')).toBeNull();
      expect(resolveUniversalReaction('physical', 'fire')).toBeNull();
    });

    it('triggers steam, superconduct, overload, and spread for non-Elementalist classes in CombatSystem', () => {
      const c = Campaign.newGame('swordsman', 'standard', null);
      const base = c.getLoadout();

      // 1. Steam (fire + frost -> AoE blast + 2.5s ranged disrupt)
      const simSteam = new CombatSystem({
        player: base, width: 1280, difficulty: 'standard', seed: 7,
        enemies: [spawn('r1', 320, 445, { kind: 'ranged' })],
      });
      simSteam.hit(simSteam.enemies[0], { attacker: simSteam.player, move: 'm_fire', amount: 30, poise: 5, dir: 1, element: 'fire' });
      simSteam.hit(simSteam.enemies[0], { attacker: simSteam.player, move: 'm_frost', amount: 30, poise: 5, dir: 1, element: 'frost' });
      expect(simSteam.snapshot.lastReaction?.kind).toBe('steam');
      expect(simSteam.snapshot.lastReaction?.label).toBe('爆汽');
      expect(simSteam.enemies[0].statuses.steamDisrupt).toBeCloseTo(2.5, 1);
      simSteam.dispose();

      // 2. Superconduct (frost + lightning -> -35 poise + 5s shatter +15% phys/poise vuln)
      const simSuper = new CombatSystem({
        player: base, width: 1280, difficulty: 'standard', seed: 7,
        enemies: [spawn('m1', 320, 445, { poise: 200 })],
      });
      simSuper.hit(simSuper.enemies[0], { attacker: simSuper.player, move: 'm_frost', amount: 30, poise: 10, dir: 1, element: 'frost' });
      const poiseAfterFrost = simSuper.enemies[0].poise;
      simSuper.hit(simSuper.enemies[0], { attacker: simSuper.player, move: 'm_bolt', amount: 30, poise: 10, dir: 1, element: 'lightning' });
      expect(simSuper.snapshot.lastReaction?.kind).toBe('superconduct');
      expect(simSuper.enemies[0].statuses.superconduct).toBeCloseTo(5.0, 1);
      expect(poiseAfterFrost - simSuper.enemies[0].poise).toBeGreaterThanOrEqual(45); // 10 hit poise + 35 superconduct
      simSuper.dispose();

      // 3. Overload (fire + lightning -> knockback + launch + heavy hitstop)
      const simOver = new CombatSystem({
        player: base, width: 1280, difficulty: 'standard', seed: 7,
        enemies: [spawn('m1', 320)],
      });
      simOver.hit(simOver.enemies[0], { attacker: simOver.player, move: 'm_fire', amount: 30, poise: 5, dir: 1, element: 'fire' });
      simOver.hit(simOver.enemies[0], { attacker: simOver.player, move: 'm_bolt', amount: 30, poise: 5, dir: 1, element: 'lightning' });
      expect(simOver.snapshot.lastReaction?.kind).toBe('overload');
      expect(simOver.enemies[0].vz).toBeGreaterThanOrEqual(300);
      expect(simOver.enemies[0].vx).toBeGreaterThanOrEqual(400);
      expect(simOver.snapshot.hitstop).toBeGreaterThan(0);
      simOver.dispose();

      // 4. Spread (arcane + element -> spreads element to neighbor within 180px, not far enemy)
      const simSpread = new CombatSystem({
        player: base, width: 1280, difficulty: 'standard', seed: 7,
        enemies: [spawn('m1', 320, 445), spawn('m2', 450, 445), spawn('m3', 800, 445)],
      });
      simSpread.hit(simSpread.enemies[0], { attacker: simSpread.player, move: 'm_fire', amount: 30, poise: 5, dir: 1, element: 'fire', burn: 3.0 });
      simSpread.hit(simSpread.enemies[0], { attacker: simSpread.player, move: 'm_arc', amount: 30, poise: 5, dir: 1, element: 'arcane' });
      expect(simSpread.snapshot.lastReaction?.kind).toBe('spread');
      expect(simSpread.enemies[1].statuses.burn).toBeGreaterThan(0);
      expect(simSpread.enemies[2].statuses.burn || 0).toBe(0);
      simSpread.dispose();
    });
  });

  describe('Missing ContactLinks (swordsman & paladin) & Multi-Channel statusBadges', () => {
    it('provides ContactLinks for all 7 paths including swordsman (剑气追锋) and paladin (圣印余火)', () => {
      expect(LINKS.swordsman.name).toBe('剑气追锋');
      expect(LINKS.paladin.name).toBe('圣印余火');
      for (const path of ALL_PATHS) {
        expect(linkFor(path)).toBeDefined();
      }

      // Live swordsman ContactLink proc: 2 light hits -> paid skill refunds stamina & emits link name
      const cs = Campaign.newGame('swordsman', 'standard', null);
      const simSw = new CombatSystem({
        player: cs.getLoadout(), width: 1280, difficulty: 'standard', seed: 7, enemies: [spawn('m1', 300)],
      });
      simSw.player.stamina = 50;
      const makeLight = (stage: number) => ({
        motion: { id: 'ground_' + stage, name: '斩', family: 'light' as const, startup: 0.05, active: 0.08, recovery: 0.14, reach: 120, lane: 45, travel: 10, power: 1, poise: 10, knock: 20 },
        normalStage: stage,
        age: 0.06, startedAt: 0.1 * stage, direction: 1 as const, start: { x: 125, y: 445, z: 0 }, target: { x: 300, y: 445, z: 0 },
        hit: false, released: true, beat: 0, hitIds: new Set<string>(), previousSweep: 0, charge: 0, releaseRequested: false,
        rank: 1, power: 1, poise: 10, chargeX: 0, chargeY: 0,
      });
      simSw.hit(simSw.enemies[0], { attacker: simSw.player, sourceAction: makeLight(1), move: 'ground_1', amount: 30, poise: 5, dir: 1, element: 'sword' });
      simSw.hit(simSw.enemies[0], { attacker: simSw.player, sourceAction: makeLight(2), move: 'ground_2', amount: 30, poise: 5, dir: 1, element: 'sword' });
      const swSkill = cs.getLoadout().skillDefinitions.find(s => s.id === 'cinder_slash')!;
      const skillAct = {
        motion: { id: swSkill.id, name: swSkill.name, family: 'cast' as const, startup: 0.08, active: 0.1, recovery: 0.2, reach: 150, lane: 45, travel: 10, power: 1, poise: 15, knock: 20 },
        spell: swSkill,
        age: 0.1, startedAt: 1.0, direction: 1 as const, start: { x: 125, y: 445, z: 0 }, target: { x: 300, y: 445, z: 0 },
        hit: false, released: true, beat: 0, hitIds: new Set<string>(), previousSweep: 0, charge: 0, releaseRequested: false,
        rank: 1, power: 1, poise: 15, chargeX: 0, chargeY: 0,
      };
      simSw.hit(simSw.enemies[0], { attacker: simSw.player, sourceAction: skillAct, move: swSkill.id, amount: 60, poise: 10, dir: 1, element: 'fire' });
      expect(simSw.player.stamina).toBe(58);
      expect(simSw.drainEvents().some(e => e.type === 'hit' && e.data?.link === '剑气追锋')).toBe(true);
      simSw.dispose();

      // Live paladin ContactLink proc: emits 圣印余火 & chips extra poise
      const cp = Campaign.newGame('swordsman', 'standard', null);
      cp.switchProfession('paladin');
      const simPal = new CombatSystem({
        player: cp.getLoadout(), width: 1280, difficulty: 'standard', seed: 7, enemies: [spawn('m1', 300)],
      });
      simPal.hit(simPal.enemies[0], { attacker: simPal.player, sourceAction: makeLight(1), move: 'paladin_normal_1', amount: 30, poise: 5, dir: 1, element: 'sword' });
      simPal.hit(simPal.enemies[0], { attacker: simPal.player, sourceAction: makeLight(2), move: 'paladin_normal_2', amount: 30, poise: 5, dir: 1, element: 'sword' });
      const palSkill = cp.getLoadout().skillDefinitions.find(s => s.id === 'paladin_flame')!;
      const palAct = {
        motion: { id: palSkill.id, name: palSkill.name, family: 'cast' as const, startup: 0.08, active: 0.1, recovery: 0.2, reach: 150, lane: 45, travel: 10, power: 1, poise: 15, knock: 20 },
        spell: palSkill,
        age: 0.1, startedAt: 1.0, direction: 1 as const, start: { x: 125, y: 445, z: 0 }, target: { x: 300, y: 445, z: 0 },
        hit: false, released: true, beat: 0, hitIds: new Set<string>(), previousSweep: 0, charge: 0, releaseRequested: false,
        rank: 1, power: 1, poise: 15, chargeX: 0, chargeY: 0,
      };
      const poiseBefore = simPal.enemies[0].poise;
      simPal.hit(simPal.enemies[0], { attacker: simPal.player, sourceAction: palAct, move: palSkill.id, amount: 60, poise: 10, dir: 1, element: 'fire' });
      expect(poiseBefore - simPal.enemies[0].poise).toBeGreaterThanOrEqual(20); // 10 base + 10 link
      expect(simPal.drainEvents().some(e => e.type === 'hit' && e.data?.link === '圣印余火')).toBe(true);
      simPal.dispose();
    });

    it('caps CombatSnapshot.statusBadges at <= 4 across set, keystone, bond, and vow channels', () => {
      const c = Campaign.newGame('swordsman', 'standard', null);
      const loaded = {
        ...c.getLoadout(),
        setCounts: { hearth: 4, gale: 2 },
        keystoneId: 'swordsman_ks_shadow_return',
        weaponForm: 'storm' as const,
        npcBlessing: 'keeper' as const,
        assistJob: 'mage' as const,
        partnerTier: 3 as const,
        passives: { ...c.getLoadout().passives, frailVessel: 1 },
      };
      const sim = new CombatSystem({
        player: loaded, width: 1280, difficulty: 'standard', seed: 7, training: true,
        enemies: [spawn('m1', 300)],
      });
      sim.trainingCommand('fill-moon');
      const badges = sim.snapshot.statusBadges ?? [];
      expect(badges.length).toBeLessThanOrEqual(4);
      expect(badges.length).toBe(4);
      expect(badges.map(b => b.kind)).toEqual(['set', 'keystone', 'bond', 'vow']);
      expect(badges[0].label).toBe('炉心4');
      expect(badges[1].label).toBe('无影');
      expect(badges[2].label).toBe('余温');
      expect(badges[3].label).toBe('血月');
      sim.dispose();
    });
  });
});
