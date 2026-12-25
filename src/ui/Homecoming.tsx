import {useState} from 'react';
import {createPortal} from 'react-dom';
import {townResidentName} from '../data/districtDesks';
import {GEAR_RULES} from '../data/gearConfig';
import {content} from '../data/content';
import {camp,CREW,fieldKey,fieldTask,townPassage,roomName,destinationName,stationLine,sentKey,homeKey,
  witnessed,passages,pendingErrands,nextWorker,workOrders,homeGuests,incomingWord,fieldPassage,type Passage} from '../domain/homecoming';
import type {CampaignState} from '../domain/types';
import {runtime,type UiState} from '../game/Runtime';
import {keyboardLabel} from '../game/combat/bindings';
import './homecoming.css';

const approach:Record<string,string>={jetty:'盐闸夹道下门',store:'流渣槽下门',court:'照名门上路'};
const route=(p:Passage)=>[approach[p.room],roomName(p)].filter(Boolean).join(' → ');
const stationNames={ferry:'渡船',bell:'钟架',wagon:'伤兵车',gate:'炉门'};
function lead(stop=CREW){
 const c=runtime.campaign;
 if(!c||runtime.transitioning||runtime.training||runtime.sceneName!=='Town')return;
 if(runtime.sceneBridge?.lightGuideRoute?.(stop)){
  if(runtime.getSnapshot().panels.length)runtime.clearPanels();
  runtime.toast('跟着地上的金色路签，去见等你的人。');
 }
}

export function HomecomingCall({view,above}:{view:UiState;above:boolean}){
 const s=view.campaign!;
 if(!view.focused||view.panels.length||view.training||view.screen!=='play'||view.scene!=='Town'||view.toast)return null;
 const p=townPassage(s,runtime.isVaultSession);
 const worker=nextWorker(s);
 if(worker&&(!p||s.flags[sentKey(p)]||!p.target&&s.ending)&&!runtime.isVaultSession){
   const near=view.interaction?.id===worker.desk;
   const call=<button className="home-call" type="button" data-worker={worker.id}
    onClick={()=>near?runtime.sceneBridge?.interact():lead(worker.desk)}>
    <small>归来的手艺人 · {townResidentName(worker.town,worker.desk)} →</small>
    <strong>{workOrders(s,worker.desk).find(q=>!q.locked&&!q.claimed)?.job}</strong><span>用材料和烬魂换取神话图鉴残页</span>
   </button>;
   return above?createPortal(call,document.body):call;
 }
 if(!p)return null;
 const done=s.flags[homeKey(p)],sent=s.flags[sentKey(p)];
 const epilogue=!p.target;
 const near=view.interaction?.id===CREW;
 const available=!sent&&!done;
 const title=epilogue&&s.ending?'两岸来信':p.title;
 const status=epilogue?s.ending?'尾声':'归城':done?'已归队':sent?'已约定':'来访';
 const text=epilogue&&s.ending?stationLine(s,p):done?p.outcome:sent?'到'+roomName(p)+'，'+p.action+'。':p.arrival;
 const call=<button className="home-call" data-home-call={p.id} type="button"
  onClick={()=>near?runtime.sceneBridge?.interact():lead()}>
   <small>{status}　·　{near?'交谈':available?p.speaker+' →':stationNames[p.station]+' →'}</small>
   <strong>{title}</strong><span>{text}</span>
 </button>;
 return above?createPortal(call,document.body):call;
}

