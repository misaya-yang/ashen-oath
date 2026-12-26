import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import legacyStory from '../../src/data/story-content.json';
import {findUniqueEffect} from '../../src/data/gearEffects';
import {GEAR_RULES,GEAR_SET_IDS} from '../../src/data/gearConfig';
import {bagOccupancy,enhanceGear,freeLootSpace,gearBonuses,gearName,grantGearLoot,inheritGear,itemGearStats,storyEffectText,type GearItem} from '../../src/domain/gear';
import {equippedStorySource,storySlot} from '../../src/domain/storyGear';
import {temperPlan} from '../../src/domain/attunement';
import {freshState} from '../../src/domain/progression';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {PlayerLoadout} from '../../src/shared/types';
import {LEGACY_KEY,SAVE_KEY,type SaveStorage} from '../../src/save/storage';

// This is a pre-expansion v1/v2 stock fixture; it cannot contain future earned keepsakes.
const names=Object.values(content.items).filter(d=>d.relic&&Object.hasOwn(legacyStory.items,d.id));
const money=()=>({iron:500,dust:300,cores:40});
function disk(value:unknown,key=SAVE_KEY){
 const records=new Map([[key,JSON.stringify(value)]]);
 const storage:SaveStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>{records.set(k,v);}};
 return {storage,records};
}
const baseItem=(id:string,slot:GearItem['slot']='weapon'):GearItem=>({id,slot,roll:.48,level:0,rarity:'common'});
const identified=(c:Campaign,id:string)=>c.state.gear!.items.find(item=>item.storyId===id)!;
function oldMixed(){
 const old=freshState();
 for(const def of names)old.inventory[def.id]=1;
 old.books.swordsman.weapon='dawn_greatsword';old.books.mage.weapon='tide_astrolabe';
 old.equipment={armor:'hinge_mail',charm:'blank_signet'};
 old.gear={version:1,materials:money(),equipped:{weapon:'old-1'},items:[baseItem('story:bell_blade'),baseItem('old-1'),baseItem('old-2'),baseItem('boot','boots')],
  pages:{I:{equipped:{weapon:'old-2'}},II:{equipped:{boots:'boot'}}}};
 return old;
}
function actualStrike(b:PlayerLoadout,key:'KeyJ'|'MouseHeavy'){
 const foe={...content.enemies.ashbone,block:0,moves:[],speed:0,hp:10000,poise:10000};
 const sim=new CombatSystem({player:b,width:1420,difficulty:'standard',seed:0,spawn:{x:400,y:445},enemies:[{definition:foe,id:'foe',pack:0,x:470,y:445}]});
 const io=new InputController(new EventTarget() as Window);
 try{
  io.setKey(key,true);
  for(let frame=0;frame<130;frame++){
   if(frame===3)io.setKey(key,false);sim.update(1/60,io.sample());
   const hit=sim.drainEvents().find(p=>p.type==='hit'&&p.actorId==='player'&&p.targetId==='foe'&&!p.data?.secondary);
   if(hit)return {move:hit.moveId,damage:hit.amount!};
  }
  throw new Error('missing real attack contact: '+key);
 }finally{io.dispose();sim.dispose();}
}

