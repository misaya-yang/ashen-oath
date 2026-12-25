import {afterEach,expect,it,vi} from 'vitest';
import type Phaser from 'phaser';
import {Campaign} from '../../src/domain/Campaign';
import {entryPacks} from '../../src/game/animation/scenePackPrimer';
import {preloadCombatActors,preloadTitleVisuals} from '../../src/game/animation/load';
import {loadPack} from '../../src/game/animation/packTransport';
import {queuePackedImage} from '../../src/game/animation/sheetPacks';
import {scenePacks} from '../../tools/scenePacks';

vi.mock('phaser',()=>({default:{WEBGL:2,Loader:{FILE_LOADING:12,FILE_LOADED:13}}}));
vi.mock('../../src/game/animation/swordTrimRaster',()=>({swordTrimRasterStatus:()=>null}));
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});

it('prepares only images used by the selected ambush and keeps the next town playable',()=>{
 const c=Campaign.newPrologueGame('swordsman','standard',null,'guardian');
 const before=JSON.stringify(c.state);
 const names=entryPacks('Dungeon','guardian',c);
 expect(JSON.stringify(c.state)).toBe(before);
 const {define}=(scenePacks().config as ()=>{define:Record<string,string>})();
 const starts=JSON.parse(define['import.meta.env.ASHEN_START_PACKS']);
 const slices=JSON.parse(define['import.meta.env.ASHEN_SHEETS']);
 const catalog=JSON.parse(define['import.meta.env.ASHEN_RUNTIME_ASSETS']);
 const resident=new Map<string,string>();
 const add=(key:string,path:string)=>resident.set(key,path);
 const scene={
   game:{renderer:null},load:{image:add,spritesheet:add},
   textures:{getTextureKeys:()=>[...resident.keys()],exists:(key:string)=>resident.has(key),get:()=>({}),remove:(key:string)=>resident.delete(key)},
   cache:{json:{exists:()=>true,get:()=>catalog}},
 } as unknown as Phaser.Scene;
 preloadTitleVisuals(scene);
 expect(resident.size).toBe(0);
 const room=c.currentRoom()!;
 preloadCombatActors(scene,c.state.classId,c.spawns().map(s=>s.definition),room.sceneId,c.state.profession,
   {mode:'dungeon',regionKey:'ashwood',floorKey:'ashwood',props:['prop:cage']});
 expect([...resident.keys()]).toEqual(expect.arrayContaining([
   'prop:cage','actor:steps:guardian','actor:melee:attack','actor:charger:attack',
   'vault:omens','vault:flying-shield','vault:crescendo','spell:ink',
 ]));
 expect(resident.has('bg:sanctuary')).toBe(false);
 expect(resident.has('prop:vault-chest')).toBe(false);
 const requested=new Set([...resident.values()].flatMap(url=>slices[url]?[slices[url][0]]:[]));
 expect(new Set(names.map(name=>starts[name][0]))).toEqual(requested);
 const run=c.state.run!;
 run.slain[run.room]=c.spawns().filter(s=>s.definition.id==='thornhound').map(s=>s.id);
 expect(entryPacks('Dungeon','guardian',c)).not.toContain('charger');
 preloadCombatActors(scene,c.state.classId,[],undefined,'guardian',
   {mode:'town',regionKey:'sanctuary',floorKey:'sanctuary',npcs:['npc:ivra']});
 expect([...resident.keys()]).toEqual(expect.arrayContaining(['bg:sanctuary','floor:sanctuary','npc:ivra','prop:vault-portal-open','vault:crescendo']));
 expect(resident.has('vault:omens')).toBe(false);
 expect(resident.has('actor:melee:attack')).toBe(false);
 expect(entryPacks('WorldMap','guardian',c)).toEqual([]);
});

function queuedFile(){
 const original=vi.fn(),finish=vi.fn();
 const inflight=new Set<Phaser.Loader.File>();
 const nextFile=vi.fn((file:Phaser.Loader.File)=>file.onProcess());
 const file={url:'assets/physical.webp',load:original,onProcessComplete:finish,loader:{inflight,nextFile}} as unknown as Phaser.Loader.File;
 inflight.add(file);
 return {file,original,finish,inflight,nextFile};
}

