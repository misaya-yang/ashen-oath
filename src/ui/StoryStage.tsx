import {useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties,type MouseEvent} from 'react';
import {createPortal} from 'react-dom';
import type {PathId} from '../data/advancedArts';
import type {StoryBeat,StoryChoice,StoryExpression,StoryScene} from '../data/v7NarrativeCore';
import {storyBackdrop,storyPortrait,warmNextSpeaker,warmStory} from './storyArt';
import './story-stage.css';

export interface StoryStageProps {
 scene:StoryScene;
 step:number;
 playerPath:PathId;
 onAdvance:()=>void;
 onChoose:(choice:StoryChoice)=>void;
 onSkip:()=>void;
 onLater?:()=>void;
}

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

function StoryPortrait({beat,playerPath,speaking}:{beat:StoryBeat;playerPath:PathId;speaking:boolean}){
 const [failed,setFailed]=useState<string>();
 const art=storyPortrait(beat.speakerId,playerPath);
 const src=failed===art.src?art.fallback:art.src;
 const kind=failed===art.src?'body':art.kind;
 return <div className={'story-portrait-frame '+(speaking?'is-speaking':'is-dimmed')} data-portrait-id={beat.speakerId} data-portrait-kind={kind}>
  {src&&<img
   className={kind==='expression'?'story-portrait-expr':'story-portrait-img'+(kind==='boss'?' is-boss':kind==='body'?' is-fullbody':'')}
   data-expr={kind==='expression'?beat.expression:undefined}
   src={src}
   alt={beat.speakerName}
   draggable={false}
   decoding="async"
   fetchPriority={speaking?'high':'auto'}
   onError={()=>setFailed(art.src)}
  />}
 </div>;
}

const sideOf=(beat:StoryBeat)=>beat.speakerId==='sangjiu'?'right':beat.side;

// The suffix reserves its final lines, so a new line never moves the character
// or controls. React only needs to update once, when the sentence is complete.
function useLine(beatKey:string,text:string,hasChoices:boolean){
 const [revealed,setRevealed]=useState('');
 const ink=useRef<HTMLSpanElement>(null);
 const tail=useRef<HTMLSpanElement>(null);
 const typing=!!text&&!hasChoices&&revealed!==beatKey&&!prefersReducedMotion();
 useLayoutEffect(()=>{
  const head=ink.current,rest=tail.current;
  if(!typing||!head||!rest)return;
  const chars=typeof Intl.Segmenter==='function'
   ?Array.from(new Intl.Segmenter('zh',{granularity:'grapheme'}).segment(text),part=>part.segment)
   :Array.from(text);
  const start=performance.now();
  let frame=0,last=0,offset=0;
  rest.textContent=text;
  const draw=(now:number)=>{
   const count=Math.min(chars.length,Math.floor(Math.max(0,now-start)/22));
   if(count===chars.length){setRevealed(beatKey);return;}
   if(count>last){
    while(last<count)offset+=chars[last++].length;
    head.textContent=text.slice(0,offset);
    rest.textContent=text.slice(offset);
   }
   frame=requestAnimationFrame(draw);
  };
  frame=requestAnimationFrame(draw);
  return ()=>cancelAnimationFrame(frame);
 },[beatKey,typing,text]);
 return {ink,tail,typing,reveal:()=>setRevealed(beatKey)};
}

