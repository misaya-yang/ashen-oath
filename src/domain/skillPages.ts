import type {CampaignState} from './types';
import type {PathId} from '../data/advancedArts';
import type {PlayerLoadout} from '../shared/types';
import {professionBar,isProfession} from './professionBars';

export const pageNames=['一','二','三','四'];
export const reserveSize=12;

export type ExtraRow=Array<string|null>;
export interface PageBook{slots:ExtraRow;builds?:Array<ExtraRow|null>}

export function cleanPages(input:unknown,loadout:PlayerLoadout,main=loadout.equipped):ExtraRow{
  const allowed=new Set(loadout.skillDefinitions.filter(s=>s.kind==='active'&&!s.ultimate&&loadout.skills[s.id]>0).map(s=>s.id));
  const seen=new Set(main);
  return Array.from({length:reserveSize},(_,i)=>{
    const id=Array.isArray(input)?input[i]:null;
    if(typeof id!=='string'||!allowed.has(id)||seen.has(id))return null;
    seen.add(id);return id;
  });
}

export function rememberPages(s:CampaignState,slot:number,save:boolean,loadout:PlayerLoadout){
  const path=s.profession??s.classId,book=s.skillPages?.[path];
  if(!book)return;
  if(save){
    book.builds??=[null,null,null];book.builds[slot]=[...book.slots];
  }else book.slots=cleanPages(book.builds?.[slot],loadout);
}
export function forgetPages(s:CampaignState,path:PathId){
  if(!s.skillPages)return;
  delete s.skillPages[path];
  if(!Object.keys(s.skillPages).length)delete s.skillPages;
}
export function moveToMain(s:CampaignState,path:PathId,key:string|null,previous:string|null){
  const slots=s.skillPages?.[path]?.slots;
  if(!key||!slots)return;
  const index=slots.indexOf(key);
  if(index>=0)slots[index]=previous;
}

export function readPages(s:CampaignState,raw:unknown,lookup:(s:CampaignState)=>PlayerLoadout){
  if(!raw||typeof raw!=='object')return;
  for(const [path,entry] of Object.entries(raw)){
    if((path!=='swordsman'&&path!=='mage'&&!isProfession(path))||!entry||!Array.isArray(entry.slots))continue;
    const job=isProfession(path)?path:undefined;
    const view={...s,classId:path==='mage'||path==='elementalist'?'mage' as const:'swordsman' as const,profession:job};
    const loadout=lookup(view),slots=cleanPages(entry.slots,loadout);
    const bars=job?s.professionBooks?.[job]?.builds:s.books[view.classId].builds;
    const builds=Array.isArray(entry.builds)?[0,1,2].map(n=>{
      const main=bars?.[n];return main&&Array.isArray(entry.builds[n])?cleanPages(entry.builds[n],loadout,main):null;
    }):undefined;
    (s.skillPages??={})[path]={slots,...(builds?{builds}:{})};
  }
}
export function bindExtra(s:CampaignState,loadout:PlayerLoadout,index:number,id:string|null){
  if(!Number.isInteger(index)||index<0||index>=reserveSize)return false;
  const job=s.profession,path=job??s.classId;
  const slots=cleanPages(s.skillPages?.[path]?.slots,loadout);
  if(id!==null){
    if(!loadout.skills[id]||!loadout.skillDefinitions.some(a=>a.id===id&&a.kind==='active'&&!a.ultimate))return false;
    const main=[...(job?professionBar(s,job):s.books[s.classId].equipped)],from=main.indexOf(id);
    const old=slots.indexOf(id);
    if(from>=0){
      if(job&&!slots[index])return false;
      main[from]=slots[index];
      if(job)s.professionBars={...s.professionBars,[job]:main as string[]};
      else s.books[s.classId].equipped=main;
    }else if(old>=0)slots[old]=slots[index];
  }
  slots[index]=id;
  (s.skillPages??={})[path]={...s.skillPages?.[path],slots};
  return true;
}
