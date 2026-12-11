import {auxiliaryArts,auxiliaryStart} from '../data/auxiliaryArts';
import {keyboardLabel,skillControls,type InputController,type KeyboardControl} from '../game/combat/bindings';
import type {PlayerLoadout,ProfessionId} from '../shared/types';

type Path='mage'|ProfessionId;
type Cue={title:string;summary:string;steps:readonly (readonly [label:string,source:KeyboardControl|readonly string[]])[]};
export const combatRouteGuide:Record<Path,Cue>={
 mage:{title:'落涡定线',summary:'法弹命中后，按上或下选择冰涡落在哪条纵深，别只朝原处扔。',
   steps:[['法弹命中','light'],['选纵深','up'],['选纵深','down'],['放冰涡',['aux_frost_sink','winter_well']]]},
 paladin:{title:'追斩浮空',summary:'用圣刃的近身部分实际挑空，再抬火浪追同一个空中目标。',
   steps:[['挑空',['paladin_rise']],['空中追斩',['paladin_flame']]]},
 assassin:{title:'返影退步',summary:'真绕到敌人背后后，朝起手点方向闪避，沿原路退出。',
   steps:[['穿背',['assassin_backstab']],['闪回','dodge']]},
 guardian:{title:'余盾横推',summary:'壁垒真的接住伤害后，再用震击花掉余盾，把正面的敌人推开。',
   steps:[['接住攻击',['guardian_wall']],['消耗余盾横推',['guardian_crush']]]},
 priest:{title:'回拽落锤',summary:'先按实把敌人拖进锤距，再往拉近的地方砸，换成近处重破势。',
   steps:[['拉回近敌',['priest_hook']],['近处落锤',['priest_quake']]]},
 elementalist:{title:'冰敌引雷',summary:'棱阵给敌人挂上冰后让雷先追它，少跳一段，优先碎它的架势。',
   steps:[['棱阵挂冰',['elementalist_spike']],['定点引雷',['elementalist_thunder']]]},
};

export function routeGuideKeys(cue:Cue,book:PlayerLoadout,input?:Pick<InputController,'keyboardFor'|'sharesDodgeShifts'>|null){
 const aux=auxiliaryArts(book);
 return cue.steps.map(([label,source])=>{
  if(typeof source==='string')return {label,key:keyboardLabel(source,input)};
  const keys=source.flatMap(id=>{
   const main=book.equipped.indexOf(id),extra=aux.findIndex(a=>a.id===id);
   const c=skillControls[main>=0?main:extra>=0?extra+auxiliaryStart:-1];
   return c?[keyboardLabel(c,input)]:[];
  });
  return {label,key:keys.length?keys.join(' / '):null};
 });
}
