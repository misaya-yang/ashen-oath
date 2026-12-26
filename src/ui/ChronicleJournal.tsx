import {lazy,Suspense,useEffect,useState} from 'react';
import {partners} from '../data/assistSkills';
import {company} from '../data/company';
import {content} from '../data/content';
import {nextHeartVisit,questVisit} from '../domain/townVisit';
import {XIAOHE_ART} from '../data/prologue';
import {PROFESSIONS} from '../data/professions';
import {AFFINITY_THRESHOLDS,affinityLevel,stanceTally} from '../data/townLife';
import {
 CHAPTER_TITLE_CARDS,
 CORE_TOWN_NPC_IDS,
 V7_OATH_LIST,
 bondVisit,
 v7BossPortrait,
 v7ExpressionSheet,
 type CoreTownNpcId,
} from '../data/v7Narrative';
import {activeBlessing,activeV7NpcBlessing,blessing} from '../domain/letters';
import {CORE_NPC_BONDS,V7_NPC_BLESSINGS} from '../data/v7LivingWorld';
import {V7_COMPANIONS} from '../data/v7Companions';
import {isProfession} from '../domain/professionBars';
import {runtime,type UiState} from '../game/Runtime';
import {DistrictJournal} from './DistrictLetters';
import {PassageJournal} from './Homecoming';
import {bust,pickerPaths,type PathId} from './ProfessionSelect';
import './chronicle-journal.css';

export type ChronicleTab='journey'|'bonds'|'codex';
const RiverJournal=lazy(()=>import('./RiverJournal'));

const STATUS_NAME={
 locked:'尚无消息',
 available:'可接取',
 active:'进行中',
 ready:'可交付',
 complete:'已完成',
} as const;

const STATUS_ORDER={ready:0,active:1,available:2,complete:3,locked:4} as const;

const ACT_QUESTS=['q1','q2','q3','q4','q5','q6'] as const;

const CORE_NPC_META:Record<CoreTownNpcId,{name:string;title:string;stages:readonly [string,string,string,string]}>={
 keeper:{
  name:'守火人·璃灯',
  title:'替无名者留一盏灯',
  stages:['初探七灯旧约','带回两岸实证','守火庭灯火对质','共赴无王长桌'],
 },
 smith:{
  name:'失臂铁匠·索恩',
  title:'最后一座温热的铁砧',
  stages:['炉渣旧印与断臂','北坡冻裂门枢','铁砧之债抉择','日核炉口停炉钟'],
 },
 mentor:{
  name:'无目剑师·白鸦',
  title:'听见剑锋之前的风',
  stages:['听音识招初露创伤','哑钟圣堂正面破响','东岸名册自白释怀','重握断剑授终式'],
 },
 wanderer:{
  name:'寻名者·阿兰',
  title:'写下每一个归不来的人',
  stages:['遗言与烤焦麦饼','焦痕木牌赴潮井','弥娅残响诀别','改写生者名录'],
 },
 xiaohe:{
  name:'巡夜灯童·小禾',
  title:'守火庭第七盏窗灯',
  stages:['序章脱险与寻灯','灰港白布侧梯','窗灯之誓蓝布信','提灯往返两岸'],
 },
};

const TRIAL_LABEL:Record<string,string>={
 locked:'宿命未启',
 hinted:'线索已现',
 ready:'可赴试炼',
 complete:'宿命已成',
};

function CoreNpcPortrait({npcId,name}:{npcId:CoreTownNpcId;name:string}){
 const [broken,setBroken]=useState(false);
 const sheet=v7ExpressionSheet(npcId);
 if(broken){
  const fb=npcId==='xiaohe'?XIAOHE_ART:'assets/npcbody-'+npcId+'.png';
  return <div className="chronicle-npc-portrait">
   <img src={fb} alt={name} style={{width:'100%',height:'100%',objectFit:'cover',objectPosition:'50% 8%'}}/>
  </div>;
 }
 return <div
  className="chronicle-npc-portrait"
  role="img"
  aria-label={name}
  style={{backgroundImage:`url("${sheet}")`,backgroundSize:'200% 200%',backgroundPosition:'0% 0%'}}
 >
  <img src={sheet} alt="" aria-hidden="true" style={{display:'none'}} onError={()=>setBroken(true)}/>
 </div>;
}

