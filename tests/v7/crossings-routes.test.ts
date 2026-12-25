import {describe,expect,it} from 'vitest';
import {crossings,type Crossing} from '../../src/data/crossings';
import type {BossDefinition} from '../../src/data/content';
import {biomeHazardForRegion} from '../../src/data/v7ArenaMechanics';
import {Campaign} from '../../src/domain/Campaign';
import {gearFromRun} from '../../src/domain/gear';
import {restoreCampaign} from '../../src/save/migrate';
import {frontierScene} from '../../src/game/animation/frontierScenery';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT} from '../../src/shared/types';

function reload(c:Campaign){
  const state=restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!;
  expect(state.route).toBe('dungeon');
  expect(state.run?.room).toBe(c.state.run!.room);
  return new Campaign(state,null);
}

function depart(site:Crossing){
  const c=Campaign.newGame('mage','challenge',null);
  for(let i=1;i<site.chapter;i++)c.state.quests['q'+i]='complete';
  expect(c.travelTown(site.town)).toBe(true);
  // A completed quest alone cannot unlock this destination on an old save.
  c.state.quests[site.mission]='complete';
  expect(c.enterDungeon(site.id)).toBe(false);
  c.state.clears[site.parent]=1;
  expect(c.enterDungeon(site.id)).toBe(true);
  return c;
}

function clearArea(c:Campaign){
  const r=c.currentRoom()!;
  for(const o of r.objects??[])expect(c.inspectObject(o.id,o)).toBe(false);
  const mob=c.spawns().sort((a,b)=>a.pack-b.pack);
  expect(mob.length).toBeGreaterThanOrEqual(r.chief?1:4);
  for(const spawn of mob)expect(c.recordKill(spawn.id,spawn.definition.id)).toBe(true);
  expect(c.recordKill(mob[0].id)).toBe(false);
  for(const o of r.objects??[]){
    expect(c.roomClear()).toBe(false);
    expect(c.inspectObject(o.id,{x:o.x-300,y:o.y})).toBe(false);
    expect(c.inspectObject(o.id,o)).toBe(true);
    expect(c.inspectObject(o.id,o)).toBe(false);
  }
  if(r.escort){
    expect(c.roomClear()).toBe(false);
    expect(c.advanceEscort(.1,r.escort.start,r.escort.y,true)).toBe(false);
    for(let n=0;n<120&&!c.roomClear();n++)
      c.advanceEscort(.1,c.state.run!.escortX??r.escort.start,r.escort.y,false);
  }
  expect(c.roomClear()).toBe(true);
}

function checkSecondRoom(c:Campaign,site:Crossing){
  const battle=c.roomBattle();
  const sim=new CombatSystem({...battle,player:c.getLoadout(),width:c.currentRoom()!.width!,
    difficulty:'challenge',spawn:{x:176,y:445},biomeHazard:biomeHazardForRegion(c.currentDungeon()!.region)});
  try{
    for(let n=0;n<480&&!sim.snapshot.biomeTell;n++)sim.update(1/60,EMPTY_INPUT);
    expect(sim.snapshot.biomeTell?.crossing).toBe(site.slug);
    expect(sim.snapshot.biomeTell?.phase).not.toBe('spent');
  }finally{sim.dispose();}
}

function takeRoute(site:Crossing,choice:'risk'|'road'){
  let c=depart(site);
  const path=new Set<string>(),skies=new Set<string>();
  while(!c.currentRoom()!.chief){
    const room=c.currentRoom()!;
    expect(path.has(room.key)).toBe(false);
    path.add(room.key);
    if(path.size===2)checkSecondRoom(c,site);
    const sky=frontierScene(room.sceneId)?.sky;
    expect(sky).toBeTruthy();
    skies.add(sky!);
    expect(c.finishRun('victory')).toBeNull();
    clearArea(c);
    if(room.exits.length===2){
      const other=choice==='road'?'risk':'road';
      // Look through the other door, turn around before clearing its guard,
      // then commit to this path by doing the work and returning to the fork.
      expect(c.enterRoom(other)).toBe(true);
      expect(c.enterRoom(room.key,undefined,true)).toBe(true);
      c=reload(c);
      expect(c.enterRoom(choice)).toBe(true);
      clearArea(c);
      expect(c.enterRoom(room.key,undefined,true)).toBe(true);
      c=reload(c);
      expect(c.enterRoom(other)).toBe(false);
      expect(c.enterRoom(choice)).toBe(true);
      expect(c.roomClear()).toBe(true);
      path.add(choice);
    }
    expect(c.enterRoom(c.currentRoom()!.exits[0])).toBe(true);
    c=reload(c);
  }
  expect(path.size).toBeGreaterThanOrEqual(5);
  expect(skies.size).toBeGreaterThanOrEqual(3);
  const court=frontierScene(c.currentRoom()!.sceneId);
  expect(court?.horizon).toBeGreaterThan(0);
  expect(skies.has(court!.sky)).toBe(false);
  const battle=c.roomBattle();
  expect(battle.enemies).toHaveLength(1);
  expect(battle.enemies[0].definition.boss).toBe(true);
  expect(battle.crossingSlug).toBeUndefined();
  expect(c.finishRun('victory')).toBeNull();
  clearArea(c);
  const receipt=c.finishRun('victory')!;
  const drops=gearFromRun(c.state.gear,receipt.runId);
  expect(drops).toHaveLength(1);
  expect(['epic','mythic']).toContain(drops[0].rarity);
  if(choice==='risk')expect(drops[0].slot).toBe(site.preferred);
  c.finishRun('victory');
  expect(c.state.clears[site.id]).toBe(1);
  expect(c.state.huntSeals??0).toBe(choice==='risk'?1:0);
  const boss:BossDefinition=battle.enemies[0].definition;
  return {path,answers:boss.counter,court:court!.sky};
}

describe('六地炉印支线',()=>{
  it.each(crossings)('$name · 折返不重复领，岔路会改变守将破解法',site=>{
    const upper=takeRoute(site,'road'),lower=takeRoute(site,'risk');
    expect(upper.answers).toBeTruthy();
    expect(lower.answers).toBeTruthy();
    expect(upper.answers).not.toEqual(lower.answers);
    expect(new Set([...upper.path,...lower.path])).toHaveLength(site.rooms.length-1);
    expect(upper.court).toBe(lower.court);
  });
});
