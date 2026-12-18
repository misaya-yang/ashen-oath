import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import type {GearState} from '../../src/domain/gear';
import {vaultStorage,type SaveStorage} from '../../src/save/storage';

function memory():SaveStorage{
 const m=new Map<string,string>();
 return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{m.set(k,v);}};
}
const stock=():GearState=>({version:1,materials:{iron:80,dust:38,cores:5},equipped:{coat:'inherit'},
 items:[{id:'inherit',slot:'coat',roll:.73,rarity:'rare',level:0},
 {id:'vest',slot:'coat',setId:'gale',roll:.94,rarity:'epic',level:4,affixes:{maxHp:9,speedPct:3,critPct:2}}]});

it('a second merge after a salvage, reload and a new vault revision credits only newly earned balances',()=>{
 const store=memory(),vs=vaultStorage(store);
 const main=Campaign.create('mage','standard',store),v=Campaign.create('mage','standard',vs);
 Object.assign(v.state,{huntSeals:5,runes:720,gear:stock()});v.save();
 expect(Campaign.mergeVaultIntoMain(store,vs)).toMatchObject({mergedItems:2,mergedRunes:720});
 const loaded=Campaign.load(store)!;
 expect(loaded.salvageRelic('v:vest')).toBe(true);
 const mats=loaded.state.gear!.materials;
 v.state.runes=760;v.state.huntSeals=3;v.state.gear!.materials.iron+=6;v.save();
 expect(Campaign.mergeVaultIntoMain(store,vs)).toMatchObject({mergedItems:0,mergedRunes:40});
 Campaign.mergeVaultIntoMain(store,vs);
 const s=Campaign.load(store)!.state;
 expect(s.runes).toBe(main.state.runes+760);
 expect(s.huntSeals).toBe(5);
 expect(s.gear!.items.map(i=>i.id)).toEqual(['v:inherit']);
 expect(s.gear!.materials).toEqual({...mats,iron:mats.iron+6});
});

it('a saved outfit references the real upgraded piece and a failed quote never debits any currency',()=>{
 const store=memory(),c=Campaign.create('mage','standard',store);
 Object.assign(c.state,{gear:stock(),runes:1080,huntSeals:6,codex:['u:storm_arc']});
 expect(c.saveOutfit('I')).toBe(true);expect(c.wearSet('gale')).toBe(true);expect(c.saveOutfit('II')).toBe(true);
 const before=structuredClone(c.state);
 expect(c.temperRelic('vest',{kind:'refine',from:'maxHp',to:'critPct'})).toBe(false);
 expect(c.temperRelic('vest',{kind:'ascend',effect:'titan_grip'})).toBe(false);
 expect(c.state).toEqual(before);
 expect(c.temperRelic('vest',{kind:'refine',from:'maxHp',to:'elemDmgPct'})).toBe(true);
 expect(c.temperRelic('vest',{kind:'ascend',effect:'storm_arc'})).toBe(true);
 expect(c.temperRelic('vest',{kind:'refine',from:'speedPct',to:'defensePct'})).toBe(false);
 const restored=Campaign.load(store)!;
 expect(restored.changeOutfit('I')).toBe(true);expect(restored.state.gear!.equipped.coat).toBe('inherit');
 expect(restored.changeOutfit('II')).toBe(true);expect(restored.state.gear!.equipped.coat).toBe('vest');
 const it=restored.state.gear!.items.find(i=>i.id==='vest')!;
 expect(it).toMatchObject({level:4,setId:'gale',rarity:'mythic',uniqueEffectId:'storm_arc',affixes:{critPct:2,speedPct:3}});
 expect(it.affixes!.elemDmgPct).toBeGreaterThan(0);
 expect(Object.keys(it.affixes!)).toHaveLength(4);
 expect(restored.state.gear!.materials).toEqual({iron:44,dust:22,cores:2});
 expect(restored.state.runes).toBe(0);expect(restored.state.huntSeals??0).toBe(0);
});

