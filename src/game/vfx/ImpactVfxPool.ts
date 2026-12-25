import {isPoiseFracture} from '../animation/enemyContactRead';
import {advancedWeapon} from './disciplineInk';
import {weaponMove} from './WeaponArtInk';
import {releaseSocket} from '../animation/weaponGeometry';
import {hasDisciplineNormal} from './contactBodyInk';
import {lessonSource} from '../../data/lessons';
import {impactLabelFactory,colorImpactLabel,type ImpactLabel} from './impactNumberFont';
import Phaser from 'phaser';
import {CAST_AND_QUAKE_PAINT,castAndQuakeFrames} from './paintedProjectiles';
import type { ActorViewState, CombatEvent } from '../../shared/types';
import {anchorStroke,drawPlayerStroke,drawReadyEdge,hasPlayerStroke,type StrokeAnchor} from './playerStroke';
import { feelOf } from '../feel/impactPresentation';
import {WeaponReadoutClearance} from './weaponReadoutClearance';
import { damageCaption, damageStyle, damageTone, mergeableDamage, type DamageNumberValue, type DamageTone } from './damageNumberModel';
import {actorGeometry} from '../animation/ActorView';

export interface BladeTrailSpec {
  startAngleDeg: number;
  endAngleDeg: number;
  radiusX: number;
  radiusY: number;
  offsetX: number;
  offsetY: number;
  thickness: number;
  primaryColor: number;
  coreColor: number;
  glowColor: number;
  duration: number;
  isThrust?: boolean;
  isSlam?: boolean;
  isFlame?: boolean;
}

const SWORD_TRAILS: Record<string, BladeTrailSpec> = {
  // Blazing multi-layered tapered crescent ribbons for all 6 ground slashes.
  ground_1: {
    startAngleDeg: -125, endAngleDeg: 52, radiusX: 142, radiusY: 66, offsetX: 30, offsetY: -60,
    thickness: 28, primaryColor: 0xffb86c, coreColor: 0xffffff, glowColor: 0xf97316, duration: 0.16,
  },
  ground_2: {
    startAngleDeg: 112, endAngleDeg: -72, radiusX: 152, radiusY: 74, offsetX: 32, offsetY: -62,
    thickness: 32, primaryColor: 0x38bdf8, coreColor: 0xffffff, glowColor: 0x818cf8, duration: 0.17,
  },
  ground_3: {
    startAngleDeg: -14, endAngleDeg: 14, radiusX: 178, radiusY: 36, offsetX: 42, offsetY: -60,
    thickness: 30, primaryColor: 0x60a5fa, coreColor: 0xffffff, glowColor: 0x38e8ff, duration: 0.17,
    isThrust: true,
  },
  ground_4: {
    startAngleDeg: 138, endAngleDeg: -102, radiusX: 162, radiusY: 128, offsetX: 34, offsetY: -78,
    thickness: 38, primaryColor: 0xfbbf24, coreColor: 0xffffff, glowColor: 0xf97316, duration: 0.21,
  },
  ground_5: {
    startAngleDeg: -156, endAngleDeg: 108, radiusX: 170, radiusY: 78, offsetX: 28, offsetY: -64,
    thickness: 38, primaryColor: 0xfb7185, coreColor: 0xffffff, glowColor: 0xa855f7, duration: 0.20,
  },
  ground_6: {
    startAngleDeg: -152, endAngleDeg: 88, radiusX: 198, radiusY: 130, offsetX: 40, offsetY: -70,
    thickness: 52, primaryColor: 0xf43f5e, coreColor: 0xfef08a, glowColor: 0xf97316, duration: 0.28,
    isSlam: true, isFlame: true,
  },
  air_1: {
    startAngleDeg: -130, endAngleDeg: 55, radiusX: 128, radiusY: 68, offsetX: 24, offsetY: -56,
    thickness: 26, primaryColor: 0x38e8ff, coreColor: 0xffffff, glowColor: 0x6366f1, duration: 0.19,
  },
  air_2: {
    startAngleDeg: 110, endAngleDeg: -80, radiusX: 136, radiusY: 86, offsetX: 26, offsetY: -62,
    thickness: 28, primaryColor: 0x818cf8, coreColor: 0xffffff, glowColor: 0x38e8ff, duration: 0.21,
  },
  air_3: {
    startAngleDeg: -135, endAngleDeg: 95, radiusX: 162, radiusY: 126, offsetX: 30, offsetY: -46,
    thickness: 44, primaryColor: 0xf43f5e, coreColor: 0xffffff, glowColor: 0xa855f7, duration: 0.28,
    isSlam: true,
  },
  sword_lunge: {
    startAngleDeg: -20, endAngleDeg: 20, radiusX: 190, radiusY: 42, offsetX: 46, offsetY: -62,
    thickness: 34, primaryColor: 0x38e8ff, coreColor: 0xffffff, glowColor: 0x6366f1, duration: 0.23,
    isThrust: true,
  },
  sword_draw: {
    startAngleDeg: -145, endAngleDeg: 55, radiusX: 164, radiusY: 82, offsetX: 34, offsetY: -66,
    thickness: 38, primaryColor: 0xfbbf24, coreColor: 0xffffff, glowColor: 0x38e8ff, duration: 0.25,
  },
  sword_pivot: {
    startAngleDeg: 130, endAngleDeg: -65, radiusX: 146, radiusY: 74, offsetX: 28, offsetY: -64,
    thickness: 32, primaryColor: 0x38bdf8, coreColor: 0xffffff, glowColor: 0x818cf8, duration: 0.22,
  },
  sword_heavy: {
    startAngleDeg: -145, endAngleDeg: 85, radiusX: 188, radiusY: 124, offsetX: 40, offsetY: -72,
    thickness: 48, primaryColor: 0xf43f5e, coreColor: 0xfef08a, glowColor: 0xf97316, duration: 0.30,
    isFlame: true,
  },
  riposte: {
    startAngleDeg:-126,endAngleDeg:44,radiusX:103,radiusY:49,offsetX:31,offsetY:-57,
    thickness:15,primaryColor:0xefc57e,coreColor:0xffebc2,glowColor:0x87b2bd,duration:.14,
  },
  cinder_slash: {
    startAngleDeg: -145, endAngleDeg: 85, radiusX: 196, radiusY: 122, offsetX: 42, offsetY: -70,
    thickness: 50, primaryColor: 0xf43f5e, coreColor: 0xfef08a, glowColor: 0xf97316, duration: 0.32,
    isFlame: true,
  },
  sky_break: {
    startAngleDeg: 145, endAngleDeg: -115, radiusX: 174, radiusY: 150, offsetX: 38, offsetY: -86,
    thickness: 46, primaryColor: 0x38e8ff, coreColor: 0xffffff, glowColor: 0x0ea5e9, duration: 0.30,
  },
  ashen_step: {
    startAngleDeg: -12, endAngleDeg: 12, radiusX: 235, radiusY: 40, offsetX: 60, offsetY: -64,
    thickness: 40, primaryColor: 0x818cf8, coreColor: 0xffffff, glowColor: 0x6366f1, duration: 0.28,
    isThrust: true,
  },
  returning_wave: {
    startAngleDeg: 138, endAngleDeg: -72, radiusX: 184, radiusY: 96, offsetX: 38, offsetY: -68,
    thickness: 42, primaryColor: 0x22d3ee, coreColor: 0xffffff, glowColor: 0x10b981, duration: 0.28,
  },
  shore_break: {
    startAngleDeg: -152, endAngleDeg: 78, radiusX: 204, radiusY: 112, offsetX: 42, offsetY: -68,
    thickness: 48, primaryColor: 0x38bdf8, coreColor: 0xffffff, glowColor: 0x2dd4bf, duration: 0.30,
    isSlam: true,
  },
  swallow_blades: {
    startAngleDeg: -128, endAngleDeg: 48, radiusX: 162, radiusY: 80, offsetX: 32, offsetY: -68,
    thickness: 34, primaryColor: 0xfbbf24, coreColor: 0xffffff, glowColor: 0x38e8ff, duration: 0.24,
  },
  needle_rain: {
    startAngleDeg: 130, endAngleDeg: -85, radiusX: 178, radiusY: 110, offsetX: 34, offsetY: -76,
    thickness: 38, primaryColor: 0x38e8ff, coreColor: 0xffffff, glowColor: 0xfbbf24, duration: 0.26,
  },
  sword_recall: {
    startAngleDeg: -165, endAngleDeg: 105, radiusX: 190, radiusY: 88, offsetX: 24, offsetY: -66,
    thickness: 42, primaryColor: 0xa855f7, coreColor: 0xffffff, glowColor: 0xfbbf24, duration: 0.28,
  },
  moon_thrust: {
    startAngleDeg: -14, endAngleDeg: 14, radiusX: 245, radiusY: 44, offsetX: 54, offsetY: -64,
    thickness: 42, primaryColor: 0x38e8ff, coreColor: 0xffffff, glowColor: 0x818cf8, duration: 0.28,
    isThrust: true,
  },
  grave_dive: {
    startAngleDeg: -145, endAngleDeg: 95, radiusX: 192, radiusY: 136, offsetX: 34, offsetY: -54,
    thickness: 52, primaryColor: 0xf43f5e, coreColor: 0xffffff, glowColor: 0xf97316, duration: 0.32,
    isSlam: true, isFlame: true,
  },
  sword_comet: {
    startAngleDeg: -155, endAngleDeg: 95, radiusX: 210, radiusY: 140, offsetX: 38, offsetY: -58,
    thickness: 54, primaryColor: 0x38e8ff, coreColor: 0xffffff, glowColor: 0x818cf8, duration: 0.34,
    isSlam: true,
  },
  root_shatter: {
    startAngleDeg: -150, endAngleDeg: 85, radiusX: 205, radiusY: 126, offsetX: 38, offsetY: -68,
    thickness: 50, primaryColor: 0xf59e0b, coreColor: 0xfef08a, glowColor: 0xf43f5e, duration: 0.32,
    isSlam: true, isFlame: true,
  },
  sun_fall: {
    startAngleDeg: -155, endAngleDeg: 90, radiusX: 224, radiusY: 138, offsetX: 42, offsetY: -72,
    thickness: 56, primaryColor: 0xf97316, coreColor: 0xffffff, glowColor: 0xfbbf24, duration: 0.35,
    isSlam: true, isFlame: true,
  },
  silent_wheel: {
    startAngleDeg: -178, endAngleDeg: 155, radiusX: 178, radiusY: 74, offsetX: 18, offsetY: -64,
    thickness: 40, primaryColor: 0x818cf8, coreColor: 0xffffff, glowColor: 0x38e8ff, duration: 0.28,
  },
  frost_storm: {
    startAngleDeg: -178, endAngleDeg: 160, radiusX: 196, radiusY: 84, offsetX: 22, offsetY: -68,
    thickness: 44, primaryColor: 0x38e8ff, coreColor: 0xffffff, glowColor: 0xbae6fd, duration: 0.30,
  },
  star_cage: {
    startAngleDeg: -175, endAngleDeg: 150, radiusX: 200, radiusY: 90, offsetX: 36, offsetY: -66,
    thickness: 42, primaryColor: 0xa855f7, coreColor: 0xffffff, glowColor: 0x38e8ff, duration: 0.30,
  },
  sword_altar: {
    startAngleDeg: -165, endAngleDeg: 125, radiusX: 215, radiusY: 105, offsetX: 32, offsetY: -70,
    thickness: 48, primaryColor: 0xfbbf24, coreColor: 0xffffff, glowColor: 0xa855f7, duration: 0.34,
    isSlam: true,
  },
  ember_lance: {
    startAngleDeg: -15, endAngleDeg: 15, radiusX: 210, radiusY: 40, offsetX: 48, offsetY: -64,
    thickness: 36, primaryColor: 0xf97316, coreColor: 0xfef08a, glowColor: 0xf43f5e, duration: 0.25,
    isThrust: true, isFlame: true,
  },
  ember_hook: {
    startAngleDeg: -18, endAngleDeg: 18, radiusX: 195, radiusY: 38, offsetX: 44, offsetY: -62,
    thickness: 30, primaryColor: 0xf59e0b, coreColor: 0xfef08a, glowColor: 0xf43f5e, duration: 0.24,
    isThrust: true,
  },
  stance_draw: {
    startAngleDeg: -145, endAngleDeg: 62, radiusX: 175, radiusY: 86, offsetX: 34, offsetY: -66,
    thickness: 40, primaryColor: 0xfbbf24, coreColor: 0xffffff, glowColor: 0x38e8ff, duration: 0.26,
  },
  heel_break: {
    startAngleDeg: -120, endAngleDeg: 65, radiusX: 132, radiusY: 88, offsetX: 34, offsetY: -54,
    thickness: 36, primaryColor: 0xf97316, coreColor: 0xfef08a, glowColor: 0xf43f5e, duration: 0.24,
    isSlam: true,
  },
  sword_rise: {
    startAngleDeg: 138, endAngleDeg: -108, radiusX: 156, radiusY: 132, offsetX: 34, offsetY: -80,
    thickness: 40, primaryColor: 0x38e8ff, coreColor: 0xffffff, glowColor: 0x818cf8, duration: 0.26,
  },
  sword_crosswind: {
    startAngleDeg: -18, endAngleDeg: 18, radiusX: 182, radiusY: 42, offsetX: 44, offsetY: -60,
    thickness: 34, primaryColor: 0x38e8ff, coreColor: 0xffffff, glowColor: 0xa855f7, duration: 0.23,
    isThrust: true,
  },
  sword_charge: {
    startAngleDeg: -152, endAngleDeg: 85, radiusX: 210, radiusY: 132, offsetX: 42, offsetY: -72,
    thickness: 52, primaryColor: 0xfbbf24, coreColor: 0xffffff, glowColor: 0xf43f5e, duration: 0.32,
    isSlam: true, isFlame: true,
  },
};

