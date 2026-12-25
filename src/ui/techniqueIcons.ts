import type {PathId} from '../data/advancedArts';

// The painting identifies the move. Its small enamel seal identifies the
// discipline, so a learned variation can share its source art without
// looking like an identical skill on the same bar.
const metal:Record<PathId,[string,string]>={
 guardian:['#ffbf42','#5b3113'],assassin:['#d893ff','#412074'],swordsman:['#ff8143','#78231a'],
 paladin:['#ffe595','#a04818'],priest:['#ff6241','#6f1d27'],mage:['#87bbff','#3f3187'],elementalist:['#72faff','#18538b'],
};
const tools:Record<PathId,string>={
 guardian:'<path d="M-16-16L0-23L16-16V7L0 24L-16 7Z"/><path fill="#21253a" d="M-12-13L0-18L12-13V6L0 18L-12 6Z"/><path d="M0-18L4-4L12 0L4 3L0 18L-4 3L-12 0L-4-4Z"/><path d="M-9-10h3v3h-3zM6-10h3v3H6z"/>',
 priest:'<path d="M-6-10L-5-23H5L6-10M-16 6L-21-7L-15-13H15L21-7L16 6L12 13H-12Z"/><path fill="#261222" d="M-12-10H12L16-6L11 8H-11L-16-6Z"/><path d="M-7 0L0-10L7 0L0 11ZM-3 13H3L0 21Z"/><path d="M-3-25Q-20-38-26-14" fill="none" stroke-dasharray="4 2" stroke-width="3"/>',
 swordsman:'<path d="M-3 10L-6-11L1-27L6-11L3 10L13 6L9 14H3L2 23L0 27L-2 23L-3 14H-9L-13 6Z"/><path d="M0 11L1-20L4-10L2 9Z" fill="#6e1a0d" stroke="none"/>',
 assassin:'<path d="M-5 9Q4 3 5-21L-3-11L-11 5L-16 3L-14 10L-12 12L-18 20L-13 19L-6 13L1 14Z"/><path d="M5 15Q15 6 21-20L10-10L2 8L-2 6L-2 12L1 15L-4 23L1 22L6 18L11 20L12 13Z"/>',
 paladin:'<path d="M0-29L7-13L3-10V-5L20-12L14-3L7 0L17-2L10 5L3 6L2 22L0 27L-2 22L-3 6L-10 5L-17-2L-7 0L-14-3L-20-12L-3-5V-10L-7-13Z"/><path d="M0-8L4 0L0 6L-4 0Z" fill="#a53917"/>',
 mage:'<circle r="17" fill="#141d51"/><ellipse rx="25" ry="7" fill="none" transform="rotate(-32)" stroke-width="2"/><path d="M0-26L4-6L15 0L4 5L0 24L-4 5L-15 0L-4-6Z"/><circle r="4" fill="#fff"/>',
 elementalist:'<path d="M-3-22L-17 0L-11 18L-1 8Z" fill="#85eaff"/><path d="M2-11Q18-5 9-24Q26-4 10 9Z" fill="#ff8942"/><path d="M0-3L-7 13L2 10L-2 25L12 4L4 6L8-2Z" fill="#fff1a2"/>',
};
type Art='free'|'adv_1'|'adv_2'|'adv_3'|'adv_4'|'ult2'|'signature';
type Action='sweep'|'rush'|'fall'|'grasp'|'ward'|'orbit'|'ray'|'frost'|'triad'|'ascend'|'cross';
type Illustration=readonly [painting:string,action:Action];

// Use the same painted originals as normal skills. Assign by move, never by
// the key it's currently bound to: story and vault equip different openers.
const paintings:Record<PathId,Record<Art,Illustration>>={
 elementalist:{
  free:['ice_spire','frost'],adv_1:['thunder_ring','triad'],adv_2:['shore_break','rush'],
  adv_3:['storm_lance','ray'],adv_4:['stillwinter','grasp'],ult2:['winter_well','orbit'],signature:['meridian','ray'],
 },
 guardian:{
  free:['iron_vow','ward'],adv_1:['slipstream','rush'],adv_2:['ice_mirror','fall'],
  adv_3:['sword_altar','rush'],adv_4:['bell_counter','ward'],ult2:['sun_fall','fall'],signature:['vault/paladin-3','orbit'],
 },
 assassin:{
  free:['needle_rain','ray'],adv_1:['winding_breath','sweep'],adv_2:['ashen_step','grasp'],
  adv_3:['storm_step','rush'],adv_4:['frost_storm','fall'],ult2:['star_cage','cross'],signature:['orbit_ward','cross'],
 },
 priest:{
  free:['ash_carpet','fall'],adv_1:['ember_orb','orbit'],adv_2:['ember_hook','grasp'],
  adv_3:['root_shatter','fall'],adv_4:['falling_sun','ascend'],ult2:['sun_fall','cross'],signature:['furnace_bloom','sweep'],
 },
 paladin:{
  free:['sun_needle','ascend'],adv_1:['ember_lance','cross'],adv_2:['sword_comet','grasp'],
  adv_3:['cinder_slash','sweep'],adv_4:['slipstream','ascend'],ult2:['sun_fall','fall'],signature:['sword_altar','ascend'],
 },
 swordsman:{
  free:['sword_recall','sweep'],adv_1:['sun_fall','ray'],adv_2:['winding_breath','sweep'],
  adv_3:['storm_step','rush'],adv_4:['clear_edge','grasp'],ult2:['ember_lance','cross'],signature:['moon_thrust','ward'],
 },
 mage:{
  free:['meridian','ray'],adv_1:['glass_orbit','orbit'],adv_2:['storm_step','rush'],
  adv_3:['sun_needle','ray'],adv_4:['star_cage','grasp'],ult2:['deep_well','fall'],signature:['arc_gate','orbit'],
 },
};

