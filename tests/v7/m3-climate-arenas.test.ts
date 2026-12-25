import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import worldContent from '../../src/data/world-content.json';
import {
  ALL_BIOME_CLIMATE_IDS,
  BIOME_MIST_DEPTH,
  BIOME_PARTICLE_DEPTH,
  biomeClimateProfile,
  normalizeBiomeRegion,
  updateBiomeParticles,
  type AtmosphereMistLike,
  type AtmosphereParticleLike,
} from '../../src/game/vfx/BiomeAtmosphere';
import { CombatEffects } from '../../src/game/vfx/CombatEffects';
import { livingScenery, paintLivingPatch } from '../../src/game/animation/stageDepth';
import { roomPaintings } from '../../src/game/animation/roomPaintings';
import { Backdrop } from '../../src/game/animation/Backdrop';
import { shadowPlane } from '../../src/game/animation/stageGrade';
import { VAULT_ROOM } from '../../src/game/animation/vaultArt';
import type { CombatSnapshot } from '../../src/shared/types';

vi.mock('phaser', () => ({
  default: {
    BlendModes: { NORMAL: 0, ADD: 1 },
    TintModes: { MULTIPLY: 0, FILL: 1 },
    Textures: { FilterMode: { LINEAR: 1 } },
    WEBGL: 2,
    Renderer: { WebGL: { RenderNodes: { BatchHandlerQuadSingle: class {}, RenderNode: class {} } } },
  },
}));

const LEGACY_WARM_EMBERS = new Set([0xfbbf24, 0xfb923c]);

function mockParticle(): AtmosphereParticleLike & {
  x: number;
  y: number;
  w: number;
  h: number;
  tint: number;
  alpha: number;
  rotation: number;
} {
  const p = {
    visible: false,
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    tint: 0,
    alpha: 0,
    rotation: 0,
    setPosition(x: number, y: number) {
      p.x = x;
      p.y = y;
      return p;
    },
    setDisplaySize(w: number, h: number) {
      p.w = w;
      p.h = h;
      return p;
    },
    setTint(tint: number) {
      p.tint = tint;
      return p;
    },
    setAlpha(alpha: number) {
      p.alpha = alpha;
      return p;
    },
    setVisible(v: boolean) {
      p.visible = v;
      return p;
    },
    setRotation(rad: number) {
      p.rotation = rad;
      return p;
    },
  };
  return p;
}

function mockMist(): AtmosphereMistLike & { tint: number; alpha: number; w: number; h: number } {
  const m = {
    visible: false,
    tint: 0,
    alpha: 0,
    w: 0,
    h: 0,
    setPosition() {
      return m;
    },
    setDisplaySize(w: number, h: number) {
      m.w = w;
      m.h = h;
      return m;
    },
    setTint(tint: number) {
      m.tint = tint;
      return m;
    },
    setAlpha(alpha: number) {
      m.alpha = alpha;
      return m;
    },
    setVisible(v: boolean) {
      m.visible = v;
      return m;
    },
  };
  return m;
}

