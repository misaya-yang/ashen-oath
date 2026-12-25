import Phaser from 'phaser';
import {loadPack,progress,type Progress} from './packTransport';

type Slice=[file:string,offset:number,length:number,total:number,sourceHash:string];
const index:Record<string,Slice>|undefined=import.meta.env.ASHEN_SHEETS;
export function attachPack(file:Phaser.Loader.File,hash:string|undefined,report:Progress){
 const entry=index?.[String(file.url)];
 if(!entry||entry[4]!==hash)return;
 queuePackedImage(file,entry,report);
}

// The transfer already delivered image bytes. Decode the slice itself, without
// an XHR against a blob URL and a second blob conversion by Phaser. Phaser still
// owns the upload, compact-sheet cropping, callbacks and texture lifetimes.
async function decodePart(part:Blob){
 const image=new Image();
 const url=URL.createObjectURL(part);
 try{
  image.decoding='async';
  if(typeof image.decode==='function'){
   image.src=url;
   await image.decode();
  }else await new Promise<void>((resolve,reject)=>{
   image.onload=()=>resolve();image.onerror=reject;image.src=url;
  });
  if(image.naturalWidth&&image.naturalHeight)return image;
 }finally{
  image.onload=image.onerror=null;
  URL.revokeObjectURL(url);
 }
}

export function queuePackedImage(file:Phaser.Loader.File,entry:Slice,report:Progress){
 // A family may contain more files than Phaser has simultaneous loader slots.
 // Start its request at enqueue time, but decode only on a free loader slot.
 const request=loadPack(entry[0],entry[3]);
 const original=file.load;
 file.load=function(){
  const loader=file.loader;
  file.load=original;
  file.state=Phaser.Loader.FILE_LOADING;
  const updates=progress.get(entry[0])??new Set<Progress>();
  progress.set(entry[0],updates);
  updates.add(report);
  void request.then(async data=>{
   updates.delete(report);
   if(!updates.size)progress.delete(entry[0]);
   if(!loader.inflight?.has(file))return;
   const part=data?.slice(entry[1],entry[1]+entry[2],String(file.url).endsWith('.png')?'image/png':'image/webp');
   const image=part&&await decodePart(part).catch(()=>null);
   if(!loader.inflight?.has(file))return;
   // Even a stale cache entry with the right byte count can fail decoding.
   // Fall back to the canonical file with the ordinary loader and its retries.
   if(!image){original.call(file);return;}
   file.data=image;
   file.state=Phaser.Loader.FILE_LOADED;
   file.onProcess=function(){this.onProcessComplete();};
   loader.nextFile(file,true);
  });
 };
}
