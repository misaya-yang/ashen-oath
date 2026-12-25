import {describe,expect,it} from 'vitest';
import {frontier} from '../../src/data/frontiers';
import {GEAR_RULES,GEAR_SLOTS} from '../../src/data/gearConfig';
import {requestState,returnees,type Returnee} from '../../src/data/returnees';
import {returneeSpots} from '../../src/data/returneeSpots';
import {Campaign} from '../../src/domain/Campaign';
import {gearFromRun} from '../../src/domain/gear';
import {restoreCampaign} from '../../src/save/migrate';

const reload=(c:Campaign)=>new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
function approach(c:Campaign,p:Returnee){
  const {x,y}=returneeSpots[p.id];
  c.setTownPosition(x,y);
}
function refuseFromAfar(c:Campaign,p:Returnee){
  const {x,y}=returneeSpots[p.id];
  c.setTownPosition(x>500?x-300:x+300,y);
  const before=structuredClone(c.state);
  expect(c.meetReturnee(p.id)).toBe(false);
  expect(c.state).toEqual(before);
}
function clear(c:Campaign){
  const room=c.currentRoom()!;
  for(const s of c.spawns().sort((a,b)=>a.pack-b.pack)){
    expect(c.recordKill(s.id,s.definition.id),s.id).toBe(true);
  }
  for(const o of room.objects??[]){
    const untouched=!c.state.run!.events[o.id];
    expect(c.inspectObject(o.id,o)).toBe(untouched);
  }
  if(room.escort){
    const e=room.escort;
    for(let i=0;i<200&&!c.roomClear();i++)c.advanceEscort(.1,c.state.run!.escortX??e.start,e.y,false);
  }
  expect(c.roomClear(),room.key).toBe(true);
}
function until(c:Campaign,at:()=>boolean){
  for(let i=0;i<10&&!at();i++){
    clear(c);
    expect(c.enterRoom(c.currentRoom()!.exits[0])).toBe(true);
  }
  expect(at()).toBe(true);
}
function accept(p:Returnee){
  const c=Campaign.newGame('mage','standard',null);
  for(let i=1;i<=6;i++)c.state.quests['q'+i]='complete';
  expect(c.travelTown(p.town)).toBe(true);
  approach(c,p);
  expect(c.meetReturnee(p.id)).toBe(false);
  expect(c.enterDungeon(p.dungeon)).toBe(false);
  expect(c.enterDungeon(p.deep)).toBe(true);
  until(c,()=>!!c.currentRoom()?.chief);clear(c);
  expect(c.meetReturnee(p.id)).toBe(false);
  expect(c.returnTown()).toBe(true);
  expect(requestState(c.state,p)).toBe('waiting');
  expect(c.enterDungeon(p.dungeon)).toBe(false);
  refuseFromAfar(c,p);
  approach(c,p);
  expect(c.meetReturnee(p.id)).toBe(true);
  expect(c.meetReturnee(p.id)).toBe(false);
  const g=reload(c);
  expect(requestState(g.state,p)).toBe('sent');
  expect(g.canEnter(p.dungeon)).toBe(true);
  return g;
}
function fork(c:Campaign){
  until(c,()=>c.currentRoom()!.exits.includes('road'));
  clear(c);
}
function win(c:Campaign){
  until(c,()=>!!c.currentRoom()?.chief);
  const boss=c.spawns().find(s=>s.definition.boss)!;
  expect(boss.chief).toBe(true);
  expect(c.recordKill(boss.id,boss.definition.id)).toBe(true);
  expect(c.finishRun()).toBeNull();
  expect(gearFromRun(c.state.gear,c.state.run!.id)).toHaveLength(0);
  clear(c);
  expect(c.state.result?.reason).toBe('victory');
  // Only the level-up points are owed. A returnee cannot pay the story boss bonus.
  expect(c.state.result!.sp).toBe(c.state.level-c.state.run!.entryLevel);
  expect(c.state.result!.drops[frontier(c.state.run!.dungeon)!.salvage]).toBe(1);
  expect(c.state.defeated).toEqual([]);
  expect(c.chapterWitness()).toBeNull();
  const items=gearFromRun(c.state.gear,c.state.run!.id);
  expect(items).toHaveLength(1);
  return items[0];
}

