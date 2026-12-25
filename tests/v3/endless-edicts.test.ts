import {realDoorReceipt} from '../v6/support/door-receipt';
import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {activeEdict,isEdictWave,pendingEdict} from '../../src/data/delveEdicts';
import {getDailyDelve,newDelve} from '../../src/data/delves';
import {boonOffers,chosenBoons,draftedBoons,edictGift} from '../../src/data/vaultBoons';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {SAVE_KEY,vaultStorage,type SaveStorage} from '../../src/save/storage';
import type {CombatEvent,EnemySpawn} from '../../src/shared/types';

function memory():SaveStorage{
  const data=new Map<string,string>();
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
}
const kill=(c:Campaign,spawns:EnemySpawn[])=>c.recordKills(spawns.map(s=>({uid:s.id,definitionId:s.definition.id})));
const clear=(c:Campaign)=>{const targets=c.spawns();expect(kill(c,targets)).toBe(targets.length);};
const advance=(c:Campaign,n:number)=>{expect(c.enterRoom('wave-'+n,realDoorReceipt(c))).toBe(true);};
function atElite(store:SaveStorage,elementalist=false){
  const c=Campaign.newGame('swordsman','explore',store);
  if(elementalist)expect(c.switchProfession('elementalist')).toBe(true);
  expect(c.enterDelve('endless')).toBe(true);clear(c);advance(c,2);clear(c);advance(c,3);
  const all=c.spawns(),elite=all.filter(s=>s.definition.elite),others=all.filter(s=>!s.definition.elite);
  expect(elite).toHaveLength(1);expect(others.length).toBeGreaterThan(3);
  return {c,elite,others};
}