it('shares one transfer between a real choice and loader slots, then sends only decoded slices through Phaser',async()=>{
 const bytes=Uint8Array.of(10,20,30,40,50);
 const fetcher=vi.fn(async()=>new Response(bytes));
 vi.stubGlobal('fetch',fetcher);
 const seen:Blob[]=[];
 const create=vi.spyOn(URL,'createObjectURL').mockImplementation(blob=>{seen.push(blob as Blob);return 'blob:journey-'+seen.length;});
 const revoke=vi.spyOn(URL,'revokeObjectURL').mockImplementation(()=>{});
 vi.stubGlobal('Image',class {naturalWidth=7;naturalHeight=5;async decode(){}});
 const path='app/flight-aaaa0000aaaa0000.bin';
 const prefetch=loadPack(path,5,'low');
 const a=queuedFile(),b=queuedFile();
 queuePackedImage(a.file,[path,0,2,5,'a'],()=>{});
 queuePackedImage(b.file,[path,2,3,5,'b'],()=>{});
 a.file.load();b.file.load();
 await prefetch;
 await vi.waitFor(()=>expect(b.finish).toHaveBeenCalledOnce());
 expect(a.finish).toHaveBeenCalledOnce();
 expect(fetcher).toHaveBeenCalledOnce();
 expect(a.original).not.toHaveBeenCalled();
 expect(b.original).not.toHaveBeenCalled();
 expect(create).toHaveBeenCalledTimes(2);
 expect(revoke).toHaveBeenCalledTimes(2);
 expect(await Promise.all(seen.map(async b=>[...new Uint8Array(await b.arrayBuffer())]))).toEqual([[10,20],[30,40,50]]);
 expect(a.file.url).toBe('assets/physical.webp');
 expect(a.file.data.naturalWidth).toBe(7);
});

it('uses the canonical image after broken bytes and ignores late decodes for a discarded scene',async()=>{
 vi.stubGlobal('fetch',async()=>new Response(Uint8Array.of(1)));
 let discard:()=>void=()=>{};
 vi.stubGlobal('Image',class {async decode(){discard();throw new Error('corrupt image');}});
 const a=queuedFile();
 queuePackedImage(a.file,['app/corrupt.bin',0,1,1,'a'],()=>{});
 a.file.load();
 await vi.waitFor(()=>expect(a.original).toHaveBeenCalledOnce());
 expect(a.file.url).toBe('assets/physical.webp');
 expect(a.nextFile).not.toHaveBeenCalled();
 const b=queuedFile();
 discard=()=>b.inflight.clear();
 queuePackedImage(b.file,['app/corrupt.bin',0,1,1,'a'],()=>{});
 b.file.load();
 await vi.waitFor(()=>expect(b.inflight.size).toBe(0));
 expect(b.original).not.toHaveBeenCalled();
 expect(b.nextFile).not.toHaveBeenCalled();
});

it('retries incomplete transfers on the next journey instead of retaining a failed promise',async()=>{
 const fetcher=vi.fn().mockResolvedValueOnce(new Response(Uint8Array.of(1))).mockResolvedValueOnce(new Response(Uint8Array.of(1,2)));
 vi.stubGlobal('fetch',fetcher);
 expect(await loadPack('app/interrupted.bin',2)).toBeNull();
 const next=await loadPack('app/interrupted.bin',2);
 expect(next?.size).toBe(2);
 expect(fetcher).toHaveBeenCalledTimes(2);
});

it('still enters via the network when the local art cache never opens',async()=>{
 vi.resetModules();
 vi.useFakeTimers();
 try{
  vi.stubGlobal('indexedDB',{open:()=>({})});
  const fetcher=vi.fn(async()=>new Response(Uint8Array.of(8,9)));
  vi.stubGlobal('fetch',fetcher);
  const isolated=await import('../../src/game/animation/packTransport');
  const job=isolated.loadPack('app/blocked.bin',2,'low');
  await vi.advanceTimersByTimeAsync(300);
  expect(fetcher).toHaveBeenCalledOnce();
  expect((await job)?.size).toBe(2);
 }finally{vi.useRealTimers();}
});

it('can reopen a matching art cache offline, but never paints bytes from a previous build',async()=>{
 vi.resetModules();
 const family='app/mage';
 const file=family+'-aaaaaaaabbbbbbbb.bin';
 const current={file,bytes:Uint8Array.from([8,9]).buffer};
 const get=vi.fn(()=>{
  const request={result:current,onsuccess:()=>{}};
  queueMicrotask(()=>request.onsuccess());
  return request;
 });
 vi.stubGlobal('indexedDB',{open:()=>{
  const request={result:{transaction:()=>({objectStore:()=>({get})})},onsuccess:()=>{}};
  queueMicrotask(()=>request.onsuccess());
  return request;
 }});
 const offline=vi.fn(async()=>{throw new Error('offline');});
 vi.stubGlobal('fetch',offline);
 const isolated=await import('../../src/game/animation/packTransport');
 expect((await isolated.loadPack(file,2))?.size).toBe(2);
 expect(offline).not.toHaveBeenCalled();
 expect(get).toHaveBeenCalledWith(family);
 expect(await isolated.loadPack(family+'-ccccccccdddddddd.bin',2)).toBeNull();
 expect(offline).toHaveBeenCalledOnce();
});
