import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {GEAR_RULES} from '../../src/data/gearConfig';
import {enhanceCost} from '../../src/domain/gear';
import type {ProfessionId} from '../../src/data/professions';
import type {PlayerStats} from '../../src/shared/types';
import type {CampaignState} from '../../src/domain/types';
import {SAVE_KEY} from '../../src/save/storage';

const bodies=['swordsman','mage'] as const,jobs=[...bodies,'paladin','assassin','guardian','priest','elementalist'] as const;
const fixture=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');
const folder='../../design/playtest/v6/M7/ledger/';
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
type LegacyBook={stats:PlayerStats;skills:Record<string,number>;main:(string|null)[];sets:Record<string,number>;effects:string[]};
type LegacyCase={sha256:string;filename:string;rosters:Record<(typeof jobs)[number],LegacyBook>};
const baseline=JSON.parse(fixture(folder+'m6-merchant-ledger.json')) as {profiles:Record<(typeof bodies)[number],LegacyCase>;inputs:Record<string,string>};
function memory(raw:string){const values=new Map([[SAVE_KEY,raw]]);let writes=0;return{getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{writes++;values.set(k,v);},writes:()=>writes};}
const vaultFile='tests/v6/fixtures/v5-m12-vault-guardian.raw.json',vault=()=>memory(fixture('../../'+vaultFile));
const paid=(b:(typeof bodies)[number])=>{const c=baseline.profiles[b],raw=fixture(folder+c.filename);expect(sha(raw)).toBe(c.sha256);return{raw,profile:c,old:JSON.parse(raw) as CampaignState,disk:memory(raw)};};
// These three free, zero-stat starter defaults remain owned and equip-by-default; they are not earned signature rewards.
const commonDefaults=new Set(['pilgrim_sword','pilgrim_staff','pilgrim_coat']);
const storyIds=(s:CampaignState)=>Object.entries(s.inventory).filter(([id,n])=>!commonDefaults.has(id)&&n>0&&['weapon','armor','talisman'].includes(content.items[id]?.kind)).map(([id])=>'story:'+id).sort();
function change(c:Campaign,j:(typeof jobs)[number]){expect(j==='swordsman'||j==='mage'?c.switchClass(j):c.switchProfession(j as ProfessionId)).toBe(true);}
function booked(c:Campaign,s:CampaignState){
 expect(c.state.gear?.materials).toEqual(s.gear?.materials);
 for(const k of ['inventory','runes','kills','clears','defeated','quests','ending','xp','level','forge'] as const)expect(c.state[k],k).toEqual(s[k]);
 for(const [key,v] of Object.entries(s.claims))expect(c.state.claims[key],key).toBe(v);
 const oldGear=s.gear!;expect(c.state.gear?.equipped).toMatchObject(oldGear.equipped);
 for(const item of oldGear.items){const now=c.state.gear?.items.filter(i=>i.id===item.id)??[];expect(now,item.id).toHaveLength(1);expect(now[0]).toMatchObject(item);}
 for(const [slot,id] of Object.entries(oldGear.pages?.I?.equipped??{}))expect(c.state.gear?.pages?.I?.equipped).toHaveProperty(slot,id);
 const ids=c.state.gear?.items.map(i=>i.id)??[];expect(ids.filter(k=>k.startsWith('story:')).sort()).toEqual(storyIds(s));expect(new Set(ids).size).toBe(ids.length);
 expect(ids.some(k=>k.startsWith('v:story:'))).toBe(false);
}
for(const body of bodies)for(const job of jobs){
 it('M6 '+body+' merchant and imported-vault receipts keep paid power for '+job+' after cold read/export/import',()=>{
  const {disk,raw,old,profile}=paid(body),c=Campaign.load(disk)!;
  expect(disk.writes()).toBe(0);expect(disk.getItem(SAVE_KEY)).toBe(raw);booked(c,old);
  change(c,job);const roster=profile.rosters[job];
  const verify=(g:Campaign)=>{booked(g,old);const now=g.getLoadout();
   for(const [stat,oldValue] of Object.entries(roster.stats))expect(now.stats[stat as keyof PlayerStats],stat).toBeGreaterThanOrEqual(oldValue-1e-8);
   expect(now.skills).toEqual(roster.skills);expect(now.equipped).toEqual(roster.main);
   for(const [id,count] of Object.entries(roster.sets))if(count>0)expect(now.setCounts?.[id as keyof typeof now.setCounts]??0,id).toBeGreaterThanOrEqual(count);
   for(const id of roster.effects)expect(now.uniqueEffects).toContain(id);
  };verify(c);const before=c.getLoadout();expect(c.save()).toBe(true);
  const cl=Campaign.load(disk)!;verify(cl);expect(cl.getLoadout()).toEqual(before);
  const second=memory(raw),backup=Campaign.load(second)!;expect(backup.importSave(c.exportSave())).toBe(true);verify(backup);
  expect(backup.getLoadout()).toEqual(before);const first=second.getItem(SAVE_KEY);
  const noop=Campaign.mergeVaultIntoMain(second,vault(),true);expect(noop).toMatchObject({mergedItems:0,mergedRunes:0,mergedMaterials:0,pending:false});expect(second.getItem(SAVE_KEY)).toBe(first);
 });
}
it('merging a raw old vault into a real old campaign transfers exactly seven earned relics, never two starter wardrobes or a second wallet',()=>{
 const origin='tests/v2/fixtures/cxrp-swordsman-native-ending.raw.json',raw=fixture('../../'+origin);expect(sha(raw)).toBe(baseline.inputs[origin]);
 const disk=memory(raw),v=vault(),original=JSON.parse(raw) as CampaignState,vg=JSON.parse(v.getItem(SAVE_KEY)!) as CampaignState;
 expect(sha(v.getItem(SAVE_KEY)!)).toBe(baseline.inputs[vaultFile]);
 expect(Campaign.mergeVaultIntoMain(disk,v,true)).toEqual({mergedItems:7,mergedRunes:558,mergedSeals:0,mergedMaterials:45,mergedBest:false,pending:false});
 const after=disk.getItem(SAVE_KEY),c=Campaign.load(disk)!;expect(c.state.runes-original.runes).toBe(558);
 expect(c.state.inventory).toEqual(original.inventory);expect(c.state.gear!.materials).toEqual({iron:39,dust:5,cores:1});
 expect(c.state.gear!.items.filter(x=>x.id.startsWith('v:')).map(x=>x.id).sort()).toEqual(vg.gear!.items.map(x=>'v:'+x.id).sort());
 expect(c.state.gear!.items.filter(x=>x.id.startsWith('story:')).map(x=>x.id).sort()).toEqual(storyIds(original));
 expect(Campaign.mergeVaultIntoMain(disk,v,true)).toMatchObject({mergedItems:0,mergedMaterials:0,mergedRunes:0,pending:false});
 expect(disk.getItem(SAVE_KEY)).toBe(after);expect(sha(v.getItem(SAVE_KEY)!)).toBe(baseline.inputs[vaultFile]);
});
it('one smith purchase, one temper and one paid reroll alter the exact signed item without replacing its signature, charging twice or touching other gear',()=>{
 const raw=fixture('../../tests/v2/fixtures/cxrp-swordsman-native-ending.raw.json'),disk=memory(raw);Campaign.mergeVaultIntoMain(disk,vault(),true);
 const c=Campaign.load(disk)!,id='bell_blade',uid='story:'+id;
 const funds=c.state.runes,price=c.price(id,'smith');expect(price).toBe(1500);expect(c.buy(id,'smith')).toBe(true);expect(c.state.runes).toBe(funds-price);expect(c.buy(id,'smith')).toBe(false);expect(c.state.runes).toBe(funds-price);
 const item=()=>c.state.gear!.items.find(g=>g.id===uid)!,bought=item();expect(bought).toBeDefined();const fx=bought.uniqueEffectId;expect(fx).toBeTruthy();expect(bought.setId).toBeTruthy();
 const others=()=>c.state.gear!.items.filter(p=>p.id!==uid);const beforeOthers=structuredClone(others());
 expect(c.equipRelic(uid)).toBe(true);expect(c.state.gear!.equipped[bought.slot]).toBe(uid);
 const cost=enhanceCost(bought.level,c.relicEnhanceDiscount(bought.slot))!,mat={...c.state.gear!.materials};
 const rand=vi.spyOn(Math,'random').mockReturnValue(.031);
 try{expect(c.enhanceRelic(uid)).toBe(true);expect(item().level).toBe(bought.level+1);expect(c.rerollRelic(uid)).toBe(true);}finally{rand.mockRestore();}
 expect(item().affixes).toBeDefined();expect(item().uniqueEffectId).toBe(fx);expect(item().setId).toBe(bought.setId);
 expect(c.state.gear!.materials).toEqual({iron:mat.iron-cost.iron,dust:mat.dust-cost.dust-GEAR_RULES.rerollDustCost,cores:mat.cores-cost.cores});expect(others()).toEqual(beforeOthers);
 const amount=c.state.gear!.materials.dust,rev=c.state.revision;expect(c.rerollRelic(uid)).toBe(false);expect(c.state.gear!.materials.dust).toBe(amount);expect(c.state.revision).toBe(rev);
 const g=Campaign.load(disk)!;expect(g.state.gear).toEqual(c.state.gear);expect(g.state.inventory).toEqual(c.state.inventory);expect(g.salvageRelic(uid)).toBe(false);
});
