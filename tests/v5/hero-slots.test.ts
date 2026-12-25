import {afterEach,expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {exportSaveJson} from '../../src/save/backup';
import {heroStorage,lastHero,newHeroStorage,readHeroes} from '../../src/save/heroSlots';
import {LEGACY_KEY,SAVE_KEY,vaultStorage,type SaveStorage} from '../../src/save/storage';

function disk(){
 const entries=new Map<string,string>();
 const store:SaveStorage={getItem:key=>entries.get(key)??null,setItem:(key,value)=>{entries.set(key,value);}};
 return {entries,store};
}
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});

it('browsing seven positions never migrates a legacy save or overwrites an unreadable slot',()=>{
 const {entries,store}=disk();
 entries.set(LEGACY_KEY,JSON.stringify({version:1,classId:'mage',level:6}));
 entries.set(SAVE_KEY+'_vault',JSON.stringify(Campaign.newGame('swordsman','standard',null).state));
 heroStorage(1,store)!.setItem(SAVE_KEY,'broken');
 const before=new Map(entries);
 const roster=readHeroes(store);
 expect(roster[0].story?.classId).toBe('mage');
 expect(roster[0].vault?.classId).toBe('swordsman');
 expect(roster.filter(r=>r.free)).toHaveLength(5);
 expect(newHeroStorage(0,store)).toBeNull();
 expect(newHeroStorage(1,store)).toBeNull();
 expect(entries).toEqual(before);
});

it('a competing character created during loading wins without losing data at the first autosave',()=>{
 const {store}=disk(),waiting=newHeroStorage(2,store);
 const owner=Campaign.newGame('mage','challenge',heroStorage(2,store));
 owner.state.runes=441;owner.save();
 const second=Campaign.newGame('swordsman','standard',waiting);
 expect(second.save()).toBe(false);
 expect(Campaign.load(heroStorage(2,store))?.state).toMatchObject({classId:'mage',runes:441});
});

it('merging a second hero’s independent rewards cannot credit a different hero or pay twice',()=>{
 const {store}=disk();
 Campaign.newGame('swordsman','challenge',store);
 const first=store.getItem(SAVE_KEY);
 const second=heroStorage(1,store)!;
 const hero=Campaign.newGame('mage','standard',second);
 hero.state.runes=87;hero.save();
 const expedition=Campaign.newVaultGame('mage','standard',vaultStorage(second))!;
 expedition.state.runes=322;expedition.save();
 expect(Campaign.mergeVaultIntoMain(second)?.mergedRunes).toBe(322);
 expect(Campaign.mergeVaultIntoMain(second)?.mergedRunes).toBe(0);
 expect(Campaign.load(second)?.state.runes).toBe(409);
 expect(store.getItem(SAVE_KEY)).toBe(first);
 expect(store.getItem(SAVE_KEY+'_vault')).toBeNull();
});

it('a new hero writes only after arrival. Changing leader, resuming and importing never displace the original campaign',async()=>{
 const {store}=disk();
 vi.stubGlobal('localStorage',store);
 vi.resetModules();vi.useFakeTimers();
 const {runtime}=await import('../../src/game/Runtime');
 const first=Campaign.newGame('mage','explore',store);
 first.state.runes=192;first.save();
 const original=store.getItem(SAVE_KEY);
 const queued:string[]=[];
 const atTitle=()=>{runtime.attachScene('Title',key=>queued.push(key));runtime.setScreen('title');};
 atTitle();
 runtime.start('swordsman','challenge','guardian',1);
 expect(queued).toEqual(['Town']);
 expect(lastHero(store)).toBe(0);
 expect(heroStorage(1,store)?.getItem(SAVE_KEY)).toBeNull();
 runtime.attachScene('Town',()=>{});
 expect(lastHero(store)).toBe(1);
 expect(runtime.campaign?.state.profession).toBe('guardian');
 runtime.campaign!.state.runes=382;
 runtime.campaign!.state.forge.weapon=5;
 expect(runtime.campaign!.switchProfession('priest')).toBe(true);
 runtime.quit();atTitle();
 runtime.continue(false,0);
 runtime.attachScene('Town',()=>{});
 expect(runtime.campaign?.state.runes).toBe(192);
 expect(store.getItem(SAVE_KEY)).toBe(original);
 atTitle();runtime.continue(false,1);runtime.attachScene('Town',()=>{});
 expect(runtime.campaign?.state).toMatchObject({runes:382,profession:'priest',forge:{weapon:5}});
 const saved=heroStorage(1,store)?.getItem(SAVE_KEY);
 atTitle();
 expect(runtime.importSave(exportSaveJson(first.state),2)).toBe(true);
 expect(Campaign.load(heroStorage(2,store))?.state.runes).toBe(192);
 expect(heroStorage(1,store)?.getItem(SAVE_KEY)).toBe(saved);
 expect(store.getItem(SAVE_KEY)).toBe(original);
});
