import {readFileSync} from 'node:fs';
import {afterEach,expect,it,vi} from 'vitest';
import {PROFESSIONS,type ProfessionId} from '../../src/data/professions';
import {GEAR_RULES} from '../../src/data/gearConfig';
import {PROLOGUE_DUNGEON_ID} from '../../src/data/prologue';
import {Campaign} from '../../src/domain/Campaign';
import type {CampaignState} from '../../src/domain/types';
import {heroStorage,lastHero,readHeroes} from '../../src/save/heroSlots';
import {LEGACY_KEY,SAVE_KEY,type SaveStorage} from '../../src/save/storage';

// Historical recorded player runs, not states constructed by today's codec.
const oldTown=readFileSync(new URL('../v2/fixtures/ctq-mage-post-q4.raw.json',import.meta.url),'utf8');
const oldDungeon=readFileSync(new URL('../v2/fixtures/first-rootcourt-path-entry.raw.json',import.meta.url),'utf8');
const legacyVault=readFileSync(new URL('./fixtures/v5-m12-vault-guardian.raw.json',import.meta.url),'utf8');
const vaultState=JSON.parse(legacyVault) as CampaignState;
// This historical four-chapter save already owns these four non-starter chapter rewards. V6 M7 makes
// each a real catalogue item without using drop capacity or turning an import into an extra reward.
const originalSigned=['camp_clasp','ebb_mesh','southbound_ribbon','tongue_wrap'];
function expectOriginalFourAndLoot(items:NonNullable<CampaignState['gear']>['items'],dropCount:number){
 const signed=items.filter(it=>it.storyId);
 expect(signed.map(it=>it.storyId).sort()).toEqual(originalSigned);
 for(const it of signed)expect(it.id).toBe('story:'+it.storyId);
 expect(items.filter(it=>!it.storyId)).toHaveLength(dropCount);
 expect(items).toHaveLength(dropCount+originalSigned.length);
}
function disk(...rows:[string,string][]){
 const records=new Map<string,string>(rows),writes:string[]=[];
 const storage:SaveStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>{records.set(k,v);writes.push(k);}};
 return {records,writes,storage};
}
async function boot(storage:SaveStorage){
 vi.stubGlobal('localStorage',storage);
 vi.useFakeTimers();
 vi.resetModules();
 const {runtime}=await import('../../src/game/Runtime');
 const destinations:string[]=[];
 const navigate=(name:string)=>{destinations.push(name);};
 const arrive=(scene:string)=>runtime.attachScene(scene,navigate);
 arrive('Title');
 runtime.setScreen('title');
 return {runtime,arrive,destinations};
}
afterEach(()=>{vi.clearAllTimers();vi.useRealTimers();vi.unstubAllGlobals();});

it('continues a four-chapter original v2 slot without writing or dropping its inventory, claims or active spellbook',async()=>{
 const {records,writes,storage}=disk([SAVE_KEY,oldTown],[SAVE_KEY+'_vault',oldDungeon]);
 const original=JSON.parse(oldTown);
 const {runtime,arrive,destinations}=await boot(storage);
 const roster=readHeroes(storage);
 expect(roster[0].story?.level).toBe(13);
 expect(writes).toEqual([]);
 runtime.continue(false,0);
 expect(destinations).toEqual(['Town']);
 arrive('Town');
 expect(runtime.campaign?.state).toMatchObject({
  classId:'mage',route:'town',town:'frostwatch',trackedQuest:'q5',level:original.level,
  xp:original.xp,runes:original.runes,inventory:original.inventory,equipment:original.equipment,
  claims:original.claims,quests:original.quests,clears:original.clears,
  books:{mage:{weapon:original.books.mage.weapon,points:original.books.mage.points,skills:original.books.mage.skills}},
 });
 expect(records.get(SAVE_KEY)).toBe(oldTown);
 runtime.quit();arrive('Title');
 expect(Campaign.load(storage)?.state).toMatchObject({
  level:13,claims:original.claims,inventory:original.inventory,runes:original.runes,
 });
 expect(records.get(SAVE_KEY+'_vault')).toBe(oldDungeon);
});