const passives:Record<string,string>={
 paladin_vital:'living_ember',paladin_poise:'grave_dive',paladin_crit:'sword_altar',paladin_fire:'ember_memory',
 guardian_vital:'iron_vow',guardian_poise:'root_shatter',guardian_stam:'long_breath',guardian_cdr:'orbit_ward',
 assassin_haste:'slipstream',assassin_crit:'clear_edge',assassin_cdmg:'moon_thrust',assassin_cdr:'silent_wheel',
 priest_vital:'living_ember',priest_poise:'root_shatter',priest_cdmg:'ember_memory',priest_fire:'furnace_bloom',
 elementalist_mana:'deep_well',elementalist_haste:'storm_cadence',elementalist_cdr:'glass_orbit',elementalist_elem:'meridian',
};

// Thin edge engravings follow the action while leaving the painted motif free.
const engraving:Record<Action,string>={
 sweep:'M3 28Q14 5 47 5M7 29Q22 13 39 10',
 rush:'M2 47L19 37M5 50L26 38M2 56L37 38',
 fall:'M20 4L26 17L26 8M32 1V19M44 4L38 17L38 8',
 grasp:'M4 15Q2 29 14 33L11 27M60 15Q62 29 50 33L53 27',
 ward:'M6 17L7 36Q13 47 24 51M58 17L57 36Q51 47 40 51',
 orbit:'M3 37C6 45 22 46 44 34Q62 24 58 15',
 ray:'M7 49L41 10M19 48L59 5',
 frost:'M6 47L12 33L15 46L20 36L21 48M39 48L46 33L49 45L55 26L56 47',
 triad:'M10 31Q13 10 32 11Q57 18 53 43Q29 51 10 31Z',
 ascend:'M38 59Q56 46 56 18L60 21L55 6L49 21',
 cross:'M7 6L25 23M12 4L28 21M57 6L39 23M52 4L36 21',
};
type Badge={painting?:string;seal:string};
const cache=new Map<string,Badge>();

export function techniqueIcon(id:string):Badge|undefined{
 const cached=cache.get(id);
 if(cached)return cached;
 const parts=/^([a-z]+)_(adv_[1-4]|ult2|signature|free|lesson_\d+|p_[a-z]+)$/.exec(id);
 if(!parts||!Object.hasOwn(metal,parts[1]))return;
 const role=parts[1] as PathId,key=parts[2];
 const action=paintings[role][key as Art];
 const painting=action?.[0]??passives[id.replace('_p_','_')];
 const [accent,shadow]=metal[role];
 const color=key==='signature'?'#b6ffe9':key==='ult2'?'#ffda90':accent;
 // Keep the entire stamp inside the round skill-book frame. Lessons put
 // their mark opposite the advanced art so a shared original stays legible.
 const lesson=key.startsWith('lesson_'),large=key==='signature'||key==='ult2';
 const stamp=large?'translate(18.5 45.5) scale(.35)':lesson?'translate(17 17) scale(.30)':'translate(17 47) scale(.30)';
 const trail=action?.[1];
 const orbs=trail==='triad'?[['#ff7536','32 11'],['#98fbff','53 43'],['#ffea75','10 31']].map(([ink,point])=>
  `<g transform="translate(${point})">
    <circle r="7.4" fill="${ink}" opacity=".3"/><circle r="4.7" fill="${ink}" stroke="#fff0c9"/>
    <circle r="2" cy="-1" fill="#fff"/>
   </g>`).join(''):'';
 const gleam=trail?`<path fill="none" stroke="${color}" stroke-width=".85" opacity=".68" d="${engraving[trail]}"/>`:'';
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 64 64">
  <defs>
   <linearGradient id="gold" x2=".55" y2="1"><stop stop-color="#fff6d7"/><stop offset=".4" stop-color="${color}"/><stop offset=".68" stop-color="#785133"/><stop offset="1" stop-color="#fae7b8"/></linearGradient>
   <radialGradient id="enamel"><stop stop-color="${shadow}"/><stop offset="1" stop-color="#080913"/></radialGradient>
  </defs>
  ${gleam}${orbs}
  <g transform="${stamp}">
   <circle r="32" fill="#090811" stroke="#100d0b" stroke-width="4"/>
   <circle r="30" fill="url(#enamel)" stroke="url(#gold)" stroke-width="4"/>
   <g stroke="#fff1cd" stroke-width="1.2" fill="url(#gold)">${tools[role]}</g>
  </g>
 </svg>`;
 const icon={painting,seal:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)};
 cache.set(id,icon);
 return icon;
}

export const skillPainting=(id:string,move?:string)=>
  techniqueIcon(move??id)?.painting??techniqueIcon(id)?.painting??id;
