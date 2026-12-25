// Cast notes belong to the attack, never the target: an empty cast still has a
// release, while contact, guard and break have their own simulation receipts.
import {secondAwakeningFamily} from '../../data/advancedArts';
import {bossPhaseCue} from '../../data/bossPhaseCues';
import type {ImpactGroup} from './ImpactSamples';
import type {CombatEvent,ShieldStroke} from '../../shared/types';
type Tone=readonly [from:number,to:number,seconds:number,gain:number,wave:OscillatorType,delay?:number];
type Sweep=readonly [from:number,to:number,seconds:number,gain:number,quality:number];
export type CombatCue=Readonly<{tones?:readonly Tone[];sweep?:Sweep}>;
type Wake=Readonly<{formation:CombatCue;volley:readonly CombatCue[];finisher:CombatCue}>;

// Small phone/laptop speakers need a midrange body, not just a sub kick.
// Each release has at most two pitched voices plus one filtered noise voice.
const fire:CombatCue={sweep:[530,1940,.135,.19,.81],tones:[[173,81,.12,.12,'triangle']]};
const ice:CombatCue={tones:[[1613,1477,.15,.14,'sine'],[2689,2301,.082,.066,'sine',.028]]};
const lightning:CombatCue={sweep:[3860,750,.044,.22,1.4],tones:[[786,141,.069,.091,'sawtooth']]};
// Combat feedback is voiced by consequence. A wave that misses, or burn
// damage without a second contact, must not sound like the player was struck.
export const combatFeedback={
  wound:{sweep:[735,220,.09,.19,1.17],tones:[[308,97,.108,.142,'triangle'],[121,51,.17,.119,'sine',.022]]},
  dodge:{sweep:[1890,4500,.061,.108,1.44],tones:[[641,1240,.112,.069,'sine',.013]]},
  guard:{sweep:[3095,1565,.055,.147,2.1],tones:[[1390,1790,.11,.070,'sine'],[1987,1836,.062,.058,'sine',.006]]},
  shieldBreak:{sweep:[3650,510,.145,.22,1.7],tones:[[142,44,.195,.14,'triangle'],[1549,537,.14,.12,'triangle',.023]]},
  clearance:{sweep:[1125,390,.127,.082,1.17],tones:[[272,274,.32,.102,'triangle'],[408,411,.27,.089,'sine',.083]]},
  arrival:{sweep:[380,162,.112,.075,.98],tones:[[207,178,.115,.072,'triangle'],[184,155,.106,.059,'triangle',.148]]},
  arcane:{tones:[[587,553,.14,.068,'sine'],[880,850,.085,.044,'sine',.027]],sweep:[1370,560,.068,.071,1.3]},
  fire,ice,lightning
} satisfies Readonly<Record<string,CombatCue>>;

export function contactPriority(e:CombatEvent){
  if(e.data?.earnedBreak===true)return 4;
  if(e.data?.secondary===true)return 0;
  if(e.data?.impact==='break')return 3;
  return 1;
}

export function spellContactCue(e:CombatEvent):CombatCue{
  return e.element==='lightning'?lightning:e.element==='frost'||e.element==='ice'?ice:e.element==='fire'?fire:combatFeedback.arcane;
}