function makeMockScene(loadedTextures: string[] = []) {
  const texSet = new Map<string, { width: number; height: number }>();
  for (const key of loadedTextures) texSet.set(key, { width: 1536, height: 768 });
  const registry = new Map<string, unknown>();
  const images: Array<{
    key: string;
    name: string;
    depth: number;
    visible: boolean;
    tint: number;
    alpha: number;
    x: number;
    y: number;
    displayWidth: number;
    displayHeight: number;
    rotation: number;
  }> = [];

  const makeObj = (x: number, y: number, key: string, w = 48, h = 48) => {
    const o = {
      key,
      name: '',
      depth: 0,
      visible: true,
      tint: 0xffffff,
      alpha: 1,
      x,
      y,
      width: w,
      height: h,
      displayWidth: w,
      displayHeight: h,
      rotation: 0,
      scrollFactorX: 1,
      scrollFactorY: 1,
      tilePositionX: 0,
      tileScaleX: 1,
      tileScaleY: 1,
      tintTopLeft: 0xffffff,
      texture: { key, getSourceImage: () => texSet.get(key) ?? { width: w, height: h }, source: [] },
      setPosition(nx: number, ny: number) {
        o.x = nx;
        o.y = ny;
        return o;
      },
      setX(nx: number) {
        o.x = nx;
        return o;
      },
      setY(ny: number) {
        o.y = ny;
        return o;
      },
      setDepth(d: number) {
        o.depth = d;
        return o;
      },
      setName(n: string) {
        o.name = n;
        return o;
      },
      setDisplaySize(dw: number, dh: number) {
        o.displayWidth = dw;
        o.displayHeight = dh;
        return o;
      },
      setScale(sx: number, sy = sx) {
        o.displayWidth = o.width * sx;
        o.displayHeight = o.height * sy;
        return o;
      },
      setOrigin() {
        return o;
      },
      setTint(t: number) {
        o.tint = t;
        o.tintTopLeft = t;
        return o;
      },
      setBlendMode() {
        return o;
      },
      setScrollFactor(sx: number, sy = sx) {
        o.scrollFactorX = sx;
        o.scrollFactorY = sy;
        return o;
      },
      setAlpha(a: number) {
        o.alpha = a;
        return o;
      },
      setRotation(r: number) {
        o.rotation = r;
        return o;
      },
      setVisible(v: boolean) {
        o.visible = v;
        return o;
      },
      setFlipX() {
        return o;
      },
      destroy() {
        o.visible = false;
      },
    };
    images.push(o);
    return o;
  };

  const makeGraphics = () => {
    const g: Record<string, unknown> = { visible: true, commandBuffer: [] as number[] };
    const proxy = new Proxy(g, {
      get(target, prop) {
        if (prop in target) return target[prop as string];
        return (...args: unknown[]) => {
          if (prop === 'setVisible') target.visible = !!args[0];
          if (prop === 'clear') (target.commandBuffer as number[]).length = 0;
          return proxy;
        };
      },
    });
    return proxy;
  };

  const scene = {
    sys: { settings: { key: 'Dungeon' }, updateList: { remove() {} }, game: { renderer: { type: 1 } } },
    registry: {
      get: (k: string) => registry.get(k),
      set: (k: string, v: unknown) => {
        registry.set(k, v);
      },
    },
    cameras: { main: { worldView: { left: 0, right: 1280, top: 0, bottom: 720 } } },
    add: {
      image: (x: number, y: number, key: string) => {
        const size = texSet.get(key);
        return makeObj(x, y, key, size?.width ?? 48, size?.height ?? 48);
      },
      tileSprite: (x: number, y: number, w: number, h: number, key: string) => makeObj(x, y, key, w, h),
      graphics: () => makeGraphics(),
      particles: () => makeGraphics(),
      rectangle: (x: number, y: number, w: number, h: number) => makeObj(x, y, '__RECT', w, h),
    },
    textures: {
      exists: (k: string) => texSet.has(k),
      get: (k: string) => ({
        key: k,
        source: [],
        getSourceImage: () => texSet.get(k),
        setFilter() {},
      }),
      remove: (k: string) => {
        texSet.delete(k);
      },
      createCanvas: undefined,
    },
  };
  return { scene: scene as unknown as Phaser.Scene, registry, images, texSet };
}

function minimalFrame(time: number, width = 1280): CombatSnapshot {
  return {
    time,
    width,
    player: {
      uid: 'player',
      definitionId: 'hero',
      team: 'player',
      name: 'Hero',
      x: 320,
      y: 440,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      dir: 1,
      hp: 100,
      maxHp: 100,
      stamina: 100,
      maxStamina: 100,
      poise: 100,
      maxPoise: 100,
      pose: 'idle',
      poseTime: 0,
      action: null,
      statuses: {},
      dead: false,
      invulnerable: 0,
      hitFlash: 0,
      stagger: 0,
      boss: false,
      elite: false,
      phase: 1,
      scale: 1,
      color: '#d9c7a1',
      visualId: 'hero_sword',
    },
    enemies: [],
    projectiles: [],
    zones: [],
    combo: 0,
    comboDamage: 0,
    hitstop: 0,
    complete: false,
    training: false,
    objects: 0,
  };
}

