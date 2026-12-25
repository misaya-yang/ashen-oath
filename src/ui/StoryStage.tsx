import {useEffect,useMemo,useRef,useState,type CSSProperties,type MouseEvent} from 'react';
import {createPortal} from 'react-dom';
import {company} from '../data/company';
import {districtHostArt} from '../data/districtDesks';
import {XIAOHE_ART} from '../data/prologue';
import {
 isCorePortrait,
 v7BossPortrait,
 v7ExpressionSheet,
 type StoryBeat,
 type StoryChoice,
 type StoryExpression,
 type StoryScene,
} from '../data/v7Narrative';
import {bust,type PathId} from './ProfessionSelect';
import './story-stage.css';

export interface StoryStageProps {
 scene:StoryScene;
 step:number;
 playerPath:PathId;
 onAdvance:()=>void;
 onChoose:(choice:StoryChoice)=>void;
 onSkip:()=>void;
}

const EXPR_POS:Record<StoryExpression,string>={
 neutral:'0% 0%',
 warm:'100% 0%',
 grim:'0% 100%',
 sorrow:'100% 100%',
};

const EXPR_LABEL:Record<StoryExpression,string>={
 neutral:'常态',
 warm:'温色',
 grim:'凛然',
 sorrow:'动容',
};

const EMBER_SPECS=[
 {x:'14%',sz:'5px',dur:'2.6s',delay:'0s',drift:'22px'},
 {x:'29%',sz:'4px',dur:'3.1s',delay:'0.3s',drift:'-16px'},
 {x:'46%',sz:'6px',dur:'2.4s',delay:'0.15s',drift:'18px'},
 {x:'64%',sz:'4px',dur:'2.9s',delay:'0.45s',drift:'-20px'},
 {x:'78%',sz:'5px',dur:'2.5s',delay:'0.2s',drift:'14px'},
 {x:'89%',sz:'3px',dur:'3.2s',delay:'0.55s',drift:'-12px'},
] as const;