it('continues the selected legacy mid-room checkpoint, not slot zero, without resetting its fight or paying again',async()=>{
 const {storage,records}=disk([SAVE_KEY,oldTown]);
 const other=heroStorage(2,storage)!;
 other.setItem(SAVE_KEY,oldDungeon);
 const old=JSON.parse(oldDungeon);
 const {runtime,arrive,destinations}=await boot(storage);
 runtime.continue(false,2);arrive('Dungeon');
 expect(destinations).toEqual(['Dungeon']);
 expect(lastHero(storage)).toBe(2);
 expect(runtime.campaign?.state.run).toMatchObject({
  id:old.run.id,dungeon:'rootcourt',room:'path',visited:old.run.visited,
  checkpoint:{player:old.run.checkpoint.player,enemies:old.run.checkpoint.enemies},
 });
 expect(runtime.campaign?.state.runes).toBe(old.runes);
 expect(other.getItem(SAVE_KEY)).toBe(oldDungeon);
 expect(records.get(SAVE_KEY)).toBe(oldTown);
});

it('lets a new character skip the prologue but not claim rescue loot, without affecting a neighbouring veteran',async()=>{
 const {records,storage}=disk([SAVE_KEY,oldTown]);
 const {runtime,arrive,destinations}=await boot(storage);
 const target=heroStorage(1,storage)!;
 runtime.startPrologue('swordsman','challenge','guardian',1);
 expect(target.getItem(SAVE_KEY)).toBeNull();
 arrive('Dungeon');
 expect(Campaign.load(target)?.state.run?.dungeon).toBe(PROLOGUE_DUNGEON_ID);
 runtime.finishPrologue(false);arrive('Town');
 expect(destinations).toEqual(['Dungeon','Town']);
 expect(Campaign.load(target)?.state).toMatchObject({profession:'guardian',route:'town',town:'sanctuary',run:null,runes:0});
 expect(Campaign.load(target)?.state.claims['prologue:reward']).toBeUndefined();
 runtime.finishPrologue(true);
 expect(destinations).toHaveLength(2);
 expect(records.get(SAVE_KEY)).toBe(oldTown);
});

it('does not create a save or change the chosen hero if prologue asset loading fails',async()=>{
 const {storage,records,writes}=disk([SAVE_KEY,oldTown]);
 const {runtime,arrive}=await boot(storage);
 runtime.startPrologue('mage','standard',undefined,3);
 runtime.transferFailure('Dungeon','failed to load scene asset');
 arrive('Dungeon');
 expect(lastHero(storage)).toBe(0);
 expect(records.size).toBe(1);
 expect(records.get(SAVE_KEY)).toBe(oldTown);
 expect(writes).toEqual([]);
});

const paths=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'] as const;
it.each(paths)('rehearsing %s from the title cannot write a single story, vault or selection key',async path=>{
 const {storage,records,writes}=disk([SAVE_KEY,oldTown],[SAVE_KEY+'_vault',oldDungeon]);
 const {runtime,arrive,destinations}=await boot(storage);
 const profession:ProfessionId|undefined=path==='swordsman'||path==='mage'?undefined:path;
 const base=path==='swordsman'||path==='mage'?path:PROFESSIONS[path].baseClass;
 runtime.startTraining(base,false,profession);arrive('Training');
 expect(runtime.training).toBe(true);
 expect(runtime.campaign?.getLoadout(true).classId).toBe(base);
 expect(runtime.campaign?.state.profession).toBe(profession);
 expect(runtime.campaign!.save()).toBe(false);
 expect(runtime.leaveTraining()).toBe(true);
 arrive('Title');
 expect(destinations).toEqual(['Training','Title']);
 expect([...records.values()]).toEqual([oldTown,oldDungeon]);
 expect(writes).toEqual([]);
});