describe('V7-M3 Biome Atmosphere Controller', () => {
  it('provides distinct climate profiles for all 11 regions and normalizes unknown ids to sanctuary', () => {
    expect(ALL_BIOME_CLIMATE_IDS).toHaveLength(11);
    for (const id of ALL_BIOME_CLIMATE_IDS) {
      const p = biomeClimateProfile(id);
      expect(p.id).toBe(id);
      expect(p.palette).toHaveLength(3);
      expect(p.scale[0]).toBeGreaterThan(0);
      expect(p.scale[1]).toBeGreaterThan(0);
      expect(p.mistAlpha).toBeGreaterThan(0);
      expect(p.mistAlpha).toBeLessThanOrEqual(0.15);
    }
    expect(normalizeBiomeRegion(undefined)).toBe('sanctuary');
    expect(normalizeBiomeRegion('unknown-zone')).toBe('sanctuary');
  });

  it('eliminates warm orange ember tints in frostpeak, frostwatch, drowned, moonquay, bellcrypt, greyharbor, and vault', () => {
    const coolRegions = ['frostpeak', 'frostwatch', 'drowned', 'moonquay', 'bellcrypt', 'greyharbor', 'vault'] as const;
    for (const region of coolRegions) {
      const p = biomeClimateProfile(region);
      for (const tint of p.palette) {
        expect(LEGACY_WARM_EMBERS.has(tint)).toBe(false);
      }
    }

    // Distinct directional kinematics
    const rain = biomeClimateProfile('bellcrypt');
    expect(rain.kind).toBe('rain');
    expect(rain.vy).toBeGreaterThan(150);
    expect(rain.scale[1]).toBeGreaterThan(rain.scale[0] * 4);
    expect(rain.rotation).not.toBe(0);

    const snow = biomeClimateProfile('frostpeak');
    expect(snow.kind).toBe('snow');
    expect(snow.vy).toBeGreaterThan(20);
    expect(snow.vx).toBeLessThan(0);

    const fireflies = biomeClimateProfile('drowned');
    expect(fireflies.kind).toBe('fireflies');
    expect(fireflies.vy).toBeLessThan(0);

    const sparks = biomeClimateProfile('sunforge');
    expect(sparks.kind).toBe('sparks');
    expect(sparks.vy).toBeLessThan(biomeClimateProfile('sanctuary').vy * 2);

    const throne = biomeClimateProfile('throne');
    expect(throne.kind).toBe('gold_dust');
    expect(throne.vy).toBeLessThan(0);
  });

  it('reuses sprite pool with zero allocations, stays strictly behind actors/ground tells, and honors effects/reducedFlash', () => {
    expect(BIOME_PARTICLE_DEPTH).toBeLessThan(shadowPlane);
    expect(BIOME_MIST_DEPTH).toBeLessThan(BIOME_PARTICLE_DEPTH);

    const pool = Array.from({ length: 12 }, () => mockParticle());
    const mist = mockMist();
    const snow = biomeClimateProfile('frostpeak');

    updateBiomeParticles(pool, snow, 1.5, 1280, true, false, mist);
    expect(pool.every((p) => p.visible)).toBe(true);
    expect(pool.every((p) => snow.palette.includes(p.tint))).toBe(true);
    expect(mist.visible).toBe(true);
    expect(mist.tint).toBe(snow.mistColor);
    const fullAlphas = pool.map((p) => p.alpha);
    const fullMistAlpha = mist.alpha;

    updateBiomeParticles(pool, snow, 1.5, 1280, true, true, mist);
    expect(pool.every((p, idx) => p.alpha < fullAlphas[idx])).toBe(true);
    expect(mist.alpha).toBeLessThan(fullMistAlpha);

    updateBiomeParticles(pool, snow, 1.5, 1280, false, false, mist);
    expect(pool.every((p) => !p.visible)).toBe(true);
    expect(mist.visible).toBe(false);
  });

  it('drives CombatEffects ambient pool from Backdrop registry region without emitting orange embers in drowned/frostpeak/bellcrypt', () => {
    const env = makeMockScene(['vfx:soft-dot', 'bg:drowned', 'floor:drowned']);
    const backdrop = new Backdrop(env.scene, 'drowned', 1280);
    expect(env.registry.get('ash:biomeRegion')).toBe('drowned');

    const fx = new CombatEffects(
      env.scene,
      { effects: true, reducedFlash: false, reducedShake: true, muted: true },
      false,
      false,
    );
    const beforeCount = env.images.length;
    fx.sync(minimalFrame(1.0), 1 / 60);
    fx.sync(minimalFrame(2.0), 1 / 60);
    expect(env.images.length).toBe(beforeCount); // 0 per-frame sprite allocations

    const particles = env.images.filter((im) => im.key === 'vfx:soft-dot' && im.depth === BIOME_PARTICLE_DEPTH);
    expect(particles.length).toBeGreaterThan(0);
    const drownedPalette = biomeClimateProfile('drowned').palette;
    for (const p of particles) {
      expect(p.visible).toBe(true);
      expect(drownedPalette).toContain(p.tint);
      expect(LEGACY_WARM_EMBERS.has(p.tint)).toBe(false);
      expect(p.depth).toBeLessThan(shadowPlane);
    }

    // Switching region via setRegion updates tints cleanly in-place
    fx.setRegion('bellcrypt');
    fx.sync(minimalFrame(3.0), 1 / 60);
    const rainPalette = biomeClimateProfile('bellcrypt').palette;
    expect(particles.every((p) => rainPalette.includes(p.tint))).toBe(true);

    fx.destroy();
    backdrop.destroy();
  });
});

