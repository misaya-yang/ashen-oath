import {content} from '../data/content';
import {frontier} from '../data/frontiers';
import {GEAR_SETS,GEAR_SLOT_CONFIG} from '../data/gearConfig';
import {returnees,requestState,returneeArt,type Returnee} from '../data/returnees';
import {runtime} from '../game/Runtime';
import type {CampaignState} from '../domain/types';
import './district-letters.css';

export function DistrictLetter({person:p}:{person:Returnee}){
 const c=runtime.campaign!,s=c.state,state=requestState(s,p);
 const d=frontier(p.dungeon);
 if(!d||state==='away'||p.town!==s.town)return null;
 const answer=s.flags['returnee.first.'+p.id]==='risk'?p.risk:p.road;
 const text={waiting:p.offer,sent:p.dispatch,ready:answer+ p.thanks,done:p.after}[state];
 const greet=()=>{
   if(!c.meetReturnee(p.id)){runtime.toast('暂时无法交付，请先检查材料余量。');return;}
   runtime.resultChime?.('reward');
 };
 return <section className="district-letter" data-returnee={p.id} data-state={state}>
   <aside><img src={returneeArt(p)} alt=""/><b>{p.job} · {p.name}</b></aside>
   <article>
    <small>{content.towns[p.town].name}　/　{state==='waiting'?'来客的委托':state==='sent'?'赴约':state==='ready'?'报平安':'故人重逢'}</small>
    <h2>{p.title}</h2>
    <p>{text}</p>
    <div className="dispatch-plan">
     <b>{d.name}　·　{GEAR_SETS[d.set].name}套装</b>
     <span>{d.objective}</span>
     {state!=='done'&&<span>首次回报　余烬核心 × 1　图鉴残页 × 3</span>}
     {state==='done'&&d.preferred&&<span>再探可补缺，险路可指定{GEAR_SLOT_CONFIG[d.preferred].label}。</span>}
    </div>
    {state==='waiting'||state==='ready'?<button type="button" data-answer={p.id} className="primary" onClick={greet}>
     {state==='ready'?'收下谢礼':'接下委托'}</button>:
     <button type="button" data-depart={p.dungeon} className="primary" onClick={()=>runtime.openMap(p.dungeon)}>查看{d.name} →</button>}
   </article>
 </section>;
}

export function DistrictJournal({s}:{s:CampaignState}){
 const found=returnees.filter(p=>requestState(s,p)!=='away');
 if(!found.length)return null;
 return <section className="dispatch-journal"><h3>城中来信</h3>
  {found.map(p=>{
   const state=requestState(s,p),d=frontier(p.dungeon)!;
   return <div key={p.id}><b>{p.title}</b>
    <span>{content.towns[p.town].name} · {p.name}　{state==='waiting'?'等待见面':state==='sent'?'前往'+d.name:state==='ready'?'回城报平安':'已赴约'}</span>
    {s.route==='town'&&<button type="button" onClick={()=>runtime.openMap(d.id)}>查看舆图</button>}</div>;
  })}
 </section>;
}
