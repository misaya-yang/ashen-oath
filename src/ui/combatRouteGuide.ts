import {pageNames} from '../domain/skillPages';
import {quickSlots,quickSlotFor} from './quickSlots';
import {keyboardLabel,skillControls,type InputController,type KeyboardControl} from '../game/combat/bindings';
import type {PlayerLoadout,ProfessionId} from '../shared/types';

type Path='mage'|ProfessionId;
type Cue={title:string;summary:string;steps:readonly (readonly [label:string,source:KeyboardControl|readonly string[]])[]};
export const combatRouteGuide:Record<Path,Cue>={
 mage:{title:'落涡定线',summary:'法弹命中后，朝面向按住方向再放冰涡。冰涡落在命中点和旁边敌人之间，能同时卷入两路。',
   steps:[['法弹命中','light'],['面朝左','left'],['或面朝右','right'],['放冰涡',['aux_frost_sink','winter_well']]]},
 paladin:{title:'追斩浮空',summary:'用圣刃的近身部分实际挑空，再抬火浪追同一个空中目标。',
   steps:[['挑空',['paladin_rise']],['空中追斩',['paladin_flame']]]},
 assassin:{title:'返影退步',summary:'真绕到敌人背后后，朝起手点方向闪避，沿原路退出。',
   steps:[['穿背',['assassin_backstab']],['闪回','dodge']]},
 guardian:{title:'余盾横推',summary:'壁垒接住伤害后，按住面朝的方向再用震击，花掉余盾横推。',
   steps:[['接住攻击',['guardian_wall']],['面朝左','left'],['或面朝右','right'],['消耗余盾横推',['guardian_crush']]]},
 priest:{title:'回拽落锤',summary:'铁链命中把敌人拉近后，按住面朝的方向再落锤，舍掉远端余波，换近处重破势。',
   steps:[['拉回近敌',['priest_hook']],['面朝左','left'],['或面朝右','right'],['近处落锤',['priest_quake']]]},
 elementalist:{title:'冰敌引雷',summary:'棱阵给敌人挂上冰后让雷先追它，少跳一段，优先碎它的架势。',
   steps:[['棱阵挂冰',['elementalist_spike']],['定点引雷',['elementalist_thunder']]]},
};

export function routeGuideKeys(cue:Cue,book:PlayerLoadout,input?:Pick<InputController,'keyboardFor'|'sharesDodgeShifts'>|null){
 const aux=quickSlots(book);
 return cue.steps.map(([label,source])=>{
  if(typeof source==='string')return {label,key:keyboardLabel(source,input)};
  const keys=source.flatMap(id=>{
   const main=book.equipped.indexOf(id);
   const c=skillControls[main>=0?main:quickSlotFor(aux,id)];
   if(c)return [keyboardLabel(c,input)];
   const reserve=book.reserveSkills?.indexOf(id)??-1;
   if(reserve<0)return [];
   const page=pageNames[1+Math.floor(reserve/4)],key=keyboardLabel(skillControls[reserve%4],input);
   return ['第'+page+'页 · '+key];
  });
  return {label,key:keys.length?keys.join(' / '):null};
 });
}
