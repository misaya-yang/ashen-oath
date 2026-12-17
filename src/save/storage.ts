import type {CampaignState} from '../domain/types';

export const SAVE_KEY='ashen_oath_v2';
export const LEGACY_KEY='ashen_oath_v1';
export interface SaveStorage {getItem(key:string):string|null;setItem(key:string,value:string):void}
export function browserStorage():SaveStorage|null{try{return typeof localStorage==='undefined'?null:localStorage;}catch{return null;}}
/** The title may prepare a replacement while its first room is still loading.
 *  Scope the write gate to that campaign; other saves remain untouched. */
export function stageSave(storage:SaveStorage|null=browserStorage()){
 let opened=false;
 return {
  storage:storage?{
   getItem:(key:string)=>storage.getItem(key),
   setItem:(key:string,value:string)=>{if(opened)storage.setItem(key,value);},
  }:null,
  open:()=>{opened=true;},
 };
}
export function writeSave(state:CampaignState,storage:SaveStorage|null):boolean{
  if(!storage)return false;
  try{storage.setItem(SAVE_KEY,JSON.stringify(state));return true;}catch{return false;}
}
export function readRaw(storage:SaveStorage|null,key:string):unknown{
  try{const raw=storage?.getItem(key);return raw?JSON.parse(raw):null;}catch{return null;}
}

// The direct dungeon route owns a second slot. Both slots use the exact same
// campaign codec. No read, repair or write may fall through to the story save.
export function vaultStorage(storage:SaveStorage|null=browserStorage()):SaveStorage|null{
  if(!storage)return null;
  return {
    getItem:key=>storage.getItem(key+'_vault'),
    setItem:(key,value)=>storage.setItem(key+'_vault',value),
  };
}
