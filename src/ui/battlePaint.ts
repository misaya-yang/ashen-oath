import {useSyncExternalStore} from 'react';
import type {PathId} from '../data/advancedArts';

// Vite packages the 64px originals by school. Start with the selected hero
// while the roster is still visible, never delaying entry on an extra fetch.
// The original preview remains a real fallback if the pack isn't available.
const packs=import.meta.glob<Record<string,string>>('./artPacks/*.ts',{import:'default'});
const requests=new Map<string,Promise<void>>();
const ready=new Map<string,string>();
const listeners=new Set<()=>void>();
const subscribe=(listen:()=>void)=>{
  listeners.add(listen);
  return ()=>{listeners.delete(listen);};
};
function warm(school:string){
  const start=packs['./artPacks/'+school+'.ts'];
  if(!start)return;
  let work=requests.get(school);
  if(!work){
    work=start().then(images=>{
      for(const [path,url] of Object.entries(images))ready.set(path,url);
      for(const listen of listeners)listen();
    }).catch(()=>{requests.delete(school);});
    requests.set(school,work);
  }
  return work;
}
export function prepareBattlePaint(path:PathId){
  return warm(path);
}

export function useBattlePainting(id:string){
  const path='/assets/muster/art-'+id.split('/').pop()+'.webp';
  const source=()=>ready.get(path)??path.slice(1);
  return useSyncExternalStore(subscribe,source,source);
}