describe('无尽精英夺契',()=>{
  it.each(['strike','watch'] as const)('按实际时序达成 %s；存读档、错门和重复击杀不会改签；仅下一波生效',side=>{
    const store=memory(),{c,elite,others}=atElite(store);const base=c.state.run!.earned;
    expect(c.recordKill(elite[0].id,'not-this-enemy')).toBe(false);
    expect(pendingEdict(c.state.run!)).toBeUndefined();
    if(side==='watch')expect(kill(c,others)).toBe(others.length);
    expect(kill(c,elite)).toBe(1);
    expect(kill(c,elite)).toBe(0);
    expect(pendingEdict(c.state.run!)).toBe(side);
    expect(activeEdict(c.state.run!)).toBeUndefined();
    expect(c.enterRoom('wave-99')).toBe(false);
    if(side==='strike')expect(c.enterRoom('wave-4')).toBe(false);
    const resume=Campaign.load(store)!;
    expect(pendingEdict(resume.state.run!)).toBe(side);
    clear(resume);
    expect(resume.state.run!.earned.xp).toBeGreaterThanOrEqual(base.xp);
    // The permanent draft remains a choice; whichever it is, the loan must be distinct.
    const draft=boonOffers(resume.state.run!);expect(resume.chooseBoon(draft[0])).toBe(true);
    advance(resume,4);
    const wave=Campaign.load(store)!,run=wave.state.run!,permanent=draftedBoons(run);
    expect(pendingEdict(run)).toBeUndefined();expect(activeEdict(run)).toBe(side);
    expect(chosenBoons(run)).toEqual([...permanent,edictGift(side,permanent)]);
    expect(new Set(chosenBoons(run)).size).toBe(2);
    expect(wave.enterRoom('wave-5')).toBe(false);expect(chosenBoons(run)).toHaveLength(2);
    clear(wave);advance(wave,5);
    const expired=Campaign.load(store)!.state.run!;
    expect(activeEdict(expired)).toBeUndefined();expect(chosenBoons(expired)).toEqual(permanent);
    expect(Object.keys(expired.events).filter(k=>k.startsWith('vault.edict.'))).toEqual([]);
  });

  it.each(['middle','first-in-tie','last-in-tie','last-beat-tie','all'] as const)('%s 不靠数组先后领奖，仍能完波、进门',order=>{
    const {c,elite,others}=atElite(memory());
    if(order==='middle'){kill(c,others.slice(0,1));kill(c,elite);kill(c,others.slice(1));}
    else if(order==='last-beat-tie'){kill(c,others.slice(1));kill(c,[others[0],...elite]);}
    else if(order==='all'){kill(c,[...elite,...others]);}
    else{kill(c,order==='first-in-tie'?[...elite,others[0]]:[others[0],...elite]);kill(c,others.slice(1));}
    expect(pendingEdict(c.state.run!)).toBe('missed');
    expect(c.state.delveRecords?.endlessBest).toBe(3);advance(c,4);
    expect(chosenBoons(c.state.run)).toEqual([]);expect(c.spawns().length).toBeGreaterThan(0);
  });

  it('第4波收到的寒径实际响应闪避；第5波同一输入不产出寒径',()=>{
    const {c,elite,others}=atElite(memory());kill(c,others);kill(c,elite);advance(c,4);
    function dodge(){
      const sim=new CombatSystem({player:c.getLoadout(),boons:chosenBoons(c.state.run),width:1574,spawn:{x:176,y:445},difficulty:'explore',enemies:c.spawns()});
      const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
      try{
        input.setKey('ShiftLeft',true);input.setKey('ShiftLeft',false);
        for(let i=0;i<12;i++){sim.update(1/60,input.sample());events.push(...sim.drainEvents());}
        expect(events.some(e=>e.type==='action'&&e.phase==='start'&&e.kind==='defense')).toBe(true);
        return events.filter(e=>e.type==='zone'&&e.moveId==='boon-rime').length;
      }finally{sim.dispose();input.dispose();}
    }
    expect(dodge()).toBe(1);clear(c);advance(c,5);expect(dodge()).toBe(0);
  });

  it('第9波先斩借来的陨星会随真实重击命中第10波首领',()=>{
    const {c}=atElite(memory(),true);
    for(let n=4;n<=9;n++){clear(c);advance(c,n);}
    const group=c.spawns();kill(c,group.filter(s=>s.definition.elite));kill(c,group.filter(s=>!s.definition.elite));
    advance(c,10);expect(activeEdict(c.state.run!)).toBe('strike');
    const targets=c.spawns(),near=targets[0];
    expect(near.definition.boss).toBe(true);
    const sim=new CombatSystem({player:c.getLoadout(),boons:chosenBoons(c.state.run),width:1574,
      spawn:{x:near.x-80,y:near.y},difficulty:'explore',enemies:targets});
    const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
    try{
      input.setKey('KeyG',true);input.setKey('KeyG',false);
      for(let i=0;i<162;i++){sim.update(1/60,input.sample());events.push(...sim.drainEvents());}
      expect(events.some(e=>e.type==='zone'&&e.moveId==='boon-star')).toBe(true);
      expect(events.some(e=>e.type==='hit'&&e.moveId==='boon-star'&&(e.amount??0)>0)).toBe(true);
    }finally{sim.dispose();input.dispose();}
  });

  it('契约收获不是经济奖励，未进门就撤离/重试也不能带出；独立槽不写故事档',()=>{
    const store=memory();Campaign.newGame('mage','challenge',store);
    const storyBefore=store.getItem(SAVE_KEY),isolated=vaultStorage(store)!;
    const {c,elite,others}=atElite(isolated);kill(c,elite);kill(c,others);
    const another=atElite(memory());kill(another.c,another.others);kill(another.c,another.elite);
    expect(c.state.run!.earned).toEqual(another.c.state.run!.earned);
    expect(c.state.runes).toBe(another.c.state.runes);expect(c.state.xp).toBe(another.c.state.xp);
    expect(c.finishRun('retreat')?.bonusXP).toBe(0);expect(c.retryRun()).toBe(true);
    expect(c.state.run!.room).toBe('wave-1');expect(chosenBoons(c.state.run)).toEqual([]);
    expect(store.getItem(SAVE_KEY)).toBe(storyBefore);expect(store.getItem(SAVE_KEY+'_vault')).toBeTruthy();
  });

  it('旧无尽存档不改变战斗合约；首领波优先；每日牌面和原难度/种子不受影响',()=>{
    const store=memory();atElite(store);
    const save=JSON.parse(store.getItem(SAVE_KEY)!);delete save.run.delve.edict;store.setItem(SAVE_KEY,JSON.stringify(save));
    const old=Campaign.load(store)!,unit=old.spawns().find(s=>s.definition.elite)!;kill(old,[unit]);clear(old);
    expect(pendingEdict(old.state.run!)).toBeUndefined();advance(old,4);expect(chosenBoons(old.state.run)).toEqual([]);
    const run=newDelve('endless',1);if(run.mode!=='endless')throw Error('mode');
    expect(Array.from({length:16},(_,i)=>i+1).filter(wave=>isEdictWave({...run,wave}))).toEqual([3,6,9,12]);
    const daily=getDailyDelve('2026-12-11');
    expect(daily).toMatchObject({seed:107895101,boss:'vault-beast',affixes:[{id:'rust'},{id:'vigil'}],
      layout:['combat','elite','combat','combat','elite','treasure','boss']});
    expect(newDelve('daily',1,daily.date)).toEqual(newDelve('daily',99,daily.date));
    expect(isEdictWave(newDelve('daily',1,daily.date))).toBe(false);
    expect(isEdictWave(newDelve('dungeon',1))).toBe(false);
  });
});
