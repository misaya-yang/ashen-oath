import {describe, expect, it, vi} from 'vitest';
vi.mock('phaser', () => ({default: {BlendModes: {NORMAL: 0, ADD: 1}, WEBGL: 2, Renderer: {WebGL: {RenderNodes: new Proxy({}, {get: () => class {}})}}}}));
import {Campaign} from '../../src/domain/Campaign';
import {residentCall} from '../../src/domain/residentVoice';
import {affinityLevel} from '../../src/data/townLife';
import {XIAOHE_CHARM_ID, XIAOHE_TOPICS} from '../../src/data/prologue';
import {combatBalance} from '../../src/data/combatBalance';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {ImpactVfxPool} from '../../src/game/vfx/ImpactVfxPool';
import {EMPTY_INPUT, type CombatEvent, type InputFrame} from '../../src/shared/types';
import {preloadCombatActors} from '../../src/game/animation/load';

const STEP = 1 / 60;

function tick(sim: CombatSystem, input: InputFrame = EMPTY_INPUT): CombatEvent[] {
  sim.update(STEP, input);
  return sim.drainEvents();
}

describe('V4-POLISH-WAVE2 regression checks', () => {
  it('marks move/interact tutorials on prologue rescue and returns consistent Xiaohe & keeper calls', () => {
    const c = Campaign.newPrologueGame('swordsman', 'standard', null);
    expect(c.completePrologueRescue(true)).toBe(true);
    expect(c.state.tutorial).toContain('move');
    expect(c.state.tutorial).toContain('interact');
    expect(c.state.gear?.equipped.charm).toBe(XIAOHE_CHARM_ID);

    const xiaoheLine = residentCall(c, 'xiaohe');
    expect(xiaoheLine).toContain('暖灯护符');
    const keeperLine = residentCall(c, 'keeper');
    expect(keeperLine).toContain('小禾平安带回来');
    expect(keeperLine).not.toContain('小禾没回来');
    expect(XIAOHE_TOPICS.length).toBeGreaterThanOrEqual(3);
  });

  it('supports gifting Xiaohe in town to raise affinity level', () => {
    const c = Campaign.newPrologueGame('swordsman', 'standard', null);
    c.completePrologueRescue(true);
    expect(affinityLevel(c.state.affinity?.xiaohe)).toBe(1);
    expect(c.giftNpc('xiaohe', 'ember_vial')).toBe(true);
    expect(c.state.affinity?.xiaohe).toBe(2);
    expect(c.giftNpc('xiaohe', 'ember_vial')).toBe(true);
    expect(c.state.affinity?.xiaohe).toBe(4);
    expect(affinityLevel(c.state.affinity?.xiaohe)).toBe(2);
  });

  it('excludes combat-only vault/chest props when preloading a town SceneTextureScope', () => {
    const existing = new Set([
      'bg:sanctuary', 'floor:sanctuary', 'prop:vault-portal-open', 'prop:vault-notice-board',
      'prop:vault-portal-locked', 'prop:vault-chest', 'prop:vault-chest-open', 'prop:vault-relic', 'prop:survey-arch',
    ]);
    const removed: string[] = [];
    const fakeScene = {
      game: {renderer: {}},
      textures: {
        getTextureKeys: () => [...existing],
        exists: (k: string) => existing.has(k),
        remove: (k: string) => { removed.push(k); existing.delete(k); },
      },
      cache: {json: {exists: () => true, get: () => ({files: []})}},
      load: {image: () => {}, spritesheet: () => {}, json: () => {}},
    } as never;

    preloadCombatActors(fakeScene, 'swordsman', [], undefined, undefined, {
      mode: 'town', regionKey: 'sanctuary', floorKey: 'sanctuary', npcs: ['npc:keeper'], props: [],
    });

    for (const key of ['prop:vault-portal-locked', 'prop:vault-chest', 'prop:vault-chest-open', 'prop:vault-relic', 'prop:survey-arch']) {
      expect(removed).toContain(key);
    }
    expect(existing.has('prop:vault-portal-open')).toBe(true);
    expect(existing.has('prop:vault-notice-board')).toBe(true);
  });

  it('uses a 0.20s input buffer and executes a buffered skill after hitstop ends', () => {
    expect(combatBalance.inputBufferSeconds).toBe(0.20);
    const c = Campaign.newGame('swordsman', 'standard', null);
    const sim = new CombatSystem({
      player: c.getLoadout(true),
      width: 1280,
      difficulty: 'standard',
      training: true,
      spawn: {x: 400, y: 445},
      enemies: [{id: 'foe', x: 468, y: 445, pack: 0, definition: {...content.enemies.ashbone, hp: 9000, poise: 900, moves: [], speed: 0}}],
    });
    const events: CombatEvent[] = [];
    let buffered = false;
    for (let i = 0; i < 65; i++) {
      let input = EMPTY_INPUT;
      if (i === 0) input = {...EMPTY_INPUT, skill: 0};
      else if (sim.snapshot.hitstop > 0 && !buffered) {
        input = {...EMPTY_INPUT, skill: 1};
        buffered = true;
      }
      events.push(...tick(sim, input));
    }
    expect(buffered).toBe(true);
    expect(events.some(e => e.type === 'action' && e.moveId === 'sky_break')).toBe(true);
    sim.dispose();
  });

  it('staggers simultaneous combat callouts vertically so labels do not stack', () => {
    const labels: Array<{x: number; y: number; text: string; visible: boolean}> = [];
    const makeLabel = () => {
      const obj = {
        x: 0, y: 0, text: '', visible: false, width: 48, height: 28,
        setOrigin() { return obj; },
        setDepth() { return obj; },
        setVisible(v: boolean) { obj.visible = v; return obj; },
        setName() { return obj; },
        setText(t: string) { obj.text = t; return obj; },
        setFontSize() { return obj; },
        setPosition(x: number, y: number) { obj.x = x; obj.y = y; return obj; },
        setAlpha() { return obj; },
        setScale() { return obj; },
        setTint() { return obj; },
        setTintFill() { return obj; },
        setColor() { return obj; },
        setStroke() { return obj; },
        destroy() {},
      };
      labels.push(obj);
      return obj;
    };
    const fakeScene = {
      game: {renderer: {type: 0}},
      cache: {bitmapFont: {exists: () => false}},
      textures: {exists: () => false},
      add: {
        text: makeLabel,
        bitmapText: makeLabel,
        image: () => makeLabel(),
        graphics: () => ({clear() {}, lineStyle() {}, fillStyle() {}, lineBetween() {}, setVisible() {}, setDepth() {}, destroy() {}}),
      },
    } as never;

    const pool = new ImpactVfxPool(fakeScene);
    const base: CombatEvent = {type: 'action', id: 1, time: 1, actorId: 'player', x: 500, y: 440, z: 0, dir: 1, moveId: 'cinder_slash_recast', phase: 'recast', data: {recast: true}};
    pool.consume(base, true, false, true);
    pool.consume({...base, id: 2, phase: 'cancel', data: {softCancel: true}}, true, false, true);
    pool.consume({type: 'land', id: 3, time: 1, actorId: 'foe', x: 476, y: 440, z: 0, dir: 1, kind: 'wall-bounce'}, true, false, true);

    const active = labels.filter(l => l.visible && ['二段!', '柔化!', '撞墙!'].includes(l.text));
    expect(active.length).toBe(3);
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const dx = Math.abs(active[i].x - active[j].x);
        const dy = Math.abs(active[i].y - active[j].y);
        expect(dx >= 72 || dy >= 28).toBe(true);
      }
    }
    pool.destroy();
  });
});