describe('V7-M3 livingScenery Micro-Animations', () => {
  const ALL_SEVEN_REGIONS = ['sanctuary', 'ashwood', 'bellcrypt', 'drowned', 'frostpeak', 'sunforge', 'throne'] as const;

  it('defines bounded livingScenery patches for all 7 regions', () => {
    for (const region of ALL_SEVEN_REGIONS) {
      const patch = livingScenery[region];
      expect(patch, `missing livingScenery for ${region}`).toBeDefined();
      expect(patch.x).toBeGreaterThanOrEqual(0);
      expect(patch.y).toBeGreaterThanOrEqual(0);
      expect(patch.w).toBeGreaterThan(20);
      expect(patch.h).toBeGreaterThan(20);
      expect(patch.x + patch.w).toBeLessThanOrEqual(768);
      expect(patch.y + patch.h).toBeLessThanOrEqual(512);
      expect(patch.frames).toBeGreaterThanOrEqual(12);
      expect(patch.period).toBeGreaterThan(500);
    }
  });

  it('paints all 7 livingScenery kinds cleanly with zero edge displacement on patch borders', () => {
    for (const region of ALL_SEVEN_REGIONS) {
      const p = livingScenery[region];
      const srcPixels = new Uint8ClampedArray(p.w * p.h * 4);
      for (let y = 0; y < p.h; y++) {
        for (let x = 0; x < p.w; x++) {
          const idx = (y * p.w + x) * 4;
          srcPixels[idx] = (x * 3) & 255;
          srcPixels[idx + 1] = (y * 5) & 255;
          srcPixels[idx + 2] = ((x + y) * 2) & 255;
          srcPixels[idx + 3] = 255;
        }
      }
      let outImage: { width: number; height: number; data: Uint8ClampedArray } | undefined;
      const fakeCtx = {
        drawImage() {},
        getImageData: () => ({ data: srcPixels }),
        createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: (img: { width: number; height: number; data: Uint8ClampedArray }) => {
          outImage = img;
        },
      } as unknown as CanvasRenderingContext2D;

      paintLivingPatch(fakeCtx, {} as CanvasImageSource, p);
      expect(outImage).toBeDefined();
      expect(outImage!.width).toBe(p.w * 4);
      expect(outImage!.height).toBe(p.h * Math.ceil(p.frames / 4));
      // Top-left border pixel (0,0) on frame 1 must stay identical to source pixel (0,0) (seamless edge).
      const f1Origin = p.w * 4;
      expect(outImage!.data[f1Origin]).toBe(srcPixels[0]);
      expect(outImage!.data[f1Origin + 1]).toBe(srcPixels[1]);
      expect(outImage!.data[f1Origin + 2]).toBe(srcPixels[2]);
      expect(outImage!.data[f1Origin + 3]).toBe(255);
    }
  });
});

