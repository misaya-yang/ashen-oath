import type {CombatCue} from './CombatVoices';

type Phrase={call:CombatCue;warning:CombatCue;impact:CombatCue};

// The body speaks first, then the last 150 ms have a short, high transient.
// The low voice belongs to an actual pulse, so a broken rite cannot land
// an audible phantom blow. Pitched partials share the existing SFX bus.
export const marshals:readonly Phrase[]=[
  { // The growl separates into a rasp and a hot breath.
    call:{sweep:[288,1680,.39,.20,.92],tones:[[117,63,.42,.172,'triangle'],[172,91,.31,.094,'sawtooth',.083]]},
    warning:{sweep:[660,3180,.11,.182,1.43],tones:[[651,947,.093,.062,'triangle']]},
    impact:{sweep:[2950,187,.22,.219,.77],tones:[[200,69,.128,.119,'triangle'],[119,41,.225,.15,'sine',.029]]},
  },
  { // Inharmonic bronze. The lower bell continues under its clapper.
    call:{sweep:[1810,580,.17,.113,1.6],tones:[[314,309,.87,.149,'sine'],[749,732,.62,.094,'sine',.014]]},
    warning:{sweep:[2410,890,.072,.102,1.83],tones:[[1611,1563,.21,.088,'sine']]},
    impact:{sweep:[1080,297,.16,.158,1.08],tones:[[192,178,.66,.177,'sine'],[507,492,.43,.115,'sine',.009]]},
  },
  { // Two short links before the surge and pull of the anchor.
    call:{sweep:[420,1321,.34,.164,.64],tones:[[933,674,.143,.099,'triangle'],[734,532,.163,.098,'triangle',.125]]},
    warning:{sweep:[4060,2210,.091,.161,1.73],tones:[[1137,747,.091,.096,'triangle']]},
    impact:{sweep:[1207,141,.36,.22,.65],tones:[[178,51,.215,.18,'triangle'],[664,381,.16,.09,'triangle',.017]]},
  },
  { // Air blowing through a split flight feather.
    call:{sweep:[680,3125,.35,.157,1.24],tones:[[841,1308,.26,.068,'sine'],[1226,1662,.19,.048,'sine',.094]]},
    warning:{sweep:[5210,2446,.078,.165,1.91],tones:[[1961,1286,.101,.074,'sine']]},
    impact:{sweep:[4722,389,.194,.219,1.49],tones:[[1720,1106,.157,.082,'triangle'],[311,74,.197,.128,'sine',.019]]},
  },
  { // Hammer ratchet and low slag vent.
    call:{sweep:[1660,221,.27,.186,.96],tones:[[184,71,.215,.156,'triangle'],[312,209,.142,.09,'triangle',.109]]},
    warning:{sweep:[868,2680,.101,.162,1.44],tones:[[776,459,.09,.119,'triangle']]},
    impact:{sweep:[1424,94,.32,.247,.68],tones:[[129,33,.34,.23,'sine'],[575,98,.127,.128,'triangle']]},
  },
  { // Brush drag over two counter-moving echoes.
    call:{sweep:[2430,526,.32,.15,1.71],tones:[[489,684,.42,.089,'sine'],[689,485,.46,.093,'sine',.052]]},
    warning:{sweep:[3330,4700,.069,.111,1.26],tones:[[1760,834,.121,.099,'triangle']]},
    impact:{sweep:[2490,332,.235,.187,1.42],tones:[[483,174,.30,.125,'sine'],[223,513,.165,.084,'sine',.039]]},
  },
];
