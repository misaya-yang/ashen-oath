import type {Difficulty,EnemyDefinition} from '../shared/types';
/** Durability, not damage/poise/rewards. Weak casters and volatile carriers remain priority burst kills. */
export function endlessStamina(d:EnemyDefinition,wave:number,difficulty:Difficulty,reserve:boolean):number{
 if(d.boss)return 1;
 const body=d.kind==='shield'?.52:d.kind==='melee'?(d.windupCue==='powder'?.08:.36):d.kind==='charger'?.29:d.kind==='flier'?.20:d.kind==='ranged'?.14:.12;
 const difficultyStep=difficulty==='explore'?.61:difficulty==='challenge'?1.12:1;
 const progress=Math.min(1,Math.max(0,(wave-1)/16));
 // Reserves are thinner than paid mobs on the baseline, so lift their floor rather than making elites sponges.
 return 1+(d.elite?.15:body)*(reserve?1.20:1)*difficultyStep*(.90+.28*progress);
}
