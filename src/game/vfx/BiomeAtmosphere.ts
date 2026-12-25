export type BiomeClimateId =
  | 'sanctuary'
  | 'ashwood'
  | 'bellcrypt'
  | 'greyharbor'
  | 'drowned'
  | 'moonquay'
  | 'frostpeak'
  | 'frostwatch'
  | 'sunforge'
  | 'throne'
  | 'vault';

export type BiomeParticleKind =
  | 'embers'
  | 'rain'
  | 'fireflies'
  | 'snow'
  | 'sparks'
  | 'gold_dust'
  | 'candle_dust';

/** Strictly behind shadowPlane (740), GroundEtching (747), foreground actors (1000+y), and warning tells (3900). */
export const BIOME_PARTICLE_DEPTH = 720;
/** Subtle horizon mist/light band above field:atmosphere (-684) and strictly behind actors & ground tells. */
export const BIOME_MIST_DEPTH = -682;

export interface BiomeClimateProfile {
  readonly id: BiomeClimateId;
  readonly kind: BiomeParticleKind;
  readonly palette: readonly [number, number, number];
  /** Horizontal drift speed in px/s (negative = blowing left, positive = blowing right). */
  readonly vx: number;
  /** Vertical drift speed in px/s (negative = rising, positive = falling). */
  readonly vy: number;
  /** Sinusoidal sway amplitude in px. */
  readonly swayAmp: number;
  /** Sinusoidal sway frequency in rad/s. */
  readonly swayFreq: number;
  /** Base particle display dimensions [sx, sy] in px. */
  readonly scale: readonly [number, number];
  /** Particle tilt angle in radians (e.g. slanted rain/snow streaks). */
  readonly rotation: number;
  readonly alphaMin: number;
  readonly alphaMax: number;
  readonly pulseFreq: number;
  /** Subtle ambient horizon mist / light-band tint color. */
  readonly mistColor: number;
  readonly mistAlpha: number;
  readonly yMin: number;
  readonly ySpan: number;
}

