import type {PlayerLoadout,SkillDefinition} from '../shared/types';

// The book, skill preview and the paid combat action use the same clock.
export function skillCooldown(skill:SkillDefinition,rank:number,passives:PlayerLoadout['passives'],cdr=0):number{
  // Base-class first awakenings keep the fixed 30-second cadence.
  if(skill.ultimate&&skill.maxRank<5)return 30;
  const blink=skill.effect==='blink'?1-Math.min(.48,Math.max(0,passives.blinkHaste??0)):1;
  const rankScale=1-(skill.rankCooldown??.06)*Math.max(0,rank-1);
  return Math.max(2.4,(skill.cooldown??4)*rankScale*blink*(1-Math.min(.35,Math.max(0,cdr))));
}
