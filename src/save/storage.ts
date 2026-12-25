import type {CampaignState} from '../domain/types';
import {recognizesV2} from './migrate';

export const SAVE_KEY='ashen_oath_v2';
export const LEGACY_KEY='ashen_oath_v1';
export interface SaveStorage {getItem(key:string):string|null;setItem(key:string,value:string):void}
export function browserStorage():SaveStorage|null{try{return typeof localStorage==='undefined'?null:localStorage;}catch{return null;}}
export function backupDamagedV2(storage:SaveStorage,broken:string){
 let h=0;for(const ch of broken)h=(Math.imul(h,31)+ch.charCodeAt(0))>>>0;
 storage.setItem(SAVE_KEY+'_recovery_'+h.toString(16),broken);
}
/** At title, a scene load or a legacy import must not replace another tab's
 * newer checkpoint. Compare both legacy and current keys on the first write. */
export function unchangedStorage(storage:SaveStorage|null):SaveStorage|null{
 if(!storage)return null;
 let current:string|null,legacy:string|null;
 try{current=storage.getItem(SAVE_KEY);legacy=storage.getItem(LEGACY_KEY);}catch{return null;}
 let written=false;
 return {getItem:key=>storage.getItem(key),setItem:(key,value)=>{
  if(!written&&(current!==storage.getItem(SAVE_KEY)||legacy!==storage.getItem(LEGACY_KEY)))throw new Error('角色进度已变更');
  if(!written&&key===SAVE_KEY&&current!==null&&!recognizesV2(readRaw(storage,SAVE_KEY))){
   // Preserve exact damaged bytes before the valid v1 fallback replaces them.
   backupDamagedV2(storage,current);
  }
  storage.setItem(key,value);written=true;
 }};
}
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

// Some pre-v6 saves have a separate vault slot. Always address that legacy
// store independently; new quick runs write to the selected story slot.
export function vaultStorage(storage:SaveStorage|null=browserStorage()):SaveStorage|null{
  if(!storage)return null;
  return {
    getItem:key=>storage.getItem(key+'_vault'),
    setItem:(key,value)=>storage.setItem(key+'_vault',value),
  };
}
