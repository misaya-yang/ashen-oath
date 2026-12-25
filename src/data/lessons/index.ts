import {openingSources} from '../freeTechniques';
import {swordsman} from './swordsman';
import {mage} from './mage';
import {assassin} from './assassin';
import {guardian} from './guardian';
import {priest} from './priest';
import {paladin} from './paladin';
import {elementalist} from './elementalist';
import type {PathId} from '../advancedArts';
import type {School} from './types';

// Position is the on-disk identity. Append new branches, never reorder an existing curriculum.
export const schools:Record<PathId,School[]>={swordsman,mage,paladin,assassin,guardian,priest,elementalist};
export const lessonId=(path:PathId,index:number)=>path+'_lesson_'+(index+1);
const source=new Map<string,string>();
for(const path of Object.keys(schools) as PathId[]){
  schools[path].flatMap(s=>s.moves).forEach((m,i)=>source.set(lessonId(path,i),m[2]));
}
export const lessonSource=(moveId:string)=>source.get(moveId)??openingSources.get(moveId)??moveId;
export const isLesson=(id:string)=>source.has(id);
