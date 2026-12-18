import {describe, expect, it} from 'vitest';
import {content} from '../../src/data/content';
import {PROLOGUE_CAGE_ID, PROLOGUE_DUNGEON_ID, PROLOGUE_FOE_NAMES, XIAOHE_CHARM_ID} from '../../src/data/prologue';
import {Campaign} from '../../src/domain/Campaign';
import {professionBar} from '../../src/domain/professionBars';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {restoreCampaign} from '../../src/save/migrate';
import {EMPTY_INPUT, type CombatEvent, type InputFrame} from '../../src/shared/types';

function tick(sim: CombatSystem, input: InputFrame = EMPTY_INPUT): CombatEvent[] {
  sim.update(1 / 60, input);
  return sim.drainEvents();
}

describe('Prologue rescue, starter body-arts & 2-stage skill recasts', () => {
  it('starts prologue ambush with 4 named captors, body-arts equipped, and survives save/restore', () => {
    const c = Campaign.newPrologueGame('swordsman', 'standard', null);
    expect(c.state.route).toBe('dungeon');
    expect(c.currentDungeon()?.id).toBe(PROLOGUE_DUNGEON_ID);
    const spawns = c.spawns();
    expect(spawns).toHaveLength(4);
    expect(spawns.map(s => s.definition.name)).toEqual([...PROLOGUE_FOE_NAMES]);
    expect(c.state.books.swordsman.equipped[3]).toBe('swordsman_adv_1');
    expect(c.state.books.swordsman.equipped[4]).toBe('oath_wake');

    const restored = restoreCampaign(structuredClone(c.state), null)!;
    expect(restored.route).toBe('dungeon');
    expect(restored.run?.dungeon).toBe(PROLOGUE_DUNGEON_ID);
  });

  it('grants charm, runes, XP, and transitions to sanctuary on prologue rescue (idempotent)', () => {
    const c = Campaign.newPrologueGame('swordsman', 'standard', null, 'paladin');
    const bar = professionBar(c.state, 'paladin');
    expect(bar[2]).toBe('paladin_adv_2');
    expect(bar[3]).toBe('paladin_adv_1');

    const spawns = c.spawns();
    // Cage cannot be inspected while captors live.
    expect(c.inspectObject(PROLOGUE_CAGE_ID, {x: 928, y: 452})).toBe(false);
    expect(c.recordKills(spawns.map(s => ({uid: s.id, definitionId: s.definition.id})))).toBe(4);
    expect(c.inspectObject(PROLOGUE_CAGE_ID, {x: 928, y: 452})).toBe(true);

    expect(c.completePrologueRescue(true)).toBe(true);
    expect(c.state.route).toBe('town');
    expect(c.state.town).toBe('sanctuary');
    expect(c.state.flags.prologueRescued).toBe(true);
    expect(c.state.quests.q1).toBe('active');
    expect(c.state.gear?.equipped.charm).toBe(XIAOHE_CHARM_ID);
    const runesAfter = c.state.runes;
    expect(runesAfter).toBeGreaterThanOrEqual(200);
    // Calling again does not duplicate rewards.
    expect(c.completePrologueRescue(true)).toBe(true);
    expect(c.state.runes).toBe(runesAfter);
  });

  it('arms newVaultGame professions with adv_1 and adv_2 body-arts while leaving newGame professionBar intact', () => {
    const vault = Campaign.newVaultGame('swordsman', 'standard', null, 'guardian')!;
    const vbar = professionBar(vault.state, 'guardian');
    expect(vbar[0]).toBe('guardian_crush');
    expect(vbar[1]).toBe('guardian_wall');
    expect(vbar[2]).toBe('guardian_adv_2');
    expect(vbar[3]).toBe('guardian_adv_1');

    const story = Campaign.newGame('swordsman', 'standard', null);
    story.switchProfession('guardian');
    const sbar = professionBar(story.state, 'guardian');
    expect(sbar[2]).toBe('guardian_ram');
    expect(sbar[3]).toBe('guardian_fault');
  });

  it('opens a free 2-stage recast window on landed cinder_slash and executes _recast follow-up', () => {
    const c = Campaign.newGame('swordsman', 'standard', null);
    const sim = new CombatSystem({
      player: c.getLoadout(true),
      width: 1280,
      difficulty: 'standard',
      training: true,
      spawn: {x: 400, y: 445},
      enemies: [{id: 'foe', x: 472, y: 445, pack: 0, definition: {...content.enemies.ashbone, hp: 9000, poise: 900, moves: [], speed: 0}}],
    });
    const events: CombatEvent[] = [];
    let sawWindow = false;
    let pressedRecast = false;
    let sawRecastAction = false;
    let rearmedAfterRecast = false;
    const foe = sim.enemies[0];
    const hpStart = foe.hp;
    let hpBeforeRecast = hpStart;

    for (let i = 0; i < 100; i++) {
      let input = EMPTY_INPUT;
      if (i === 0) input = {...EMPTY_INPUT, skill: 0};
      else if (sawWindow && !pressedRecast) {
        hpBeforeRecast = foe.hp;
        input = {...EMPTY_INPUT, skill: 0};
        pressedRecast = true;
      }
      const ev = tick(sim, input);
      events.push(...ev);
      if (ev.some(e => e.type === 'action' && e.phase === 'recast' && e.moveId === 'cinder_slash_recast')) sawRecastAction = true;
      const fu = sim.snapshot.followUp;
      if (!sawWindow && fu?.skill === 'cinder_slash' && fu.free === true) sawWindow = true;
      else if (sawRecastAction && fu?.skill === 'cinder_slash' && fu.free === true) rearmedAfterRecast = true;
    }

    expect(sawWindow).toBe(true);
    expect(pressedRecast).toBe(true);
    expect(sawRecastAction).toBe(true);
    expect(rearmedAfterRecast).toBe(false);
    expect(foe.hp).toBeLessThan(hpBeforeRecast);
    sim.dispose();
  });

  it('commits paladin_vortex player body toward the vortex instead of staying detached', () => {
    const c = Campaign.newGame('swordsman', 'standard', null);
    c.switchProfession('paladin');
    const sim = new CombatSystem({
      player: c.getLoadout(true),
      width: 1280,
      difficulty: 'standard',
      training: true,
      spawn: {x: 360, y: 445},
      enemies: [{id: 'foe', x: 510, y: 445, pack: 0, definition: {...content.enemies.ashbone, hp: 9000, poise: 900, moves: [], speed: 0}}],
    });
    const startX = sim.player.x;
    for (let i = 0; i < 20; i++) tick(sim, i === 0 ? {...EMPTY_INPUT, skill: 2} : EMPTY_INPUT);
    expect(sim.player.x).toBeGreaterThan(startX + 40);
    sim.dispose();
  });
});
