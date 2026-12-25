import type {Crossing,CrossingSlug} from '../data/crossings';
import {GEAR_SETS,GEAR_SLOTS,GEAR_SLOT_CONFIG,GEAR_STAT_LABELS,type GearSlot} from '../data/gearConfig';
import {forgeCost,hasForgeMark} from '../domain/crossingForge';
import {quarryLines} from '../domain/quarry';
import {freeLootSpace} from '../domain/gear';
import type {CampaignState} from '../domain/types';
import type {Difficulty} from '../shared/types';
import {gearArt} from './armamentArt';

const emblems:Record<CrossingSlug,string>={
 comb:'M12 2 21 7v10l-9 5-9-5V7zM12 7l4 2.5v5L12 17l-4-2.5v-5zM3 7l5 2.5M16 9.5 21 7M12 17v5',
 pendulum:'M3 12a9 9 0 1 1 18 0M3 12h3m12 0h3M12 3v3M7 7l8 9m1-7-4 3m3 4 4 1-1 4-4-1z',
 keel:'M3 14q9 4 18-1l-4 6H7zM12 16V2l7 8-7 2M9 5 4 11l5 1zM4 22q4-3 8-1t8 0',
 whiteout:'M4 20l3-11-3-1V3l5 3 3-4 3 4 5-3v5l-3 1 3 11-8 2zM7 9h10M10 21v-5q2-4 4 0v5',
 sluice:'M2 18h7V7l3-5 3 5v11h7M2 8l4 3v4m16-7-4 3v4M5 22l7-3 7 3M9 9h6',
 masque:'M4 4q8 5 16 0v9q-2 6-8 9-6-3-8-9zM7 10l3 2-3 1m10-3-3 2 3 1m-7 3q2 2 4 0M12 2v3',
};
export function FurnaceSigil({site}:{site:Crossing}){
 return <svg className="furnace-sigil" aria-hidden="true" viewBox="0 0 24 24">
  <path d={emblems[site.slug]}/>
 </svg>;
}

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

export function CrossingBrief({site,state,difficulty,owned}:{
 site:Crossing;state:CampaignState;difficulty:Difficulty;owned:Set<GearSlot>;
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
  <p>{site.objective}</p>
  {!explore&&state.clears[site.id]>0&&<p className="mission-note">追令 · 入口{state.clears[site.id]%2?'先斩、岔路末斩':'末斩、岔路先斩'}标记精英，只计首波原守军。达成一令通关加赠 2 铭尘，双令再得 1 核心。</p>}
  <div className="forge-turn">
   <small>{fork?.name} · 两路择一<span>上路 {crossingRoomCount(site,'road')} 间 · 下路 {crossingRoomCount(site,'risk')} 间</span></small>
   <div><b>上路 · {site.roadLabel}</b><span>{owned.size<GEAR_SLOTS.length?'优先补缺':'随机部位'}</span></div>
   <p>{site.roadText}</p>
   <div><b>下路 · {site.riskLabel}</b><span>锁定{slot}{difficulty==='challenge'&&((state.huntSeals??0)<99999?' · 猎印 +1':' · 猎印已满')}</span></div>
   <p>{site.riskText}</p>
  </div>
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