it('stores a first Quick Vault in the chosen main slot on arrival and resumes the same run instead of generating a new one',async()=>{
 const {storage,records}=disk([SAVE_KEY,oldTown]);
 const target=heroStorage(3,storage)!;
 const {runtime,arrive,destinations}=await boot(storage);
 runtime.startMainVault('standard','priest','swordsman',3);
 expect(target.getItem(SAVE_KEY)).toBeNull();
 arrive('Dungeon');
 const first=Campaign.load(target)!.state;
 expect(first).toMatchObject({profession:'priest',route:'dungeon',run:{dungeon:'gloam-vault',room:'vault-1'}});
 const foe=runtime.campaign!.spawns()[0];
 expect(runtime.campaign!.recordKills([{uid:foe.id,definitionId:foe.definition.id}])).toBe(1);
 runtime.quit();arrive('Title');
 runtime.startMainVault('challenge',undefined,'mage',3);arrive('Dungeon');
 expect(destinations).toEqual(['Dungeon','Title','Dungeon']);
 const resumed=runtime.campaign!.state;
 expect(resumed.run?.id).toBe(first.run?.id);
 expect(resumed.run?.slain['vault-1']).toContain(foe.id);
 expect(resumed.profession).toBe('priest');
 expect(runtime.campaign!.recordKills([{uid:foe.id,definitionId:foe.definition.id}])).toBe(0);
 expect([...records.keys()].some(key=>key.includes('_vault'))).toBe(false);
 expect(records.get(SAVE_KEY)).toBe(oldTown);
});

it.each([['in-flight expedition',oldDungeon],['unclaimed result',legacyVault]])('does not discard an %s to enter Quick Vault',async(_label,raw)=>{
 const {storage,records}=disk([SAVE_KEY,raw]);
 const {runtime,destinations}=await boot(storage);
 runtime.startMainVault('explore',undefined,'mage',0);
 expect(destinations).toEqual([]);
 expect(runtime.getSnapshot().screen).toBe('title');
 expect(records.get(SAVE_KEY)).toBe(raw);
});

it('keeps a vault-only result pending on Quick Vault; Continue then adopts its exact character, settled run and inventory',async()=>{
 const {storage,records}=disk([SAVE_KEY,oldTown]);
 const slot=heroStorage(2,storage)!;
 slot.setItem(SAVE_KEY+'_vault',legacyVault);
 const {runtime,arrive,destinations}=await boot(storage);
 runtime.startMainVault('explore',undefined,'mage',2);
 expect(destinations).toEqual([]);
 expect(runtime.getSnapshot().screen).toBe('title');
 expect(slot.getItem(SAVE_KEY+'_vault')).toBe(legacyVault);
 runtime.continueJourney(2);
 expect(slot.getItem(SAVE_KEY)).toBeNull();
 arrive('Results');
 const adopted=Campaign.load(slot)!.state;
 expect(adopted).toMatchObject({
  level:vaultState.level,xp:vaultState.xp,runes:vaultState.runes,profession:'guardian',route:'results',
  inventory:vaultState.inventory,claims:vaultState.claims,run:{id:vaultState.run!.id},
  result:{reason:'victory',runes:vaultState.result!.runes},
  gear:{materials:vaultState.gear!.materials},
 });
 expect(adopted.gear!.items).toHaveLength(vaultState.gear!.items.length);
 for(const item of vaultState.gear!.items)expect(adopted.gear!.items).toContainEqual(expect.objectContaining(item));
 expect(readHeroes(storage)[2].story?.runes).toBe(vaultState.runes);
 expect(slot.getItem(SAVE_KEY+'_vault')).toBe(legacyVault);
 expect(records.get(SAVE_KEY)).toBe(oldTown);
});

it('uses Continue Journey to claim a legacy vault-only result in the adopted story, not the read-only legacy source',async()=>{
 const {storage,records}=disk([SAVE_KEY+'_vault',legacyVault]);
 const {runtime,arrive,destinations}=await boot(storage);
 runtime.continueJourney(0);
 arrive('Results');
 expect(destinations).toEqual(['Results']);
 const story=runtime.campaign!;
 expect(story.state.result).toMatchObject({reason:'victory',runId:vaultState.result!.runId});
 expect(story.returnTown()).toBe(true);
 const after=Campaign.load(storage)!.state;
 expect(after).toMatchObject({route:'town',classId:'swordsman',profession:'guardian',level:vaultState.level,runes:vaultState.runes});
 expect(after.gear!.items).toHaveLength(vaultState.gear!.items.length);
 runtime.importLegacyVault(0);
 expect(Campaign.load(storage)!.state.runes).toBe(after.runes);
 expect(records.get(SAVE_KEY+'_vault')).toBe(legacyVault);
});

