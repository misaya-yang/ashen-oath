// The six archive cells in each sheet are *different gestures*, not animation
// frames. Select by an actual cast/field receipt; never roll a random variant.
import type {ClassId, ProfessionId} from '../../shared/types';

export type InkRole=ClassId|ProfessionId;
type Index=0|1|2|3|4|5;
export interface RoleInk {readonly texture:string;readonly frame:Index}
const cells=(role:InkRole):ReadonlyArray<RoleInk>=>([0,1,2,3,4,5] as const).map(frame=>({texture:'role-ink:'+role,frame}));
const sword=cells('swordsman'), mage=cells('mage'), oath=cells('paladin'), shade=cells('assassin'),
  guard=cells('guardian'), fury=cells('priest'), element=cells('elementalist');

// Entrance lives at the hand. Don't paint a quake/rune under the caster when
// the real skill generates it later at the target.
export const castInk:Readonly<Partial<Record<string,RoleInk>>>={
  cinder_slash:sword[0],sky_break:sword[1],ashen_step:sword[2],reed_wave:sword[3],
  returning_wave:sword[3],swallow_blades:sword[4],aux_wandering_edges:sword[4],moon_thrust:sword[2],
  cinder_bolt:mage[1],ice_mirror:mage[2],aux_frost_shell:mage[2],arc_gate:mage[0],storm_lance:mage[3],
  paladin_rise:oath[0],paladin_flame:oath[1],paladin_blessing:oath[5],
  assassin_rise:shade[3],assassin_flurry:shade[1],assassin_fan:shade[4],assassin_cross:shade[5],
  guardian_crush:guard[0],guardian_wall:guard[1],guardian_reflect:guard[1],guardian_boomerang:guard[3],
  priest_hook:fury[0],priest_shoulder:fury[1],
  elementalist_orb:element[0],elementalist_meteor:element[0],elementalist_lance:element[4],
};
// Material at the committed point of impact. Projectile flight, status
// telegraphs, contact ink, moving front timing and the large finales are kept.
export const fieldInk:Readonly<Partial<Record<string,RoleInk>>>={
  winter_well:mage[4],hearth_pillar:mage[5],star_cage:mage[0],
  paladin_rise:oath[3],paladin_vortex:oath[2],paladin_cross:oath[4],paladin_fall:oath[3],
  assassin_lotus:shade[2],assassin_backstab:shade[5],guardian_fault:guard[2],guardian_ram:guard[2],guardian_drop:guard[4],
  priest_quake:fury[1],priest_banner:fury[4],priest_spin:fury[3],
  elementalist_spike:element[1],elementalist_well:element[3],
};

interface Volley {
  readonly frames:readonly RoleInk[];readonly size:number;readonly height:number;readonly advance:number;
  readonly lift:number;readonly angle:number;readonly turn:number;
}
const volley:Readonly<Partial<Record<string,Volley>>>={
  // Sweeping ink travels with the blade. Runes hang over their actual impact.
  oath_wake:{frames:[sword[0],sword[1],sword[2],sword[4]],size:395,height:100,advance:78,lift:-12,angle:-.37,turn:.58},
  falling_sun:{frames:[mage[0],mage[1],mage[0],mage[5]],size:312,height:185,advance:7,lift:38,angle:-.05,turn:.16},
  paladin_awakening:{frames:[oath[2],oath[3],oath[4],oath[3]],size:328,height:144,advance:0,lift:34,angle:0,turn:0},
  assassin_awakening:{frames:[shade[0],shade[1],shade[4],shade[5]],size:338,height:92,advance:78,lift:-21,angle:-.22,turn:.42},
  guardian_awakening:{frames:[guard[1],guard[0],guard[4],guard[5]],size:346,height:91,advance:0,lift:-5,angle:0,turn:0},
  priest_awakening:{frames:[fury[0],fury[1],fury[3],fury[5]],size:357,height:98,advance:17,lift:-44,angle:-.04,turn:.09},
  elementalist_awakening:{frames:element,size:331,height:111,advance:0,lift:-29,angle:0,turn:.08},
};
const school:Readonly<Record<string,Index>>={fire:0,frost:1,lightning:2,arcane:3};
export function volleyInk(id:string,beat:number,elementName:string|undefined){
  const gesture=volley[id];
  if(!gesture)return;
  // Both combat implementations number these four volleys from zero.
  const index=id==='elementalist_awakening'&&elementName&&school[elementName]!==undefined
    ?school[elementName]:Math.max(0,Math.trunc(beat))%gesture.frames.length;
  return {gesture,cell:gesture.frames[index]};
}
