import {MapOrder} from './Homecoming';
import {DelveMap} from './DelveMap';
import {useEffect,useRef,useState} from 'react';
import {content} from '../data/content';
import {frontierChiefName} from '../domain/Campaign';
import {townResidentName} from '../data/districtDesks';
import {huntClaim,unlockedHunt} from '../data/returnHunts';
import {surveyAtDeparture,type StoryItinerary} from '../data/expeditionSurvey';
import {runtime,type UiState} from '../game/Runtime';
import type {Difficulty} from '../shared/types';
import {frontier,frontiers} from '../data/frontiers';
import {GEAR_SETS,GEAR_SLOTS,GEAR_SLOT_CONFIG} from '../data/gearConfig';
import {requestState,returnee,returneeArt} from '../data/returnees';
import {landmark,RegionAtlas} from './RegionAtlas';
import './atlas.css';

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
 const f=frontier(selected),d=f??content.dungeons[selected],region=content.regions[d.region];
 const person=returnee(selected),request=person&&requestState(state,person);
 const guestTown=person&&content.towns[person.town].name;
 const routeChoice=person&&f?.rooms.find(room=>room.exits.includes('road')&&room.exits.includes('risk'));
 const collection=f&&new Set([...state.gear?.items??[],...state.gear?.overflow??[]]
  .filter(item=>item.setId===f.set&&(item.rarity==='epic'||item.rarity==='mythic')).map(item=>item.slot));
 const missing=collection&&GEAR_SLOTS.filter(slot=>!collection.has(slot)).map(slot=>GEAR_SLOT_CONFIG[slot].label);
 const parent=f?content.dungeons[f.parent]:d,q=content.quests[parent.mission];
 const near=f?.deep?Object.values(frontiers).find(v=>v.parent===f.parent&&!v.deep):undefined;
 const chief=f?frontierChiefName(f):content.enemies[d.boss||d.elite||'']?.name;
 const forks=d.rooms.filter(room=>room.exits.length>1);
 const allowed=c.canEnter(d.id),stage=c.missionStatus(q.id),brief=c.expeditionBrief(d.id),host=townResidentName(q.town,q.host);
 const intel=allowed&&Object.hasOwn(fieldIntel,d.id)?fieldIntel[d.id as keyof typeof fieldIntel]:null;
 const hunt=!f&&unlockedHunt(d.id,state),huntGate=hunt&&d.rooms.find(r=>r.key===hunt.from);
 const survey=!f&&surveyAtDeparture(d.id,state.flags),surveyGate=survey&&d.rooms.find(r=>r.key===survey.gate);
 const itinerary:StoryItinerary|undefined=hunt?(surveyAgain?'survey':'hunt'):survey?'survey':undefined;
 const changedDifficulty=difficulty!==state.difficulty,difficultyName=content.difficulties[difficulty].name;
 const nextStep=stage==='complete'?'委托已交付。可再次远征，首通奖励不会重复发放。'
  :stage==='ready'?'可以直接找'+host+'交付，不必再远征一次。'
  :allowed?'通关后回到'+host+'身边领取报酬。'
  :q.requires&&c.missionStatus(q.requires)!=='complete'?'先完成并交付「'+content.quests[q.requires].title+'」。'
  :'前往'+content.towns[q.town].name+'，靠近'+host+'交谈接取。';
 const gate=f?.deep?'通关「'+near?.name+'」或「'+parent.name+'」开放深层。'
  :'在'+content.towns[q.town].name+'找'+host+'接取「'+q.title+'」后开放。';
 return <section className={'world-screen full-panel'+(vault?'':' atlas-screen')} aria-label="世界地图">
  <header className="page-header"><div><span className="eyebrow">远征舆图</span><h1>无王之境</h1><p>{native?'选择一条路，再确认出发。':'选择一条值得带回消息的路。Tab 浏览，Esc 返回。'}</p></div>
   <nav className="map-tabs" aria-label="远征路线">
    <button aria-pressed={!vault} onClick={()=>setVault(false)}>地区远征</button>
    <button id="showDelves" aria-pressed={vault} onClick={()=>setVault(true)}>地窟 · 归灯塔</button>
   </nav><button ref={closeButton} type="button" id="closeWorldMap" onClick={()=>runtime.closeMap()}>返回城镇 {!native&&<kbd>Esc</kbd>}</button></header>
  {vault?<DelveMap difficulty={difficulty} setDifficulty={setDifficulty} records={state.delveRecords} native={native}/>:<div className="atlas-body">
   <RegionAtlas state={state} dungeon={d} onChoose={id=>{setSelected(id);setSurveyAgain(false);}}/>
   <aside className="atlas-brief" aria-label="出发准备">
    <div className="atlas-scroll" key={d.id} tabIndex={0} aria-label="远征情报">
     <div className="atlas-rank">{region.act}　/　{person?'归客委托':landmark(d).label+(f?'地下城':'远征')}<span>推荐 Lv.{d.level}</span></div>
     <h2 aria-live="polite">{d.name}</h2>
     {person&&<div className="atlas-voice">
      <img src={returneeArt(person)} alt=""/>
      <div><b>{person.name}</b> <small>{person.job} · {guestTown}</small>
       <p>{request==='waiting'?person.offer:request==='done'?person.after:request==='ready'?person.thanks:person.dispatch}</p>
      </div>
     </div>}
     {!person&&!allowed&&<p className="atlas-gate">{f?gate:nextStep}</p>}
     <p>{f?.objective??d.hook}</p>
     <dl>
      {chief&&<div><dt>{person||d.boss?'首领':f?.deep?'镇守':'领队'}</dt><dd>{chief}</dd></div>}
      <div><dt>路线</dt><dd>{d.rooms.length} 间{itinerary==='hunt'?' ＋ 1 间追猎':survey?' ＋ 2 间调查支路':forks.length?' · '+forks.length+' 处分岔':' · 直达'}</dd></div>
      <div><dt>{f?'定向掉落':'首次寻获'}</dt><dd>{f?GEAR_SETS[f.set].name+'套装 · '+(person&&difficulty==='challenge'?'史诗':'稀有')+'以上 × 1':(content.items[d.firstItem]?.name??'—')+(state.claims['first:'+d.id]?'（已领）':'')}</dd></div>
      {person&&<div><dt>{request==='done'?'已交付':'首次交付'}</dt><dd>余烬核心 × 1 · 图鉴残页 × 3</dd></div>}
     </dl>
     {routeChoice&&<p className="atlas-bounty">{routeChoice.forkHint}挑战难度保底史诗。</p>}
     {f&&missing&&<p className="atlas-collection">{GEAR_SETS[f.set].name} · 史诗以上{missing.length?'还缺'+missing.join('、'):'已收齐'}</p>}
     {!person&&f?.deep&&<p className="atlas-bounty">挑战难度下，清完任一可选房再通关，定向装备至少为史诗。</p>}
     {f&&<div className="mission-note"><small>沿途地标</small><b>{d.hook}</b>
      {forks.length?forks.map(room=><p key={room.key}>{room.name} → {room.exits.map(key=>
       (room!==routeChoice?room.exitLabels?.[key]:undefined)??d.rooms.find(r=>r.key===key)?.name
      ).join(' / ')}</p>)
       :<p>{d.rooms.map(room=>room.name).join(' → ')}</p>}
     </div>}
     {f&&<p>{GEAR_SETS[f.set].trait4}</p>}
     {!f&&<MapOrder s={state} dungeon={d.id}/>}
     {brief&&<div className="mission-note" aria-label="支路近况"><b>{brief.title}</b><p>{brief.detail}</p></div>}
    {itinerary==='hunt'&&hunt&&huntGate&&<div className="mission-note" aria-label="回程追猎"><small>回程追猎 · 可选</small><b>{hunt.title}</b><p>在{huntGate.name}走下门。{hunt.cue}</p><p>清敌后拆匣取{content.items[d.salvage].name} ×{state.claims[huntClaim(d.id)]?1:2}，或直接进首领房。</p></div>}
    {itinerary==='survey'&&survey&&surveyGate&&<div className="mission-note" aria-label="沿途调查"><b>{survey.approach.name} · {survey.landmark.name}</b><p>在{surveyGate.name}走下门调查两间房，再回到远征路线。中门可直接前进。</p></div>}
    {intel&&<div className="mission-note" aria-label="房间战报" data-field-intel={d.id}><small>斥候短报</small><b>{intel.room}</b><p>{intel.cue}</p></div>}
    {!f&&allowed&&<div className="mission-note"><small>委托 · {host}</small><b>{q.title}</b><p>{nextStep}</p></div>}
    </div>
    <div className="dungeon-actions atlas-actions">
    {person&&(request==='waiting'||request==='ready')&&<button className={request==='waiting'?'primary':'atlas-report'} id="atlasReturneeTravel" onClick={()=>runtime.goToReturnee(person.id)}>
      前往{guestTown} · 找{person.name}{request==='ready'?'交付':'接取'} <span>→</span>
    </button>}
    {request!=='waiting'&&<>
    {hunt&&survey&&<><label className="field-label" htmlFor="itinerary">可选支路</label><select id="itinerary" value={itinerary} onChange={e=>setSurveyAgain(e.target.value==='survey')}><option value="hunt">回程追猎</option><option value="survey">沿途调查</option></select></>}
    {changedDifficulty&&<small id="difficulty-change" role="status">当前「{content.difficulties[state.difficulty].name}」，确认出发才会改为「{difficultyName}」</small>}
    <label className="field-label" htmlFor="difficulty">远征难度</label>
    <select id="difficulty" value={difficulty} onChange={e=>setDifficulty(e.target.value as Difficulty)}>{Object.entries(content.difficulties).map(([id,v])=><option key={id} value={id}>{v.name}</option>)}</select>
    <button className="primary embark" id="enterDungeon" disabled={!allowed} aria-describedby={changedDifficulty?'difficulty-change':undefined} onClick={()=>runtime.enterDungeon(d.id,difficulty,itinerary)}>{changedDifficulty?'确认以「'+difficultyName+'」难度踏入':'踏入'} {d.name} <span>→</span></button>
    </>}
    </div>
   </aside>
  </div>}
 </section>;
}
