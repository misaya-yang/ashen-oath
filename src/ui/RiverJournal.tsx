import {lazy,Suspense,useEffect,useId,useRef,useState} from 'react';
import {company} from '../data/company';
import {content} from '../data/content';
import {riverReceipt} from '../data/riverScript';
import {V7_OATH_LIST} from '../data/v7Narrative';
import {RIVER_STOPS,riverCount,riverRecord,riverRescueCleared,riverHomecoming,riverDeedRecord,riverLegacyEnding,nextRiverRescue} from '../domain/riverWatch';
import type {CampaignState} from '../domain/types';
import {runtime} from '../game/Runtime';
import './river-journal.css';

const numerals=['一','二','三','四','五','六'];
const RiverMorning=lazy(()=>import('./RiverMorning'));

export default function RiverJournal({state,inTown,resume}:{
 state:CampaignState;inTown:boolean;resume?:number;
}){
 const count=riverCount(state);
 const [open,setOpen]=useState(()=>resume!==undefined&&!!riverRecord(state,resume));
 const [morning,setMorning]=useState(false);
 const morningId=useId();
 const returnButton=useRef<HTMLButtonElement>(null);
 const logId=useId();
 const next=RIVER_STOPS[count];
 const rescued=RIVER_STOPS.filter((_,i)=>riverRescueCleared(state,i)).length;
 const pending=nextRiverRescue(state);
 const earlier=pending>=0&&pending<count;
 const legacy=riverLegacyEnding(state)&&rescued<6;
 const canListen=inTown&&next&&runtime.campaign?.nextRiverStop()===count;
 const dungeon=next&&content.dungeons[next.dungeon];
 const hint=legacy?'旧行记已保留。可从'+RIVER_STOPS[pending].location+'重走渡口。'
  :earlier?'待赴约 · '+RIVER_STOPS[pending].location+'，清场后再敲渡铃。':!next?'六处救援均已完成。'
  :canListen?'断桥又传来一声回敲。'
  :runtime.campaign?.missionStatus(dungeon.mission)==='locked'?'交付这一幕的委托，沿主线再寻铃声。'
  :dungeon.name+' · '+next.location+'，清场后敲铃。';

 // The parent modal takes focus on mount. Resume after it has entered, unless
 // the player already moved to another control while the journal was loading.
 useEffect(()=>{
  if(resume===undefined)return;
  const frame=requestAnimationFrame(()=>{
   const button=returnButton.current;
   if(!button||!button.offsetParent)return;
   if(document.activeElement!==button.closest('[role="dialog"]')&&document.activeElement!==document.body)return;
   button.focus({preventScroll:true});
   (button.closest('li')??button).scrollIntoView({block:'nearest'});
  });
  return ()=>cancelAnimationFrame(frame);
 },[resume]);

 return <section className="river-journal" aria-label="第二百人" data-river-journal={count}>
  <div className="river-cover">
   <img alt="" src="assets/v7/river-gate.webp" decoding="async"/>
   <button type="button" className="river-fold" data-river-toggle="" aria-expanded={open} aria-controls={logId} onClick={()=>setOpen(!open)}>
    <span className="river-caption">断桥 · 扳闸人桑九</span>
    <span className="river-title">第二百人</span>
    <span className="river-bearing">{hint}</span>
    <span className="river-read">
     <span className="river-lamps" aria-hidden="true">
      {RIVER_STOPS.map((stop,i)=><i key={stop.dungeon} data-lit={i<count||undefined}/>)}
     </span>
     {open?'收起':'沿路回敲'} · 已听 {count}/6 · 已救 {rescued}/6
    </span>
   </button>
   {canListen&&<button type="button" className="river-answer" data-river-listen={count}
    ref={resume===count?returnButton:undefined} onClick={()=>runtime.openRiverStory(count)}>
    补听第{numerals[count]}声
   </button>}
   {inTown&&!!state.ending&&riverHomecoming(state)&&<button type="button" className="river-answer" data-river-morning=""
    aria-expanded={morning} aria-controls={morningId} onClick={()=>setMorning(!morning)}>
    {morning?'合上交班簿':'后日谈 · 半天假'}
   </button>}
  </div>
  {morning&&<div id={morningId}><Suspense fallback={<p role="status">天快亮了…</p>}>
    <RiverMorning state={state}/>
  </Suspense></div>}
  {open&&<div id={logId} className="river-log">
   <p>{legacy?'旧行记里的桑九已上岸。重走会记下这次亲手带回的东西。':rescued===6?'桑九也上岸了。两百枚铜筹，一个人都没落下。':'桑九守着闸杆。铃声能在城里补听，人要回到现场亲手接。'}</p>
   {inTown&&pending>=0&&runtime.campaign?.canEnter(RIVER_STOPS[pending].dungeon)&&<button type="button" className="river-waypoint" onClick={()=>runtime.openMap(RIVER_STOPS[pending].dungeon)}>
    舆图 · 去{RIVER_STOPS[pending].location}{legacy?'重走':earlier?'赴约':'敲铃'} →
   </button>}
   {count>0&&<ol>
    {RIVER_STOPS.slice(0,count).map((stop,index)=>{
     const record=riverRecord(state,index)!;
     const receipt=riverReceipt(index,record.reply);
     const oath=V7_OATH_LIST[index-1]?.options.find(o=>o.id===record.oath);
     return <li key={stop.dungeon} data-river-stop={index}>
      <div className="river-place">
       <small>第{numerals[index]}声 · {stop.location}</small>
       <strong>{stop.title}</strong>
      </div>
      <div className="river-receipt">
       <b>{company[record.path].name} · {receipt.label}</b>
       <p>{riverRescueCleared(state,index)?'已救援 · 桑九「'+receipt.line+'」':riverDeedRecord(state,index)?'旧行记 · 桑九「'+receipt.line+'」':'已应约 · 现场未完成'}</p>
       {oath&&<small>当时的誓约 · {oath.label}</small>}
      </div>
      {inTown&&<button type="button" data-river-listen={index} ref={resume===index?returnButton:undefined}
       aria-label={'回听第'+numerals[index]+'声 · '+stop.title} onClick={()=>runtime.openRiverStory(index)}>回听</button>}
     </li>;
    })}
   </ol>}
   {!inTown&&count>0&&<small>回到城镇即可重听旧日的回敲。</small>}
  </div>}
 </section>;
}
