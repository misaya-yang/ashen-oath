import {useState} from 'react';
import {crossings} from '../data/crossings';
import {dayOff,shiftLetter} from '../data/riverMorning';
import type {CampaignState} from '../domain/types';
import {runtime} from '../game/Runtime';
import './river-morning.css';

export default function RiverMorning({state}:{state:CampaignState}){
 const [leaf,setLeaf]=useState(-1);
 const dawn=dayOff(state);
 if(!dawn)return null;
 const site=crossings[leaf],note=site&&shiftLetter(state,site);
 const letter=site?note:dawn;
 const selectable=site&&runtime.campaign?.canEnter(site.id);
 const missing=note&&!note.road&&note.risk?site.roadLabel:note&&!note.risk&&note.road?site.riskLabel:undefined;
 return <section className="river-morning" aria-label="后日谈 · 灰港交班簿">
  <nav aria-label="翻阅交班簿">
   <button type="button" aria-pressed={leaf===-1} onClick={()=>setLeaf(-1)}>半天假</button>
   {crossings.map((place,i)=><button type="button" key={place.id} data-shift={place.slug}
    aria-pressed={leaf===i} onClick={()=>setLeaf(i)} data-arrived={state.clears[place.id]>0||undefined}>{place.name}</button>)}
  </nav>
  <div className="river-day" aria-live="polite">
   <img src="assets/v7/river-morning.webp" alt="断桥下的早市船。旧绞盘边搁着一碗热汤。"/>
   <article>
    <small>灰港交班簿　·　{dawn.help} / 6 班到岸</small>
    <h4>{letter?.title??'这班船还没到'}</h4>
    {letter?<>{letter.lines.map(line=><p key={line}>{line}</p>)}<b>—— {letter.name}</b></>:<>
     <p>{site.hook}</p><p>走过{site.name}的任意一条路，就有人来渡口接班。</p>
    </>}
    {missing&&<small>走「{missing}」，可补上另一段见闻。</small>}
    {note&&!note.road&&!note.risk&&<small>旧行记没有记载走过哪条路。再访时可补记。</small>}
    {selectable&&<button type="button" data-shift-map={site.slug} onClick={()=>runtime.openMap(site.id)}>在舆图查看{site.name} →</button>}
   </article>
  </div>
 </section>;
}
