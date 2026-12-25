import {lessonsFor} from '../data/learnable';
import {PROFESSIONS,type ProfessionId} from '../data/professions';
import {advancedSkillsFor} from '../data/advancedArts';
import type {CampaignState} from './types';

export function isProfession(value:unknown):value is ProfessionId{
  return typeof value==='string'&&Object.hasOwn(PROFESSIONS,value);
}

export function professionSkillPool(id:ProfessionId){
  return [...PROFESSIONS[id].skills,...advancedSkillsFor(id),...lessonsFor(id)];
}

// Legacy books stay intact when a character changes discipline. Only complete,
// unique 4+1 layouts may enter a save or replace a known-good arrangement.
export function validBar(id:ProfessionId,bar:unknown):bar is string[]{
  const pool=professionSkillPool(id);
  return Array.isArray(bar)&&bar.length===5&&new Set(bar).size===5&&
    bar.every((key,index)=>pool.some(s=>s.id===key&&!!s.ultimate===(index===4)));
}

export function professionBar(state:CampaignState,id:ProfessionId):readonly string[]{
  const layout=state.professionBars?.[id];
  if(layout)return layout;
  const skills=PROFESSIONS[id].skills;
  return [...skills.filter(s=>!s.ultimate).slice(0,4),skills.find(s=>s.ultimate)!].map(s=>s.id);
}

// Respec only the missing slots. Preserve rearranged base skills and use
// another learned base action (or the first awakening) instead of a dead key.
export function repairProfessionBar(state:CampaignState,id:ProfessionId):void{
  const layout=state.professionBars?.[id];
  if(!layout)return;
  const base=PROFESSIONS[id].skills;
  const known=state.professionBooks?.[id]?.skills;
  const advanced=[...advancedSkillsFor(id),...lessonsFor(id)];
  layout.forEach((key,index)=>{
    if((known?.[key]??0)>0||!advanced.some(s=>s.id===key))return;
    const fallback=base.find(s=>!!s.ultimate===(index===4)&&!layout.includes(s.id));
    if(fallback)layout[index]=fallback.id;
  });
}

export function bindProfessionSkill(state:CampaignState,key:string,slot:number):boolean{
  const id=state.profession;
  if(!id||!Number.isInteger(slot)||slot<0||slot>4)return false;
  const bar=[...professionBar(state,id)],previous=bar.indexOf(key);
  if(previous!==-1)bar[previous]=bar[slot];
  bar[slot]=key;
  if(!validBar(id,bar))return false;
  state.professionBars={...state.professionBars,[id]:bar};
  return true;
}
