import {signatureArt} from './signatureArts';
import {freeTechnique} from './freeTechniques';
import {content} from './content';
import type {ClassId, PlayerLoadout, SkillDefinition} from '../shared/types';

export const auxiliaryControls=['slot5','slot6','slot7','slot8'] as const;
export const auxiliaryStart=5;
// Three saved U/I/O/P pages already occupy logical slots 8 through 19.
export const reserveStart=8;
export const signatureSlot=20;
export const freeSlot=21;
export const closeFollowArt='aux_wandering_edges';

export const starterArtFootprints={
  cinderSlash:{sectorSlope:.78,nearDepth:25,rearAllowance:12,height:88,damage:.62,poise:.65,knock:104},
  rimeStep:{wakeRadius:114,height:108,damage:.55,poise:.55},
  sparkChain:{coreArcs:3,firstDamage:.55,coreRelayDamage:.225,wideRelayDamage:.13},
} as const;

// Level-one techniques borrow the corresponding weapon and spell drawings.
// These ranks are available in combat without learning the advanced arts.
const auxiliaryPractice:Record<ClassId,readonly SkillDefinition[]>={
  swordsman:[
    practice('aux_coal_hook','拾烬索','ember_hook','把直线上的第一名敌兵拉到挥剑距离，便于挑月浮空。',{power:.85,range:474,width:19,stamina:12,cooldown:4.5,poiseDamage:42}),
    practice('aux_heel_quake','踏烬震','root_shatter','向四周掀起地裂，击退并短暂浮空近处敌人。拾烬索拉近后，向前踏地可收住击退、挑高接斩。',{power:1.55,range:214,radius:214,stamina:18,cooldown:6,poiseDamage:47}),
    practice(closeFollowArt,'贴锋斩','swallow_blades','贴身回斩，不放飞剑。砍中或破盾后可提前用 J 接普攻；挥空或被挡要先收刀。',{effect:'slash',hits:1,interval:undefined,speed:undefined,power:1.82,range:114,width:40,distance:17,stamina:14,cooldown:5.5,poiseDamage:35,role:'贴身接斩'}),
  ],
  mage:[
    practice('aux_brazier_fan','烛火扇','kiln_fan','张开五道火舌扫过前方多条纵深，护幕未碎时向前收束火扇，命中后可向前接移井。',{hits:5,power:1.55,range:440,width:18,spread:.115,mana:13,cooldown:4.5,poiseDamage:24}),
    practice('aux_frost_shell','薄霜护幕','ice_mirror','凝出三秒护幕，吸收相当于生命上限 18% 的伤害。',{style:'wide-ward',radius:89,duration:3,wardFraction:.18,mana:14,cooldown:7}),
    practice('aux_frost_sink','凝霜涡','winter_well','把前方散开的杂兵卷向冰涡，在三次冻击中聚拢目标。',{power:1.36,range:425,radius:204,duration:1.6,hits:3,pull:248,mana:16,cooldown:6.5,poiseDamage:27}),
  ],
};

function practice(id:string,name:string,template:string,description:string,options:Partial<SkillDefinition>):SkillDefinition{
  return {...content.skills[template],...options,id,name,description,icon:template,artKey:template,
    level:1,cost:0,maxRank:1,requiresBoss:null,prerequisites:[],ultimate:false};
}

export const auxiliaryPracticeArts=auxiliaryPractice;
const practiceClips=new Map(Object.values(auxiliaryPractice).flat().map(skill=>[skill.id,skill.artKey!]));
export const auxiliaryVisualMove=(id:string)=>id===closeFollowArt?'ground_2':practiceClips.get(id)??id;

// Pins refer to learned arts, never to a saved copy of a skill's stats.
// Reserve the pinned slots before filling the gaps, so assigning the second
// automatic choice to key 3 cannot make it appear twice.
export function quickArts(book:PlayerLoadout){
  const ready=book.skillDefinitions.filter(skill=>skill.kind==='active'&&!skill.ultimate&&
    skill.classId===book.classId&&(book.skills[skill.id]??0)>0&&!book.equipped.includes(skill.id)&&!book.reserveSkills?.includes(skill.id));
  const candidates=book.profession?ready:[...ready,
    ...auxiliaryPractice[book.classId].filter(skill=>!(book.skills[skill.artKey!] > 0))];
  const role=book.profession??book.classId;
  const pins=book.numberPins;
  const fixed=Array.from({length:4},(_,i)=>ready.find(s=>s.id===pins?.[i]&&pins.indexOf(s.id)===i));
  const options=candidates.filter(s=>!fixed.includes(s));
  const free=fixed[3]??freeTechnique(role);
  if(fixed[3])options.push(freeTechnique(role));
  // A veteran can move every spare skill into a V page. Keep those moves
  // available on the permanent row with their original shared cooldown.
  for(const id of book.reserveSkills??[]){
    if(options.length>=3)break;
    const art=id&&book.skillDefinitions.find(s=>s.id===id&&!s.ultimate&&s.kind==='active'&&book.skills[id]>0);
    if(art&&!options.includes(art)&&!fixed.includes(art))options.push(art);
  }
  let next=0;
  const numbered=fixed.slice(0,3).map(s=>s??options[next++]).filter((s):s is SkillDefinition=>!!s);
  return {numbered,free,signature:signatureArt(role)};
}
export function auxiliaryArts(book:PlayerLoadout):readonly SkillDefinition[]{
  return quickArts(book).numbered;
}
export function numberArts(book:PlayerLoadout):readonly SkillDefinition[]{
  const {numbered,signature}=quickArts(book);
  return [...numbered,signature];
}

// The two original paths unlock their first awakening during the story.
// Give an empty G a real, smaller technique without buying any ranks,
// pretending to have a boss kill, or replacing the blood moon finisher.
export const firstOath:Record<ClassId,SkillDefinition>={
 swordsman:practice('aux_ash_fall','踏炭断流','grave_dive','跃过前排，落剑砸开敌群。装备觉醒后自动让出此槽。',{
  effect:'air-plunge-combo',style:'oath-fall',power:2.12,distance:173,range:180,radius:150,
  element:'fire',cooldown:11,poiseDamage:54,stamina:20,role:'初誓',branch:'初誓',hits:1,
 }),
 mage:practice('aux_dawn_well','晨星涌泉','hearth_pillar','在敌脚下升起三道星火。首波挑空，余焰连续追击。装备觉醒后自动让出此槽。',{
  effect:'pillar',style:'dawn',power:2.18,range:367,radius:144,hits:3,interval:.19,duration:.81,
  element:'fire',cooldown:11,poiseDamage:48,mana:19,launch:265,role:'初誓',branch:'初誓',
 }),
};
for(const skill of Object.values(firstOath))practiceClips.set(skill.id,skill.artKey!);
