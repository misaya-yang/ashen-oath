import {restoreCampaign} from './migrate';
import {browserStorage,LEGACY_KEY,readRaw,SAVE_KEY,vaultStorage,type SaveStorage} from './storage';

export const heroSlots=[0,1,2,3,4,5,6] as const;
export type HeroSlot=typeof heroSlots[number];
const lastKey=SAVE_KEY+'_lastHero';

/** Slot zero is the original pair of keys. A campaign keeps the same
 * storage throughout its life, including when the leader changes in town. */
export function heroStorage(slot:HeroSlot,root=browserStorage()):SaveStorage|null{
 if(!root||!heroSlots.includes(slot))return null;
 if(slot===0)return root;
 const key=(name:string)=>name+'_hero_'+(slot+1);
 return {getItem:name=>root.getItem(key(name)),setItem:(name,value)=>root.setItem(key(name),value)};
}

export function lastHero(root=browserStorage()):HeroSlot{
 try{const stored=root?.getItem(lastKey);return heroSlots.find(id=>String(id)===stored)??0;}catch{return 0;}
}
export function rememberHero(id:HeroSlot,root=browserStorage()){
 try{root?.setItem(lastKey,String(id));}catch{/* The selection is optional. */}
}

function preview(storage:SaveStorage|null){
 return restoreCampaign(readRaw(storage,SAVE_KEY),readRaw(storage,LEGACY_KEY));
}
export function readHero(slot:HeroSlot,root=browserStorage()){
 const storage=heroStorage(slot,root),vault=vaultStorage(storage);
 const storyFree=!root||vacant(storage),vaultFree=!root||vacant(vault);
 return {slot,story:storyFree?null:preview(storage),vault:vaultFree?null:preview(vault),storyFree,vaultFree,free:storyFree&&vaultFree};
}
export function readHeroes(root=browserStorage()){return heroSlots.map(slot=>readHero(slot,root));}
export type HeroRecord=ReturnType<typeof readHeroes>[number];

function vacant(storage:SaveStorage|null){
 try{return !!storage&&storage.getItem(SAVE_KEY)===null&&storage.getItem(LEGACY_KEY)===null;}
 catch{return false;}
}

/** Check again at the first real write, after the scene has loaded.
 * A second tab may have used the empty space during the transition. */
export function newHeroStorage(slot:HeroSlot,root=browserStorage()):SaveStorage|null{
 const storage=heroStorage(slot,root);
 if(!vacant(storage)||!storage)return null;
 let written=false;
 return {
  getItem:key=>storage.getItem(key),
  setItem:(key,value)=>{
   if(!written&&!vacant(storage))throw new Error('角色位置已使用');
   storage.setItem(key,value);
   written=true;
  }
 };
}
