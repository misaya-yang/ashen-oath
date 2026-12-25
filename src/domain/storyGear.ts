import {content,type ItemDefinition} from '../data/content';
import type {ClassId} from '../shared/types';
import type {GearItem,GearPage,GearState} from './gear';
import type {GearSlot} from '../data/gearConfig';
import type {CampaignState} from './types';

const bodies=['swordsman','mage'] as const;
const item=(id?:string|null)=>id?content.items[id]:undefined;
export const storyGearId=(storyId:string)=>'story:'+storyId;
export const storyDefinition=(id?:string|null)=>{const a=item(id);return a?.relic?a:undefined;};
export const storySlot=(a:ItemDefinition):GearSlot=>a.kind==='weapon'?'weapon':a.kind==='armor'?'coat':'charm';
export const acceptsGearFor=(it:GearItem,body:ClassId)=>!it.storyId||!item(it.storyId)?.classId||item(it.storyId)?.classId===body;
export function legacyStoryMark(it:GearItem,body:ClassId){return item(it.legacyStory?.[body])?.name;}
export function storyStatLine(it:GearItem,body:ClassId):string{
 const a=item(it.storyId??it.legacyStory?.[body]);if(!a)return '';
 return [a.attack&&'攻击 +'+a.attack,a.hp&&'生命 +'+a.hp,a.defense&&'减伤 +'+a.defense+'%',a.stamina&&'气力 +'+a.stamina,
  a.poiseBonus&&'架势伤害 +'+Math.round(a.poiseBonus*100)+'%'].filter(Boolean).join(' · ');
}
export function storyEffectText(id?:string):string{
 const a=storyDefinition(id)?.relic;if(!a)return '';
 const p=Math.round(a.strength*100)+'%';
 switch(a.effect){
  case 'ember_chain':return '取消衔接使出新招时，该次伤害加成 +'+p+'。';
  case 'executioner_seal':return '命中已破势或生命不高于 40% 的敌人时，伤害加成 +'+p+'。';
  case 'titan_grip':return '体术主动技（抓投、连舞、蓄势或反架）伤害加成 +'+p+'。';
  case 'dawn_draw':return '蓄势释放类技能、剑士重击和拔刀伤害加成 +'+p+'；冷却缩减 +5%。';
  case 'bell_verdict':return '破招时，剩余冷却最长的非觉醒主动技缩短 '+a.strength+' 秒。';
  case 'frost_echo':return '重击或技能击碎冰冻时，恢复 '+p+' 最大气力与星辉；非觉醒主动技冷却各缩短 1 秒。';
  case 'shadow_step':return '常驻暴击率 +'+p+'，暴击伤害 +22%。';
 }
}
export function bagOccupancy(g?:Pick<GearState,'items'>){return g?.items.reduce((n,it)=>n+Number(!it.storyId),0)??0;}

/** Both v1 and v2 can contain a full relic pack plus fixed equipment. Convert only on loading,
 * never in a loadout preview. Separate capacity is bounded by the 23 authored, unique IDs.
 * A collision with an unrelated old user ID changes the new ID, not the player's property. */
