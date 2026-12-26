import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {riverCount,riverRecord,type RiverReply} from '../../src/domain/riverWatch';
import {LEGACY_KEY,SAVE_KEY} from '../../src/save/storage';

function memory(seed?:string,key=SAVE_KEY){
  const rows=new Map<string,string>();
  if(seed)rows.set(key,seed);
  return {
    writes:0,
    getItem:(id:string)=>rows.get(id)??null,
    setItem(id:string,value:string){rows.set(id,value);this.writes++;}
  };
}
function ending(){
  return memory(readFileSync(new URL('../v2/fixtures/cxrp-mage-native-ending.raw.json',import.meta.url),'utf8'));
}
function clear(c:Campaign,blast=false){
  const enemies=c.spawns().sort((a,b)=>a.pack-b.pack);
  expect(c.recordKills(enemies.map(e=>({uid:e.id,definitionId:e.definition.id})),blast)).toBe(enemies.length);
}
function walk(c:Campaign,...rooms:string[]){
  for(const room of rooms){
    clear(c);
    expect(c.enterRoom(room)).toBe(true);
  }
}

describe('第二百人 · 渡铃',()=>{
  it('lets the player answer at each cleared main-story room, independently of the six quest receipts',()=>{
    const store=memory();
    let c=Campaign.newGame('swordsman','standard',store);
    const chapters=[
      ['sanctuary','keeper','rootcourt',['kiln'],['chief']],
      ['greyharbor','scribe','belltower',[],['script','choir','chief']],
      ['moonquay','pilot','tidalwell',['sluice'],['mirror','chief']],
      ['frostwatch','standard','bonepass',['ribs','camp'],['chief']],
      ['frostwatch','standard','sunworks',['crucible','chain'],['chief']],
      ['sanctuary','keeper','hollowthrone',['court','axis'],['chief']],
    ] as const;
    for(const [i,[town,host,dungeon,approach,after]] of chapters.entries()){
      const q='q'+(i+1);
      expect(c.travelTown(town)).toBe(true);
      const p=c.currentTown().peoplePositions[host];
      c.setTownPosition(p.x,p.y);
      expect(c.acceptQuest(q,host)).toBe(true);
      expect(c.enterDungeon(dungeon)).toBe(true);
      walk(c,...approach);
      expect(c.nextRiverStop()).toBeUndefined();
      expect(c.answerRiver(i,'answer')).toBe(false);
      clear(c,true);
      expect(c.answerRiver(i,'answer')).toBe(false);
      c.resolveLastBlast();
      expect(c.nextRiverStop()).toBe(i);
      const before=structuredClone(c.state),writes=store.writes;
      expect(c.answerRiver(i+1,'divert')).toBe(false);
      expect(c.answerRiver(i,'bogus' as RiverReply)).toBe(false);
      expect(c.answerRiver(i,'answer')).toBe(true);
      expect(c.answerRiver(i,'divert')).toBe(false);
      expect(c.nextRiverStop()).toBeUndefined();
      expect(store.writes).toBe(writes+1);
      expect(c.state).toEqual({...before,flags:c.state.flags,revision:before.revision+1});
      c=Campaign.load(store)!;
      expect(c.answerRiver(i,'divert')).toBe(false);
      expect(riverRecord(c.state,i)).toEqual({reply:'answer',path:'swordsman'});
      expect(c.missionStatus(q)).toBe('active');
      walk(c,...after);
      clear(c);
      expect(c.state.result?.reason).toBe('victory');
      expect(c.returnTown()).toBe(true);
      expect(c.missionStatus(q)).toBe('ready');
      expect(c.reportQuest(q,host)).toBe(true);
      expect(c.reportQuest(q,host)).toBe(false);
    }
    expect(riverCount(c.state)).toBe(6);
    expect(c.nextRiverStop()).toBeUndefined();
    expect(c.chooseEnding('rekindle')).toBe(true);
  });

  it('catches up missed crossings at one bell but never plays ahead of the current map, even after an ending',()=>{
    const store=ending();
    let c=Campaign.load(store)!;
    expect(c.enterDungeon('tidalwell')).toBe(true);
    clear(c);
    expect(c.nextRiverStop()).toBeUndefined();
    expect(c.enterRoom('sluice')).toBe(true);
    clear(c);
    expect(c.answerRiver(2,'divert')).toBe(false);
    expect(c.answerRiver(0,'divert')).toBe(true);
    c=Campaign.load(store)!;
    expect(c.nextRiverStop()).toBe(1);
    expect(c.answerRiver(1,'answer')).toBe(true);
    expect(c.answerRiver(2,'answer')).toBe(true);
    expect(c.nextRiverStop()).toBeUndefined();
    expect(c.answerRiver(3,'divert')).toBe(false);
    c.finishRun('retreat');
    expect(c.nextRiverStop()).toBeUndefined();
    expect(c.answerRiver(3,'answer')).toBe(false);
    expect(c.returnTown()).toBe(true);
    expect(c.nextRiverStop()).toBe(3);
    expect(c.state.ending).toBe('break');
  });

  it('lets an untouched completed save revisit all six in town without reissuing rewards or changing its ending',()=>{
    const store=ending(),c=Campaign.load(store)!;
    expect(store.writes).toBe(0);
    const before=structuredClone(c.state);
    for(let i=0;i<6;i++)expect(c.answerRiver(i,'divert')).toBe(true);
    expect(c.state).toEqual({...before,flags:c.state.flags,revision:before.revision+6});
    const cold=Campaign.load(store)!;
    expect(riverCount(cold.state)).toBe(6);
    expect(cold.state.ending).toBe('break');
    expect(cold.chooseEnding('rekindle')).toBe(false);
    const saved=store.getItem(SAVE_KEY);
    for(const i of [-1,0,1,2,3,4,5,6,NaN])expect(cold.answerRiver(i,'answer')).toBe(false);
    expect(store.getItem(SAVE_KEY)).toBe(saved);
  });

  it('freezes who answered and which oath they knew, including a missing oath and a later change of profession',()=>{
    const store=memory(readFileSync(new URL('../v2/fixtures/earned-native-unselected-ending.raw.json',import.meta.url),'utf8'));
    const c=Campaign.load(store)!;
    expect(c.answerRiver(0,'answer')).toBe(true);
    expect(c.switchProfession('guardian')).toBe(true);
    expect(c.answerRiver(1,'divert')).toBe(true);
    expect(c.resolveV7Oath('act1_lamp','shelter')).toBe(true);
    expect(c.resolveV7Oath('act2_bell','post_names')).toBe(true);
    expect(c.answerRiver(2,'answer')).toBe(true);
    expect(c.switchClass('mage')).toBe(true);
    for(const i of [3,4,5])expect(c.answerRiver(i,'divert')).toBe(true);
    const cold=Campaign.load(store)!;
    expect(riverCount(cold.state)).toBe(6);
    expect(riverRecord(cold.state,0)).toEqual({reply:'answer',path:'swordsman'});
    expect(riverRecord(cold.state,1)).toEqual({reply:'divert',path:'guardian'});
    expect(riverRecord(cold.state,2)).toEqual({reply:'answer',path:'guardian',oath:'post_names'});
    expect(riverRecord(cold.state,5)).toEqual({reply:'divert',path:'mage'});
    expect(cold.chooseEnding('break')).toBe(true);
  });

  it('requires consecutive defeated bosses, preserving a v1 decision and ignoring unrelated or damaged evidence',()=>{
    const original=JSON.stringify({version:1,classId:'mage',defeated:['rootwarden','tidalwidow'],flags:{
      chronicle_third_wick:'cloth','river.belltower':'divert/toString','river.tidalwell':'answer/priest/post_names'
    }});
    const store=memory(original,LEGACY_KEY),c=Campaign.load(store)!;
    expect(riverRecord(c.state,2)).toBeUndefined();
    expect(c.answerRiver(0,'answer')).toBe(true);
    expect(c.nextRiverStop()).toBeUndefined();
    expect(c.answerRiver(1,'divert')).toBe(false);
    c.state.defeated.push('bellsaint');
    expect(c.answerRiver(1,'divert')).toBe(true);
    const cold=Campaign.load(store)!;
    expect(cold.nextRiverStop()).toBe(2);
    expect(riverRecord(cold.state,1)).toEqual({reply:'divert',path:'mage',oath:'open_road'});
    expect(store.getItem(LEGACY_KEY)).toBe(original);
  });

  it('leaves prologue, delve and results read-only and does not unlock a missed room on retreat',()=>{
    const c=Campaign.newPrologueGame('swordsman','standard',null);
    clear(c);
    expect(c.answerRiver(0,'answer')).toBe(false);
    expect(c.completePrologueRescue()).toBe(true);
    expect(c.enterDungeon('rootcourt')).toBe(true);
    walk(c,'kiln');
    clear(c);
    expect(c.nextRiverStop()).toBe(0);
    expect(c.finishRun('retreat')?.reason).toBe('retreat');
    expect(c.answerRiver(0,'divert')).toBe(false);
    expect(c.returnTown()).toBe(true);
    expect(c.nextRiverStop()).toBeUndefined();
    const done=Campaign.load(ending())!;
    expect(done.enterDelve('dungeon','standard')).toBe(true);
    clear(done);
    expect(done.answerRiver(0,'answer')).toBe(false);
  });
});
