import {afterEach,expect,it,vi} from 'vitest';
import {SAVE_KEY} from '../../src/save/storage';

async function enterPrologue(){
  vi.resetModules();
  const {runtime}=await import('../../src/game/Runtime');
  const {Campaign}=await import('../../src/domain/Campaign');
  const values=new Map<string,string>();
  const store={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,v:string)=>{values.set(key,v);}};
  vi.stubGlobal('localStorage',store);
  Campaign.newGame('mage','challenge',store);
  const original=store.getItem(SAVE_KEY);
  expect(original).toBeTruthy();
  const queue:string[]=[];
  runtime.attachScene('Title',key=>queue.push(key));
  runtime.setScreen('title');
  vi.useFakeTimers();
  runtime.startPrologue('swordsman','explore');
  expect(queue).toEqual(['Dungeon']);
  return {runtime,store,original};
}
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});

it('序章分批加载超过 20 秒，进场后才落盘，迟到的超时不再打断战斗',async()=>{
  const {runtime,store,original}=await enterPrologue();
  vi.advanceTimersByTime(15_000);
  runtime.transferProgress('Dungeon',.4);
  vi.advanceTimersByTime(15_000);
  runtime.transferActivity('Dungeon');
  vi.advanceTimersByTime(15_000);
  expect(store.getItem(SAVE_KEY)).toBe(original);
  runtime.attachScene('Dungeon',()=>{});
  vi.advanceTimersByTime(25_000);
  expect(runtime.paused).toBe(false);
  expect(runtime.getSnapshot().transfer).toBeUndefined();
  expect(JSON.parse(store.getItem(SAVE_KEY)!)).toMatchObject({classId:'swordsman',run:{room:'ambush'}});
});

it('停止下载后仍会超时，其他场景的进度与迟到的入场通知不能覆盖旧档',async()=>{
  const {runtime,store,original}=await enterPrologue();
  runtime.transferProgress('Dungeon',.1);
  vi.advanceTimersByTime(12_000);
  runtime.transferProgress('Town',.8);
  runtime.transferActivity('Town');
  vi.advanceTimersByTime(8_001);
  runtime.transferProgress('Dungeon',1);
  runtime.attachScene('Dungeon',()=>{});
  expect(runtime.getSnapshot().transfer?.error).toContain('超时');
  expect(runtime.sceneName).toBe('Title');
  expect(store.getItem(SAVE_KEY)).toBe(original);
});