function BossArtFrame({bossId,name}:{bossId:string;name:string}){
 const [broken,setBroken]=useState(false);
 const art=v7BossPortrait(bossId);
 return <div className="chronicle-boss-art">
  {art&&!broken?<img src={art} alt={name} loading="lazy" onError={()=>setBroken(true)}/>:
   <span aria-hidden="true" style={{color:'#c9a665',fontSize:26,fontFamily:'Ashen, serif'}}>✧</span>}
 </div>;
}

function ChapterRibbon({c}:{c:NonNullable<typeof runtime.campaign>}){
 const [turn,setTurn]=useState<number>();
 const state=c.state;
 const acts=CHAPTER_TITLE_CARDS.map((card,i)=>{
  const qid=ACT_QUESTS[i],status=c.missionStatus(qid);
  const boss=content.dungeons[card.dungeonId].boss!;
  const witnessed=state.defeated.includes(boss);
  const oath=V7_OATH_LIST[i];
  const picked=oath?.options.find(opt=>opt.id===state.v7Oaths?.[oath.id]);
  const note=status==='complete'?'已交付':status==='ready'?'待交付':
   status==='active'?'行进中':status==='available'?'可启程':'未抵达';
  return {card,boss,witnessed,status,note,oath,picked};
 });
 const active=acts.findIndex(v=>v.status!=='complete');
 const selected=turn??(active<0?acts.length-1:active);
 const {card,status,boss,note,witnessed,oath,picked}=acts[selected];
 const art=witnessed&&v7BossPortrait(boss);
 return <section className="chronicle-section" aria-label="六幕主线进度">
  <div className="chronicle-section-head">
   <h3>六幕行迹</h3>
   <span>已解誓印 {acts.filter(v=>v.witnessed).length} / 6　已立誓 {acts.filter(v=>v.picked).length} / 5</span>
  </div>
  <nav className="chronicle-spine" aria-label="回看各幕誓约">
   {acts.map(({card:chapter,status:phase,witnessed:met,note:label},i)=>
    <button key={chapter.id} aria-pressed={i===selected} data-act={i} title={label}
     data-witness={met||undefined} disabled={phase==='locked'&&!met} onClick={()=>setTurn(i)}>
     <small>{chapter.actNum}</small><i aria-hidden="true"/><span>{chapter.title}</span>
    </button>)}
  </nav>
  <article className="chronicle-page" aria-live="polite">
   {art&&<img key={boss} src={art} alt="" decoding="async"/>}
   <div>
    <small>{card.title}　·　{note}{picked?'　/　'+picked.tag:''}</small>
    <h4>{witnessed&&oath?oath.title:card.subtitle}</h4>
    {picked?<><strong>{picked.label}</strong><p>{picked.summary}</p></>:witnessed&&oath?
     <p>{oath.subtitle}。{state.ending?'这一誓留白。':'尚未立誓。'}</p>:
     <p>{state.ending&&selected===5?'那一夜的回声还在。回守火庭找璃灯，能再看一次长桌旁的人。':
      status==='locked'?'前一幕尚未交付。':c.questText(ACT_QUESTS[selected])}</p>}
   </div>
  </article>
 </section>;
}

