import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {SURVEY_EDITION,SURVEY_ROOMS} from '../../src/data/expeditionSurvey';
import {HUNT_ROOM} from '../../src/data/returnHunts';
import {restoreCampaign} from '../../src/save/migrate';
import {SAVE_KEY} from '../../src/save/storage';

const [approach,landmark]=SURVEY_ROOMS;
const memory=()=>{const map=new Map<string,string>();return {
  getItem:(key:string)=>map.get(key)??null,setItem:(key:string,value:string)=>{map.set(key,value);},
};};

function accept(c:Campaign,id:string){
  const q=content.quests[id],town=content.towns[q.town];
  if(c.state.town!==town.id)expect(c.travelTown(town.id)).toBe(true);
  c.setTownPosition(town.peoplePositions[q.host].x-20,town.peoplePositions[q.host].y);
  expect(c.acceptQuest(id,q.host)).toBe(true);
}
function clear(c:Campaign,inspect=true){
  for(const foe of c.spawns())expect(c.recordKill(foe.id,foe.definition.id)).toBe(true);
  if(inspect)for(const object of c.currentRoom()?.objects??[]){
    expect(c.inspectObject(object.id,object)).toBe(true);
  }
  const escort=c.currentRoom()?.escort;
  if(escort)for(let i=0;i<130&&!c.state.run?.events.escorted;i++){
    c.advanceEscort(.1,(c.state.run?.escortX??escort.start)+30,escort.y,false);
  }
}
function walk(c:Campaign,keys:readonly string[]){
  for(const key of keys){
    if(c.currentRoom()?.key!==key)expect(c.enterRoom(key),key).toBe(true);
    clear(c);
  }
}
const expeditions=[
  {mission:'q1',dungeon:'rootcourt',into:['path'],out:['kiln','chief']},
  {mission:'bridge_keys',dungeon:'sevenbridge',into:['ford'],out:['cages','chief']},
  {mission:'q2',dungeon:'belltower',into:['market','script'],out:['choir','chief']},
  {mission:'bell_wax',dungeon:'waxarchive',into:['press'],out:['stack','chief']},
  {mission:'q3',dungeon:'tidalwell',into:['steps'],out:['sluice','mirror','chief']},
  {mission:'lantern_book',dungeon:'lastferry',into:['pier'],out:['tow','chief']},
  {mission:'q4',dungeon:'bonepass',into:['trench','ribs'],out:['camp','chief']},
  {mission:'q5',dungeon:'sunworks',into:['lift'],out:['crucible','chain','chief']},
  {mission:'gate_axle',dungeon:'axleworks',into:['valve'],out:['quench','chief']},
  {mission:'q6',dungeon:'hollowthrone',into:['namegate','court'],out:['axis','chief']},
  {mission:'last_signer',dungeon:'unsigned',into:['vestibule'],out:['record','chief']},
] as const;

