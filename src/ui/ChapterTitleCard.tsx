import {useEffect,useRef,type CSSProperties} from 'react';
import {createPortal} from 'react-dom';
import type {ChapterTitleCardDef} from '../data/v7Narrative';
import './chapter-card.css';

const CARD_EMBERS=[
 {x:'18%',sz:'4px',delay:'0.05s',drift:'14px'},
 {x:'34%',sz:'5px',delay:'0.22s',drift:'-12px'},
 {x:'52%',sz:'4px',delay:'0.1s',drift:'16px'},
 {x:'69%',sz:'5px',delay:'0.3s',drift:'-18px'},
 {x:'83%',sz:'3px',delay:'0.18s',drift:'10px'},
] as const;

export function ChapterTitleCard({
 card,
 onDismiss,
}:{
 card:ChapterTitleCardDef;
 onDismiss:()=>void;
}){
 const dismissed=useRef(false);
 const onDismissRef=useRef(onDismiss);
 onDismissRef.current=onDismiss;
 const finish=()=>{
  if(dismissed.current)return;
  dismissed.current=true;
  onDismissRef.current();
 };

 useEffect(()=>{
  dismissed.current=false;
  const timer=window.setTimeout(()=>finish(),2100);
  const onKey=(e:KeyboardEvent)=>{
   if(e.code==='Space'||e.code==='Enter'||e.code==='Escape'){
    e.preventDefault();
    e.stopImmediatePropagation();
    finish();
   }
  };
  window.addEventListener('keydown',onKey,true);
  return ()=>{
   window.clearTimeout(timer);
   window.removeEventListener('keydown',onKey,true);
  };
 },[card.id]);

 const overlay=<div
  className="chapter-card-overlay"
  data-chapter-card={card.id}
  role="dialog"
  aria-modal="true"
  aria-label={`${card.actNum} · ${card.title}`}
  onClick={finish}
 >
  <div
   className="chapter-card-backdrop"
   style={{backgroundImage:`url("${card.backdrop}")`}}
   aria-hidden="true"
  />
  <div className="chapter-card-veil" aria-hidden="true"/>
  <div className="chapter-card-embers" aria-hidden="true">
   {CARD_EMBERS.map((e,i)=><i key={i} style={{'--x':e.x,'--sz':e.sz,'--delay':e.delay,'--drift':e.drift} as CSSProperties}/>)}
  </div>

  <section className="chapter-card-frame">
   <svg className="chapter-card-crest" viewBox="0 0 80 80" aria-hidden="true">
    <circle cx="40" cy="40" r="31" fill="none" stroke="#8c6d3e" strokeWidth="1.2" strokeDasharray="3 4"/>
    <path d="M18 22 A28 28 0 1 1 62 22" fill="none" stroke="#e4be7a" strokeWidth="2.2" strokeLinecap="round"/>
    <path d="M40 9 L45 19 L40 29 L35 19 Z" fill="#f7dfb1"/>
    <path d="M26 40 L40 31 L54 40 L40 49 Z" fill="none" stroke="#d9b472" strokeWidth="1.4"/>
    <circle cx="40" cy="40" r="3.5" fill="#f7dfb1"/>
   </svg>

   <span className="chapter-card-act">{card.actNum}</span>
   <h2 className="chapter-card-title">{card.title}</h2>
   <p className="chapter-card-subtitle">「{card.subtitle}」</p>
   <span className="chapter-card-hint">轻触或按 Space / Enter 继续</span>
  </section>
 </div>;

 return typeof document!=='undefined'?createPortal(overlay,document.body):overlay;
}
