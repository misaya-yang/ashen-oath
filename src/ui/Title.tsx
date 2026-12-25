import {createPortal} from 'react-dom';
import {lazy,Suspense,useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {installTitleAudio} from '../game/audio/titleAudio';
import {firstJourney} from '../game/deferredEntry';
import {runtime,type UiState} from '../game/Runtime';
import {PROFESSIONS} from '../data/professions';
import {isProfession} from '../domain/professionBars';
import {lastHero,readHeroes} from '../save/heroSlots';
import {hallChoices,HeroHall} from './HeroHall';
import type {PathId} from './ProfessionSelect';
const JourneyPaths=lazy(()=>import('./JourneyPaths').then(m=>({default:m.JourneyPaths})));

export function Title({view,native=false}:{view:UiState;native?:boolean}){
 const [practice,setPractice]=useState(false),[records,refresh]=useState(readHeroes),[chosen,select]=useState(lastHero);
 const [reselect,setReselect]=useState(false);
 const firstChoice=useCallback((node:HTMLButtonElement|null)=>{if(node)node.focus({preventScroll:true});},[]);
 useEffect(()=>{
  const update=()=>refresh(readHeroes());window.addEventListener('storage',update);
  return ()=>window.removeEventListener('storage',update);
 },[]);
 useLayoutEffect(()=>{
  if(!practice&&reselect)document.getElementById('practiceGame')?.focus({preventScroll:true});
 },[practice,reselect]);
 const entries=hallChoices(records),selected=entries.find(e=>e.record.slot===chosen)??entries[0];
 const soundSettings=useRef(selected?.record.story?.settings??selected?.record.vault?.settings);
 soundSettings.current=selected?.record.story?.settings??selected?.record.vault?.settings;
 useEffect(()=>{if(firstJourney.started())return;const chimes=installTitleAudio(()=>soundSettings.current);return ()=>chimes.dispose();},[]);
 const back=()=>{setReselect(true);setPractice(false);};
 const rehearse=(id:PathId)=>runtime.startTraining(isProfession(id)?PROFESSIONS[id].baseClass:id,false,isProfession(id)?id:undefined);
 const screen=<div className={'title-screen'+(practice?' muster-screen':' title-native')}>
  {practice?<section className="path-select" aria-labelledby="practice-title" onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();back();}}}>
    <header className="muster-nav"><button onClick={back}>← 返回标题</button><span>演武场</span></header>
    <div className="muster-scroll"><h2 id="practice-title">选择演武职业</h2>
     <Suspense fallback={<p role="status">正在打开演武名册…</p>}><JourneyPaths entry="practice" selected="swordsman" practice native={native} first={firstChoice} onSelect={rehearse}/></Suspense>
    </div><footer><p className="muster-practice-note">{native?'轻触头像进入演武场':'悬停预览，选择职业即入场'} · 招式全开 · 不影响存档</p></footer>
   </section>:selected?<HeroHall entries={entries} selected={selected} free={records.find(r=>r.free)?.slot}
     select={select} practice={()=>setPractice(true)} refresh={()=>refresh(readHeroes())}/>
     :<section className="hall-unavailable"><p role="alert">角色进度无法读取，原档已保留。</p><button id="practiceGame" onClick={()=>setPractice(true)}>演武场</button></section>}
  {view.toast&&<div role="status" className="hall-notice">{view.toast}</div>}
 </div>;
 return createPortal(screen,document.body);
}
