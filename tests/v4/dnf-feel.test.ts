import {describe, expect, it} from 'vitest';
import {advancedSkillsFor, type PathId} from '../../src/data/advancedArts';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {equipBestGear, gearPower, type GearState} from '../../src/domain/gear';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {EMPTY_INPUT, type CombatEvent, type InputFrame} from '../../src/shared/types';

function tick(sim: CombatSystem, input: InputFrame = EMPTY_INPUT): CombatEvent[] {
  sim.update(1 / 60, input);
  return sim.drainEvents();
}

function makeSim(spawnX = 400, enemyX = 480, width = 1280, boss = false) {
  const c = Campaign.newGame('swordsman', 'standard', null);
  const baseDef = boss ? content.bosses.rootwarden : content.enemies.ashbone;
  const sim = new CombatSystem({
    player: c.getLoadout(true),
    width,
    difficulty: 'standard',
    training: true,
    spawn: {x: spawnX, y: 445},
    enemies: [{
      id: 'foe-1',
      x: enemyX,
      y: 445,
      pack: 0,
      chief: boss,
      definition: {...baseDef, hp: 9000, poise: 50, moves: [], speed: 0},
    }],
  });
  return {c, sim};
}

describe('V4 DNF-overhaul feel & QoL contracts', () => {
  it('triggers wall bounce on staggered non-boss edge slam with cooldown and style bonus', () => {
    const {sim} = makeSim(900, 1236, 1280, false);
    const foe = sim.enemies[0];
    foe.poise = 0;
    foe.stagger = 0.6;
    foe.vx = 420;
    const beforeScore = sim.snapshot.styleScore ?? 0;

    const events: CombatEvent[] = [];
    let scoreOnBounce = 0;
    for (let i = 0; i < 6; i++) {
      const ev = tick(sim);
      events.push(...ev);
      if (ev.some(e => e.type === 'land' && e.kind === 'wall-bounce')) {
        scoreOnBounce = sim.snapshot.styleScore ?? 0;
      }
    }

    const bounce = events.find(e => e.type === 'land' && e.kind === 'wall-bounce' && e.actorId === foe.uid);
    expect(bounce).toBeDefined();
    expect(bounce?.dir).toBe(-1);
    expect(foe.vx).toBeLessThan(0);
    expect(foe.vz).toBeGreaterThan(100);
    expect(foe.z).toBeGreaterThan(0);
    expect(foe.statuses.wallBounced).toBeGreaterThan(1.0);
    expect(scoreOnBounce).toBeGreaterThanOrEqual(beforeScore + 20);

    // Immediate second wall slam while on cooldown does not re-bounce.
    foe.x = 1238;
    foe.vx = 460;
    foe.stagger = 0.6;
    const repeatEvents: CombatEvent[] = [];
    for (let i = 0; i < 4; i++) repeatEvents.push(...tick(sim));
    expect(repeatEvents.some(e => e.type === 'land' && e.kind === 'wall-bounce')).toBe(false);
    sim.dispose();
  });

  it('does not wall-bounce bosses', () => {
    const {sim} = makeSim(900, 1236, 1280, true);
    const boss = sim.enemies[0];
    boss.stagger = 0.6;
    boss.vx = 480;
    const events: CombatEvent[] = [];
    for (let i = 0; i < 6; i++) events.push(...tick(sim));
    expect(events.some(e => e.type === 'land' && e.kind === 'wall-bounce')).toBe(false);
    sim.dispose();
  });

  it('sustains airborne juggles on light hits up to the 5-juggle cap', () => {
    const {sim} = makeSim(400, 468, 1280, false);
    const foe = sim.enemies[0];
    foe.poise = 0;
    foe.z = 26;
    foe.vz = -40;
    foe.stagger = 0.5;
    foe.statuses.juggles = 1;

    const ctl = new InputController(new EventTarget() as Window);
    let hit = false;
    try {
      for (let i = 0; i < 24; i++) {
        if (i === 0) { ctl.setKey('KeyJ', true); ctl.setKey('KeyJ', false); }
        const ev = tick(sim, ctl.sample());
        if (ev.some(e => e.type === 'hit' && e.targetId === foe.uid)) {
          hit = true;
          break;
        }
        // Keep foe gently suspended and descending until startup completes.
        if (foe.z < 18) { foe.z = 18; foe.vz = -20; }
      }
    } finally {
      ctl.dispose();
    }
    expect(hit).toBe(true);
    expect(foe.vz).toBeGreaterThanOrEqual(160);

    // At 5 juggles on landing, knockdown + launchGuard triggers.
    foe.statuses.juggles = 5;
    foe.z = 4;
    foe.vz = -300;
    for (let i = 0; i < 5; i++) sim.update(1 / 60, EMPTY_INPUT);
    expect(foe.z).toBe(0);
    expect(foe.statuses.launchGuard).toBeGreaterThan(0);
    expect(foe.statuses.juggles).toBe(0);
    sim.dispose();
  });

  it('emits softCancel and awards style bonus when cancelling a landed non-ultimate skill into another skill', () => {
    const c = Campaign.newGame('swordsman', 'standard', null);
    c.state.level = 10;
    c.state.books.swordsman.points = 10;
    const loadout = c.getLoadout(true);
    // Ensure slot 0 (cinder_slash) and slot 1 (sky_break or reed_wave) are two distinct active skills.
    const sim = new CombatSystem({
      player: {...loadout, equipped: ['cinder_slash', 'sky_break', 'ashen_step', 'reed_wave', 'oath_wake']},
      width: 1280,
      difficulty: 'standard',
      training: true,
      spawn: {x: 400, y: 445},
      enemies: [{id: 'foe-1', x: 472, y: 445, pack: 0, definition: {...content.enemies.ashbone, hp: 9000, poise: 500, moves: [], speed: 0}}],
    });

    const events: CombatEvent[] = [];
    let landed = false;
    let cancelPressed = false;
    let scoreAtHit = 0;
    for (let i = 0; i < 60; i++) {
      let input = EMPTY_INPUT;
      if (i === 0) input = {...EMPTY_INPUT, skill: 0};
      else if (landed && !cancelPressed) {
        input = {...EMPTY_INPUT, skill: 1};
        cancelPressed = true;
      }
      const ev = tick(sim, input);
      events.push(...ev);
      if (!landed && ev.some(e => e.type === 'hit' && e.actorId === 'player' && e.moveId === 'cinder_slash')) {
        landed = true;
        scoreAtHit = sim.snapshot.styleScore ?? 0;
      }
    }
    expect(landed).toBe(true);
    expect(events.some(e => e.type === 'action' && e.phase === 'cancel' && e.data?.softCancel === true)).toBe(true);
    expect(sim.snapshot.styleScore).toBeGreaterThanOrEqual(scoreAtHit + 35);
    sim.dispose();
  });

  it('unlocks every path adv_1 at Lv.1 with cost 1 and keeps progression 1/4/8/14/20', () => {
    const paths: PathId[] = ['swordsman', 'mage', 'paladin', 'assassin', 'guardian', 'priest', 'elementalist'];
    for (const path of paths) {
      const arts = advancedSkillsFor(path);
      expect(arts.map(a => a.level)).toEqual([1, 4, 8, 14, 20]);
      expect(arts[0].cost).toBe(1);
    }
    const c = Campaign.newGame('swordsman', 'standard', null);
    expect(c.state.level).toBe(1);
    expect(c.canLearn('swordsman_adv_1')).toBe(true);
    expect(c.learn('swordsman_adv_1')).toBe(true);
  });

  it('computes weaponGlow as max(forge.weapon, equipped weapon relic level)', () => {
    const c = Campaign.newGame('swordsman', 'standard', null);
    c.state.forge.weapon = 4;
    expect(c.getLoadout().passives.weaponGlow).toBe(4);
    c.state.gear = {
      version: 1,
      items: [{id: 'w1', slot: 'weapon', rarity: 'epic', roll: 0.8, level: 10}],
      equipped: {weapon: 'w1'},
      materials: {iron: 0, dust: 0, cores: 0},
    };
    expect(c.getLoadout().passives.weaponGlow).toBe(10);
    c.state.forge.weapon = 12;
    expect(c.getLoadout().passives.weaponGlow).toBe(12);
  });

  it('auto-equips highest power relics per slot in town, stays idempotent, and refuses inside dungeon', () => {
    const gear: GearState = {
      version: 1,
      items: [
        {id: 'w-low', slot: 'weapon', rarity: 'common', roll: 0.2, level: 0},
        {id: 'w-high', slot: 'weapon', rarity: 'epic', roll: 0.9, level: 5, setId: 'breaker'},
        {id: 'c-1', slot: 'coat', rarity: 'rare', roll: 0.5, level: 2},
      ],
      equipped: {weapon: 'w-low'},
      materials: {iron: 0, dust: 0, cores: 0},
    };
    expect(gearPower(gear.items[1])).toBeGreaterThan(gearPower(gear.items[0]));
    const first = equipBestGear(gear, false);
    expect(first.changed).toBe(2);
    expect(first.gear.equipped.weapon).toBe('w-high');
    expect(first.gear.equipped.coat).toBe('c-1');
    const second = equipBestGear(first.gear, false);
    expect(second.changed).toBe(0);

    const c = Campaign.newGame('swordsman', 'standard', null);
    c.state.gear = gear;
    c.state.route = 'dungeon';
    expect(c.equipBestRelics()).toBe(0);
    c.state.route = 'town';
    expect(c.equipBestRelics()).toBe(2);
    expect(c.equipBestRelics()).toBe(0);
  });
});
