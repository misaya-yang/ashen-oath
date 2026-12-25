import {afterEach,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {createEntryGate} from '../../src/game/deferredEntry';
import {SAVE_KEY} from '../../src/save/storage';

const oldTown=readFileSync(new URL('../v2/fixtures/earned-native-unselected-ending.raw.json',import.meta.url),'utf8');
afterEach(()=>{vi.clearAllTimers();vi.useRealTimers();vi.unstubAllGlobals();});
async function title(raw?:string){
 vi.useFakeTimers();vi.resetModules();
 const data=new Map<string,string>(raw?[[SAVE_KEY,raw]]:[]),writes:string[]=[];
 vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,s:string)=>{data.set(k,s);writes.push(k);}});
 const {runtime}=await import('../../src/game/Runtime'),gate=createEntryGate();
 // Same hand-off as the real App: no renderer, no role fabricated by a test.
 runtime.attachScene('Title',gate.request);runtime.setScreen('title');
 let requests=0;const off=gate.subscribe(()=>requests++);
 return {data,writes,runtime,gate,requests:()=>requests,off};
}
it('retains a staged new slot until its exact destination acknowledges, not when the JS module arrives',async()=>{
 const {data,runtime:r,gate:g,requests}=await title();
 expect(g.started()).toBe(false);r.startPrologue('mage','standard',undefined,0);
 expect(g.peek()).toBe('Dungeon');expect(requests()).toBe(1);expect(data.get(SAVE_KEY)).toBeUndefined();
 g.request('Training');r.attachScene('Boot',()=>{});expect(r.getSnapshot().transfer?.scene).toBe('Dungeon');expect(g.arrive()).toBe('Dungeon');
 expect(g.started()).toBe(true);expect(g.peek()).toBeUndefined();expect(data.get(SAVE_KEY)).toBeUndefined();
 r.attachScene('Dungeon',()=>{});expect(JSON.parse(data.get(SAVE_KEY)!).classId).toBe('mage');expect(requests()).toBe(1);
});
it('keeps the old canonical slot and visible error intact on a stalled first battle; practice and slot switching do not allocate profile data',async()=>{
 const {data,runtime:r,gate:g,requests}=await title(oldTown);
 r.startTraining('mage',false);expect(g.peek()).toBe('Training');expect(requests()).toBe(1);
 r.transferFailure('Training','本地资源无法读取');r.attachScene('Training',()=>{});
 expect(r.getSnapshot().transfer?.error).toBe('本地资源无法读取');expect(data.get(SAVE_KEY)).toBe(oldTown);
 expect(data.has(SAVE_KEY+'_vault')).toBe(false);expect([...data.keys()]).toEqual([SAVE_KEY]);
});
it('uses the saved town on the first journey and subsequent real navigation does not reboot the renderer',async()=>{
 const {runtime:r,gate:g,data,requests,off}=await title(oldTown);
 r.continueJourney(0);expect(g.arrive()).toBe('Town');expect(data.get(SAVE_KEY)).toBe(oldTown);
 const visits:string[]=[];r.attachScene('Town',name=>visits.push(name));r.setScreen('play');r.openMap();expect(visits).toEqual(['WorldMap']);expect(requests()).toBe(1);off();
});
