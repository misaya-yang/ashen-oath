import type {CampaignState} from './types';
import type {PathId} from '../data/advancedArts';
import type {PlayerLoadout} from '../shared/types';
import {professionBar,isProfession} from './professionBars';
import {PROFESSIONS} from '../data/professions';

export const pageNames=['一','二','三','四'];
export const reserveSize=12;
const pinCount=4; // 1, 2, 3, Y

export type ExtraRow=Array<string|null>;
export interface PageBook{slots:ExtraRow;builds?:Array<ExtraRow|null>}

function cleanRow(input:unknown,loadout:PlayerLoadout,occupied:ExtraRow,size:number):ExtraRow{
  const allowed=new Set(loadout.skillDefinitions.filter(s=>s.kind==='active'&&!s.ultimate&&loadout.skills[s.id]>0).map(s=>s.id));
  const seen=new Set(occupied);
  return Array.from({length:size},(_,i)=>{
    const id=Array.isArray(input)?input[i]:null;
    if(typeof id!=='string'||!allowed.has(id)||seen.has(id))return null;
    seen.add(id);return id;
  });
}

export function cleanPages(input:unknown,loadout:PlayerLoadout,main=loadout.equipped):ExtraRow{
  return cleanRow(input,loadout,main,reserveSize);
}
function cleanPins(input:unknown,loadout:PlayerLoadout,reserve=loadout.reserveSkills??[]){
  return cleanRow(input,loadout,[...loadout.equipped,...reserve],pinCount);
}
function savePins(s:CampaignState,path:PathId,row:ExtraRow){
  if(row.some(Boolean))(s.numberPins??={})[path]=row;
  else if(s.numberPins){
    delete s.numberPins[path];
    if(!Object.keys(s.numberPins).length)delete s.numberPins;
  }
}
function unpin(s:CampaignState,path:PathId,id:string|null){
  const pins=s.numberPins?.[path];
  if(id&&pins?.includes(id))savePins(s,path,pins.map(value=>value===id?null:value));
}
export function pinNumberSkill(s:CampaignState,loadout:PlayerLoadout,id:string|null,index:number){
  if(!Number.isInteger(index)||index<0||index>=pinCount)return false;
  if(id!==null&&(loadout.equipped.includes(id)||loadout.reserveSkills?.includes(id)||
    !(loadout.skills[id]>0)||!loadout.skillDefinitions.some(a=>a.id===id&&a.kind==='active'&&!a.ultimate)))return false;
  const path=s.profession??s.classId,row=cleanPins(s.numberPins?.[path],loadout);
  if(row[index]===id)return false;
  const previous=id===null?-1:row.indexOf(id);
  if(previous!==-1)row[previous]=row[index];
  row[index]=id;
  savePins(s,path,row);
  return true;
}

export function rememberPages(s:CampaignState,slot:number,save:boolean,loadout:PlayerLoadout){
  const path=s.profession??s.classId,book=s.skillPages?.[path];
  if(save){
    if(!book)return;
    book.builds??=[null,null,null];book.builds[slot]=[...book.slots];
  }else{
    if(book)book.slots=cleanPages(book.builds?.[slot],loadout);
    const pins=s.numberPins?.[path];
    if(pins)savePins(s,path,cleanPins(pins,loadout,book?.slots??[]));
  }
}
export function forgetPages(s:CampaignState,path:PathId){
  savePins(s,path,[]);
  if(!s.skillPages)return;
  delete s.skillPages[path];
  if(!Object.keys(s.skillPages).length)delete s.skillPages;
}
export function moveToMain(s:CampaignState,path:PathId,key:string|null,previous:string|null){
  unpin(s,path,key);
  const slots=s.skillPages?.[path]?.slots;
  if(!key||!slots)return;
  const index=slots.indexOf(key);
  if(index>=0)slots[index]=previous;
}

function careerView(s:CampaignState,path:PathId):CampaignState{
  return isProfession(path)?{...s,classId:PROFESSIONS[path].baseClass,profession:path}:{...s,classId:path,profession:undefined};
}
export function readPages(s:CampaignState,raw:unknown,lookup:(s:CampaignState)=>PlayerLoadout){
  if(!raw||typeof raw!=='object')return;
  for(const [path,entry] of Object.entries(raw)){
    if((path!=='swordsman'&&path!=='mage'&&!isProfession(path))||!entry||!Array.isArray(entry.slots))continue;
    const view=careerView(s,path),job=view.profession;
    const loadout=lookup(view),slots=cleanPages(entry.slots,loadout);
    const bars=job?s.professionBooks?.[job]?.builds:s.books[view.classId].builds;
    const builds=Array.isArray(entry.builds)?[0,1,2].map(n=>{
      const main=bars?.[n];return main&&Array.isArray(entry.builds[n])?cleanPages(entry.builds[n],loadout,main):null;
    }):undefined;
    (s.skillPages??={})[path]={slots,...(builds?{builds}:{})};
  }
}
export function readNumberPins(s:CampaignState,raw:unknown,lookup:(s:CampaignState)=>PlayerLoadout){
  if(!raw||typeof raw!=='object')return;
  // All main bars and V pages must have been restored before this pass.
  for(const [path,row] of Object.entries(raw)){
    if((path!=='swordsman'&&path!=='mage'&&!isProfession(path))||!Array.isArray(row))continue;
    savePins(s,path,cleanPins(row,lookup(careerView(s,path))));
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
  unpin(s,path,id);
  return true;
}
