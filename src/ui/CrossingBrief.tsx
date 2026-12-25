import {crossings,type Crossing,type CrossingSlug} from '../data/crossings';
import {FORGE_TRIAL_HEAT,forgeTrial} from '../data/crossingHeat';
import {computeVowHeat} from '../data/v7Endgame';
import {activeSoul,forgeSouls,soulCap,soulCost,soulPlan,soulSand,soulYield} from '../domain/forgeSoul';
import {GEAR_SETS,GEAR_SLOTS,GEAR_SLOT_CONFIG,GEAR_STAT_LABELS,type GearSlot} from '../data/gearConfig';
import {forgeCost,hasForgeMark} from '../domain/crossingForge';
import {quarryLines} from '../domain/quarry';
import {freeLootSpace} from '../domain/gear';
import type {CampaignState} from '../domain/types';
import type {Difficulty} from '../shared/types';
import {gearArt} from './armamentArt';
import {FurnaceSigil} from './FurnaceSigil';
import './crossing-brief.css';
export {FurnaceSigil} from './FurnaceSigil';

// Some forks rejoin at the next room, others keep two separate paths for
// another encounter. Show how many rooms each decision actually visits.
function crossingRoomCount(site:Crossing,branch:'road'|'risk'){
 const seen=new Set<string>();
 let room=site.rooms.at(0);
 while(room&&!seen.has(room.key)){
  seen.add(room.key);
  const next:string|undefined=room.exits.includes(branch)?branch:room.exits[0];
  room=site.rooms.find(r=>r.key===next);
 }
 return seen.size;
}

const soulMoves:Record<CrossingSlug,string>={
 comb:'普攻末击 · 三针穿阵',pendulum:'招架追击 · 延时穿防',keel:'蓄满命中 · 拢敌震击',
 whiteout:'精准闪避 · 滑步霜刺',sluice:'空袭落地 · 震起小怪',masque:'主动技 · 背后斩返',
};

function soulForecast(have:number,cleared:boolean,difficulty:Difficulty){
 if(have>=soulCap)return '魂砂已满，先回城再锻';
 const standard=soulYield('standard',have),challenge=soulYield('challenge',have);
 const bonus=soulYield('challenge',have,true)-challenge;
 if(!cleared||difficulty==='explore')return (cleared?'探索不获魂砂':'首通后再战')+' · 标准 +'+standard+'，挑战 +'+challenge;
 if(difficulty==='standard')return '本趟通关 +'+standard+' · 挑战最多 +'+(challenge+bonus);
 return '本趟通关 +'+challenge+(bonus?' · 破二阶仪式或双令再 +'+bonus:' · 达到储存上限');
}

function sandCount(n:number){
 return n>soulCost.sand?n+' 份 · 需 '+soulCost.sand:n+' / '+soulCost.sand;
}

function soulNeed(state:CampaignState,site:Crossing){
 const sand=soulSand(state,site.slug),m=state.gear?.materials;
 const missing=[
  ['魂砂',soulCost.sand-sand],['核心',soulCost.cores-(m?.cores??0)],
  ['铭尘',soulCost.dust-(m?.dust??0)],['烬魂',soulCost.runes-state.runes],
 ] as const;
 const need=missing.filter(([,n])=>n>0).map(([k,n])=>k+' '+n);
 if(need.length)return '还差 '+need.join(' · ');
 return state.gear?.items.some(it=>soulPlan(state,it.id,site.slug))?'材料已齐 · 回城可锻':'材料已齐 · 还需可再锻的遗物';
}

interface SoulChoice {
 site:Crossing;state:CampaignState;difficulty:Difficulty;
 canVisit:(id:string)=>boolean;
 preview:(id:string)=>void;
}

function SoulTrail({site,state,difficulty,canVisit,preview}:SoulChoice){
 const here=site.slug,soul=forgeSouls[here],sand=soulSand(state,here),worn=activeSoul(state);
 return <div className="soul-trail" data-soul-trail={here}>
  <details onToggle={e=>{
   const book=e.currentTarget;
   const scroll=book.closest<HTMLElement>('.atlas-scroll');
   if(!scroll)return;
   if(!book.open){scroll.scrollTop=0;return;}
   const top=scroll.getBoundingClientRect().top;
   if(book.getBoundingClientRect().bottom>top+scroll.clientHeight)scroll.scrollTop+=book.getBoundingClientRect().top-top;
  }}>
   <summary data-soul-compare aria-label={'六地炉魂 · '+soul.name+' · 本地魂砂 '+sand}>
    <strong>{soul.name}</strong>
    <span className="soul-count">魂砂 {sandCount(sand)}</span>
    <span>六地炉魂</span>
   </summary>
   <nav aria-label="按炉魂预览其他远征">
    {crossings.filter(s=>s.slug!==here).map(dest=>{
      const n=soulSand(state,dest.slug),available=canVisit(dest.id);
      return <button type="button" key={dest.slug} data-soul-target={dest.slug} data-available={available}
        onClick={()=>preview(dest.id)}>
       <FurnaceSigil site={dest}/>
       <span><strong>{forgeSouls[dest.slug].name}</strong>　{dest.name}
        <small>{soulMoves[dest.slug]}</small></span>
       <span>{sandCount(n)}<small>{!available?'未开放':worn===dest.slug?'生效中':'查看 →'}</small></span>
      </button>;
    })}
   </nav>
   <small>每地魂砂最多存 {soulCap} 份。再锻消耗当地魂砂 {soulCost.sand}、核心 {soulCost.cores}、铭尘 {soulCost.dust} 和烬魂 {soulCost.runes}。回城在「炉魂再锻」选一件未锁定的非署名史诗或神话。</small>
  </details>
  <div className="soul-steps" aria-hidden="true">
   {Array.from({length:soulCost.sand},(_,i)=><i key={i} data-lit={i<sand}/>)}
  </div>
  <p>{worn===here&&<b>生效中 · </b>}{soul.hint}</p>
  <div className="soul-journey">
   <small>{soulNeed(state,site)}</small>
   <small>{soulForecast(sand,state.clears[site.id]>0,difficulty)}</small>
  </div>
 </div>;
}

