import {acceptsGearFor,equipGear,gearName,type GearItem} from '../domain/gear';
import {skillCooldown} from '../domain/skillCooldown';
import {content} from '../data/content';
import {currentLoadout,ROOT_IMPRINTS,selectedRootImprint} from '../domain/progression';
import type {CampaignState,RootImprintId,SkillBook} from '../domain/types';
import {BINDINGS,keyLabel,keyboardLabel,skillControls,type InputController} from '../game/combat/bindings';
import type {ClassId,PlayerLoadout,SkillDefinition} from '../shared/types';

type Bindings=Pick<InputController,'keyboardFor'>|null;
export function boundSkillKeys(input?:Bindings){
 return skillControls.slice(0,5).map(c=>keyLabel(input?.keyboardFor(c)??BINDINGS[c][0]));
}
export const SKILL_KEYS=boundSkillKeys();
export function boundSkillKey(book:Pick<SkillBook,'equipped'|'skills'>,id:string,input?:Bindings):string|null{
 const slot=book.equipped.indexOf(id),c=skillControls[slot];
 return book.skills[id]>0&&slot<5&&c?keyLabel(input?.keyboardFor(c)??BINDINGS[c][0]):null;
}
export function mageRelayBindings(book:Pick<SkillBook,'equipped'|'skills'>,input?:Bindings){
 return (['rime_bolt','spark_chain'] as const).map(id=>({id,name:content.skills[id].name,key:boundSkillKey(book,id,input),learned:book.skills[id]>0}));
}

export function liveSkillCooldown(skill:SkillDefinition,rank:number,passives:PlayerLoadout['passives'],cdr=0):number|null{
 return skill.kind==='active'?skillCooldown(skill,rank,passives,cdr):null;
}

export function rootImprintTactic(id:RootImprintId,classId:ClassId,input?:InputController|null):string{
 const light=keyboardLabel('light',input);
 if(id==='counter')return '面向敌人按 '+keyboardLabel('parry',input)+' 招架，成功后立刻按 '+light+'。反击命中时，只波及紧邻目标的一名敌人。';
 const gesture=(classId==='mage'?'折光步':'翻滚')+'（'+keyboardLabel('dodge',input)+'）';
 return '用'+gesture+'闪过攻击，立刻按 '+light+'。攻击者仍在附近且有距离时才追一步；空闪不触发。'+(classId==='mage'?'折光步是闪避，不是技能折镜步。':'');
}
export function equippedImprintTip(state:CampaignState,input?:InputController|null){
 const option=ROOT_IMPRINTS.find(o=>o.id===selectedRootImprint(state));if(!option)return null;
 return {name:option.name,description:rootImprintTactic(option.id,state.classId,input)};
}

type Stat=keyof PlayerLoadout['stats'];
const compareStats=[['attack','攻击'],['defense','减伤'],['maxHp','生命上限'],['maxStamina','气力上限'],['maxMana','星辉上限'],['poise','架势']] as const satisfies ReadonlyArray<readonly [Stat,string]>;

/** Simulate a single equip, without editing mirrors or any live inventory/save.
 * The same assembled sheet feeds the fight, the workbench and the story guide. */
export function previewRelic(state:CampaignState,it:GearItem,training=false){
 if(!acceptsGearFor(it,state.classId))return null;
 const equipped=equipGear(state.gear,it.id);if(!equipped)return null;
 return {before:currentLoadout(state,training).stats,after:currentLoadout({...state,gear:equipped},training).stats};
}
export function equipmentImpact(state:CampaignState,id:string,training=false){
 const gear=state.gear,it=gear?.items.find(p=>p.storyId===id);if(!gear||!it)return null;
 const diff=previewRelic(state,it,training);if(!diff)return null;
 const old=gear.items.find(p=>p.id===gear.equipped[it.slot]);
 return {replaces:old?gearName(old,state.profession??state.classId):null,delta:compareStats.flatMap(([key,label])=>{
  const value=Math.round((diff.after[key]-diff.before[key])*(key==='defense'?100:1)*100)/100;
  return value?[{label,value,unit:key==='defense'?'个百分点':''}]:[];
 })};
}
