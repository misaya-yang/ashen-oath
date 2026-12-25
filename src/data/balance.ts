import {VAULT_BOONS,BOON_RULES,BOON_PAIRS} from './vaultBoons';
import {pursuitRules} from './bossPursuit';
import {regionalRules} from './regionalEncounters';
import {combatBalance} from './combatBalance';
import {PROFESSIONS,PROFESSION_RULES} from './professions';
import {DAILY_DELVE_AFFIXES,DELVE_BALANCE} from './delves';
import {VAULT_AFFIXES,VAULT_AFFIX_PAIRS,VAULT_BOSS_TIMING,VAULT_ENEMY_SCALING,VAULT_PRESETS} from './vaultEnemies';
import {GEAR_DIFFICULTY_WEIGHTS,GEAR_DROP_SOURCES,GEAR_ENHANCEMENT,GEAR_RARITY_CONFIG,GEAR_RULES,GEAR_SETS,GEAR_SLOT_CONFIG} from './gearConfig';
import {hitFeel,hitFeelRules} from '../game/feel/hitFeel';
import {auxiliaryPracticeArts,starterArtFootprints} from './auxiliaryArts';

// One balance index, referencing the very tables read by simulation and UI.
// Editors can jump to a source table without maintaining a second set of values.
export const balance={
  combat:combatBalance,
  impact:{tiers:hitFeel,rules:hitFeelRules},
  jobs:PROFESSIONS,
  skills:PROFESSION_RULES,
  startingArts:auxiliaryPracticeArts,
  startingFootprints:starterArtFootprints,
  dungeon:DELVE_BALANCE,
  boons:{choices:VAULT_BOONS,rules:BOON_RULES,pairs:BOON_PAIRS},
  dailyAffixes:DAILY_DELVE_AFFIXES,
  enemies:{pursuit:pursuitRules,regional:regionalRules,...VAULT_PRESETS,affixes:VAULT_AFFIXES,pairs:VAULT_AFFIX_PAIRS,
    scaling:VAULT_ENEMY_SCALING,bossTiming:VAULT_BOSS_TIMING},
  gear:{rules:GEAR_RULES,slots:GEAR_SLOT_CONFIG,rarity:GEAR_RARITY_CONFIG,
    difficulty:GEAR_DIFFICULTY_WEIGHTS,drops:GEAR_DROP_SOURCES,sets:GEAR_SETS,enhancement:GEAR_ENHANCEMENT},
} as const;

export function comboGrade(hits:number){
  const {comboGrades,bloodMoon}=balance.combat;
  return hits>=bloodMoon.comboThreshold?'SSS':hits>=comboGrades.SS?'SS':hits>=comboGrades.S?'S':hits>=comboGrades.A?'A':'B';
}
