/** User controls -> real campaign item -> persisted cold read. No Phaser mocks or simulated rewards.
 * Canvas and browser geometry are separately verified in the M7 playtest. */
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {afterEach,expect,it,vi} from 'vitest';
import type {ReactElement} from 'react';
import {content} from '../../src/data/content';
import {GEAR_RULES,GEAR_SLOTS,GEAR_SET_IDS,GEAR_SETS,SET_NAMEPLATES} from '../../src/data/gearConfig';
import {findUniqueEffect} from '../../src/data/gearEffects';
import {Campaign} from '../../src/domain/Campaign';
import {acceptsGearFor,bagOccupancy,enhanceCost,gearName,legacyStoryMark,storyEffectText,storyStatLine} from '../../src/domain/gear';
import {runtime,type PanelKind} from '../../src/game/Runtime';
import {SAVE_KEY} from '../../src/save/storage';
import {Panels} from '../../src/ui/Panels';
import type {PlayerStats} from '../../src/shared/types';

const memory=vi.hoisted(()=>({owner:'',index:0,h:new Map<string,unknown>()}));
vi.mock('react',async orig=>({...await orig<typeof import('react')>(),useRef:<T>(x:T)=>({current:x}),useMemo:<T>(f:()=>T)=>f(),useEffect:()=>{},useLayoutEffect:()=>{},
 useState:<T>(init:T|(()=>T))=>{const k=memory.owner+':'+memory.index++;if(!memory.h.has(k))memory.h.set(k,typeof init==='function'?(init as ()=>T)():init);
 return [memory.h.get(k),(v:T|((s:T)=>T))=>memory.h.set(k,typeof v==='function'?(v as (s:T)=>T)(memory.h.get(k) as T):v)];}}));
type Props={children?:unknown;'aria-label'?:string;onClick?:(e:unknown)=>void;onChange?:(e:unknown)=>void;disabled?:boolean;[key:string]:unknown};
interface Control{tag:string;p:Props;t:string;lineage:Props[]}
const asText=(a:unknown):string=>Array.isArray(a)?a.map(asText).join(''):typeof a==='string'||typeof a==='number'?String(a):
 a&&typeof a==='object'&&'props' in a?asText((a as ReactElement<Props>).props.children):'';
function render(kind:PanelKind='gear',subject?:string){
 const c=runtime.campaign!,els:Control[]=[];
 function read(x:unknown,lineage:Props[],path:string){
  if(Array.isArray(x)){x.forEach((v,i)=>read(v,lineage,path+':'+i));return;}if(!x||typeof x!=='object'||!('type' in x))return;
  const el=x as ReactElement<Props>;
  if(typeof el.type==='function'){
   memory.owner=path+':'+el.type.name+':'+String(el.key);memory.index=0;
   read((el.type as (p:Props)=>unknown)(el.props),lineage,memory.owner);return;
  }
  if(typeof el.type==='string')els.push({tag:el.type,p:el.props,t:asText(el.props.children),lineage});
  read(el.props.children,[...lineage,el.props],path);
 }
 read(Panels({view:{...runtime.getSnapshot(),training:false,campaign:c.state,panels:[{kind,subject,id:1}]}}),[],kind);
 return els;
}
const get=(ns:Control[],k:string,v:unknown=true)=>{const n=ns.find(x=>x.p[k]===v);expect(n,k+'='+String(v)).toBeDefined();return n!;};
const click=(c:Control)=>{expect(c.p.disabled).not.toBe(true);expect(c.p.onClick).toBeTypeOf('function');c.p.onClick!({});};
const change=(c:Control,value:string)=>{expect(c.p.onChange).toBeTypeOf('function');c.p.onChange!({currentTarget:{value},target:{value}});};
const rows=(ns:Control[])=>ns.filter(n=>typeof n.p['data-gear-id']==='string');
const raw=(f:string)=>readFileSync(new URL('../../design/playtest/v6/M7/'+f,import.meta.url),'utf8');
const boot=(f:string,hash?:string)=>{
 memory.h.clear();const source=raw(f);
 if(hash)expect(createHash('sha256').update(source).digest('hex')).toBe(hash);
 const map=new Map([[SAVE_KEY,source]]);let writes=0;const disk={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{writes++;map.set(k,v);}};
 const c=runtime.campaign=Campaign.load(disk)!;runtime.training=false;
 return {c,disk,source,writes:()=>writes};
};
const old=runtime.campaign;
afterEach(()=>{runtime.campaign=old;runtime.training=false;memory.h.clear();});

