import {frontier} from '../data/frontiers';
import {nightHunt} from '../data/nightHunts';
import {lordPainting,nightEvidence} from '../data/nightLegends';
import {PortraitBattle} from './PortraitBattle';
import {liveFollowCombat,followReady,activeConfirmation,FollowConfirmation} from './ClassFollowCue';
import type {CombatSnapshot} from '../shared/types';
import {partners} from '../data/assistSkills';
import {linkFor} from '../data/links';
import {HUNTS} from '../data/hunts';
import {GEAR_SET_IDS} from '../data/gearConfig';
import {setNameplate} from '../domain/attunement';
import './polish.css';
import {createPortal} from 'react-dom';
import {HomecomingCall,signalObjective} from './Homecoming';
import {roomEvidence} from './journeyStory';
import {Ailments,BossHealth,BossMechanic,BuffReadout,TargetReadout} from './EncounterReadout';
import {lazy,memo,Suspense,useEffect,useLayoutEffect,useRef,useState,type CSSProperties} from 'react';
import {v7BossPortrait} from '../data/v7NarrativeCore';
import type {StatusBadge} from '../data/v7BuildSystem';
import {companionBondTier,V7_COMPANIONS} from '../data/v7Companions';
import {meterReading} from './hudMeters';
import {boonOffers} from '../data/vaultBoons';
import {waitingAtBrazier} from '../data/tower';
import {VaultDraft} from './VaultDraft';
import {BloodMoon} from './BloodMoon';
import {executionOpening,executionTarget} from '../game/combat/execution';
import {combatBalance} from '../data/combatBalance';
import {comboGrade} from '../data/balance';
import {HUNT_CACHE,HUNT_ROOM} from '../data/returnHunts';
import {isSurveyRoom,SURVEY_ROOMS} from '../data/expeditionSurvey';
import {PROFESSIONS,PROFESSION_RULES} from '../data/professions';
import {BOSS_BANTER} from '../data/bossBanter';
import {PROLOGUE_RESCUE_DIALOGUE,PROLOGUE_SCENE_ID,XIAOHE_ART} from '../data/prologue';
import {isSecondAwakening,PROFESSION_WEAPON_NAMES} from '../data/advancedArts';
import {TrainingBench} from './TrainingBench';
import {Minimap} from './Minimap';
import {bust,portrait,type PathId} from './ProfessionSelect';
import {keyboardLabel,type KeyboardControl} from '../game/combat/bindings';
import {runtime,type UiState} from '../game/Runtime';
import {content} from '../data/content';
import {townResidentName} from '../data/districtDesks';
import {MAX_LEVEL,PARAGON_XP_STEP,xpNeeded} from '../domain/progression';
import {num} from './components';
import {CombatHotbar} from './CombatHotbar';
import {FieldControls} from './FieldControls';
import {shortBossCallout} from '../shared/battlePrompts';
import {chargeReadout} from './chargeReadout';
import {bellDirectionReadout,bossSignal,bossWindowSeconds,tideDirectionReadout,fieldBossWarning} from './bossReadout';
import {boundSkillKey} from './progressionGuide';
const StoryStage=lazy(()=>import('./StoryStage').then(m=>({default:m.StoryStage})));
const ChapterTitleCard=lazy(()=>import('./ChapterTitleCard').then(m=>({default:m.ChapterTitleCard})));
const PlayerMedal=memo(function PlayerMedal({path,level}:{path:PathId;level:number}){
 return <div className="level-medallion">
   <img src={bust(path)} alt=""/>
   <svg className="oath-crown" viewBox="0 0 108 108" aria-hidden="true">
    <circle cx="54" cy="54" r="46" fill="none" stroke="#473423" strokeWidth="5"/>
    <circle cx="54" cy="54" r="46" fill="none" stroke="#d6b37c" strokeWidth="1.5"/>
    <circle cx="54" cy="54" r="43.5" fill="none" stroke="#90704a" strokeWidth="1"/>
    {[0,45,90,135,180,225,270,315].map(angle=><g key={angle} transform={'rotate('+angle+' 54 54)'}>
     <path d="M35 12 Q48 10 54 2 Q60 10 73 12 Q61 9 54 13 Q47 9 35 12" fill="#49331e" stroke="#d7b17b" strokeWidth=".95"/>
     <path d="M54 4 L57 8 L54 12 L51 8 Z" fill="#f3dbab"/>
    </g>)}
   </svg>
   <b aria-label={'誓阶 '+level}><span>{level}</span></b></div>;
});

