import {lessonsFor,findLesson} from '../data/learnable';
import {content} from '../data/content';
import {advancedSkillsFor,findAdvancedOrPassive} from '../data/advancedArts';
import type {ClassId} from '../shared/types';
import {migrateSkillSlots} from './skillSlots';
import type {SkillBook} from './types';

export function prepareTrainingBook(book:SkillBook,classId:ClassId,from?:SkillBook|null){
  const catalog=[...Object.values(content.skills).filter(s=>s.classId===classId),...advancedSkillsFor(classId),...lessonsFor(classId)];
  for(const skill of catalog)book.skills[skill.id]=from?.skills[skill.id]||(skill.branch==='本体进阶'||skill.branch==='真誓二觉'?3:1);
  book.points=0;
  if(from){
    book.equipped=from.equipped.map(id=>{
      const def=id?content.skills[id]??findAdvancedOrPassive(id)??findLesson(id,classId):undefined;
      return id&&from.skills[id]>0&&def?.classId===classId&&def?.kind==='active'?id:null;
    });
    return;
  }
  const starter=classId==='swordsman'
    ?['reed_wave','returning_wave','ashen_step','swallow_blades','star_cage','oath_wake']
    :['hearth_pillar','ice_spire','spark_chain','winter_well','meridian','falling_sun'];
  const effects=classId==='swordsman'
    ?['wave','wave','dash','blades','field','awakening']
    :['pillar','nova','chain','field','beam','meteor'];
  book.equipped=migrateSkillSlots(starter.map((id,i)=>content.skills[id]?.classId===classId
    ?id:catalog.find(skill=>skill.kind==='active'&&skill.effect===effects[i])?.id||content.classes[classId].initialSkills[i%4]||null),book.skills);
}
