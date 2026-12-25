const pending=new Map<string,Promise<Blob|null>>();
export type Progress=(ratio:number)=>void;
export const progress=new Map<string,Set<Progress>>();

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

// A stalled database open is just as expensive as a stalled read. Bound
// both together, then use the normal network path if storage is unavailable.
function cachedPack(file:string,family:string,total:number){
 return new Promise<{db?:IDBDatabase;bytes?:ArrayBuffer}>(resolve=>{
  const timer=setTimeout(()=>resolve({}),220);
  const finish=(db?:IDBDatabase,bytes?:ArrayBuffer)=>{clearTimeout(timer);resolve({db,bytes});};
  void storage().then(db=>{
   if(!db){finish();return;}
   const read=db.transaction('sheets').objectStore('sheets').get(family);
   read.onerror=()=>finish();
   read.onsuccess=()=>{
    const item=read.result;
    finish(db,item?.file===file&&item.bytes?.byteLength===total?item.bytes:undefined);
   };
  }).catch(()=>finish());
 });
}

async function readPack(file:string,total:number,signal:AbortSignal,activity:()=>void,priority:RequestPriority){
 const family=file.replace(/-[a-f0-9]{16}\.bin$/,'');
 const {db,bytes:cached}=await cachedPack(file,family,total);
 if(cached)return new Blob([cached]);
 const response=await fetch(file,{signal,cache:'force-cache',priority});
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

export function loadPack(file:string,total:number,priority:RequestPriority='auto'){
 let request=pending.get(file);
 if(request)return request;
 const abort=new AbortController();
 let timer:ReturnType<typeof setTimeout>;
 const activity=()=>{clearTimeout(timer);timer=setTimeout(()=>abort.abort(),18000);};
 activity();
 request=readPack(file,total,abort.signal,activity,priority).catch(()=>null).finally(()=>{
  clearTimeout(timer);progress.delete(file);
 });
 void request.then(data=>{if(!data)pending.delete(file);});
 pending.set(file,request);
 return request;
}
