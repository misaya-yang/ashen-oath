import {useState,type CSSProperties,type Ref} from 'react';
import {content} from '../data/content';
import {PROFESSIONS} from '../data/professions';
import {isProfession} from '../domain/professionBars';
import {BINDINGS,keyLabel,skillControls} from '../game/combat/bindings';
import {runtime} from '../game/Runtime';
import {bust,type PathId} from './ProfessionSelect';
import {Icon} from './components';
import {combatRouteGuide} from './combatRouteGuide';

// Two actionable opening decisions per discipline. The names/icons/keys are
// looked up in the actual starting bar, never inferred from class flavour.
const fieldNotes={
 swordsman:{style:'近战 · 接斩',color:'#ebba7a',lesson:'先对齐脚下的战线。敌远放剑气，贴近后用轻击接斩。',pair:[3,0],uses:['穿线','追斩']},
 mage:{style:'法术 · 冰雷',color:'#9fdbf2',lesson:'先用霜针留住同线敌人，再用跳雷收拾扎堆的目标。',pair:[1,2],uses:['留霜','跳雷']},
 paladin:{style:'近战 · 浮空',lesson:'圣刃把近敌挑离地面；后排仍在同线，就让火浪贯过去。',pair:[0,1],uses:['挑空','贯穿']},
 assassin:{style:'机动 · 背袭',lesson:'正面难打就穿到背后。让遗影缠住敌人，自己换位再出刀。',pair:[1,3],uses:['穿背','追击']},
 guardian:{style:'防御 · 反震',lesson:'迎着重击立壁，让敌人撞出反震，再顶盾穿过人群。',pair:[1,2],uses:['护身','冲阵']},
 priest:{style:'重击 · 拉拽',lesson:'远敌不要追。用链把同线敌人拉进锤距，随后落锤击倒。',pair:[1,0],uses:['拉近','击倒']},
 elementalist:{style:'远程 · 聚爆',lesson:'先把散敌拉进引力井，再让跳雷从一名敌人传到下一名。',pair:[3,2],uses:['聚敌','传雷']},
} as const;
export const pickerPaths=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'] as const;

function pathInfo(id:PathId){
 const notes=fieldNotes[id];
 if(isProfession(id)){
  const job=PROFESSIONS[id];return {id,...notes,name:job.name,color:job.color,job,base:null};
 }
 const base=content.classes[id];return {id,...notes,name:base.name,color:fieldNotes[id].color,job:null,base};
}
function startingMoves(info:ReturnType<typeof pathInfo>){
 const {job,base}=info;
 return info.pair.map((slot,i)=>{
   const key=base?.initialHotbar[slot],skill=job?job.skills[slot]:key?content.skills[key]:null;
   if(!skill)return null;
   const control=skillControls[slot];
   return {skill,use:info.uses[i],key:keyLabel(runtime.input?.keyboardFor(control)??BINDINGS[control][0])};
 }).filter(x=>x!==null);
}

export function JourneyPaths({selected,practice,native,first,onSelect}:{
 selected:PathId;practice:boolean;native:boolean;first:Ref<HTMLButtonElement>;onSelect:(id:PathId)=>void;
}){
 const [preview,show]=useState<PathId>('swordsman');
 const chosen=practice?preview:selected,p=pathInfo(chosen);
 const equipped=p.job?[...p.job.skills.slice(0,4),p.job.skills.find(s=>s.ultimate)]:p.base.initialHotbar.map(id=>id?content.skills[id]:null);
 const route=chosen==='swordsman'?null:combatRouteGuide[chosen];
 const practiceStyle=p.job?.description??(chosen==='mage'?'轻击法弹可以回星辉。再用不同法术试试射程。':'先对齐脚下的线练轻击，再试按住、松手。招式都可在传承里换。');
 return <div className="journey-loadout">
  <div className="muster-list" role="group" aria-label="七种战斗流派">
   {pickerPaths.map((id,i)=>{
    const info=pathInfo(id);
    return <button key={id} type="button" className="muster-card" style={{'--ink-accent':info.color} as CSSProperties}
     data-class={practice?undefined:id} data-practice-class={practice?id:undefined}
     ref={id===(practice?'swordsman':selected)?first:undefined}
     aria-pressed={practice?undefined:id===selected} data-previewed={practice&&id===preview||undefined}
     onPointerEnter={practice?()=>show(id):undefined} onFocus={practice?()=>show(id):undefined} onClick={()=>onSelect(id)}>
     <img src={bust(id)} alt=""/><span><b>{info.name}</b><small>{info.style}</small></span>
     <i aria-hidden="true">{id===chosen?'◆':String(i+1).padStart(2,'0')}</i>
    </button>;
   })}
  </div>
  <aside className="muster-profile" data-path-profile={chosen} style={{'--ink-accent':p.color} as CSSProperties}>
   <img className="muster-portrait" src={bust(chosen)} alt=""/>
   <div className="muster-caption">
    <small>{practice?'演武手札':'出战手札'} <i aria-hidden="true">/</i> {p.style}</small>
    <h3>{p.name}</h3><p>{route?route.summary:practice?practiceStyle:p.lesson}</p>
    {!practice&&<p className="muster-equipped-count">主栏 {equipped.slice(0,4).filter(Boolean).length} 招 <i>·</i> {equipped[4]?'已装觉醒':'觉醒待习'} <i>/</i> 先试这两招</p>}
    {!practice&&<div className="muster-skills" aria-label="开局已装招式">{startingMoves(p).map(({skill,use,key})=>
     <div key={skill.id} data-starting-art={skill.id}><Icon id={skill.icon??skill.id}/>
      <span><small>{use}</small><b>{skill.name}</b></span>{!native&&<kbd>{key}</kbd>}</div>)}</div>}
    {practice&&<p className="muster-practice-hint">选职业即入场 · 招式全开</p>}
   </div>
  </aside>
 </div>;
}