describe('归来者委托',()=>{
  it.each(returnees)('$name 当面交接，正路补套、险路定向，二周目保留首次抉择与一次性谢礼',p=>{
    const c=accept(p),d=frontier(p.dungeon)!;
    const gear=c.state.gear!;
    const missing=GEAR_SLOTS.find(slot=>slot!==d.preferred)!;
    gear.items=GEAR_SLOTS.filter(slot=>slot!==missing).map(slot=>({
      id:'owned-'+slot,slot,setId:d.set,rarity:'epic',roll:.9,level:0,
    }));
    expect(c.enterDungeon(p.dungeon,'challenge')).toBe(true);
    expect(c.meetReturnee(p.id)).toBe(false);
    fork(c);
    const branch=c.state.run!.room;
    expect(c.enterRoom('risk')).toBe(true);
    expect(c.enterRoom(branch,undefined,true)).toBe(true);
    expect(c.enterRoom('road')).toBe(true);
    clear(c);
    expect(c.enterRoom(branch,undefined,true)).toBe(true);
    const x=reload(c);
    expect(x.enterRoom('risk')).toBe(false);
    expect(x.enterRoom('road')).toBe(true);
    const first=win(x);
    expect(first).toMatchObject({setId:d.set,slot:missing});
    expect(['epic','mythic']).toContain(first.rarity);
    expect(x.meetReturnee(p.id)).toBe(false);
    expect(x.returnTown()).toBe(true);
    const t=reload(x);
    expect(requestState(t.state,p)).toBe('ready');
    refuseFromAfar(t,p);
    approach(t,p);
    const before=t.state.gear!.materials.cores,shards=t.state.codexShards??0;
    expect(t.meetReturnee(p.id)).toBe(true);
    const g=reload(t);
    expect(g.meetReturnee(p.id)).toBe(false);
    expect(g.state.gear!.materials.cores).toBe(before+1);
    expect(g.state.codexShards).toBe(shards+3);
    expect(g.enterDungeon(p.dungeon,'challenge')).toBe(true);
    fork(g);
    expect(g.enterRoom('risk')).toBe(true);
    const second=win(g);
    expect(second).toMatchObject({setId:d.set,slot:d.preferred});
    expect(['epic','mythic']).toContain(second.rarity);
    expect(g.state.result?.first).toBe(false);
    expect(g.state.flags['returnee.first.'+p.id]).toBe('road');
    expect(g.state.clears[p.dungeon]).toBe(2);
    expect(g.returnTown()).toBe(true);
    expect(requestState(g.state,p)).toBe('done');
    approach(g,p);
    expect(g.meetReturnee(p.id)).toBe(false);
    expect(g.state.codexShards).toBe(shards+3);
  });

  it('失败不结案、异城不交付，核心满仓时保留报酬，空出一格后可交',()=>{
    const p=returnees[0],c=accept(p);
    expect(c.enterDungeon(p.dungeon,'explore')).toBe(true);
    fork(c);
    expect(c.enterRoom('risk')).toBe(true);
    clear(c);
    expect(c.finishRun('death')?.reason).toBe('death');
    expect(c.state.flags['returnee.first.'+p.id]).toBeUndefined();
    expect(c.retryRun()).toBe(true);
    fork(c);
    expect(c.enterRoom('risk')).toBe(true);
    const item=win(c);
    expect(['rare','epic','mythic']).toContain(item.rarity);
    expect(c.state.flags['returnee.first.'+p.id]).toBe('risk');
    expect(c.returnTown()).toBe(true);
    expect(c.travelTown(returnees.find(other=>other.town!==p.town)!.town)).toBe(true);
    approach(c,p);
    expect(c.meetReturnee(p.id)).toBe(false);
    expect(c.travelTown(p.town)).toBe(true);
    approach(c,p);
    c.state.gear!.materials.cores=GEAR_RULES.maxMaterials;
    expect(c.meetReturnee(p.id)).toBe(false);
    const g=reload(c);
    expect(requestState(g.state,p)).toBe('ready');
    g.state.gear!.materials.cores--;
    expect(g.meetReturnee(p.id)).toBe(true);
    expect(g.state.gear!.materials.cores).toBe(GEAR_RULES.maxMaterials);
  });

  it('途中读档按实际清过的房间恢复分路，不凭未完成的险路标记给定向奖励',()=>{
    const p=returnees[0],c=accept(p);
    expect(c.enterDungeon(p.dungeon,'standard')).toBe(true);
    fork(c);
    expect(c.enterRoom('road')).toBe(true);
    until(c,()=>!!c.currentRoom()?.chief);
    const partial=structuredClone(c.state);
    delete partial.run!.events.returnRoad;
    partial.run!.events.frontierRisk=true;
    const resumed=new Campaign(restoreCampaign(partial,null)!,null);
    expect(resumed.state.run!.events.returnRoad).toBe(true);
    expect(resumed.state.run!.events.frontierRisk).toBeUndefined();
    expect(resumed.spawns().find(s=>s.chief)!.definition.reinforcement).toBeUndefined();
    win(resumed);
    expect(resumed.state.flags['returnee.first.'+p.id]).toBe('road');
    expect(reload(resumed).state.result).toMatchObject({reason:'victory',first:true});
  });
});
