import {MapOrder} from './Homecoming';
import {DelveMap} from './DelveMap';
import {useEffect,useRef,useState} from 'react';
import {content} from '../data/content';
import {townResidentName} from '../data/districtDesks';
import {huntClaim,unlockedHunt} from '../data/returnHunts';
import {surveyAtDeparture,type StoryItinerary} from '../data/expeditionSurvey';
import {runtime,type UiState} from '../game/Runtime';
import type {Difficulty} from '../shared/types';
import {asset} from './components';

const fieldIntel={
 tidalwell:{room:'盐闸夹道',cue:'闸响先看脚下的潮线。没必要硬吃：换到干道、跃过水线，或架住这股推力。'},
 bonepass:{room:'埋旗雪沟',cue:'霜祭者牵着前锋的庇护。先打断祭者，或让前锋离开牵线，再回身打。'},
};


export function WorldMap({view,native=false}:{view:UiState;native?:boolean}){
 const c=runtime.campaign!,state=view.campaign!;
 const [vault,setVault]=useState(false);
 const [selected,setSelected]=useState(()=>view.mapFocus||c.trackedMission()?.dungeon||'rootcourt');
 const [difficulty,setDifficulty]=useState<Difficulty>(state.difficulty);
 const [surveyAgain,setSurveyAgain]=useState(false);
 const closeButton=useRef<HTMLButtonElement>(null);
 useEffect(()=>{closeButton.current?.focus({preventScroll:true});},[]);
 const d=content.dungeons[selected],q=content.quests[d.mission],region=content.regions[d.region];
 const allowed=c.canEnter(d.id),stage=c.missionStatus(q.id),brief=c.expeditionBrief(d.id),host=townResidentName(q.town,q.host);
 const intel=allowed&&Object.hasOwn(fieldIntel,d.id)?fieldIntel[d.id as keyof typeof fieldIntel]:null;
 const hunt=unlockedHunt(d.id,state),huntGate=hunt&&d.rooms.find(r=>r.key===hunt.from);
 const survey=surveyAtDeparture(d.id,state.flags),surveyGate=survey&&d.rooms.find(r=>r.key===survey.gate);
 const itinerary:StoryItinerary|undefined=hunt?(surveyAgain?'survey':'hunt'):survey?'survey':undefined;
 const changedDifficulty=difficulty!==state.difficulty,difficultyName=content.difficulties[difficulty].name;
 const nextStep=stage==='complete'?'委托已交付。可再次远征，首通奖励不会重复发放。'
  :stage==='ready'?'可以直接找'+host+'交付，不必再远征一次。'
  :allowed?'通关后回到'+host+'身边领取报酬。'
  :q.requires&&c.missionStatus(q.requires)!=='complete'?'先完成并交付「'+content.quests[q.requires].title+'」。'
  :'前往'+content.towns[q.town].name+'，靠近'+host+'交谈接取。';
 return <section className="world-screen full-panel" aria-label="世界地图">
  <header className="page-header"><div><span className="eyebrow">六枚破碎旧誓</span><h1>无王之境</h1><p>{native?'选择一条路，再确认出发。':'选择一条值得带回消息的路。Tab 浏览，Esc 返回。'}</p></div>
   <nav className="map-tabs" aria-label="远征路线">
    <button aria-pressed={!vault} onClick={()=>setVault(false)}>故事远征</button>
    <button id="showDelves" aria-pressed={vault} onClick={()=>setVault(true)}>地窟 · 无尽 · 每日</button>
   </nav><button ref={closeButton} type="button" id="closeWorldMap" onClick={()=>runtime.closeMap()}>返回城镇 {!native&&<kbd>Esc</kbd>}</button></header>
  {vault?<DelveMap difficulty={difficulty} setDifficulty={setDifficulty} records={state.delveRecords} native={native}/>:<div className="world-layout">
   <div className="world-route">
    <nav className="town-tabs" aria-label="驿路旅行">{Object.values(content.towns).map(t=><button key={t.id} data-town={t.id} className={t.id===state.town?'selected':''} disabled={!c.townUnlocked(t.id)} onClick={()=>runtime.travel(t.id)}><small>{c.townUnlocked(t.id)?t.district:'尚未接通驿路'}</small><b>{t.name}</b></button>)}</nav>
    <div className="regions-grid">{Object.values(content.regions).map((r,i)=><section className={'region-card '+(r.id===d.region?'selected':'')} key={r.id} style={{backgroundImage:`linear-gradient(90deg,rgba(12,16,24,.94),rgba(12,16,24,.3)),url(${asset('bg-'+r.id+'-hd.webp')})`}}>
     <div className="region-heading"><span>0{i+1}</span><h3>{r.name}</h3><small>{r.act}</small></div>
     {Object.values(content.dungeons).filter(v=>v.region===r.id).map(v=><button className={'dungeon-node '+(v.id===selected?'selected':'')} data-dungeon={v.id} key={v.id} aria-pressed={v.id===selected} onClick={()=>{setSelected(v.id);setSurveyAgain(false);}}><span className={'node-dot '+(state.clears[v.id]?'cleared':'')}/><span><b>{v.name}</b><small>{v.side?'支线远征':'主线远征'} · {v.rooms.length} 间{unlockedHunt(v.id,state)?'＋追猎':surveyAtDeparture(v.id,state.flags)?'＋支路':'房'}</small></span><em>{c.canEnter(v.id)?state.clears[v.id]?'已通关':'可出发':'待接委托'}</em></button>)}
    </section>)}</div>
   </div>
   <aside className="dungeon-detail">
    <div className="dungeon-scroll">
    <img className="region-art" src={asset('bg-'+d.region+'-hd.webp')} alt={region.name}/>
    <span className="eyebrow">{region.act} / {d.side?'支线远征':'主线远征'}</span>
    <h2>{d.name}</h2><MapOrder s={state} dungeon={d.id}/>
    {brief?<div className="mission-note" aria-label="支路近况"><b>{brief.title}</b><p>{brief.detail}</p></div>:<p>{d.hook}</p>}
    <dl><div><dt>推荐誓阶</dt><dd>Lv.{d.level}</dd></div><div><dt>房间</dt><dd>{d.rooms.length} 间{itinerary==='hunt'?' ＋ 1 间追猎':survey?' ＋ 2 间调查支路':d.rooms.some(r=>r.optional)?' · 可选支路':' · 事件与战斗'}</dd></div><div><dt>驻地</dt><dd>{content.towns[d.town].name}</dd></div><div><dt>首次寻获</dt><dd>{content.items[d.firstItem]?.name}{state.claims['first:'+d.id]?'（已领）':''}</dd></div></dl>
    {itinerary==='hunt'&&hunt&&huntGate&&<div className="mission-note" aria-label="回程追猎"><small>回程追猎 · 可选</small><b>{hunt.title}</b><p>在{huntGate.name}走下门。{hunt.cue}</p><p>清敌后拆匣取{content.items[d.salvage].name} ×{state.claims[huntClaim(d.id)]?1:2}，或直接进首领房。</p></div>}
    {itinerary==='survey'&&survey&&surveyGate&&<div className="mission-note" aria-label="沿途调查"><b>{survey.approach.name} · {survey.landmark.name}</b><p>在{surveyGate.name}走下门调查两间房，再回到远征路线。中门可直接前进。</p></div>}
    {intel&&<div className="mission-note" aria-label="房间战报" data-field-intel={d.id}><small>斥候短报</small><b>{intel.room}</b><p>{intel.cue}</p></div>}
    <div className="mission-note"><small>委托 · {host}</small><b>{q.title}</b><p>{nextStep}</p></div>
    </div>
    <div className="dungeon-actions">
    {hunt&&survey&&<><label className="field-label" htmlFor="itinerary">可选支路</label><select id="itinerary" value={itinerary} onChange={e=>setSurveyAgain(e.target.value==='survey')}><option value="hunt">回程追猎</option><option value="survey">沿途调查</option></select></>}
    <label className="field-label" htmlFor="difficulty">远征难度{changedDifficulty?<span id="difficulty-change" role="status"> · 当前「{content.difficulties[state.difficulty].name}」，确认出发才会改为「{difficultyName}」</span>:null}</label>
    <select id="difficulty" value={difficulty} onChange={e=>setDifficulty(e.target.value as Difficulty)}>{Object.entries(content.difficulties).map(([id,v])=><option key={id} value={id}>{v.name}</option>)}</select>
    <button className="primary embark" id="enterDungeon" disabled={!allowed} aria-describedby={changedDifficulty?'difficulty-change':undefined} onClick={()=>runtime.enterDungeon(d.id,difficulty,itinerary)}>{changedDifficulty?'确认以「'+difficultyName+'」难度踏入':'踏入'} {d.name} <span>→</span></button>
    </div>
   </aside>
  </div>}
 </section>;
}
