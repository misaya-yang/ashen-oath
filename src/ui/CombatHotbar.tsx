import {useRef, type MouseEvent, type PointerEvent} from 'react';
import {runtime,type UiState} from '../game/Runtime';
import {keyLabel,type KeyboardControl} from '../game/combat/bindings';
import {content} from '../data/content';
import {bloodMoonMove} from '../data/combatBalance';
import {PROFESSIONS} from '../data/professions';
import {professionBar} from '../domain/professionBars';
import type {SkillDefinition} from '../shared/types';
import {Icon} from './components';
import {skillReadout,skillLaneHint,touchLaneSummary} from './skillReadout';

const slots=['U','I','O','P','空格'];

function SkillSlot({label,index,skill,readout,laneHint,fastTouch,bloodMoon}:{label:string;index:number;skill:SkillDefinition|null;readout:ReturnType<typeof skillReadout>;laneHint:ReturnType<typeof skillLaneHint>;fastTouch:boolean;bloodMoon?:boolean}){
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
 const text=bloodMoon?'全场绝斩 · 破势':laneHint?[readout?.description,laneHint.description].filter(Boolean).join('；'):readout?.description;
 const name=bloodMoon?bloodMoonMove.name:skill?.name;
 return <button type="button" className={'hot-slot '+(skill||bloodMoon?'':'empty')} data-skill-state={bloodMoon?'blood-moon':readout?.state}
   onPointerDown={fastTouch?down:undefined} onClick={click}
   title={text??skill?.description??'学习传承后自由装配'} aria-description={text} aria-label={label+' '+(name||'空技能槽')}>
   <kbd>{label}</kbd>{laneHint&&!bloodMoon&&<span className="slot-lane-mark" aria-hidden="true">{laneHint.mark}</span>}
   {bloodMoon?<span className="blood-moon-icon" aria-hidden="true"/>:skill?<Icon id={skill.icon||skill.id}/>:<span className="empty-glyph">◇</span>}
   {readout&&!bloodMoon&&<span className="slot-readout" aria-hidden="true">{readout.label}</span>}
   <span className="slot-title"><b>{name||'空槽'}</b>{skill&&!bloodMoon&&<small data-skill-role={skill.role||undefined}>{skill.ultimate?'觉醒':skill.role||skill.branch}</small>}</span>
 </button>;
}

export function CombatHotbar({view,touch=false}:{view:UiState;touch?:boolean}){
 const s=view.campaign,p=view.combat?.player;if(!s||!p)return null;
 const book=s.books[s.classId],inCombat=view.scene==='Dungeon'||view.scene==='Training',combatTouch=touch&&inCombat;
 const job=s.profession,bar=job?professionBar(s,job):book.equipped;
 const equipped=slots.map((defaultKey,i)=>{
  const binding=runtime.input?.keyboardFor(('slot'+i) as KeyboardControl),key=binding?keyLabel(binding):defaultKey;
  const id=bar[i],skill=job?PROFESSIONS[job].skills.find(skill=>skill.id===id)??null:id?content.skills[id]:null;
  return {key,skill,hint:inCombat&&skill?skillLaneHint(skill,key,touch):null};
 });
 const touchLane=combatTouch&&view.focused&&!view.panels.length?touchLaneSummary(equipped.map(({hint})=>hint)):null;
 return <div className={'hotbar'+(touch?' touch-hotbar':'')}>
  <button className="flask-slot" onClick={()=>runtime.heal()} aria-label="使用圣露瓶"><kbd>{keyLabel(runtime.input?.keyboardFor('heal')??'KeyQ')}</kbd><img src="assets/icon-flask.webp" alt=""/><b>{p.flasks} / {s.maxFlasks}</b></button><span className="hotbar-divider"/>
  {equipped.map(({key,skill,hint},i)=>{
   const bloodMoon=i===4&&view.combat?.bloodMoon?.finisherReady;
   return <SkillSlot key={key} label={key} index={i} skill={skill} readout={skill?skillReadout(skill,p):null}
     laneHint={hint} fastTouch={combatTouch&&!!(skill||bloodMoon)} bloodMoon={bloodMoon}/>;
  })}
  {touchLane&&<span className="hotbar-lane-note" aria-hidden="true">{touchLane}</span>}
 </div>;
}
