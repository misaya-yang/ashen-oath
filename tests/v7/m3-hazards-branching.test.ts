import { describe, expect, it } from 'vitest';
import {
  BIOME_HAZARD_META,
  CURSED_BARGAINS,
  ROOM_ARCHETYPES,
  ROOM_ARCHETYPE_META,
  TACTICAL_PROP_META,
  V7_ARENA_EDITION,
  V7_PROP_FRAMES,
  biomeHazardForRegion,
  cursedBargainOffers,
  roomEchoRelic,
  type BiomeHazardKind,
  type TacticalPropKind,
} from '../../src/data/v7ArenaMechanics';
import { roomBreakables, tacticalRoomBreakables } from '../../src/data/roomProps';
import { Campaign } from '../../src/domain/Campaign';
import { currentLoadout, freshState } from '../../src/domain/progression';
import { content } from '../../src/data/content';
import { restoreCampaign } from '../../src/save/migrate';
import { SAVE_KEY, type SaveStorage } from '../../src/save/storage';
import { CombatSystem } from '../../src/game/combat/CombatSystem';
import { EMPTY_INPUT, type CombatEvent, type EnemySpawn } from '../../src/shared/types';

function memoryStorage(): SaveStorage {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
}

function makeSpawn(id: string, x: number, y = 448, boss = false, type?: string): EnemySpawn {
  const def = boss
    ? content.enemies.rootwarden
    : content.enemies[type ?? 'ashbone'];
  return { id, definition: def, x, y, pack: 0, ...(boss ? { chief: true } : {}) };
}

function makeCombat(opts: {
  playerX?: number;
  enemies?: EnemySpawn[];
  width?: number;
  biomeHazard?: BiomeHazardKind;
  barricades?: Array<{ id: string; x: number; y: number; intact: boolean }>;
  npcBlessing?: 'keeper' | 'smith' | 'mentor' | 'wanderer' | 'xiaohe';
} = {}) {
  const state = freshState('swordsman', 'standard');
  const loadout = {
    ...currentLoadout(state),
    ...(opts.npcBlessing ? { npcBlessing: opts.npcBlessing } : {}),
  };
  return new CombatSystem({
    player: loadout,
    enemies: opts.enemies ?? [makeSpawn('r/mob0', 700)],
    width: opts.width ?? 1280,
    difficulty: 'standard',
    spawn: { x: opts.playerX ?? 420, y: 448 },
    seed: 17,
    ...(opts.biomeHazard ? { biomeHazard: opts.biomeHazard } : {}),
    ...(opts.barricades ? { barricades: opts.barricades } : {}),
  });
}

function stepSim(sim: CombatSystem, frames = 1): CombatEvent[] {
  const out: CombatEvent[] = [];
  for (let i = 0; i < frames; i++) {
    sim.update(1 / 60, EMPTY_INPUT);
    out.push(...sim.drainEvents());
  }
  return out;
}