const awakenings:Readonly<Record<string,Wake>>={
  oath_wake:{ // Exposed steel: an upward draw, four alternating blade angles, a long cut.
    formation:{sweep:[910,3470,.24,.20,1.6],tones:[[707,1118,.28,.137,'triangle'],[1584,1662,.22,.056,'sine',.044]]},
    volley:[{sweep:[3710,890,.091,.21,1.65],tones:[[1241,510,.074,.112,'triangle']]},
      {sweep:[1490,3280,.098,.205,1.5],tones:[[1057,745,.081,.114,'triangle']]}],
    finisher:{sweep:[4170,690,.25,.24,1.2],tones:[[1337,778,.225,.15,'triangle'],[307,188,.22,.12,'sine',.017]]}
  },
  falling_sun:{ // Falling star: air opens, the comet's whistle descends, then burns out.
    formation:{sweep:[520,2350,.36,.22,.74],tones:[[237,683,.39,.19,'sine']]},
    volley:[{sweep:[2240,480,.154,.19,.73],tones:[[867,239,.164,.135,'sine']]}],
    finisher:{sweep:[1780,184,.34,.28,.8],tones:[[732,99,.29,.19,'sine'],[199,67,.26,.15,'triangle',.042]]}
  },
  paladin_awakening:{ // A struck bronze peal, with an inharmonic upper partial rather than a pad.
    formation:{tones:[[371,368,.43,.175,'sine'],[1007,985,.30,.122,'sine',.009]]},
    volley:[{tones:[[556,550,.16,.155,'sine'],[1433,1398,.097,.089,'sine']]},
      {tones:[[743,737,.153,.132,'sine'],[1987,1900,.089,.077,'sine']]}],
    finisher:{sweep:[2210,670,.087,.17,1.3],tones:[[278,272,.46,.22,'sine'],[759,723,.39,.138,'sine']]}
  },
  assassin_awakening:{ // Very close, dry double cut. The real ambush direction picks the side.
    formation:{sweep:[4450,1260,.085,.22,1.7],tones:[[2231,979,.052,.103,'triangle',.067]]},
    volley:[{sweep:[3840,1120,.053,.228,1.8],tones:[[1921,712,.047,.12,'triangle',.042]]}],
    finisher:{sweep:[4690,1080,.10,.24,1.62],tones:[[2447,829,.073,.128,'triangle',.037],[1549,427,.093,.106,'triangle',.095]]}
  },
  guardian_awakening:{ // Tight low-mid shield plates lock together; no long bell sustain.
    formation:{sweep:[875,225,.11,.24,1.42],tones:[[302,157,.105,.18,'triangle'],[231,106,.15,.134,'triangle',.085]]},
    volley:[{sweep:[686,210,.09,.225,1.34],tones:[[255,122,.11,.171,'triangle']]}],
    finisher:{sweep:[910,133,.182,.255,1.11],tones:[[296,92,.245,.213,'triangle'],[167,83,.146,.149,'sine',.052]]}
  },
  priest_awakening:{ // Loose chain links before the hammer's lower, unstable ring.
    formation:{sweep:[2140,1010,.165,.16,2.15],tones:[[1171,907,.077,.122,'triangle'],[859,644,.108,.131,'triangle',.094]]},
    volley:[{sweep:[1880,357,.13,.216,1.67],tones:[[392,131,.15,.173,'triangle']]},
      {sweep:[2225,522,.09,.195,1.83],tones:[[549,181,.13,.154,'triangle',.028]]}],
    finisher:{sweep:[1670,201,.23,.228,1.3],tones:[[406,113,.32,.198,'triangle'],[249,151,.253,.124,'sine',.073]]}
  },
  elementalist_awakening:{ // Gameplay supplies fire / frost / lightning; don't fake the cycle on a timer.
    formation:{tones:[[417,831,.26,.122,'sine'],[1247,836,.32,.117,'triangle',.035]]},
    volley:[fire],
    finisher:{sweep:[3280,1110,.16,.19,.88],tones:[[831,416,.29,.142,'sine'],[313,416,.34,.154,'triangle',.033]]}
  },
};
export function awakeningCue(e:CombatEvent):CombatCue|undefined{
  if(e.type!=='action'||e.actorId!=='player'||e.kind!=='awakening'||!e.moveId)return;
  const id=secondAwakeningFamily[e.moveId]??e.moveId;
  if(!Object.hasOwn(awakenings,id))return;
  const voice=awakenings[id];
  if(e.phase==='formation'||e.phase==='finisher')return voice[e.phase];
  if(e.phase!=='volley')return;
  if(id==='elementalist_awakening')return e.element==='lightning'?lightning:e.element==='frost'||e.element==='ice'?ice:fire;
  const beat=e.data?.beat;
  return voice.volley[typeof beat==='number'&&Number.isInteger(beat)&&beat>=0?beat%voice.volley.length:0];
}

// All three use the same gather→release combat handler, not the same instrument.
export const collapseCasts:Readonly<Record<string,CombatCue>>={
  paladin_vortex:{tones:[[468,465,.225,.121,'sine'],[1255,1143,.154,.074,'sine']],sweep:[935,1840,.120,.126,1.2]},
  assassin_lotus:{tones:[[2185,652,.057,.103,'triangle',.051]],sweep:[3590,995,.071,.191,1.54]},
  elementalist_well:{tones:[[691,231,.245,.131,'sine'],[344,225,.215,.084,'triangle',.025]]},
};

