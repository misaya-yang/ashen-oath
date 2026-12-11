import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content,type DungeonDefinition} from '../../src/data/content';
import {restoreCampaign} from '../../src/save/migrate';
import {HUNT_CACHE,HUNT_ROOM,huntClaim} from '../../src/data/returnHunts';
import {SAVE_KEY} from '../../src/save/storage';

const routes=[
  ['rootcourt',['path','kiln','chief'],'path',108],
  ['belltower',['market','script','choir','chief'],'script',177],
  ['tidalwell',['steps','sluice','mirror','chief'],'steps',467],
  ['bonepass',['trench','ribs','camp','chief'],'ribs',400],
  ['sunworks',['lift','crucible','chain','chief'],'lift',825],
  ['hollowthrone',['namegate','court','axis','chief'],'court',605],
] as const;
const memory=()=>{const raw=new Map<string,string>();return {getItem:(id:string)=>raw.get(id)??null,setItem:(id:string,v:string)=>{raw.set(id,v);}};};
function fight(c:Campaign){for(const e of c.spawns())expect(c.recordKill(e.id,e.definition.id)).toBe(true);}
function normal(c:Campaign,path:readonly string[]){
  expect(c.currentRoom()?.key).toBe(path[0]);fight(c);
  for(const key of path.slice(1)){expect(c.enterRoom(key)).toBe(true);fight(c);}
  expect(c.state.result?.reason).toBe('victory');
}
function atHost(c:Campaign,d:DungeonDefinition){
  if(c.state.town!==d.town)expect(c.travelTown(d.town)).toBe(true);
  const q=content.quests[d.mission],p=content.towns[d.town].peoplePositions[q.host];c.setTownPosition(p.x-25,p.y);
  expect(c.acceptQuest(q.id,q.host)).toBe(true);
}
function atFork(c:Campaign,path:readonly string[],from:string){
  for(const [i,key] of path.entries()){
    if(i)expect(c.enterRoom(key)).toBe(true);
    fight(c);if(key===from)return;
  }
  throw new Error('Gate not reached: '+from);
}

it('all six first clears unlock optional hunts; originals, story claims, grades and first drops remain independent',()=>{
  const store=memory();let c=Campaign.newGame('swordsman','standard',store);
  for(const [id,path,gate,maxXP] of routes){
    const d=content.dungeons[id],q=content.quests[d.mission];
    atHost(c,d);expect(c.enterDungeon(id)).toBe(true);
    expect(c.currentDungeon()!.rooms.map(r=>r.key)).not.toContain(HUNT_ROOM);
    normal(c,path);
    const firstGrade=c.state.result!.grade;
    expect(c.state.result?.first).toBe(true);expect(c.returnTown()).toBe(true);
    expect(c.reportQuest(q.id,q.host)).toBe(true);

    // Every original forward door and optional objective survives. Opting out gets
    // the same grade and rewards as following the original route on a vanilla save.
    const gearCount=c.state.inventory[d.firstItem];
    expect(c.enterDungeon(id)).toBe(true);
    const expanded=c.currentDungeon()!;
    expect(expanded.rooms).toHaveLength(d.rooms.length+1);
    for(const r of d.rooms){
      const live=expanded.rooms.find(v=>v.key===r.key)!;
      expect(live.exits.filter(k=>k!==HUNT_ROOM)).toEqual(r.exits);
      expect(live.exits.length).toBeLessThanOrEqual(2);expect(live.objects).toEqual(r.objects);
    }
    expect(c.inspectObject(HUNT_CACHE,{x:970,y:478})).toBe(false);
    normal(c,path);expect(c.state.result?.grade).toBe(firstGrade);
    expect(c.state.result?.first).toBe(false);expect(c.state.inventory[d.firstItem]).toBe(gearCount);
    expect(c.state.claims[huntClaim(id)]).toBeUndefined();expect(c.returnTown()).toBe(true);
    for(const amount of [2,1]){
      expect(c.enterDungeon(id)).toBe(true);
      atFork(c,path,gate);expect(c.doorOpen(HUNT_ROOM)).toBe(true);
      expect(c.enterRoom(HUNT_ROOM)).toBe(true);
      const room=c.currentRoom()!,o=room.objects![0],spawns=c.spawns();
      expect(spawns.every(e=>e.wave&&e.x>230&&e.y>=332&&e.y<=566)).toBe(true);
      expect(c.inspectObject(HUNT_CACHE,o)).toBe(false);
      expect(c.doorOpen('chief')).toBe(false);
      expect(c.recordKill(spawns.at(-1)!.id)).toBe(false);
      const xpBefore=c.state.run!.earned.xp;
      expect(c.recordKill(spawns[0].id)).toBe(true);
      const left=c.spawns().map(e=>e.id);c.save();c=Campaign.load(store)!;
      expect(c.currentRoom()!.key).toBe(HUNT_ROOM);expect(c.spawns().map(e=>e.id)).toEqual(left);
      fight(c);expect(c.state.run!.earned.xp-xpBefore).toBeLessThanOrEqual(maxXP);
      // Chest is optional, not a boss-key. It does require being there, clearing
      // waves, finite coordinates, and pressing interact before credit is written.
      expect(c.doorOpen('chief')).toBe(true);expect(c.inspectObject(HUNT_CACHE,{x:0,y:0})).toBe(false);
      expect(c.inspectObject(HUNT_CACHE,{x:NaN,y:o.y})).toBe(false);expect(c.inspectObject(HUNT_CACHE)).toBe(false);
      const items=c.state.inventory[d.salvage]??0;
      expect(c.inspectObject(HUNT_CACHE,o)).toBe(true);expect(c.inspectObject(HUNT_CACHE,o)).toBe(false);
      expect(c.state.inventory[d.salvage]-items).toBe(amount);
      c.save();c=Campaign.load(store)!;
      expect(c.state.claims[huntClaim(id)]).toBe(true);expect(c.inspectObject(HUNT_CACHE,o)).toBe(false);
      expect(c.enterRoom(gate,undefined,true)).toBe(true);expect(c.enterRoom(HUNT_ROOM)).toBe(true);
      expect(c.spawns()).toHaveLength(0);expect(c.inspectObject(HUNT_CACHE,o)).toBe(false);
      expect(c.enterRoom('chief')).toBe(true);fight(c);
      expect(c.state.result).toMatchObject({reason:'victory',first:false,grade:'S',totalRooms:d.rooms.length+1});
      c.save();c=Campaign.load(store)!;
      expect(c.state.result?.totalRooms).toBe(d.rooms.length+1);
      expect(c.state.inventory[d.firstItem]).toBe(gearCount);expect(c.state.quests[q.id]).toBe('complete');
      expect(c.returnTown()).toBe(true);
    }
  }
  expect(Object.keys(c.state.claims).filter(k=>k.startsWith('return-hunt:'))).toHaveLength(6);
});