it.each(['gear','inventory'] as const)('%s opens the same real five slots, original signatures and supplies; reading and filtering never writes',kind=>{
 const {c,disk,source,writes}=boot('ledger/mixed-mage.raw.json','5d016bac07e1f6bb627013d0725fe859c40019292e1a59b128d66a5ecee81f66');
 const g=c.state.gear!,all=render(kind);get(all,'data-unified-equipment');
 expect(all.filter(n=>n.p['data-gear-slot']!==undefined).map(x=>x.p['data-gear-slot'])).toEqual(GEAR_SLOTS);
 expect(rows(all).map(n=>n.p['data-gear-id']).sort()).toEqual(g.items.map(it=>it.id).sort());
 expect(all.some(n=>n.t.includes('掉落装备 '+bagOccupancy(g)+'/'+GEAR_RULES.capacity))).toBe(true);
 for(const tag of ['signed','loot','all'] as const){
  click(get(render(kind),'data-gear-source',tag));const got=rows(render(kind)).map(n=>n.p['data-gear-id']).sort();
  expect(got).toEqual(g.items.filter(it=>tag==='all'||(tag==='signed')===!!it.storyId).map(it=>it.id).sort());
 }
 const signed=g.items.find(it=>it.storyId==='bell_blade')!,label=content.items.bell_blade.relic!.name;
 change(get(render(kind),'aria-label','查找装备'),label);expect(rows(render(kind)).map(n=>n.p['data-gear-id'])).toEqual([signed.id]);
 expect(get(render(kind),'data-legendary-effect',signed.uniqueEffectId).t).toContain(label);expect(get(render(kind),'data-gear-equip',signed.id).p.disabled).toBe(true);
 const stamp=g.items.find(it=>legacyStoryMark(it,'mage'))!;expect(stamp).toBeTruthy();const imprint=legacyStoryMark(stamp,'mage')!;
 change(get(render(kind),'aria-label','查找装备'),imprint);click(get(render(kind),'data-gear-id',stamp.id));
 expect(get(render(kind),'data-detail-item',stamp.id).t).toContain('旧装承印 · '+imprint);
 click(get(render(kind),'data-pack-supplies'));const supplies=render(kind);expect(supplies.some(n=>n.t.includes('根庭烬印')||n.t.includes(content.items.rootseal.name))).toBe(true);
 expect(get(supplies,'aria-label','成就称号').tag).toBe('select');expect(rows(supplies)).toHaveLength(0);
 expect(writes()).toBe(0);expect(disk.getItem(SAVE_KEY)).toBe(source);
});
it('clicking equip, enhance and reroll costs exactly once and the same signed piece survives a cold restart',()=>{
 const {c,disk}=boot('earned/warehouse.json','38d0f5104be2ae035735f1b421b0f7c79b9755b2d904554a799985a1566fcff9');
 const g=c.state.gear!,it=g.items.find(it=>it.storyId==='bell_blade')!;expect(acceptsGearFor(it,'mage')).toBe(false);
 // Use a real, affordable coat that is not currently equipped, with no free fabricated loot.
 const candidate=g.items.find(i=>!!i.storyId&&acceptsGearFor(i,c.state.classId)&&g.equipped[i.slot]!==i.id&&i.slot==='coat')!;
 const sig=candidate.storyId!,key=candidate.id;const browse=()=>render('inventory',sig),before=c.getLoadout().stats,materials={...g.materials};
 const ordinary=structuredClone(g.items.filter(i=>i.id!==key)),exact=get(browse(),'data-legendary-effect',candidate.uniqueEffectId);
 expect(exact.t).toContain(content.items[sig].relic!.name);expect(get(browse(),'data-signature-stats').t).toBe(storyStatLine(candidate,'mage'));
 expect(browse().some(n=>n.p['data-detail-item']===key)).toBe(true);
 expect(browse().filter(n=>n.lineage.some(a=>a['data-detail-item']===key)&&n.tag==='button').map(n=>n.t)).not.toContain('分解');
 const changes=browse().filter(n=>n.p['data-stat-change']!==undefined);
 expect(changes.length).toBeGreaterThan(0);
 click(get(browse(),'data-gear-equip',key));expect(c.state.gear!.equipped[candidate.slot]).toBe(key);
 expect(Campaign.load(disk)!.state.gear!.equipped[candidate.slot]).toBe(key);
 for(const n of changes){const k=n.p['data-stat-change'] as keyof PlayerStats,unit=['defense','poise','critChance','critDamage','cdr','elemDamage'].includes(k)?100:1;
  expect(n.p['data-value']).toBeCloseTo(((c.getLoadout().stats[k]??0)-(before[k]??0))*unit,1);}
 const cost=enhanceCost(candidate.level,c.relicEnhanceDiscount(candidate.slot))!;click(get(browse(),'data-gear-enhance',key));
 click(get(browse(),'data-gear-reroll',key));const reread=Campaign.load(disk)!.state.gear!,worn=reread.items.find(i=>i.id===key)!;
 expect(worn).toMatchObject({storyId:sig,level:1,uniqueEffectId:candidate.uniqueEffectId,setId:candidate.setId});expect(Object.keys(worn.affixes??{}).length).toBeGreaterThan(0);
 expect(reread.materials).toEqual({iron:materials.iron-cost.iron,cores:materials.cores-cost.cores,dust:materials.dust-cost.dust-GEAR_RULES.rerollDustCost});
 expect(reread.items.filter(i=>i.id!==key)).toEqual(ordinary);expect(gearName(worn,'mage')).toBe(content.items[sig].name);
});
it.each(GEAR_SET_IDS)('%s displays four-piece signature only as equipped at four, and reverts to numeric two-piece when one slot is removed',set=>{
 const {c}=boot('earned/'+set+'-town.json'),g=c.state.gear!,worn=g.items.filter(it=>g.equipped[it.slot]===it.id&&it.setId===set);
 expect(worn).toHaveLength(4);click(get(render(),'data-gear-id',worn[0].id));
 const line=(stage:string,ns:Control[])=>ns.find(n=>n.tag==='dd'&&n.lineage.some(p=>p['data-set-tier']===stage))!;
 const open=render();expect(line('2',open).p['data-active']).toBe(true);expect(line('4',open).p['data-active']).toBe(true);expect(line('4',open).t).toContain(SET_NAMEPLATES[set].title);
 click(get(open,'data-gear-unequip',worn[0].slot));const down=render();
 expect(line('4',down).p['data-active']).toBe(false);expect(line('2',down).p['data-active']).toBe(true);
 click(get(down,'data-build-tab'));const sets=render(),card=sets.find(n=>n.p.className?.toString().startsWith('build-set')&&n.t.includes(GEAR_SETS[set].name+'　已穿 3 件'))!;
 expect(card).toBeDefined();expect(card.t).toContain(SET_NAMEPLATES[set].hint);
});
it('an active expedition can identify the same signed item but cannot move or pay to temper it',()=>{
 const {c,writes}=boot('earned/hearth.json'),it=c.state.gear!.items.find(it=>it.storyId&&acceptsGearFor(it,c.state.classId)&&it.id!==c.state.gear!.equipped[it.slot])!;
 const ns=render('inventory',it.storyId);expect(c.state.route).toBe('dungeon');expect(get(ns,'data-gear-equip',it.id).p.disabled).toBe(true);
 for(const t of ['data-gear-enhance','data-gear-reroll'])expect(get(ns,t,it.id).p.disabled).toBe(true);
 expect(get(ns,'data-legendary-effect',it.uniqueEffectId).t).toContain(content.items[it.storyId!].relic!.name);expect(writes()).toBe(0);
});
it('the real smith sells one signed weapon, the same live item opens from its receipt, and a second checkout is unavailable',()=>{
 const {c}=boot('earned/warehouse.json');const name='bell_rod',receipt=()=>render('shop','smith'),item=content.items[name];
 expect(c.state.inventory[name]??0).toBe(0);const balance=c.state.runes,price=c.price(name,'smith');
 click(get(receipt(),'data-buy',name));const paid=c.state.gear!.items.filter(it=>it.storyId===name);
 expect(paid).toHaveLength(1);expect(c.state.runes).toBe(balance-price);expect(c.state.inventory[name]).toBe(1);
 expect(get(receipt(),'data-buy',name).p.disabled).toBe(true);click(get(receipt(),'data-locate-purchased',name));
 try{const p=runtime.getSnapshot().panels.at(-1)!;expect(p).toMatchObject({kind:'gear',subject:name});
  const opened=render(p.kind,p.subject),card=get(opened,'data-detail-item',paid[0].id);
  expect(card.t).toContain(item.name);expect(get(opened,'data-legendary-effect',item.relic!.effect).t).toContain(item.relic!.name);
  expect(c.state.runes).toBe(balance-price);
 }finally{runtime.closePanel();}
});
it('a fresh journey shows five slots with base weapon and coat, not three invented gold starter rewards',()=>{
 memory.h.clear();const c=runtime.campaign=Campaign.newGame('mage','standard',null);
 const ns=render('inventory');expect(rows(ns)).toHaveLength(0);
 expect(get(ns,'data-gear-slot','weapon').p['aria-label']).toContain(content.items.pilgrim_staff.name);
 expect(get(ns,'data-gear-slot','coat').p['aria-label']).toContain(content.items.pilgrim_coat.name);
 expect(c.state.gear?.items.length??0).toBe(0);expect(ns.some(n=>n.p['data-legendary-effect']!==undefined)).toBe(false);
});

