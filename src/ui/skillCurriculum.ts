import type {ClassId,PlayerLoadout,SkillDefinition} from '../shared/types';
import type {PathId} from '../data/advancedArts';
import {content} from '../data/content';
import {combatRouteGuide,routeGuideKeys} from './combatRouteGuide';
import type {InputController} from '../game/combat/bindings';

type Heritage={title:string;cue:string;ids:readonly string[]};
const sword=(title:string,cue:string,ids:string):Heritage=>({title,cue,ids:ids.split(' ')});
const mage=(title:string,cue:string,branch:string):Heritage=>({title,cue,ids:Object.values(content.skills).filter(a=>a.classId==='mage'&&a.kind==='active'&&a.branch===branch).map(a=>a.id)});
/** Editorial shelves, not a new progression tree. A book or a folio always stores the original move ID. */
export const heritageSchools:Record<ClassId,readonly Heritage[]>={
 swordsman:[
  sword('连斩游击','切进、出剑，留一步抽身','cinder_slash ashen_step reed_wave returning_wave moon_thrust silent_wheel shore_break ember_lance'),
  sword('浮空御剑','挑起目标，让下一剑追上去','sky_break ember_hook grave_dive swallow_blades needle_rain sword_recall sword_comet oath_wake'),
  sword('破势镇阵','稳住脚下，重击破开架势','root_shatter bell_counter moon_tide frost_storm sun_fall orbit_ward star_cage sword_altar'),
 ],
 mage:[
  mage('炎术 · 燃地爆发','用火封路，等敌人踏进爆点','炎术'),
  mage('霜术 · 定身控场','减速聚敌，留出施法距离','霜术'),
  mage('雷术 · 贯线传导','让雷穿过密集的敌阵','雷术'),
 ],
};
const identity:Record<PathId,string>={
 swordsman:'贴身剑势',mage:'星辉与控场',paladin:'近身浮空追击',assassin:'穿背进退',
 guardian:'架盾蓄势',priest:'铁链控距',elementalist:'元素接力',
};
export function comboCard(path:PathId,book:PlayerLoadout,input?:Pick<InputController,'keyboardFor'|'sharesDodgeShifts'>|null){
 const cue=path==='swordsman'?{title:'普攻接斩',summary:'让普攻先命中，再用余烬斩追上同一目标。',steps:[['普攻命中','light'],['近身接斩',['cinder_slash']]] as const}:combatRouteGuide[path];
 // The two facing directions are alternatives on a single beat, never two successive commands.
 const raw=routeGuideKeys(cue,book,input),steps=raw.flatMap((v,i)=>{
  if(v.label==='或面朝右')return [];
  if(v.label==='面朝左'&&raw[i+1]?.label==='或面朝右')return [{label:'按住面向',key:[v.key,raw[i+1].key].join(' / ')}];
  return [v];
 });
 return {name:identity[path],title:cue.title,summary:cue.summary,steps};
}
export const catalogueOf=(art:SkillDefinition,job:boolean,lessons:readonly {id:string}[])=>art.ultimate?'觉醒':art.kind==='passive'?'被动':lessons.some(a=>a.id===art.id)?'小招 '+lessons.length:art.branch==='本体进阶'?'本体进阶':job?'基础':'流派';
