import type {PathId} from './advancedArts';
import type {SkillDefinition} from '../shared/types';

// A short, always available opening move for an unassigned Y. These use
// the job's own weapon frames. They aren't ranks of a locked book skill.
const openings:Record<PathId,[string,string,string,string,Partial<SkillDefinition>]>={
 swordsman:['逆潮双燕','先后放出两道追身回刃，侧移让回程切过另一排。','swallow_blades','blades',
  {hits:2,interval:.19,range:340,speed:660,element:'sword',power:1.07,poiseDamage:23}],
 mage:['折月棱镜','冰光两拍减速，前方留星镜 7 秒。普攻可借镜射星两次。接火术引爆两次，冰术铺雪减速，雷术穿排（先移步引导），星术聚敌。再施此招移镜。','meridian','beam',
  {hits:2,range:392,width:68,element:'frost',slow:1.1,power:1.22,poiseDamage:27}],
 paladin:['引灯裁','刺出一道窄长的圣枪，顶开正面防御并挑起轻敌。','paladin_rise','thrust',
  {waveHeight:112,launch:246,range:196,width:30,distance:22,element:'fire',power:1.39,poiseDamage:37}],
 assassin:['夜雨留针','两枚飞针追向前排，回程把散兵带回双匕之前。','assassin_fan','blades',
  {hits:2,interval:.11,range:315,speed:830,pull:1,element:'physical',power:1.03,poiseDamage:19}],
 guardian:['锁关','踏前锁盾，第一击后短暂招架正面，接住即转为反击机会。无人出手则下压砸地。','guardian_adv_3','body-flurry',
  {distance:78,range:126,hits:2,duration:.39,requiresShield:true,element:'physical',power:1.48,poiseDamage:51}],
 priest:['落锤生火','锤头在身前砸出第一道火浪，再反手震开背后追兵。狂化时第二锤回砸前排。','priest_quake','profession-fronts',
  {hits:2,range:144,radius:106,interval:.17,element:'fire',burn:1.16,power:1.18,poiseDamage:35}],
 elementalist:['霜桥','在身前横架一道霜桥，冻住踏入的杂兵。按上或下将桥移向侧排。','elementalist_spike','profession-fronts',
  {hits:1,range:119,radius:36,duration:1.12,element:'frost',style:'frost-gate',slow:1.2,power:1.25,poiseDamage:27}],
};
const cache=new Map<PathId,SkillDefinition>();
export function freeTechnique(job:PathId){
 const ready=cache.get(job);if(ready)return ready;
 const [name,description,artKey,effect,params]=openings[job],magic=job==='mage'||job==='elementalist';
 const skill:SkillDefinition={id:job+'_free',classId:magic?'mage':'swordsman',artKey,kind:'active',level:1,cost:0,maxRank:1,
    role:'起手',branch:'自由槽',icon:job+'_free',name,description,effect,stamina:magic?0:9,mana:magic?10:0,
    cooldown:4.3,ultimate:false,...params};
 cache.set(job,skill);return skill;
}
export const openingSources=new Map(Object.entries(openings).map(([job,move])=>[job+'_free',move[2]]));