export function StoryStage({scene,step,playerPath,onAdvance,onChoose,onSkip,onLater}:StoryStageProps){
 const total=scene.beats.length;
 const threadLength=total+(scene.beats.at(-1)?.choices?.[0].river?.response.length??0);
 const safeStep=Math.max(0,Math.min(step,total-1));
 const beat=scene.beats[safeStep];
 const fullText=beat?.text??'';
 const hasChoices=!!(beat?.choices&&beat.choices.length>0);
 const hasChoicesLater=useMemo(
  ()=>scene.beats.some((b,idx)=>idx>safeStep&&!!b.choices&&b.choices.length>0),
  [scene.beats,safeStep],
 );

 const beatKey=`${scene.id}:${safeStep}`;
 const {ink,tail,typing:isTyping,reveal}=useLine(beatKey,fullText,hasChoices);
 const onAdvanceRef=useRef(onAdvance);
 const dialog=useRef<HTMLDivElement>(null);
 const lastTap=useRef<{x:number;y:number;at:number}|null>(null);
 onAdvanceRef.current=onAdvance;

 useEffect(()=>{
  if(safeStep===0)warmStory(scene,playerPath);
  warmNextSpeaker(scene,safeStep,playerPath);
 },[scene,safeStep,playerPath]);

 const handleStepAction=()=>{
  if(isTyping){reveal();return;}
  if(!hasChoices)onAdvanceRef.current();
 };

 useLayoutEffect(()=>{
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
    // Never accept a held key as the first decision after skipping. Only a
    // deliberately focused button can commit a choice via native activation.
    const button=document.activeElement?.closest('button:enabled');
    if(!e.repeat&&button&&dialog.current?.contains(button))return;
    e.preventDefault();
    e.stopPropagation();
    if(!e.repeat)handleStepAction();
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
  for(let i=safeStep;i>=0&&(!left||!right);i--){
   const b=scene.beats[i];
   if(!b)continue;
   if(sideOf(b)==='left')left??=b;
   else right??=b;
  }
  return {leftActor:left,rightActor:right};
 },[scene.beats,safeStep]);

 if(!beat)return null;

 const side=sideOf(beat);
 const isLast=safeStep>=total-1;

 const onBoxClick=(e:MouseEvent)=>{
  if((e.target as HTMLElement).closest('button'))return;
  handleStepAction();
 };

 // A rapid second tap on "skip" can land on "later" at the same screen
 // position. Moving to a choice or using a keyboard remains immediate.
 const guardDecision=(event:MouseEvent)=>{
  if(!event.detail)return;
  if(!hasChoices){
   lastTap.current={x:event.clientX,y:event.clientY,at:event.timeStamp};
   return;
  }
  const prev=lastTap.current;
  if(prev&&event.timeStamp-prev.at<300&&Math.hypot(event.clientX-prev.x,event.clientY-prev.y)<24){
   event.preventDefault();
   event.stopPropagation();
  }
 };

 const stage=<div
  className="story-stage-overlay"
  ref={dialog}
  tabIndex={-1}
  role="dialog"
  aria-modal="true"
  aria-label={scene.title}
  aria-describedby="story-current-line"
  onClickCapture={guardDecision}
  data-story-stage={scene.id}
  data-story-step={safeStep}
  data-story-expression={beat.expression}
  data-story-cue={beat.cue}
  data-has-choices={hasChoices?'true':undefined}
 >
  {scene.backdrop&&<div className="story-stage-backdrop" style={{backgroundImage:`url("${storyBackdrop(scene.backdrop)}")`}} aria-hidden="true"/>}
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
       {Array.from({length:threadLength},(_,i)=><i key={i} data-position={i===safeStep?'now':i<safeStep?'past':'next'} data-fork={!!scene.beats[i]?.choices?.length||undefined}/>)}
      </span>
      {safeStep+1} / {threadLength}
     </span>
     {scene.riverStop!==undefined&&hasChoices&&onLater&&<button
      type="button"
      className="story-stage-skip"
      data-story-later=""
      onClick={e=>{e.stopPropagation();onLater();}}
     >稍后再答</button>}
     {!hasChoices&&<button
      type="button"
      className="story-stage-skip"
      data-story-skip=""
      onClick={e=>{e.stopPropagation();onSkip();}}
     >{hasChoicesLater?'跳过至抉择':'跳过'}</button>}
    </div>
   </header>

   <section className="story-stage-actors" aria-hidden="true">
    <div className={'story-actor-slot is-left'+(side==='left'?' is-active-side':'')}>
     {leftActor&&<StoryPortrait beat={leftActor} playerPath={playerPath} speaking={side==='left'}/>}
    </div>
    <div className={'story-actor-slot is-right'+(side==='right'?' is-active-side':'')}>
     {rightActor&&<StoryPortrait beat={rightActor} playerPath={playerPath} speaking={side==='right'}/>}
    </div>
   </section>

   <footer key={beatKey} className="story-stage-footer">
    <div className="story-dialogue-box" onClick={hasChoices?undefined:onBoxClick}>
     <div className="story-speaker-row">
      <div className="story-speaker-identity">
       <span className="story-speaker-name" aria-label={beat.speakerName+' · '+EXPR_LABEL[beat.expression]}>{beat.speakerName}</span>
       {beat.speakerTag&&<span className="story-speaker-role">{beat.speakerTag}</span>}
      </div>
     </div>

     <p id="story-current-line" className="story-beat-text" role="status" aria-live="polite" aria-atomic="true" aria-label={beat.speakerName+'：'+fullText}>
      {isTyping?<span aria-hidden="true" className="story-ink"><span ref={ink}/><span className="story-caret"/><span className="story-tail" ref={tail}/></span>:fullText}
     </p>

     {hasChoices&&beat.choices&&<div className="story-choices-tray" role="group" aria-label="剧情抉择" onClick={e=>e.stopPropagation()}>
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
