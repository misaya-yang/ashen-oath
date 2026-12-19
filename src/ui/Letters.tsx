import {PathPortrait} from './ProfessionSelect';
import {useRef,useState} from 'react';
import {content} from '../data/content';
import {company} from '../data/company';
import {townResidentName} from '../data/districtDesks';
import {letters,receipt,waitingLetters} from '../domain/letters';
import type {CampaignState} from '../domain/types';
import {runtime} from '../game/Runtime';
import {asset,preview} from './components';
import './letters.css';

export function LastWords({s}:{s:CampaignState}){
 const [opened,show]=useState(false),[page,turn]=useState(0);
 const frame=useRef<HTMLDialogElement>(null);
 const r=s.result,letter=letters.find(l=>l.quest===r?.mission);
 if(!r||r.delve||r.reason!=='victory'||!letter)return null;
 const q=content.quests[letter.quest],d=content.dungeons[q.dungeon],chief=content.bosses[d.boss!];
 const path=s.profession??s.classId,ch=content.chronicles.find(c=>c.id===letter.chapter)!;
 const picked=ch.choices.find(choice=>choice.id===s.flags['chronicle_'+ch.id]);
 const line=ch.lines[page],last=page===ch.lines.length-1,reader=townResidentName(q.town,q.host);
 return <section className="last-words" data-letter={letter.quest} style={{backgroundImage:
     'linear-gradient(90deg,#0a0e15fa,#0b0e14af),url("'+asset('bg-'+d.region+'-hd.webp')+'")'}}>
   <small>{chief.name}　／　{letter.token}</small>
   <blockquote>{chief.defeat}</blockquote>
   <div className="letter-bearer"><img src={preview('face-'+path)} alt=""/>
    <span>{company[path].name}　{s.claims[receipt(letter)]?'已交给':'捎给'}{reader}<br/>{letter.next}</span>
   </div>
   <button className="text-button" data-read-letter aria-haspopup="dialog" onClick={()=>{
      turn(0);show(true);frame.current?.showModal();
   }}>展开回忆　{ch.title}　→</button>
   <dialog className="letter-reading" ref={frame} aria-label={ch.title} onClose={()=>show(false)}
    style={{backgroundImage:'linear-gradient(100deg,#0b0d13a6,#120f16c9),url("'+asset('bg-'+d.region+'-hd.webp')+'")'}}>
    {opened&&<div className="letter-stage">
     <PathPortrait id={path}/>
     <section>
      <header><small>无王之书　／　第 {d.chapter} 幕</small><button data-fold onClick={()=>frame.current?.close()}>合起信笺</button></header>
      <h2>{ch.title}</h2>
      <article key={page} aria-live="polite">
       <small>{line.speaker}　{page+1} / {ch.lines.length}</small><p>{line.text}</p>
      </article>
      {last&&(picked?<div className="letter-choice"><small>已落笔　·　{picked.label}</small><p>{picked.answer}</p></div>:
       <div className="letter-choice"><small>请由你落笔　·　选择会记入无王之书</small>
        {ch.choices.map(a=><button key={a.id} data-memory={a.id} onClick={()=>{
          if(runtime.act(()=>runtime.campaign!.resolveChronicle(ch.id,a.id)))runtime.resultChime?.('reward');
        }}>{a.label}</button>)}</div>)}
      <footer>{page>0&&<button onClick={()=>turn(page-1)}>上一句</button>}
       {!last?<button className="primary" onClick={()=>turn(page+1)}>继续　→</button>:
       <button className="primary" onClick={()=>frame.current?.close()}>收好{letter.token}</button>}</footer>
     </section>
    </div>}
   </dialog>
 </section>;
}
export function HandOff({s,host}:{s:CampaignState;host:string}){
 const [recent,mark]=useState('');
 const todo=waitingLetters(s,host),previous=letters.find(l=>l.quest===recent&&s.claims[receipt(l)]&&content.quests[l.quest].host===host);
 if(!todo.length&&!previous)return null;
 return <section className="hand-off">
  {previous&&<article><small>落款　／　羁绊 +3</small><p>{previous.kept}</p><p>{previous.next}</p></article>}
  {todo.map(l=><article key={l.quest}>
   <small>随身带回　／　{l.token}</small>
   <p>{content.bosses[content.dungeons[content.quests[l.quest].dungeon].boss!].defeat}</p>
   <button className="primary" data-deliver={l.quest} onClick={()=>{
     if(runtime.act(()=>runtime.campaign!.deliverWord(l.quest,host))){
       mark(l.quest);runtime.resultChime?.('reward');
     }
   }}>转告最后的话　·　羁绊 +3</button>
  </article>)}
 </section>;
}