it('renders the exact paid family strength on cold read, while generic loot of the very same family keeps its standard text',()=>{
 const {c,writes}=boot('earned/warehouse.json','38d0f5104be2ae035735f1b421b0f7c79b9755b2d904554a799985a1566fcff9');
 for(const [id,amount] of [['dawn_greatsword','34%'],['tide_astrolabe','32%'],['bell_blade','1.5 秒']] as const){
  const signed=c.state.gear!.items.find(i=>i.storyId===id)!,generic=findUniqueEffect(signed.uniqueEffectId)!;
  click(get(render(),'data-gear-id',signed.id));
  const card=get(render(),'data-legendary-effect',generic.id);expect(card.t).toContain(content.items[id].relic!.name);
  expect(card.t).toContain(amount);expect(card.t).toContain(storyEffectText(id));expect(card.t).not.toContain(generic.summary);
  const random=c.state.gear!.items.find(i=>!i.storyId&&i.uniqueEffectId===generic.id);
  if(id!=='dawn_greatsword'){expect(random).toBeTruthy();click(get(render(),'data-gear-id',random!.id));
   const plain=get(render(),'data-legendary-effect',generic.id);expect(plain.t).toContain(generic.summary);
   expect(plain.t).not.toContain(storyEffectText(id));}
 }
 expect(writes()).toBe(0);
});
