import type {ProjectileViewState} from '../../shared/types';

export const PROJECTILE_PAINT='vault:projectiles';
export const CAST_AND_QUAKE_PAINT='vault:cast-and-quake';
export const projectileFrames={lightning:0,ice:1,fire:2,wave:3,orb:4,lance:5,blade:6,sparks:7} as const;
export const castAndQuakeFrames={fireball:0,dust:1,fissure:2} as const;

export function projectilePaint(shot:ProjectileViewState){
  const base=Math.max(23,Math.min(63,shot.radius*3.7));
  if(shot.kind==='lance')return {frame:projectileFrames.lance,width:73,height:60,anchor:.69};
  if(shot.kind==='wave'||shot.kind==='return')return {frame:projectileFrames.wave,width:base,height:base*1.21,anchor:.61};
  if(shot.kind==='orb')return {frame:shot.element==='fire'?projectileFrames.fire:projectileFrames.orb,width:base,height:base,anchor:.5};
  const frame=shot.kind==='blades'?projectileFrames.blade:
    shot.element==='lightning'?projectileFrames.lightning:shot.element==='ice'||shot.element==='frost'?projectileFrames.ice:
      shot.element==='fire'?projectileFrames.fire:projectileFrames.blade;
  return {frame,width:base,height:base*.88,anchor:.72};
}
