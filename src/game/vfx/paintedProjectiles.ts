import type {ProjectileViewState} from '../../shared/types';
import {lessonSource} from '../../data/lessons';

export const PROJECTILE_PAINT='vault:projectiles';
export const CAST_AND_QUAKE_PAINT='vault:cast-and-quake';
export const projectileFrames={lightning:0,ice:1,fire:2,wave:3,orb:4,lance:5,blade:6,sparks:7} as const;
export const castAndQuakeFrames={fireball:0,dust:1,fissure:2} as const;

export function projectilePaint(shot:ProjectileViewState){
  const base=Math.max(23,Math.min(63,shot.radius*3.7));
  if(shot.kind==='ground-key')return {frame:shot.element==='fire'?projectileFrames.fire:shot.element==='frost'?projectileFrames.ice:projectileFrames.lightning,width:89,height:33,anchor:.80};
  if(shot.kind==='lance')return {frame:projectileFrames.lance,width:73,height:60,anchor:.69};
  if(shot.kind==='wave'||shot.kind==='return')return {frame:projectileFrames.wave,width:base,height:base*1.21,anchor:.61};
  if(shot.kind==='orb')return {frame:shot.element==='fire'?projectileFrames.fire:projectileFrames.orb,width:base,height:base,anchor:.5};
  const frame=shot.kind==='blades'?projectileFrames.blade:
    shot.element==='lightning'?projectileFrames.lightning:shot.element==='ice'||shot.element==='frost'?projectileFrames.ice:
      shot.element==='fire'?projectileFrames.fire:projectileFrames.blade;
  return {frame,width:base,height:base*.88,anchor:.72};
}

interface FlightPaint {
  bodyWidth:number;
  bodyHeight:number;
  anchor:number;
  wakeFrame:number;
  wakeColor:number;
  wakeLength:number;
  wakeWidth:number;
  wakeAlpha:number;
}
const flightPaint={
  shield:{bodyWidth:88,bodyHeight:105,anchor:.5,wakeFrame:projectileFrames.lance,wakeColor:0xcbe8fa,wakeLength:214,wakeWidth:61,wakeAlpha:.70},
  frost:{bodyWidth:171,bodyHeight:69,anchor:.83,wakeFrame:projectileFrames.ice,wakeColor:0xc1f6fd,wakeLength:244,wakeWidth:60,wakeAlpha:.61},
  fire:{bodyWidth:140,bodyHeight:105,anchor:.75,wakeFrame:projectileFrames.fire,wakeColor:0xffd28c,wakeLength:203,wakeWidth:75,wakeAlpha:.74},
  ember:{bodyWidth:110,bodyHeight:86,anchor:.84,wakeFrame:projectileFrames.fire,wakeColor:0xffcf98,wakeLength:142,wakeWidth:49,wakeAlpha:.64},
  tide:{bodyWidth:83,bodyHeight:147,anchor:.80,wakeFrame:projectileFrames.wave,wakeColor:0xafe7d8,wakeLength:196,wakeWidth:109,wakeAlpha:.59},
  holy:{bodyWidth:93,bodyHeight:158,anchor:.79,wakeFrame:projectileFrames.fire,wakeColor:0xffdcb2,wakeLength:189,wakeWidth:123,wakeAlpha:.67},
  blade:{bodyWidth:114,bodyHeight:66,anchor:.84,wakeFrame:projectileFrames.blade,wakeColor:0xdfb7f4,wakeLength:184,wakeWidth:48,wakeAlpha:.65},
  steel:{bodyWidth:134,bodyHeight:102,anchor:.83,wakeFrame:projectileFrames.lance,wakeColor:0xf9e2b8,wakeLength:184,wakeWidth:46,wakeAlpha:.66},
  thunder:{bodyWidth:132,bodyHeight:80,anchor:.82,wakeFrame:projectileFrames.lightning,wakeColor:0xe6bfff,wakeLength:195,wakeWidth:66,wakeAlpha:.63},
  winter:{bodyWidth:105,bodyHeight:81,anchor:.67,wakeFrame:projectileFrames.ice,wakeColor:0xc9f7fb,wakeLength:167,wakeWidth:63,wakeAlpha:.66},
} satisfies Record<string,FlightPaint>;

const artFamilies=new Map<string, keyof typeof flightPaint>([
  ['rime_bolt','winter'],['cinder_bolt','ember'],['guardian_boomerang','shield'],['elementalist_lance','frost'],
  ['elementalist_orb','fire'],['ember_orb','fire'],['paladin_flame','holy'],
  ['reed_wave','tide'],['returning_wave','tide'],['shore_break','tide'],
  ['assassin_fan','blade'],['swallow_blades','blade'],['needle_rain','blade'],['sword_recall','blade'],
  ['ember_lance','steel'],['storm_lance','thunder'],['arc_gate','thunder'],
  ['glacier_fan','winter'],['glass_orbit','winter'],['kiln_fan','ember'],['aux_brazier_fan','ember'],['ember_hook','steel'],['aux_coal_hook','steel'],
]);

/** Active arts are selected from the move that emitted this exact shot.
 * A frost or arcane basic attack can have the same kind and element. */
export function activeFlightPaint(shot:ProjectileViewState):FlightPaint|undefined{
  if(shot.team!=='player'||!shot.sourceMove||shot.committedReturn)return;
  const source=lessonSource(shot.sourceMove);
  if((source!==shot.sourceMove||source==='mage_adv_1')&&shot.kind!=='shield'&&shot.kind!=='hook'){
    if(shot.element==='fire')return shot.kind==='orb'?flightPaint.fire:flightPaint.ember;
    if(shot.element==='lightning')return flightPaint.thunder;
    if(shot.element==='ice'||shot.element==='frost')return shot.kind==='bolt'?flightPaint.frost:flightPaint.winter;
  }
  const family=artFamilies.get(source);
  return family?flightPaint[family]:undefined;
}
