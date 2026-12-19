import type Phaser from 'phaser';

type Slice=[file:string,offset:number,length:number,total:number,sourceHash:string];
const index:Record<string,Slice>|undefined=import.meta.env.ASHEN_SHEETS;
const pending=new Map<string,Promise<Blob|null>>();
type Progress=(ratio:number)=>void;
const progress=new Map<string,Set<Progress>>();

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

async function readPack(file:string,total:number,signal:AbortSignal,activity:()=>void){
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
 // Reset the idle guard only on real data. A long download that is still
 // receiving bytes must not trigger a second wave of individual requests.
 const bytes=new ArrayBuffer(total);
 if(response.body){
  const reader=response.body.getReader(),target=new Uint8Array(bytes);
  let offset=0;
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   if(offset+value.length>total){await reader.cancel();return null;}
   target.set(value,offset);offset+=value.length;
   if(value.length){
    activity();
    progress.get(file)?.forEach(report=>report(offset/total));
   }
  }
  if(offset!==total)return null;
 }else{
  const content=await response.arrayBuffer();
  if(content.byteLength!==total)return null;
  new Uint8Array(bytes).set(new Uint8Array(content));
 }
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
 let timer:ReturnType<typeof setTimeout>;
 const activity=()=>{clearTimeout(timer);timer=setTimeout(()=>abort.abort(),18000);};
 activity();
 request=readPack(file,total,abort.signal,activity).catch(()=>null).finally(()=>{
  clearTimeout(timer);progress.delete(file);
 });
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

export function warmOpeningPacks(){
 const seen=new Set<string>();
 for(const slice of Object.values(index??{})){
  const file=slice[0];
  if(!seen.has(file)&&/^app\/(contact|magic|doors)-/.test(file)){
   seen.add(file);void loadPack(slice);
  }
 }
}

export function attachPack(file:Phaser.Loader.File,hash:string|undefined,report:Progress){
 const entry=index?.[String(file.url)];
 if(!entry||entry[4]!==hash)return;
 const original=file.load;
 file.load=function(){
  // The loader can retry. Any retry uses the original URL.
  const loader=file.loader;
  const url=file.url;
  file.load=function(){file.url=url;original.call(file);};
  const updates=progress.get(entry[0])??new Set<Progress>();
  progress.set(entry[0],updates);
  updates.add(report);
  void loadPack(entry).then(data=>{
   updates.delete(report);
   if(!updates.size)progress.delete(entry[0]);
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