export function ChronicleJournal({
 view,
 initialTab='journey',
}:{
 view:UiState;
 initialTab?:ChronicleTab;
}){
 const [tab,setTab]=useState<ChronicleTab>(initialTab);
 useEffect(()=>{setTab(initialTab);},[initialTab]);
 const [returnToRiver,setReturnToRiver]=useState(()=>{
  const subject=view.panels.at(-1)?.subject;
  return subject?.startsWith('river-')?Number(subject.slice(6)):undefined;
 });
 const changeTab=(next:ChronicleTab)=>{
  setReturnToRiver(undefined);
  setTab(next);
 };

 const c=runtime.campaign!;
 const s=view.campaign!;
 if(!c||!s)return null;

 const stance=stanceTally(s.flags);
 const stanceTotal=stance.mercy+stance.sever;
 const compassPct=stanceTotal===0?50:Math.max(8,Math.min(92,(stance.sever/stanceTotal)*100));
 const lead:PathId=s.profession??s.classId;
 const carried=activeBlessing(s);
 const activeV7BlessingId=activeV7NpcBlessing(s);
 const activeV7Blessing=activeV7BlessingId?V7_NPC_BLESSINGS[activeV7BlessingId]:null;

 // Imported saves can still point at a contract that is already filed.
 const tracked=c.trackedMission();
 const trackedId=tracked?.id;
 const quests=Object.values(content.quests)
  .map(q=>({q,st:c.missionStatus(q.id)}))
  .sort((a,b)=>{
   if(a.q.id===trackedId&&b.q.id!==trackedId)return -1;
   if(b.q.id===trackedId&&a.q.id!==trackedId)return 1;
   return STATUS_ORDER[a.st]-STATUS_ORDER[b.st];
  });

 const guide=s.route==='town'&&!view.training&&!runtime.isVaultSession;
 const mission=guide?tracked:null;
 const main=mission?.side?c.nextMainQuest():mission;
 const routes=[main,mission?.side?mission:null].flatMap(q=>{
  if(!q)return [];
  const desk=questVisit(c,q.id);
  const embark=c.missionStatus(q.id)==='active'&&c.canEnter(q.dungeon);
  if(!desk&&!embark)return [];
  return [{q,desk}];
 });
 const pending=guide?nextHeartVisit(c):undefined;
 const worldRecap=[
  c.seventhLampHome()&&'· 小禾已归家，守火庭第七盏窗灯重燃。',
  s.flags.bellRollFiled===true&&'· 弦生已抄录灰港东岸二十九人名单。',
  s.flags.tideFerryHome===true&&'· 无名小码头的空灯舟再次靠岸。',
 ].filter(Boolean) as string[];

 const roleLabel=(id:PathId)=>isProfession(id)?PROFESSIONS[id].name:content.classes[id].name;

 return <div className="chronicle-journal" data-chronicle-journal="" data-journal-tab={tab}>
  <nav className="chronicle-tabs" role="tablist" aria-label="手记与无王之书分类">
   <button type="button" role="tab" aria-selected={tab==='journey'} onClick={()=>changeTab('journey')}>
    旅途主轴<small>六幕与委托</small>
   </button>
   <button type="button" role="tab" aria-selected={tab==='bonds'} onClick={()=>changeTab('bonds')}>
    誓团与羁绊<small>心结与搭档</small>
   </button>
   <button type="button" role="tab" aria-selected={tab==='codex'} onClick={()=>changeTab('codex')}>
    无王之书<small>立场与图鉴</small>
   </button>
  </nav>

  {tab==='journey'&&<>
   {(routes.length>0||pending)&&<div className="chronicle-directions" data-journal-directions="">
    <strong>下一站</strong>
    {routes.map(({q,desk})=><button key={q.id} type="button" data-next-desk={desk?q.id:undefined}
     data-next-map={desk?undefined:q.dungeon} data-journal-route={q.side?'side':'main'}
     onClick={()=>desk?runtime.visitFromJournal({quest:q.id}):runtime.openMap(q.dungeon)}>
     <small>{q.side?'追踪支线':'主线'}</small>
     {desk?content.towns[desk.town].name+' · '+desk.label:q.title+' · 查看'+content.dungeons[q.dungeon].name} →
    </button>)}
    {pending&&<button type="button" data-next-bond={pending.id} onClick={()=>runtime.visitFromJournal({bond:pending.id})}>
     <small>羁绊</small>{pending.label} →
    </button>}
   </div>}
   <Suspense fallback={<div className="chronicle-river-loading" role="status">正翻到断桥那一页…</div>}>
    <RiverJournal state={s} inTown={guide&&view.scene==='Town'} resume={returnToRiver}/>
   </Suspense>
   <ChapterRibbon c={c}/>

   <section className="chronicle-section" aria-label="委托与驿路">
    <div className="chronicle-section-head">
     <h3>主线、支线与驿路</h3>
     <span>{s.route==='town'?'城镇休整中':'远征途中'}</span>
    </div>
    <DistrictJournal s={s}/>
    <PassageJournal s={s}/>
    <div className="chronicle-quests-grid journal-list">
     {quests.map(({q,st})=>{
      const inTown=s.route==='town'&&!view.training;
      const canAccept=inTown&&st==='available'&&c.atQuestDesk(q,false,q.host);
      const canReport=inTown&&st==='ready'&&c.atQuestDesk(q,true,q.host);
      const canRoute=inTown&&st==='active'&&c.canEnter(q.dungeon);
      const questDesk=inTown&&!runtime.isVaultSession&&!canAccept&&!canReport?questVisit(c,q.id):undefined;
      return <article key={q.id} className={'chronicle-quest-card quest-card '+st}>
       <span className="eyebrow">{q.side?'支线':'主线'} · {STATUS_NAME[st]}{trackedId===q.id?' · 正在追踪':''}</span>
       <h4>{q.title}</h4>
       <p>{c.questText(q.id)}</p>
       <div className="chronicle-quest-reward">
        {q.reward.xp} 经验 · {q.reward.runes} 烬魂 · {q.reward.skillPoints} 悟点
        {q.reward.item?' · '+content.items[q.reward.item]?.name:''}
       </div>
       <div className="chronicle-quest-actions">
        {canAccept&&<button type="button" className="primary small" data-accept={q.id} onClick={()=>runtime.act(()=>c.acceptQuest(q.id,q.host),'已接取：'+q.title)}>接取委托</button>}
        {canReport&&<button type="button" className="primary small" data-report={q.id} onClick={()=>runtime.act(()=>c.reportQuest(q.id,q.host),'已交付，报酬已收入行囊。')}>交付委托</button>}
        {questDesk&&<button type="button" className="small" data-guide-quest={q.id} onClick={()=>runtime.visitFromJournal({quest:q.id})}>
          {questDesk.town===s.town?'引路':'前往'+content.towns[questDesk.town].name} · {questDesk.label.split(' · ')[0]}
        </button>}
        {canRoute&&<button type="button" className="small" data-quest-route={q.id} aria-label={'查看「'+q.title+'」的远征'} onClick={()=>runtime.openMap(q.dungeon)}>查看远征</button>}
        {(st==='active'||st==='ready')&&<button type="button" className="small" disabled={trackedId===q.id} onClick={()=>c.trackQuest(q.id)}>{trackedId===q.id?'正在追踪':'追踪委托'}</button>}
       </div>
      </article>;
     })}
    </div>
   </section>
  </>}

  {tab==='bonds'&&<>
   <div className="chronicle-blessing-banner" data-active-v7-blessing={activeV7BlessingId??undefined}>
    <strong>✦ 随身叮嘱（单槽生效）</strong>
    <span>{activeV7Blessing?`满阶叮嘱 · ${activeV7Blessing.npcName}「${activeV7Blessing.name}」：${activeV7Blessing.shortDesc}`:carried?`${carried.name}（Lv.${carried.level}）：${carried.effect}`:'尚未佩戴任何同伴叮嘱（任意人物羁绊达 Lv.2 可随身携带一句叮嘱，核心人物满阶解锁专属轻机制）'}</span>
   </div>

   <section className="chronicle-section" aria-label="核心城镇人物心结">
    <div className="chronicle-section-head">
     <h3>守火庭核心人物</h3>
     <span>五位核心人物 · 四阶心结轨迹</span>
    </div>
    <div className="chronicle-npc-grid">
     {CORE_TOWN_NPC_IDS.map(npcId=>{
      const meta=CORE_NPC_META[npcId];
      const bondDef=CORE_NPC_BONDS[npcId];
      const v7Blessing=V7_NPC_BLESSINGS[npcId];
      const word=blessing(s,'sanctuary',npcId);
      const pts=s.affinity?.[word.key]??0;
      const lv=affinityLevel(pts);
      const floor=AFFINITY_THRESHOLDS[lv-1]??0;
      const ceil=AFFINITY_THRESHOLDS[lv]??AFFINITY_THRESHOLDS[AFFINITY_THRESHOLDS.length-1];
      const maxed=lv>=AFFINITY_THRESHOLDS.length;
      const pct=maxed?100:Math.max(0,Math.min(100,((pts-floor)/Math.max(1,ceil-floor))*100));
      const stage=c.npcBondStage(npcId);
      const visit=bondVisit(s,npcId);
      const stageInfo=bondDef.stages[Math.min(3,Math.max(0,stage>0?stage-1:0))];
      const isCarried=carried?.key===word.key;
      const isV7Active=activeV7BlessingId===npcId;
      const canCarry=s.route==='town'&&!view.training&&s.town==='sanctuary'&&lv>=2&&!isCarried;
      return <article key={npcId} className="chronicle-npc-card" data-active-blessing={isCarried||isV7Active?'true':undefined} data-bond-stage={stage}>
       <CoreNpcPortrait npcId={npcId} name={meta.name}/>
       <div className="chronicle-npc-meta">
        <div className="chronicle-npc-head">
         <h4>{bondDef.name}</h4>
         <span>羁绊 Lv.{lv}{maxed?' · 挚友':''}</span>
        </div>
        <span className="chronicle-npc-role">{bondDef.title} · {bondDef.theme}</span>
        <div className="chronicle-affinity-meter" aria-hidden="true"><i style={{width:pct+'%'}}/></div>
        <div className="chronicle-bond-track">
         <span>心结 {stage}/4</span>
         <span className="chronicle-bond-pips" aria-hidden="true">
          {[1,2,3,4].map(n=><i key={n} data-lit={stage>=n?'true':undefined}/>)}
         </span>
         <span>· {stageInfo.title}</span>
        </div>
        <div className="chronicle-npc-blessing">
         <span>{visit?'回守火庭对谈「'+visit.title+'」':isV7Active?`✦ 满阶叮嘱「${v7Blessing.name}」生效中：${v7Blessing.shortDesc}`:lv>=5||stage>=4?`满阶叮嘱「${v7Blessing.name}」：${v7Blessing.shortDesc}`:isCarried?`✦ 叮嘱生效中：${word.effect}`:lv>=2?word.effect:`心结线索：${bondDef.stages[Math.min(3,stage)].hint}`}</span>
         {visit&&s.route==='town'&&!view.training&&!runtime.isVaultSession&&<button type="button" className="small" data-guide-bond={npcId} onClick={()=>runtime.visitFromJournal({bond:npcId})}>
           {s.town==='sanctuary'?'去找':'回庭找'}{meta.name.split('·').at(-1)}
         </button>}
         {canCarry&&<button type="button" className="small" data-blessing={npcId} onClick={()=>runtime.act(()=>c.carryWord(npcId),word.name+'的叮嘱已生效')}>带上叮嘱</button>}
        </div>
       </div>
      </article>;
     })}
    </div>
   </section>

   <section className="chronicle-section" aria-label="余火誓团七位同伴">
    <div className="chronicle-section-head">
     <h3>余火誓团 · 七位同伴</h3>
     {s.route==='town'&&!view.training?
      <button type="button" className="small" onClick={()=>runtime.openPanel('classes')}>切换领队与援护 →</button>:
      <span>当前援护：{s.assistJob?company[s.assistJob].name:'未指定'}</span>}
    </div>
    <div className="chronicle-company-grid">
     {pickerPaths.map(id=>{
      const member=company[id];
      const assist=partners[id];
      const comp=V7_COMPANIONS[id];
      const role=id===lead?'lead':id===s.assistJob?'assist':'camp';
      const trial=c.companionTrialStatus(id);
      const tier=c.companionTier(id);
      return <article key={id} className="chronicle-company-card" data-role={role} data-trial-status={trial} data-bond-tier={tier}>
       <img src={bust(id)} alt={member.name} loading="lazy"/>
       <div className="chronicle-company-body">
        <div className="chronicle-company-top">
         <strong>{member.name} · {roleLabel(id)}</strong>
         <span className="chronicle-company-badge">{role==='lead'?'当前领队':role==='assist'?`援护 · ${tier}阶`:`${TRIAL_LABEL[trial]??'营火休整'} · ${tier}阶`}</span>
        </div>
        <p className="chronicle-company-vow">「{member.vow}」</p>
        <span className="chronicle-company-assist">试炼「{comp.trialTitle}」· 二阶「{comp.tier2Synergy.name}」· 合誓「{comp.tier3DualOath.name}」（{assist.name}）</span>
       </div>
      </article>;
     })}
    </div>
   </section>
  </>}

  {tab==='codex'&&<div className="lore-content">
   <section className="chronicle-compass" aria-label="誓约立场罗盘">
    <div className="chronicle-compass-labels">
     <b>立场罗盘：{stance.label}</b>
     <span>{s.defeated.length>=5?'✦ 已激活终章立场祝福':'击败 5 位执誓者后激活终章立场祝福'}</span>
    </div>
    <div className="chronicle-compass-bar" aria-hidden="true">
     <i className="chronicle-compass-needle" style={{left:compassPct+'%'}}/>
    </div>
    <div className="chronicle-compass-poles">
     <span className="pole-mercy">守火之仁 · {stance.mercy}</span>
     <span className="pole-sever">断环之决 · {stance.sever}</span>
    </div>
    {worldRecap.length>0&&<div className="chronicle-world-notes">
     {worldRecap.map(line=><div key={line}>{line}</div>)}
    </div>}
   </section>

   {s.lore.length>0&&<section className="chronicle-section" aria-label="旅途回响">
    <div className="chronicle-section-head">
     <h3>旅途回响</h3>
     <span>已收录 {s.lore.length} 处</span>
    </div>
    <div className="chronicle-echo-list">
     {s.lore.map((text,idx)=><p key={idx} className="chronicle-echo-item">「{text}」</p>)}
    </div>
   </section>}

   <section className="chronicle-section" aria-label="区域编年史">
    <div className="chronicle-section-head">
     <h3>无王编年史</h3>
     <span>六域旧证</span>
    </div>
    {content.chronicles.map(ch=>{
     const locked=!!ch.requiresBoss&&!s.defeated.includes(ch.requiresBoss);
     const choice=s.flags['chronicle_'+ch.id];
     return <article key={ch.id} className="chronicle-entry chronicle">
      <span className="eyebrow">{content.regions[ch.region]?.name} · {locked?'未抵达':'旅途片段'}</span>
      <h4>{ch.title}</h4>
      {locked?<p>前路还有尚未归来的消息。</p>:<>
       {ch.lines.map((l,i)=><p key={i}><b>{l.speaker}</b>{l.text}</p>)}
       {choice?<p className="reply">{ch.choices.find(v=>v.id===choice)?.answer}</p>:
        <div className="chronicle-legacy-choices story-choices">
         {ch.choices.map(v=><button key={v.id} type="button" onClick={()=>runtime.act(()=>c.resolveChronicle(ch.id,v.id))}>{v.label}</button>)}
        </div>}
       <small className="chronicle-codex-note">{ch.codex}</small>
      </>}
     </article>;
    })}
   </section>

   <section className="chronicle-section" aria-label="六位执誓者图鉴">
    <div className="chronicle-section-head">
     <h3>执誓者图鉴</h3>
     <span>六幕执念与破局要点</span>
    </div>
    <div className="chronicle-bestiary-grid bestiary">
     {Object.values(content.bosses).map(b=>{
      const defeated=s.defeated.includes(b.id);
      return <article key={b.id} className="chronicle-boss-card">
       <BossArtFrame bossId={b.id} name={b.name}/>
       <div className="chronicle-boss-body">
        <div className="chronicle-boss-head">
         <h4>{b.name}</h4>
         <span data-defeated={defeated?'true':undefined}>{defeated?'✦ 已解放':'◇ 尚未击败'}</span>
        </div>
        <p>{b.lore||b.description||b.intro}</p>
        <small className="chronicle-boss-counter">破局：{b.counter}</small>
       </div>
      </article>;
     })}
    </div>
   </section>
  </div>}
 </div>;
}
