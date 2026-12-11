import {useLayoutEffect,useRef,useState} from 'react';
import {runtime,type UiState} from '../game/Runtime';
import {content} from '../data/content';
import {PROFESSIONS} from '../data/professions';
import {isProfession} from '../domain/professionBars';
import type {Difficulty} from '../shared/types';
import {Campaign} from '../domain/Campaign';
import {vaultStorage} from '../save/storage';
import {runningBuild} from './buildBadge';
import {ProfessionSelect,type PathId} from './ProfessionSelect';

export function Title({view}:{view:UiState}){
 const [creation,setCreation]=useState(false),[practice,setPractice]=useState(false);
 const [quick,setQuick]=useState(false),[hasQuick]=useState(()=>Campaign.hasSave(vaultStorage()));
 const [path,setPath]=useState<PathId>('elementalist'),[difficulty,setDifficulty]=useState<Difficulty>('standard');
 const practiceButton=useRef<HTMLButtonElement>(null),firstPracticeChoice=useRef<HTMLButtonElement>(null),restorePracticeFocus=useRef(false);
 const closePractice=()=>{restorePracticeFocus.current=true;setPractice(false);};
 useLayoutEffect(()=>{
   if(practice)firstPracticeChoice.current?.focus();
   else if(restorePracticeFocus.current){restorePracticeFocus.current=false;practiceButton.current?.focus();}
 },[practice]);
 function enter(id:PathId){
   const base=isProfession(id)?PROFESSIONS[id].baseClass:id,job=isProfession(id)?id:undefined;
   if(practice){setPractice(false);runtime.startTraining(base,false,job);}
   else if(quick)runtime.startVault(base,difficulty,job);
   else runtime.start(base,difficulty,job);
 }
 return <div className="title-screen">
  <div className="title-vignette"/>
  {practice||creation?<section className="character-select path-select" aria-labelledby={practice?'practice-title':'journey-title'}
    onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();if(practice)closePractice();else setCreation(false);}}}>
    <header><small>{practice?'独立演武 · 不影响正式旅程':quick?'暮灯地窟　／　七间远征　·　三次赐福':'新的巡烬者'}</small>
      <h2 id={practice?'practice-title':'journey-title'}>{practice?'选择演武职业':quick?'选择出战职业':'以何种力量，走过长夜？'}</h2></header>
    <ProfessionSelect selected={practice?undefined:path} practice={practice} first={practice?firstPracticeChoice:undefined}
      onSelect={practice?enter:setPath}/>
    {!practice&&<div className="difficulty-row">{Object.entries(content.difficulties).map(([id,d])=>
      <button key={id} data-difficulty={id} aria-pressed={difficulty===id} className={difficulty===id?'selected':''}
        onClick={()=>setDifficulty(id as Difficulty)}><b>{d.name}</b><span>{id==='explore'?'更长预警，留心故事':id==='standard'?'读懂招式，连缀攻势':'紧密节奏，主动破局'}</span></button>)}</div>}
    <p className="muted">{practice?'选择职业即进入演武场，练习不会替换正式存档。':quick?'独立地窟存档，不影响故事旅程。'+(hasQuick?'重新出战会替换上次地窟进度。':'清房后任选赐福，可叠加到首领战。'):'可在城镇切换职业，快捷栏分别保存。'+(view.hasSave?'开始新旅程会替换当前正式档。':'')}</p>
    <footer><button type="button" onClick={practice?closePractice:()=>setCreation(false)}>{practice?'返回标题':'返回'}</button>
      {!practice&&quick&&<div className="quick-vault-actions">
        {hasQuick&&<button id="resumeVault" onClick={()=>runtime.continue(true)}>继续上次地窟存档</button>}
        <button id="beginVault" className="primary" onClick={()=>enter(path)}>{hasQuick?'重新出战':'立即出战'}　→</button>
      </div>}
      {!practice&&!quick&&<button id="beginJourney" className="primary" onClick={()=>enter(path)}>踏入守火庭 →</button>}</footer>
  </section>:<div className="title-copy">
    <h1>烬誓<span>无王之环</span></h1>
    <p className="title-story">他们替众生签下永生。<br/>你要把名字，一个一个带回来。</p>
    <div className="title-actions">
      <button className="primary" id="quickVault" onClick={()=>{setQuick(true);setCreation(true);}}>
        <b>直入暮灯地窟</b><small>七间远征　·　叠加赐福</small>
      </button>
      <button id="newGame" onClick={()=>{setQuick(false);setCreation(true);}}>开始新的旅程</button>
      <button id="continueGame" disabled={!view.hasSave} onClick={()=>runtime.continue()}>继续旅程</button>
      <button ref={practiceButton} onClick={()=>setPractice(true)}>进入演武场</button>
    </div>
    <p className="title-footer">暮灯地窟 <small data-running-build={runningBuild}>· 构建 {runningBuild}</small></p>
  </div>}
 </div>;
}