it('does not overwrite a raced character when a new Quick Vault finishes loading',async()=>{
 const {storage,records}=disk([SAVE_KEY,oldTown]);
 const chosen=heroStorage(4,storage)!;
 const {runtime,arrive}=await boot(storage);
 runtime.startMainVault('standard','guardian','swordsman',4);
 chosen.setItem(SAVE_KEY,oldDungeon);
 arrive('Dungeon');
 expect(chosen.getItem(SAVE_KEY)).toBe(oldDungeon);
 expect(lastHero(storage)).toBe(0);
 expect(records.get(SAVE_KEY)).toBe(oldTown);
});

it('does not reset a damaged occupied slot while opening a quick vault',async()=>{
 const damaged='{"version":2,"route":"dungeon",';
 const {storage,records}=disk([SAVE_KEY,damaged],[SAVE_KEY+'_vault',legacyVault]);
 const {runtime,destinations}=await boot(storage);
 runtime.startMainVault('challenge','priest','swordsman',0);
 expect(destinations).toEqual([]);
 expect(records.get(SAVE_KEY)).toBe(damaged);
 expect(records.get(SAVE_KEY+'_vault')).toBe(legacyVault);
});

it.each(['quick','import'] as const)('preserves recoverable original bytes when %s encounters invalid v2 plus a valid fallback v1',async action=>{
 const damaged='{"version":2,"gear":{"items":[';
 const legacy=JSON.stringify({version:1,classId:'mage',runes:602,level:4});
 const {storage,records}=disk([SAVE_KEY,damaged],[LEGACY_KEY,legacy],[SAVE_KEY+'_vault',legacyVault]);
 const {runtime,arrive}=await boot(storage);
 if(action==='quick'){runtime.startMainVault('standard',undefined,'mage');arrive('Dungeon');}
 else runtime.importLegacyVault(0);
 expect(records.get(LEGACY_KEY)).toBe(legacy);
 expect(records.get(SAVE_KEY+'_vault')).toBe(legacyVault);
 const preserved=records.get(SAVE_KEY)===damaged||[...records].some(([k,v])=>k.startsWith(SAVE_KEY+'_recovery_')&&v===damaged);
 expect(preserved,'never erase an unreadable v2 record just because a v1 save exists').toBe(true);
});

it('persists an earned first chamber once and never counts simply reloading or entering the next chamber as another battle',async()=>{
 const {storage}=disk();
 const {runtime,arrive}=await boot(storage);
 runtime.startMainVault('standard','guardian','swordsman',0);arrive('Dungeon');
 const c=runtime.campaign!;
 expect(c.state.hudBattles??0).toBe(0);
 const all=c.spawns().map(f=>({uid:f.id,definitionId:f.definition.id}));
 expect(all.length).toBeGreaterThan(1);
 for(const defeated of all.slice(0,-1))expect(c.recordKills([defeated])).toBe(1);
 expect(c.state.hudBattles??0).toBe(0);
 expect(c.recordKills(all.slice(-1))).toBe(1);
 expect(c.state.hudBattles).toBe(1);
 for(const object of c.currentRoom()!.objects??[])expect(c.inspectObject(object.id,object)).toBe(true);
 expect(c.enterRoom('vault-2')).toBe(true);
 runtime.quit();arrive('Title');runtime.continue(false,0);arrive('Dungeon');
 expect(runtime.campaign?.state.run?.room).toBe('vault-2');
 expect(runtime.campaign?.state.hudBattles).toBe(1);
});

it('imports old spoils durably once, without changing hero level, story, baseline save, other slots or legacy source',async()=>{
 const {storage,records}=disk([SAVE_KEY,oldDungeon]);
 const target=heroStorage(1,storage)!;
 target.setItem(SAVE_KEY,oldTown);target.setItem(SAVE_KEY+'_vault',legacyVault);
 const {runtime}=await boot(storage);
 expect(runtime.importLegacyVault(1)).toBe(true);
 const received=Campaign.load(target)!.state;
 expect(received).toMatchObject({
  runes:15246+vaultState.runes,level:13,xp:662,town:'frostwatch',classId:'mage',
  claims:{'quest:q4':true},inventory:JSON.parse(oldTown).inventory,
  gear:{materials:vaultState.gear!.materials},
 });
 expectOriginalFourAndLoot(received.gear!.items,vaultState.gear!.items.length);
 for(const item of vaultState.gear!.items){
  const {id,...fields}=item;
  expect(received.gear!.items).toContainEqual(expect.objectContaining({...fields,id:'v:'+id}));
 }
 runtime.importLegacyVault(1);
 const again=Campaign.load(target)!.state;
 expect(again.runes).toBe(received.runes);
 expect(again.gear).toEqual(received.gear);
 expect(target.getItem(SAVE_KEY+'_vault')).toBe(legacyVault);
 expect(records.get(SAVE_KEY)).toBe(oldDungeon);
});

