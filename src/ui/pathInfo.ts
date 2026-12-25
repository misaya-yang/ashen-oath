import {PROFESSIONS} from '../data/professions';
import {content} from '../data/content';
import {isProfession} from '../domain/professionBars';
import type {PathId} from './ProfessionSelect';

// Recommend two opening decisions while leaving the complete bar visible.
const fieldNotes={
 swordsman:{style:'近战 · 接斩',color:'#ebba7a',description:'六段连斩，挑飞后可追跳。按住普攻蓄力，松手斩出重击。',pair:[3,0],uses:['穿线','追斩']},
 mage:{style:'法术 · 冰雷',color:'#9fdbf2',description:'轻击法弹命中可以回星辉。先用霜针留住同线敌人，再引雷打成团的目标。',pair:[1,2],uses:['留霜','跳雷']},
 paladin:{style:'近战 · 浮空',pair:[0,1],uses:['挑空','贯穿']},
 assassin:{style:'机动 · 背袭',pair:[1,3],uses:['穿背','追击']},
 guardian:{style:'防御 · 反震',pair:[1,2],uses:['护身','冲阵']},
 priest:{style:'重击 · 拉拽',pair:[1,0],uses:['拉近','击倒']},
 elementalist:{style:'远程 · 聚爆',pair:[3,2],uses:['聚敌','传雷']},
} as const;


export function pathInfo(id:PathId){
 if(isProfession(id)){
  const job=PROFESSIONS[id];
  return {...fieldNotes[id],name:job.name,color:job.color,description:job.description};
 }
 return {...fieldNotes[id],name:content.classes[id].name};
}