it('a contract survives reloading the field, requires its captain, grants the requested set and pays once',()=>{
 const store=memory();let c=Campaign.create('swordsman','standard',store);
 const hunt={tier:1,rule:'bond',set:'astral'} as const;
 expect(c.enterDelve('dungeon','standard',hunt)).toBe(false);
 c.state.vaultPatrolClears=1;
 expect(c.enterDelve('daily','standard',hunt)).toBe(false);
 expect(c.enterDelve('dungeon','explore',hunt)).toBe(false);
 expect(c.enterDelve('dungeon','standard',{...hunt,tier:2})).toBe(false);
 expect(c.enterDelve('dungeon','standard',hunt)).toBe(true);
 c=Campaign.load(store)!;
 expect(c.state.run!.delve).toMatchObject({hunt});
 expect(c.finishRun('victory')).toBeNull();
 const clear=()=>{
   const enemies=c.spawns();
   expect(c.recordKills(enemies.map(e=>({uid:e.id,definitionId:e.definition.id})))).toBe(enemies.length);
 };
 let leaders=0,pillars=0;
 for(const room of c.currentDungeon()!.rooms){
   c.updateMetrics(10,8,3);
   for(const e of c.spawns())if(e.definition.command){
     expect(e.definition.affixes).toContain('tether_twin');leaders++;
   }
   clear();
   for(const obj of room.objects??[]){
     expect(c.inspectObject(obj.id,obj)).toBe(true);
     if(obj.id.endsWith('-abyss')){
       expect(c.spawns()).toHaveLength(2);expect(c.enterRoom(room.exits[0])).toBe(false);
       clear();pillars++;
     }
   }
   if(c.state.route==='dungeon')expect(c.enterRoom(room.exits[0])).toBe(true);
 }
 expect(leaders).toBeGreaterThan(1);expect(pillars).toBe(1);
 expect(c.state.result?.reason).toBe('victory');
 const prize=c.state.gear!.items.find(i=>i.id.includes('vault-7/chief'));
 expect(prize?.setId).toBe('astral');expect(['mythic','epic']).toContain(prize?.rarity);
 c=Campaign.load(store)!;c.finishRun('victory');
 expect(c.state.huntRecords?.[1].swordsman?.standard?.best).toEqual({tenths:700,damage:21,combo:8});
 expect(c.state.vaultClearRecords).toBeUndefined();
 expect(c.state.huntSeals).toBe(2);expect(c.state.huntBest).toBe(1);
 expect(c.retryRun('standard',undefined,undefined,{...hunt,tier:3})).toBe(false);
 expect(c.retryRun('standard',undefined,undefined,{...hunt,tier:2})).toBe(true);
 expect(c.finishRun('death')?.reason).toBe('death');
 expect(c.state.huntBest).toBe(1);expect(c.state.huntSeals).toBe(2);
});

it('three distinct advanced orders guarantee a set mythic and start a new cycle only after a victory',()=>{
 const store=memory();
 let c=Campaign.create('swordsman','challenge',store);
 c.state.vaultPatrolClears=1;c.state.huntBest=5;
 const offer=(rule:'iron'|'bond'|'ashes')=>({tier:5,rule,set:'breaker'} as const);
 const win=(rule:'iron'|'bond'|'ashes')=>{
   const contract=offer(rule);
   expect(c.state.route==='town'?c.enterDelve('dungeon','challenge',contract):
     c.retryRun('challenge',undefined,undefined,contract)).toBe(true);
   for(const room of c.currentDungeon()!.rooms){
     c.recordKills(c.spawns().map(e=>({uid:e.id,definitionId:e.definition.id})));
     for(const obj of room.objects??[])if(!obj.id.endsWith('-abyss'))c.inspectObject(obj.id,obj);
     if(c.state.route==='dungeon')expect(c.enterRoom(room.exits[0])).toBe(true);
   }
   expect(c.state.result?.reason).toBe('victory');
   c=Campaign.load(store)!;
 };
 win('iron');win('bond');win('bond');
 expect(c.state.run!.events.huntCrown).toBeFalsy();
 expect(c.retryRun('challenge',undefined,undefined,offer('ashes'))).toBe(true);
 expect(c.finishRun('death')?.reason).toBe('death');
 win('ashes');
 const s=c.state;
 expect(s.run!.events.huntCrown).toBe(true);
 expect(s.gear!.items.find(i=>i.id===JSON.stringify([s.run!.id,'vault-7/chief']))).toMatchObject({setId:'breaker',rarity:'mythic'});
 win('bond');expect(c.state.run!.events.huntCrown).toBeFalsy();
});

it('the smelter requires both currencies and cannot debit the expedition or overdraw a wallet',()=>{
 const c=Campaign.create('mage','standard',null);
 Object.assign(c.state,{gear:stock(),runes:599});
 expect(c.smeltCore()).toBe(false);expect(c.state.gear!.materials.iron).toBe(80);
 c.state.runes=1200;expect(c.smeltCore()).toBe(true);
 expect(c.state.gear!.materials).toEqual({iron:20,dust:38,cores:6});
 expect(c.smeltCore()).toBe(false);expect(c.state.runes).toBe(600);
 c.state.gear!.materials.iron=80;
 expect(c.enterDelve('dungeon')).toBe(true);expect(c.smeltCore()).toBe(false);
 expect(c.state.runes).toBe(600);
});
