import {Suspense,lazy,type CSSProperties} from 'react';
import {armies,nightHunts,huntGate,nightCommand,nightRole,preferNight,type NightHunt} from '../data/nightHunts';
import {computeVowHeat} from '../data/v7Endgame';
import {GEAR_SETS,GEAR_SLOT_CONFIG} from '../data/gearConfig';
import {content} from '../data/content';
import {marshalEdict} from '../game/ai/nightMarshals';
import {nightOfficer} from '../game/ai/nightOfficers';
import {nightCounter} from '../game/ai/nightChief';
import {legionPosts,lordPainting,nightReport} from '../data/nightLegends';
import {patrolBrief} from '../data/nightPatrol';
import {townResidentName} from '../data/districtDesks';
import {runtime} from '../game/Runtime';
import type {Difficulty} from '../shared/types';
import './night-board.css';

const AshenVowsPanel=lazy(()=>import('./AshenVowsPanel'));

// Eight seals correspond to movement, crossing, parry, breaking, landing,
// restraint, feint and pursuit. The same seal follows its officer across armies.
const seals=[
 'M6 3v26m8-26v9m0 8v9m8-26v26M2 16h28m-5-5 5 5-5 5',
 'M6 29V4l11 4-11 4m20-8v25l-12-4 12-4M9 20l14-8',
 'M3 10l13 6L3 22M26 3l-8 13 8 13m-7-18-7-7m7 17-7 7',
 'M14 9l6-6 9 9-6 6m-5 5-6 6-9-9 6-6m8-4-5 5 8 2-6 6',
 'M3 23q4-32 13-9t13-5M4 28h24M15 3l-3 5 5 1',
 'M16 2C14 14 3 13 6 23c3 9 20 9 20-5l-5-8-1 8zM16 16l4 8-4 4-4-4z',
 'M14 4l12 9-12 9 1-6H4l10-5zM28 21q-6 9-20 6l5-5',
 'M16 2l10 14-10 14L6 16zM16 10l4 6-4 6-4-6zM7 8l-5 8 5 8m18-16 5 8-5 8'
];
export function NightBoard({site,choose,difficulty,setDifficulty}:{site:NightHunt;choose:(id:string)=>void;
  difficulty:Difficulty;setDifficulty:(d:Difficulty)=>void}){
 const c=runtime.campaign!,s=c.state,army=armies[site.army],region=content.regions[site.region];
 const group=legionPosts[site.army],open=c.canEnter(site.id);
 const done=!!s.clears[site.id],command=nightCommand(site.army),bounties=group.filter(h=>nightRole(h)==='bounty');
 const tally=(posts:readonly NightHunt[])=>posts.filter(h=>s.clears[h.id]>0).length;
 const roleName={captain:'核心领队',marshal:'军主',bounty:'自选悬赏'};
 const gate=huntGate(site,s)||'接通'+content.towns[site.town].name+'的驿路';
 const sigil=(rank:number)=><svg aria-hidden="true" viewBox="0 0 32 32"><path d={seals[rank]}/></svg>;
 const target=(h:NightHunt)=>{
  const role=nightRole(h),status=s.clears[h.id]?'已破':c.canEnter(h.id)?'可出征':'未开放';
  return <button type="button" key={h.id} data-dungeon={h.id} data-night-role={role}
    data-availability={status} aria-pressed={h.id===site.id} onClick={()=>choose(h.id)}>
    {sigil(h.rank)}<span>{h.captain}<small>{role==='bounty'?status:roleName[role]+' · '+status}</small></span>
   </button>;
 };
 const {lord,story,clue,returned}=nightReport(site.army,s),captain=site.rank===7;
 const patrol=patrolBrief(site.army);
 const contact=townResidentName(site.town,story.host);
 const opening=nightOfficer(site)??marshalEdict(site.army);
 const counter=nightCounter(site.rank,site.army);
 const heat=computeVowHeat(s.ashenVows);
 return <div className="night-board" role="tabpanel" id="expedition-night" aria-labelledby="showNight" style={{'--war':army.ink} as CSSProperties}>
  <nav className="night-armies" aria-label="敌军">
   {armies.map((f,i)=>{
    const posts=legionPosts[i],progress=nightReport(i,s);
    return <button key={f.key} data-army={i} style={{'--war':f.ink} as CSSProperties} aria-pressed={i===site.army} onClick={()=>{
     choose((i===site.army?posts[7]:preferNight(posts.filter(h=>c.canEnter(h.id)&&!s.clears[h.id]))??posts[7]).id);
    }}>
     <img src={lordPainting(i)} alt={progress.lord.captain}/>
     <span>{f.name}<small>{progress.returned?'已斩首':'核心 '+tally(nightCommand(i))+'/2'}</small></span>
    </button>;
   })}
  </nav>
  <div className="night-land">
   <img className="night-vista" src={region.background} alt=""/>
   <div className="night-hero">
    {captain?<img key={site.army} className="night-lord" src={lordPainting(site.army)} alt={lord.captain}/>:
     <div className="night-lord night-officer" aria-hidden="true"><span style={{backgroundImage:'url(assets/armies/officer-'+site.army+site.rank+'.webp)'}}/></div>}
    <header>
     <span>{region.name} · {army.name}　核心 {tally(nightHunts.filter(h=>nightRole(h)==='captain'))}/12 · 军主 {tally(nightHunts.filter(h=>h.rank===7))}/6</span>
     <h2>{site.captain}</h2>
     {!captain&&<button className="night-summons" type="button"
      title={(returned?'回看':'追查')+'「'+story.title+'」'} onClick={()=>choose(lord.id)}>
      追查军主 · {lord.captain} <i aria-hidden="true">›</i>
     </button>}
     <p>{captain?army.story:site.captain+site.crime+'。'}</p>
     <p className="night-witness"><strong>{contact} · {returned?'归来':'线索'}</strong>“{clue}”</p>
    </header>
   </div>
   <div className="night-route-picker">
    <p data-night-progress>本团追击线 <strong>{tally(command)}/2 核心</strong><span>击破两名领队，即可讨伐军主</span></p>
    <nav className="night-command-posts" aria-label="核心领队与军主">{[...command,lord].map(target)}</nav>
    <details key={site.army+'-'+(nightRole(site)==='bounty')} className="night-bounties" open={nightRole(site)==='bounty'||undefined}>
     <summary>自选悬赏 · {tally(bounties)}/5 <small>不影响追击军主</small></summary>
     <nav aria-label="可选悬赏">{bounties.map(target)}</nav>
    </details>
   </div>
  </div>
  <aside className="night-orders" aria-label="讨伐详情">
   <div className="night-scroll" key={site.id} tabIndex={0}>
    <div className="night-rank">{roleName[nightRole(site)]}　/　{site.name} · {site.rooms.length} 间<span>Lv.{site.level}</span></div>
    <h2 aria-live="polite">{captain?story.title:site.name}</h2>
    <p>{captain?story.past:army.story}</p>
    <section className="night-tell">{sigil(site.rank)}<div><small>{opening.name} · 起手</small><b>{opening.hint}</b>
     <small>二阶段 · 破阵时机</small><b>{counter}</b></div></section>
    <p className="night-unit">
     <span className="night-lead" aria-hidden="true" style={{backgroundImage:'url(assets/armies/lead-'+site.army+'.webp)'}}/>
     <strong>{patrol.lead} · {patrol.wing}</strong>{patrol.cross}。{patrol.counter}。{site.deep&&<>拔旗可{patrol.flag}。</>}</p>
    <details className="v7-vows-drawer" open={heat>0||undefined}>
     <summary data-vows-toggle>余烬誓约 · 复调军主（烬度 {heat}/20）</summary>
     <Suspense fallback={<p style={{fontSize:12,color:'#b8aa96'}}>正在载入余烬誓约…</p>}>
      <AshenVowsPanel compact/>
     </Suspense>
    </details>
   </div>
   <div className="night-send">
    <div className="night-prizes">
     <strong>{GEAR_SETS[site.set].name}套装 · {site.deep?'拔旗锁定'+GEAR_SLOT_CONFIG[site.preferred!].label:'优先补缺'}</strong>
     <span>{done?'首胜已领':'首胜猎印 × '+(captain?3:1)}</span>
    </div>
    <small>{captain?'挑战通关至少获得一件史诗。':site.deep?'挑战难度拔旗通关，保底史诗。':'首胜猎印可用于工坊精炼。'}</small>
    <div className="night-go">
     <select id="difficulty" aria-label="远征难度" value={difficulty} onChange={e=>setDifficulty(e.target.value as Difficulty)}>
      {Object.entries(content.difficulties).map(([id,v])=><option key={id} value={id}>{v.name}</option>)}
     </select>
     <button id="enterDungeon" disabled={!open} className="primary embark" onClick={()=>runtime.enterDungeon(site.id,difficulty)}>
      {open?'讨伐 · '+site.captain:gate}
     </button>
    </div>
   </div>
  </aside>
 </div>;
}