describe('V7-M3 arena mechanics, hazards, tactical props & departure isolation', () => {
  it('exposes complete 6-enum RoomArchetype, 10-frame prop atlas, 6-biome hazards, deterministic bargains & region echoes', () => {
    expect(V7_ARENA_EDITION).toBe(1);
    expect(ROOM_ARCHETYPES).toEqual(['combat', 'elite', 'altar', 'hazard', 'echo', 'boss']);
    expect(ROOM_ARCHETYPE_META.combat.label).toBe('暖金拱门');
    expect(ROOM_ARCHETYPE_META.elite.label).toBe('绯红断剑门');
    expect(ROOM_ARCHETYPE_META.altar.label).toBe('淡紫圣杯门');
    expect(ROOM_ARCHETYPE_META.hazard.label).toBe('琥珀符纹门');
    expect(ROOM_ARCHETYPE_META.echo.label).toBe('碧玉灯笼门');
    expect(ROOM_ARCHETYPE_META.boss.label).toBe('炽金王冠门');

    const frames = Object.values(V7_PROP_FRAMES).sort((a, b) => a - b);
    expect(frames).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const kind of ['cask', 'frost_pillar', 'bell_post', 'barricade'] as TacticalPropKind[]) {
      expect(TACTICAL_PROP_META[kind].frame).toBe(V7_PROP_FRAMES[kind]);
    }

    const regions = ['ashwood', 'bellcrypt', 'drowned', 'frostpeak', 'sunforge', 'throne'];
    const hazards = regions.map(biomeHazardForRegion);
    expect(new Set(hazards).size).toBe(6);
    for (const h of hazards) expect(BIOME_HAZARD_META[h]).toBeDefined();

    const offersA = cursedBargainOffers(42, 'vault-4');
    const offersB = cursedBargainOffers(42, 'vault-4');
    expect(offersA).toHaveLength(3);
    expect(offersA.map(o => o.id)).toEqual(offersB.map(o => o.id));
    expect(new Set(offersA.map(o => o.id)).size).toBe(3);
    expect(CURSED_BARGAINS.length).toBeGreaterThanOrEqual(3);

    for (const region of regions) {
      const echo = roomEchoRelic(region, 0);
      expect(echo).not.toBeNull();
      expect(echo!.id).toContain(region);
      expect(echo!.text.length).toBeGreaterThan(5);
    }
    expect(roomEchoRelic('unknown_region', 0)).toBeNull();
    expect(roomEchoRelic('ashwood', -1)).toBeNull();
  });

  it('preserves 4-arg roomBreakables backwards compatibility and spawns biome tactical props when region is provided', () => {
    const legacy = roomBreakables('run-1', 'path', 1280, false);
    expect(legacy.length).toBeGreaterThanOrEqual(2);
    expect(legacy.every(p => p.kind === 'crate' || p.kind === 'urn')).toBe(true);
    expect(legacy.every(p => p.tactical === undefined)).toBe(true);

    const frost = roomBreakables('run-1', 'trench', 1500, false, 'frostpeak');
    expect(frost.length).toBe(3);
    expect(frost.some(p => p.tactical === 'frost_pillar')).toBe(true);
    expect(frost.every(p => ['heal', 'energy', 'haste'].includes(p.reward))).toBe(true);

    const ash = tacticalRoomBreakables('run-2', 'kiln', 1500, false, 'ashwood');
    expect(ash.some(p => p.tactical === 'cask')).toBe(true);
    expect(ash.some(p => p.tactical === 'barricade')).toBe(true);
  });

  it('isolates legacy V6 in-progress saves from v7Arena while stamping new departures', () => {
    const storage = memoryStorage();
    const camp = Campaign.newGame('swordsman', 'standard', storage);
    expect(camp.enterDelve('dungeon', 'standard')).toBe(true);
    expect(camp.state.run?.v7Arena).toBe(1);

    // Save with v7Arena + bargains + roomArchetypes survives restoreCampaign intact.
    camp.state.run!.bargains = ['blood_debt'];
    camp.state.run!.roomArchetypes = { 'vault-1': 'combat', 'vault-2': 'elite' };
    camp.save();
    const reloaded = restoreCampaign(JSON.parse(storage.getItem(SAVE_KEY)!), null)!;
    expect(reloaded.run?.v7Arena).toBe(1);
    expect(reloaded.run?.bargains).toEqual(['blood_debt']);
    expect(reloaded.run?.roomArchetypes).toEqual({ 'vault-1': 'combat', 'vault-2': 'elite' });

    // Legacy V6 save in progress WITHOUT v7Arena stays strictly isolated without v7Arena mutation.
    const rawV6 = JSON.parse(storage.getItem(SAVE_KEY)!);
    delete rawV6.run.v7Arena;
    delete rawV6.run.bargains;
    delete rawV6.run.roomArchetypes;
    const restoredLegacy = restoreCampaign(rawV6, null)!;
    expect(restoredLegacy.run).not.toBeNull();
    expect(restoredLegacy.run?.v7Arena).toBeUndefined();
    expect(restoredLegacy.run?.bargains).toBeUndefined();
    expect(restoredLegacy.run?.roomArchetypes).toBeUndefined();
  });

  it('triggers universal wall_slam on room edge & intact barricade with hitstop, bounce launch, +20% poise chip & Xiaohe blessing', () => {
    const sim = makeCombat({
      playerX: 900,
      enemies: [makeSpawn('r/mob0', 1236, 448, false)],
      width: 1280,
      npcBlessing: 'xiaohe',
    });
    sim.player.stamina = 40;
    const foe = sim.enemies[0];
    const initialPoise = foe.maxPoise;
    foe.poise = initialPoise;
    foe.stagger = 0.5;
    foe.vx = 250; // >= 220

    const ev = stepSim(sim, 1);
    const slam = ev.find(e => e.type === 'action' && e.kind === 'wall-slam' && e.targetId === foe.uid);
    expect(slam).toBeDefined();
    expect(slam?.actorId).toBe(sim.player.uid);
    expect(sim.snapshot.hitstop).toBeGreaterThanOrEqual(0.045);
    expect(foe.vz).toBeGreaterThanOrEqual(185);
    expect(foe.z).toBeGreaterThan(0);
    expect(foe.poise).toBeLessThanOrEqual(initialPoise - Math.round(initialPoise * 0.2));
    // Xiaohe Lv5 blessing grants +8 stamina and 1.5s swiftness
    expect(sim.player.stamina).toBeGreaterThanOrEqual(48);
    expect(sim.player.statuses.pickupHaste).toBeGreaterThanOrEqual(1.4);
    sim.dispose();

    // Barricade wall_slam collision
    const barSim = makeCombat({
      playerX: 300,
      enemies: [makeSpawn('r/mob1', 610, 448, false)],
      barricades: [{ id: 'bar-1', x: 640, y: 448, intact: true }],
    });
    const bFoe = barSim.enemies[0];
    bFoe.stagger = 0.5;
    bFoe.vx = 300;
    const barEv = stepSim(barSim, 2);
    const barSlam = barEv.find(e => e.type === 'action' && e.kind === 'wall-slam' && e.targetId === bFoe.uid);
    expect(barSlam).toBeDefined();
    expect(bFoe.vz).toBeGreaterThanOrEqual(185);
    barSim.dispose();

    // Bosses do NOT trigger wall-slam
    const bossSim = makeCombat({
      playerX: 900,
      enemies: [makeSpawn('r/boss', 1236, 448, true)],
      width: 1280,
    });
    const boss = bossSim.enemies[0];
    boss.stagger = 0.5;
    boss.vx = 450;
    const bossEv = stepSim(bossSim, 4);
    expect(bossEv.some(e => e.type === 'action' && e.kind === 'wall-slam')).toBe(false);
    bossSim.dispose();
  });

  it('triggers all 4 tactical destructibles (cask, frost_pillar, bell_post, barricade projectile block)', () => {
    // 1. Cask: AoE ember blast + burn + upward launch
    const caskSim = makeCombat({
      playerX: 250,
      enemies: [makeSpawn('r/cask0', 540, 448, false)],
    });
    const cFoe = caskSim.enemies[0];
    const hpBefore = cFoe.hp;
    expect(caskSim.triggerTacticalProp('cask', 500, 448, 1)).toBe(true);
    const caskEv = caskSim.drainEvents();
    expect(caskEv.some(e => e.type === 'action' && e.kind === 'prop-cask')).toBe(true);
    expect(cFoe.hp).toBeLessThan(hpBefore);
    expect(cFoe.statuses.burn).toBeGreaterThan(0);
    expect(cFoe.vz).toBeGreaterThanOrEqual(185);
    caskSim.dispose();

    // 2. Frost pillar: directional frost cone slows/chills enemy in front, ignores behind
    const frostSim = makeCombat({
      playerX: 300,
      enemies: [
        makeSpawn('r/front', 620, 448, false),
        makeSpawn('r/behind', 360, 448, false),
      ],
    });
    expect(frostSim.triggerTacticalProp('frost_pillar', 500, 448, 1)).toBe(true);
    const [frontFoe, behindFoe] = frostSim.enemies;
    expect(frontFoe.statuses.slow).toBeGreaterThan(0);
    expect(behindFoe.statuses.slow || 0).toBe(0);
    frostSim.dispose();

    // 3. Bell post: wide interrupt wave + 25 poise chip + opening
    const bellSim = makeCombat({
      playerX: 300,
      enemies: [makeSpawn('r/bell0', 640, 448, false)],
    });
    const bFoe = bellSim.enemies[0];
    const bPoise = bFoe.maxPoise;
    bFoe.poise = bPoise;
    expect(bellSim.triggerTacticalProp('bell_post', 500, 448, 1)).toBe(true);
    expect(bFoe.poise).toBeLessThanOrEqual(Math.max(0, bPoise - 25));
    expect(bFoe.statuses.opening).toBeGreaterThanOrEqual(1.8);
    bellSim.dispose();

    // 4. Barricade blocks enemy horizontal projectiles while intact
    const barSim = makeCombat({
      playerX: 220,
      enemies: [makeSpawn('r/archer', 760, 448, false, 'cinderbow')],
      barricades: [{ id: 'bar-cover', x: 460, y: 448, intact: true }],
    });
    const fx = (barSim as unknown as {
      fx: {
        shoot: (opts: {
          kind: string;
          origin: { x: number; y: number; z: number };
          face: -1 | 1;
          speed: number;
          range: number;
          radius: number;
          hit: { attacker: typeof barSim.enemies[0]; move: string; dir: -1 | 1; element: string; amount: number; poise: number; knock: number };
        }) => void;
      };
    }).fx;
    const archer = barSim.enemies[0];
    fx.shoot({
      kind: 'enemy-bolt',
      origin: { x: 520, y: 448, z: 42 },
      face: -1,
      speed: 600,
      range: 500,
      radius: 14,
      hit: { attacker: archer, move: 'cinderbow-0', dir: -1, element: 'fire', amount: 25, poise: 10, knock: 20 },
    });
    const pHpBefore = barSim.player.hp;
    const blockEv = stepSim(barSim, 15);
    expect(blockEv.some(e => e.type === 'action' && e.kind === 'barricade-block')).toBe(true);
    expect(barSim.player.hp).toBe(pHpBefore);
    // Once shattered, barricade marks itself broken
    expect(barSim.triggerTacticalProp('barricade', 460, 448, 1)).toBe(true);
    barSim.dispose();
  });

  it('activates opt-in 6-biome shared hazards (kiln_fire, tide_sluice, forge_hammer, oath_obelisk)', () => {
    // Kiln fire burns & chips poise of enemy in active lane
    const kiln = makeCombat({
      playerX: 200,
      enemies: [makeSpawn('r/k0', 600, 390, false)],
      biomeHazard: 'kiln_fire',
    });
    const kFoe = kiln.enemies[0];
    const kPoise = kFoe.poise;
    stepSim(kiln, 230); // ~3.83s -> fires first surge on upper lane (y <= 448)
    expect(kFoe.statuses.burn).toBeGreaterThan(0);
    expect(kFoe.poise).toBeLessThan(kPoise);
    kiln.dispose();

    // Tide sluice wets enemy in lane
    const tide = makeCombat({
      playerX: 200,
      enemies: [makeSpawn('r/t0', 600, 390, false)],
      biomeHazard: 'tide_sluice',
    });
    const tFoe = tide.enemies[0];
    stepSim(tide, 250);
    expect(tFoe.statuses.wet).toBeGreaterThan(0);
    tide.dispose();

    // Forge hammer crushes poise of enemy in center zone
    const forge = makeCombat({
      playerX: 200,
      enemies: [makeSpawn('r/f0', 640, 448, false)],
      biomeHazard: 'forge_hammer',
    });
    const fFoe = forge.enemies[0];
    const fPoise = fFoe.maxPoise;
    fFoe.poise = fPoise;
    let hammerFired = false;
    for (let i = 0; i < 260; i++) {
      fFoe.x = 640; // keep foe inside center anvil zone while waiting for hammer cycle
      const ev = stepSim(forge, 1);
      if (ev.some(e => e.type === 'action' && e.kind === 'biome-hazard' && e.moveId === 'forge_hammer')) {
        hammerFired = true;
        break;
      }
    }
    expect(hammerFired).toBe(true);
    expect(fFoe.poise).toBeLessThan(fPoise);
    forge.dispose();

    // Oath obelisk shields nearby foes until shattered by slamming a foe into it
    const obelisk = makeCombat({
      playerX: 400,
      enemies: [makeSpawn('r/o0', 760, 448, false)],
      width: 1280,
      biomeHazard: 'oath_obelisk',
    });
    const oFoe = obelisk.enemies[0];
    stepSim(obelisk, 2);
    expect(oFoe.statuses.obeliskShield).toBeGreaterThan(0);
    // Slam enemy into the obelisk at x ≈ 794
    oFoe.x = 768;
    oFoe.stagger = 0.6;
    oFoe.vx = 320;
    const shatterEv = stepSim(obelisk, 4);
    expect(shatterEv.some(e => e.type === 'action' && e.kind === 'biome-hazard' && e.moveId === 'oath_obelisk' && e.phase === 'shatter')).toBe(true);
    expect(oFoe.statuses.obeliskShield || 0).toBe(0);
    obelisk.dispose();
  });

  it('enforces midCombat vs postClear object inspection, idempotent resolveCursedBargain & deduplicated collectRoomEcho', () => {
    const storage = memoryStorage();
    const camp = Campaign.newGame('swordsman', 'standard', storage);
    camp.state.quests.q1 = 'active';
    expect(camp.enterDungeon('rootcourt', 'standard')).toBe(true);

    // Inject a postClear object and a midCombat object into the current room for deterministic testing
    const room = camp.currentRoom()!;
    const origObjects = room.objects;
    room.objects = [
      ...(origObjects ?? []),
      { id: 'test_post_clear', name: '战后匣', prop: 'vault-chest', x: 300, y: 448, message: '战后开启', optional: true },
      { id: 'test_mid_combat', name: '破阵灯柱', prop: 'ritual_beacon', x: 340, y: 448, message: '灯柱熄灭', optional: true, midCombat: true },
    ];
    try {
      // Enemies are alive right now
      expect(camp.spawns().length).toBeGreaterThan(0);
      // postClear object is rejected while enemies remain alive
      expect(camp.inspectObject('test_post_clear', { x: 300, y: 448 })).toBe(false);
      // midCombat object is allowed while enemies remain alive, and idempotent on 2nd call
      expect(camp.inspectObject('test_mid_combat', { x: 340, y: 448 })).toBe(true);
      expect(camp.inspectObject('test_mid_combat', { x: 340, y: 448 })).toBe(false);
    } finally {
      room.objects = origObjects;
    }

    // Cursed bargain: blood_debt applies real risk/reward and is strictly idempotent per room
    const baseMaxHp = camp.getLoadout().stats.maxHp;
    const baseCritDmg = camp.getLoadout().stats.critDamage ?? 1.5;
    expect(camp.resolveCursedBargain('blood_debt')).toBe(true);
    expect(camp.resolveCursedBargain('ember_ward')).toBe(false); // same room idempotency
    expect(camp.state.run?.bargains).toEqual(['blood_debt']);
    expect(camp.state.telemetry?.lastAltarBargain).toBe('blood_debt');
    const afterLoadout = camp.getLoadout();
    expect(afterLoadout.stats.maxHp).toBe(Math.max(50, Math.round(baseMaxHp * 0.75)));
    expect(afterLoadout.passives.leech).toBeGreaterThanOrEqual(0.12);
    expect(afterLoadout.stats.critDamage).toBeCloseTo(baseCritDmg + 0.3, 2);

    // Room echo relic collection: deduplicated into state.lore + awards runes
    const echo = roomEchoRelic('ashwood', 0)!;
    const runesBefore = camp.state.runes;
    expect(camp.collectRoomEcho(echo.text, echo.id)).toBe(true);
    expect(camp.state.lore.filter(l => l === echo.text)).toHaveLength(1);
    expect(camp.state.runes).toBeGreaterThan(runesBefore);
    // Idempotent on repeat call
    const runesAfterFirst = camp.state.runes;
    expect(camp.collectRoomEcho(echo.text, echo.id)).toBe(false);
    expect(camp.state.lore.filter(l => l === echo.text)).toHaveLength(1);
    expect(camp.state.runes).toBe(runesAfterFirst);
  });
});
