import {describe,expect,it} from 'vitest';
import {pendingTownStoryScene} from '../../src/data/v7Narrative';
import {Campaign} from '../../src/domain/Campaign';
import {SAVE_KEY} from '../../src/save/storage';

function memory(){
  let raw:string|null=null;
  return {
    getItem:(key:string)=>key===SAVE_KEY?raw:null,
    setItem:(key:string,value:string)=>{if(key===SAVE_KEY)raw=value;}
  };
}

describe('六域编年史与五幕现场誓约',()=>{
  it('keeps a journal answer made before the first fight without skipping the return scene on reload',()=>{
    const store=memory(),fresh=Campaign.newGame('swordsman','standard',store);
    expect(fresh.resolveChronicle('third_wick','cloth')).toBe(true);
    const c=Campaign.load(store)!;
    expect(c.state.v7Oaths).toBeUndefined();
    expect(c.resolveChronicle('third_wick','oil')).toBe(false);
    expect(c.acceptQuest('q1','keeper')).toBe(true);
    expect(c.enterDungeon('rootcourt')).toBe(true);
    for(const next of ['kiln','chief',null]){
      for(const enemy of c.spawns())expect(c.recordKill(enemy.id)).toBe(true);
      if(next)expect(c.enterRoom(next)).toBe(true);
    }
    expect(c.returnTown()).toBe(true);
    const before=pendingTownStoryScene(c.state);
    expect(before?.id).toBe('town_act1_lamp');
    const reloaded=Campaign.load(store)!;
    expect(pendingTownStoryScene(reloaded.state)).toEqual(before);
    expect(reloaded.resolveV7Oath('act1_lamp','shelter')).toBe(true);
    const signed=Campaign.load(store)!;
    expect(signed.state.v7Oaths?.act1_lamp).toBe('shelter');
    expect(signed.state.flags.chronicle_third_wick).toBe('cloth');
    expect(pendingTownStoryScene(signed.state)).toBeNull();
    const saved=store.getItem(SAVE_KEY);
    expect(signed.resolveV7Oath('act1_lamp','open_road')).toBe(false);
    expect(signed.resolveChronicle('third_wick','oil')).toBe(false);
    expect(store.getItem(SAVE_KEY)).toBe(saved);
    expect(signed.missionStatus('q1')).toBe('ready');
    expect(signed.reportQuest('q1','keeper')).toBe(true);
    expect(signed.reportQuest('q1','keeper')).toBe(false);
  });

  it('will not convert a new fourth chronicle into either forge route, even when both old volumes are answered',()=>{
    const store=memory(),c=Campaign.newGame('mage','standard',store);
    c.state.defeated=['rootwarden','bellsaint','tidalwidow'];
    expect(c.resolveChronicle('return_order','inspect')).toBe(true);
    const afterOrder=Campaign.load(store)!;
    expect(afterOrder.state.v7Oaths?.act4_anvil).toBeUndefined();
    afterOrder.state.defeated.push('frostking');
    expect(afterOrder.resolveChronicle('thirty_hinges','share')).toBe(true);
    const reloaded=Campaign.load(store)!;
    expect(pendingTownStoryScene(reloaded.state)?.id).toBe('town_act4_anvil');
    expect(reloaded.resolveV7Oath('act4_anvil','old_ring_edge')).toBe(true);
    const signed=Campaign.load(store)!;
    expect(signed.state.flags).toMatchObject({chronicle_thirty_hinges:'share',chronicle_return_order:'inspect'});
    expect(signed.state.v7Oaths?.act4_anvil).toBe('old_ring_edge');
    expect(signed.resolveV7Oath('act4_anvil','forge_axles')).toBe(false);
  });

  it('retains every historical oath, including the alternate forge source, independently of new journal answers',()=>{
    const store=memory(),c=Campaign.newGame('mage','standard',store);
    c.state.defeated=['rootwarden','bellsaint','tidalwidow','frostking','sunbeast'];
    c.state.flags={chronicle_third_wick:'oil',chronicle_witness_roll:'copies',chronicle_salt_receipt:'copy',
      chronicle_return_order:'signal',chronicle_empty_chair:'open'};
    c.save();
    const original=store.getItem(SAVE_KEY);
    const migrated=Campaign.load(store)!;
    expect(store.getItem(SAVE_KEY)).toBe(original);
    expect(migrated.state.v7Oaths).toEqual({
      act1_lamp:'shelter',act2_bell:'private_copies',act3_name:'burn_deed',act4_anvil:'forge_axles',act5_truth:'stand_together'
    });
    expect(migrated.resolveChronicle('thirty_hinges','watch')).toBe(true);
    const reloaded=Campaign.load(store)!;
    expect(reloaded.state.v7Oaths).toEqual(migrated.state.v7Oaths);
    expect(reloaded.resolveV7Oath('act4_anvil','old_ring_edge')).toBe(false);
    expect(reloaded.state.flags).toMatchObject({...c.state.flags,chronicle_thirty_hinges:'watch'});
    expect(reloaded.state.runes).toBe(c.state.runes);
    expect(reloaded.state.claims).toEqual(c.state.claims);
  });
});
