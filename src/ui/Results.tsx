import {nightHunt,preferNight} from '../data/nightHunts';
import {legionPosts,legends} from '../data/nightLegends';
import {townResidentName} from '../data/districtDesks';
import {NightReceipt} from './NightMemorial';
import {gearArt} from './armamentArt';
import {chronicles,chronicle} from '../data/chronicles';
import {crossing,crossings,type Crossing} from '../data/crossings';
import {hasForgeMark} from '../domain/crossingForge';
import {huntWins} from '../domain/crossingHunt';
import {forgeSouls,soulCap,soulCost,soulGain,soulSand} from '../domain/forgeSoul';
import {requestState,returnee,returnees} from '../data/returnees';
import {frontier,frontiers} from '../data/frontiers';
import {towerReceipt} from './Tower';
import {LastWords} from './Letters';
import {HuntReceipt,HuntRetry} from './Hunt';
import type {Hunt} from '../data/hunts';
import {newWeaveMilestones} from '../data/artWeaveRules';
import {KeepsakeReturnHint} from './TownKeepsake';
import {GEAR_RARITY_CONFIG,GEAR_SETS,GEAR_SLOT_CONFIG} from '../data/gearConfig';
import {gearName,gearFromRun} from '../domain/gear';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import type {StoryItinerary} from '../data/expeditionSurvey';
import type {Difficulty} from '../shared/types';
import {Spoils} from './Spoils';
import {QuarryForge} from './QuarryForge';
import {FlipCards} from './FlipCards';
import {content} from '../data/content';
import {runtime,type UiState} from '../game/Runtime';
import {asset,num} from './components';
import {RootImprintChoice} from './RootImprintChoice';
import {resultRoutes} from './resultRoutes';
import {resultVisit} from '../domain/townVisit';
import {vaultClearForResult,vaultClearMetrics} from '../domain/vaultClearRecords';
import {VaultClearSheet,vaultClearTime} from './VaultClearSheet';
import './chapter-witness.css';
import {rescuedThisRun} from '../domain/homecoming';
import {vaultEnding} from './journeyStory';

const column:CSSProperties={display:'flex',flexDirection:'column',overflow:'hidden'};
const details:CSSProperties={minHeight:0,flex:'1 1 auto',overflowY:'auto',paddingRight:7};
const dock:CSSProperties={display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,1fr)',gap:12,alignItems:'stretch',flexShrink:0,borderTop:'1px solid var(--line)',paddingTop:11,marginTop:10};
const choice:CSSProperties={display:'flex',flexDirection:'column',justifyContent:'space-between'};
const cue:CSSProperties={margin:'3px 0 8px',fontSize:11,lineHeight:1.55,color:'var(--muted)'};

function crossingRetry(site:Crossing,difficulty:Difficulty,clearedRisk:boolean){
 const road=site.roadLabel+'补缺',risk=site.riskLabel+'锁定'+GEAR_SLOT_CONFIG[site.preferred].label;
 const bonus=difficulty==='challenge'?'险路另得 1 猎印。':difficulty==='explore'?'标准以上可点亮炉印。':'首领保底史诗。';
 return (clearedRisk?road+'，'+risk:risk+'，'+road)+'。'+bonus;
}