describe('V7-M3 Post-Act-2 Boss Arena Paintings & Backdrop Fallback', () => {
  const STORY_BOSS_ROOMS = [
    { sceneId: 'd_rootcourt_chief', region: 'ashwood', texture: 'bg:herl-rootcourt' },
    { sceneId: 'd_belltower_chief', region: 'bellcrypt', texture: 'bg:bell-vault' },
    { sceneId: 'd_tidalwell_chief', region: 'drowned', texture: 'bg:v7-arena-tidalwell' },
    { sceneId: 'd_bonepass_chief', region: 'frostpeak', texture: 'bg:v7-arena-bonepass' },
    { sceneId: 'd_sunworks_chief', region: 'sunforge', texture: 'bg:v7-arena-sunworks' },
    { sceneId: 'd_hollowthrone_chief', region: 'throne', texture: 'bg:v7-arena-hollowthrone' },
  ] as const;

  it('registers dedicated roomPaintings for all 6 story boss chief rooms matching world-content.json', () => {
    const dungeons = Object.values(worldContent.dungeons as Record<string, { boss?: string; region: string; rooms: Array<{ chief?: boolean; sceneId?: string }> }>);
    const storyChiefSceneIds = dungeons
      .filter((d) => !!d.boss)
      .flatMap((d) => d.rooms.filter((r) => r.chief).map((r) => r.sceneId));

    for (const boss of STORY_BOSS_ROOMS) {
      expect(storyChiefSceneIds).toContain(boss.sceneId);
      const entry = roomPaintings[boss.sceneId];
      expect(entry, `missing roomPainting for ${boss.sceneId}`).toBeDefined();
      expect(entry.region).toBe(boss.region);
      expect(entry.texture).toBe(boss.texture);
      expect(entry.name.length).toBeGreaterThan(0);
    }
  });

  it('renders V7 boss arena paintings when loaded and falls back gracefully when absent in mocks', () => {
    for (const boss of STORY_BOSS_ROOMS.slice(2)) {
      // Loaded case: mounts single-piece boss arena painting
      const loaded = makeMockScene([boss.texture]);
      const arena = new Backdrop(loaded.scene, boss.region, 1480, undefined, boss.sceneId);
      expect(loaded.images[0]?.key).toBe(boss.texture);
      expect(loaded.images[0]?.displayWidth).toBe(1480);
      expect(loaded.images[0]?.displayHeight).toBe(720);
      expect(loaded.registry.get('ash:biomeRegion')).toBe(boss.region);
      arena.destroy();

      // Unloaded mock case: gracefully falls back to region backdrop without throwing
      const mockOnly = makeMockScene([]);
      expect(() => {
        const fallback = new Backdrop(mockOnly.scene, boss.region, 1280, undefined, boss.sceneId);
        fallback.sync(120);
        fallback.destroy();
      }).not.toThrow();
      expect(mockOnly.images[0]?.key).toBe('bg:' + boss.region);
    }

    // Vault room tags biomeRegion as 'vault'
    const vaultEnv = makeMockScene(['vault:nave', 'vault:paving']);
    const vaultBackdrop = new Backdrop(vaultEnv.scene, 'ashwood', 1600, undefined, VAULT_ROOM);
    expect(vaultEnv.registry.get('ash:biomeRegion')).toBe('vault');
    vaultBackdrop.destroy();
  });
});
