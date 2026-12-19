import {warmBarIcons} from './components';
import {createPortal} from 'react-dom';
import {warmSheetPack} from '../game/animation/sheetPacks';
import {warmCombatSheets} from '../game/animation/combatWarmup';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {runtime,type UiState} from '../game/Runtime';
import {content} from '../data/content';
import {company} from '../data/company';
import {PROFESSIONS} from '../data/professions';
import {isProfession} from '../domain/professionBars';
import type {Difficulty} from '../shared/types';
import {lastHero,readHeroes} from '../save/heroSlots';
import {hallChoices,HeroHall} from './HeroHall';
import type {PathId} from './ProfessionSelect';
import {JourneyPaths} from './JourneyPaths';

export function Title({view,native=false}:{view:UiState;native?:boolean}){
 const [creation,setCreation]=useState(false),[practice,setPractice]=useState(false);
 const [quick,setQuick]=useState(false);
 const [records,refresh]=useState(readHeroes);
 const [chosen,select]=useState(lastHero);
 useEffect(()=>{
  const update=()=>refresh(readHeroes());
  window.addEventListener('storage',update);
  return ()=>window.removeEventListener('storage',update);
 },[]);
 const entries=hallChoices(records);
 const selected=entries.find(e=>e.record.slot===chosen)??entries[0];
 const record=selected?.record;
 // Pair a legacy vault-only character with its own story. Neither a
 // separate role nor an import should replace the independent run.
 const free=record?.storyFree&&record.vault?record.slot:records.find(r=>r.free)?.slot;
 const hasQuick=!!record?.vault,hasStory=!!record?.story;
 const slot=record?.free?free:record?.slot;
 const [path,setPath]=useState<PathId>('elementalist'),[difficulty,setDifficulty]=useState<Difficulty>('standard');
 const opener=useRef<string|null>(null),firstChoice=useRef<HTMLButtonElement>(null);
 const closePicker=()=>{setPractice(false);setCreation(false);setQuick(false);refresh(readHeroes());};
 const combatChoice=quick||practice;
 useEffect(()=>{
   if((navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)return;
   warmBarIcons();
   if(combatChoice){warmCombatSheets(runtime.combatPreloads);return;}
   // Give the portrait and first paint a head start. Prefetch only shared
   // compressed sheets, with no decoded bitmaps held during hero selection.
   const timer=window.setTimeout(()=>{
     for(const path of runtime.combatPreloads)warmSheetPack(path);
   },300);
   return ()=>window.clearTimeout(timer);
 },[combatChoice]);
 useLayoutEffect(()=>{
   if(practice||creation)firstChoice.current?.focus({preventScroll:true});
   else if(opener.current){document.getElementById(opener.current)?.focus({preventScroll:true});opener.current=null;}
 },[practice,creation]);
 function enter(id:PathId,asPrologue=false){
   const base=isProfession(id)?PROFESSIONS[id].baseClass:id,job=isProfession(id)?id:undefined;
   if(practice){runtime.startTraining(base,false,job);}
   else if(quick&&slot!==undefined)runtime.startVault(base,difficulty,job,slot);
   else if(free===undefined)runtime.toast('没有空余角色位置。');
   else if(asPrologue)runtime.startPrologue(base,difficulty,job,free);
   else runtime.start(base,difficulty,job,free);
 }
 const warning=quick&&hasQuick?'重置仅替换此角色的独立地窟进度':null;
 const title=practice?'选择演武职业':quick?'选择出战职业':'以何种力量，走过长夜？';
 const region=practice?'独立演武场':quick?'暮灯地窟':'新的旅程';
 const picker=practice||creation;
 const screen=<div className={'title-screen'+(picker?' muster-screen':' title-native')} data-returning={hasStory||hasQuick||undefined}>
  {picker?<section className="path-select" aria-labelledby={practice?'practice-title':'journey-title'}
    onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();closePicker();}}}>
    <header className="muster-nav">
     <button onClick={closePicker}><svg aria-hidden="true" width="25" height="15" viewBox="0 0 25 15"><path d="M9 1 2 7.5 9 14M2 7.5h22" fill="none" stroke="currentColor"/></svg>{practice?'返回标题':'返回'}</button>
     <span>{region}{quick&&hasStory?'　·　'+company[selected.path].name:''}</span>
    </header>
    <div className="muster-scroll">
     <h2 id={practice?'practice-title':'journey-title'}>{title}</h2>
     <JourneyPaths entry={practice?'practice':quick?'vault':'town'} selected={path} practice={practice} native={native} first={firstChoice} onSelect={practice?enter:setPath}/>
     {!practice&&<div className="muster-difficulty">
       <div className="difficulty-row" role="group" aria-label="难度"><strong>难度</strong>{Object.entries(content.difficulties).map(([id,d])=>
        <button key={id} data-difficulty={id} aria-pressed={difficulty===id} onClick={()=>setDifficulty(id as Difficulty)}>{d.name}</button>)}
       </div>
       <p>{difficulty==='explore'?'降低所受伤害，延长出招预警':difficulty==='standard'?'看准起手，闪避后接连招':'更短的预警，敌人进攻更紧密'}</p>
     </div>}
     {quick&&hasStory&&hasQuick&&<button type="button" className="muster-merge" onClick={()=>runtime.mergeVaultIntoMain(slot)}>合并独立档收获到主档</button>}
    </div>
    <footer>
     {warning&&<p className="muster-save-note" id="muster-save-note">{warning}</p>}
     {practice?<p className="muster-practice-note">{native?'轻触头像进入演武场':'悬停预览，选择职业即入场'} · 招式全开 · 不影响存档</p>
     :quick?<div className="quick-vault-actions">
       {hasStory&&<button id="beginMainVault" className="embark" onClick={()=>{const base=isProfession(path)?PROFESSIONS[path].baseClass:path,job=isProfession(path)?path:undefined;runtime.startMainVault(difficulty,job,base,slot);}}>主档出战</button>}
       {hasQuick&&<button id="resumeVault" onClick={()=>runtime.continue(true,slot)}>继续独立档</button>}
       <button id="beginVault" aria-describedby={warning?'muster-save-note':undefined} className={hasStory?'':'embark'} onClick={()=>enter(path)}>{hasQuick?'重置独立档出战':'独立档出战'}</button>
      </div>:<div className="muster-actions">
       <button id="beginJourney" onClick={()=>enter(path,false)}>直接踏入守火庭</button>
       <button id="beginPrologue" className="embark" onClick={()=>enter(path,true)}>序章 · 营救小禾</button>
      </div>}
    </footer>
  </section>:selected?<HeroHall entries={entries} selected={selected} free={free} select={select} create={(id,story)=>enter(id,story)}
    menu={(mode,id)=>{
     opener.current=id;
     const firstNew=mode==='new'&&hasStory?entries.find(e=>e.record.free):undefined;
     setPath(firstNew?.path??selected.path);setDifficulty('standard');
     setQuick(mode==='vault');setPractice(mode==='practice');setCreation(mode!=='practice');
    }}/> :<p role="alert">角色进度暂时无法读取，原档已保留。</p>}
  {view.toast&&<div role="status" className="hall-notice">{view.toast}</div>}
 </div>;
 return createPortal(screen,document.body);
}