it('opens a two-room investigation on the first departure in every act and each short contract, then rejoins the same quest route',()=>{
  const store=memory();let c=Campaign.newGame('swordsman','standard',store);
  for(const {mission,dungeon,into,out} of expeditions){
    const base=content.dungeons[dungeon],priorFirstItems=c.state.inventory[base.firstItem]??0;
    accept(c,mission);expect(c.enterDungeon(dungeon)).toBe(true);
    expect(c.state.run?.surveyEdition).toBe(SURVEY_EDITION);
    expect(c.currentDungeon()?.rooms.length).toBe(base.rooms.length+2);
    expect(c.currentDungeon()?.rooms.some(room=>room.key===HUNT_ROOM)).toBe(false);
    walk(c,into);
    const fork=c.currentRoom()!;
    expect(fork.exits).toEqual([out[0],approach]);
    expect(fork.exitHeights).toMatchObject({[out[0]]:449,[approach]:533});
    expect(c.doorOpen(out[0])).toBe(true);
    expect(c.enterRoom(approach)).toBe(true);
    expect(c.doorOpen(landmark)).toBe(false);
    clear(c);
    expect(c.enterRoom(landmark)).toBe(true);
    const room=c.currentRoom()!,evidence=room.objects![0];
    expect(room.sceneId).toBe('d_'+dungeon+'_survey_2');
    expect(new Set(c.spawns().map(foe=>foe.pack))).toEqual(new Set([0,1]));
    expect(c.inspectObject(evidence.id,evidence)).toBe(false);
    const first=c.spawns()[0];
    expect(c.recordKill(first.id)).toBe(true);
    const survivors=c.spawns().map(foe=>foe.id);
    c=Campaign.load(store)!;
    expect(c.spawns().map(foe=>foe.id)).toEqual(survivors);
    expect(c.recordKill(first.id)).toBe(false);
    clear(c,false);
    expect(c.doorOpen(out[0])).toBe(true);
    expect(c.inspectObject(evidence.id,{x:0,y:0})).toBe(false);
    expect(c.inspectObject(evidence.id,evidence)).toBe(true);
    expect(c.inspectObject(evidence.id,evidence)).toBe(false);
    expect(c.enterRoom(approach,undefined,true)).toBe(true);
    expect(c.enterRoom(landmark)).toBe(true);
    expect(c.spawns()).toEqual([]);
    expect(c.inspectObject(evidence.id,evidence)).toBe(false);
    walk(c,out);
    expect(c.state.run?.path).toEqual([...into,approach,landmark,...out]);
    expect(c.state.result).toMatchObject({reason:'victory',first:true,totalRooms:base.rooms.length+2});
    expect(c.state.inventory[base.firstItem]).toBe(priorFirstItems+1);
    c=Campaign.load(store)!;
    expect(c.state.result?.totalRooms).toBe(base.rooms.length+2);
    expect(c.returnTown()).toBe(true);
    expect(c.reportQuest(mission,content.quests[mission].host)).toBe(true);
    expect(c.reportQuest(mission,content.quests[mission].host)).toBe(false);
  }
});

it('preserves the original direct payout and grade, keeps pre-upgrade trips frozen, and allows an explicit survey replay',()=>{
  const store=memory(),c=Campaign.newGame('mage','standard',store),base=content.dungeons.rootcourt;
  accept(c,'q1');expect(c.enterDungeon(base.id,'standard','hunt')).toBe(false);
  expect(c.enterDungeon(base.id)).toBe(true);
  const preUpgrade=JSON.parse(store.getItem(SAVE_KEY)!);
  delete preUpgrade.run.surveyEdition;
  const legacy=new Campaign(restoreCampaign(preUpgrade,null)!,null);
  expect(legacy.currentDungeon()?.rooms.length).toBe(base.rooms.length);
  expect(legacy.currentRoom()?.exits).toEqual(['kiln']);
  for(const game of [c,legacy])walk(game,['path','kiln','chief']);
  const {reason,first,grade,xp,runes,sp,drops,bonusXP,bonusRunes}=legacy.state.result!;
  expect(c.state.result).toMatchObject({reason,first,grade,xp,runes,sp,drops,bonusXP,bonusRunes});
  expect(c.returnTown()).toBe(true);
  expect(c.enterDungeon(base.id,'standard','survey')).toBe(true);
  walk(c,['path',approach]);
  expect(c.enterRoom(landmark)).toBe(true);
  expect(c.finishRun('retreat')?.reason).toBe('retreat');
  expect(c.retryRun()).toBe(true);
  expect(c.currentRoom()?.key).toBe('path');
  expect(c.currentRoom()?.exits).toEqual(['kiln',approach]);
  expect(c.state.run?.visited).toEqual(['path']);
  expect(c.finishRun('retreat')?.reason).toBe('retreat');expect(c.returnTown()).toBe(true);
  expect(c.enterDungeon(base.id,'standard','hunt')).toBe(true);
  expect(c.currentRoom()?.exits).toEqual(['kiln',HUNT_ROOM]);
});
