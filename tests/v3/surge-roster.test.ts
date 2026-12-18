import {expect,it} from 'vitest';
import {delveDungeon,deployDelve,isDelveReserveId,newDelve,readDelve,type DelveRun} from '../../src/data/delves';
import {Campaign} from '../../src/domain/Campaign';
import {laneDistance} from '../../src/game/combat/groundGeometry';
import {restoreCampaign} from '../../src/save/migrate';

function rooms(run:DelveRun){
  const dungeon=delveDungeon(run,'sanctuary');
  return dungeon.rooms.map(room=>deployDelve(run,dungeon,room));
}

function versions(run:DelveRun){
  return {older:{...run,roster:2 as const},current:run};
}

function activeCounts(spawns:ReturnType<typeof deployDelve>){
  return Array.from(new Set(spawns.map(foe=>foe.pack))).map(pack=>spawns.filter(foe=>foe.pack===pack).length);
}

it('new Vault squads are in reach at entry, have separated silhouettes, and retain each old reward-bearing enemy',()=>{
  const {older,current}=versions(newDelve('dungeon',1));
  const before=rooms(older),after=rooms(current);
  expect(rooms({...current,roster:4}).map(activeCounts)).toEqual([[8,9],[8,10],[],[9,10],[],[8,10],[1]]);
  expect(after.map(activeCounts)).toEqual([[10,12],[10,13],[],[12,13],[],[10,13],[1]]);
  const entrance=after[0].filter(foe=>foe.pack===0);
  expect(new Set(entrance.map(foe=>foe.definition.kind))).toEqual(new Set(['melee','charger','shield','ranged','caster']));
  expect(after[6]).toEqual(before[6]);
  for(const [index,group] of after.entries()){
    expect(new Set(group.map(foe=>foe.id)).size).toBe(group.length);
    expect(group.filter(foe=>!isDelveReserveId(foe.id)).map(({id,pack,definition})=>({id,pack,definition})).sort(byId))
      .toEqual(before[index].map(({id,pack,definition})=>({id,pack,definition})).sort(byId));
    for(const [slot,foe] of group.entries()){
      if(foe.chief)continue;
      expect(foe.x).toBeGreaterThan(300);
      expect(foe.x).toBeLessThan(880);
      expect(foe.y).toBeGreaterThan(366);
      expect(foe.y).toBeLessThan(530);
      for(const next of group.slice(slot+1).filter(next=>next.pack===foe.pack)){
        expect(laneDistance(foe,next)).toBeGreaterThan(40);
      }
    }
  }
});

function byId(a:{id:string},b:{id:string}){
  return a.id.localeCompare(b.id);
}

it('old unmarked and roster-2 saves still reopen the original opening formation',()=>{
  const legacy=readDelve({mode:'dungeon',seed:3308167789,wave:1})!;
  const roster2=readDelve({...legacy,roster:2})!;
  const expected=[
    ['vault-1/mob0','vault-marauder',0,670,406],
    ['vault-1/mob1','vault-sentinel',0,807,492],
    ['vault-1/mob2','vault-marksman',0,944,447],
    ['vault-1/mob3','vault-acolyte',1,670,492],
    ['vault-1/mob4','vault-hound',1,807,447],
    ['vault-1/mob5','vault-marauder',1,944,516],
    ['vault-1/mob6','vault-sentinel',1,1081,381],
  ];
  for(const run of [legacy,roster2]){
    expect(rooms(run)[0].map(foe=>[foe.id,foe.definition.id,foe.pack,foe.x,foe.y])).toEqual(expected);
  }
});

it('daily squads match on the same day and endless starts crowded while keeping the third-wave elite and fifth-wave boss',()=>{
  const a=newDelve('daily',1,'2026-12-10'),b=newDelve('daily',80,'2026-12-10');
  expect(rooms(a)).toEqual(rooms(b));
  expect(activeCounts(rooms({...a,roster:4})[0])).toEqual([8,9]);
  expect(activeCounts(rooms(a)[0])).toEqual([10,12]);
  const start=newDelve('endless',1);
  if(start.mode!=='endless')throw new Error('Expected an endless expedition');
  const waves=[1,2,3,4,5,6,7,8,9,10].map(wave=>rooms({...start,wave})[0]);
  const legacy=[1,2,3,4,5,6,7,8,9,10].map(wave=>rooms({...start,wave,roster:4})[0]);
  expect(legacy.map(wave=>wave.length)).toEqual([8,9,10,11,1,11,11,11,11,1]);
  expect(waves.map(wave=>wave.length)).toEqual([10,12,13,14,1,14,14,14,14,1]);
  expect(waves[2].filter(foe=>foe.definition.elite).map(foe=>foe.definition.affixes?.length)).toEqual([2]);
  expect(waves[4]).toMatchObject([{chief:true,definition:{boss:true}}]);
});

it('reserve kills survive restore and still gate the next wave, while level and loot payouts match the old squad',()=>{
  const profile=Campaign.newGame('swordsman','challenge',null);
  expect(profile.enterDelve('dungeon')).toBe(true);
  const saved=structuredClone(profile.state);
  const old=structuredClone(saved);
  old.run!.delve!.roster=2;
  const classic=new Campaign(restoreCampaign(old,null)!,null);
  const expanded=new Campaign(restoreCampaign(saved,null)!,null);
  const reserve=expanded.spawns().find(foe=>isDelveReserveId(foe.id))!;
  const nextWave=expanded.spawns().find(foe=>foe.pack===1)!;
  expect(reserve.pack).toBe(0);
  expect(expanded.recordKill(nextWave.id)).toBe(false);
  expect(expanded.recordKill(reserve.id,reserve.definition.id)).toBe(true);
  expect(expanded.state.run?.earned).toMatchObject({xp:0,runes:0});
  const restored=new Campaign(restoreCampaign(expanded.state,null)!,null);
  expect(restored.spawns()).toEqual(expanded.spawns());
  expect(restored.recordKill(reserve.id)).toBe(false);
  for(const campaign of [classic,restored]){
    for(const foe of campaign.spawns())expect(campaign.recordKill(foe.id,foe.definition.id)).toBe(true);
    expect(campaign.roomClear()).toBe(true);
  }
  expect(restored.state.run?.earned).toEqual(classic.state.run?.earned);
  const compareGear=(campaign:Campaign)=>{
    const gear=campaign.state.gear;
    return {...gear,items:gear?.items.slice().sort(byId)};
  };
  expect(compareGear(restored)).toEqual(compareGear(classic));
  expect(restored.state.level).toBe(classic.state.level);
  expect(restored.state.runes).toBe(classic.state.runes);
});
