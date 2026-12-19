import {findLesson} from '../data/learnable';
import {content} from '../data/content';
import {findAdvancedOrPassive} from '../data/advancedArts';

export const ULTIMATE_SLOT=4;
export const SKILL_SLOT_COUNT=5;
const lookup=(id:string)=>content.skills[id]??findAdvancedOrPassive(id)??findLesson(id);

export function acceptsSkill(slot:number,id:string|null){
  const s=id?lookup(id):undefined;
  return Number.isInteger(slot)&&slot>=0&&slot<SKILL_SLOT_COUNT&&
    (id===null||s?.kind==='active'&&Boolean(s.ultimate)===(slot===ULTIMATE_SLOT));
}

export function migrateSkillSlots(input:readonly unknown[],learned:Readonly<Record<string,number>>):Array<string|null>{
  const seen=new Set<string>();
  const valid=(value:unknown)=>{
    const s=typeof value==='string'?lookup(value):undefined;
    if(typeof value!=='string'||!learned[value]||s?.kind!=='active'||seen.has(value))return null;
    seen.add(value);return value;
  };
  const ordered=input.map(valid);
  // Once written as a 4+1 bar, empty ordinary slots remain intentional.
  if(input.length===SKILL_SLOT_COUNT&&ordered.every((id,i)=>acceptsSkill(i,id)))return ordered;
  const ordinary=ordered.filter((id):id is string=>!!id&&!lookup(id)?.ultimate).slice(0,ULTIMATE_SLOT);
  const ultimate=ordered.find(id=>id!==null&&!!lookup(id)?.ultimate)??null;
  return [...ordinary,...Array<string|null>(ULTIMATE_SLOT-ordinary.length).fill(null),ultimate];
}
