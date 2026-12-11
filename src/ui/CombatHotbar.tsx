import {memo,useRef, type MouseEvent, type PointerEvent} from 'react';
import {runtime,type UiState} from '../game/Runtime';
import {BINDINGS,keyLabel,skillControls} from '../game/combat/bindings';
import {content} from '../data/content';
import {auxiliaryStart} from '../data/auxiliaryArts';
import {bloodMoonMove} from '../data/combatBalance';
import {PROFESSIONS} from '../data/professions';
import {professionBar} from '../domain/professionBars';
import type {SkillDefinition} from '../shared/types';
import {Icon} from './components';
import {skillReadout,skillLaneHint,touchLaneSummary} from './skillReadout';
import './auxiliary-hotbar.css';

type SlotProps={
 label:string;index:number;skill:SkillDefinition|null;state?:NonNullable<ReturnType<typeof skillReadout>>['state'];
 readoutLabel?:string;description?:string;laneMark?:string;touch:boolean;fastTouch:boolean;bloodMoon?:boolean;
};

// The input shell owns touch de-duplication. The icon, glass, timer and
// captions reconcile only on a visible change; the simulation may publish
// many snapshots in between.
const SkillFace=memo(function SkillFace({label,skill,state,readoutLabel,laneMark,bloodMoon,touch}:Pick<SlotProps,
 'label'|'skill'|'state'|'readoutLabel'|'laneMark'|'bloodMoon'|'touch'>){
 const name=bloodMoon?bloodMoonMove.name:skill?.name;
 return <>   {!touch&&<kbd>{label}</kbd>}{laneMark&&!bloodMoon&&<span className="slot-lane-mark" aria-hidden="true">{laneMark}</span>}
   {bloodMoon?<span className="blood-moon-icon" aria-hidden="true"/>:skill?<Icon id={skill.icon||skill.id}/>:<span className="empty-glyph">◇</span>}
   {readoutLabel&&!bloodMoon&&<span className="slot-readout" aria-hidden="true"><b>{readoutLabel}</b>{state==='cooldown'&&<small>秒</small>}</span>}
   {touch&&<span className="touch-art-label" aria-hidden="true">{bloodMoon?'绝斩':skill?.ultimate?'觉醒':name??'空槽'}</span>}
   <span className="slot-title"><b>{name||'空槽'}</b>{skill&&!bloodMoon&&<small data-skill-role={skill.role||undefined}>{skill.ultimate?'觉醒':skill.role||skill.branch}</small>}</span>
 </>;
});

function SkillSlot({label,index,skill,state,readoutLabel,description,laneMark,touch,fastTouch,bloodMoon}:SlotProps){
 const touchStarted=useRef(false);
 const down=(e:PointerEvent<HTMLButtonElement>)=>{
  touchStarted.current=e.pointerType==='touch';
  if(!touchStarted.current||e.button!==0)return;
  // Match the direction/attack controls: the physical touch is the input
  // edge. Secondary fingers are intentional (e.g. moving + casting).
  e.preventDefault();runtime.cast(index);
 };
 const click=(e:MouseEvent<HTMLButtonElement>)=>{
  const native=e.nativeEvent as globalThis.PointerEvent & {sourceCapabilities?:{firesTouchEvents?:boolean}};
  // A subsequent synthesized click must not queue another skill. A finger
  // click is a PointerEvent in Chromium; legacy MouseEvent clicks get the
  // same decision from this slot's last pointer-down. Keyboard/AT clicks
  // have detail zero and are not suppressed by the legacy fallback.
  if(touchStarted.current&&(native.pointerType==='touch'||native.sourceCapabilities?.firesTouchEvents
    ||(!native.pointerType&&e.detail>0)))return;
  if(!skill&&!bloodMoon){runtime.openPanel('skills');return;}
  runtime.cast(index);
 };
 const text=bloodMoon?'全场绝斩 · 破势':description;
 const name=bloodMoon?bloodMoonMove.name:skill?.name;
 return <button type="button" className={'hot-slot '+(skill||bloodMoon?'':'empty')} data-skill-state={bloodMoon?'blood-moon':state}
   data-combat-slot={index} data-combat-skill={skill?.id}
   onPointerDown={fastTouch?down:undefined} onClick={click}
   title={text??skill?.description??'学习传承后自由装配'} aria-description={text} aria-label={(touch?'':label+' ')+(name||'空技能槽')}>
   <SkillFace label={label} touch={touch} skill={skill} state={state} readoutLabel={readoutLabel} laneMark={laneMark} bloodMoon={bloodMoon}/>
 </button>;
}

export function CombatHotbar({view,touch=false}:{view:UiState;touch?:boolean}){
 const s=view.campaign,p=view.combat?.player;if(!s||!p)return null;
 const book=s.books[s.classId],inCombat=view.scene==='Dungeon'||view.scene==='Training',combatTouch=touch&&inCombat;
 const job=s.profession,bar=job?professionBar(s,job):book.equipped;
 const equipped=bar.slice(0,auxiliaryStart).map(id=>
  job?PROFESSIONS[job].skills.find(skill=>skill.id===id)??null:id?content.skills[id]:null);
 const auxiliary=inCombat?runtime.combat?.auxiliaryArts??[]:[];
 const prepare=(skill:SkillDefinition|null,index:number)=>{
  const control=skillControls[index],key=keyLabel(runtime.input?.keyboardFor(control)??BINDINGS[control][0]);
  return {key,skill,index,hint:inCombat&&skill?skillLaneHint(skill,key,touch):null};
 };
 const mainBar=equipped.map(prepare),secondaryBar=auxiliary.map((skill,i)=>prepare(skill,i+auxiliaryStart));
 const touchLane=combatTouch&&view.focused&&!view.panels.length?touchLaneSummary([...mainBar,...secondaryBar].map(({hint})=>hint)):null;
 const renderSlot=({key,skill,index,hint}:ReturnType<typeof prepare>)=>{
   const bloodMoon=index===4&&view.combat?.bloodMoon?.finisherReady;
   const readout=skill?skillReadout(skill,p):null;
   const description=hint?[readout?.description,hint.description].filter(Boolean).join('；'):readout?.description;
   return <SkillSlot key={index} label={key} index={index} skill={skill} state={readout?.state}
     readoutLabel={readout?.label} description={description} laneMark={hint?.mark}
     touch={touch} fastTouch={combatTouch&&!!(skill||bloodMoon)} bloodMoon={bloodMoon}/>;
 };
 return <div className={'hotbar'+(touch?' touch-hotbar':'')+(secondaryBar.length?' has-auxiliary':'')}>
  <button className="flask-slot" onClick={()=>runtime.heal()} aria-label="使用圣露瓶"><kbd>{keyLabel(runtime.input?.keyboardFor('heal')??'KeyQ')}</kbd><img src="assets/icon-flask.webp" alt=""/><b>{p.flasks} / {s.maxFlasks}</b></button><span className="hotbar-divider"/>
  {mainBar.map(renderSlot)}
  {secondaryBar.length>0&&<div className="auxiliary-hotbar" role="group" aria-label="副栏招式">
    {!touch&&<span className="auxiliary-hotbar-label">副栏招式</span>}
    {secondaryBar.map(renderSlot)}
  </div>}
  {touchLane&&<span className="hotbar-lane-note" aria-hidden="true">{touchLane}</span>}
 </div>;
}
