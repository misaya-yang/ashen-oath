import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {runtime} from '../../src/game/Runtime';
import {SAVE_KEY,vaultStorage} from '../../src/save/storage';
import {Results} from '../../src/ui/Results';

function memory(){
  const values=new Map<string,string>();
  return {getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};
}

function resolveRoom(c:Campaign){
  const foes=c.spawns();
  expect(c.recordKills(foes.map(foe=>({uid:foe.id,definitionId:foe.definition.id})))).toBe(foes.length);
  for(const object of c.currentRoom()!.objects??[])expect(c.inspectObject(object.id,object)).toBe(true);
}

function clearDelve(c:Campaign,seconds:number,combo:number,damage:number){
  const rooms=c.currentDungeon()!.rooms;
  expect(rooms).toHaveLength(7);
  for(const [i,room] of rooms.entries()){
    expect(c.state.run?.room).toBe(room.key);
    c.updateMetrics(seconds/7,combo,damage/7);
    resolveRoom(c);
    if(i<rooms.length-1)expect(c.enterRoom(rooms[i+1].key)).toBe(true);
  }
  expect(c.state.result).toMatchObject({reason:'victory',visited:7,totalRooms:7});
  return c.state.result!;
}

const renderResult=()=>renderToStaticMarkup(createElement(Results,{view:runtime.getSnapshot()}));
afterEach(()=>{runtime.clearPanels();runtime.pause.clear();runtime.attachScene('Title',()=>{});runtime.setScreen('title');vi.unstubAllGlobals();});