// Replace (do not add to) the generic body-tail on confirmed promoted normals.
// Primary wound, guard, break and target material remain independent layers.
const hands:Readonly<Record<string,CombatCue>>={
  paladin:{sweep:[1837,621,.068,.158,1.4],tones:[[759,627,.104,.089,'sine']]},
  assassin:{sweep:[3025,1008,.048,.179,1.65],tones:[[1397,489,.047,.087,'triangle',.017]]},
  guardian:{sweep:[833,293,.086,.187,1.23],tones:[[253,114,.104,.126,'triangle']]},
  priest:{sweep:[1535,329,.107,.165,1.79],tones:[[467,147,.136,.116,'triangle',.024]]},
};
const disciplineMotion:Readonly<Record<string,CombatCue>>={
  paladin:{sweep:[1490,2320,.078,.093,1.31],tones:[[731,664,.113,.035,'sine']]},
  assassin:{sweep:[2760,965,.046,.074,1.57]},
  priest:{sweep:[980,420,.109,.104,1.32],tones:[[464,282,.091,.039,'triangle',.019]]},
};
export function disciplineFoley(e:CombatEvent):CombatCue|undefined{
  if(e.type!=='action'||e.phase!=='strike'||e.actorId!=='player'||!e.moveId)return;
  if(e.moveId==='elementalist_normal_1')return {tones:[[431,304,.133,.074,'sine'],[977,801,.08,.046,'triangle',.033]]};
  const job=/^([a-z]+)_(?:(?:normal|air|run)_\d+|short_charge)$/.exec(e.moveId)?.[1];
  if(!job)return;
  return Object.hasOwn(disciplineMotion,job)?disciplineMotion[job]:undefined;
}
const shieldContacts:Readonly<Record<ShieldStroke,CombatCue>>={
  drive:{sweep:[695,219,.076,.147,1.23],tones:[[284,104,.11,.13,'triangle']]},
  brace:{sweep:[985,345,.076,.12,1.65],tones:[[432,348,.12,.118,'triangle'],[893,821,.10,.049,'sine',.018]]},
  lift:{sweep:[480,1080,.079,.099,1.2],tones:[[258,519,.105,.106,'triangle']]},
  drop:{sweep:[485,145,.145,.168,1.31],tones:[[182,58,.167,.143,'triangle']]},
  fist:{sweep:[375,180,.061,.10,1.07],tones:[[206,83,.074,.075,'sine']]},
};
const shieldMotion:Readonly<Record<ShieldStroke,CombatCue>>={
  drive:{sweep:[740,370,.079,.055,1.2]},
  brace:{sweep:[583,461,.057,.064,1.10]},
  lift:{sweep:[375,645,.094,.065,1.30]},
  drop:{sweep:[475,181,.12,.067,1.35]},
  fist:{sweep:[590,339,.060,.042,1.10]},
};
export function shieldFoley(e:CombatEvent):CombatCue|undefined{
  return e.actorId==='player'&&e.type==='action'&&e.phase==='strike'&&e.shieldStroke
    ?shieldMotion[e.shieldStroke]:undefined;
}
export function normalContactCue(e:CombatEvent):CombatCue|undefined{
  if(e.type!=='hit'||e.actorId!=='player'||!e.moveId||!e.targetId||e.targetId==='player'||
     typeof e.amount!=='number'||!(e.amount>0)||!Number.isFinite(e.amount)||e.data?.secondary||
     e.data?.blocked||e.data?.impact==='guard'||e.data?.impact==='break'||e.data?.earnedBreak)return;
  if(e.shieldStroke)return shieldContacts[e.shieldStroke];
  const hand=/^([a-z]+)_(?:(?:normal|air|run)_\d+|short_charge)$/.exec(e.moveId)?.[1];
  if(!hand)return;
  if(hand==='elementalist')return e.element==='lightning'?lightning:e.element==='frost'||e.element==='ice'?ice:e.element==='fire'?fire:undefined;
  return Object.hasOwn(hands,hand)?hands[hand]:undefined;
}

const chargeVoices:Readonly<Record<string,readonly [CombatCue,CombatCue]>>={
  paladin:[{tones:[[213,316,.34,.061,'triangle'],[428,552,.29,.041,'sine',.11]]},
    {tones:[[552,670,.12,.068,'triangle'],[820,1050,.18,.042,'sine',.04]]}],
  priest:[{sweep:[735,426,.23,.078,1.18],tones:[[97,156,.37,.087,'triangle']]},
    {sweep:[890,317,.18,.08,1.43],tones:[[156,107,.34,.105,'sine'],[317,292,.20,.062,'triangle']]}],
  guardian:[{sweep:[1040,540,.28,.07,1.24],tones:[[141,175,.30,.069,'triangle']]},
    {sweep:[940,254,.13,.09,1.65],tones:[[286,136,.19,.075,'triangle']]}],
  assassin:[{sweep:[2950,1840,.24,.07,1.7]},
    {sweep:[3630,990,.083,.10,1.72],tones:[[598,629,.10,.047,'sine']]}],
  elementalist:[{tones:[[293,440,.37,.062,'sine'],[422,586,.28,.049,'sine',.15]]},
    {tones:[[440,770,.19,.09,'sine'],[662,1050,.17,.051,'triangle',.06]]}],
};
export function professionChargeCue(event:CombatEvent):CombatCue|undefined{
  if(event.actorId!=='player'||event.type!=='sound'||!event.moveId?.endsWith('_gather')||!event.actorClass)return;
  const voices=Object.hasOwn(chargeVoices,event.actorClass)?chargeVoices[event.actorClass]:undefined;
  return event.kind==='charge-rise'?voices?.[0]:event.kind==='charge-full'?voices?.[1]:undefined;
}

