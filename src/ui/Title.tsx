import {createPortal} from 'react-dom';
import {warmCombatSheets} from '../game/animation/combatWarmup';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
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
 const combatChoice=quick||prologue||practice;
 useEffect(()=>{
   if(combatChoice&&!(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)
     warmCombatSheets(runtime.combatPreloads);
 },[combatChoice]);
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
 const warning=practice?null:quick&&hasQuick?'重新出战将替换上次地窟进度':!quick&&view.hasSave?'踏入守火庭将替换当前正式档':null;
 const title=practice?'选择演武职业':quick?'选择出战职业':'以何种力量，走过长夜？';
 const region=practice?'独立演武场':quick?'暮灯地窟':prologue?'序章 · 林径劫灯':'新的旅程';
 const picker=practice||creation;
 const screen=<div className={'title-screen'+(native?' title-native':'')+(picker?' muster-screen':'')} data-returning={view.hasSave||hasQuick||undefined}>
  {!picker&&<div className="title-vignette"/>}
  {picker?<section className="path-select" aria-labelledby={practice?'practice-title':'journey-title'}
    onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();closePicker();}}}>
    <header className="muster-nav">
     <button onClick={closePicker}><svg aria-hidden="true" width="25" height="15" viewBox="0 0 25 15"><path d="M9 1 2 7.5 9 14M2 7.5h22" fill="none" stroke="currentColor"/></svg>{practice?'返回标题':'返回'}</button>
     <span>{region}</span>
    </header>
    <div className="muster-scroll">
     <h2 id={practice?'practice-title':'journey-title'}>{title}</h2>
     <JourneyPaths entry={practice?'practice':quick?'vault':prologue?'prologue':'town'} selected={path} practice={practice} native={native} first={firstChoice} onSelect={practice?enter:setPath}/>
     {!practice&&<div className="muster-difficulty">
       <div className="difficulty-row" role="group" aria-label="难度"><strong>难度</strong>{Object.entries(content.difficulties).map(([id,d])=>
        <button key={id} data-difficulty={id} aria-pressed={difficulty===id} onClick={()=>setDifficulty(id as Difficulty)}>{d.name}</button>)}
       </div>
       <p>{difficulty==='explore'?'降低所受伤害，延长出招预警':difficulty==='standard'?'看准起手，闪避后接连招':'更短的预警，敌人进攻更紧密'}</p>
     </div>}
     {quick&&view.hasSave&&hasQuick&&<button type="button" className="muster-merge" onClick={()=>runtime.mergeVaultIntoMain()}>合并独立档收获到主档</button>}
    </div>
    <footer>
     {warning&&<p className="muster-save-note" id="muster-save-note">{warning}</p>}
     {practice?<p className="muster-practice-note">{native?'轻触头像进入演武场':'悬停预览，选择职业即入场'} · 招式全开 · 不影响存档</p>
     :quick?<div className="quick-vault-actions">
       {view.hasSave&&<button id="beginMainVault" className="embark" onClick={()=>{const base=isProfession(path)?PROFESSIONS[path].baseClass:path,job=isProfession(path)?path:undefined;runtime.startMainVault(difficulty,job,base);}}>主档出战</button>}
       {hasQuick&&<button id="resumeVault" onClick={()=>runtime.continue(true)}>继续独立档</button>}
       <button id="beginVault" aria-describedby={warning?'muster-save-note':undefined} className={view.hasSave?'':'embark'} onClick={()=>enter(path)}>{hasQuick?'重置独立档出战':'独立档出战'}</button>
      </div>:<div className="muster-actions">
       <button id="beginJourney" aria-describedby={warning?'muster-save-note':undefined} onClick={()=>enter(path,false)}>直接踏入守火庭</button>
       <button id="beginPrologue" aria-describedby={warning?'muster-prologue-note':undefined} className="embark" onClick={()=>enter(path,true)}>序章 · 营救小禾</button>
      </div>}
     {warning&&!quick&&<small id="muster-prologue-note">开启序章也会替换当前正式档</small>}
    </footer>
  </section>:<div className="title-copy">
    <h1>烬誓<span>无王之环</span></h1>
    <p className="title-story">他们替众生签下永生。<br/>你要把名字，一个一个带回来。</p>
    <div className="title-actions">
      <button className="primary dnf-prologue-btn" id="startPrologue" onClick={e=>{opener.current=e.currentTarget.id;setQuick(false);setPrologue(true);setCreation(true);}}>
        <b>救下小禾 · 序章开局</b><small>林径劫灯　·　寻回第七盏窗灯</small>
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
 return (native||picker)?createPortal(screen,document.body):screen;
}
