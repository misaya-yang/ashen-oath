import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {hybridOutfit} from '../../src/domain/hybridOutfit';
import type {GearItem,GearState} from '../../src/domain/gear';
import {SAVE_KEY} from '../../src/save/storage';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {CombatEvent} from '../../src/shared/types';

function legacyStore(){
  const raw=readFileSync(new URL('../../design/playtest/v6/M7/independent/legacy/capacity-80-plus-20.json',import.meta.url),'utf8');
  const m=new Map([[SAVE_KEY,raw]]);
  return {getItem:(key:string)=>m.get(key)??null,setItem:(key:string,v:string)=>{m.set(key,v);}};
}

function piece(setId:'hearth'|'astral',slot:GearItem['slot'],level=0):GearItem{
  return {id:setId+'-'+slot+'-'+level,setId,slot,level,rarity:'epic',roll:.8};
}
it('武器为副套唯一可用位置，择优不能让主套高分武器挤掉它',()=>{
  const gear:GearState={version:1,materials:{iron:0,dust:0,cores:0},equipped:{weapon:'hearth-weapon-8'},
    items:[piece('hearth','weapon',8),piece('astral','weapon'),piece('hearth','coat'),
      piece('hearth','greaves'),piece('hearth','boots'),piece('hearth','boots',3),piece('astral','charm')]};
  const ask={lead:'hearth',echo:'astral'} as const;
  const fit=hybridOutfit(gear,'swordsman',ask)!;
  expect(fit.equipped).toEqual({weapon:'astral-weapon-0',coat:'hearth-coat-0',greaves:'hearth-greaves-0',
    boots:'hearth-boots-3',charm:'astral-charm-0'});
  const c=Campaign.newGame('swordsman','standard',null);c.state.gear=gear;
  expect(c.wearHybrid('astral','hearth')).toBe(false);
  expect(c.wearHybrid('hearth','hearth')).toBe(false);
  expect(c.state.gear.equipped).toEqual({weapon:'hearth-weapon-8'});
  expect(c.wearHybrid('hearth','astral')).toBe(true);
  expect(c.getLoadout().setCounts).toMatchObject({hearth:3,astral:2});
  expect(c.state.gear.equipped).toEqual(fit.equipped);
  expect(c.wearHybrid('hearth','astral')).toBe(false);
});

it('旧 80 件档里双向穿戴后保存战装，进图禁换，重载持有同一批实物',()=>{
  const store=legacyStore();
  const c=Campaign.load(store)!;
  const wallet=structuredClone(c.state.gear!.materials),bag=c.state.gear!.items.map(i=>i.id);
  expect(c.wearHybrid('vigil','astral')).toBe(true);
  const worn={...c.state.gear!.equipped};expect(c.saveOutfit('I')).toBe(true);
  expect(c.wearHybrid('astral','vigil')).toBe(true);
  expect(c.getLoadout().setCounts).toMatchObject({astral:3,vigil:2});
  expect(c.changeOutfit('I')).toBe(true);
  expect(c.enterDungeon('rootcourt','standard')).toBe(true);
  expect(c.wearHybrid('astral','vigil')).toBe(false);
  const replay=Campaign.load(store)!;
  expect(replay.getLoadout().setCounts).toMatchObject({vigil:3,astral:2});
  expect(replay.state.gear!.equipped).toEqual(worn);
  expect(replay.state.gear!.materials).toEqual(wallet);
  expect(replay.state.gear!.items.map(i=>i.id)).toEqual(bag);
});

it('守钟追星 · 真实远征招架后在飞行中保存，重开后星矢只命中一次',()=>{
  const store=legacyStore(),c=Campaign.load(store)!;
  expect(c.wearHybrid('vigil','astral')).toBe(true);
  expect(c.enterDungeon('rootcourt','standard')).toBe(true);
  const battle=(d:Campaign)=>new CombatSystem({player:d.getLoadout(),difficulty:'standard',seed:d.state.runCounter+17,
    width:d.currentRoom()!.width??1280,waves:d.currentRoom()!.waves,roomTactic:d.currentRoomTactic(),
    spawn:{x:176,y:445},...d.roomBattle()});
  const fight=battle(c),io=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
  try{
    for(let n=0;n<900&&!fight.snapshot.projectiles.some(p=>p.kind==='star-arrow');n++){
      const p=fight.player;
      const distance=(enemy:typeof p)=>Math.hypot(enemy.x-p.x,(enemy.y-p.y)*1.7);
      const foe=fight.enemies.filter(e=>!e.dead).sort((a,b)=>distance(a)-distance(b))[0];
      const dx=foe.x-p.x,dy=foe.y-p.y;
      io.setKey('KeyD',dx>54||dx>10&&p.dir===-1);io.setKey('KeyA',dx< -54||dx< -10&&p.dir===1);
      io.setKey('KeyS',dy>5);io.setKey('KeyW',dy< -5);
      io.setKey('KeyK',n%31===0);
      fight.update(1/60,io.sample());events.push(...fight.drainEvents());
    }
    expect(events.some(e=>e.type==='parry')).toBe(true);
    expect(fight.snapshot.projectiles.filter(p=>p.kind==='star-arrow')).toHaveLength(1);
    expect(c.saveCheckpoint(fight.checkpoint())).toBe(true);
  }finally{io.dispose();fight.dispose();}
  const saved=store.getItem(SAVE_KEY),next=Campaign.load(store)!;
  expect(store.getItem(SAVE_KEY)).toEqual(saved);
  const after=battle(next),fresh=new InputController(new EventTarget() as Window);
  try{
    after.restore(next.checkpoint()!);
    expect(after.snapshot.projectiles.some(p=>p.kind==='star-arrow')).toBe(true);
    for(let i=0;i<70;i++)after.update(1/60,fresh.sample());
    const replay=after.drainEvents();
    expect(replay.filter(e=>e.type==='hit'&&e.moveId==='set-astral-bolt')).toHaveLength(1);
    expect(replay.some(e=>e.phase==='resonance')).toBe(false);
    expect(after.checkpoint().resonance).toBeUndefined();
    expect(after.player.cooldowns['set-hybrid']).toBeGreaterThan(2);
  }finally{after.dispose();fresh.dispose();}
});
