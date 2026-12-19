import type Phaser from 'phaser';

type Slice=[file:string,offset:number,length:number,total:number,sourceHash:string];
const index:Record<string,Slice>|undefined=import.meta.env.ASHEN_SHEETS;
const pending=new Map<string,Promise<Blob|null>>();

// Only compressed, content-addressed graphics belong here. The save keys,
// manifest and document are never read from this database. One entry per
// family bounds storage even after the next art update.
let opening:Promise<IDBDatabase|null>|undefined;
function storage(){
 return opening??=new Promise<IDBDatabase|null>(resolve=>{
  if(!globalThis.indexedDB){resolve(null);return;}
  const request=indexedDB.open('ashen_oath_art_v1',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('sheets');
  request.onerror=request.onblocked=()=>resolve(null);
  request.onsuccess=()=>{
   const db=request.result;
   db.onversionchange=()=>{db.close();opening=undefined;};
   resolve(db);
  };
 }).catch(()=>null);
}

async function readPack(file:string,total:number,signal:AbortSignal){
 const family=file.replace(/-[a-f0-9]{16}\.bin$/,'');
 const db=await storage();
 if(db){
  // A blocked local store must not stall entry to a level.
  const cached=await new Promise<ArrayBuffer|null>(resolve=>{
   const timer=setTimeout(()=>resolve(null),220);
   const read=db.transaction('sheets').objectStore('sheets').get(family);
   read.onerror=()=>{clearTimeout(timer);resolve(null);};
   read.onsuccess=()=>{
    clearTimeout(timer);
    const item=read.result;
    resolve(item?.file===file&&item.bytes?.byteLength===total?item.bytes:null);
   };
  }).catch(()=>null);
  if(cached)return new Blob([cached]);
 }
 const response=await fetch(file,{signal,cache:'force-cache'});
 if(!response.ok)return null;
 const bytes=await response.arrayBuffer();
 if(bytes.byteLength!==total)return null;
 if(db){
  try{
   const write=db.transaction('sheets','readwrite');
   write.onerror=event=>event.preventDefault();
   write.objectStore('sheets').put({file,bytes},family);
  }catch{/* Storage can be disabled or full. The decoded scene is independent. */}
 }
 return new Blob([bytes]);
}

function loadPack([file,,,total]:Slice){
 let request=pending.get(file);
 if(request)return request;
 const abort=new AbortController();
 const timer=setTimeout(()=>abort.abort(),12000);
 request=readPack(file,total,abort.signal).catch(()=>null).finally(()=>clearTimeout(timer));
 void request.then(data=>{if(!data)pending.delete(file);});
 pending.set(file,request);
 return request;
}

export function warmSheetPack(path:string){
 const entry=index?.[path];
 if(!entry)return false;
 void loadPack(entry);
 return true;
}

export function attachPack(file:Phaser.Loader.File,hash:string|undefined){
 const entry=index?.[String(file.url)];
 if(!entry||entry[4]!==hash)return;
 const original=file.load;
 file.load=function(){
  // The loader can retry. Any retry uses the original URL.
  const loader=file.loader;
  const url=file.url;
  file.load=function(){file.url=url;original.call(file);};
  void loadPack(entry).then(data=>{
   if(!loader.inflight?.has(file))return;
   if(data){
    const part=data.slice(entry[1],entry[1]+entry[2],String(url).endsWith('.png')?'image/png':'image/webp');
    const objectUrl=URL.createObjectURL(part);
    file.url=objectUrl;
    const release=()=>{
     if(file.url===objectUrl)file.url=url;
     URL.revokeObjectURL(objectUrl);
     loader.off('complete',release);
     loader.scene.events.off('shutdown',release);
    };
    loader.once('complete',release);
    loader.scene.events.once('shutdown',release);
   }
   original.call(file);
  });
 };
}
