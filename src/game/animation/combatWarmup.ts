import {warmSheetPack} from './sheetPacks';
// Keep only the shared combat sheets while the player chooses a class. A
// browser fetch preload is incompatible with Phaser's XHR responseType=blob.
const waiting=new Map<string,HTMLImageElement>();
let release:number|undefined;

export function warmCombatSheets(paths:readonly string[]){
  if(!paths.length)return;
  window.clearTimeout(release);
  release=window.setTimeout(()=>waiting.clear(),25000);
  for(const path of paths){
    if(waiting.has(path)||warmSheetPack(path))continue;
    const img=new Image();
    img.decoding='async';img.fetchPriority='low';
    waiting.set(path,img);
    img.src=path;
  }
}

export function takeCombatSheet(path:string){
  const img=waiting.get(path);
  if(!img)return;
  waiting.delete(path);
  // Pending or failed requests still go through normal transfer/retry.
  if(img.complete&&img.naturalWidth>0)return img;
}