const JOB_PALETTE: Record<string, [number, number, number]> = {
  paladin: [0xffc977, 0xffffff, 0xf97316],
  assassin: [0xc084fc, 0xffffff, 0xf43f5e],
  guardian: [0xfde68a, 0xffffff, 0x38bdf8],
  priest: [0xfb7185, 0xfef08a, 0xea580c],
  elementalist: [0x38e8ff, 0xffffff, 0xa855f7],
  swordsman: [0xfb923c, 0xffffff, 0xf43f5e],
  mage: [0x60a5fa, 0xffffff, 0xc084fc],
};

function resolveTrailSpec(moveId: string, kind?: string, element?: string, beat = 0): BladeTrailSpec | undefined {
  const direct = SWORD_TRAILS[lessonSource(moveId)];
  if (direct) return direct;
  const prefix = moveId.split('_')[0];
  const [primary, core, glow] =
    element === 'fire' ? [0xf97316, 0xfef08a, 0xf43f5e]
    : element === 'frost' || element === 'ice' ? [0x38e8ff, 0xffffff, 0x3b82f6]
    : element === 'lightning' ? [0xc084fc, 0xffffff, 0x38e8ff]
    : JOB_PALETTE[prefix] ?? [0xfbbf24, 0xffffff, 0xf97316];
  if (moveId.endsWith('_recast')) {
    return {
      startAngleDeg: 66, endAngleDeg: -93, radiusX: 178, radiusY: 114, offsetX: 34, offsetY: -64,
      thickness: 32, primaryColor: primary, coreColor: core, glowColor: glow, duration: 0.19,
    };
  }
  const normalMatch = moveId.match(/_normal_(\d+)$/);
  if (normalMatch) {
    const idx = Number(normalMatch[1]);
    const reverse = idx % 2 === 0;
    const heavy = (prefix === 'guardian' || prefix === 'priest') ? idx >= 4 : prefix === 'assassin' ? idx >= 5 : idx >= 6;
    const reach = prefix === 'assassin' ? 132 : prefix === 'priest' ? 176 : 156;
    if (heavy) {
      return {
        startAngleDeg: -152, endAngleDeg: 88, radiusX: reach + 34, radiusY: 122, offsetX: 38, offsetY: -68,
        thickness: prefix === 'priest' || prefix === 'guardian' ? 54 : 46,
        primaryColor: primary, coreColor: core, glowColor: glow, duration: 0.26, isSlam: true, isFlame: prefix === 'paladin' || prefix === 'priest',
      };
    }
    return {
      startAngleDeg: reverse ? 118 : -132, endAngleDeg: reverse ? -76 : 58,
      radiusX: reach + idx * 6, radiusY: idx === 3 ? 118 : 74, offsetX: 32, offsetY: idx === 3 ? -76 : -62,
      thickness: prefix === 'guardian' || prefix === 'priest' ? 40 : 30,
      primaryColor: primary, coreColor: core, glowColor: glow, duration: 0.17,
    };
  }
  if (kind === 'body-flurry') {
    const reverse = beat % 2 === 1;
    return {
      startAngleDeg: reverse ? 135 : -142, endAngleDeg: reverse ? -85 : 68,
      radiusX: 168 + (beat % 3) * 14, radiusY: 88 + (beat % 2) * 26, offsetX: 38, offsetY: -64,
      thickness: 38 + Math.min(18, beat * 3), primaryColor: primary, coreColor: core, glowColor: glow, duration: 0.18,
    };
  }
  if (kind === 'steerable-chain' || kind === 'dash') {
    return {
      startAngleDeg: -16, endAngleDeg: 16, radiusX: 235, radiusY: 48, offsetX: 52, offsetY: -62,
      thickness: 44, primaryColor: primary, coreColor: core, glowColor: glow, duration: 0.22, isThrust: true,
    };
  }
  if (kind === 'hold-release' || kind === 'air-plunge-combo' || kind === 'stance-counter') {
    return {
      startAngleDeg: -162, endAngleDeg: 96, radiusX: 245, radiusY: 146, offsetX: 46, offsetY: -72,
      thickness: 58, primaryColor: primary, coreColor: core, glowColor: glow, duration: 0.32, isSlam: true, isFlame: element === 'fire',
    };
  }
  if (kind === 'body-grab') {
    return {
      startAngleDeg: -145, endAngleDeg: 145, radiusX: 190, radiusY: 112, offsetX: 32, offsetY: -54,
      thickness: 48, primaryColor: primary, coreColor: core, glowColor: glow, duration: 0.28, isSlam: true,
    };
  }
  return undefined;
}

const SLICE_ANGLES: Record<string, number> = {
  ground_1: -18,
  ground_2: -142,
  ground_3: 4,
  ground_4: -62,
  ground_5: 22,
  ground_6: 46,
  air_1: -24,
  air_2: -136,
  air_3: 72,
  sword_heavy: 48,
  cinder_slash: 42,
  sky_break: -68,
  ashen_step: 0,
  sword_lunge: 0,
  riposte: -32,
  boss_execute: -38,
};

interface PooledTrail extends StrokeAnchor {
  strike?:CombatEvent;
  paint?:Phaser.GameObjects.Image;
  active: boolean;
  spec: BladeTrailSpec | null;
  age: number;
  duration: number;
}

interface PooledSlice {
  active: boolean;
  x: number;
  y: number;
  angleDeg: number;
  length: number;
  thickness: number;
  color: number;
  age: number;
  life: number;
}

interface PooledFlare {
  magic?: boolean;
  contact?: boolean;
  active: boolean;
  essential: boolean;
  x: number;
  y: number;
  radius: number;
  color: number;
  age: number;
  life: number;
  angleRad: number;
}

interface PooledSpark {
  steel?:boolean;
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: number;
  alpha: number;
  age: number;
  life: number;
  gravity: number;
}

interface PooledRing {
  plume?: Phaser.GameObjects.Image;
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: number;
  age: number;
  life: number;
  doubleRing: boolean;
}

interface PooledFracture {
  paint?: Phaser.GameObjects.Image;
  active: boolean;
  x: number;
  y: number;
  radius: number;
  color: number;
  age: number;
  life: number;
  seed: number;
}

interface PooledDamageText extends DamageNumberValue {
  label: ImpactLabel;
  tone:DamageTone;
  anchorX:number; anchorY:number; lastHit:number; row:number; labelWidth:number; labelHeight:number; laneOffset:number;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  life: number;
}

interface PooledCallout {
  caption?: string;
  minY:number; // HUD roof unless lower on the screen would obscure the anchored body
  label: ImpactLabel;
  active: boolean;
  x: number;
  y: number;
  vy: number;
  age: number;
  life: number;
}

const MAX_TRAILS = 24;
const MAX_SLICES = 36;
const MAX_FLARES = 24;
const MAX_SPARKS = 240;
const MAX_RINGS = 24;
const MAX_FRACTURES = 16;
const MAX_DAMAGE_TEXTS = 40;
const MAX_CALLOUTS = 12;

const DEG2RAD = Math.PI / 180;

const MATERIAL_COLORS: Record<string, [number, number]> = {
  flesh: [0xffb454, 0xffffff],
  bone: [0xfde68a, 0xffffff],
  wood: [0xf59e0b, 0xfef3c7],
  metal: [0x38e8ff, 0xffffff],
  spirit: [0xc084fc, 0x38e8ff],
};

/** Zero-allocation pooled combat impact VFX: tapered crescent ribbons, anime flares,
 * razor slices, directional physics sparks, ground shockwaves/fractures, and pooled text. */
export class ImpactVfxPool {
  private readonly trails: PooledTrail[] = [];
  private readonly slices: PooledSlice[] = [];
  private readonly flares: PooledFlare[] = [];
  private readonly sparks: PooledSpark[] = [];
  private readonly rings: PooledRing[] = [];
  private readonly fractures: PooledFracture[] = [];
  private readonly damageTexts: PooledDamageText[] = [];
  private readonly callouts: PooledCallout[] = [];
  private readonly activeDamageList: PooledDamageText[] = [];
  readonly weaponInk=new WeaponReadoutClearance();
  private readonly canCreateText: boolean;
  private dimmerRect?: Phaser.GameObjects.Rectangle;
  private dimmerAlpha = 0;

