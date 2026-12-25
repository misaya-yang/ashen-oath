import {advancedSkillsFor,type PathId} from './advancedArts';
import {schools,lessonId,isLesson} from './lessons';
import {PROFESSIONS} from './professions';
import {content} from './content';
import type {SkillDefinition} from '../shared/types';

const catalog=new Map<PathId,SkillDefinition[]>();
function lessonRole(effect:string){
  switch(effect){
    case 'slash':return '横斩';
    case 'thrust':return '突刺';
    case 'launch':return '挑空';
    case 'hold-release':return '蓄力';
    case 'steerable-chain':return '连突';
    case 'body-grab':return '擒拿';
    case 'body-flurry':return '连击';
    case 'dash':case 'blink':case 'profession-shadow':return '位移';
    case 'ward':return '护幕';
    case 'profession-stance':case 'profession-fury':return '强化';
    case 'profession-echo':return '留影';
    case 'stance-counter':case 'counter':return '防反';
    case 'profession-quake':case 'air-plunge-combo':case 'plunge':return '下砸';
    case 'profession-collapse':case 'vortex':return '聚怪';
    case 'profession-fronts':case 'wave':return '推线';
    case 'fan':return '散射';
    case 'beam':return '贯穿';
    case 'chain':return '连锁';
    case 'meteor':case 'pillar':return '落击';
    case 'projectile':case 'bolt':case 'orb':case 'blades':case 'profession-shield':return '远袭';
    default:return '范围';
  }
}
// Resolve only the active path. Avoid loading the profession or sprite registries
// during static module initialization.
export function lessonsFor(path:PathId){
  const existing=catalog.get(path);
  if(existing)return existing;
  const base=path==='swordsman'||path==='mage'?Object.values(content.skills).filter(s=>s.classId===path):PROFESSIONS[path].skills;
  const originals=[...base,...advancedSkillsFor(path)];
  const lessons:SkillDefinition[]=[];
  for(const school of schools[path])for(const [name,level,source,description,options] of school.moves){
    const original=originals.find(s=>s.id===source&&s.kind==='active'&&!s.ultimate);
    if(!original)throw new Error('招式缺少动作 '+path+' / '+name+' / '+source);
    const id=lessonId(path,lessons.length);
    lessons.push({...original,...options,id,name,level,description,branch:school.name,artKey:source,
      icon:options.icon??original.icon??source,cost:1,maxRank:3,rankPower:.1,rankCooldown:.04,
      default:false,requiresBoss:null,prerequisites:[],ultimate:false,role:lessonRole(options.effect??original.effect),unlockLevel:level});
  }
  catalog.set(path,lessons);return lessons;
}

export function findLesson(id:string,path?:PathId){
  if(!isLesson(id))return;
  return lessonsFor(path??id.split('_')[0] as PathId).find(s=>s.id===id);
}