export const BIOME_CLIMATE_PROFILES: Readonly<Record<BiomeClimateId, BiomeClimateProfile>> = {
  sanctuary: {
    id: 'sanctuary',
    kind: 'embers',
    palette: [0xfbbf24, 0xf59e0b, 0xd6d3d1],
    vx: 14,
    vy: -16,
    swayAmp: 12,
    swayFreq: 1.4,
    scale: [4.4, 4.4],
    rotation: 0,
    alphaMin: 0.14,
    alphaMax: 0.36,
    pulseFreq: 2.4,
    mistColor: 0x78350f,
    mistAlpha: 0.08,
    yMin: 90,
    ySpan: 490,
  },
  ashwood: {
    id: 'ashwood',
    kind: 'embers',
    palette: [0xf97316, 0xea580c, 0xa8a29e],
    vx: 18,
    vy: -13,
    swayAmp: 16,
    swayFreq: 1.7,
    scale: [4.6, 4.6],
    rotation: 0,
    alphaMin: 0.16,
    alphaMax: 0.38,
    pulseFreq: 2.7,
    mistColor: 0x7c2d12,
    mistAlpha: 0.09,
    yMin: 80,
    ySpan: 500,
  },
  bellcrypt: {
    id: 'bellcrypt',
    kind: 'rain',
    palette: [0x93c5fd, 0x7dd3fc, 0x94a3b8],
    vx: -82,
    vy: 230,
    swayAmp: 3,
    swayFreq: 0.9,
    scale: [2.2, 16.5],
    rotation: 0.34,
    alphaMin: 0.18,
    alphaMax: 0.38,
    pulseFreq: 3.1,
    mistColor: 0x1e3a5f,
    mistAlpha: 0.10,
    yMin: 20,
    ySpan: 560,
  },
  greyharbor: {
    id: 'greyharbor',
    kind: 'rain',
    palette: [0x93c5fd, 0x64748b, 0xcbd5e1],
    vx: -68,
    vy: 195,
    swayAmp: 4,
    swayFreq: 0.85,
    scale: [2.2, 14.5],
    rotation: 0.33,
    alphaMin: 0.16,
    alphaMax: 0.34,
    pulseFreq: 2.8,
    mistColor: 0x1e293b,
    mistAlpha: 0.10,
    yMin: 20,
    ySpan: 560,
  },
  drowned: {
    id: 'drowned',
    kind: 'fireflies',
    palette: [0x22d3ee, 0x5eead4, 0xbae6fd],
    vx: 8,
    vy: -15,
    swayAmp: 22,
    swayFreq: 1.35,
    scale: [5.4, 5.4],
    rotation: 0,
    alphaMin: 0.16,
    alphaMax: 0.44,
    pulseFreq: 2.2,
    mistColor: 0x0e7490,
    mistAlpha: 0.09,
    yMin: 70,
    ySpan: 510,
  },
  moonquay: {
    id: 'moonquay',
    kind: 'fireflies',
    palette: [0x38bdf8, 0x5eead4, 0xe0f2fe],
    vx: 6,
    vy: -12,
    swayAmp: 19,
    swayFreq: 1.2,
    scale: [5.2, 5.2],
    rotation: 0,
    alphaMin: 0.15,
    alphaMax: 0.40,
    pulseFreq: 2.0,
    mistColor: 0x0c4a6e,
    mistAlpha: 0.09,
    yMin: 75,
    ySpan: 500,
  },
  frostpeak: {
    id: 'frostpeak',
    kind: 'snow',
    palette: [0xe0f2fe, 0xbae6fd, 0xffffff],
    vx: -64,
    vy: 48,
    swayAmp: 18,
    swayFreq: 1.6,
    scale: [5.2, 5.2],
    rotation: 0.42,
    alphaMin: 0.22,
    alphaMax: 0.48,
    pulseFreq: 1.9,
    mistColor: 0x075985,
    mistAlpha: 0.09,
    yMin: 24,
    ySpan: 560,
  },
  frostwatch: {
    id: 'frostwatch',
    kind: 'snow',
    palette: [0xdbeafe, 0xbae6fd, 0xf8fafc],
    vx: -48,
    vy: 38,
    swayAmp: 15,
    swayFreq: 1.4,
    scale: [5.0, 5.0],
    rotation: 0.36,
    alphaMin: 0.20,
    alphaMax: 0.44,
    pulseFreq: 1.7,
    mistColor: 0x1e3a8a,
    mistAlpha: 0.08,
    yMin: 24,
    ySpan: 560,
  },
  sunforge: {
    id: 'sunforge',
    kind: 'sparks',
    palette: [0xffedd5, 0xf97316, 0xef4444],
    vx: 22,
    vy: -68,
    swayAmp: 14,
    swayFreq: 3.2,
    scale: [3.2, 7.6],
    rotation: -0.26,
    alphaMin: 0.22,
    alphaMax: 0.50,
    pulseFreq: 4.4,
    mistColor: 0x9a3412,
    mistAlpha: 0.11,
    yMin: 70,
    ySpan: 520,
  },
  throne: {
    id: 'throne',
    kind: 'gold_dust',
    palette: [0xfde68a, 0xe9d5ff, 0xfef3c7],
    vx: 5,
    vy: -9,
    swayAmp: 16,
    swayFreq: 1.05,
    scale: [4.8, 4.8],
    rotation: 0,
    alphaMin: 0.16,
    alphaMax: 0.42,
    pulseFreq: 1.8,
    mistColor: 0x4c1d95,
    mistAlpha: 0.09,
    yMin: 60,
    ySpan: 510,
  },
  vault: {
    id: 'vault',
    kind: 'candle_dust',
    palette: [0xa5f3fc, 0xcbd5e1, 0x94a3b8],
    vx: 7,
    vy: -8,
    swayAmp: 11,
    swayFreq: 0.95,
    scale: [4.2, 4.2],
    rotation: 0,
    alphaMin: 0.13,
    alphaMax: 0.32,
    pulseFreq: 1.6,
    mistColor: 0x164e63,
    mistAlpha: 0.08,
    yMin: 75,
    ySpan: 495,
  },
};

export const ALL_BIOME_CLIMATE_IDS: readonly BiomeClimateId[] = [
  'sanctuary',
  'ashwood',
  'bellcrypt',
  'greyharbor',
  'drowned',
  'moonquay',
  'frostpeak',
  'frostwatch',
  'sunforge',
  'throne',
  'vault',
];

