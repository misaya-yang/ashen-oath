import type {SkillDefinition} from '../../shared/types';

type Tuning=Partial<SkillDefinition>&Required<Pick<SkillDefinition,'power'|'cooldown'|'poiseDamage'>>;
export interface School{
  name:string;
  moves:Array<[name:string,level:number,source:string,description:string,tuning:Tuning]>;
}