export function CrewDialogue({state:s}:{state:CampaignState}){
 const [mail,switchPost]=useState(false);
 const local=townPassage(s,runtime.isVaultSession);
 const more=local!==camp&&s.town===camp.town&&!!s.vaultPatrolClears;
 const p=more&&mail?camp:local;if(!p)return null;
 const sent=s.flags[sentKey(p)],home=s.flags[homeKey(p)],d=content.dungeons[p.target];
 const art=d?'assets/bg-'+d.region+'-hd.webp':p.target?'assets/vault/ui/dungeon.webp':'assets/bg-sanctuary-hd.webp';
 const action=(id:string)=>{
  const c=runtime.campaign;
  if(!c||runtime.transitioning||runtime.getSnapshot().panels.at(-1)?.subject!==CREW||!c.dispatchCrew(id,runtime.isVaultSession))return;
  runtime.resultChime?.('reward');
 };
 const completed=witnessed(s);
 const onward=d&&runtime.campaign?.missionStatus(p.id)==='complete'&&runtime.campaign.missionStatus(d.mission)==='available'&&d.town!==s.town;
 const visit=()=>{
  const panel=runtime.getSnapshot().panels.at(-1);
  if(!onward||!sent||runtime.training||runtime.transitioning||runtime.sceneName!=='Town'||panel?.kind!=='dialogue'||panel.subject!==CREW)return;
  if(runtime.campaign?.travelTown(d.town))runtime.navigate('Town');
 };
 return <div className="crew-dialogue" data-crew={p.id} style={{backgroundImage:'linear-gradient(90deg,#0a0e17ec,#080b11af 59%,#0c101642),linear-gradient(0deg,#06090fe6,transparent),url("'+art+'")'}}>
   <div>
    {more&&<button type="button" className="small" data-postbox onClick={()=>switchPost(!mail)}>
      {mail?'回到驿站':'查看岑石的地窟来信'}</button>}
    <small>{p.speaker}　／　{stationNames[p.station]}旁</small>
    <h2>{p.title}</h2>
    <p>“{stationLine(s,p)}”</p>
    {p.target?<section><small>{home?'已归队':sent?'接应中':'同行委托 · 可选'}</small>
     <h3>{destinationName(p)}　·　{route(p)}</h3>
     {!home&&<p>靠近下路的{stationNames[p.station]}，交互{p.action}。{p.effect}击败首领后一起回城。</p>}
     {!sent&&!home?<button className="primary" data-send={p.id} onClick={()=>action(p.id)}>我去接他们</button>:
       onward?<button className="primary" data-ride={p.id} onClick={visit}>同行至{content.towns[d.town].name} →</button>:
       !home&&d&&runtime.campaign?.canEnter(p.target)?<button className="primary" onClick={()=>runtime.openMap(p.target)}>查看远征</button>:
       <button onClick={()=>runtime.closePanel()}>{home?'道别':'记下约定'}</button>}
     {!home&&d&&!runtime.campaign?.canEnter(p.target)&&<small>　{sent&&!onward&&s.quests[p.id]==='ready'?'先回去交付「'+content.quests[p.id].title+'」':'随主线「'+content.quests[d.mission].title+'」出发'}</small>}
    </section>:<section><small>来信　{completed.length} / {passages.length}</small>
     {completed.length?completed.map(a=><p key={a.id}>{a.speaker}　{a.outcome}</p>):<p>门外摆了五张空椅子。旧驿路仍能回去，等你带他们一起入席。</p>}
     {passages.filter(a=>!s.flags[homeKey(a)]&&s.quests[a.id]==='complete').map(a=>
      <div className="late-passage" key={a.id}>
       <span>{a.title} · {route(a)}</span>
       {s.flags[sentKey(a)]?<button onClick={()=>runtime.openMap(a.target)}>查看远征</button>:
        <button data-send={a.id} onClick={()=>action(a.id)}>托赤穗带信</button>}
      </div>)}
    </section>}
   </div>
   <div aria-hidden="true" className={'crew-art '+p.station} style={{backgroundImage:'url("assets/world/return-light.webp")'}}/>
 </div>;
}

export function PassageAtDesk({s,host}:{s:CampaignState;host:string}){
 const p=townPassage(s,runtime.isVaultSession);
 if(!p||p.host!==host)return null;
 return <button className="crew-lead" data-crew-lead={p.id} onClick={()=>lead()}>去{stationNames[p.station]}旁找{p.speaker.split('·').at(-1)} →</button>;
}

export function ResidentOrders({s,desk}:{s:CampaignState;desk:string}){
 const jobs=workOrders(s,desk);if(!jobs.length)return null;
 return <article className="local-orders">
  <small>驿路工单 · 神话图鉴残页 {s.codexShards??0} / {GEAR_RULES.codexCraftShards}</small>
  {jobs.map(q=>{
    const owned=s.gear?.materials[q.stock]??0;
    const work=()=>{
     const panel=runtime.getSnapshot().panels.at(-1);
     if(runtime.transitioning||panel?.kind!=='dialogue'||panel.subject!==desk)return;
     if(runtime.campaign?.fulfillOrder(desk,q.id)){
       runtime.resultChime?.('enhance-ok');
       runtime.toast(q.job+' · 收到图鉴残页 ×1');
     }
    };
    return <div className="late-passage" key={q.id}>
     <div><b>{q.job}</b><p>{q.claimed?'已交工 · 残页已收录':q.locked?'交付「'+content.quests[q.requires].title+'」后解锁':
      q.label+' ×'+q.amount+'（持有 '+owned+'） · '+q.cost+' 烬魂'}</p></div>
     {!q.locked&&!q.claimed&&<button type="button" data-work={q.id} disabled={owned<q.amount||s.runes<q.cost} onClick={work}>换残页 ×1</button>}
    </div>;
  })}
 </article>;
}
function Order({p}:{p:Passage}){
 return <div className="mission-note passage-order" data-order={p.id}>
  <small>{p.speaker}　·　{p.title}</small>
  <b>{destinationName(p)}　·　{route(p)}　·　{p.action}</b><p>{p.effect}带他们一起通关。</p>
 </div>;
}
export function PassageJournal({s}:{s:CampaignState}){
 return <>{s.route==='town'&&homeGuests(s).map(g=>workOrders(s,g.desk).some(q=>!q.claimed)?
  <button key={g.id} className="mission-note passage-order" onClick={()=>lead(g.desk)}>
   {g.job} · 找{townResidentName(g.town,g.desk)}换图鉴残页 →
  </button>:null)}{pendingErrands(s).map(p=><Order key={p.id} p={p}/>)}</>;
}
export function MapOrder({s,dungeon,mode}:{s:CampaignState;dungeon:string;mode?:string}){
 const p=fieldPassage(s,dungeon,mode);return p?<Order p={p}/>:null;
}
export function Arrival({s,quest}:{s:CampaignState;quest:string}){
 const p=incomingWord(s,quest);
 if(p)return <p className="passage-answered">{p.outcome}</p>;
 const task=fieldPassage(s,content.quests[quest].dungeon);
 return task?<Order p={task}/>:null;
}
export function signalObjective(s:CampaignState,touch:boolean){
 const p=fieldTask(s,s.run);
 if(!p||s.run!.events[fieldKey(p)])return;
 const use=touch?'点交互':'按 '+keyboardLabel('interact',runtime.input);
 return '接应 · 下路'+stationNames[p.station]+'旁'+use+p.action;
}
