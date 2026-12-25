import type {CombatCue} from './CombatVoices';

// Families keep a recognisable direction of pitch, even when a new
// opponent uses that attack. Individual weapons vary within the family.
export const gathering:Readonly<Record<string,CombatCue>>={
  bolt:{sweep:[780,2970,.17,.084,1.67],tones:[[563,724,.13,.044,'sine']]},
  beam:{sweep:[1300,3120,.23,.086,1.23],tones:[[383,818,.26,.062,'sine'],[577,1227,.19,.029,'sine',.04]]},
  slam:{sweep:[990,216,.24,.115,.78],tones:[[204,99,.25,.098,'triangle']]},
  charge:{sweep:[380,1520,.23,.126,.89],tones:[[113,184,.16,.080,'triangle']]},
  combo:{sweep:[2290,877,.081,.09,1.53],tones:[[589,440,.069,.039,'triangle'],[660,552,.062,.042,'triangle',.088]]},
  ring:{sweep:[710,1490,.18,.074,1.84],tones:[[222,281,.27,.07,'sine'],[450,570,.20,.044,'sine',.072]]},
};
export const release:Readonly<Record<string,CombatCue>>={
  beam:{sweep:[4680,872,.17,.16,1.21],tones:[[819,193,.16,.086,'triangle']]},
  slam:{sweep:[1560,152,.14,.19,.77],tones:[[135,33,.21,.14,'sine']]},
  charge:{sweep:[1480,242,.176,.142,.79],tones:[[167,67,.094,.084,'triangle']]},
  combo:{sweep:[3350,1130,.089,.139,1.16]},
  ring:{sweep:[394,1984,.20,.14,.84],tones:[[190,88,.21,.104,'sine']]},
};
export const eliteSignal:Readonly<Record<string,CombatCue>>={
  'chain-start':{sweep:[3740,1800,.09,.118,2.1],tones:[[1155,987,.11,.079,'sine'],[834,732,.16,.083,'triangle',.088]]},
  'shell-start':{sweep:[470,985,.25,.155,.97],tones:[[112,189,.34,.133,'triangle']]},
  'cinder-warn':{sweep:[546,2600,.28,.139,.96],tones:[[378,596,.13,.074,'triangle'],[612,902,.15,.078,'triangle',.13]]},
  'aegis-broken':{sweep:[3210,386,.189,.12,1.43],tones:[[1378,550,.168,.059,'sine']]},
  'star-turn':{sweep:[1890,300,.164,.195,1.28],tones:[[126,37,.19,.154,'triangle'],[533,829,.18,.099,'sine',.036]]},
};

// Ash, bronze, brine, glass, furnace and reflection. Each rite first
// identifies its regiment. Only a real damaging pulse releases the bass.
export const nightCall:readonly CombatCue[]=[
  {sweep:[385,1780,.34,.151,.97],tones:[[136,268,.23,.11,'triangle'],[218,87,.26,.070,'triangle',.112]]},
  {sweep:[1730,870,.28,.077,1.22],tones:[[433,420,.62,.124,'sine'],[1123,1058,.42,.076,'sine',.027]]},
  {sweep:[329,1220,.36,.19,.58],tones:[[275,464,.39,.094,'sine'],[312,789,.32,.054,'sine',.083]]},
  {sweep:[4280,1550,.18,.096,1.77],tones:[[1205,991,.34,.08,'sine'],[1710,1468,.37,.064,'sine',.092]]},
  {sweep:[927,240,.31,.177,.88],tones:[[186,68,.24,.144,'triangle'],[357,206,.20,.095,'triangle',.115]]},
  {sweep:[610,2718,.23,.105,1.43],tones:[[424,669,.39,.091,'sine'],[664,401,.37,.098,'sine',.035]]},
];
export const mirrorCatch:CombatCue={
  sweep:[3110,4950,.074,.091,1.73],tones:[[1007,1394,.132,.108,'sine'],[1511,2091,.096,.054,'sine',.02]]
};
export const brokenRite:CombatCue={
  sweep:[3400,310,.26,.19,1.47],tones:[[155,39,.34,.187,'triangle'],[642,841,.32,.126,'sine',.045]]
};
