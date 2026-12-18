import {createPortal,preload} from 'react-dom';
import {useLayoutEffect,useRef,useState} from 'react';
import {runtime,type UiState} from '../game/Runtime';
import {content} from '../data/content';
import {PROFESSIONS} from '../data/professions';
import {isProfession} from '../domain/professionBars';
import type {Difficulty} from '../shared/types';
import {Campaign} from '../domain/Campaign';
import {vaultStorage} from '../save/storage';
import {runningBuild} from './buildBadge';
import type {PathId} from './ProfessionSelect';
import {JourneyPaths} from './JourneyPaths';

export function Title({view,native=false}:{view:UiState;native?:boolean}){
 const [creation,setCreation]=useState(false),[practice,setPractice]=useState(false);
 const [quick,setQuick]=useState(false),[prologue,setPrologue]=useState(false),[hasQuick]=useState(()=>Campaign.hasSave(vaultStorage()));
 const [path,setPath]=useState<PathId>('elementalist'),[difficulty,setDifficulty]=useState<Difficulty>('standard');
 const opener=useRef<string|null>(null),firstChoice=useRef<HTMLButtonElement>(null);
 const closePicker=()=>{setPractice(false);setCreation(false);setPrologue(false);};
 if((quick||prologue||practice)&&!(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData){
   for(const url of runtime.combatPreloads)preload(url,{as:'fetch',crossOrigin:'anonymous',fetchPriority:'low'});
 }
 useLayoutEffect(()=>{
   if(practice||creation)firstChoice.current?.focus({preventScroll:true});
   else if(opener.current){document.getElementById(opener.current)?.focus({preventScroll:true});opener.current=null;}
 },[practice,creation]);
 function enter(id:PathId,asPrologue=false){
   const base=isProfession(id)?PROFESSIONS[id].baseClass:id,job=isProfession(id)?id:undefined;
   if(practice){setPractice(false);runtime.startTraining(base,false,job);}
   else if(quick)runtime.startVault(base,difficulty,job);
   else if(asPrologue)runtime.startPrologue(base,difficulty,job);
   else runtime.start(base,difficulty,job);
 }
 const warning=practice?null:quick&&hasQuick?'重新出战将替换上次地窟进度':!quick&&view.hasSave?'开启序章或新旅程将替换当前正式档':null;
 const screen=<div className={'title-screen'+(native?' title-native':'')} data-returning={view.hasSave||hasQuick||undefined}>
  <div className="title-vignette"/>
  {practice||creation?<section className="character-select path-select" aria-labelledby={practice?'practice-title':'journey-title'}
    onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();closePicker();}}}>
    <header><small>{practice?'独立演武 · 不影响正式旅程':quick?'暮灯地窟　／　七间远征　·　三次赐福':prologue?'序章实战 · 林径劫灯救小禾':'新的巡烬者'}</small>
      <div><h2 id={practice?'practice-title':'journey-title'}>{practice?'选择演武职业':quick?'选择出战职业':'以何种力量，走过长夜？'}</h2>
       {practice&&<p>{native?'点选职业即入场 · 招式全开':'悬停或聚焦可预览 · 选职业即入场 · 招式全开'}</p>}
      </div>
    </header>
    <div className="muster-scroll"><JourneyPaths selected={path} practice={practice} native={native} first={firstChoice} onSelect={practice?enter:setPath}/>
    {!practice&&<div className="difficulty-row">{Object.entries(content.difficulties).map(([id,d])=>
      <button key={id} data-difficulty={id} aria-pressed={difficulty===id} className={difficulty===id?'selected':''}
        onClick={()=>setDifficulty(id as Difficulty)}><b>{d.name}</b><span>{id==='explore'?'更长预警，留心故事':id==='standard'?'读懂招式，连缀攻势':'紧密节奏，主动破局'}</span></button>)}</div>}
    {!practice&&<p className="muted">{quick?'独立地窟存档。途中任选赐福，可叠加到首领战。':'可在城镇切换职业，快捷栏分别保存。'}</p>}
    </div><footer>{warning&&<p className="muster-save-note" id="muster-save-note">{warning}</p>}<button type="button" onClick={closePicker}>{practice?'返回标题':'返回'}</button>
      {!practice&&quick&&<div className="quick-vault-actions" style={{display:'flex',gap:6,flexWrap:'wrap'}}>
        {view.hasSave&&<button id="beginMainVault" className="primary" onClick={()=>{const base=isProfession(path)?PROFESSIONS[path].baseClass:path,job=isProfession(path)?path:undefined;runtime.startMainVault(difficulty,job,base);}}>以主档进入地窟（留存成长） →</button>}
        {view.hasSave&&hasQuick&&<button type="button" onClick={()=>runtime.mergeVaultIntoMain()}>合并独立档收获到主档</button>}
        {hasQuick&&<button id="resumeVault" onClick={()=>runtime.continue(true)}>继续独立地窟档</button>}
        <button id="beginVault" aria-describedby={warning?'muster-save-note':undefined} className={view.hasSave?'':'primary'} onClick={()=>enter(path)}>{hasQuick?'重置独立档出战':'独立档出战'}　→</button>
      </div>}
      {!practice&&!quick&&<div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
        <button id="beginPrologue" aria-describedby={warning?'muster-save-note':undefined} className="primary dnf-prologue-btn" onClick={()=>enter(path,true)}>序章实战：营救被劫的小禾 →</button>
        <button id="beginJourney" aria-describedby={warning?'muster-save-note':undefined} onClick={()=>enter(path,false)}>直接踏入守火庭 →</button>
      </div>}</footer>
  </section>:<div className="title-copy">
    <h1>烬誓<span>无王之环</span></h1>
    <p className="title-story">他们替众生签下永生。<br/>你要把名字，一个一个带回来。</p>
    <div className="title-actions">
      <button className="primary dnf-prologue-btn" id="startPrologue" onClick={e=>{opener.current=e.currentTarget.id;setQuick(false);setPrologue(true);setCreation(true);}}>
        <b>救下小禾 · 序章开局</b><small>林径劫灯实战　·　15秒直入连段</small>
      </button>
      <button id="quickVault" onClick={e=>{opener.current=e.currentTarget.id;setQuick(true);setPrologue(false);setCreation(true);}}>
        <b>直入暮灯地窟</b><small>七间远征　·　叠加赐福</small>
      </button>
      <button id="newGame" onClick={e=>{opener.current=e.currentTarget.id;setQuick(false);setPrologue(false);setCreation(true);}}>开始新的旅程</button>
      <button id="continueGame" disabled={!view.hasSave} onClick={()=>runtime.continue()}>继续旅程</button>
      <button id="practiceGame" onClick={e=>{opener.current=e.currentTarget.id;setPractice(true);}}>进入演武场</button>
    </div>
    <p className="title-footer">暮灯地窟 <small data-running-build={runningBuild}>· 构建 {runningBuild}</small> · <label className="backup-entry">导入备份<input type="file" accept="application/json" aria-label="导入备份" onChange={e=>{const f=e.target.files?.[0];if(f)f.text().then(t=>runtime.importSave(t));}}/></label></p>
  </div>}
 </div>;
 return native?createPortal(screen,document.body):screen;
}
