import type {SkillDefinition} from '../shared/types';
import {isSecondAwakening} from '../data/advancedArts';
import {Icon} from './components';
import './awakening-page.css';

type Props={
 arts:readonly SkillDefinition[];current?:string|null;binding:string;selected:string;opening?:string;
 rank:(id:string)=>number;select:(id:string)=>void;profession?:boolean;
};
export function AwakeningPage({arts,current,opening,binding,selected,rank,select,profession}:Props){
 const choices=arts.filter(a=>a.ultimate);
 const equipped=choices.find(a=>a.id===current);
 return <section className="awakening-page" aria-label="觉醒招式">
   <div className="awakening-binding"><kbd>{binding}</kbd><span>觉醒槽</span><b>{equipped?.name??(opening?'初誓 · '+opening:'尚未装配')}</b></div>
   {choices.map(a=>{
     const second=isSecondAwakening(a.id),level=rank(a.id);
     return <button key={a.id} type="button" data-art={profession?a.id:undefined} data-skill={profession?undefined:a.id}
       aria-pressed={selected===a.id} data-tier={second?2:1} onClick={()=>select(a.id)}>
       <span className="oath-emblem"><Icon id={a.icon??a.id}/></span>
       <span><small>{second?'二觉':'一觉'}　·　{current===a.id?'已装配':level?'已领悟':'誓阶 '+a.level+' · '+a.cost+' 悟点'}</small>
       <b>{a.name}</b><span className="oath-spell">{a.description}</span></span>
     </button>;
   })}
   <p>{!equipped&&opening?'初誓暂用，装备觉醒后替换。':''}一觉与二觉共用 {binding} 槽，切换保留已学阶数。</p>
 </section>;
}