export function Results({view}:{view:UiState}){
 const r=view.campaign?.result,c=runtime.campaign;
 const [hunt,setHunt]=useState<Hunt|undefined>(()=>r?.delve?.mode==='dungeon'?r.delve.hunt:undefined);
 const [itinerary,setItinerary]=useState<StoryItinerary>();
 const [patrol,setPatrol]=useState<0|1|2>();
 const [retryDiff,setRetryDiff]=useState<Difficulty|null>(null);
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{
   const node=heading.current;
   if(!node||view.scene!=='Results'||view.panels.length||document.activeElement!==document.body)return;
   node.tabIndex=-1;
   node.focus({preventScroll:true});
   return ()=>node.removeAttribute('tabindex');
 },[r?.runId,view.scene,view.panels.length]);
 if(!r||!c)return null;
 const routes=c.retryItineraries(),pickedRoute=itinerary??(c.state.run?.surveyEdition?'survey':routes[0]);
 const pickedDiff=retryDiff??c.state.run?.difficulty??c.state.difficulty;
 const d=c.currentDungeon()!,q=content.quests[r.mission],won=r.reason==='victory',paths=resultRoutes(c,r);
 const site=frontier(d.id);
 const forge=crossing(d.id),risk=site?.deep&&c.state.run?.events.frontierRisk===true;
 const marks=forge?crossings.filter(s=>hasForgeMark(c.state,s.id)).length:0;
 const earned=forge&&won?soulGain(c.state):0;
 const held=forge?soulSand(c.state,forge.slug):0;
 const forgeNext=won&&crossings.find(s=>s.id!==d.id&&c.canEnter(s.id)&&
  (forge?!hasForgeMark(c.state,s.id):s.parent===d.id&&!c.state.clears[s.id]));
 const patron=returnee(d.id),arrival=won&&returnees.find(p=>p.deep===d.id&&requestState(c.state,p)==='waiting');
 const sequel=chronicle(d.id);
 const night=nightHunt(d.id);
 const army=night&&legionPosts[night.army];
 const memorial=night?.rank===7&&won?legends[night.army]:undefined;
 const townCue=forge?'炉印 '+marks+' / '+crossings.length+' · '+(marks<3?'再点亮 '+(3-marks)+' 地炉印，回城可三印转套。':'回城打开「套装与精炼」，选主印决定新套装。'):
  memorial?'到'+content.towns[d.town].name+'找'+townResidentName(d.town,memorial.host)+'，在公会板查看'+memorial.relic+'。':paths.town.detail;
 const retryCue=forge?crossingRetry(forge,pickedDiff,!!risk):night?.rank===7&&night.preferred?'挑战通关保底史诗。下路拔旗可锁定'+GEAR_SLOT_CONFIG[night.preferred].label+'。':paths.retry.detail;
 const available=army?.filter(n=>n.id!==night?.id&&!c.state.clears[n.id]&&c.canEnter(n.id));
 const next=night?preferNight(available??[]):chronicles.find(v=>v.requiresClear===d.id&&c.canEnter(v.id))??(site&&!patron&&!sequel&&!forge&&Object.values(frontiers).find(v=>v.parent===site.parent&&v.id!==site.id&&c.canEnter(v.id)));
 const witness=c.chapterWitness();
 const visit=!runtime.isVaultSession?resultVisit(c):undefined;
 const missingRoll=r.dungeon==='belltower'&&c.missionStatus('q2')==='ready'&&!c.bellRollRecovered();
 const rescue=won&&c.state.run&&rescuedThisRun(c.state.run);
 const ending=won?vaultEnding(c.state.run,d.boss):undefined;
 const newArts=newWeaveMilestones(r.entryLevel,r.level);
 const trial=c.isRootImprintTrialReceipt();
 const recovered=gearFromRun(c.state.gear,r.runId),stored=gearFromRun(c.state.gear,r.runId,'overflow');
 const spoils=won&&recovered.length>0?<Spoils key={r.runId} campaign={c} items={recovered}/>:null;
 const vaultWin=won&&r.delve?.mode==='dungeon';
 const scouts=vaultWin&&paths.retryAllowed?c.vaultReplayScouts(pickedDiff):[];
 const activeScout=scouts.find(s=>s.patrol===patrol)??scouts[0];
 const vaultRecord=vaultClearForResult(c.state,r);
 // A revisit only tells a new rescue if this run actually brought Xiaohe home.
 const rootReplay=won&&d.id==='rootcourt'&&!r.first;
 const freshRescue=rootReplay&&c.seventhLampRescuedInRun();
 const replayMessage=c.state.flags.prologueRescued
  ?freshRescue?'第七盏窗灯回来了。小禾把最后一截白布系在了窗前。'
   :c.seventhLampHome()?'七盏窗灯还亮着。林中余响已清。':'小禾在守火庭等你。下次走炭窑下门，可以取回第七盏窗灯。'
  :freshRescue?'小禾沿着白布回到守火庭。第七盏窗灯这一次为她亮起。'
  :c.seventhLampHome()?'小禾已在守火庭。这趟清的是林中余响，不必再次护送。'
  :'这趟没有把小禾送回守火庭。若要找她，下次从炭窑下门走。';
 const tested=trial?c.rootImprintTrialChoice():null,used=trial&&c.rootImprintTrialUsed();
 const trialOutcome=tested==='pursuit'?(used?'追灯印已追步。':'未记录追灯印追步，下次可试闪避后接轻击。')
  :tested==='counter'?(used?'折枝印已连中旁敌。':'未记录折枝印连中，下次可留着旁敌再招架反击。'):'';
 const background=asset(r.delve?'vault/ui/'+(r.delve.mode==='bossrush'?'dungeon':r.delve.mode==='tower'?'endless':r.delve.mode)+'.webp':'bg-'+d.region+'-hd.webp');
 const reason=won?'远征完成':trial?'一房短试':r.reason==='death'?'战斗失败':'主动撤离';
 return <section className="results-screen full-panel" data-forge-result={won&&forge?forge.slug:undefined} data-night-result={night?.id} data-delve={r.delve?.mode} data-spoils={spoils?true:undefined} data-vault-records={vaultRecord?true:undefined} data-chapter-witness={witness?r.mission:undefined} style={{backgroundImage:`linear-gradient(90deg,rgba(9,14,23,.85),rgba(9,14,23,.93)),url(${background})`}} aria-label="远征结算">
  <div className="result-intro">
   <span className="eyebrow">远征归来 · {site?content.regions[d.region].name:r.delve?d.name:rootReplay?(freshRescue?'本趟救援':'缠根余响'):won?'带回一则消息':trial?'拾炭小径':'余火仍记得你'}</span>
   <h1 ref={heading}>{site?.name??ending?.title??witness?.title??(rootReplay?(freshRescue?'第七盏窗灯亮了':'余响已清'):won?'灯还亮着':trial?'试印收尾':r.reason==='death'?'余火接住了你':'暂别这条路')}</h1>
   <p>{site?(night?'逐夜战册':sequel?'续章':patron?'来客委托':forge?'炉纹远征':site.deep?'深层':'浅层')+' · '+reason:ending?<span className="vault-epilogue">{ending.line}</span>:d.name+' · '+reason}</p>
   {!trial&&<span className="result-grade" data-outcome={r.reason}>{r.grade}</span>}
   {won&&!site&&!r.delve&&<LastWords key={r.runId} s={c.state}/>}
   {witness&&<p className="chapter-witness">{witness.detail}</p>}
   <p className="result-message">{site&&won?<>{night?(risk?'军旗已断 · ':''):patron?(risk?'追兵已破 · ':'补缺 · '):risk?'险路已清 · ':''}寻获「{GEAR_SETS[site.set].name}」遗物，{content.items[site.salvage].name} × {risk&&!patron?2:1}。{c.state.run?.events.autoSalvaged?'行囊已满，部分掉落已分解。':''}</>:r.delve?<>{r.delve.mode==='tower'&&won&&c.state.run?towerReceipt(c.state.run,r.delve.band):r.delve.mode==='endless'?'已抵达第 '+r.delve.wave+' 波。':r.delveScore!==undefined?'每日积分 '+r.delveScore+'。':''}本次带回 {recovered.length+stored.length} 件遗物。{c.state.run?.events.autoSalvaged?'行囊装满后，额外遗物已分解为材料。':'强化材料已收入行囊。'}</>:rootReplay?replayMessage:won?(c.questText(q.id)||q.report):trial?<>这趟只打了拾炭小径，收获照留，不计再次通关。<br/><span data-root-trial-record={used?'used':'unused'}>{trialOutcome}</span></>:'已获得的经验、烬魂与物品全部保留。回城整备或重开远征，由你决定。'}</p>
   {visit&&<div>
    <button type="button" className="small" data-result-visit={visit.id}
     disabled={view.scene!=='Results'} onClick={()=>runtime.visitFromResults(r.runId)}>{content.towns[visit.town].name} · {visit.label} →</button>
    {missingRoll&&<p style={cue}>交付前可再走墓市下门取原页。交付后，本轮无法补录东岸名单。</p>}
    {!c.state.claims['flip:'+r.runId+':free']&&<small style={{display:'block',...cue}}>尚有一次免费翻牌，离开后失效。</small>}
   </div>}
   {rescue&&<p className="passage-answered" data-safe-return={rescue.id}>{rescue.outcome}</p>}
   <KeepsakeReturnHint state={c.state} result={r}/>
   {stored.length>0&&<p className="result-stored">暂存 {stored.length} 件 · {gearName(stored[stored.length-1],c.state.profession??c.state.classId)}　回城在锻造的溢出箱领取。</p>}
   {night&&won&&<NightReceipt site={night} state={c.state} first={r.first}/>}
   {sequel&&won&&<p className="chapter-witness">{sequel.outcome}</p>}
   {patron&&won&&<p className="chapter-witness">{risk?patron.risk:patron.road}</p>}
   {forge&&won&&<p className="chapter-witness" data-forge-outcome={risk?'risk':'road'}>
    <b>{risk?forge.riskLabel:forge.roadLabel} · {c.state.run?.events.forgeMark?'点亮'+GEAR_SETS[forge.set].name+'炉印':hasForgeMark(c.state,forge.id)?'本地炉印已持有':'探索不获炉印'}
     {c.state.run?.events.forgeSeal?' · 猎印 +1':''}</b><br/>
    {c.state.run?.events.forgeHunt&&<>追令 {huntWins(forge,c.state.run)} / 2
      {c.state.run.events.forgeDust?' · 铭尘 +2':''}{c.state.run.events.forgeCore?' · 余烬核心 +1':''}<br/></>}
    <span className="soul-earned" data-soul-gain={earned} data-soul-bank={held}>
      <strong>{earned?'魂砂 +'+earned:held===soulCap?'魂砂已满':'标准或挑战复刷得魂砂'}</strong>
      <span>{forgeSouls[forge.slug].name}　{held} / {soulCost.sand}</span>
      {held>=soulCost.sand&&<span>回城可选「炉魂再锻」</span>}
    </span>
    {risk?forge.riskEnding:forge.roadEnding}
   </p>}
   {arrival&&<p className="chapter-witness">{arrival.job} · {arrival.name} 在{content.towns[arrival.town].name}等你。<br/>来信「{arrival.title}」</p>}
   {next&&<button type="button" className="small" data-scout={next.id} onClick={()=>runtime.scoutFromResults(next.id)}>查看{night?'战册':chronicle(next.id)?'续章':next.deep?'深层':'浅层'} · {next.name} →</button>}
   {forgeNext&&<div>
    <button type="button" className="small" data-scout={forgeNext.id} disabled={view.scene!=='Results'}
     onClick={()=>runtime.scoutFromResults(forgeNext.id)}>
     {forge?'追索'+GEAR_SETS[forgeNext.set].name+'炉印':'炉纹远征'} · {forgeNext.name} →
    </button>
    {!visit&&!c.state.claims['flip:'+r.runId+':free']&&<small style={{display:'block',...cue}}>尚有一次免费翻牌，离开后失效。</small>}
   </div>}
   {spoils}
   {vaultRecord&&<VaultClearSheet state={c.state} result={r} record={vaultRecord}/>}
  </div>
  <div className="result-detail" style={column}>
   <header style={{flexShrink:0}}><h2>{won?'此行所获':trial?'此行已获':'带回的行囊'}</h2><div className="result-header-actions">
    <span>{r.delve?'地窟记录':r.first?'首次通关':won?'再次通关':trial?'试印记录':'远征记录'}</span>
    {paths.retryAllowed&&<button type="button" id="retrySkills" aria-haspopup="dialog" onClick={()=>runtime.prepareRetrySkills()}>整备招式</button>}
   </div></header>
   <div className="result-body" style={details}>
    <HuntReceipt state={c.state}/>
    {r.delve?.mode==='dungeon'&&pickedDiff!=='explore'&&<HuntRetry difficulty={pickedDiff} state={c.state} choice={hunt} onChange={setHunt}/>}
    <div className="reward-grid">
     <div><small>经验</small><strong>+{num(r.xp)}</strong><span>含结算奖励 {r.bonusXP}</span></div>
     <div><small>烬魂</small><strong>+{num(r.runes)}</strong><span>含结算奖励 {r.bonusRunes}</span></div>
     <div><small>誓阶成长</small><strong>{r.entryLevel} <i>→</i> {r.level}</strong><span>获得 {r.sp} 悟点</span>{newArts.length>0&&<small data-weave-earned>{newArts.join('；')}。回城打开招式书即可编排。</small>}</div>
    </div>
    {rootReplay&&<small className="muted">首通奖励不重发，本次掉落照常结算。</small>}
    {won&&d.id==='rootcourt'&&r.first?<RootImprintChoice/>:null}
    {won&&forge&&<QuarryForge campaign={c}/>}
    {won&&!trial&&<FlipCards campaign={c} result={r}/>}
    <div className="result-stats">
     <span>{r.delve?.mode==='endless'?<>抵达波次 <b>{r.delve.wave}</b></>:forge?<>本趟走访 <b>{r.visited} 间</b></>:<>探索房间 <b>{r.visited}/{r.totalRooms}</b></>}</span><span>最高连击 <b>{r.maxCombo}</b></span>
     <span>承受伤害 <b>{num(r.damageTaken)}</b></span>
     <span>用时 <b>{vaultRecord?vaultClearTime(vaultClearMetrics(r).tenths):`${Math.floor(r.seconds/60)}:${String(Math.floor(r.seconds%60)).padStart(2,'0')}`}</b></span>
    </div>
    <div className="loot-list" style={{maxHeight:'none',overflow:'visible'}}>{!spoils&&recovered.map(item=><div key={item.id} style={{borderColor:GEAR_RARITY_CONFIG[item.rarity].color}}><i className="loot-relic-dot" style={{background:GEAR_RARITY_CONFIG[item.rarity].color}} aria-hidden="true"/><img width="28" height="28" alt="" src={gearArt(item.slot,c.state.profession??c.state.classId)}/><b>{gearName(item,c.state.profession??c.state.classId)}</b></div>)}{Object.entries(r.drops).map(([id,n])=><div key={id}><span>◇</span><b>{content.items[id]?.name||id}</b><em>×{n}</em></div>)}</div>
    {!spoils&&recovered.length>0&&<p className="loot-forge-hint">回城后可在「锻造」一键穿戴或强化本次带回的遗物。</p>}
   </div>
   <footer aria-label="远征去向" style={dock}>
    <div style={choice}>
     <div id="result-town-cue" data-result-town-note>
      <strong>{paths.town.title}</strong><p style={cue}>{townCue}</p>
     </div>
     <button id="returnTown" className={vaultWin?'result-route-button':'primary result-route-button'} aria-describedby="result-town-cue" onClick={()=>runtime.returnTown()}>回到 {content.towns[r.town].name} <span aria-hidden="true">→</span></button>
    </div>
    <div style={choice}>
     <div id="result-retry-cue" data-result-retry-note>
      <strong>{paths.retry.title}</strong><p style={cue}>{retryCue}</p>
      {scouts.length>0&&<div className="retry-paths" role="group" aria-label="下趟守军路线">
       {scouts.map(s=><button key={s.patrol} type="button" data-vault-replay-patrol={s.patrol} aria-pressed={activeScout?.patrol===s.patrol} onClick={()=>setPatrol(s.patrol)}>{s.title}</button>)}
      </div>}
      {activeScout&&<p data-vault-replay-hint style={cue}>{activeScout.hint}</p>}
      {paths.retryAllowed&&routes.length>1&&<div className="retry-paths" role="group" aria-label="再战行程">
       {routes.map(route=><button type="button" key={route} aria-pressed={route===pickedRoute}
        onClick={()=>setItinerary(route)}>{route==='survey'?'沿途调查':'回程追猎'}</button>)}
      </div>}
      {paths.retryAllowed&&r.delve?.mode!=='daily'?<label className="retry-difficulty" htmlFor="retryDifficulty">
       <span>下趟难度</span><select id="retryDifficulty" value={pickedDiff} onChange={event=>setRetryDiff(event.target.value as Difficulty)}>
        {Object.entries(content.difficulties).map(([difficulty,option])=><option key={difficulty} value={difficulty} disabled={r.delve?.mode==='tower'&&difficulty==='explore'}>{option.name}</option>)}
       </select>
      </label>:null}
     </div>
     <button id="retryDungeon" className={vaultWin?'primary result-route-button':'result-route-button'} aria-describedby="result-retry-cue" disabled={!paths.retryAllowed} onClick={()=>runtime.retry(pickedDiff,pickedRoute,activeScout?.patrol,pickedDiff==='explore'?null:hunt??null)}>{r.delve?.mode==='tower'?paths.retry.title:hunt&&pickedDiff!=='explore'?'再战 · 深度 '+hunt.tier:vaultWin?'再闯地窟':'再次挑战'}</button>
    </div>
   </footer>
  </div>
 </section>;
}
