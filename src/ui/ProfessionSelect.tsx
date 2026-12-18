import {useState,type Ref} from 'react';
import {content} from '../data/content';
import {PROFESSIONS,type ProfessionId} from '../data/professions';
import {isProfession} from '../domain/professionBars';
import type {ClassId} from '../shared/types';
import {asset} from './components';

export type PathId=ClassId|ProfessionId;
export const portrait=(id:PathId)=>asset(id==='swordsman'?'sprites_v2/hero_sword/ui/select.webp':
  id==='mage'?'characters/mage-select.webp':'vault/portraits/'+id+'.webp');
export const bust=(id:PathId)=>asset('vault/busts/'+id+'.webp');
export const pickerPaths=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'] as const;
const previews=import.meta.glob<string>('/assets/muster/*.webp',{eager:true,query:'?inline',import:'default'});
const preview=(key:string)=>previews['/assets/muster/'+key+'.webp'];
export const previewIcon=(id:string)=>preview('art-'+id.split('/').pop())??asset('skills/'+id+'.webp');
const name=(id:PathId)=>isProfession(id)?PROFESSIONS[id].name:content.classes[id].name;

export function PathPortrait({id}:{id:PathId}){
 return <div className="muster-portrait" data-portrait={id} aria-hidden="true" key={id}>
  <img src={preview('cutin-'+id)} alt="" draggable={false}/>
  <img className="muster-paint" src={asset('overhaul/cutin-'+id+'.webp')} alt="" draggable={false}
   fetchPriority="high" onLoad={event=>event.currentTarget.classList.add('ready')}/>
 </div>;
}

export function PathRoster({selected,first,onSelect,onPreview,practice=false}:{
 selected:PathId;first?:Ref<HTMLButtonElement>;onSelect:(id:PathId)=>void;
 onPreview?:(id:PathId)=>void;practice?:boolean;
}){
 return <div className="muster-list" role="group" aria-label="七种战斗流派" onKeyDown={event=>{
  const i=pickerPaths.indexOf((event.target as HTMLElement).closest('button')?.dataset.path as PathId);
  if(i<0)return;
  const step=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0;
  const next=step?(i+step+pickerPaths.length)%pickerPaths.length:event.key==='Home'?0:event.key==='End'?pickerPaths.length-1:-1;
  if(next<0)return;
  event.preventDefault();
  event.currentTarget.querySelectorAll('button')[next]?.focus({preventScroll:true});
  if(!onPreview)onSelect(pickerPaths[next]);
 }}>
  {pickerPaths.map(id=><button key={id} type="button" className="muster-card" data-path={id}
    data-class={practice?undefined:id} data-practice-class={practice?id:undefined}
    ref={id===(practice?'swordsman':selected)?first:undefined} aria-label={name(id)}
    aria-pressed={practice?undefined:id===selected} data-previewed={practice&&id===selected||undefined}
    onPointerEnter={onPreview?event=>{if(event.pointerType!=='touch')onPreview(id);}:undefined}
    onFocus={onPreview?()=>onPreview(id):undefined} onClick={()=>onSelect(id)}>
    <span><img src={preview('face-'+id)} alt="" draggable={false}/></span>
    <b>{name(id)}</b>
   </button>)}
 </div>;
}

export function ProfessionSelect({selected,onSelect}:{selected:PathId;onSelect:(id:PathId)=>void}){
 const [choice,show]=useState(selected);
 const description=isProfession(choice)?PROFESSIONS[choice].description:
   choice==='swordsman'?'近身连斩，挑空追击。':'冰雷交织，控场爆发。';
 return <div className="mentor-choices" onPointerLeave={()=>show(selected)}>
  <PathPortrait id={choice}/>
  <div className="mentor-detail">
   <small>{choice===selected?'当前职业':'转职预览'}</small>
   <h3>{name(choice)}</h3><p>{description}</p>
   <p>各职业独立保存快捷栏，传承与武器都会保留。</p>
  </div>
  <PathRoster selected={selected} onSelect={onSelect} onPreview={show}/>
 </div>;
}
