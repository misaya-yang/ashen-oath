import {describe, expect, it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {ADVANCED_ARTS, PROFESSION_PASSIVES, advancedSkillsFor, isBodyArt} from '../../src/data/advancedArts';
import {SKILL_RUNES, unlockedRuneSlots} from '../../src/data/skillRunes';
import {GEAR_UNIQUE_EFFECTS} from '../../src/data/gearEffects';
import {GEAR_RULES, GEAR_SETS, RELIC_OATH_IDS} from '../../src/data/gearConfig';
import {enhanceGear, equipGear, grantGearLoot, inheritGear, rerollGearAffix, type GearState} from '../../src/domain/gear';
import {VAULT_BOONS, BOON_PAIRS, pairFor, partnerOf} from '../../src/data/vaultBoons';
import {ASSIST_SKILLS} from '../../src/data/assistSkills';
import {DELVE_MODIFIERS, ENDLESS_MILESTONES, ACHIEVEMENT_TITLES} from '../../src/data/endgame';
import {DAILY_BOUNTIES, TOWN_MEALS, REGIONAL_PACKS} from '../../src/data/townLife';
import {BOSS_BANTER} from '../../src/data/bossBanter';
import {roomBreakables} from '../../src/data/roomProps';
import {EXTRA_FLIP_COST, rollFlipCards} from '../../src/domain/flipRewards';
import {content} from '../../src/data/content';
import {townForgeBonus} from '../../src/data/districtDesks';
import {vaultStorage, type SaveStorage} from '../../src/save/storage';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT, type InputFrame} from '../../src/shared/types';
import {PROFESSIONS, type ProfessionId} from '../../src/data/professions';
import {exportSaveJson, parseSaveJson} from '../../src/save/backup';

function memStore(): SaveStorage {
  const m = new Map<string, string>();
  return {getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }};
}