it('never pretends a rejected disk write has imported loot; after storage recovers, the same import is still claimable',async()=>{
 const {storage,records}=disk([SAVE_KEY,oldTown],[SAVE_KEY+'_vault',legacyVault]);
 let reject=true;
 const unreliable:SaveStorage={
  getItem:k=>storage.getItem(k),
  setItem:(k,v)=>{if(k===SAVE_KEY&&reject)throw new Error('QuotaExceededError');storage.setItem(k,v);},
 };
 const {runtime}=await boot(unreliable);
 expect(runtime.importLegacyVault(0)).toBe(false);
 expect(records.get(SAVE_KEY)).toBe(oldTown);
 reject=false;
 expect(runtime.importLegacyVault(0)).toBe(true);
 expect(Campaign.load(storage)?.state.runes).toBe(15246+vaultState.runes);
 expect(records.get(SAVE_KEY+'_vault')).toBe(legacyVault);
});

it('does not drop two different items that independently received the same run and spawn identifier',async()=>{
 const legacyItem=vaultState.gear!.items[0];
 const hero=JSON.parse(oldTown) as CampaignState;
 hero.gear={version:1,equipped:{},materials:{iron:0,dust:0,cores:0},items:[{...legacyItem,level:8,locked:true}]};
 const {storage}=disk([SAVE_KEY,JSON.stringify(hero)],[SAVE_KEY+'_vault',legacyVault]);
 const {runtime}=await boot(storage);
 runtime.importLegacyVault(0);
 const items=Campaign.load(storage)!.state.gear!.items;
 expectOriginalFourAndLoot(items,vaultState.gear!.items.length+1);
 expect(items).toContainEqual(expect.objectContaining({id:legacyItem.id,level:8,locked:true}));
 expect(items).toContainEqual(expect.objectContaining({id:'v:'+legacyItem.id,level:legacyItem.level}));
});

it('keeps unclaimed items available when bag and overflow are full; freeing one slot transfers exactly one without repaying currency',async()=>{
 const hero=JSON.parse(oldTown) as CampaignState;
 const build=(id:string)=>({id,slot:'weapon' as const,roll:.5,rarity:'common' as const,level:0});
 hero.gear={
  version:1,equipped:{},materials:{iron:1,dust:2,cores:3},
  items:Array.from({length:GEAR_RULES.capacity},(_,i)=>build('owned-'+i)),
  overflow:Array.from({length:GEAR_RULES.overflowCapacity},(_,i)=>build('chest-'+i)),
 };
 const {storage,records}=disk([SAVE_KEY,JSON.stringify(hero)],[SAVE_KEY+'_vault',legacyVault]);
 const {runtime}=await boot(storage);
 runtime.importLegacyVault(0);
 const full=Campaign.load(storage)!;
 expectOriginalFourAndLoot(full.state.gear!.items,GEAR_RULES.capacity);
 expect(full.state.gear!.overflow).toHaveLength(GEAR_RULES.overflowCapacity);
 expect(full.state.gear!.overflow?.some(i=>i.id.startsWith('v:'))).toBe(false);
 expect(full.state.claims['vault.import.v6']).not.toBe(true);
 expect(full.salvageRelic('owned-0')).toBe(true);
 runtime.importLegacyVault(0);
 const after=Campaign.load(storage)!.state;
 const imported=[...after.gear!.items,...(after.gear!.overflow??[])].filter(i=>i.id.startsWith('v:'));
 expect(imported).toHaveLength(1);
 expect(after.runes).toBe(15246+vaultState.runes);
 expect(records.get(SAVE_KEY+'_vault')).toBe(legacyVault);
});
