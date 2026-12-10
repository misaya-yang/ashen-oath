import type {CSSProperties,Ref} from 'react';
import {content} from '../data/content';
import {PROFESSIONS,type ProfessionId} from '../data/professions';
import type {ClassId} from '../shared/types';
import {asset} from './components';

export type PathId=ClassId|ProfessionId;
export const portrait=(id:PathId)=>asset(id==='swordsman'?'sprites_v2/hero_sword/ui/select.webp':
  id==='mage'?'characters/mage-select.webp':'vault/portraits/'+id+'.webp');

export const bust=(id:PathId)=>asset('vault/busts/'+id+'.webp');

interface ChoiceProps {
  selected?:PathId;
  practice?:boolean;
  first?:Ref<HTMLButtonElement>;
  onSelect:(id:PathId)=>void;
}

export function ProfessionSelect({selected,practice,first,onSelect}:ChoiceProps){
  function choice(id:PathId){
    return {type:'button' as const,'data-class':practice?undefined:id,'data-practice-class':practice?id:undefined,
      'aria-pressed':selected===undefined?undefined:selected===id,onClick:()=>onSelect(id)};
  }
  return <div className="oath-paths">
    <div className="oath-roster">{Object.values(PROFESSIONS).map(job=>
      <button key={job.id} {...choice(job.id)} style={{'--discipline':job.color} as CSSProperties}>
        <img src={bust(job.id)} alt=""/>
        <h3>{job.name}</h3><p>{job.description}</p>
      </button>)}</div>
    <div className="oath-originals">{(['swordsman','mage'] as const).map(id=>
      <button {...choice(id)} key={id} ref={id==='swordsman'?first:undefined}>
        <img src={bust(id)} alt=""/><strong>{practice?(id==='swordsman'?'剑士演武':'法师演武'):content.classes[id].name}</strong>
        <span>{id==='swordsman'?'近身衔接 · 剑气御剑':'元素联动 · 控场爆发'}</span>
      </button>)}</div>
  </div>;
}