describe('暮灯地窟个人纪录',()=>{
  it('真实结算展示成绩，重载后可从胜利页重开并保留奖励、刷新单项纪录',()=>{
    const store=memory(),slot=vaultStorage(store)!,queued:string[]=[];
    Campaign.newGame('swordsman','challenge',store);
    const story=store.getItem(SAVE_KEY);
    vi.stubGlobal('localStorage',store);
    const queue=(scene:string)=>queued.push(scene);
    runtime.attachScene('Title',queue);runtime.setScreen('title');
    runtime.startVault('mage','explore','elementalist');
    expect(queued.shift()).toBe('Dungeon');
    runtime.attachScene('Dungeon',queue);
    const c=runtime.campaign!,initialSeed=c.state.run!.delve!.seed;
    const first=clearDelve(c,90,19,160);
    expect(first).toMatchObject({first:true,bonusXP:150,grade:'A'});
    expect(Campaign.load(slot)!.state.vaultClearRecords).toEqual({elementalist:{explore:{
      runId:first.runId,best:{tenths:900,combo:19,damage:160},
    }}});
    const previous=store.getItem(SAVE_KEY+'_vault');
    expect(c.finishRun()).toBe(first);
    expect(store.getItem(SAVE_KEY+'_vault')).toBe(previous);

    runtime.attachScene('Title',queue);runtime.setScreen('title');runtime.continue(true);
    const resumed=runtime.campaign!,rewards=structuredClone({xp:resumed.state.xp,runes:resumed.state.runes,gear:resumed.state.gear,claims:resumed.state.claims});
    expect(renderResult()).toContain('承受伤害不超过 144');
    expect(renderResult()).toContain('再闯地窟');
    expect(renderResult()).toContain('元素魔导士');
    runtime.retry();
    expect(queued).toEqual(['Results']);
    expect(store.getItem(SAVE_KEY+'_vault')).toBe(previous);
    runtime.attachScene(queued.shift()!,queue);
    runtime.retry();
    expect(queued).toEqual(['Dungeon']);
    expect(resumed.state).toMatchObject({...rewards,route:'dungeon',result:null,run:{room:'vault-1',difficulty:'explore',earned:{xp:0,runes:0,sp:0,drops:{}}}});
    expect(resumed.state.run!.delve!.seed).not.toBe(initialSeed);
    expect(resumed.state.run!.id).not.toBe(first.runId);
    runtime.attachScene(queued.shift()!,queue);

    const next=clearDelve(resumed,84,16,0);
    expect(next).toMatchObject({first:false,bonusXP:90,grade:'S'});
    expect(resumed.state.clears['gloam-vault']).toBe(2);
    expect(resumed.state.vaultClearRecords?.elementalist?.explore).toEqual({
      runId:next.runId,best:{tenths:840,combo:19,damage:0},previousBest:{tenths:900,combo:19,damage:160},
    });
    runtime.route();
    expect(queued).toEqual(['Results']);
    expect(renderResult()).toContain('破纪录 · 快 6.0 秒');
    expect(renderResult()).toContain('本局少 3 连击');
    expect(renderResult()).toContain('破纪录 · 少受 160 伤害');
    expect(renderResult()).toContain('在 1:21.4 内通关');
    expect(store.getItem(SAVE_KEY)).toBe(story);
  });

  it('标题重新出战继承同槽战绩，按职业和难度独立更新，其他模式和败退不入账',()=>{
    const store=memory(),slot=vaultStorage(store)!;
    const c=Campaign.newVaultGame('mage','standard',slot,'elementalist')!;
    clearDelve(c,70,26,12);
    const explored=Campaign.newVaultGame('mage','explore',slot,'elementalist')!;
    expect(explored.state.run).toMatchObject({room:'vault-1',earned:{xp:0,runes:0,sp:0,drops:{}}});
    expect(explored.state.level).toBe(1);
    expect(explored.state.gear).toBeUndefined();
    expect(explored.state.claims).toEqual({});
    clearDelve(explored,79,30,7);
    const next=Campaign.newVaultGame('swordsman','standard',slot,'assassin')!;
    clearDelve(next,61,46,9);
    const best=structuredClone(next.state.vaultClearRecords);
    expect(best).toMatchObject({elementalist:{standard:{best:{tenths:700}},explore:{best:{tenths:790}}},assassin:{standard:{best:{combo:46}}}});
    expect(next.retryRun()).toBe(true);
    expect(next.finishRun('death')?.reason).toBe('death');
    expect(next.returnTown()).toBe(true);
    expect(next.enterDelve('daily')).toBe(true);
    expect(clearDelve(next,55,50,0).delveScore).toBeGreaterThan(0);
    expect(next.returnTown()).toBe(true);
    expect(next.enterDelve('endless')).toBe(true);
    resolveRoom(next);
    expect(next.finishRun('retreat')?.reason).toBe('retreat');
    const loaded=Campaign.load(slot)!;
    expect(loaded.state.delveRecords).toMatchObject({endlessBest:1,daily:{seconds:expect.any(Number)}});
    expect(loaded.state.vaultClearRecords).toEqual(best);
    expect(store.getItem(SAVE_KEY)).toBeNull();
  });

  it('旧存档只可从真实可重开的胜利结算找回成绩，读取幂等且不写档',()=>{
    const storage=memory(),c=Campaign.newGame('swordsman','challenge',storage);
    expect(c.enterDelve('dungeon')).toBe(true);
    clearDelve(c,61.23,22,4);
    const old=JSON.parse(storage.getItem(SAVE_KEY)!);
    delete old.vaultClearRecords;
    const legacy=JSON.stringify(old);
    storage.setItem(SAVE_KEY,legacy);
    const expected={swordsman:{challenge:{runId:old.run.id,best:{tenths:612,combo:22,damage:4}}}};
    expect(Campaign.load(storage)!.state.vaultClearRecords).toEqual(expected);
    expect(Campaign.load(storage)!.state.vaultClearRecords).toEqual(expected);
    expect(storage.getItem(SAVE_KEY)).toBe(legacy);
    old.result.reason='retreat';
    storage.setItem(SAVE_KEY,JSON.stringify(old));
    expect(Campaign.load(storage)!.state.vaultClearRecords).toBeUndefined();
  });
});