// Authored room-relative performances. Dry wind is allowed in an empty room; wounds, armor
// and vitreous contacts are emitted only for an already-confirmed recipient and material.
type SampleCue=Readonly<{group:ImpactGroup;gain:number;rank?:number;replace?:true}>;
const sample=(group:ImpactGroup,gain:number,rank?:number,replace?:true):SampleCue=>({group,gain,rank,replace});
const foley={
 light:sample('blade-light',.72,undefined,true),heavy:sample('blade-heavy',.86,undefined,true),
 finish:sample('blade-finish',.95,undefined,true),tear:sample('flesh-tear',.84,1,true),
 wound:sample('flesh-heavy',1.00,2,true),parry:sample('parry-ring',.98,undefined,true),
 bash:sample('shield-bash',1.05,2,true),fire:sample('fire-burst',.92,2,true),
 ice:sample('ice-shatter',.96,2,true),spark:sample('lightning-crack',.98,2,true),
 danger:sample('danger-chime',.94,undefined,true),roar:sample('boss-roar',1.06),
 bell:sample('boss-bell',1.08),hurt:sample('hero-hurt',.96,undefined,true),effort:sample('hero-effort',.66),
};
const formationBrace=sample('shield-bash',.32,undefined,true); // quiet metal on earth, not an attack
function physicalBlade(e:CombatEvent){
 return e.element==='sword'&&(!e.actorClass||e.actorClass==='swordsman'||e.actorClass==='paladin'||e.actorClass==='assassin')
  &&!e.shieldStroke;
}
export function authoredSampleCue(e:CombatEvent):SampleCue|undefined{
 if(e.type==='sound'&&e.actorId&&e.actorId!=='player'){
  if(e.kind==='enemy-danger')return foley.danger;
  if(e.kind==='oath-phase-impact'){
   const p=e.moveId&&bossPhaseCue(e.moveId);if(!p)return;
   return ['tongues','seal','pall','keel','erasures'].includes(p.motif)?foley.bell:foley.roar;
  }
 }
 if(e.type==='action'&&e.actorId&&e.actorId!=='player'&&e.moveId==='company-cover'&&e.targetId&&e.kind==='company-cue'&&e.phase==='signal')return formationBrace;
 if(e.type==='parry'&&e.actorId==='player')return foley.parry;
 if(e.type==='action'&&e.actorId==='player'){
  if(e.kind==='awakening'&&e.phase==='formation'&&awakeningCue(e))return foley.effort;
  if(e.phase!=='strike'||!physicalBlade(e))return;
  if(e.moveId==='ground_6'||e.moveId==='air_3'||e.moveId==='paladin_normal_6'||e.moveId==='assassin_normal_5')return foley.finish;
  if(e.heavy||e.moveId==='ground_4')return foley.heavy;
  if(e.moveId?.startsWith('ground_')||e.moveId?.startsWith('air_')||/^(assassin|paladin)_(normal|air|run)_/.test(e.moveId??''))return foley.light;
  return;
 }
 if(e.type!=='hit'||!e.targetId||!Number.isFinite(e.amount)||!(e.amount!>0)||e.data?.secondary||e.data?.sharedImpact)return;
 if(e.targetId==='player')return e.data?.blocked||e.data?.impact==='guard'?foley.bash:foley.hurt;
 if(e.actorId!=='player')return;
 if(e.data?.blocked||e.data?.impact==='guard')return foley.bash;
 if(e.element==='fire')return foley.fire;
 if(e.element==='ice'||e.element==='frost')return foley.ice;
 if(e.element==='lightning')return foley.spark;
 if(e.shieldStroke&&e.shieldStroke!=='fist')return foley.bash;
 if(!physicalBlade(e)||e.data?.material!=='flesh')return;
 return e.heavy||['heavy','launch','finisher','ultimate','break','slam'].includes(String(e.data?.feel))?foley.wound:foley.tear;
}