export function normalizeBiomeRegion(region?: string): BiomeClimateId {
  if (region && Object.prototype.hasOwnProperty.call(BIOME_CLIMATE_PROFILES, region)) {
    return region as BiomeClimateId;
  }
  return 'sanctuary';
}

export function biomeClimateProfile(region?: string): BiomeClimateProfile {
  return BIOME_CLIMATE_PROFILES[normalizeBiomeRegion(region)];
}

export interface AtmosphereParticleLike {
  visible: boolean;
  setPosition(x: number, y: number): unknown;
  setDisplaySize(w: number, h: number): unknown;
  setTint(tint: number): unknown;
  setAlpha(alpha: number): unknown;
  setVisible(v: boolean): unknown;
  setRotation?(rad: number): unknown;
}

export interface AtmosphereMistLike {
  visible: boolean;
  setPosition?(x: number, y: number): unknown;
  setDisplaySize?(w: number, h: number): unknown;
  setTint?(tint: number): unknown;
  setAlpha(alpha: number): unknown;
  setVisible(v: boolean): unknown;
}

/**
 * Zero-allocation per-frame atmosphere updater. Reuses the pre-allocated sprite pool
 * and optional horizon mist band strictly behind foreground actors & ground tells.
 */
export function updateBiomeParticles(
  pool: readonly AtmosphereParticleLike[],
  profile: BiomeClimateProfile,
  time: number,
  width: number,
  effectsOn: boolean,
  reducedFlash: boolean,
  mistBand?: AtmosphereMistLike,
): void {
  const count = pool.length;
  if (!effectsOn) {
    for (let i = 0; i < count; i++) {
      if (pool[i].visible) pool[i].setVisible(false);
    }
    if (mistBand && mistBand.visible) mistBand.setVisible(false);
    return;
  }

  const w = width > 0 ? width : 1280;
  const flashScale = reducedFlash ? 0.55 : 1;
  const sxBase = profile.scale[0];
  const syBase = profile.scale[1];
  const vx = profile.vx;
  const vy = profile.vy;
  const swayAmp = profile.swayAmp;
  const swayFreq = profile.swayFreq;
  const yMin = profile.yMin;
  const ySpan = profile.ySpan;
  const rot = profile.rotation;
  const aMin = profile.alphaMin;
  const aRange = profile.alphaMax - aMin;
  const pFreq = profile.pulseFreq;
  const pal0 = profile.palette[0];
  const pal1 = profile.palette[1];
  const pal2 = profile.palette[2];

  for (let i = 0; i < count; i++) {
    const seed = i * 197.3;
    const speedMul = 0.72 + (i % 5) * 0.14;
    const rawX = seed * 1.7 + time * vx * speedMul + Math.sin(time * swayFreq + i * 1.37) * swayAmp;
    const mx = ((rawX % w) + w) % w;
    const rawY = seed * 3.1 + time * vy * speedMul;
    const my = yMin + (((rawY % ySpan) + ySpan) % ySpan);

    const pulse = 0.5 + 0.5 * Math.sin(time * pFreq + i * 1.7);
    const wave = reducedFlash ? 0.35 + pulse * 0.3 : pulse;
    const alpha = (aMin + aRange * wave) * flashScale * (i % 3 === 0 ? 1 : 0.78);
    const sizeMul = i % 5 === 0 ? 1.35 : i % 3 === 0 ? 1.12 : 0.85;
    const mod = i % 3;
    const tint = mod === 0 ? pal0 : mod === 1 ? pal1 : pal2;

    const im = pool[i];
    im.setPosition(mx, my);
    im.setDisplaySize(sxBase * sizeMul, syBase * sizeMul);
    im.setTint(tint);
    im.setAlpha(alpha);
    im.setRotation?.(rot);
    if (!im.visible) im.setVisible(true);
  }

  if (mistBand) {
    const mistBreath = reducedFlash ? 0.94 : 0.88 + 0.12 * Math.sin(time * 0.7);
    mistBand.setPosition?.(w * 0.5, 315);
    mistBand.setDisplaySize?.(w * 1.15, 250);
    mistBand.setTint?.(profile.mistColor);
    mistBand.setAlpha(profile.mistAlpha * (reducedFlash ? 0.5 : 1) * mistBreath);
    if (!mistBand.visible) mistBand.setVisible(true);
  }
}