function prefersReducedMotion():boolean{
 return typeof window==='undefined'||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function fallbackNpcSrc(speakerId:string):string{
 if(speakerId==='xiaohe')return XIAOHE_ART;
 if(speakerId==='ivra')return 'assets/world/ivra-lamplighter.webp';
 return districtHostArt(speakerId)?.path??'assets/npcbody-'+speakerId+'.png';
}

function StoryPortrait({
 beat,
 playerPath,
 speaking,
}:{
 beat:StoryBeat;
 playerPath:PathId;
 speaking:boolean;
}){
 const [failedKey,setFailedKey]=useState<string|null>(null);
 const id=beat.speakerId;
 const expr=beat.expression;
 const isPlayer=id==='player';
 const isCompanyMember=!isPlayer&&Object.hasOwn(company,id);
 const core=isCorePortrait(id);
 const bossArt=!isPlayer&&!core?v7BossPortrait(id):null;
 const sheetUrl=core?v7ExpressionSheet(id):null;
 const sheetKey=sheetUrl?`${id}:${sheetUrl}`:null;
 const sheetBroken=!!sheetKey&&failedKey===sheetKey;

 let media;
 if(isPlayer||isCompanyMember){
  const path=(isPlayer?playerPath:id) as PathId;
  media=<img className="story-portrait-img" src={bust(path)} alt={beat.speakerName} draggable={false}/>;
 }else if(core&&sheetUrl&&!sheetBroken){
  media=<>
   <div
    className="story-portrait-expr"
    data-expr={expr}
    role="img"
    aria-label={beat.speakerName}
    style={{
     backgroundImage:`url("${sheetUrl}")`,
     backgroundSize:'200% 200%',
     backgroundPosition:EXPR_POS[expr],
    }}
   />
   <img
    src={sheetUrl}
    alt=""
    aria-hidden="true"
    style={{display:'none'}}
    onError={()=>setFailedKey(sheetKey)}
   />
  </>;
 }else if(bossArt&&failedKey!==bossArt){
  media=<img
   className="story-portrait-img is-boss"
   src={bossArt}
   alt={beat.speakerName}
   draggable={false}
   onError={()=>setFailedKey(bossArt)}
  />;
 }else{
  const fb=id==='aether'?(v7BossPortrait('ringless')??fallbackNpcSrc('keeper')):fallbackNpcSrc(id);
  media=<img
   className="story-portrait-img is-fullbody"
   src={fb}
   alt={beat.speakerName}
   draggable={false}
   onError={e=>{e.currentTarget.style.visibility='hidden';}}
  />;
 }

 return <div className={'story-portrait-frame '+(speaking?'is-speaking':'is-dimmed')} data-portrait-id={id}>
  {media}
 </div>;
}

export function StoryStage({scene,step,playerPath,onAdvance,onChoose,onSkip}:StoryStageProps){
 const total=scene.beats.length;
 const safeStep=Math.max(0,Math.min(step,total-1));
 const beat=scene.beats[safeStep];
 const fullText=beat?.text??'';
 const hasChoices=!!(beat?.choices&&beat.choices.length>0);
 const hasChoicesLater=useMemo(
  ()=>scene.beats.some((b,idx)=>idx>safeStep&&!!b.choices&&b.choices.length>0),
  [scene.beats,safeStep],
 );

 const beatKey=`${scene.id}:${safeStep}`;
 const [typing,setTyping]=useState<{key:string;count:number}>(()=>({
  key:beatKey,
  count:prefersReducedMotion()?fullText.length:0,
 }));
 const onAdvanceRef=useRef(onAdvance);
 const dialog=useRef<HTMLDivElement>(null);
 onAdvanceRef.current=onAdvance;

 const revealed=typing.key===beatKey?typing.count:prefersReducedMotion()?fullText.length:0;

 useEffect(()=>{
  if(!beat)return;
  if(prefersReducedMotion()){
   setTyping({key:beatKey,count:fullText.length});
   return;
  }
  setTyping({key:beatKey,count:0});
  if(fullText.length===0)return;
  const timer=window.setInterval(()=>{
   setTyping(prev=>{
    const cur=prev.key===beatKey?prev.count:0;
    if(cur+1>=fullText.length){
     window.clearInterval(timer);
     return {key:beatKey,count:fullText.length};
    }
    return {key:beatKey,count:cur+1};
   });
  },22);
  return ()=>window.clearInterval(timer);
 },[beatKey,fullText,beat]);

 const isTyping=revealed<fullText.length;

 const handleStepAction=()=>{
  if(isTyping){
   setTyping({key:beatKey,count:fullText.length});
   return;
  }
  if(!hasChoices)onAdvanceRef.current();
 };

 useEffect(()=>{
  dialog.current?.focus({preventScroll:true});
 },[beatKey]);

 useEffect(()=>{
  const onKey=(e:KeyboardEvent)=>{
   if(e.code==='Tab'){
    const buttons=Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>('button:enabled')??[]);
    const index=buttons.findIndex(b=>b===document.activeElement);
    e.preventDefault();
    e.stopPropagation();
    if(buttons.length)buttons[index<0?(e.shiftKey?buttons.length-1:0):(index+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
    return;
   }
   if(e.code==='Space'||e.code==='Enter'){
    if(!e.repeat&&document.activeElement?.closest('[data-story-skip]'))return;
    if(hasChoices&&!isTyping&&document.activeElement?.closest('[data-story-choice]'))return;
    e.preventDefault();
    e.stopPropagation();
    if(e.repeat)return;
    if(isTyping){
     setTyping({key:beatKey,count:fullText.length});
    }else if(!hasChoices){
     onAdvanceRef.current();
    }
   }else if(e.code==='Escape'){
    e.preventDefault();
    e.stopPropagation();
   }
  };
  window.addEventListener('keydown',onKey,true);
  return ()=>window.removeEventListener('keydown',onKey,true);
 },[beatKey,hasChoices,isTyping,fullText.length]);

 const {leftActor,rightActor}=useMemo(()=>{
  let left:StoryBeat|null=null;
  let right:StoryBeat|null=null;
  for(let i=0;i<=safeStep;i++){
   const b=scene.beats[i];
   if(!b)continue;
   if(b.side==='left')left=b;
   else right=b;
  }
  return {leftActor:left,rightActor:right};
 },[scene.beats,safeStep]);

 if(!beat)return null;

 const visibleText=isTyping?fullText.slice(0,revealed):fullText;
 const isLast=safeStep>=total-1;

 const onBoxClick=(e:MouseEvent)=>{
  if((e.target as HTMLElement).closest('button'))return;
  handleStepAction();
 };

 const stage=<div
  className="story-stage-overlay"
  ref={dialog}
  tabIndex={-1}
  role="dialog"
  aria-modal="true"
  aria-label={scene.title}
  data-story-stage={scene.id}
  data-story-step={safeStep}
  data-story-expression={beat.expression}
  data-story-cue={beat.cue}
  data-has-choices={hasChoices?'true':undefined}
 >
  {scene.backdrop&&<div className="story-stage-backdrop" style={{backgroundImage:`url("${scene.backdrop}")`}} aria-hidden="true"/>}
  <div className="story-stage-vignette" aria-hidden="true"/>
  {beat.cue==='flash'&&<div key={`flash-${scene.id}-${safeStep}`} className="story-stage-flash" aria-hidden="true"/>}
  {beat.cue==='ember'&&<div key={`ember-${scene.id}-${safeStep}`} className="story-stage-embers" aria-hidden="true">
   {EMBER_SPECS.map((sp,i)=><i key={i} style={{'--x':sp.x,'--sz':sp.sz,'--dur':sp.dur,'--delay':sp.delay,'--drift':sp.drift} as CSSProperties}/>)}
  </div>}

  <div className="story-stage-shell">
   <header className="story-stage-header">
    <div className="story-stage-title">
     <strong>{scene.title}</strong>
     {scene.subtitle&&<span>{scene.subtitle}</span>}
    </div>
    <div className="story-stage-top-actions">
     <span className="story-stage-progress">
      <span className="story-thread" aria-hidden="true">
       {scene.beats.map((b,i)=><i key={i} data-position={i===safeStep?'now':i<safeStep?'past':'next'} data-fork={!!b.choices?.length||undefined}/>)}
      </span>
      {safeStep+1} / {total}
     </span>
     {!hasChoices&&<button
      type="button"
      className="story-stage-skip"
      data-story-skip=""
      onClick={e=>{e.stopPropagation();onSkip();}}
     >{hasChoicesLater?'跳过至抉择':'跳过'}</button>}
    </div>
   </header>

   <section className="story-stage-actors" aria-hidden="true">
    <div className={'story-actor-slot is-left'+(beat.side==='left'?' is-active-side':'')}>
     {leftActor&&<StoryPortrait beat={leftActor} playerPath={playerPath} speaking={beat.side==='left'}/>}
    </div>
    <div className={'story-actor-slot is-right'+(beat.side==='right'?' is-active-side':'')}>
     {rightActor&&<StoryPortrait beat={rightActor} playerPath={playerPath} speaking={beat.side==='right'}/>}
    </div>
   </section>

   <footer key={beatKey} className="story-stage-footer">
    <div className="story-dialogue-box" onClick={onBoxClick}>
     <div className="story-speaker-row">
      <div className="story-speaker-identity">
       <span className="story-speaker-name" aria-label={beat.speakerName+' · '+EXPR_LABEL[beat.expression]}>{beat.speakerName}</span>
       {beat.speakerTag&&<span className="story-speaker-role">{beat.speakerTag}</span>}
      </div>
     </div>

     <p className="story-beat-text" aria-live="polite" aria-label={fullText}>
      {visibleText}
      {isTyping&&<span className="story-caret" aria-hidden="true"/>}
     </p>

     {hasChoices&&beat.choices&&<div className="story-choices-tray" role="group" aria-label="誓约抉择" onClick={e=>e.stopPropagation()}>
      {beat.choices.map(choice=>{
       const locked=!!choice.lockedReason;
       return <button
        key={choice.id}
        type="button"
        className="story-choice-card"
        data-story-choice={choice.id}
        data-choice-tag={choice.tag}
        data-locked={locked?'true':undefined}
        disabled={locked}
        onClick={e=>{
         e.stopPropagation();
         if(!locked)onChoose(choice);
        }}
       >
        <span className="story-choice-head">
         <span className="story-choice-badge">{choice.tag}</span>
         <span className="story-choice-label">{choice.label}</span>
        </span>
        <span className="story-choice-hint">{choice.consequenceHint}</span>
        {locked&&<span className="story-choice-lock">未解锁：{choice.lockedReason}</span>}
       </button>;
      })}
     </div>}

     {!hasChoices&&<div className="story-controls-row">
      <span className="story-hint-key">{isTyping?'点击或按 Space 全显本句':'点击或按 Space / Enter 继续'}</span>
      <button
       type="button"
       className="story-next-btn"
       data-story-next=""
       onClick={e=>{e.stopPropagation();handleStepAction();}}
      >{isTyping?'全显':isLast?'结束对谈 →':'下一句 →'}</button>
     </div>}
    </div>
   </footer>
  </div>
 </div>;

 return typeof document!=='undefined'?createPortal(stage,document.body):stage;
}