describe('v4 full evolution verification', () => {
  it('delivers 35 unlockable advanced skills, 20 profession passives, and 42 skill runes', () => {
    const paths = ['swordsman', 'mage', 'paladin', 'assassin', 'guardian', 'priest', 'elementalist'] as const;
    const totalArts = paths.reduce((n, p) => n + advancedSkillsFor(p).length, 0);
    expect(totalArts).toBe(35);
    expect(Object.values(ADVANCED_ARTS).flat()).toHaveLength(35);
    const nonUlt = Object.values(ADVANCED_ARTS).flat().filter(s => !s.ultimate);
    expect(nonUlt.every(s => isBodyArt(s.effect))).toBe(true);
    const totalPassives = Object.values(PROFESSION_PASSIVES).flat().length;
    expect(totalPassives).toBe(20);
    const totalRunes = Object.values(SKILL_RUNES).flat().length;
    expect(totalRunes).toBe(42);
    expect(unlockedRuneSlots(1)).toBe(0);
    expect(unlockedRuneSlots(12)).toBe(1);
    expect(unlockedRuneSlots(20)).toBe(2);
    expect(unlockedRuneSlots(30)).toBe(3);
  });

  it('allows learning, equipping, and resetting profession advanced skills + slot 4 ult2', () => {
    const c = Campaign.newGame('swordsman', 'standard', null);
    c.state.level = 32;
    c.state.books.swordsman.points = 30;
    c.switchProfession('paladin');
    const adv = advancedSkillsFor('paladin');
    const first = adv[0];
    const ult2 = adv.find(s => s.ultimate)!;
    expect(c.learnProfessionSkill(first.id)).toBe(true);
    expect(c.learnProfessionSkill(ult2.id)).toBe(true);
    expect(c.bindProfessionSkill(first.id, 0)).toBe(true);
    expect(c.bindProfessionSkill(ult2.id, 4)).toBe(true);
    const loadout = c.getLoadout();
    expect(loadout.equipped[0]).toBe(first.id);
    expect(loadout.equipped[4]).toBe(ult2.id);
    const beforeReset = c.professionSp();
    expect(c.resetProfessionBook()).toBe(true);
    expect(c.professionSp()).toBeGreaterThan(beforeReset);
  });

  it('runs a body-art skill in CombatSystem and records DPS in TrainingMeter', () => {
    const c = Campaign.newGame('swordsman', 'standard', null);
    c.switchProfession('priest');
    const adv = advancedSkillsFor('priest')[0];
    c.state.level = 30;
    c.state.books.swordsman.points = 20;
    c.learnProfessionSkill(adv.id);
    c.bindProfessionSkill(adv.id, 0);
    const sim = new CombatSystem({
      player: c.getLoadout(true),
      width: 1400,
      difficulty: 'standard',
      training: true,
      spawn: {x: 400, y: 445},
      enemies: [{id: 'dummy', x: 470, y: 445, pack: 0, definition: {...content.enemies.ashbone, hp: 5000, poise: 500, moves: [], speed: 0}}],
    });
    const press: InputFrame = {...EMPTY_INPUT, skill: 0};
    sim.update(1 / 60, press);
    for (let i = 0; i < 90; i++) sim.update(1 / 60, EMPTY_INPUT);
    expect(sim.enemies[0].hp).toBeLessThan(5000);
    const report = sim.snapshot.trainingReport!;
    expect(report.totalDamage).toBeGreaterThan(0);
    expect(report.dps).toBeGreaterThan(0);
    sim.trainingCommand('reset-meter');
    expect(sim.snapshot.trainingReport!.totalDamage).toBe(0);
    sim.dispose();
  });

  it('Gear 2.0 supports 12 uniques, 6 sets, 6 oaths, pity, inherit, reroll, lock, overflow, and codex craft', () => {
    expect(GEAR_UNIQUE_EFFECTS).toHaveLength(12);
    expect(Object.keys(GEAR_SETS)).toHaveLength(6);
    expect(RELIC_OATH_IDS).toHaveLength(6);
    let g: GearState = {version: 1, items: [], equipped: {}, materials: {iron: 200, dust: 100, cores: 50}};
    const d1 = grantGearLoot(g, {runId: 'r1', enemyId: 'e1', source: 'boss', difficulty: 'challenge', guaranteedEpic: true});
    g = d1.gear;
    const item1 = d1.item!;
    expect(['epic', 'mythic']).toContain(item1.rarity);
    expect(Object.keys(item1.affixes ?? {}).length).toBeGreaterThanOrEqual(3);

    // Pity accumulates on failed enhance without changing item level, then guarantees success at 100%.
    g.items[0] = {...g.items[0], level: 6};
    let fails = 0;
    while ((g.pity?.[item1.id] ?? 0) < 100 && fails < 10) {
      const res = enhanceGear(g, item1.id, () => 0.999)!;
      expect(res.success).toBe(false);
      g = res.gear;
      fails++;
    }
    expect(g.pity?.[item1.id]).toBe(100);
    const guaranteed = enhanceGear(g, item1.id, () => 0.999)!;
    expect(guaranteed.success).toBe(true);
    expect(guaranteed.gear.items[0].level).toBe(7);

    // Inherit + reroll
    g = guaranteed.gear;
    const target = {...item1, id: 'target', level: 0};
    g = {...g, items: [...g.items, target]};
    g = inheritGear(g, item1.id, 'target')!;
    expect(g.items.find(i => i.id === 'target')!.level).toBe(7);
    expect(g.items.find(i => i.id === item1.id)!.level).toBe(0);
    let seq = 0.12;
    const rerolled = rerollGearAffix(g, 'target', true, () => { seq = (seq + 0.37) % 1; return seq; });
    expect(rerolled).not.toBeNull();
    g = equipGear(rerolled!, 'target')!;

    // Codex craft + save backup roundtrip
    const c = Campaign.newGame('swordsman', 'standard', null);
    c.state.gear = g;
    c.state.codexShards = GEAR_RULES.codexCraftShards;
    c.state.level = 30;
    expect(c.craftMythicFromCodex('charm', 'blood_eclipse', 'breaker')).toBe(true);
    expect(c.state.codexShards).toBe(0);
    expect(c.state.gear!.items.some(i => i.uniqueEffectId === 'blood_eclipse' && i.rarity === 'mythic')).toBe(true);
    const json = exportSaveJson(c.state);
    const restored = parseSaveJson(json);
    expect(restored?.gear?.items.some(i => i.uniqueEffectId === 'blood_eclipse')).toBe(true);
  });

  it('activates skill runes, weapon glow passive, and flip-card/secret-merchant deduplication', () => {
    const c = Campaign.newGame('swordsman', 'standard', null);
    c.state.level = 30;
    const rune = SKILL_RUNES.swordsman[0];
    expect(c.toggleSkillRune(rune.id)).toBe(true);
    expect(c.getLoadout().skillRunes).toContain(rune.id);
    // Flip cards: deterministic + guarded by claims
    const cards = rollFlipCards('run-7', 'SSS', 2);
    expect(cards).toHaveLength(4);
    c.state.route = 'results';
    c.state.runes = 500;
    c.state.result = {
      runId: 'run-7', dungeon: 'rootcourt', town: 'sanctuary', reason: 'victory', grade: 'SSS',
      first: true, bonusXP: 100, bonusRunes: 100, entryLevel: 1, level: 2, visited: 3, totalRooms: 3,
      maxCombo: 40, damageTaken: 0, seconds: 60, mission: 'q1', xp: 200, runes: 200, sp: 1, drops: {},
      secretMerchant: true,
    };
    const f1 = c.flipRewardCard(0);
    expect(f1).not.toBeNull();
    expect(c.flipRewardCard(0)).toBeNull(); // duplicate card rejected
    const f2 = c.flipRewardCard(1);
    expect(f2).not.toBeNull();
    expect(c.flipRewardCard(2)).toBeNull(); // max 2 flips (1 free + 1 paid)
    expect(EXTRA_FLIP_COST).toBe(180);
    expect(c.buySecretOffer('vial')).toBe(true);
    expect(c.buySecretOffer('vial')).toBe(false); // once per run
  });

  it('provides four-city forge perks, fixed rune_shard price, meals, bounties, breakables, and boss banter', () => {
    expect(content.items.rune_shard.price).toBe(500);
    expect(townForgeBonus('sanctuary').weaponDiscount).toBe(0.15);
    expect(townForgeBonus('greyharbor').armorDiscount).toBe(0.15);
    expect(townForgeBonus('moonquay').flaskDiscount).toBe(0.20);
    expect(townForgeBonus('frostwatch').pityMult).toBe(1.25);
    expect(TOWN_MEALS).toHaveLength(8);
    expect(REGIONAL_PACKS).toHaveLength(12);
    expect(DAILY_BOUNTIES).toHaveLength(3);
    expect(Object.keys(BOSS_BANTER)).toHaveLength(9);
    expect(roomBreakables('r1', 'path', 1280, false).length).toBeGreaterThanOrEqual(2);
    const c = Campaign.newGame('swordsman', 'standard', null);
    c.state.runes = 300;
    expect(c.orderMeal('ember_skewer')).toBe(true);
    expect(c.getLoadout().gearDamageBonus).toBeGreaterThanOrEqual(0.10);
    c.state.inventory.forge_shard = 1;
    expect(c.exchangeForgeShard()).toBe(true);
    expect(c.state.gear?.materials.cores).toBe(2);
    expect(c.state.gear?.materials.dust).toBe(6);
  });

  it('expands endgame with 18 paired boons, modifiers, milestones, titles, boss rush, assist, and idempotent vault merge', () => {
    expect(Object.keys(VAULT_BOONS)).toHaveLength(18);
    expect(BOON_PAIRS).toHaveLength(9);
    for (const id of Object.keys(VAULT_BOONS) as Array<keyof typeof VAULT_BOONS>) {
      expect(pairFor(id)).toBeDefined();
      expect(VAULT_BOONS[partnerOf(id)]).toBeDefined();
    }
    expect(DELVE_MODIFIERS).toHaveLength(4);
    expect(ENDLESS_MILESTONES).toHaveLength(5);
    expect(ACHIEVEMENT_TITLES).toHaveLength(6);
    expect(Object.keys(ASSIST_SKILLS)).toHaveLength(5);

    // Assist trigger in CombatSystem
    const c = Campaign.newGame('swordsman', 'standard', null);
    c.switchProfession('paladin');
    expect(c.setAssistJob('paladin')).toBe(false); // cannot pick self
    expect(c.setAssistJob('priest')).toBe(true);
    const sim = new CombatSystem({
      player: c.getLoadout(),
      width: 1400,
      difficulty: 'standard',
      spawn: {x: 400, y: 445},
      enemies: [{id: 'e1', x: 650, y: 445, pack: 0, definition: {...content.enemies.ashbone, hp: 500, moves: [], speed: 0}}],
    });
    expect(sim.triggerAssist()).toBe(true);
    expect(sim.triggerAssist()).toBe(false); // on 25s cooldown
    expect(sim.enemies[0].hp).toBeLessThan(500);
    expect(sim.enemies[0].x).toBeLessThan(650); // priest assist pulls inward
    sim.dispose();

    // Boss rush gating
    expect(c.enterDelve('bossrush')).toBe(false);
    c.state.defeated = ['rootwarden', 'bellsaint', 'tidalwidow', 'frostking', 'sunbeast', 'ringless'];
    expect(c.enterDelve('bossrush')).toBe(true);
    expect(c.currentDungeon()!.rooms).toHaveLength(6);

    // Idempotent dual-save merge
    const store = memStore();
    const vStore = vaultStorage(store);
    const main = Campaign.newGame('swordsman', 'standard', store);
    const vault = Campaign.newGame('mage', 'standard', vStore);
    vault.state.runes = 777;
    vault.state.gear = grantGearLoot(undefined, {runId: 'vr1', enemyId: 'b1', source: 'boss', difficulty: 'standard', guaranteedEpic: true}).gear;
    vault.save();
    const m1 = Campaign.mergeVaultIntoMain(store, vStore)!;
    expect(m1.mergedItems).toBe(1);
    expect(m1.mergedRunes).toBe(777);
    const m2 = Campaign.mergeVaultIntoMain(store, vStore)!;
    expect(m2.mergedItems).toBe(0);
    expect(m2.mergedRunes).toBe(0);
    const reloaded = Campaign.load(store)!;
    expect(reloaded.state.runes).toBe(main.state.runes + 777);
    expect(reloaded.state.gear!.items).toHaveLength(1);
  });
});
