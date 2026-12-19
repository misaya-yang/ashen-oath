import {useState} from 'react';
import {company} from '../data/company';
import {partners} from '../data/assistSkills';
import {keyboardLabel} from '../game/combat/bindings';
import {runtime} from '../game/Runtime';
import {isProfession} from '../domain/professionBars';
import {content} from '../data/content';
import {PROFESSIONS} from '../data/professions';
import {PathPortrait,pickerPaths,type PathId} from './ProfessionSelect';
import {preview} from './components';
import './company.css';

export function Company(){
 const c=runtime.campaign!,s=c.state,lead=s.profession??s.classId;
 const [picked,choose]=useState<PathId>(s.assistJob??lead);
 const partner=partners[picked],member=company[picked];
 const role=(id:PathId)=>isProfession(id)?PROFESSIONS[id].name:content.classes[id].name;
 return <div className="company">
   <section className="company-stage">
     <PathPortrait id={picked}/>
     <article>
       <small>守火庭　／　{role(picked)}</small>
       <h2>{member.name}</h2><p>「{member.vow}」</p>
       <h4>{partner.name}　<kbd>{keyboardLabel('assist',runtime.input)}</kbd></h4>
       <p>{partner.summary}</p>
       <p>先沿纵深切进敌人所在的一线，命中打出「截锋」。顺势呼援，搭档追到目标处，援护冷却缩短 8 秒。</p>
       <div>
        <button type="button" disabled={picked===lead} onClick={()=>{
          if(isProfession(picked)?c.switchProfession(picked):c.switchClass(picked))runtime.route();
        }}>{picked===lead?'正在领队':'改为领队'}</button>
        <button type="button" data-pair={picked} className="primary" disabled={picked===lead} onClick={()=>{
          const release=s.assistJob===picked;
          if(runtime.act(()=>c.setAssistJob(release?null:picked),release?'搭档已休整':member.name+' · '+member.voice))runtime.resultChime?.('reward');
        }}>{picked===s.assistJob?'解除援护':'结为搭档'}</button>
       </div>
     </article>
   </section>
   <nav aria-label="誓团名册">{pickerPaths.map(id=>
    <button type="button" key={id} aria-pressed={picked===id} data-member={id} onClick={()=>choose(id)}>
     <img src={preview('face-'+id)} alt=""/><span>{company[id].name}</span>
     <small>{id===lead?'领队':id===s.assistJob?'援护':role(id)}</small>
    </button>)}</nav>
 </div>;
}
