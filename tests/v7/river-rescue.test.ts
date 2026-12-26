import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {RIVER_FIELD_EDITION,RIVER_STOPS,riverFieldClaim,riverHomecoming,riverRecord,riverRescueCleared,type RiverReply} from '../../src/domain/riverWatch';
import {riverGift,riverForging,riverRoomKey,riverTideLow} from '../../src/data/riverRescue';
import {dayOff} from '../../src/data/riverMorning';
import {riverEpilogue} from '../../src/data/riverEpilogue';
import {content} from '../../src/data/content';
import {riverScene} from '../../src/data/riverScript';
import {restoreCampaign} from '../../src/save/migrate';
import {SAVE_KEY} from '../../src/save/storage';

function memory(raw?:string){
  const rows=new Map<string,string>();if(raw)rows.set(SAVE_KEY,raw);
  return {getItem:(k:string)=>rows.get(k)??null,setItem:(k:string,v:string)=>{rows.set(k,v);}};
}
const directions=[
 {town:'sanctuary',host:'keeper',approach:['kiln'],after:['chief']},
 {town:'greyharbor',host:'scribe',approach:[],after:['script','choir','chief']},
 {town:'moonquay',host:'pilot',approach:['sluice'],after:['mirror','chief']},
 {town:'frostwatch',host:'standard',approach:['ribs','camp'],after:['chief']},
 {town:'frostwatch',host:'standard',approach:['crucible','chain'],after:['chief']},
 {town:'sanctuary',host:'keeper',approach:['court','axis'],after:['chief']}
];
function clear(c:Campaign){
  const enemies=c.spawns().sort((a,b)=>a.pack-b.pack);
  expect(c.recordKills(enemies.map(e=>({uid:e.id,definitionId:e.definition.id})))).toBe(enemies.length);
}
function walk(c:Campaign,keys:string[]){
  for(const key of keys){
    clear(c);
    for(const o of c.currentRoom()!.objects??[])if(!o.optional&&!c.state.run!.events[o.id])expect(c.inspectObject(o.id,o)).toBe(true);
    expect(c.enterRoom(key)).toBe(true);
  }
}
function moveEscort(c:Campaign){
  const e=c.currentRoom()!.escort;if(!e)return;
  expect(c.advanceEscort(.1,5,390,false)).toBe(false);
  expect(c.advanceEscort(.1,c.currentEscortX()??e.start,e.y,true)).toBe(false);
  for(let n=0;n<110&&!c.currentEscortDone();n++)c.advanceEscort(.1,c.currentEscortX()??e.start,e.y,false);
  expect(c.currentEscortDone()).toBe(true);
}
function operateRoom(c:Campaign,i:number,final:boolean){
  const r=c.currentRoom()!,f=c.riverObjective()!;
  const one=r.objects![0],two=r.objects!.at(-1)!,third=r.objects!.find(o=>o.id.endsWith('-3'));
  expect(f.index).toBe(i);
  expect(c.doorOpen(r.exits[0])).toBe(false);
  expect(c.inspectObject(one.id)).toBe(false);
  expect(c.inspectObject(one.id,{x:NaN,y:one.y})).toBe(false);
  expect(c.inspectObject(one.id,{x:one.x-300,y:one.y})).toBe(false);
  expect(c.inspectObject(two.id,two)).toBe(false);
  expect(c.inspectObject(one.id,one)).toBe(true);
  expect(c.inspectObject(two.id,two)).toBe(false); // enemies still present
  const alive=c.spawns();expect(alive.some(s=>s.definition.id.startsWith('river_'))).toBe(true);
  if(i===5&&final)expect(alive.some(s=>s.definition.id==='river_last_warden')).toBe(true);
  clear(c);
  if(r.escort)expect(c.inspectObject(two.id,two)).toBe(false);
  moveEscort(c);
  if(third){
    expect(c.inspectObject(two.id,two)).toBe(false);
    c.updateMetrics(13,0);expect(c.inspectObject(third.id,third)).toBe(false);
    expect(c.inspectObject(one.id,one)).toBe(true);expect(c.inspectObject(third.id,third)).toBe(true);
  }
  if(i===4&&final){
    while(riverTideLow(c.state.run!.seconds))c.updateMetrics(.25,0);
    expect(c.inspectObject(two.id,two)).toBe(false);
    while(!riverTideLow(c.state.run!.seconds))c.updateMetrics(.25,0);
  }
  const before=c.state.run!.earned.xp;
  expect(c.inspectObject(two.id,two)).toBe(true);
  expect(c.inspectObject(two.id,two)).toBe(false);
  expect(c.roomClear()).toBe(true);
  if(final){expect(c.state.run!.earned.xp).toBe(before+45+i*24);expect(c.state.inventory[riverGift(i)]).toBe(1);}
}
describe('第二百人 · 现场救援',()=>{
  it('extends the complete roster without displacing an old boss or signed relic',()=>{
    const foeIds=['river_reed_hound','river_false_caller','river_wick_thief','river_rope_cutter','river_bellows_jailer','river_reverse_keeper','river_last_warden'];
    const giftIds=['ferry_token','ferry_knot','ferry_bowl','ferry_sling','ferry_mould','ferry_pass'];
    const bodies=Object.values(content.enemies);
    expect(bodies).toHaveLength(47);
    expect(new Set(bodies.map(e=>e.id)).size).toBe(bodies.length);
    expect(bodies.filter(e=>!e.boss)).toHaveLength(41);
    expect(new Set(Object.keys(content.bosses))).toEqual(new Set(RIVER_STOPS.map(s=>s.boss)));
    expect(bodies.filter(e=>e.id.startsWith('river_')).map(e=>e.id).sort()).toEqual([...foeIds].sort());
    const attacks=new Set<string>();
    for(const id of foeIds){
      const e=content.enemies[id];
      expect(e.boss).toBe(false);expect(['grunt','ranged','elite']).toContain(e.tier);
      expect(e.moves.length).toBeGreaterThanOrEqual(2);
      for(const m of e.moves){expect(attacks.has(m.id)).toBe(false);attacks.add(m.id);}
    }
    const catalog=Object.values(content.items),signed=catalog.filter(d=>d.relic);
    expect(new Set(catalog.map(it=>it.id)).size).toBe(catalog.length);expect(signed).toHaveLength(29);
    const expanded=signed.filter(d=>d.id.startsWith('ferry_'));
    expect(expanded.map(d=>d.id).sort()).toEqual([...giftIds].sort());
    expect(new Set(signed.map(d=>d.relic!.name)).size).toBe(29);
    expect(RIVER_STOPS.map((_,i)=>riverGift(i))).toEqual(giftIds);
    expect(catalog.filter(d=>d.id.startsWith('ferry_')&&d.kind==='key').map(d=>d.id).sort())
      .toEqual([riverForging('answer'),riverForging('divert')].sort());
  });
  for(const reply of ['answer','divert'] as const)it('plays all six '+reply+' routes before the original six bosses and restores mid-rescue',()=>{
    const db=memory();let c=Campaign.newGame('swordsman','standard',db);
    for(const [i,stop] of RIVER_STOPS.entries()){
      const d=directions[i],q='q'+(i+1);
      expect(c.travelTown(d.town)).toBe(true);
      const p=c.currentTown().peoplePositions[d.host];c.setTownPosition(p.x,p.y);
      expect(c.acceptQuest(q,d.host)).toBe(true);expect(c.enterDungeon(stop.dungeon)).toBe(true);
      walk(c,d.approach);clear(c);
      expect(c.enterRiverRescue(i)).toBe(false);expect(c.answerRiver(i,reply)).toBe(true);
      expect(c.riverRescueStatus(i)).toBe('promised');expect(c.state.inventory[riverGift(i)]).toBeUndefined();
      const bell=c.currentRoom()!.key,mainRun=c.state.run!.id;
      expect(c.enterRiverRescue(i)).toBe(true);expect(c.state.run!.id).toBe(mainRun);
      expect(c.currentRoom()!.key).toBe(riverRoomKey(i,'approach'));
      operateRoom(c,i,false);
      expect(c.enterRoom(riverRoomKey(i,'landing'))).toBe(true);
      c=Campaign.load(db)!;expect(c.currentRoom()?.key).toBe(riverRoomKey(i,'landing'));
      if(i===5)expect(c.state.run!.events.escorted).toBeFalsy(); // original main-road escort not paid
      expect(riverRescueCleared(c.state,i)).toBe(false);
      operateRoom(c,i,true);
      expect(c.state.route).toBe('dungeon');expect(c.missionStatus(q)).toBe('active');
      expect(c.state.defeated).not.toContain(stop.boss);
      expect(c.riverRescueStatus(i)).toBe('rescued');expect(c.enterRoom(bell)).toBe(true);
      expect(c.enterRiverRescue(i)).toBe(false);expect(c.riverObjective()).toBeUndefined();
      expect(content.items[riverGift(i)].kind).toBe('talisman');
      walk(c,d.after);clear(c);expect(c.state.result?.reason).toBe('victory');
      expect(c.returnTown()).toBe(true);c.setTownPosition(p.x,p.y);expect(c.reportQuest(q,d.host)).toBe(true);
    }
    expect(c.state.inventory[riverForging(reply)]).toBe(1);
    expect(c.state.gear?.items.filter(e=>e.storyId?.startsWith('ferry_')).length).toBe(6);
    expect(c.equipItem(riverGift(5))).toBe(true);expect(c.state.gear?.equipped.charm).toBe('story:'+riverGift(5));
    expect(c.state.defeated).toEqual(RIVER_STOPS.map(v=>v.boss));
    expect(c.chooseEnding('rekindle')).toBe(true);expect(dayOff(c.state)).toBeDefined();
    expect(Campaign.load(db)!.state.claims[riverFieldClaim(5)]).toBe(true);
  });
  it('death preserves an instruction but pays no reward, then the same bell allows a real retry',()=>{
    const db=memory();let c=Campaign.newGame('swordsman','standard',db);
    c.acceptQuest('q1','keeper');c.enterDungeon('rootcourt');walk(c,['kiln']);clear(c);c.answerRiver(0,'divert');
    expect(c.enterRiverRescue(0)).toBe(true);expect(c.finishRun('death')?.reason).toBe('death');
    expect(c.state.inventory[riverGift(0)]).toBeUndefined();c=Campaign.load(db)!;
    expect(c.retryRun()).toBe(true);walk(c,['kiln']);clear(c);expect(c.enterRiverRescue(0)).toBe(true);
    operateRoom(c,0,false);expect(c.enterRoom(riverRoomKey(0,'landing'))).toBe(true);operateRoom(c,0,true);
  });
  it('replies from postgame town can never mint a reunion, a forged result, or a reward',()=>{
    const db=memory(readFileSync(new URL('../v2/fixtures/cxrp-mage-native-ending.raw.json',import.meta.url),'utf8'));
    const c=Campaign.load(db)!;for(let i=0;i<6;i++)expect(c.answerRiver(i,'answer')).toBe(true);
    expect(c.enterRiverRescue(5)).toBe(false);
    expect(c.state.ending).toBe('break');expect(dayOff(c.state)).toBeUndefined();
    expect(riverEpilogue(c.state)?.text).toContain(RIVER_STOPS[0].location);
    expect(riverScene(c.state,5)!.beats.at(-1)!.text).not.toContain('二百。');
    const r=restoreCampaign(c.state,null)!;expect(riverHomecoming(r)).toBe(false);
    const old=structuredClone(c.state);delete old.flags[RIVER_FIELD_EDITION];
    const legacy=restoreCampaign(old,null)!;expect(legacy.ending).toBe('break');expect(dayOff(legacy)).toBeDefined();
    expect(legacy.claims[riverFieldClaim(5)]).toBeUndefined();expect(riverRecord(legacy,5)?.reply).toBe('answer');
  });
});