function newStoryGear(a:ItemDefinition,used:Set<string>):GearItem{
 const root=storyGearId(a.id);let id=root,n=0;while(used.has(id))id=root+'#'+(++n);
 return {id,storyId:a.id,slot:storySlot(a),rarity:'epic',setId:a.relic!.setId,uniqueEffectId:a.relic!.effect,roll:.5,level:0};
}
export function uniteStoryGear(st:CampaignState,transferOldWorn=false):void{
 const old=st.gear,known=new Set(old?.items.map(i=>i.storyId));
 const owned=Object.keys(st.inventory).filter(k=>st.inventory[k]>0).map(storyDefinition).filter((a):a is ItemDefinition=>!!a);
 if(!owned.length&&!old?.storyUnified)return;
 const g:GearState=old??{version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:0}};
 const missing=owned.filter(a=>!known.has(a.id)),used=new Set([...g.items,...g.overflow??[]].map(i=>i.id));
 if(!missing.length&&g.storyUnified)return;
 const items=[...g.items,...missing.map(a=>{const it=newStoryGear(a,used);used.add(it.id);return it;})];
 const equipped={...g.equipped},pages=g.pages?{...g.pages}:undefined;
 if(transferOldWorn&&!g.storyUnified){
  // Preserve the original active loadout AND each recorded outfit. Attach an old flat bonus only to the
  // concrete, already-selected relic for that slot, never to the whole character or all bag items.
  for(const slot of ['weapon','coat','charm'] as const){
   const reference=(body:ClassId)=>slot==='weapon'?st.books[body].weapon:slot==='coat'?st.equipment.armor:st.equipment.charm;
   const marks:Partial<Record<ClassId,string>>={};
   for(const body of bodies){const id=reference(body),a=storyDefinition(id);if(a&&st.inventory[a.id]>0&&(!a.classId||a.classId===body))marks[body]=a.id;}
   if(!Object.keys(marks).length)continue;
   const fold=(ref:string|undefined)=>{
    const n=items.findIndex(it=>it.id===ref&&it.slot===slot);if(n<0)return false;
    if(!items[n].storyId)items[n]={...items[n],legacyStory:{...items[n].legacyStory,...marks}};
    return true;
   };
   if(!fold(equipped[slot])){
    const signed=items.find(it=>it.storyId&&it.storyId===marks[st.classId]);if(signed)equipped[slot]=signed.id;
   }
   for(const id of ['I','II','III'] as const){
    const page=pages?.[id];if(!pages||!page||fold(page.equipped[slot]))continue;
    const fill:GearPage['legacyFill']={...page.legacyFill};
    for(const body of bodies){
      const signed=items.find(it=>it.storyId&&it.storyId===marks[body]);
      if(signed)fill[body]={...fill[body],[slot]:signed.id};
    }
    if(Object.keys(fill).length)pages[id]={...page,legacyFill:fill};
   }
  }
 }
 st.gear={...g,storyUnified:true,items,equipped,...(pages?{pages}:{})};
}
/** Returns actual worn IDs (including explicitly recorded v2-era fills), never extra stat slots. */
export function outfitSlots(page:GearPage,body:ClassId):GearState['equipped']{
 return {...page.legacyFill?.[body],...page.equipped};
}
export function equippedStorySource(st:CampaignState,slot:'weapon'|'coat'|'charm',body=st.classId){
 const g=st.gear;if(!g?.storyUnified)return storyDefinition(slot==='weapon'?st.books[body].weapon:slot==='coat'?st.equipment.armor:st.equipment.charm);
 const it=g.items.find(p=>p.id===g.equipped[slot]&&p.slot===slot);
 return it&&acceptsGearFor(it,body)?storyDefinition(it.storyId??it.legacyStory?.[body]):undefined;
}
export function syncStoryMirrors(st:CampaignState){
 if(!st.gear?.storyUnified)return;
 const body=st.classId;
 st.books[body].weapon=equippedStorySource(st,'weapon',body)?.id??content.classes[body].startWeapon;
 st.equipment.armor=equippedStorySource(st,'coat')?.id??'pilgrim_coat';
 st.equipment.charm=equippedStorySource(st,'charm')?.id??null;
}
/** A two-class v2 save has one held weapon per base class. Preserve both selections, not simultaneous bonuses. */
export function switchStoryWeapon(st:CampaignState,oldBody:ClassId){
 const g=st.gear,body=st.classId;if(!g?.storyUnified||body===oldBody)return;
 const current=g.items.find(i=>i.id===g.equipped.weapon);
 if(!current||current.storyId){
  const next=g.items.find(i=>i.storyId===st.books[body].weapon&&acceptsGearFor(i,body));
  const equipped={...g.equipped};if(next)equipped.weapon=next.id;else delete equipped.weapon;
  st.gear={...g,equipped};
 }
 syncStoryMirrors(st);
}
