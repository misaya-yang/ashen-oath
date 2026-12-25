import {useRef,useState,type ReactNode} from 'react';
import {company} from '../data/company';
import {content} from '../data/content';
import {PROFESSIONS} from '../data/professions';
import type {PathId} from '../data/advancedArts';
import {runtime} from '../game/Runtime';
import {ArtWeaveBook} from './ArtWeave';
import {SkillRunesPanel} from './SkillRunesPanel';
import {asset,Icon,preview} from './components';
import './manual.css';

export function SkillSeal({icon,move}:{icon:string;move:string}){
  return <div className="skill-seal" aria-hidden="true" key={icon}>
    <svg viewBox="-80 -80 160 160" fill="none" stroke="currentColor">
      <circle r="62" opacity=".6"/><circle r="51" strokeWidth="2"/>
      <circle r="58" strokeDasharray="1 4" opacity=".72" strokeWidth="3"/>
      {[0,90,180,270].map(n=><g key={n} transform={'rotate('+n+')'}>
        <path d="M-35 -59 Q-8 -74 0 -62 Q8 -74 35 -59 M-15 -57 L0 -66 L15 -57"/>
        <path d="M0 -79 L3 -64 L0 -55 L-3 -64Z" fill="currentColor"/>
      </g>)}
    </svg>
    <Icon id={icon} move={move}/>
  </div>;
}

export function Manual({id,points,bio,catalog,detail,children,retry}:{
 id:PathId;points:number;bio:ReactNode;catalog:ReactNode;detail:ReactNode;children:ReactNode;retry?:boolean;
}){
  const c=runtime.campaign!,person=company[id],s=c.state;
  const job=id==='mage'||id==='swordsman'?content.classes[id]:PROFESSIONS[id];
  const scroll=useRef<HTMLDivElement>(null),tools=useRef<HTMLElement>(null);
  const [second,setSecond]=useState(false);
  function turn(end:boolean){
    const el=scroll.current,to=end?tools.current:el?.firstElementChild;
    if(!el||!to)return;
    el.scrollTop=end?el.firstElementChild!.clientHeight:0;
    (to as HTMLElement).focus({preventScroll:true});
  }
  function showDetail(){
    if(!window.matchMedia('(max-width:690px)').matches)return;
    requestAnimationFrame(()=>{
      const el=scroll.current,target=el?.querySelector<HTMLElement>('.manual-focus');
      if(!el||!target)return;
      const surface=el.getBoundingClientRect(),panel=target.getBoundingClientRect();
      if(panel.bottom>surface.bottom||panel.top<surface.top)el.scrollTop+=panel.top-surface.top-12;
    });
  }
  return <div className="manual" data-workbench="skills" data-path={id} data-retry-prep={retry||undefined}>
    <nav className="manual-nav" aria-label="招式书章节">
      <button aria-pressed={!second} onClick={()=>turn(false)}>研习</button>
      <button aria-pressed={second} onClick={()=>turn(true)}>{runtime.training?'炉心印记':'连契与配装'}</button>
      <span>悟点 <b>{points}</b></span>
    </nav>
    <div className="manual-pages" ref={scroll} onScroll={e=>{
      const el=e.currentTarget;
      const next=el.scrollTop+el.clientHeight*.45>=(el.firstElementChild?.clientHeight??el.scrollHeight);
      if(next!==second)setSecond(next);
    }}>
      <section className="manual-stage" tabIndex={-1} aria-label="招式研习">
        <div className="manual-hero">
          <div className="manual-paint" style={{backgroundImage:'url('+preview('cutin-'+id)+')'}}>
            <img src={asset('overhaul/cutin-'+id+'.webp')} alt="" draggable={false} fetchPriority="high"/>
          </div>
          <div className="manual-bio">
            <header className="workbench-id"><small>誓阶 {s.level}　 /　{person.name}</small>
            <h2>{job.name}</h2>
            <p className="manual-vow">「{person.vow}」</p></header>
            {bio}
          </div>
        </div>
        <section className="manual-list" onClick={e=>{
          if((e.target as Element).closest('button[data-skill],button[data-art],button[data-quick-index]'))showDetail();
        }}>{catalog}</section>
        <section className="manual-focus">{detail}</section>
      </section>
      <section tabIndex={-1} ref={tools} className="manual-tools" aria-label="连契与配装">
        <header><span>{job.name}　 /　{person.name}</span><button onClick={()=>turn(false)}>↑ 回到研习</button></header>
        <ArtWeaveBook key={id} campaign={c}/>
        <SkillRunesPanel campaign={c} training={runtime.openStudy}/>
        {children}
      </section>
    </div>
  </div>;
}