const pressure={
 ...forgeTrial,
 whiteout:{name:'冰下飞羽',answer:'冰面会碎两次，先换线，再躲箭羽。'},
 sluice:{name:'烧尽钱纹',answer:'跃过熔金火路，别落在下一枚钱印上。'},
 masque:{name:'穿镜夺影',answer:'横移切断倒影，留一次闪避躲反身刺。'},
};

function HeatWarning({slug,heat}:{slug:CrossingSlug;heat:number}){
 if(heat<FORGE_TRIAL_HEAT)return null;
 const extra=slug in forgeTrial;
 const tell=pressure[slug];
 return <div className="forge-heat" data-heat-warning={slug}>
  <strong>{heat} 烬 · {extra?'加招':'提防'}「{tell.name}」</strong>
  <span>{tell.answer}{extra?(slug==='keel'?'，留意回潮。':'，连失两拍后避开封路重击。'):''}</span>
 </div>;
}

export function CrossingBrief({site,state,difficulty,owned,canVisit,preview}:SoulChoice&{
 owned:Set<GearSlot>;
}){
 const held=hasForgeMark(state,site.id);
 const set=GEAR_SETS[site.set],slot=GEAR_SLOT_CONFIG[site.preferred].label,explore=difficulty==='explore';
 const fork=site.rooms.find(room=>room.exits.includes('road')&&room.exits.includes('risk'));
 return <div className="forge-brief" data-forge-brief={site.id}>
  <div className="forge-quarry" aria-live="polite">
   <FurnaceSigil site={site}/>
   <div><b>{set.name}套装 · {explore?'稀有':'史诗'}以上 × 1</b>
    <small>{explore?'探索不获炉印 · 标准以上可点亮':held?'持印再战 · 挑战胜利可用炉心余温':'通关点亮本地炉印'}{difficulty==='standard'?' · 挑战下路另得猎印':''}</small>
   </div>
  </div>
  {freeLootSpace(state.gear)<=0&&<p className="atlas-gate">行囊与溢出箱已满，额外遗物会自动分解。</p>}
  {difficulty==='challenge'&&<HeatWarning slug={site.slug} heat={computeVowHeat(state.ashenVows)}/>}
  <SoulTrail site={site} state={state} difficulty={difficulty} canVisit={canVisit} preview={preview}/>
  <div className="forge-turn">
   <small>{fork?.name} · 两路择一<span>上路 {crossingRoomCount(site,'road')} 间 · 下路 {crossingRoomCount(site,'risk')} 间</span></small>
   <div><b>上路 · {site.roadLabel}</b><span>{owned.size<GEAR_SLOTS.length?'优先补缺':'随机部位'}</span></div>
   <p>{site.roadText}</p>
   <div><b>下路 · {site.riskLabel}</b><span>锁定{slot}{difficulty==='challenge'&&((state.huntSeals??0)<99999?' · 猎印 +1':' · 猎印已满')}</span></div>
   <p>{site.riskText}</p>
  </div>
  {!explore&&state.clears[site.id]>0&&<p className="forge-orders">追令 · 入口{state.clears[site.id]%2?'先斩、岔路末斩':'末斩、岔路先斩'}标记精英，只计首波原守军。达成一令通关加赠 2 铭尘，双令再得 1 核心。</p>}
  <p>{site.objective}</p>
  <div className="forge-track">
   <b>{set.name} · 史诗以上 {owned.size} / {GEAR_SLOTS.length}</b>
   <ul>{GEAR_SLOTS.map(key=><li key={key} data-owned={owned.has(key)}>
    <img src={gearArt(key,state.profession??state.classId)} alt="" width="34" height="34"/>
    {GEAR_SLOT_CONFIG[key].label}{owned.has(key)?' ✓':' 缺'}
   </li>)}</ul>
   <p>四件 · {set.trait4}</p>
  </div>
  <div className="mission-note">
   <p>持印重刷挑战 · 按守将掉落部位，给史诗或神话淬胚，或刻入{quarryLines[site.slug].map(k=>GEAR_STAT_LABELS[k]).join('、')}之一。追令提升余温，破解仪式可补一档。</p>
   {difficulty==='challenge'&&state.clears[site.id]>0&&<p>守将受压会反击。被反击或余印击伤，4 秒内无法吸血，仍可饮药。</p>}
   <small>全图 {site.rooms.length} 间 · 换一条路，可见另一段结局</small>
   <p>回城打开「套装与精炼」的三印转套。以{set.name}为主印，另选两地炉印，可将史诗或神话遗物转为{set.name}套装，保留部位、强化和词条。</p>
   <small>另需铭尘 {forgeCost.dust} · 余烬核心 {forgeCost.cores} · 烬魂 {forgeCost.runes}</small>
  </div>
  <p>{site.hook}</p>
 </div>;
}
