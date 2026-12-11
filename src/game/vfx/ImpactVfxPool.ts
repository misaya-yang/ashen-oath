import Phaser from 'phaser';
import {CAST_AND_QUAKE_PAINT,castAndQuakeFrames} from './paintedProjectiles';
import type { CombatEvent } from '../../shared/types';
import { feelOf } from '../feel/impactPresentation';
import { mergeableDamage, type DamageNumberValue } from './damageNumberModel';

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
  ground_1: {
    startAngleDeg: -135, endAngleDeg: 35, radiusX: 122, radiusY: 50, offsetX: 28, offsetY: -62,
    thickness: 26, primaryColor: 0x38bdf8, coreColor: 0xe0f2fe, glowColor: 0x6366f1, duration: 0.19,
  },
  ground_2: {
    startAngleDeg: 118, endAngleDeg: -68, radiusX: 128, radiusY: 82, offsetX: 28, offsetY: -66,
    thickness: 28, primaryColor: 0x22d3ee, coreColor: 0xf0f9ff, glowColor: 0x818cf8, duration: 0.20,
  },
  ground_3: {
    startAngleDeg: -16, endAngleDeg: 18, radiusX: 174, radiusY: 42, offsetX: 40, offsetY: -64,
    thickness: 32, primaryColor: 0x38e8ff, coreColor: 0xffffff, glowColor: 0x6366f1, duration: 0.21,
    isThrust: true,
  },
  ground_4: {
    startAngleDeg: 132, endAngleDeg: -102, radiusX: 146, radiusY: 118, offsetX: 32, offsetY: -76,
    thickness: 34, primaryColor: 0x38e8ff, coreColor: 0xffffff, glowColor: 0xa855f7, duration: 0.24,
  },
  ground_5: {
    startAngleDeg: -175, endAngleDeg: 112, radiusX: 150, radiusY: 62, offsetX: 20, offsetY: -64,
    thickness: 34, primaryColor: 0x818cf8, coreColor: 0xf5f3ff, glowColor: 0x22d3ee, duration: 0.24,
  },
  ground_6: {
    startAngleDeg: -148, endAngleDeg: 80, radiusX: 186, radiusY: 122, offsetX: 38, offsetY: -74,
    thickness: 48, primaryColor: 0xa855f7, coreColor: 0xffffff, glowColor: 0x38e8ff, duration: 0.30,
    isSlam: true,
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
  boss_execute: {
    startAngleDeg: -155, endAngleDeg: 75, radiusX: 220, radiusY: 132, offsetX: 44, offsetY: -76,
    thickness: 54, primaryColor: 0xfbbf24, coreColor: 0xffffff, glowColor: 0xf43f5e, duration: 0.34,
    isSlam: true,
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
  reed_wave: {
    startAngleDeg: -140, endAngleDeg: 62, radiusX: 176, radiusY: 92, offsetX: 36, offsetY: -66,
    thickness: 40, primaryColor: 0x2dd4bf, coreColor: 0xffffff, glowColor: 0x38bdf8, duration: 0.27,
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

interface PooledTrail {
  paint?:Phaser.GameObjects.Image;
  active: boolean;
  x: number;
  y: number;
  z: number;
  dir: number;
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
  label: Phaser.GameObjects.Text;
  active: boolean;
  x: number;
  y: number;
  vy: number;
  dir: number;
  life: number;
}

interface PooledCallout {
  label: Phaser.GameObjects.Text;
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
  private readonly canCreateText: boolean;
  private dimmerRect?: Phaser.GameObjects.Rectangle;
  private dimmerAlpha = 0;

  // Scratch arrays reused across every ribbon render to keep GC pressure zero.
  private readonly outerX = new Float32Array(20);
  private readonly outerY = new Float32Array(20);
  private readonly innerX = new Float32Array(20);
  private readonly innerY = new Float32Array(20);

  constructor(private readonly scene: Phaser.Scene) {
    this.canCreateText = typeof scene.add?.text === 'function';

    for (let i = 0; i < MAX_TRAILS; i++) {
      this.trails.push({ active: false, x: 0, y: 0, z: 0, dir: 1, spec: null, age: 0, duration: 0.2 });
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
      for (let i = 0; i < MAX_DAMAGE_TEXTS; i++) {
        const label = scene.add.text(0, 0, '', {
          fontFamily: 'Ashen, "Noto Sans SC", "PingFang SC", sans-serif',
          fontSize: '24px',
          fontStyle: 'bold',
          color: '#f8fafc',
          stroke: '#090b12',
          strokeThickness: 5,
        });
        label.setName?.('impact:damage-number');
        label.setOrigin?.(0.5, 0.5);
        label.setDepth?.(2150);
        label.setVisible?.(false);
        this.damageTexts.push({
          label, active: false, x: 0, y: 0, vy: -95, dir: 1, age: 0, life: 0.64,
          targetId: '', moveId: '', amount: 0,
        });
      }
      for (let i = 0; i < MAX_CALLOUTS; i++) {
        const label = scene.add.text(0, 0, '', {
          fontFamily: 'Ashen, "Noto Sans SC", "PingFang SC", sans-serif',
          fontSize: '26px',
          fontStyle: 'bold',
          color: '#fb923c',
          stroke: '#090b12',
          strokeThickness: 5,
        });
        label.setName?.('impact:poise-break');
        label.setOrigin?.(0.5, 0.5);
        label.setDepth?.(2160);
        label.setVisible?.(false);
        this.callouts.push({ label, active: false, x: 0, y: 0, vy: -52, age: 0, life: 0.80 });
      }
    }
  }

  public clearAll(): void {
    for(const trail of this.trails){trail.active=false;trail.paint?.setVisible(false);}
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

    // 1. Callouts (Poise Break / Parry / Phase)
    if (e.type === 'message' && e.kind === 'poise-break') {
      this.spawnCallout(x, py - 92, '破势!', '#fb923c', 30);
    } else if (e.type === 'parry') {
      this.spawnCallout(x, py - 92, '精准格挡!', '#fde047', 28);
      const edge=x+dir*29, height=z+52;
      if(effectsOn)this.spawnSparks(edge,y,height,dir,reducedFlash?7:13,0xffde9d,0x85dfff);
      this.spawnFlare(edge,y-height,reducedFlash?36:53,0xffde9d,.105,-28*dir,true);
    }

    // 2. Tapered Crescent Blade Trails & Mage Elemental Cast Bursts on strike/release!
    if (effectsOn && e.actorId === 'player' && e.type === 'action' && (e.phase === 'strike' || e.phase === 'release') && e.moveId) {
      // A caster's ranged execution already has a beam and a target flare.
      const spec = e.kind==='beam'?undefined:SWORD_TRAILS[e.moveId];
      if (spec) {
        this.spawnTrail(x, y, z, dir, spec);
        if (spec.isFlame) {
          this.spawnEmbers(x + dir * 68, y, z + 46, dir, reducedFlash ? 8 : 20);
        }
        if (spec.isSlam) {
          this.spawnRing(x + dir * 56, y, 175, spec.primaryColor, 0.36, true);
          this.spawnFracture(x + dir * 56, y, 145, spec.primaryColor);
        }
      } else if (!paintProfessionCast && e.element && ['fire', 'frost', 'ice', 'lightning', 'arcane'].includes(e.element)) {
        // Mage spell cast muzzle flare, elemental ring, and sparks
        const isFire = e.element === 'fire';
        const isFrost = e.element === 'frost' || e.element === 'ice';
        const isBolt = e.element === 'lightning';
        const colA = isFire ? 0xf97316 : isFrost ? 0x38e8ff : isBolt ? 0xc084fc : 0xe879f9;
        const colB = isFire ? 0xfef08a : isFrost ? 0xe0f2fe : 0x38e8ff;
        const isBigSpell = !['mage_spark', 'mage_twin', 'mage_orb', 'cinder_bolt', 'rime_bolt'].includes(e.moveId);
        this.spawnFlare(x + dir * 44, py - 62, isBigSpell ? 64 : 42, colA, isBigSpell ? 0.14 : 0.10, -20 * dir);
        this.spawnSparks(x + dir * 42, y, z + 58, dir, reducedFlash ? 5 : isBigSpell ? 14 : 8, colA, colB);
        if (isFire && isBigSpell) this.spawnEmbers(x + dir * 64, y, z + 44, dir, reducedFlash ? 6 : 16);
        if (isBigSpell) {
          this.spawnRing(x + dir * 40, y, 160, colA, 0.34, true);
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
      if (e.phase === 'formation') {
        this.dimmerAlpha = reducedFlash ? 0.25 : 0.48;
        if(!paintProfessionCast)this.spawnRing(x, y, 320, 0xe879f9, 0.55, true);
        this.spawnSparks(x, y, 42, dir, reducedFlash ? 12 : 28, 0x38e8ff, 0xe879f9);
      } else if (e.phase === 'volley') {
        this.dimmerAlpha = Math.max(this.dimmerAlpha, reducedFlash ? 0.24 : 0.46);
        if(paintProfessionCast)return;
        const beat = Number(e.data?.beat ?? 0);
        const angles = [-32, 26, -58, 44];
        this.spawnSlice(
          x + ((beat % 2 === 0 ? 1 : -1) * 48),
          py - 72 + ((beat % 3) - 1) * 24,
          angles[beat % angles.length],
          360,
          24,
          beat % 2 === 0 ? 0xe879f9 : 0x38e8ff,
          0.26
        );
        this.spawnRing(x, y, 260, 0x38e8ff, 0.34, false);
      } else if (e.phase === 'finisher') {
        this.dimmerAlpha = reducedFlash ? 0.16 : 0.36;
        if(paintProfessionCast)return;
        this.spawnSlice(x, py - 78, -22, 520, 38, 0xe879f9, 0.36);
        this.spawnSlice(x, py - 78, 28, 480, 34, 0x38e8ff, 0.34);
        this.spawnRing(x, y, 390, 0xe879f9, 0.52, true);
        this.spawnFracture(x, y, 290, 0xe879f9);
        this.spawnSparks(x, y, 58, dir, reducedFlash ? 18 : 44, 0xe879f9, 0x38e8ff);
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
      const isCrit = broken || e.data?.opening === true || feelKey === 'finisher' || feelKey === 'ultimate';
      const fromPlayer = e.actorId === 'player';

      if (effectsOn && e.data?.secondary !== true) {
        const matKey = blocked ? 'metal' : String(e.data?.material ?? 'flesh');
        const [matA, matB] = MATERIAL_COLORS[matKey] ?? [0x38e8ff, 0xffffff];
        const primary = blocked ? 0x93c5fd : broken ? 0xfb923c : isCrit ? 0xfde047 : e.element === 'fire' ? 0xf97316 : e.element === 'lightning' ? 0xc084fc : e.element === 'frost' || e.element === 'ice' ? 0x38e8ff : matA;
        const secondary = blocked ? 0xffffff : broken ? 0xfde047 : matB;

        const baseCount = isFinisher ? 18 : isHeavy ? 12 : 7;
        const count = reducedFlash ? Math.max(3, Math.round(baseCount * 0.5)) : baseCount;
        this.spawnSparks(x, y, z, blocked ? -dir : dir, count, primary, secondary);

        const moveAngle = (SLICE_ANGLES[e.moveId ?? ''] ?? -28) * dir;
        const flareRadius = Math.max(
          34,
          (feel?.sparkPx ? feel.sparkPx * 0.44 : isFinisher ? 74 : isHeavy ? 56 : 38) * (reducedFlash ? 0.72 : 1)
        );
        this.spawnFlare(
          x, py, flareRadius, primary,
          isFinisher ? 0.14 : isHeavy ? 0.115 : 0.09,
          moveAngle
        );

        if (fromPlayer || isHeavy) {
          this.spawnSlice(
            x, py, moveAngle,
            isFinisher ? 190 : isHeavy ? 142 : 98,
            isFinisher ? 20 : isHeavy ? 15 : 10,
            primary,
            isFinisher ? 0.16 : 0.11
          );
          if (isFinisher || broken) {
            // Cross X-slash for visceral finisher / break confirmation!
            this.spawnSlice(x, py, moveAngle + 76, 162, 16, secondary, 0.14);
          }
        }

        if (broken || feelKey === 'slam' || feelKey === 'finisher' || feelKey === 'ultimate') {
          const groundY = e.targetY ?? y;
          this.spawnRing(x, groundY, broken ? 190 : feelKey === 'finisher' ? 165 : 155, primary, 0.38, true);
          if (feelKey === 'slam' || feelKey === 'finisher' || broken) {
            this.spawnFracture(x, groundY, broken ? 175 : 145, primary);
          }
        }
      }

      if (showDamageNumbers && fromPlayer) {
        this.spawnDamageText(e, x, py - 28, dir, broken, isCrit, blocked);
      }
    }

    // 5. Enemy Kill Burst & Boss Phase Ring
    if (effectsOn && e.type === 'kill') {
      const col = e.element === 'fire' ? 0xf97316 : e.element === 'frost' ? 0x38e8ff : 0xa855f7;
      this.spawnSparks(x, y, z + 42, dir, reducedFlash ? 8 : 18, col, 0xfde047);
      if (e.data?.boss || e.data?.elite) {
        this.spawnRing(x, y, e.data?.boss ? 320 : 185, 0xfbbf24, 0.52, true);
      }
    }
    if (effectsOn && e.type === 'phase') {
      this.spawnRing(x, y, 275, 0xf43f5e, 0.54, true);
      this.spawnFracture(x, y, 210, 0xf43f5e);
    }
    if (effectsOn && e.type === 'land') {
      this.spawnRing(x, y, 58, 0xd6c9b4, 0.20, false);
    }
  }

  private spawnTrail(x: number, y: number, z: number, dir: number, spec: BladeTrailSpec): void {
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
    if(!slot.paint&&this.scene.textures?.exists?.('vault:omens')){
      slot.paint=this.scene.add.image(0,0,'vault:omens',4).setName('sweep:ink').setDepth(1786).setVisible(false);
    }
    slot.age = 0;
    slot.duration = spec.duration;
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

  private spawnFlare(x: number, y: number, radius: number, color: number, life: number, angleDeg: number, essential=false): void {
    let slot = this.flares[0];
    for (let i = 0; i < MAX_FLARES; i++) {
      if (!this.flares[i].active) { slot = this.flares[i]; break; }
      if (this.flares[i].age > slot.age) slot = this.flares[i];
    }
    slot.active = true;
    slot.essential = essential;
    slot.x = x;
    slot.y = y;
    slot.radius = radius;
    slot.color = color;
    slot.age = 0;
    slot.life = life;
    slot.angleRad = angleDeg * DEG2RAD;
  }

  private spawnSparks(x: number, y: number, z: number, dir: number, count: number, colorA: number, colorB: number): void {
    let spawned = 0;
    for (let i = 0; i < MAX_SPARKS && spawned < count; i++) {
      const p = this.sparks[i];
      if (p.active) continue;
      p.active = true;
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
      p.life = 0.20 + Math.random() * 0.24;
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

  private spawnDamageText(
    e: CombatEvent,
    x: number,
    y: number,
    dir: number,
    broken: boolean,
    isCrit: boolean,
    blocked: boolean
  ): void {
    if (!this.damageTexts.length) return;
    this.activeDamageList.length = 0;
    for (let i = 0; i < this.damageTexts.length; i++) {
      if (this.damageTexts[i].active) this.activeDamageList.push(this.damageTexts[i]);
    }
    const existing = mergeableDamage(this.activeDamageList, e);
    if (existing) {
      existing.amount += e.amount!;
      existing.age = 0;
      existing.vy = -105;
      const text = isCrit || broken ? `${existing.amount}!` : String(existing.amount);
      existing.label.setText?.(text);
      existing.label.setScale?.(1.32);
      if (broken || isCrit) {
        existing.label.setFontSize?.(broken ? 34 : 30);
        existing.label.setColor?.(broken ? '#fb923c' : '#fde047');
      }
      return;
    }

    let slot = this.damageTexts[0];
    for (let i = 0; i < this.damageTexts.length; i++) {
      if (!this.damageTexts[i].active) { slot = this.damageTexts[i]; break; }
      if (this.damageTexts[i].age > slot.age) slot = this.damageTexts[i];
    }
    slot.active = true;
    slot.vy = isCrit || broken ? -115 : -92;
    slot.dir = dir;
    slot.age = 0;
    slot.life = isCrit || broken ? 0.72 : 0.60;
    slot.targetId = e.targetId ?? '';
    slot.moveId = e.moveId ?? '';
    slot.amount = e.amount!;

    const content = blocked ? `格挡 ${e.amount}` : (isCrit || broken) ? `${e.amount}!` : String(e.amount);
    const color = blocked ? '#93c5fd' : broken ? '#fb923c' : isCrit ? '#fde047' : '#f8fafc';
    const fontSize = blocked ? 19 : broken ? 34 : isCrit ? 30 : 24;
    slot.label.setText?.(content);
    slot.label.setColor?.(color);
    slot.label.setFontSize?.(fontSize);
    // Inspect a bounded fan once at spawn. Repeated hits stay attached to
    // their original label, even when several targets occupy the same lane.
    const halfWidth = (slot.label.width || 46) * .63;
    let best = Infinity;
    for (let i = 0; i < 15; i++) {
      const row = Math.floor(i / 3), side = i % 3;
      const cx = x + (side === 0 ? 0 : (side === 1 ? dir : -dir) * (halfWidth + 37));
      const cy = y - row * 43;
      if (row && cy < 130) break;
      let cost = row * 3 + side * 2;
      for (let j = 0; j < this.activeDamageList.length; j++) {
        const other = this.activeDamageList[j];
        if (other === slot || other.age > other.life * .82) continue;
        const overlap = halfWidth + (other.label.width || 46) * .61 + 4 - Math.abs(other.x - cx);
        const height = (fontSize + (other.label.height || 34)) * .57 + 5 - Math.abs(other.y - cy);
        if (overlap > 0 && height > 0) cost += 30 + overlap * height;
      }
      if (cost < best) { best = cost; slot.x = cx; slot.y = cy; }
      if (best < (row + 1) * 3 && side === 2 || best === 0) break;
    }
    slot.label.setPosition?.(slot.x, slot.y);
    slot.label.setAlpha?.(1);
    slot.label.setScale?.(isCrit || broken ? 1.36 : 1.24);
    slot.label.setVisible?.(true);
  }

  private spawnCallout(x: number, y: number, text: string, color: string, fontSize: number): void {
    if (!this.callouts.length) return;
    let slot = this.callouts[0];
    for (let i = 0; i < this.callouts.length; i++) {
      if (!this.callouts[i].active) { slot = this.callouts[i]; break; }
      if (this.callouts[i].age > slot.age) slot = this.callouts[i];
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vy = -56;
    slot.age = 0;
    slot.life = 0.80;
    slot.label.setText?.(text);
    slot.label.setColor?.(color);
    slot.label.setFontSize?.(fontSize);
    slot.label.setPosition?.(x, y);
    slot.label.setAlpha?.(1);
    slot.label.setScale?.(1.30);
    slot.label.setVisible?.(true);
  }

  public updateAndRender(
    visualDt: number,
    groundGfx: Phaser.GameObjects.Graphics,
    vfxGfx: Phaser.GameObjects.Graphics,
    effectsOn: boolean,
    reducedFlash: boolean,
    showDamageNumbers: boolean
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
      const t=f.age/f.life,extent=f.radius*(1.25+.85*Math.min(1,t*7));
      f.paint?.setVisible(true).setPosition(f.x,f.y-3).setFlipX(f.seed%2===0)
        .setRotation((f.seed%3-1)*.14).setDisplaySize(extent,extent*.48)
        .setAlpha((1-t)*(1-t)*soft*.89);
    }

    // 2. Recycled ground dust follows the expanding contact wave.
    for (let i = 0; i < MAX_RINGS; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.life || !effectsOn) { r.active = false; r.plume?.setVisible(false); continue; }
      const t = r.age / r.life;
      const ease = 1 - Math.pow(1 - t, 3);
      r.radius = 16 + (r.maxRadius - 16) * ease;
      const alpha = (1 - t) * 0.90 * soft;
      if(r.plume){
        r.plume.setVisible(true).setPosition(r.x,r.y).setTint(r.color)
          .setDisplaySize(r.radius*2.1,r.radius*(r.doubleRing?.63:.46))
          .setAlpha(alpha*(r.doubleRing?.92:.69));
      }
    }

    // 3. Tapered Crescent Ribbon Blade Trails
    for (let i = 0; i < MAX_TRAILS; i++) {
      const tr = this.trails[i];
      if (!tr.active || !tr.spec) continue;
      tr.age += dt;
      if (tr.age >= tr.duration || !effectsOn) { tr.active = false;tr.paint?.setVisible(false);continue; }
      this.drawBladeTrail(vfxGfx, tr, soft);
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
      const alpha = Math.pow(1 - t, 1.35) * soft;
      const r = f.radius * (0.48 + Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * 0.74);
      const w = Math.max(2.2, f.radius * 0.15 * (1 - t * 0.65));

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
      d.vy += 155 * dt;
      d.y += d.vy * dt;
      d.x += d.dir * 16 * dt;
      const p = d.age / d.life;
      d.label.setPosition?.(d.x, d.y);
      d.label.setAlpha?.(p < 0.62 ? 1 : 1 - (p - 0.62) / 0.38);
      d.label.setScale?.(1 + Math.max(0, 1 - p * 4.5) * 0.32);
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
      c.y += c.vy * dt;
      const p = c.age / c.life;
      c.label.setPosition?.(c.x, c.y);
      c.label.setAlpha?.(p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35);
      c.label.setScale?.(1 + Math.max(0, 1 - p * 5) * 0.28);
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
      tr.paint.setVisible(true).setFlip(tr.dir<0,!spec.isThrust&&reverse)
        .setPosition(cx+tr.dir*reach*(spec.isThrust?.36+.18*sweep:.21),cy+(reverse?-1:1)*height*(sweep-.50)*.19)
        .setDisplaySize(reach*(spec.isThrust?1.34:1.83)*(.83+.23*sweep),height).setRotation(angle)
        .setTint(spec.isFlame?0xff9955:spec.coreColor).setAlpha(Math.min(1,alpha*1.25));
      return;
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

    const segments = 14;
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

    g.fillStyle(spec.glowColor, alpha * 0.42);
    this.fillRibbon(g, segments);

    g.fillStyle(spec.primaryColor, alpha * 0.86);
    this.fillRibbon(g, segments);

    g.lineStyle(Math.max(2.2, spec.thickness * 0.22), spec.coreColor, alpha * 0.98);
    g.beginPath();
    for (let s = 0; s <= segments; s++) {
      if (s === 0) g.moveTo(this.outerX[s], this.outerY[s]);
      else g.lineTo(this.outerX[s], this.outerY[s]);
    }
    g.strokePath();
  }

  private fillRibbon(g: Phaser.GameObjects.Graphics, segments: number): void {
    g.beginPath();
    g.moveTo(this.outerX[0], this.outerY[0]);
    for (let i = 1; i <= segments; i++) {
      g.lineTo(this.outerX[i], this.outerY[i]);
    }
    for (let i = segments; i >= 0; i--) {
      g.lineTo(this.innerX[i], this.innerY[i]);
    }
    g.closePath();
    g.fillPath();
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