type MeterKind='health'|'stamina'|'mana'|'experience'|'poise';
const VitalMeter=memo(function VitalMeter({kind,label,value,maximum}:{kind:MeterKind;label:string;value:number;maximum:number}){
 const {now,max,fill}=meterReading(value,maximum);
 return <div className={'bar '+kind+' hud-meter'} role={kind==='experience'?'progressbar':'meter'}
   aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={now}>
   <i style={{transform:'scaleX('+fill+')'}}/>
 </div>;
});
const TownExperience=memo(function TownExperience({level,xp,paragonLevel,paragonXp,points}:{
 level:number;xp:number;paragonLevel:number;paragonXp:number;points:number;
}){
 const capped=level>=MAX_LEVEL,value=capped?paragonXp:xp,maximum=capped?PARAGON_XP_STEP:xpNeeded(level);
 const name=capped?'铭阶+'+paragonLevel:'经验';
 const suffix=!capped&&paragonLevel?' · 铭阶+'+paragonLevel:'';
 return <><div className="xp-label"><span>{name+(capped?' · ':' ')+num(value)+' / '+maximum+suffix}</span><strong>悟点 {points}</strong></div>
   <VitalMeter kind="experience" label={capped?'铭阶经验':'升级经验'} value={value} maximum={maximum}/></>;
});
const ComboCounter=memo(function ComboCounter({combo,damage,rank,score,time,windowSec,receipt,soft}:{combo:number;damage:number;rank?:string;score?:number;time?:number;windowSec?:number;receipt?:CombatSnapshot['followConfirmation'];soft?:boolean}){
 const box=useRef<HTMLDivElement>(null),prev=useRef(0);
 useLayoutEffect(()=>{
  if(combo===prev.current)return;
  prev.current=combo;
  const el=box.current;
  if(combo>1&&!soft&&el&&typeof el.animate==='function'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   el.animate([{transform:'scale(1.30) translateY(-4px)'},{transform:'scale(1) translateY(0)'}],{duration:150,easing:'cubic-bezier(.2,1.4,.4,1)'});
  }
 },[combo,soft]);
 if(combo<2)return <div ref={box} className="combo-counter"><FollowConfirmation receipt={receipt} soft={soft}/></div>;
 return <div ref={box} className="combo-counter"><b data-style-rank={rank??comboGrade(combo)}>{rank??comboGrade(combo)}</b><div><strong>{combo} 连击</strong><span>总伤 {num(damage)}</span>
   {score!==undefined&&<i className="style-track" aria-label={'战技分 '+Math.floor(score)}><i style={{transform:'scaleX('+(score/combatBalance.style.max)+')'}}/></i>}
   <i className="chain-time"><i style={{transform:'scaleX('+((time??0)/(windowSec||1))+')'}}/></i><FollowConfirmation receipt={receipt} soft={soft}/></div></div>;
});
const ExpRibbon=memo(function ExpRibbon({level,xp,paragonXp}:{level:number;xp:number;paragonXp:number}){
 const paragon=level>=MAX_LEVEL;
 const frac=Math.max(0,Math.min(1,paragon?paragonXp/PARAGON_XP_STEP:xp/Math.max(1,xpNeeded(level))));
 return <div className="dnf-exp-ribbon" data-paragon={paragon||undefined} aria-hidden="true">
  <i style={{transform:'scaleX('+frac+')'}}/>
 </div>;
});
const DungeonBanners=memo(function DungeonBanners({inDungeon,roomKey,clear,choosing,isChief,hasExits,hasPanels,storyAbove,storyTitle,storyLine,bossUid,bossDefinitionId,bossName,bossLine,storyOpen,marshal}:{
 inDungeon:boolean;roomKey:string;clear:boolean;choosing:boolean;isChief:boolean;hasExits:boolean;hasPanels:boolean;
 storyAbove?:boolean;storyTitle?:string;storyLine?:string;bossUid?:string;bossDefinitionId?:string;bossName?:string;bossLine?:string;storyOpen?:boolean;marshal?:number;
}){
 const prevClear=useRef({roomKey,clear});
 const seenBoss=useRef<string|undefined>(undefined);
 const clearTimer=useRef<number|undefined>(undefined);
 const bossTimer=useRef<number|undefined>(undefined);
 const [clearBanner,setClearBanner]=useState<{id:number;chief:boolean}|null>(null);
 const [bossBanner,setBossBanner]=useState<{uid:string;definitionId?:string;name:string;line:string}|null>(null);
 useEffect(()=>()=>{
  if(clearTimer.current!==undefined)window.clearTimeout(clearTimer.current);
  if(bossTimer.current!==undefined)window.clearTimeout(bossTimer.current);
 },[]);
 useEffect(()=>{
  if(!inDungeon){
   prevClear.current={roomKey:'',clear:false};
   if(clearTimer.current!==undefined){window.clearTimeout(clearTimer.current);clearTimer.current=undefined;}
   setClearBanner(null);
   return;
  }
  if(prevClear.current.roomKey===roomKey&&!prevClear.current.clear&&clear&&!choosing){
   if(clearTimer.current!==undefined)window.clearTimeout(clearTimer.current);
   setClearBanner({id:Date.now(),chief:isChief});
   clearTimer.current=window.setTimeout(()=>{clearTimer.current=undefined;setClearBanner(null);},1500);
  }else if(!clear&&clearBanner){
   if(clearTimer.current!==undefined){window.clearTimeout(clearTimer.current);clearTimer.current=undefined;}
   setClearBanner(null);
  }
  prevClear.current={roomKey,clear};
 },[inDungeon,roomKey,clear,choosing,isChief,clearBanner]);
 useEffect(()=>{
  if(!inDungeon){
   seenBoss.current=undefined;
   if(bossTimer.current!==undefined){window.clearTimeout(bossTimer.current);bossTimer.current=undefined;}
   setBossBanner(null);
   return;
  }
  if(storyOpen)return;
  if(bossUid&&bossName&&seenBoss.current!==bossUid){
   seenBoss.current=bossUid;
   if(bossTimer.current!==undefined)window.clearTimeout(bossTimer.current);
   setBossBanner({uid:bossUid,definitionId:bossDefinitionId,name:bossName,line:bossLine??'看清起势，找到破绽。'});
   const duration=marshal!==undefined?1900:1280;
   bossTimer.current=window.setTimeout(()=>{bossTimer.current=undefined;setBossBanner(null);},duration);
  }
 },[inDungeon,bossUid,bossDefinitionId,bossName,bossLine,storyOpen,marshal]);
 const evidence=inDungeon&&clear&&!isChief&&hasExits&&!hasPanels&&storyLine?<aside key={roomKey} className="room-evidence" aria-live="polite">
   <strong>{storyTitle}</strong><span>{storyLine}</span>
  </aside>:null;
 const storyBossArt=marshal===undefined&&bossBanner?.definitionId?v7BossPortrait(bossBanner.definitionId):null;
 return <>
  {storyAbove&&evidence?createPortal(evidence,document.body):evidence}
  {inDungeon&&clear&&!choosing&&!clearBanner&&!isChief&&hasExits&&!hasPanels&&<div className="dnf-go" data-dnf-go aria-hidden="true">
   <span className="dnf-go-row"><b>GO</b><i>▶</i></span>
   <small>前进</small>
  </div>}
  {clearBanner&&!storyLine&&<div key={clearBanner.id} className={'dnf-clear-banner'+(clearBanner.chief?' is-chief':'')} data-dnf-clear aria-hidden="true">
   <div className="dnf-clear-slab">
    <small>{clearBanner.chief?'BOSS DEFEATED':'STAGE CLEAR'}</small>
    <b>{clearBanner.chief?'首领击破':'区域肃清'}</b>
   </div>
  </div>}
  {bossBanner&&<div key={bossBanner.uid} className="dnf-boss-intro" data-night-entrance={marshal} data-story-boss={storyBossArt?bossBanner.definitionId:undefined} data-dnf-boss-intro aria-hidden="true" style={marshal===undefined?{animationDuration:'1.28s'}:undefined}>
   <div className="dnf-boss-slab" style={storyBossArt?{position:'relative',paddingLeft:96}:undefined}>
    {marshal!==undefined?<img src={lordPainting(marshal)} alt=""/>:storyBossArt?<img src={storyBossArt} alt="" style={{position:'absolute',width:116,height:110,objectFit:'contain',bottom:0,left:'4%',filter:'drop-shadow(2px 3px 8px #050508)',pointerEvents:'none'}} onError={e=>{e.currentTarget.style.display='none';}}/>:null}
    <strong>{bossBanner.name}</strong>
    {bossBanner.line&&<p>{bossBanner.line}</p>}
   </div>
  </div>}
 </>;
});
const PrologueDialogue=memo(function PrologueDialogue({step}:{step:number}){
 const beat=PROLOGUE_RESCUE_DIALOGUE[step];
 useEffect(()=>{
  const onKey=(e:KeyboardEvent)=>{
   if(e.code==='Space'||e.code==='Enter'||e.code==='KeyE'||e.code==='KeyJ'){
    e.preventDefault();e.stopPropagation();if(!e.repeat)runtime.advancePrologueDialogue();
   }
  };
  window.addEventListener('keydown',onKey,true);
  return ()=>window.removeEventListener('keydown',onKey,true);
 },[]);
 if(!beat)return null;
 const last=step>=PROLOGUE_RESCUE_DIALOGUE.length-1;
 return <div className="prologue-vn-backdrop" data-prologue-dialogue={step} onClick={()=>runtime.advancePrologueDialogue()} role="dialog" aria-modal="true" aria-label="营救小禾">
  <div className="prologue-vn-card" onClick={e=>e.stopPropagation()}>
   <div className="prologue-vn-portrait"><img src={XIAOHE_ART} alt={beat.speaker}/></div>
   <div className="prologue-vn-body">
    <header><strong>{beat.speaker}</strong><span>{beat.tag}</span><small>{step+1} / {PROLOGUE_RESCUE_DIALOGUE.length}</small></header>
    <p>{beat.text}</p>
    <footer>
     <button type="button" className="text-button" onClick={()=>runtime.finishPrologue(true)}>跳过对话</button>
     <button type="button" className="primary" data-prologue-next onClick={()=>runtime.advancePrologueDialogue()}>{last?'领护符，前往守火庭 →':'下一句 (Space)'}</button>
    </footer>
   </div>
  </div>
 </div>;
});
const DualOathCutin=memo(function DualOathCutin({playerPath,combatTime,reduced}:{playerPath:PathId;combatTime?:number;reduced?:boolean}){
 const seenId=useRef<number>(-1);
 const timer=useRef<number|undefined>(undefined);
 const [cutin,setCutin]=useState<{id:number;partner:PathId}|null>(null);
 useEffect(()=>()=>{if(timer.current!==undefined)window.clearTimeout(timer.current);},[]);
 useEffect(()=>{
  if(combatTime===undefined){
   seenId.current=-1;
   if(timer.current!==undefined){window.clearTimeout(timer.current);timer.current=undefined;}
   setCutin(null);
   return;
  }
  const log=runtime.combatLog;
  for(let i=log.length-1;i>=Math.max(0,log.length-16);i--){
   const e=log[i];
   if(e.type==='message'&&e.kind==='assist'&&e.data?.dualOath===true&&typeof e.data.partnerJob==='string'&&Object.hasOwn(V7_COMPANIONS,e.data.partnerJob)){
    if(e.id!==seenId.current&&Math.abs(combatTime-e.time)<0.55){
     seenId.current=e.id;
     if(timer.current!==undefined)window.clearTimeout(timer.current);
     setCutin({id:e.id,partner:e.data.partnerJob as PathId});
     timer.current=window.setTimeout(()=>{timer.current=undefined;setCutin(null);},340);
    }
    break;
   }
  }
 },[combatTime]);
 if(!cutin)return null;
 const comp=V7_COMPANIONS[cutin.partner];
 return <div key={cutin.id} className={'dual-oath-cutin'+(reduced?' is-soft':'')} data-dual-oath-cutin={cutin.partner} aria-hidden="true">
  <div className="dual-oath-portraits">
   <img className="dual-oath-lead" src={`./assets/overhaul/cutin-${playerPath}.webp`} alt=""
    onError={e=>{if(e.currentTarget.dataset.fallback)return;e.currentTarget.dataset.fallback='1';e.currentTarget.src=portrait(playerPath);}}/>
   <img className="dual-oath-partner" src={bust(cutin.partner)} alt=""/>
  </div>
  <div className="dual-oath-copy">
   <small>✦ 合誓技 · {comp.name}</small>
   <b>{comp.tier3DualOath.name}</b>
   <span>{comp.tier3DualOath.cue}</span>
  </div>
 </div>;
});
export function HUD({view,nativeCombat=false,storyAbove=false,touchInput=false}:{view:UiState;nativeCombat?:boolean;storyAbove?:boolean;touchInput?:boolean}){
 const label=(c:KeyboardControl)=>keyboardLabel(c,runtime.input);
 const s=view.campaign,p=view.combat?.player;if(!s||!p)return null;
 const oath=view.combat?.awakening;
 const status=p.statuses;
 const seconds=(v:number)=>(Math.ceil(v*10)/10).toFixed(1)+' s';
 const risk=status.shieldAway>0||status.professionFury>0;
 const link=linkFor(s.profession??s.classId);
 const hunt=s.run?.delve?.mode==='dungeon'?s.run.delve.hunt:undefined;
 const combatStatus=p.dead?null:
   status.ashSeal>0?'封烬 · 停止吸血 '+seconds(status.ashSeal):
   status.riposte>0?(nativeCombat?'轻击反击':label('light')+' 反击')+' · '+seconds(status.riposte):
   status.shieldAway>0?'飞盾在外 · 徒手':
   status.professionFury>0?'狂化 '+seconds(status.professionFury)+' · 承伤 +'+Math.round((PROFESSION_RULES.fury.vulnerability-1)*100)+'%':
   status.partnerBeat>0&&s.assistJob?partners[s.assistJob].cue+' · '+seconds(status.partnerBeat):
   status.crossReply>0&&s.assistJob&&!p.cooldowns.assist?'截锋 · '+(nativeCombat?'援护':label('assist'))+' 合击':
   status.crossReady>0?'截锋 · 出招':
   status.linkWindow>0&&status.linkCount===2&&link?link.name+' · 接技能':
   status.setPulse>0?setNameplate[GEAR_SET_IDS[status.setIndex]].title:
   status.hearthWindow>0&&status.hearthStacks>0?'炉火 '+status.hearthStacks+' / 3':
   status.pairPulse>0?'双契回能':
   status.stealth>0?(status.veilSpent?'潜行':'潜行 · 伏击就绪')+' '+seconds(status.stealth):
   status.professionBlessing>0?'誓旗庇护':
   s.profession&&status.wardTime>0&&status.ward>0?'护盾 '+Math.ceil(status.ward)+' · '+seconds(status.wardTime):null;
 const d=runtime.campaign?.currentDungeon(),r=runtime.campaign?.currentRoom(),q=runtime.campaign?.trackedMission(),book=s.books[s.classId];
 const remaining=view.combat?.enemies.filter(e=>!e.dead).length||0;
 const boss=view.combat?.enemies.find(e=>e.boss&&!e.dead);
 const district=d&&frontier(d.id);
 const marker=district&&r?.objects?.find(o=>!o.optional&&!s.run?.events[o.id]);
 const night=d&&nightHunt(d.id),marshal=night?.rank===7?night.army:undefined;
 const cut=!!s.run?.events.frontierRisk;
 const story=!remaining&&!view.training&&r&&!r.chief&&r.exits.length?
  night?nightEvidence(night,r.key,cut):!district?roomEvidence(s,d?.boss):undefined:undefined;
 const place=hunt&&r?HUNTS[hunt.rule].title+' '+hunt.tier+' · '+r.name:view.training?'试剑庭':r?.name||(runtime.isVaultSession?'暮灯整备营地':content.towns[s.town].name);
 const firstClothLead=!s.profession&&d?.id==='rootcourt'&&r?.key==='path'&&s.quests.q1==='active'&&!s.clears.rootcourt;
 const mission=q?runtime.campaign?.missionStatus(q.id):null,contact=q?townResidentName(q.town,q.host):'';
 const townGuide=!view.training&&view.scene==='Town'&&s.route==='town'&&content.towns[s.town].people.includes('ivra');
 const missionAction=mission==='ready'?'交付任务':'接取任务';
 const firstTown=!view.training&&view.scene==='Town'&&s.town==='sanctuary'&&q?.id==='q1'&&mission==='available';
 const inTownTask=runtime.isVaultSession?(touchInput?'暮灯整备营地 · 打开「舆图」再探地窟':'暮灯整备营地 · 按 Tab 再次深入地窟'):firstTown?(touchInput?'走到璃灯身边，点「交互」接委托':'走到璃灯身边，按 '+label('interact')+' 接委托'):!q?'向璃灯决定最后的誓言':mission==='active'?(touchInput?'点「舆图」选择 ':'按 Tab 选择 ')+content.dungeons[q.dungeon].name
  :q.town!==s.town?'舆图 → '+content.towns[q.town].name+' · 找'+contact+missionAction:'向 '+contact+' '+missionAction;
 const encounter=view.combat?.encounter,awaiting=encounter?.nextIn!==null&&encounter?.nextIn!==undefined;
 const roomClear=!!r&&!remaining&&!awaiting&&!!runtime.campaign?.roomClear();
 const fire=!!s.run&&roomClear&&waitingAtBrazier(s.run);
 const choosing=fire||!!s.run?.delve&&roomClear&&boonOffers(s.run).length>0;
 const huntFork=!!r?.exits.includes(HUNT_ROOM);
 const surveyFork=!!r?.exits.includes(SURVEY_ROOMS[0]);
 const surveying=!!r&&isSurveyRoom(r.key);
 const surveyEvidence=surveying?r?.objects?.find(o=>!s.run?.events[o.id]):undefined;
 const forkHint=r?.forkHint&&d&&(district||s.quests[d.mission]==='active'||huntFork||surveyFork||surveying)&&!remaining&&runtime.campaign?.roomClear()
   ?(huntFork||surveyFork?'门已开放 · 走入光门前进。'+r.forkHint:r.forkHint):null;
 const task=view.training?(nativeCombat?'点轻击出手，按住蓄力 · 点招式换技':'点按轻击 · 按住蓄力 · '+label('skills')+' 试招换技')
   :!r?inTownTask
   :awaiting?(storyAbove&&encounter?'下一波 '+Math.min(encounter.total,encounter.wave+1)+' / '+encounter.total+' · 援军 '+Math.ceil(encounter.nextIn??0)+' 秒':'援军将入 · 调整站位，准备下一波')
   :night&&r.chief&&remaining?(!boss?'肃清亲卫 · 剩余 '+remaining:
     (cut?'军旗已断':remaining>1?'亲卫 × '+(remaining-1):'余敌 1')+' · '+(night.rank===7?'击破军主':'击破主将'))
   :district&&remaining?'余敌 '+remaining+' · '+(r.chief?'击破驻守者和护卫':r.feature||district.objective)
   :remaining?(r.sceneId===PROLOGUE_SCENE_ID?'余敌 '+remaining+' · 击退劫匪':r.key===HUNT_ROOM||surveying||r.feature&&s.run?.delve?r.feature:encounter?(storyAbove?'第 '+encounter.wave+' / '+encounter.total+' 波 · 余敌 '+encounter.remaining:'读懂预兆，逐个击破'):'余敌 '+remaining+' · 读懂预兆，逐个击破')
   :fire?'选择借火或执火后开门'
   :marker?marker.name+' · '+(nativeCombat?'靠近后点「交互」':'靠近按 '+label('interact'))
   :district&&r.escort&&!s.run?.events.escorted?'跟紧'+r.escort.name+'，陪它走完这段路'
   :district&&forkHint?forkHint
   :surveyFork&&forkHint?forkHint
   :firstClothLead?'去废弃炭窑找小禾的白布 · 走右侧光门'
   :r.key===HUNT_ROOM&&!s.run?.events[HUNT_CACHE]?'猎匣可取 · 也可直接进首领房'
   :surveyEvidence?(nativeCombat?'靠近'+surveyEvidence.name+'，点「交互」':'靠近'+surveyEvidence.name+'按 '+label('interact'))+'。'+(forkHint||'')
   :r.objects?.some(o=>!s.run?.events[o.id])?(r.sceneId===PROLOGUE_SCENE_ID?'劈开囚笼救出小禾':'检查房内标记的物件 · '+(nativeCombat?'靠近后点「交互」':'靠近按 '+label('interact')))
   :r.sceneId===PROLOGUE_SCENE_ID?'小禾已脱险 · 返回守火庭'
   :r.escort&&!s.run?.events.escorted?'跟在'+r.escort.name+'身边，护送到安全处'
   :forkHint||'门已开放 · 走入光门前进';
 const charge=view.panels.length?null:chargeReadout(p);
 // Give the first normal sword fight one readable choice, even if the
 // player already tried J. The live charge readout takes over during hold.
 const firstStance=s.classId==='swordsman'&&firstClothLead&&remaining>0&&view.scene==='Dungeon'&&
   !view.training&&view.focused&&!view.panels.length&&!p.dead&&!charge&&!view.combat?.hitstop&&
   (view.combat?.time??99)<12;
 const learnedJ=s.profession||!remaining||awaiting?null:view.groundLesson==='chase'?(nativeCombat?'第四刀挑空 · 跳追后接轻击':'第四刀挑空 · 松方向按 '+label('jump')+' 追，再接 '+label('light'))
  :view.groundLesson==='link'?(nativeCombat?'命中 · 再按轻击或接技能':'命中 · 再按 '+label('light')+' 连段'+(boundSkillKey(book,'cinder_slash',runtime.input)?'，或 '+boundSkillKey(book,'cinder_slash',runtime.input)+' 接余烬斩':' / 接技能'))
  :view.groundLesson==='miss'?'空挥 · 先对齐再轻击':null;
 const firstRead=firstClothLead&&remaining>0&&view.scene==='Dungeon'&&!view.training&&view.focused&&
   !view.panels.length&&!p.dead&&!charge&&!learnedJ&&(view.combat?.time??99)<12;
 const secondPair=(view.combat?.time??0)>6;
 const firstSkills=(s.classId==='mage'?
   secondPair?[['cinder_bolt','远程点燃'],['rime_step','闪身脱围']]:[['rime_bolt','直射留霜'],['spark_chain','接霜电击']]:
   secondPair?[['sky_break','挑空追击'],['ashen_step','穿群换边']]:[['reed_wave','同线打远'],['cinder_slash','轻击中后接']]).flatMap(([id,use])=>{
     const key=firstRead&&boundSkillKey(book,id,runtime.input);
     return key?[{id,key,use}]:[];
   });
 const cue=!view.panels.length&&view.imprintCue&&view.imprintCue.until>(view.combat?.time??0)?view.imprintCue:null;
 const bossReading=boss&&view.focused&&!view.panels.length&&!p.dead;
 const dodgeHint=nativeCombat?'闪避':label('dodge')+' 闪避';
 const guardAction=s.classId==='mage'?'折镜':'招架';
 const guardHint=(nativeCombat?guardAction:label('parry')+' '+guardAction)+' / '+dodgeHint;
 const execute=executionTarget(p,view.combat?.enemies??[]);
 const finale=execute&&execute.statuses.bossCollapse<=combatBalance.defense.execution.finale;
 const executeHint=(nativeCombat?'点交互处决':label('interact')+' 处决')+(finale?' · 压轴 +'+Math.round((combatBalance.defense.execution.bonus-1)*100)+'%':'');

 const bellText=bossReading&&bellDirectionReadout(boss,view.combat?.zones??[]);
 const tideText=bossReading&&tideDirectionReadout(boss,view.combat?.zones??[]);
 const fieldWarning=bossReading&&fieldBossWarning(boss.uid,view.combat?.field?.marks??[]);
 const phaseTwo=boss?.phaseName??(boss&&content.bosses[boss.definitionId]?.phaseName);
 const signal=bossReading&&bossSignal(boss,{phaseTwo,collapse:executionOpening(boss),inRange:execute===boss,
   executeHint,dodgeHint,direction:bellText||tideText||null,danger:fieldWarning||null,parryHint:guardHint});
 const bossTime=boss&&signal?bossWindowSeconds(boss,signal.kind):0;
 const wardHud=s.classId==='mage'&&!s.profession&&!p.dead&&view.focused&&!view.panels.length&&(view.scene==='Dungeon'||view.scene==='Training');
 const wardAmount=wardHud&&p.statuses.wardTime>0&&Number.isFinite(p.statuses.ward)?Math.max(0,p.statuses.ward):0;
 const wardPool=wardAmount>0?(wardAmount<.1?'少于 0.1':String(Number(wardAmount.toFixed(1)))):null;
 const mirrorSpent=wardHud&&(view.mirrorSpentUntil??0)>(view.combat?.time??0);
 const wardAbsorbed=wardHud&&!mirrorSpent&&view.wardAbsorbUntil>(view.combat?.time??0);
 const extraNeedle=runtime.combat?.auxiliaryArts?.slice(0,3).findIndex(a=>a.id==='rime_bolt')??-1;
 const needle=!s.profession&&wardHud&&(boundSkillKey(book,'rime_bolt',runtime.input)??(extraNeedle>=0?label((['slot5','slot6','slot7'] as const)[extraNeedle]):null)),phase=needle?view.combat?.mirrorCounter:undefined;
 const mirror=mirrorSpent?'spent':phase;
 const needleKey=nativeCombat?'凝霜针':needle,aim='←/→＋'+needleKey;
 const fence=phase&&view.combat?.mirrorFenceChoice?'／↑/↓＋'+needleKey+' 布栏':'';
 const mirrorTip=mirror==='spent'?(view.mirrorSpentBranch==='fence'?'已舍霜壳 · 选择布栏':'已舍霜壳 · 凝霜针抢先'):
   mirror==='ready'?aim+' 抢先'+(fence?'出针'+fence:'')+'，松方向保盾':mirror==='prepare'?'满挡后 '+aim+(fence?' 出针'+fence:' 可换先手'):null;
 const rootTrial=!view.panels.length&&runtime.canFinishRootImprintTrial();
 const trialChoice=remaining>0&&view.scene==='Dungeon'&&!view.training&&view.focused&&!view.panels.length&&!p.dead&&
   runtime.campaign&&!runtime.campaign.rootImprintTrialUsed()?runtime.campaign.rootImprintTrialChoice():null;
 const trialHint=trialChoice==='pursuit'?'闪过一击，松方向立刻轻击追步（'+(nativeCombat?'闪避 → 轻击':label('dodge')+' → '+label('light'))+'）。':
   trialChoice==='counter'&&remaining>1?'留住近旁敌。面向荆犬，招架接轻击（'+(nativeCombat?'招架 → 轻击':label('parry')+' → '+label('light'))+'）。':null;
 const mageMarks=view.combat?.mageMarks??[],infusion=view.combat?.mageInfusion,shownMarks=infusion?.marks??mageMarks;
 const nextLesson=!view.training&&!s.run?.delve?content.tutorial.find(t=>!s.tutorial.includes(t.id)):null;
 const lessonTitle=nextLesson?.id==='move'&&r?'移动并调整站位':nextLesson?.id==='result'&&r?(r.chief?'击败首领，带回誓印':'清场后进入下一间'):nextLesson?.title;
 const battle=view.scene==='Dungeon'||view.scene==='Training';
 const links=liveFollowCombat(view),receipt=activeConfirmation(links);
 const low=battle&&!p.dead&&p.maxHp>0&&p.hp<p.maxHp*.25;
 const objective=signalObjective(s,nativeCombat)??learnedJ??trialHint??(firstSkills.length?'开局 · '+firstSkills.map(a=>a.key+' '+a.use).join(' / '):task);
 const tutorial=<p>{learnedJ?<span data-first-light={view.groundLesson}>{learnedJ}</span>:firstSkills.length>0?<span className="opening-read" data-opening-read={s.classId}>
   <strong>开局招式</strong>
   {firstSkills.map(({id,key,use})=><span data-opening-skill={id} key={id}>
    {!nativeCombat&&<kbd>{key}</kbd>}{content.skills[id].name} <small>{use}</small>
   </span>)}
  </span>:firstStance?<span data-first-stance="">点按出轻击，继续按住蓄力；松开发出重击或满蓄剑潮。</span>:trialHint?<span data-root-trial-hint={trialChoice}>{trialHint}</span>:task}</p>;
 const availSp=s.profession?runtime.campaign?.professionSp()??0:book.points;
 const canForge=!battle&&!!runtime.campaign&&s.runes>=runtime.campaign.forgeCost('weapon');
 const locationTitle=<div className="location-title"><small>{d?.name||content.towns[s.town].district}</small><h2>{place}</h2></div>;
 // The central boss meter already names the opponent. Keep the arena and
 // the actual remaining objective in the right-hand summary.
 const shortPlace=night&&r?.chief?night.name:place;
 const shortGoal=night&&r&&!r.chief&&remaining&&!awaiting?
  '余敌 '+remaining+' · '+(r.key==='ward'?'清敌拔旗':'讨伐'+night.captain):objective;
 const location=<section className="location-hud" data-duel={boss?true:undefined}>
   {battle?<details className="goal-capsule"><summary><b>{shortPlace}</b><span>{shortGoal}</span></summary>
     {locationTitle}{tutorial}{lessonTitle&&<small>下一步 · {lessonTitle}</small>}</details>:<>{locationTitle}{tutorial}</>}
 <nav><button onClick={()=>runtime.openMap()}>舆图 {!nativeCombat&&<kbd>Tab</kbd>}</button><button className={availSp>0?'has-badge':undefined} onClick={()=>runtime.openPanel('skills')}>传承 {!nativeCombat&&<kbd>{label('skills')}</kbd>}{availSp>0&&<i className="hud-nav-badge" aria-hidden="true">{availSp}</i>}</button><button onClick={()=>runtime.openPanel('inventory')}>行囊 {!nativeCombat&&<kbd>{label('inventory')}</kbd>}</button>{!battle&&<button className={'dnf-forge-btn'+(canForge?' has-badge':'')} onClick={()=>runtime.openPanel('gear')}>锻造{canForge&&<i className="hud-nav-dot" aria-hidden="true"/>}</button>}{!nativeCombat&&<button aria-label="暂停" onClick={()=>runtime.openPanel('pause')}>☰</button>}</nav>
   {townGuide&&<button type="button" className="ivra-hud-button" data-lamplighter-hud onClick={()=>{if(!runtime.transitioning)runtime.openPanel('dialogue','ivra');}}>问伊芙拉</button>}
   {rootTrial&&<button type="button" className="root-trial-exit" data-root-trial="hud" onClick={()=>runtime.retreat('root-imprint-trial')}>结束试印 · 保留收获</button>}
   {r?.sceneId===PROLOGUE_SCENE_ID&&view.prologueStep===undefined&&<button type="button" className="prologue-skip-btn" data-prologue-skip onClick={()=>runtime.finishPrologue(false)}>跳过序章 → 守火庭</button>}</section>;
 const assistTier=s.assistJob?companionBondTier(s,s.assistJob):undefined;
 const statusBadges:readonly StatusBadge[]=(view.combat?.statusBadges??[]).slice(0,4);
 const lastRx=battle&&view.combat?.lastReaction&&view.combat.time-view.combat.lastReaction.time<=0.85&&view.combat.time-view.combat.lastReaction.time>=-0.05?view.combat.lastReaction:null;
 return <div className="hud" data-battle={battle||undefined} data-assist-tier={assistTier} data-exits={roomClear&&!!r?.exits.length||undefined} data-low-health={low||undefined} data-soft-flash={s.settings.reducedFlash||undefined}>
  {townGuide&&<HomecomingCall view={view} above={storyAbove}/>}
  {low&&<div className="danger-vignette" aria-label="生命低于四分之一"/>}
  {battle&&view.combat&&!boss&&<TargetReadout combat={view.combat}/>}
  {storyAbove&&battle&&view.focused&&createPortal(<PortraitBattle s={s} p={p} boss={boss} place={place}
     task={task??place} action={combatStatus} combo={view.combat?.combo??0} receipt={receipt} brief={!!story||fire}
     warning={signal&&signal.kind!=='idle'?shortBossCallout(signal,boss?.action?.name):undefined}/>,document.body)}
  <VaultDraft view={view} native={nativeCombat}/>
  <BloodMoon combat={view.combat} keyLabel={nativeCombat?'觉醒':label('slot4')}
    manualKeys={nativeCombat?['↑','↓','轻击']:[label('up'),label('down'),label('light')]}/>
  {!(battle&&storyAbove)&&<section className={'player-hud '+s.classId}><PlayerMedal path={s.profession??s.classId} level={s.level}/><div className="player-vitals"><div className="vital-label"><strong>{s.profession?PROFESSIONS[s.profession].name:content.classes[s.classId].name}</strong><span>{num(p.hp)} / {num(p.maxHp)}</span></div><VitalMeter kind="health" label="生命" value={p.hp} maximum={p.maxHp}/><div className="resource-row"><span aria-hidden="true">气力</span><VitalMeter kind="stamina" label="气力" value={p.stamina} maximum={p.maxStamina}/><em className="vital-num" aria-hidden="true">{Math.ceil(p.stamina)}</em></div>{p.maxMana>0&&<div className="resource-row"><span aria-hidden="true">星辉</span><VitalMeter kind="mana" label="星辉" value={p.mana} maximum={p.maxMana}/><em className="vital-num" aria-hidden="true">{Math.ceil(p.mana)}</em></div>}{!battle&&<TownExperience level={s.level} xp={s.xp} paragonLevel={s.paragonLevel??0} paragonXp={s.paragonXp??0} points={availSp}/>}{s.classId==='mage'?((mageMarks.length>0||infusion)&&<div className="stored-power mage-marks" data-infused={!!infusion||undefined} aria-label={'星印 '+shownMarks.join(' ')}><span>星印</span>{([['fire','火'],['frost','霜'],['lightning','雷']] as const).map(([id,name])=><i key={id} data-element={id} data-active={shownMarks.includes(id)||id==='frost'&&shownMarks.includes('ice')||undefined}>{name}</i>)}<small>{infusion?'注入 '+infusion.name:mageMarks.length>=3?'满印 · 下一咒增威':mageMarks.length+' / 3'}</small></div>):(p.statuses.swordQi||0)>0&&<div className="stored-power">剑气 {p.statuses.swordQi} / 3</div>}{battle?<div className="v7-vitals-status">{statusBadges.length>0&&<div className="v7-status-strip" data-status-badges={statusBadges.length} aria-label="构筑状态">{statusBadges.map(b=><span key={b.id} className="v7-status-badge" data-badge-id={b.id} data-badge-kind={b.kind} style={{'--badge-tone':b.color} as CSSProperties} title={b.label}><i aria-hidden="true"/><span>{b.label}</span>{b.stacks!==undefined&&b.stacks>0?<small>×{b.stacks}</small>:b.remaining!==undefined&&b.remaining>0?<small>{Math.ceil(b.remaining)}s</small>:null}</span>)}</div>}<BuffReadout player={p} action={combatStatus} risk={risk}/></div>:<div className="currency">◇ {num(s.runes)} <span data-combat-status={combatStatus?(risk?'risk':'active'):undefined}>{combatStatus??(s.profession?PROFESSION_WEAPON_NAMES[s.profession]:content.items[book.weapon]?.name)}</span></div>}{wardHud&&<div className="ward-readout" data-active={!!(wardPool||wardAbsorbed||mirrorTip)}>{wardPool&&<span data-ward-pool>霜镜护壳 · 余 {wardPool}</span>}<span role="status" aria-atomic="true" data-ward-absorb={wardAbsorbed||undefined} data-mirror-counter={mirror}>{mirrorTip||(wardAbsorbed?'霜镜已吸收':'')}</span></div>}{cue&&<div className="imprint-cue" data-imprint={cue.id}>{cue.id==='pursuit'?'追灯印 · 追上一步':'折枝印 · 击中旁敌'}</div>}{charge&&<div className="charge-readout" data-stage={charge.stage}><strong>{charge.name}</strong><span>{charge.hint}</span><div className="charge-progress" data-prism-meter={charge.prismGate!=null||undefined} aria-hidden="true"><i style={{width:charge.fill+'%'}}/>{charge.prismGate!=null&&<b data-prism-gate="" style={{left:charge.prismGate+'%'}}/>}</div></div>}</div></section>}
  {!(nativeCombat&&view.training)&&(storyAbove&&!battle?createPortal(location,document.body):location)}
   {battle&&!view.training&&d&&s.run&&<Minimap dungeon={d} run={s.run} clear={roomClear&&!fire}/>}
   <DungeonBanners
     inDungeon={battle&&!view.training&&!!r&&!!s.run}
     roomKey={s.run?`${s.run.id}:${s.run.room}`:''}
     clear={roomClear} choosing={choosing}
     storyAbove={storyAbove} storyTitle={story?.title} storyLine={story?.line}
     isChief={!!r?.chief}
     hasExits={(r?.exits.length??0)>0}
     hasPanels={view.panels.length>0}
     storyOpen={!!view.storyStage}
     marshal={marshal} bossUid={boss?.uid}
     bossDefinitionId={boss?.definitionId}
     bossName={boss?.name}
     bossLine={boss?(BOSS_BANTER[boss.definitionId]?.intro||content.bosses[boss.definitionId]?.tell||content.bosses[boss.definitionId]?.intro):undefined}
   />
  {encounter&&!boss&&!view.combat?.complete&&<section className="encounter-hud" aria-label="战斗波次">
   <div><strong>{encounter.nextIn!==null?'下一波':'第'} {Math.min(encounter.total,encounter.wave+(encounter.nextIn!==null?1:0))} / {encounter.total} 波</strong><span>{encounter.nextIn!==null?'援军 '+encounter.nextIn.toFixed(1)+' s':'余敌 '+encounter.remaining}</span></div>
   <div className="encounter-pips" aria-hidden="true">{Array.from({length:encounter.total},(_,i)=>{const shown=Math.min(encounter.total,encounter.wave+(encounter.nextIn!==null?1:0));return <i key={i} data-complete={i<shown-1||undefined} data-current={i===shown-1||undefined}/>;})}</div>
  </section>}
  {view.combat&&(view.combat.combo>1||(!storyAbove&&receipt))&&<ComboCounter receipt={storyAbove?undefined:receipt} soft={s.settings.reducedFlash} combo={view.combat.combo} damage={view.combat.comboDamage} rank={view.combat.styleRank} score={view.combat.styleScore} time={view.combat.comboTime} windowSec={view.combat.comboWindow}/>}
  {battle&&<DualOathCutin playerPath={s.profession??s.classId} combatTime={view.combat?.time} reduced={s.settings.reducedFlash}/>}
  {lastRx&&<div key={`${lastRx.kind}:${lastRx.time}`} className={'v7-reaction-pop'+(s.settings.reducedFlash?' is-soft':'')} data-reaction-pop={lastRx.kind} style={{'--rx-color':lastRx.color} as CSSProperties} aria-hidden="true"><i aria-hidden="true"/><span>{lastRx.label.slice(0,4)}</span></div>}
  {oath&&oath.age<.36&&<div className={'awakening-intro '+s.classId+(isSecondAwakening(oath.id)?' is-ult2':'')} data-awakening={oath.id} aria-hidden="true">
    <img className="awakening-cut-in" src={`./assets/overhaul/cutin-${s.profession??s.classId}.webp`} alt=""
      onError={e=>{const fallback=portrait(s.profession??s.classId);if(e.currentTarget.dataset.fallback)return;e.currentTarget.dataset.fallback='1';e.currentTarget.src=fallback;}}/>
    <span className="awakening-sub">{isSecondAwakening(oath.id)?'真誓 · 二觉觉醒':'誓约 · 觉醒解放'}</span>
    <b>{oath.name}</b>
  </div>}
  {boss&&<section className="boss-hud" aria-label={'首领 · '+boss.name} data-boss-phase={boss.phase} data-boss-cue={signal?signal.kind:'idle'}>
   <div className="boss-heading"><strong>{boss.name}</strong><Ailments enemy={boss}/><span className="boss-phase"><i aria-hidden="true"/>{boss.phase===2?(phaseTwo||'第二誓相'):'第一誓相'}</span></div>
   <BossHealth boss={boss} combat={view.combat!}/>
   <VitalMeter kind="poise" label="首领架势" value={boss.poise} maximum={boss.maxPoise}/>
   <BossMechanic signal={signal||null} actionName={boss.action?.name} seconds={bossTime} bell={!!bellText} tide={!!tideText}/>
  </section>}
  {execute&&!execute.boss&&<div className="interact-hint" role="status"><b>{execute.name.split(' · ')[0]} · {executeHint} · {seconds(execute.statuses.bossCollapse)}</b></div>}
  {view.training&&view.combat?.trainingReport&&(nativeCombat?
    !view.panels.length&&view.focused&&createPortal(<TrainingBench report={view.combat.trainingReport} touch/>,document.body):
    <TrainingBench report={view.combat.trainingReport}/>)}
  {view.interaction&&<div className="interact-hint" data-action={view.interaction.kind}>{r?.sceneId==='d_waxarchive_stack'&&view.interaction.kind==='door'&&view.interaction.open===false?<small>未开放</small>:<kbd>{view.interaction.kind==='door'?view.interaction.entryRequiresUse?(nativeCombat?'交互':label('interact')):'→':nativeCombat?'交互':label('interact')}</kbd>}<b>{view.interaction.name}</b></div>}
  {!nativeCombat&&<FieldControls key={s.run?s.run.id+':'+s.run.room:view.scene} battle={battle}
    experienced={(s.hudBattles??0)>=3} enabled={view.focused&&!view.panels.length&&!view.message&&view.prologueStep===undefined&&!view.storyStage}
    lessonTitle={lessonTitle} p={p} label={label} dodgeFollow={followReady(links,'dodge')}/>}
  {!nativeCombat&&<CombatHotbar view={view}/>}
  {!view.training&&<ExpRibbon level={s.level} xp={s.xp} paragonXp={s.paragonXp??0}/>}
  {view.prologueStep!==undefined&&<PrologueDialogue step={view.prologueStep}/>}
  {view.chapterCard&&!view.storyStage&&<Suspense fallback={null}><ChapterTitleCard card={view.chapterCard} onDismiss={()=>runtime.dismissChapterCard()}/></Suspense>}
  {view.storyStage&&<Suspense fallback={null}><StoryStage scene={view.storyStage.scene} step={view.storyStage.step} playerPath={s.profession??s.classId} onAdvance={()=>runtime.advanceStoryStage()} onChoose={choice=>runtime.chooseStoryOption(choice)} onSkip={()=>runtime.skipStoryStage()}/></Suspense>}
  {view.training&&!nativeCombat&&<div className="training-tools"><b>演武 · 独立练习</b><button onClick={()=>runtime.sceneBridge?.reset?.()}>重置目标 T</button><button onClick={()=>runtime.openPanel('skills')}>装配传承</button><button onClick={()=>runtime.leaveTraining()}>结束演武</button></div>}
 </div>;
}