describe('FR-M7.1: the same five equipped IDs govern commerce, save data and actual combat',()=>{
 it('all named originals have one distinct signature entry and one immutable real effect; initial basic clothes and blades never mint free legendaries',()=>{
  const old=oldMixed(),{storage}=disk(old),c=Campaign.load(storage)!;
  expect(names).toHaveLength(23);expect(new Set(names.map(d=>d.relic!.name)).size).toBe(23);
  expect(new Set(names.map(d=>d.relic!.effect+'/'+d.relic!.strength)).size).toBe(23);
  for(const d of names){const it=identified(c,d.id);
   expect(it.slot).toBe(storySlot(d));expect(gearName(it)).toBe(d.name);expect(it.setId).toBe(d.relic!.setId);
   expect(GEAR_SET_IDS).toContain(it.setId);expect(findUniqueEffect(it.uniqueEffectId)).toBeDefined();
   expect(storyEffectText(it.storyId)).not.toBe('');expect(itemGearStats(it)).toEqual({});
   expect(temperPlan(it,{kind:'ascend',effect:'cinder_crown'},['u:cinder_crown'])).toBeNull();
  }
  expect(c.state.gear!.items.filter(i=>i.storyId)).toHaveLength(23);
  expect(Campaign.newGame('swordsman','standard',null).state.gear).toBeUndefined();
 });

 it('converts v1 level/stock/forging once, preserves both base-class weapons; no original is credited again after removal and reload',()=>{
  const old={version:1,classId:'swordsman',level:5,weaponLevel:12,armorLevel:8,runes:830,inventory:{hinge_mail:1,blank_signet:1},
   equipment:{weapon:'dawn_greatsword',armor:'hinge_mail',talisman:'blank_signet'},classLoadouts:{mage:{weapon:'tide_astrolabe'}}};
  const {storage,records}=disk(old,LEGACY_KEY);let c=Campaign.load(storage)!;
  expect(c.state.forge).toMatchObject({weapon:12,armor:8});expect(c.state.runes).toBe(830);
  expect(c.state.gear!.equipped).toEqual({weapon:'story:dawn_greatsword',coat:'story:hinge_mail',charm:'story:blank_signet'});
  expect(c.getLoadout().stats.attack).toBe(25+14+60+22);
  expect(c.switchClass('mage')).toBe(true);expect(c.state.gear!.equipped.weapon).toBe('story:tide_astrolabe');
  expect(c.equipRelic('story:dawn_greatsword')).toBe(false);
  expect(c.switchClass('swordsman')).toBe(true);expect(c.state.gear!.equipped.weapon).toBe('story:dawn_greatsword');
  expect(c.removeRelic('weapon')).toBe(true);expect(c.getLoadout().stats.attack).toBe(25+14+60);
  c=Campaign.load(storage)!;expect(c.state.gear!.equipped.weapon).toBeUndefined();expect(c.getLoadout().stats.attack).toBe(99);
  expect(c.state.gear!.items.filter(g=>g.storyId)).toHaveLength(4);expect(records.get(LEGACY_KEY)).toBe(JSON.stringify(old));
 });

 it('full legacy warehouse plus signed catalogue including a pre-existing id collision is lossless; one free regular space still accepts loot',()=>{
  const old=oldMixed(),gear=old.gear!;
  while(gear.items.length<GEAR_RULES.capacity)gear.items.push(baseItem('bag-'+gear.items.length,'boots'));
  gear.overflow=Array.from({length:GEAR_RULES.overflowCapacity},(_,i)=>baseItem('overflow-'+i,'coat'));
  gear.pity={'old-2':72};gear.items[1].locked=true;
  const {storage,records}=disk(old);const original=records.get(SAVE_KEY);
  let c=Campaign.load(storage)!;expect(records.get(SAVE_KEY)).toBe(original);
  const g=c.state.gear!;expect(bagOccupancy(g)).toBe(80);expect(g.items).toHaveLength(103);expect(freeLootSpace(g)).toBe(0);
  expect(identified(c,'bell_blade').id).toBe('story:bell_blade#1');expect(g.items.find(i=>i.id==='story:bell_blade')?.storyId).toBeUndefined();
  expect(g.pity).toEqual({'old-2':72});expect(g.overflow).toEqual(gear.overflow);
  expect(c.salvageRelic('bag-79')).toBe(true);expect(c.claimOverflowRelic('overflow-19')).toBe(true);
  const loot=grantGearLoot(c.state.gear,{source:'boss',runId:'ranked',enemyId:'four',difficulty:'standard',guaranteedEpic:true});
  expect(loot.overflowed).toBe(true);expect(loot.autoSalvaged).toBe(false);
  expect(loot.gear.overflow).toHaveLength(20);c.state.gear=loot.gear;expect(c.save()).toBe(true);c=Campaign.load(storage)!;
  expect(bagOccupancy(c.state.gear)).toBe(80);expect(c.state.gear!.items.filter(i=>i.storyId)).toHaveLength(23);expect(c.state.gear!.items.find(i=>i.id==='old-1')?.locked).toBe(true);
 });

 it('old saved outfits retain both v2 ledgers on each body; empty v2 preset slots resolve to real signed pieces, then new presets can leave them genuinely empty',()=>{
  const old=oldMixed(),{storage}=disk(old);let c=Campaign.load(storage)!;
  const originalStats=c.getLoadout().stats;
  expect(c.changeOutfit('I')).toBe(true);expect(c.state.gear!.equipped.weapon).toBe('old-2');
  expect(c.getLoadout().stats).toEqual(originalStats);
  expect(c.switchClass('mage')).toBe(true);expect(equippedStorySource(c.state,'weapon')?.id).toBe('tide_astrolabe');
  expect(c.changeOutfit('II')).toBe(true);expect(c.state.gear!.equipped).toEqual({weapon:'story:tide_astrolabe',coat:'story:hinge_mail',charm:'story:blank_signet',boots:'boot'});
  expect(c.switchClass('swordsman')).toBe(true);expect(c.state.gear!.equipped.weapon).toBe('story:dawn_greatsword');
  expect(c.removeRelic('coat')).toBe(true);expect(c.saveOutfit('II')).toBe(true);expect(c.equipRelic(identified(c,'hinge_mail').id)).toBe(true);
  expect(c.changeOutfit('II')).toBe(true);expect(c.state.gear!.equipped.coat).toBeUndefined();
  c=Campaign.load(storage)!;expect(c.state.gear!.equipped.coat).toBeUndefined();expect(c.changeOutfit('II')).toBe(true);expect(c.getLoadout().stats.maxHp).toBe(220+66);
 });

 it('the legacy dual-worn flat lives on one physical relic: removal, crafting, selection and rejected duplicate purchases never collect it twice',()=>{
  const c=Campaign.load(disk(oldMixed()).storage)!,base=c.getLoadout().stats.attack;expect(c.state.gear!.equipped.weapon).toBe('old-1');
  expect(c.removeRelic('weapon')).toBe(true);const bare=c.getLoadout().stats.attack;expect(bare).toBe(25);expect(bare).toBeLessThan(base);
  expect(c.equipItem('dawn_greatsword')).toBe(true);expect(c.getLoadout().stats.attack).toBe(bare+22);
  expect(c.equipRelic('old-1')).toBe(true);expect(c.getLoadout().stats.attack).toBe(base);expect(c.getLoadout().uniqueEffects).not.toContain('dawn_draw');
  expect(c.equipItem('dawn_greatsword')).toBe(true);const original=identified(c,'dawn_greatsword');
  expect(inheritGear(c.state.gear,original.id,'old-2')).toBeNull();expect(c.salvageRelic(original.id)).toBe(false);
  expect(temperPlan({...original,affixes:{critPct:1}},{kind:'refine',from:'critPct',to:'attackPct'},[])?.item).toMatchObject({storyId:original.storyId,uniqueEffectId:'dawn_draw',affixes:{attackPct:expect.any(Number)}});
 });

 it('paid pity carries across a read but a guaranteed enhancement consumes it and cannot guarantee the next level again',()=>{
  const c=Campaign.load(disk(oldMixed()).storage)!,g=c.state.gear!,target=identified(c,'bell_blade');
  const prepared={...g,items:g.items.map(i=>i.id===target.id?{...i,level:6}:i),pity:{[target.id]:100},materials:money()};
  const first=enhanceGear(prepared,target.id,()=>.999)!;expect(first.success).toBe(true);expect(first.gear.pity?.[target.id]).toBeUndefined();
  const second=enhanceGear(first.gear,target.id,()=>.999)!;expect(second.success).toBe(false);expect(second.gear.pity?.[target.id]).toBeGreaterThan(0);
 });
 it('vault union keeps main identity and higher paid level, copies a missing affix and never loans old combined body stats to the other campaign',()=>{
  const a=oldMixed(),{storage:main}=disk(a),b=freshState('mage');
  b.inventory.tide_astrolabe=1;b.books.mage.weapon='tide_astrolabe';b.gear={version:1,items:[baseItem('unique-vault-random')],equipped:{weapon:'unique-vault-random'},materials:{iron:0,dust:0,cores:0}};
  const {storage:vault}=disk(b),src=Campaign.load(vault)!;const member=identified(src,'tide_astrolabe');member.level=6;member.affixes={maxMana:19};member.locked=true;src.save();
  const source=vault.getItem(SAVE_KEY);const receipt=Campaign.mergeVaultIntoMain(main,vault,true);expect(receipt?.pending).toBe(false);
  const dest=Campaign.load(main)!;expect(dest.state.gear!.items.filter(x=>x.storyId==='tide_astrolabe')).toHaveLength(1);expect(identified(dest,'tide_astrolabe')).toMatchObject({level:6,affixes:{maxMana:19},locked:true});
  const ordinary=dest.state.gear!.items.find(i=>i.id==='v:unique-vault-random');expect(ordinary).toBeDefined();expect(ordinary?.legacyStory).toBeUndefined();
  expect(vault.getItem(SAVE_KEY)).toBe(source);const bytes=main.getItem(SAVE_KEY);expect(Campaign.mergeVaultIntoMain(main,vault,true)?.mergedItems).toBe(0);expect(main.getItem(SAVE_KEY)).toBe(bytes);
 });

 it('only the active body supplies a signed family and the highest same-family magnitude wins; ordinary legendaries keep their old floor',()=>{
  const c=Campaign.load(disk(oldMixed()).storage)!,g=c.state.gear!;
  const scarf=identified(c,'salt_scarf'),mail=identified(c,'frost_mail'),staff=identified(c,'tide_astrolabe');
  const worn={...g,equipped:{charm:scarf.id,coat:mail.id,weapon:staff.id}};
  expect(gearBonuses(worn,'mage').signatures.frost_echo).toBe(.32);
  expect(gearBonuses(worn,'swordsman').signatures.frost_echo).toBe(.22);
  const ordinary:GearItem={...baseItem('regular-boot','boots'),rarity:'epic',uniqueEffectId:'frost_echo'};
  expect(gearBonuses({...g,items:[...g.items,ordinary],equipped:{charm:scarf.id,boots:ordinary.id}},'mage').signatures.frost_echo).toBe(.20);
 });

 it('smith Bell blade cancels 1.5 s of a real current non-awakening cooldown on an enemy windup; ordinary J against idle gets no credit',()=>{
  const raw=JSON.parse(readFileSync(new URL('../v2/fixtures/cxrp-swordsman-native-ending.raw.json',import.meta.url),'utf8'));
  const c=Campaign.load(disk(raw).storage)!;expect(c.buy('bell_blade','smith')).toBe(true);expect(c.equipRelic(identified(c,'bell_blade').id)).toBe(true);
  const signed=c.getLoadout();
  function observe(windup:boolean,enabled:boolean){
   const book=enabled?signed:{...signed,uniqueEffects:[],signatureStrength:undefined};
   const foe={...content.enemies.ashbone,block:0,moves:windup?[{...content.enemies.ashbone.moves[0],windup:1.15}]:[],speed:0,hp:10000,poise:10000};
   const sim=new CombatSystem({player:book,width:1420,difficulty:'standard',seed:0,spawn:{x:400,y:445},enemies:[{definition:foe,id:'foe',pack:0,x:470,y:445}]});
   const io=new InputController(new EventTarget() as Window);
   try{
    if(windup){
     for(let t=0;t<180&&sim.enemies[0].action?.phase!=='startup';t++)sim.update(1/60,io.sample());
     expect(sim.enemies[0].action?.phase).toBe('startup');
    }
    // Identical live cooldown debt isolates the break refund; shorter/awakening debts must not be consumed.
    sim.player.cooldowns.cinder_slash=7;sim.player.cooldowns.sky_break=5;sim.player.cooldowns.oath_wake=14;
    io.setKey('KeyJ',true);io.setKey('KeyJ',false);
    for(let t=0;t<80;t++){
     sim.update(1/60,io.sample());const h=sim.drainEvents().find(e=>e.type==='hit'&&e.actorId==='player'&&e.targetId==='foe');
     if(h)return {counter:h.data?.counterHit,cool:sim.player.cooldowns.cinder_slash,short:sim.player.cooldowns.sky_break,wake:sim.player.cooldowns.oath_wake};
    }
    throw new Error('missing J contact');
   }finally{io.dispose();sim.dispose();}
  }
  const normal=observe(false,false),idle=observe(false,true);expect(idle).toEqual(normal);expect(idle.counter).toBe(false);
  const control=observe(true,false),proc=observe(true,true);expect(proc.counter).toBe(true);
  expect(control.cool-proc.cool).toBeCloseTo(1.5,7);expect(proc.short).toBe(control.short);expect(proc.wake).toBe(control.wake);
 });
 it('original smith-purchased Dawn directly boosts a real bound heavy hit by 34%, not a tap or generic 26%; unequipping revokes the signature',()=>{
  const raw=JSON.parse(readFileSync(new URL('../v2/fixtures/cxrp-swordsman-native-ending.raw.json',import.meta.url),'utf8'));
  const c=Campaign.load(disk(raw).storage)!;expect(c.buy('dawn_greatsword','smith')).toBe(true);
  expect(c.equipRelic(identified(c,'dawn_greatsword').id)).toBe(true);
  const book=c.getLoadout(),untagged={...book,uniqueEffects:[],signatureStrength:undefined};
  expect(book.signatureStrength?.dawn_draw).toBe(.34);
  const signed=actualStrike(book,'MouseHeavy'),plain=actualStrike(untagged,'MouseHeavy');
  expect(signed.move).toBe('sword_heavy');expect(plain.move).toBe(signed.move);
  expect(Math.abs(signed.damage/plain.damage-1.34)).toBeLessThan(.016);
  expect(actualStrike(book,'KeyJ')).toEqual(actualStrike(untagged,'KeyJ'));
  expect(c.removeRelic('weapon')).toBe(true);expect(c.getLoadout().signatureStrength?.dawn_draw).toBeUndefined();
 });
});
