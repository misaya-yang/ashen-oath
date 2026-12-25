import type {PathId} from './advancedArts';
import type {Element,SkillDefinition} from '../shared/types';

function make(path:PathId,name:string,description:string,element:Element,color:string,
 power:number,poiseDamage:number,cooldown:number,duration:number,range:number):SkillDefinition{
 const id=path+'_signature',magic=path==='mage'||path==='elementalist';
 return {id,icon:id,name,description,classId:magic?'mage':'swordsman',kind:'active',
  role:'专属技',branch:'专属技',level:1,cost:0,maxRank:1,rankPower:0,rankCooldown:0,
  effect:'body-flurry',stamina:magic?0:12,mana:magic?13:0,element,color,power,poiseDamage,
  cooldown,duration,range,...(path==='paladin'?{airBonus:.12}:{})};
}

const arts:Record<PathId,SkillDefinition>={
 swordsman:make('swordsman','听锋归鞘','退半步收刀。入鞘时格住来招，转身穿过来敌再斩；没接住则朝前拔刀。','sword','#ffc585',2.25,58,6,.52,194),
 guardian:make('guardian','回城门','飞盾在外时立即召回，把沿途轻敌拖向盾面。持盾时按上下斜切，接住正面攻击后撞开敌人。','physical','#ffda78',2.2,71,6.5,.54,158),
 paladin:make('paladin','逐日凌锋','火刃上挑，命中后再按 4 追到空中砸落。上下修正落点。','fire','#ffd77c',3.05,72,7,.38,158),
 assassin:make('assassin','换影还刃','沿选定方向穿身留影。再按 4 循原路斩回，可留在敌后继续追击。','physical','#d9a5ff',2.85,50,6,.36,232),
 priest:make('priest','回钟摆渡','按上下决定起摆一侧，链锤扫过侧排，再回钩牵到身前，最后当面砸下。','physical','#ff8967',3.2,76,7.5,.69,235),
 mage:make('mage','折星易位','用上下瞄准星井。再按 4 与井换位，沿途牵敌回原处。','arcane','#92c6ff',2.8,50,7,.40,284),
 elementalist:make('elementalist','凝相折光','平放雷束贯线，上键展开冰扇冻住轻敌，下键引爆近身火环突围。','lightning','#94deff',2.45,59,5.8,.41,485),
};

/** A fixed command of the current path, never learnt, ranked or persisted. */
export function signatureArt(path:PathId):SkillDefinition{return arts[path];}
export function isSignatureArt(id:string){return id.endsWith('_signature');}