  // Scratch arrays reused across every ribbon render to keep GC pressure zero.
  private readonly outerX = new Float32Array(20);
  private readonly outerY = new Float32Array(20);
  private readonly innerX = new Float32Array(20);
  private readonly innerY = new Float32Array(20);

  constructor(private readonly scene: Phaser.Scene, damageLabels=true) {
    this.canCreateText = damageLabels && typeof scene.add?.text === 'function';

    for (let i = 0; i < MAX_TRAILS; i++) {
      this.trails.push({ active: false, x: 0, y: 0, z: 0, dir: 1, handX:0,handY:0,tipX:0,tipY:0,spec: null, age: 0, duration: 0.2 });
    }
    for (let i = 0; i < MAX_SLICES; i++) {
      this.slices.push({ active: false, x: 0, y: 0, angleDeg: 0, length: 120, thickness: 14, color: 0x38e8ff, age: 0, life: 0.14 });
    }
    for (let i = 0; i < MAX_FLARES; i++) {
      this.flares.push({ active: false, essential: false, x: 0, y: 0, radius: 40, color: 0x38e8ff, age: 0, life: 0.1, angleRad: 0 });
    }
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparks.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 4, color: 0xffffff, alpha: 1, age: 0, life: 0.3, gravity: 640 });
    }
    const hasDust=scene.textures?.exists?.(CAST_AND_QUAKE_PAINT);
    for (let i = 0; i < MAX_RINGS; i++) {
      const plume=hasDust?scene.add.image(0,0,CAST_AND_QUAKE_PAINT,castAndQuakeFrames.dust)
        .setDepth(1240).setOrigin(.5,.73).setVisible(false):undefined;
      this.rings.push({ plume, active: false, x: 0, y: 0, radius: 16, maxRadius: 150, color: 0x38e8ff, age: 0, life: 0.34, doubleRing: false });
    }
    for (let i = 0; i < MAX_FRACTURES; i++) {
      const paint=hasDust?scene.add.image(0,0,CAST_AND_QUAKE_PAINT,castAndQuakeFrames.fissure)
        .setDepth(936).setName('impact:fissure').setVisible(false):undefined;
      this.fractures.push({ paint, active: false, x: 0, y: 0, radius: 145, color: 0xf43f5e, age: 0, life: 0.85, seed: i * 1.73 });
    }

    if (this.canCreateText) {
      const makeLabel=impactLabelFactory(scene);
      for (let i = 0; i < MAX_DAMAGE_TEXTS; i++) {
        const label=makeLabel(24,0xf8fafc);
        label.setName?.('impact:damage-number');
        label.setOrigin?.(0.5, 1);
        label.setDepth?.(2150);
        label.setVisible?.(false);
        this.damageTexts.push({
          label, active: false, x: 0, y: 0, vx: 0, vy: -95, dir: 1, age: 0, life: 0.64,
          targetId: '', moveId: '', amount: 0,tone:'normal',anchorX:0,anchorY:0,lastHit:0,row:0,labelWidth:0,labelHeight:0,laneOffset:0,
        });
      }
      for (let i = 0; i < MAX_CALLOUTS; i++) {
        const label=makeLabel(26,0xfb923c);
        label.setName?.('impact:poise-break');
        label.setOrigin?.(0.5, 0.5);
        label.setDepth?.(2160);
        label.setVisible?.(false);
        this.callouts.push({ label,minY:0, active: false, x: 0, y: 0, vy: -52, age: 0, life: 0.80 });
      }
    }
  }

  public clearAll(): void {
    for(const trail of this.trails){trail.active=false;trail.strike=undefined;trail.paint?.setVisible(false);}
    for (let i = 0; i < MAX_SLICES; i++) this.slices[i].active = false;
    for (let i = 0; i < MAX_FLARES; i++) this.flares[i].active = false;
    for (let i = 0; i < MAX_SPARKS; i++) this.sparks[i].active = false;
    for (const wave of this.rings){wave.active=false;wave.plume?.setVisible(false);}
    for(const fracture of this.fractures){fracture.active=false;fracture.paint?.setVisible(false);}
  }

  public hideTexts(): void {
    for (let i = 0; i < this.damageTexts.length; i++) {
      this.damageTexts[i].active = false;
      this.damageTexts[i].label.setVisible?.(false);
    }
  }

  public consume(e: CombatEvent, effectsOn: boolean, reducedFlash: boolean, showDamageNumbers: boolean, paintProfessionCast=false): void {
    const x = e.x ?? 0;
    const y = e.y ?? 0;
    const z = e.z ?? 0;
    const py = y - z;
    const dir = (e.dir ?? 1) >= 0 ? 1 : -1;
    const disciplineNormal=!!e.shieldStroke||hasDisciplineNormal(e.moveId);
    const bluntWeapon=e.actorId==='player'&&(e.actorClass==='guardian'||e.actorClass==='priest');

    // 1. Callouts (Poise Break / Parry / Phase / Transparent Healing)
    if (e.type === 'heal' && e.actorId === 'player' && (e.amount ?? 0) >= 1) {
      const amt = Math.round(e.amount ?? 0);
      const tag = e.moveId === 'drink' ? '圣露' : e.moveId === 'blood_moon_finisher' ? '血月' : e.text ? e.text.replace(/\s*\+\d+.*$/, '').slice(0, 4) : '回血';
      if (showDamageNumbers) this.spawnActorCallout(e.actorId, x, py - 96, `+${amt} ${tag}`, 0x4ade80, 21);
      if (effectsOn) this.spawnSparks(x, y, z + 38, dir, reducedFlash ? 3 : 6, 0x4ade80, 0xbbf7d0);
    }
    if(effectsOn&&isPoiseFracture(e)){
      // This message is the actual zero-poise transition. A later execute on an already-open
      // target can also carry feel=break; never emit another collapse ring for that label.
      const a=actorGeometry(this.scene,e.targetId);
      this.spawnRing(a?.footX??x,a?.groundY??y,reducedFlash?72:116,0xffd596,.22,!reducedFlash);
    }
    if (e.type === 'message' && e.kind === 'poise-break') {
      this.spawnActorCallout(e.targetId,x,py-92,'破势!',0xfb923c,30);
    } else if (e.type === 'parry') {
      this.spawnActorCallout(e.actorId,x,py-92,'精准格挡!',0xfde047,28);
      const edge=x+dir*29, height=z+52;
      if(effectsOn)this.spawnSparks(edge,y,height,dir,reducedFlash?7:13,0xffde9d,0x85dfff);
      this.spawnFlare(edge,y-height,reducedFlash?36:53,0xffde9d,.105,-28*dir,true);
    } else if (e.actorId === 'player' && e.type === 'action' && e.phase === 'recast') {
      if (effectsOn) {
        this.spawnRing(x, y, 104, 0xfbbf24, 0.17, false);
        this.spawnFlare(x + dir * 32, py - 58, reducedFlash ? 52 : 82, 0xfde047, 0.16, -24 * dir);
        this.spawnSparks(x, y, z + 52, dir, reducedFlash ? 7 : 15, 0xfde047, 0xf43f5e);
      }
      if (showDamageNumbers) this.spawnCallout(x - dir * 36, py - 140, '二段!', 0xfde047, 23);
    } else if (e.actorId === 'player' && e.type === 'action' && e.phase === 'cancel' && e.data?.softCancel) {
      if (effectsOn) {
        this.spawnRing(x, y, 128, 0xfde047, 0.24, true);
        this.spawnSparks(x, y, z + 52, dir, reducedFlash ? 5 : 10, 0xfde047, 0x38e8ff);
      }
      if (showDamageNumbers) this.spawnCallout(x - dir * 36, py - 134, '柔化!', 0xfde047, 22);
    }

    // 2. Tapered Crescent Blade Trails, Blunt Shock-Arcs & Mage Elemental Cast Bursts on strike/release/volley!
    if(effectsOn&&e.type==='projectile'&&e.phase==='release'&&e.actorId==='player'&&(e.actorClass==='mage'||e.actorClass==='elementalist')){
      // A compact cast or a steered shot can use a different release socket.
      for(const tr of this.trails)if(tr.active&&tr.strike&&tr.strike.moveId===e.moveId&&tr.strike.time===e.time){
        tr.tipX=x;tr.tipY=py;
      }
    }
    const isBluntNormal = bluntWeapon && e.shieldStroke!=='fist' && (!!e.moveId?.match(/^(?:guardian|priest)_(?:normal|air|run)_\d+$/) || !!e.moveId?.endsWith('_short_charge'));
    const allowNormalTrail = hasDisciplineNormal(e.moveId) && !bluntWeapon;
    const bound=e.phase==='strike'&&!!e.moveId&&hasPlayerStroke(e.moveId)&&e.shieldStroke!=='fist';
    if (effectsOn && (!disciplineNormal || allowNormalTrail || isBluntNormal || bound) && e.kind!=='awakening' && e.actorId === 'player' && e.type === 'action' && (e.phase === 'strike' || e.phase === 'release' || e.phase === 'volley') && e.moveId &&
        !weaponMove(e.moveId)&&(!advancedWeapon(e.moveId)||e.kind==='air-plunge-combo'||e.kind==='body-grab')) {
      const beat = Number(e.data?.beat ?? 0);
      const caster=(e.actorClass==='mage'||e.actorClass==='elementalist');
      const spec = caster || bluntWeapon || e.kind === 'beam' || e.moveId === 'boss_execute' ? undefined : resolveTrailSpec(e.moveId, e.kind, e.element, beat);
      // Attach even run/air variants without a generic sword spec. Registration is
      // on the release receipt only. A projectile or later hit cannot replay it.
      if(bound)this.spawnTrail(x,y,z,dir,spec??null,e);
      if (isBluntNormal) {
        // Bold golden shield shock-arc (Guardian) or blazing ember hammer smash wave (Priest) without sword-blade slices.
        const isPriest = e.actorClass === 'priest';
        const heavy = e.heavy === true || /_(?:3|4)$/.test(e.moveId) || e.moveId.includes('short_charge');
        const colA = isPriest ? 0xf97316 : 0xfbbf24;
        const colB = isPriest ? 0xfef08a : 0x7dd3fc;
        this.spawnFlare(x + dir * (heavy ? 58 : 42), py - 58, heavy ? 68 : 48, colA, heavy ? 0.16 : 0.12, (isPriest ? 32 : -14) * dir, false);
        this.spawnSparks(x + dir * 44, y, z + 52, dir, reducedFlash ? (heavy ? 10 : 6) : (heavy ? 18 : 11), colA, colB);
        this.spawnRing(x + dir * (heavy ? 64 : 44), y, heavy ? 158 : 108, colA, heavy ? 0.28 : 0.20, heavy);
        if (heavy && isPriest) this.spawnFracture(x + dir * 62, y, 130, colA);
      } else if (caster&&e.moveId==='boss_execute'&&e.kind==='beam') {
        const tx=e.targetX??x+dir*88,ty=e.targetY??y,finale=e.data?.finale===true;
        this.dimmerAlpha=Math.max(this.dimmerAlpha,reducedFlash?.24:finale?.5:.37);
        this.spawnFlare(tx,ty-70,finale?122:96,0x8df6ff,.22,0,true);
        this.spawnRing(tx,ty,finale?276:210,0x8de8ff,.45,true);
        this.spawnSparks(tx,ty,65,dir,reducedFlash?9:22,0x98f4ff,0xbea1fa);
        this.spawnActorCallout(e.targetId,tx,ty-147,finale?'压轴处决!':'星锁破誓!',0x9befff,finale?34:28);
      } else if (!caster&&e.moveId === 'boss_execute' && e.kind === 'execute') {
        const tx = e.targetX ?? x + dir * 88;
        const ty = e.targetY ?? y;
        const tpy = ty - z - 74;
        const finale = e.data?.finale === true;
        this.dimmerAlpha = Math.max(this.dimmerAlpha, reducedFlash ? 0.28 : finale ? 0.58 : 0.46);
        this.spawnSlice(tx, tpy, -34 * dir, finale ? 440 : 340, finale ? 38 : 28, 0xfbbf24, 0.30);
        this.spawnSlice(tx, tpy, 38 * dir, finale ? 400 : 310, finale ? 34 : 24, 0xf43f5e, 0.28);
        this.spawnFlare(tx, tpy, finale ? 138 : 106, 0xfef08a, 0.22, -18 * dir, true);
        this.spawnRing(tx, ty, finale ? 290 : 230, 0xfbbf24, 0.44, true);
        this.spawnFracture(tx, ty, finale ? 240 : 185, 0xf43f5e);
        this.spawnSparks(tx, ty, 64, dir, reducedFlash ? 16 : finale ? 42 : 28, 0xfbbf24, 0xf43f5e);
        this.spawnActorCallout(e.targetId,tx,tpy-72,finale ? '压轴处决!' : '处决!', 0xfde047, finale ? 34 : 29);
      }
      if(e.moveId==='cinder_slash_recast'){
        // Two short intersecting edges at the end of the step.
        this.spawnSlice(x+dir*92,py-59,32*dir,207,20,0xff893d,.14);
        this.spawnSlice(x+dir*92,py-59,-37*dir,244,16,0xffe89d,.18);
        this.spawnEmbers(x+dir*84,y,z+46,dir,reducedFlash?6:13);
      }else if(e.kind==='air-plunge-combo'||e.kind==='body-grab'){
        const hue=e.element==='frost'?0x7ce6ff:e.element==='fire'?0xff8147:0xffd58c;
        this.spawnRing(x,y,196,hue,.34,true);
        this.spawnFracture(x,y,167,hue);
        this.spawnSparks(x,y,6,dir,reducedFlash?9:23,hue,0xffe0a0);
      }else if(caster&&e.kind==='steerable-chain'){
        this.spawnRing(x,y,105,e.element==='frost'?0x7ce6ff:0xbbacff,.24,false);
      }else if(!bluntWeapon&&e.kind==='steerable-chain'){
        this.spawnSlice(x+dir*96,py-51,dir*(beat%2?8:-8),267,16,0xded1ff,.19);
      }else if (spec) {
        if(!bound)this.spawnTrail(x, y, z, dir, spec);
        // The attack event follows a socket refresh. The legacy fixed spawn
        // would leave loose white bars at knee height on a lunging step.
        const tip=bound?actorGeometry(this.scene,e.actorId)?.inkSockets?.tip:undefined;
        const edgeX=tip?.x??x+dir*(spec.offsetX+26),edgeZ=tip?y-tip.y:z+52;
        this.spawnSparks(edgeX,y,edgeZ,dir,reducedFlash?5:9,spec.primaryColor,spec.coreColor,bound);
        if (spec.isFlame) {
          this.spawnEmbers(x + dir * 68, y, z + 46, dir, reducedFlash ? 8 : 20);
        }
        if (spec.isSlam) {
          this.spawnRing(x + dir * 56, y, 175, spec.primaryColor, 0.36, true);
          this.spawnFracture(x + dir * 56, y, 145, spec.primaryColor);
        }
      } else if (e.moveId!=='hearth_pillar' && e.element && ['fire', 'frost', 'ice', 'lightning', 'arcane'].includes(e.element)) {
        // Mage spell cast muzzle flare, elemental ring, and sparks
        const isFire = e.element === 'fire';
        const isFrost = e.element === 'frost' || e.element === 'ice';
        const isBolt = e.element === 'lightning';
        const colA = isFire ? 0xf97316 : isFrost ? 0x38e8ff : isBolt ? 0xc084fc : 0xe879f9;
        const colB = isFire ? 0xfef08a : isFrost ? 0xe0f2fe : 0x38e8ff;
        const isBigSpell = e.kind!=='bolt'&&!e.moveId.startsWith('elementalist_normal_')&&!['mage_spark', 'mage_twin', 'mage_orb', 'cinder_bolt', 'rime_bolt'].includes(e.moveId);
        const tip=caster?releaseSocket(e.moveId):{x:44,z:62};
        this.spawnFlare(x + dir * tip.x, py - tip.z, isBigSpell ? 78 : 56, colA, isBigSpell ? 0.17 : 0.13, -20 * dir, false, caster);
        this.spawnSparks(x + dir * tip.x, y, z + tip.z, dir, reducedFlash ? 8 : isBigSpell ? 18 : 12, colA, colB);
        if (!isBigSpell) this.spawnRing(x + dir * (tip.x * 0.6), y, 78, colA, 0.18, false);
        if (isFire && isBigSpell) this.spawnEmbers(x + dir * 64, y, z + 44, dir, reducedFlash ? 6 : 16);
        if (isBigSpell && !paintProfessionCast) {
          this.spawnRing(x + dir * 40, y, 165, colA, 0.34, true);
        }
      }
    }

    // 2a. Enemy & Boss Melee/Charge/Slam weapon cleave arcs (so sprites visually cleave the air instead of just tilting!)
    if (effectsOn && e.actorId && e.actorId !== 'player' && e.type === 'action' && (e.phase === 'strike' || e.phase === 'active')) {
      const k = e.kind ?? '';
      if (k === 'slam') {
        // A ranged strike lands where the cast committed, never one sword
        // length in front of the caster. The live shards share this point.
        const tx=e.targetX??x,ty=e.targetY??y;
        this.spawnFlare(tx,ty-5,reducedFlash?37:62,0xfdb467,.14,-14*dir);
        this.spawnRing(tx,ty,148,0xffad62,.24,true);
        this.spawnSparks(tx,ty,6,dir,reducedFlash?4:9,0xffac51,0xffedd7);
      } else if (k === 'melee' || k === 'combo' || k === 'charge' || k === 'sweep' || k === 'overhead' || k === 'lunge') {
        const heavy = e.heavy === true || k === 'overhead' || e.data?.boss === true;
        const reverse=k==='combo'&&Number(e.data?.beat??1)%2===0;
        const col = e.data?.unparryable === true ? 0xf43f5e : heavy ? 0xf59e0b : 0xfb923c;
        this.spawnTrail(x, y, z, dir, {
          startAngleDeg: k === 'charge' || k === 'lunge' ? -18 : reverse ? 58 : -140,
          endAngleDeg: k === 'charge' || k === 'lunge' ? 18 : reverse ? -127 : 74,
          radiusX: heavy ? 182 : 128,
          radiusY: k === 'charge' || k === 'lunge' ? 44 : heavy ? 116 : 74,
          offsetX: heavy ? 36 : 22,
          offsetY: heavy ? -84 : -58,
          thickness: heavy ? 38 : 24,
          primaryColor: col,
          coreColor: 0xfff7ed,
          glowColor: 0x991b1b,
          duration: heavy ? 0.24 : 0.18,
          isThrust: k === 'charge' || k === 'lunge',
        });
        this.spawnSparks(x + dir * 48, y, z + 52, dir, reducedFlash ? 5 : 9, col, 0xfff7ed);
        if (k === 'overhead') {
          this.spawnRing(x + dir * 52, y, heavy ? 148 : 96, col, 0.28, heavy);
        }
      }
    }

    // 2b. Mobility blink / dash arrival burst
    if (effectsOn && e.actorId === 'player' && e.type === 'action' && (e.phase === 'blink' || (e.phase === 'start' && e.moveId === 'dodge'))) {
      const col = e.element === 'frost' || e.element === 'ice' ? 0x38e8ff : e.element === 'lightning' ? 0xc084fc : 0x60a5fa;
      this.spawnSparks(x, y, z + 42, -dir, reducedFlash ? 4 : 9, col, 0xffffff);
      this.spawnRing(x, y, 76, col, 0.22, false);
    }

    // 3. Awakening cinematic slashes, arena dimmer & finisher fracture/shockwave
    if (effectsOn && e.actorId === 'player' && e.type === 'action' && e.kind === 'awakening') {
      const [edge,core,glow]=JOB_PALETTE[e.actorClass??'swordsman'];
      const blunt=e.actorClass==='guardian'||e.actorClass==='priest';
      if (e.phase === 'formation') {
        this.dimmerAlpha = reducedFlash ? 0.25 : 0.48;
        if(!paintProfessionCast)this.spawnRing(x, y, 320, edge, 0.55, true);
        this.spawnSparks(x, y, 42, dir, reducedFlash ? 12 : 28, glow, edge);
      } else if (e.phase === 'volley') {
        this.dimmerAlpha = Math.max(this.dimmerAlpha, reducedFlash ? 0.24 : 0.46);
        // StrikeTrails owns the moving weapon. Let the floor take the
        // secondary impact without laying a second cross over the face.
        if(blunt)this.spawnSparks(x,y,12,dir,reducedFlash?5:13,edge,core);
      } else if (e.phase === 'finisher') {
        this.dimmerAlpha = reducedFlash ? 0.20 : 0.46;
        this.spawnRing(x, y, Math.min(400,e.radius??400), edge, 0.54, true);
        if(blunt)this.spawnFracture(x, y, 300, edge);
        this.spawnSparks(x, y, 58, dir, reducedFlash ? 20 : 48, edge, glow);
      }
    }

    // 4. Hit impact explosion: anime star flare + tapered slice + directional sparks + rings + pooled damage text!
    if (e.type === 'hit' && (e.amount ?? 0) > 0) {
      const feel = feelOf(e);
      const feelKey = String(e.data?.feel ?? '');
      const blocked = e.data?.blocked === true;
      const broken = e.data?.impact === 'break' || e.data?.earnedBreak === true || feelKey === 'break';
      const isFinisher = feelKey === 'finisher' || feelKey === 'ultimate' || broken;
      const isHeavy = isFinisher || feelKey === 'heavy' || feelKey === 'slam' || feelKey === 'launch' || e.heavy === true;
      const isCrit = e.data?.crit === true;
      const fromPlayer = e.actorId === 'player';

      const isSecondary = e.data?.secondary === true;
      const awakening = fromPlayer && (e.data?.awakeningBeat!==undefined||e.moveId==='ultimate_final');
      const isCounter = e.data?.counterHit === true;
      if (effectsOn) {
        const matKey = blocked ? 'metal' : String(e.data?.material ?? 'flesh');
        const [matA, matB] = MATERIAL_COLORS[matKey] ?? [0x38e8ff, 0xffffff];
        const advanced=fromPlayer&&(advancedWeapon(e.moveId)||weaponMove(e.moveId));
        const shield = fromPlayer && (!!e.shieldStroke && e.shieldStroke !== 'fist'||advanced&&e.actorClass==='guardian');
        const primary = blocked ? 0x93c5fd : awakening ? JOB_PALETTE[e.actorClass??'swordsman'][0] : shield ? 0xffb51e : broken ? 0xfb923c : isCounter ? 0xff7b3b : isCrit ? 0xfde047 : e.element === 'fire' ? 0xf97316 : e.element === 'lightning' ? 0xc084fc : e.element === 'frost' || e.element === 'ice' ? 0x38e8ff : (e.actorClass==='mage'||e.actorClass==='elementalist')?0xd0afff:matA;
        const secondary = blocked ? 0xffffff : broken || isCrit ? 0xfef08a : matB;
        const localImpact=fromPlayer&&!blocked&&!isSecondary&&!awakening&&!e.data?.sharedImpact;
        const accent=localImpact&&e.actorClass?JOB_PALETTE[e.actorClass][0]:primary;

        const baseCount = isSecondary ? 6 : isFinisher ? 26 : isHeavy || isCrit || isCounter ? 17 : 12;
        const count = reducedFlash ? Math.max(4, Math.round(baseCount * 0.55)) : baseCount;
        this.spawnSparks(x, y, z, blocked ? -dir : dir, count, primary, secondary);
        if(localImpact)this.spawnSparks(x,y,z,-dir,reducedFlash?3:5,accent,secondary);

        const moveAngle = (SLICE_ANGLES[lessonSource(e.moveId ?? '')] ?? -28) * dir;
        const scaleMult = isSecondary ? 0.62 : 1;
        // The low return of the flail shares the same visual space as
        // the enemy's body. Keep break sparks and the outer ground ring.
        const reel=fromPlayer&&e.moveId==='priest_normal_2';
        const flareRadius = Math.max(
          38 * scaleMult,
          (feel?.sparkPx ? feel.sparkPx * (isHeavy || isCrit || isCounter ? 0.56 : 0.44) : isFinisher ? 96 : isHeavy || isCounter || isCrit ? 70 : 44) * scaleMult * (reducedFlash ? 0.72 : 1)
        );
        this.spawnFlare(
          x, py, awakening ? Math.min(isSecondary?24:48,flareRadius) : shield ? Math.min(64,flareRadius) : advanced ? Math.min(isSecondary?29:55,flareRadius) : reel ? Math.min(38,flareRadius) : flareRadius, primary,
          isFinisher ? 0.17 : isHeavy || isCrit || isCounter ? 0.14 : 0.12,
          moveAngle, false, fromPlayer&&(e.actorClass==='mage'||e.actorClass==='elementalist'),localImpact
        );

        const bluntNormal = bluntWeapon&&(isFinisher||!!e.data?.rush)||!!e.shieldStroke || !!e.moveId?.startsWith('priest_normal_');
        if (!awakening && !advanced && (fromPlayer || isHeavy) && !bluntWeapon && !bluntNormal && (e.actorClass!=='mage'&&e.actorClass!=='elementalist')) {
          this.spawnSlice(
            x, py, moveAngle,
            (isFinisher ? 245 : isHeavy || isCounter || isCrit ? 185 : 132) * scaleMult,
            (isFinisher ? 26 : isHeavy || isCounter || isCrit ? 19 : 14) * scaleMult,
            primary,
            isFinisher ? 0.19 : 0.14
          );
          if ((isFinisher || broken || isCounter || isCrit) && !isSecondary) {
            this.spawnSlice(x, py, moveAngle + 76, 195, 19, secondary, 0.16);
          }
        }

        const isRecastHit = typeof e.moveId === 'string' && e.moveId.endsWith('_recast');
        if (!awakening && (!isRecastHit || broken) && (broken || isCounter || isCrit || feelKey === 'slam' || feelKey === 'finisher' || feelKey === 'ultimate' || (bluntNormal && isHeavy)) && !isSecondary) {
          const groundY = e.targetY ?? y;
          if(!broken)this.spawnRing(x, groundY, feelKey === 'finisher' || feelKey === 'ultimate' ? 190 : 142, primary, .36, isFinisher);
          if (feelKey === 'slam' || feelKey === 'finisher' || broken) {
            this.spawnFracture(x, groundY, broken ? 190 : 155, primary);
          }
          if ((isCrit && isHeavy) || broken) {
            this.spawnSparks(x + dir * 10, groundY, Math.max(24, z + 38), dir, reducedFlash ? 6 : 13, 0xfef08a, primary);
          }
        }
      }

      if (showDamageNumbers && fromPlayer) {
        // The event's xyz is the *weapon contact*, even for a low sweep or remotely
        // detonated bolt. Scenes sync the target's actual art before consuming this event.
        const head=this.captionAnchor(e.targetId);
        if(!head)return;
        const labelX=head.x,labelY=head.y-18;
        this.spawnDamageText(e,labelX,labelY,dir);
        const tag = e.data?.shatter ? '碎冰' : e.data?.buildup === 'fire' ? '烈焚'
          : e.data?.buildup === 'frost' ? '冻僵' : e.data?.buildup === 'lightning' ? '感电' : '';
        if(e.data?.crossLane)this.spawnCallout(labelX-dir*76,labelY-53,'截锋',0x88efd7,24,true);
        const double = e.data?.counterHit && e.data?.backAttack;
        if (e.data?.counterHit) this.spawnCallout(labelX - (double ? 40 : 0), labelY - 46, '破隙', 0xff9750, 24 * 1.18,true);
        if (e.data?.backAttack) this.spawnCallout(labelX + (double ? 40 : 0), labelY - 46, '袭背', 0xffdaa1, 24,true);
        if (tag) this.spawnCallout(labelX, labelY - (broken || isCounter || e.data?.backAttack ? 88 : 49), tag, tag === '烈焚' ? 0xff8443 : tag === '感电' ? 0xe3b8ff : 0x93eaff, 23,true);
      }
    }

    // 5. Enemy Kill Burst & Boss Phase Ring
    if (effectsOn && e.type === 'kill') {
      const col = e.element === 'fire' ? 0xf97316 : e.element === 'frost' ? 0x38e8ff : 0xa855f7;
      this.spawnSparks(x, y, z + 42, dir, reducedFlash ? 10 : 22, col, 0xfde047);
      this.spawnFlare(x, py - 46, reducedFlash ? 48 : 74, 0xfde047, 0.15, 22 * dir);
      this.spawnRing(x, y, e.data?.boss ? 320 : e.data?.elite ? 195 : 108, e.data?.boss || e.data?.elite ? 0xfbbf24 : col, e.data?.boss ? 0.52 : 0.28, !!(e.data?.boss || e.data?.elite));
      if (e.data?.roomClear) {
        this.spawnRing(x, y, 360, 0xfbbf24, 0.58, true);
        this.spawnSparks(x, y, z + 48, dir, reducedFlash ? 14 : 32, 0xfde047, 0xf43f5e);
      }
    }
    if (effectsOn && e.type === 'phase') {
      this.spawnRing(x, y, 275, 0xf43f5e, 0.54, true);
      this.spawnFracture(x, y, 210, 0xf43f5e);
    }
    if (e.type === 'land') {
      if (e.kind === 'wall-bounce') {
        if (effectsOn) {
          this.spawnRing(x, y, 112, 0xfb923c, 0.26, false);
          this.spawnSparks(x, y, z + 48, dir, reducedFlash ? 6 : 14, 0xfb923c, 0xfef08a);
        }
        if (showDamageNumbers) this.spawnCallout(x + dir * 24, py - 94, '撞墙!', 0xfb923c, 26);
      } else if (effectsOn) {
        this.spawnRing(x, y, 58, 0xd6c9b4, 0.20, false);
      }
    }
  }

  public burstAt(x: number, y: number, colorA: number, colorB: number, radius: number, sparks: number, effectsOn: boolean, reducedFlash: boolean): void {
    if (!effectsOn) return;
    this.spawnRing(x, y, radius, colorA, 0.52, true);
    this.spawnRing(x, y, radius * 0.68, colorB, 0.36, false);
    this.spawnFlare(x, y - 58, reducedFlash ? 54 : 88, colorA, 0.22, 0);
    this.spawnSparks(x, y, 42, 1, reducedFlash ? Math.ceil(sparks * 0.5) : sparks, colorA, colorB);
    this.spawnSparks(x, y, 42, -1, reducedFlash ? Math.ceil(sparks * 0.5) : sparks, colorB, 0xffffff);
  }

  private spawnTrail(x: number, y: number, z: number, dir: number, spec: BladeTrailSpec|null,strike?:CombatEvent): void {
    let slot = this.trails[0];
    for (let i = 0; i < MAX_TRAILS; i++) {
      if (!this.trails[i].active) { slot = this.trails[i]; break; }
      if (this.trails[i].age > slot.age) slot = this.trails[i];
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.dir = dir;
    slot.spec = spec;
    slot.strike=strike;
    if(strike){
      anchorStroke(slot,strike);
      slot.paint?.setVisible(false);
    }else if(!slot.paint&&this.scene.textures?.exists?.('vault:omens')){
      slot.paint=this.scene.add.image(0,0,'vault:omens',4).setName('sweep:ink').setDepth(1786).setVisible(false);
    }
    slot.age = 0;
    slot.duration = spec?.duration??.2;
  }

  private spawnSlice(x: number, y: number, angleDeg: number, length: number, thickness: number, color: number, life: number): void {
    let slot = this.slices[0];
    for (let i = 0; i < MAX_SLICES; i++) {
      if (!this.slices[i].active) { slot = this.slices[i]; break; }
      if (this.slices[i].age > slot.age) slot = this.slices[i];
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.angleDeg = angleDeg;
    slot.length = length;
    slot.thickness = thickness;
    slot.color = color;
    slot.age = 0;
    slot.life = life;
  }

  private spawnFlare(x: number, y: number, radius: number, color: number, life: number, angleDeg: number, essential=false, magic=false,contact=false): void {
    let slot = this.flares[0];
    for (let i = 0; i < MAX_FLARES; i++) {
      if (!this.flares[i].active) { slot = this.flares[i]; break; }
      if (this.flares[i].age > slot.age) slot = this.flares[i];
    }
    slot.active = true;
    slot.essential = essential;
    slot.magic = magic;
    slot.contact = contact;
    slot.x = x;
    slot.y = y;
    slot.radius = radius;
    slot.color = color;
    slot.age = 0;
    slot.life = life;
    slot.angleRad = angleDeg * DEG2RAD;
  }

  private spawnSparks(x: number, y: number, z: number, dir: number, count: number, colorA: number, colorB: number,steel=false): void {
    let spawned = 0;
    for (let i = 0; i < MAX_SPARKS && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.steel=steel;
      p.x = x + (Math.random() * 18 - 9);
      p.y = y;
      p.z = Math.max(4, z + (Math.random() * 20 - 10));
      const spread = (Math.random() - 0.5) * 2.25;
      const speed = 175 + Math.random() * 380;
      p.vx = Math.cos(spread) * speed * dir;
      p.vy = (Math.random() - 0.5) * 45;
      p.vz = Math.sin(spread) * speed + 115;
      p.size = 3.0 + Math.random() * 4.5;
      p.color = spawned % 2 === 0 ? colorA : colorB;
      p.alpha = 1;
      p.age = 0;
      p.life = steel?.115+Math.random()*.095:0.20 + Math.random() * 0.24;
      p.gravity = 660;
      spawned++;
    }
  }

  private spawnEmbers(x: number, y: number, z: number, dir: number, count: number): void {
    let spawned = 0;
    for (let i = 0; i < MAX_SPARKS && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
      p.steel=false;
      p.x = x + (Math.random() * 48 - 24);
      p.y = y + (Math.random() * 24 - 12);
      p.z = Math.max(4, z + (Math.random() * 40 - 20));
      p.vx = dir * (95 + Math.random() * 230) + (Math.random() * 80 - 40);
      p.vy = (Math.random() - 0.5) * 30;
      p.vz = 65 + Math.random() * 175;
      p.size = 3.5 + Math.random() * 4.2;
      p.color = spawned % 3 === 0 ? 0xfef08a : spawned % 3 === 1 ? 0xf97316 : 0xf43f5e;
      p.alpha = 0.96;
      p.age = 0;
      p.life = 0.34 + Math.random() * 0.28;
      p.gravity = -180;
      spawned++;
    }
  }

  private spawnRing(x: number, y: number, maxRadius: number, color: number, life: number, doubleRing: boolean): void {
    let slot = this.rings[0];
    for (let i = 0; i < MAX_RINGS; i++) {
      if (!this.rings[i].active) { slot = this.rings[i]; break; }
      if (this.rings[i].age > slot.age) slot = this.rings[i];
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.radius = 16;
    slot.maxRadius = maxRadius;
    slot.color = color;
    slot.age = 0;
    slot.life = life;
    slot.doubleRing = doubleRing;
  }

  private spawnFracture(x: number, y: number, radius: number, color: number): void {
    let slot = this.fractures[0];
    for (let i = 0; i < MAX_FRACTURES; i++) {
      if (!this.fractures[i].active) { slot = this.fractures[i]; break; }
      if (this.fractures[i].age > slot.age) slot = this.fractures[i];
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.radius = radius;
    slot.color = color;
    slot.age = 0;
    slot.life = 0.88;
  }

  // The camera zooms in during heavy contacts. HUD space must stay clear
  // in screen coordinates, even when several targets are launched together.
  private labelRoof(){
    const cam=this.scene.cameras?.main;
    return (cam?.worldView?.top??0)+111/(cam?.zoom||1);
  }

  // A tall, grounded enemy can put its crown directly under the cast bar.
  // Carry the whole stack outside its shoulder; airborne targets still
  // own the space above their actual crown, even during a high launch.
  private captionAnchor(id:string|undefined){
    const rig=actorGeometry(this.scene,id),head=rig?.head;
    if(!rig||!head||(rig.bodyHeight??0)<218||Math.abs((rig.groundY??rig.footY)-rig.footY)>8)return head;
    const roof=this.labelRoof();
    if(head.y>roof+147)return head;
    const v=this.scene.cameras?.main?.worldView,side=rig.dir===1?-1:1;
    const offset=Math.max(124,Math.min(180,(rig.bodyHeight??0)*.55));
    let x=head.x+side*offset;
    if(v&&(x<v.left+88||x>v.right-88))x=head.x-side*offset;
    return {x,y:Math.max(head.y,roof+146)};
  }

  private spawnDamageText(e:CombatEvent,x:number,y:number,dir:number):void{
    if(!this.damageTexts.length)return;
    const tone=damageTone(e),style=damageStyle(tone);
    const live=this.activeDamageList;
    live.length=0;
    let slot=this.damageTexts[0],firstFree:PooledDamageText|undefined;
    for(const d of this.damageTexts){
      if(d.active){
        live.push(d);
        if(d.age>slot.age)slot=d;
      }else firstFree??=d;
    }
    const existing=mergeableDamage(live,e);
    slot=existing??firstFree??slot;
    const rapid=existing&&Math.abs(e.time-existing.lastHit)<=.08+1e-7;
    const oldRow=rapid?slot.row:-1;
    slot.amount=(existing?slot.amount:0)+e.amount!;
    slot.targetId=e.targetId??'';
    slot.moveId=e.moveId??'';
    slot.tone=tone;
    slot.lastHit=e.time;
    slot.dir=dir;
    slot.age=0;
    slot.life=style.alpha===1?.72:.60;
    slot.active=true;
    slot.label.setFontSize?.(style.size);
    slot.label.setText?.(damageCaption(tone,slot.amount));
    colorImpactLabel(slot.label,style.color);
    slot.label.setScale?.(1+style.overshoot);
    slot.label.setAlpha?.(style.alpha);

    // A hit total may update, but each new contact gets its own head position. Reserve
    // rows first for nearby, simultaneous characters and for equally timed multihits.
    // Outer columns fan in the attack's direction when even those rows are occupied.
    // At spawn scale=1+overshoot. Phaser BitmapText.width/height already include
    // scale; Text.width/height do not. displayWidth/Height are scaled for both.
    const w=slot.label.displayWidth||((slot.label.width||style.size*2)*(1+style.overshoot));
    const h=slot.label.displayHeight||((slot.label.height||style.size*1.25)*(1+style.overshoot));
    slot.labelWidth=w;slot.labelHeight=h; // max bounce envelope, read once per contact, not for every neighbor
    const view=this.scene.cameras?.main?.worldView;
    const step=Math.max(31,h+5),span=Math.max(31,Math.min(76,w*.63+8));
    const roof=this.labelRoof();
    const rowStart=oldRow<0?0:(oldRow+1)%3;
    let best=Infinity;
    let bestCol=0;
    for(let col=0;col<3;col++){
      const offset=col*span*dir;
      const cx=view?Math.min(view.right-w/2,Math.max(view.left+w/2,x+offset)):x+offset;
      for(let j=0;j<4;j++){
        const row=(rowStart+j)%4,cy=y-step*row;
        let cost=j+col*4;
        if(y>roof+100&&cy-h<roof+27)cost+=85;
        if(oldRow>=0&&row===oldRow)cost+=55;
        for(const d of live){
          if(d===slot||d.age>d.life*.82)continue;
          if(Math.abs(cx-d.x)<(w+d.labelWidth)*.5+5&&cy>d.y-d.labelHeight-4&&cy-h<d.y+4)cost+=100;
          if(row===d.row&&tone===d.tone&&e.time-d.lastHit<=.08+1e-7&&e.time>=d.lastHit&&
             (slot.targetId===d.targetId||(Math.abs(d.x-cx)<80&&Math.abs(d.y-cy)<60)))cost+=60;
        }
        for(const c of this.callouts){
          if(c.active&&Math.abs(c.x-cx)<w*.5+45&&Math.abs(c.y-(cy-h*.5))<h*.5+17)cost+=90;
        }
        if(cost<best){best=cost;slot.anchorX=cx;slot.anchorY=cy;slot.row=row;bestCol=col;}
        if(best===0)break;
      }
      if(best===0)break;
    }
    const fan=(e.id+slot.row+bestCol)%3;
    slot.laneOffset=0;
    slot.vx=dir*(36+fan*9+bestCol*7);
    slot.vy=-(style.alpha===1?116:94)-slot.row*4;
    slot.x=slot.anchorX;
    slot.y=slot.anchorY;
    slot.label.setPosition?.(slot.x,slot.y);
    slot.label.setVisible?.(true);
  }

  /** Keep the original head - 18 launch and ballistic age. A crossing can move
   * the text sideways only. Hold that lane until this short-lived hit total
   * expires/merges, so a passing weapon never makes the figure flicker back. */
  private readableX(d:PooledDamageText,baseX:number,y:number):number{
    const half=d.labelWidth*.5,h=d.labelHeight,now=baseX+d.laneOffset;
    if(!this.weaponInk.crosses(now,y,half,h))return now;
    const step=Math.min(32,Math.max(16,half*.72+8)),v=this.scene.cameras?.main?.worldView;
    for(let n=1;n<=4;n++)for(const sign of [d.dir,-d.dir]){
      const offset=n*step*sign,x=baseX+offset;
      if(v&&(x-half<v.left||x+half>v.right)||this.weaponInk.crosses(x,y,half,h))continue;
      if(this.damageTexts.some(o=>o!==d&&o.active&&Math.abs(x-o.x)<half+o.labelWidth*.5+3&&
          y>o.y-o.labelHeight-4&&y-h<o.y+4))continue;
      d.laneOffset=offset;
      return x;
    }
    return now; // a completely packed lane leaves the figure visible at its existing position
  }

  private spawnActorCallout(id:string|undefined,x:number,y:number,caption:string,color:number,size:number){
    const head=this.captionAnchor(id);
    this.spawnCallout(head?.x??x,head?head.y-18-size: y,caption,color,size,!!head);
  }

  private spawnCallout(x:number,y:number,text:string,color:number,fontSize:number,anchored=false):void {
    if (!this.callouts.length) return;
    // One label per contact cluster. Damage still belongs to individual hits.
    if (this.callouts.some(other => other.active && other.caption === text && other.age < .42 &&
        Math.abs(other.x - x) < 118 && Math.abs(other.y - y) < 170)) return;
    let slot = this.callouts[0];
    for (let i = 0; i < this.callouts.length; i++) {
      if (!this.callouts[i].active) { slot = this.callouts[i]; break; }
      if (this.callouts[i].age > slot.age) slot = this.callouts[i];
    }
    // Stagger overlapping callouts (e.g. 柔化 / 二段 / 破隙 / 袭背) into clean vertical tiers.
    let cx = x, cy = y;
    for (let tier = 0; tier < 5; tier++) {
      let crowded = false;
      for (let i = 0; i < this.callouts.length; i++) {
        const other = this.callouts[i];
        if (!other.active || other === slot || other.age > other.life * 0.72) continue;
        if (Math.abs(other.x - cx) < 72 && Math.abs(other.y - cy) < 30) { crowded = true; break; }
      }
      if (!crowded) crowded = this.activeDamageList.some(n => n.active && n.age < n.life * .72
        && Math.abs(n.x - cx) < 68 && Math.abs(n.y - cy) < 39);
      if (!crowded) break;
      cy -= 31;
      if (tier % 2 === 1) cx += (tier === 1 ? -18 : 18);
    }
    // High juggles can enter the HUD strip. Never push an actor's callout DOWN onto
    // the head/body to save that label. Non-target UI callouts keep their HUD margin.
    slot.minY=anchored?Math.min(this.labelRoof(),cy):this.labelRoof();
    if(!anchored)cy=Math.max(slot.minY+18,cy);
    slot.caption = text;
    slot.active = true;
    slot.x = cx;
    slot.y = cy;
    slot.vy = -52;
    slot.age = 0;
    slot.life = text === '二段!' || text === '柔化!' ? .46 : .82;
    slot.label.setText?.(text);
    colorImpactLabel(slot.label,color);
    slot.label.setFontSize?.(fontSize);
    slot.label.setPosition?.(cx, cy);
    slot.label.setAlpha?.(1);
    slot.label.setScale?.(1.42);
    slot.label.setVisible?.(true);
  }

  public updateAndRender(
    visualDt: number,
    groundGfx: Phaser.GameObjects.Graphics,
    vfxGfx: Phaser.GameObjects.Graphics,
    effectsOn: boolean,
    reducedFlash: boolean,
    showDamageNumbers: boolean,
    player?:ActorViewState
  ): void {
    const dt = Math.min(0.05, Math.max(0, visualDt));
    const soft = reducedFlash ? 0.56 : 1.0;

    // 0. Awakening cinematic dark backdrop veil (fades out cleanly once awakening finishes)
    if (this.dimmerAlpha > 0.005 && effectsOn) {
      this.dimmerAlpha = Math.max(0, this.dimmerAlpha - dt * 0.42);
      if (!this.dimmerRect && typeof this.scene.add?.rectangle === 'function') {
        this.dimmerRect = this.scene.add.rectangle(640, 360, 1460, 860, 0x05030e, 0)
          .setScrollFactor?.(0)
          .setDepth?.(740)
          .setName?.('impact:awakening-dimmer');
      }
      this.dimmerRect?.setAlpha?.(this.dimmerAlpha).setVisible?.(this.dimmerAlpha > 0.005);
    } else if (this.dimmerRect) {
      this.dimmerAlpha = 0;
      this.dimmerRect.setVisible?.(false);
    }

    // 1. Ground Fractures (cracked stone fissures with glowing energy core)
    for (let i = 0; i < MAX_FRACTURES; i++) {
      const f = this.fractures[i];
      if (!f.active) continue;
      f.age += dt;
      if(f.age>=f.life||!effectsOn){f.active=false;f.paint?.setVisible(false);continue;}
      const t=f.age/f.life,extent=f.radius*(1.25+.85*Math.min(1,t*7)),fade=(1-t)*(1-t)*soft;
      f.paint?.setVisible(true).setPosition(f.x,f.y-3).setFlipX(f.seed%2===0)
        .setRotation((f.seed%3-1)*.14).setDisplaySize(extent,extent*.48)
        .setAlpha(fade*.31);
      // Batch dark stone fissures (1 lineStyle) then ember core segments (1 lineStyle) to cut Graphics commands 7x.
      const rays = 7, grow = Math.min(1, t * 8);
      groundGfx.lineStyle(2.2, 0x211821, fade * 0.46);
      for (let r = 0; r < rays; r++) {
        const ang = (r / rays) * Math.PI * 2 + (f.seed % 5) * 0.37;
        const len = f.radius * (0.62 + ((r * 37 + f.seed) % 10) * 0.05) * grow;
        const mx = f.x + Math.cos(ang + 0.14) * len * 0.52;
        const my = f.y + Math.sin(ang + 0.14) * len * 0.22;
        groundGfx.lineBetween(f.x, f.y, mx, my);
        groundGfx.lineBetween(mx, my, f.x + Math.cos(ang) * len, f.y + Math.sin(ang) * len * 0.42);
      }
      groundGfx.lineStyle(1.05, f.color, fade * 0.42);
      for (let r = 0; r < rays; r++) {
        const ang = (r / rays) * Math.PI * 2 + (f.seed % 5) * 0.37;
        const len = f.radius * (0.62 + ((r * 37 + f.seed) % 10) * 0.05) * grow;
        groundGfx.lineBetween(f.x, f.y, f.x + Math.cos(ang + 0.14) * len * 0.52, f.y + Math.sin(ang + 0.14) * len * 0.22);
      }
    }

    // 2. Crisp ground shockwave ellipses + optional painted dust plume.
    for (let i = 0; i < MAX_RINGS; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.life || !effectsOn) { r.active = false; r.plume?.setVisible(false); continue; }
      const t = r.age / r.life;
      const ease = 1 - Math.pow(1 - t, 3);
      r.radius = 16 + (r.maxRadius - 16) * ease;
      const alpha = Math.pow(1 - t, 1.2) * 0.92 * soft;
      if(r.plume){
        r.plume.setVisible(true).setPosition(r.x,r.y).setTint(r.color)
          .setDisplaySize(r.radius*2.0,r.radius*(r.doubleRing?.60:.44))
          .setAlpha(alpha*(r.doubleRing?.68:.48));
      }
      groundGfx.lineStyle(Math.max(1.4, (1 - t) * (r.doubleRing ? 4.0 : 2.6)), r.color, alpha * 0.68);
      groundGfx.strokeEllipse(r.x, r.y, r.radius * 2, r.radius * 0.72);
      if (r.doubleRing) {
        const inner = r.radius * 0.68;
        groundGfx.lineStyle(Math.max(1.0, (1 - t) * 1.9), 0xffffff, alpha * 0.56);
        groundGfx.strokeEllipse(r.x, r.y, inner * 2, inner * 0.72);
      }
    }

    // 3. Tapered Crescent Ribbon Blade Trails (reducedFlash softens fullscreen strobes, never erases weapon arcs!)
    const trailSoft = reducedFlash ? 0.86 : 1.0;
    const pose=effectsOn&&player?.action&&!player.dead?actorGeometry(this.scene,player.uid):undefined;
    if(pose&&player)drawReadyEdge(vfxGfx,player,pose,reducedFlash);
    for (let i = 0; i < MAX_TRAILS; i++) {
      const tr = this.trails[i];
      if (!tr.active) continue;
      if(tr.strike&&player){
        if(!pose||!drawPlayerStroke(vfxGfx,this.weaponInk,tr,tr.strike,player,pose,reducedFlash)){
          tr.active=false;tr.strike=undefined;
        }
        continue;
      }
      tr.age += dt;
      if (tr.age >= tr.duration || !effectsOn) { tr.active = false;tr.paint?.setVisible(false);continue; }
      if(tr.spec)this.drawBladeTrail(vfxGfx, tr, trailSoft);
    }

    // 4. Tapered Diamond Razor Slice Lines
    for (let i = 0; i < MAX_SLICES; i++) {
      const s = this.slices[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life || !effectsOn) { s.active = false; continue; }
      const t = s.age / s.life;
      const alpha = Math.pow(1 - t, 1.35) * soft;
      const rad = s.angleDeg * DEG2RAD;
      const half = s.length * 0.5 * (0.65 + Math.min(1, t * 4.5) * 0.42);
      const dx = Math.cos(rad) * half;
      const dy = Math.sin(rad) * half;
      const nx = -Math.sin(rad) * s.thickness * 0.5 * (1 - t * 0.5);
      const ny = Math.cos(rad) * s.thickness * 0.5 * (1 - t * 0.5);

      vfxGfx.fillStyle(s.color, alpha * 0.68);
      vfxGfx.beginPath();
      vfxGfx.moveTo(s.x - dx, s.y - dy);
      vfxGfx.lineTo(s.x + nx, s.y + ny);
      vfxGfx.lineTo(s.x + dx, s.y + dy);
      vfxGfx.lineTo(s.x - nx, s.y - ny);
      vfxGfx.closePath();
      vfxGfx.fillPath();

      const cnx = nx * 0.36;
      const cny = ny * 0.36;
      vfxGfx.fillStyle(0xffffff, alpha * 0.96);
      vfxGfx.beginPath();
      vfxGfx.moveTo(s.x - dx * 0.94, s.y - dy * 0.94);
      vfxGfx.lineTo(s.x + cnx, s.y + cny);
      vfxGfx.lineTo(s.x + dx * 0.94, s.y + dy * 0.94);
      vfxGfx.lineTo(s.x - cnx, s.y - cny);
      vfxGfx.closePath();
      vfxGfx.fillPath();
    }

    // 5. Anime Contact-Frame Star Flares
    for (let i = 0; i < MAX_FLARES; i++) {
      const f = this.flares[i];
      if (!f.active) continue;
      f.age += dt;
      if (f.age >= f.life || !effectsOn&&!f.essential) { f.active = false; continue; }
      const t = f.age / f.life;
      const alpha = f.contact ? (1-t*t)**1.9*(reducedFlash?.79:1) : Math.pow(1 - t, 1.35) * soft;
      const r = f.radius * (0.48 + Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * 0.74);
      const w = Math.max(2.2, f.radius * 0.15 * (1 - t * 0.65));

      if(f.magic){
        // Light diffracts out of the contact. Long, offset filaments keep
        // the impact's span without a solid star across the entire body.
        const core=Math.min(16,w*1.26);
        vfxGfx.fillStyle(f.color,.21*alpha).fillCircle(f.x,f.y,core*1.74);
        vfxGfx.fillStyle(f.color,.45*alpha).fillCircle(f.x,f.y,core);
        vfxGfx.fillStyle(0xffffff,.96*alpha).fillCircle(f.x,f.y,core*.44);
        for(let i=0;i<7;i++){
          const angle=f.angleRad+i*2.39996;
          const u=Math.cos(angle),v=Math.sin(angle);
          const span=r*(i===0?1.12:.54+.27*Math.sin(i*7.4));
          const offset=span*(.02+t*.31),length=span+offset,flare=length*.46;
          const X=f.x+u*offset,Y=f.y+v*offset;
          const bend=Math.sin(angle*3.3)*core;
          const U=f.x+u*flare-v*bend,V=f.y+v*flare+u*bend;
          vfxGfx.lineStyle(core*.63,f.color,alpha*.48).lineBetween(X,Y,U,V);
          vfxGfx.lineStyle(core*.25,0xffffff,alpha).lineBetween(X,Y,U,V);
          vfxGfx.lineStyle(1.65,f.color,alpha*.9).lineBetween(U,V,f.x+u*length,f.y+v*length);
        }
        continue;
      }

      for (let arm = 0; arm < 2; arm++) {
        const ang = f.angleRad + arm * (Math.PI * 0.5);
        const len = arm === 0 ? r * 1.18 : r * 0.74;
        const dx = Math.cos(ang) * len;
        const dy = Math.sin(ang) * len;
        const nx = -Math.sin(ang) * w;
        const ny = Math.cos(ang) * w;

        vfxGfx.fillStyle(f.color, alpha * 0.72);
        vfxGfx.beginPath();
        vfxGfx.moveTo(f.x - dx, f.y - dy);
        vfxGfx.lineTo(f.x + nx, f.y + ny);
        vfxGfx.lineTo(f.x + dx, f.y + dy);
        vfxGfx.lineTo(f.x - nx, f.y - ny);
        vfxGfx.closePath();
        vfxGfx.fillPath();

        vfxGfx.fillStyle(0xffffff, alpha * 0.96);
        vfxGfx.beginPath();
        vfxGfx.moveTo(f.x - dx * 0.76, f.y - dy * 0.76);
        vfxGfx.lineTo(f.x + nx * 0.42, f.y + ny * 0.42);
        vfxGfx.lineTo(f.x + dx * 0.76, f.y + dy * 0.76);
        vfxGfx.lineTo(f.x - nx * 0.42, f.y - ny * 0.42);
        vfxGfx.closePath();
        vfxGfx.fillPath();
      }
    }

    // 6. High-Velocity Directional Sparks & Embers (drawn as velocity-stretched streaks)
    for (let i = 0; i < MAX_SPARKS; i++) {
      const p = this.sparks[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life || !effectsOn) { p.active = false; continue; }
      p.vz -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      const t = p.age / p.life;
      const alpha = (1 - t) * p.alpha * soft;
      const sx = p.x;
      const sy = p.y - p.z;
      const sz = p.size * (1 - t * 0.45);
      // Streak along velocity vector for crisp high-speed anime spark feel
      const tailX = sx - p.vx * 0.044;
      const tailY = sy + (p.vz - p.vy) * 0.044;
      if(p.steel){
        const dx=sx-tailX,dy=sy-tailY,half=sz*.26/Math.max(1,Math.hypot(dx,dy));
        vfxGfx.fillStyle(p.color,alpha).fillTriangle(tailX,tailY,sx+dy*half,sy-dx*half,sx-dy*half,sy+dx*half);
        vfxGfx.lineStyle(Math.max(.65,sz*.19),0xfff1cc,alpha).lineBetween(sx-dx*.45,sy-dy*.45,sx,sy);
        continue;
      }
      vfxGfx.lineStyle(Math.max(1.4, sz * 0.62), p.color, alpha);
      vfxGfx.lineBetween(tailX, tailY, sx, sy);
      vfxGfx.lineStyle(Math.max(.65,sz*.25),0xfff1cc,alpha*.93);
      vfxGfx.lineBetween(sx+(tailX-sx)*.49,sy+(tailY-sy)*.49,sx,sy);
    }

    // 7. Pooled Floating Damage Numbers
    for (let i = 0; i < this.damageTexts.length; i++) {
      const d = this.damageTexts[i];
      if (!d.active) continue;
      d.age += dt;
      if (d.age >= d.life || !showDamageNumbers) {
        d.active = false;
        d.label.setVisible?.(false);
        continue;
      }
      // Evaluate in elapsed time, so 30/60/120 Hz get the same arc. The late
      // descent fades above the crown, never clamped down into an airborne victim.
      d.y=d.anchorY+d.vy*d.age+105*d.age*d.age;
      d.x=this.readableX(d,d.anchorX+d.vx*d.age,d.y);
      const p=d.age/d.life,style=damageStyle(d.tone);
      d.label.setPosition?.(d.x,d.y);
      d.label.setAlpha?.(style.alpha*(p<.62?1:(1-p)/.38));
      const bounce=Math.min(1,p*4.6);
      d.label.setScale?.(1+style.overshoot*(1-bounce)**2 - (style.alpha===1?.07*Math.sin(bounce*Math.PI):0));
    }

    // 8. Pooled Combat Callouts
    for (let i = 0; i < this.callouts.length; i++) {
      const c = this.callouts[i];
      if (!c.active) continue;
      c.age += dt;
      if (c.age >= c.life) {
        c.active = false;
        c.label.setVisible?.(false);
        continue;
      }
      c.vy += 55 * dt;
      c.y = Math.max(c.minY,c.y + c.vy * dt);
      const p = c.age / c.life;
      c.label.setPosition?.(c.x, c.y);
      c.label.setAlpha?.(p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35);
      c.label.setScale?.(1 + Math.max(0, 1 - p * 5) * 0.42);
    }
  }

  private drawBladeTrail(g: Phaser.GameObjects.Graphics, tr: PooledTrail, soft: number): void {
    const spec = tr.spec!;
    const t = tr.age / tr.duration;
    const alpha = Math.pow(1 - t, 1.32) * soft;
    const cx = tr.x + tr.dir * spec.offsetX;
    const cy = tr.y - tr.z + spec.offsetY;

    if(tr.paint){
      const reach=spec.radiusX,reverse=spec.endAngleDeg<spec.startAngleDeg;
      const sweep=1-Math.pow(1-Math.min(1,t*1.6),3);
      const angle=spec.isThrust?0:tr.dir*((spec.startAngleDeg+spec.endAngleDeg)*.5*DEG2RAD+
        (reverse?-1:1)*(sweep-.52)*1.12);
      const height=spec.isThrust?spec.thickness*1.45:spec.radiusY*1.98;
      // Layer painted texture additively as soft texture accent — never suppress the crisp crescent ribbon below!
      tr.paint.setVisible(true).setBlendMode?.(Phaser.BlendModes.ADD).setFlip(tr.dir<0,!spec.isThrust&&reverse)
        .setPosition(cx+tr.dir*reach*(spec.isThrust?.36+.18*sweep:.21),cy+(reverse?-1:1)*height*(sweep-.50)*.19)
        .setDisplaySize(reach*(spec.isThrust?1.34:1.83)*(.83+.23*sweep),height).setRotation(angle)
        .setTint(spec.isFlame?0xff9955:spec.primaryColor).setAlpha(Math.min(.52,alpha*.46));
    }
    if (spec.isThrust) {
      const len = spec.radiusX * (0.65 + Math.min(1, t * 3.2) * 0.45);
      const x0 = cx - tr.dir * 48;
      const x1 = cx + tr.dir * len;
      const halfThick = spec.thickness * 0.55 * (1 - t * 0.45);
      const midX = x0 + (x1 - x0) * 0.62;
      g.fillStyle(spec.glowColor, alpha * 0.44);
      g.beginPath();
      g.moveTo(x0, cy);
      g.lineTo(midX, cy - halfThick * 1.35);
      g.lineTo(x1, cy);
      g.lineTo(midX, cy + halfThick * 1.35);
      g.closePath();
      g.fillPath();

      g.fillStyle(spec.primaryColor, alpha * 0.88);
      g.beginPath();
      g.moveTo(x0 + tr.dir * 14, cy);
      g.lineTo(midX, cy - halfThick * 0.72);
      g.lineTo(x1, cy);
      g.lineTo(midX, cy + halfThick * 0.72);
      g.closePath();
      g.fillPath();

      const coreHalf = Math.max(1.8, halfThick * 0.30);
      g.fillStyle(spec.coreColor, alpha);
      g.beginPath();
      g.moveTo(x0 + tr.dir * 24, cy);
      g.lineTo(midX, cy - coreHalf);
      g.lineTo(x1 + tr.dir * 10, cy);
      g.lineTo(midX, cy + coreHalf);
      g.closePath();
      g.fillPath();
      return;
    }

    const sweepProgress = Math.min(1, t * 2.9);
    const tailProgress = Math.max(0, (t - 0.14) * 1.16);
    const aStart = (spec.startAngleDeg + (spec.endAngleDeg - spec.startAngleDeg) * tailProgress) * DEG2RAD;
    const aEnd = (spec.startAngleDeg + (spec.endAngleDeg - spec.startAngleDeg) * sweepProgress) * DEG2RAD;

    const segments = 12;
    for (let s = 0; s <= segments; s++) {
      const f = s / segments;
      const ang = aStart + (aEnd - aStart) * f;
      const taper = Math.pow(Math.sin(f * Math.PI), 0.72);
      const thick = spec.thickness * (0.04 + 0.96 * taper) * (1 - t * 0.22);
      const cosA = Math.cos(ang) * tr.dir;
      const sinA = Math.sin(ang);

      this.outerX[s] = cx + cosA * spec.radiusX;
      this.outerY[s] = cy + sinA * spec.radiusY;
      this.innerX[s] = cx + cosA * Math.max(8, spec.radiusX - thick);
      this.innerY[s] = cy + sinA * Math.max(8, spec.radiusY - thick * 0.85);
    }

    // Expanded outer glow + luminous translucent core rendered as direct triangle strips (zero polygon triangulation).
    g.fillStyle(spec.glowColor, alpha * 0.36);
    this.fillRibbon(g, segments, 1.56);

    g.fillStyle(spec.primaryColor, alpha * 0.76);
    this.fillRibbon(g, segments, 1);

    g.lineStyle(Math.max(2.2, spec.thickness * 0.16), spec.coreColor, alpha * 0.96);
    g.beginPath();
    for (let s = 0; s <= segments; s++) {
      if (s === 0) g.moveTo(this.outerX[s], this.outerY[s]);
      else g.lineTo(this.outerX[s], this.outerY[s]);
    }
    g.strokePath();
  }

  private fillRibbon(g: Phaser.GameObjects.Graphics, segments: number, expand = 1): void {
    const ox = this.outerX, oy = this.outerY, ix = this.innerX, iy = this.innerY;
    const half = expand * 0.5;
    for (let i = 0; i < segments; i++) {
      let ax0 = ox[i], ay0 = oy[i], bx0 = ix[i], by0 = iy[i];
      let ax1 = ox[i + 1], ay1 = oy[i + 1], bx1 = ix[i + 1], by1 = iy[i + 1];
      if (expand !== 1) {
        const mx0 = (ax0 + bx0) * 0.5, my0 = (ay0 + by0) * 0.5;
        const mx1 = (ax1 + bx1) * 0.5, my1 = (ay1 + by1) * 0.5;
        ax0 = mx0 + (ox[i] - ix[i]) * half; ay0 = my0 + (oy[i] - iy[i]) * half;
        bx0 = mx0 - (ox[i] - ix[i]) * half; by0 = my0 - (oy[i] - iy[i]) * half;
        ax1 = mx1 + (ox[i + 1] - ix[i + 1]) * half; ay1 = my1 + (oy[i + 1] - iy[i + 1]) * half;
        bx1 = mx1 - (ox[i + 1] - ix[i + 1]) * half; by1 = my1 - (oy[i + 1] - iy[i + 1]) * half;
      }
      g.fillTriangle(ax0, ay0, ax1, ay1, bx0, by0);
      g.fillTriangle(bx0, by0, ax1, ay1, bx1, by1);
    }
  }

  public destroy(): void {
    this.dimmerRect?.destroy?.();
    this.dimmerRect = undefined;
    for (let i = 0; i < this.damageTexts.length; i++) this.damageTexts[i].label.destroy?.();
    for (let i = 0; i < this.callouts.length; i++) this.callouts[i].label.destroy?.();
    this.damageTexts.length = 0;
    this.callouts.length = 0;
    this.activeDamageList.length = 0;
    this.clearAll();
    for(const fracture of this.fractures)fracture.paint?.destroy();
    for(const wave of this.rings)wave.plume?.destroy();
    for(const trail of this.trails)trail.paint?.destroy();
  }
}