it('in-flight pre-upgrade replay saves keep their old graph even if the chapter was cleared; forged edition or unearned route is rejected',()=>{
  const store=memory(),c=Campaign.newGame('mage','standard',store),d=content.dungeons.rootcourt;
  atHost(c,d);expect(c.enterDungeon(d.id)).toBe(true);normal(c,routes[0][1]);expect(c.returnTown()).toBe(true);
  expect(c.enterDungeon(d.id)).toBe(true);
  const raw=JSON.parse(store.getItem(SAVE_KEY)!);
  delete raw.run.returnHuntEdition;
  for(const ed of [undefined,2,'1']){
    const old=structuredClone(raw);if(ed!==undefined)old.run.returnHuntEdition=ed;
    const restored=new Campaign(restoreCampaign(old,null)!,null);
    expect(restored.currentRoom()?.key).toBe('path');expect(restored.currentRoom()?.exits).toEqual(['kiln']);
    expect(restored.currentDungeon()?.rooms).toHaveLength(4);
  }
  const forged=structuredClone(raw);forged.run.returnHuntEdition=1;forged.run.room=HUNT_ROOM;
  delete forged.clears.rootcourt;delete forged.claims['first:rootcourt'];
  expect(restoreCampaign(forged,null)?.run).toBeNull();
});

it('no side contract, daily run or first visit masquerades as a repeat hunt',()=>{
  const c=Campaign.create('mage','standard',null),d=content.dungeons.rootcourt;
  atHost(c,d);expect(c.enterDungeon(d.id)).toBe(true);normal(c,routes[0][1]);expect(c.returnTown()).toBe(true);
  expect(c.reportQuest(d.mission,content.quests[d.mission].host)).toBe(true);
  atHost(c,content.dungeons.sevenbridge);expect(c.enterDungeon('sevenbridge')).toBe(true);
  expect(c.currentDungeon()!.rooms.some(r=>r.key===HUNT_ROOM)).toBe(false);
  expect(c.finishRun('retreat')?.reason).toBe('retreat');expect(c.returnTown()).toBe(true);
  expect(c.enterDelve('daily')).toBe(true);expect(c.state.run?.returnHuntEdition).toBeUndefined();
  expect(c.currentDungeon()!.rooms.some(r=>r.key===HUNT_ROOM)).toBe(false);
});

it('the cache is a real opt-out and a shortcut victory never fabricates the missing rescue',()=>{
  const store=memory(),c=Campaign.newGame('swordsman','standard',store),d=content.dungeons.rootcourt;
  atHost(c,d);expect(c.enterDungeon(d.id)).toBe(true);normal(c,routes[0][1]);
  expect(c.seventhLampHome()).toBe(false);expect(c.returnTown()).toBe(true);
  expect(c.enterDungeon(d.id)).toBe(true);fight(c);expect(c.enterRoom(HUNT_ROOM)).toBe(true);fight(c);
  expect(c.enterRoom('chief')).toBe(true);fight(c);
  expect(c.state.result?.reason).toBe('victory');expect(c.state.claims[huntClaim(d.id)]).toBeUndefined();
  expect(c.seventhLampHome()).toBe(false);
  expect(c.returnTown()).toBe(true);expect(c.enterDungeon(d.id)).toBe(true);fight(c);
  expect(c.enterRoom('kiln')).toBe(true);fight(c);expect(c.enterRoom('hollow')).toBe(true);
  expect(c.currentRoom()!.objects!.map(o=>o.id)).toContain('seventh_lamp_rescue');
});
