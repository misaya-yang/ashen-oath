import {TowerMap} from './Tower';
import {openWatch,towerFloor} from '../data/tower';
import {HuntPicker} from './Hunt';
import type {Hunt} from '../data/hunts';
import {MapOrder} from './Homecoming';
import {delveDifficulty,VAULT_ID} from '../data/delves';
import {useState} from 'react';
import {content} from '../data/content';
import {DELVE_BALANCE,DELVE_MODES,getDailyDelve,type DelveMode,type DelveRecords} from '../data/delves';
import {runtime} from '../game/Runtime';
import type {Difficulty} from '../shared/types';
import {asset} from './components';
import {VAULT_PRESETS} from '../data/vaultEnemies';
import {DELVE_MODIFIERS,ENDLESS_MILESTONES} from '../data/endgame';
import {PROFESSIONS} from '../data/professions';
import {vaultClearTime} from './VaultClearSheet';

const modes=Object.keys(DELVE_MODES) as DelveMode[];
const headlines={tower:'五十层旧誓，十盏归灯',dungeon:'暮灯尽头，守墓者静候',endless:'一层又一层，直到余火熄灭',daily:'星轨重合，今夜再赴旧约',bossrush:'六执誓者 · 终局连战'};

const roomTypes={combat:'遭遇',elite:'精英',treasure:'烛匣',event:'祭坛',boss:'首领'} as const;
const modeBrief={tower:'每段第二层，灯火分岔。借火，疗愈伤势。执火，令余敌更强，换取守灯人的神话遗物。',dungeon:'七间房里，三次择福。清房后点燃余火柱，击败双煞必得史诗或神话。',endless:'先杀哪一个，决定下一波能借到哪一招。第 5/10/15/20/30 波领里程碑大奖。',daily:'先看今日路线，再选打法。同一个日期，可以反复挑战自己的纪录。',bossrush:'连续迎战全部六位执誓者！终局专属高难试炼，证明你的构筑。'};

export function DelveMap({difficulty,setDifficulty,records,native=false}:{
 difficulty:Difficulty;setDifficulty:(value:Difficulty)=>void;records?:DelveRecords;native?:boolean;
}){
 const [hunt,setHunt]=useState<Hunt>();
 const [mode,setMode]=useState<DelveMode>('dungeon');
 const c=runtime.campaign,mods=c?.state.delveModifiers??[],rushOpen=c?.canEnterBossRush()??false;
 const daily=getDailyDelve(),today=records?.daily?.date===daily.date?records.daily:undefined;
 const state=c?.state,career=state&&(state.profession??state.classId);
 const open=state?openWatch(state):0;
 const [band,setBand]=useState(open||1);
 const tier=mode==='dungeon'&&difficulty!=='explore'?hunt?.tier:undefined;
 const record=career?(tier?state?.huntRecords?.[tier]:state?.vaultClearRecords)?.[career]?.[difficulty]?.best:undefined;
 const veteran=state?.profession?PROFESSIONS[state.profession].name:state?content.classes[state.classId].name:'';
 const earned=state?.endlessMilestones??[];
 const nextMilestone=ENDLESS_MILESTONES.find(goal=>!earned.includes(goal.wave));
 return <div className="world-layout delve-map">
  <div className="delve-menu">
    <div className="delve-art" style={{backgroundImage:'linear-gradient(0deg,#090f19fa 0%,#090f19cb 24%,transparent 64%),url('+asset('vault/ui/'+(mode==='bossrush'?'dungeon':mode==='tower'?'endless':mode)+'.webp')+')'}}>
      <span className="eyebrow">地窟远征　 /　{DELVE_MODES[mode].name}</span>
      <h2>{headlines[mode]}</h2>
      <p>{modeBrief[mode]}</p>
    </div>
    <nav aria-label="地窟模式">{modes.map((id,i)=>{
      const entry=DELVE_MODES[id];
      return <button key={id} className={id===mode?'selected':''} data-mode={id}
        aria-pressed={id===mode} onClick={()=>setMode(id)}>
        <i aria-hidden="true">{['Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ'][i]}</i><b>{entry.name}</b><p>{entry.description}</p>
        <small>{id==='tower'?(open?'可从第 '+towerFloor(open)+' 层出发':'通关地窟或到 20 级开启'):id==='bossrush'?(rushOpen?'已解锁':'击败六位执誓者后开启'):id==='daily'?daily.date:id==='endless'?'最高纪录　'+(records?.endlessBest??0)+' 波':'七间房　·　三位守墓者轮值'}</small>
      </button>;
    })}</nav>
  </div>
  <aside className="dungeon-detail">
   <div className="dungeon-scroll">
    <div className="delve-spoils" aria-hidden="true">
     <img src={asset('reliquary/weapon.webp')} alt=""/><img src={asset('reliquary/coat.webp')} alt=""/><img src={asset('reliquary/charm.webp')} alt=""/>
    </div>
    <span className="eyebrow">远征准备</span><h2>{DELVE_MODES[mode].name}</h2>
    {mode==='dungeon'&&difficulty==='explore'&&<p className="hunt-picker">通关后，可切到标准或挑战难度签猎契、追索套装。</p>}
    {mode==='dungeon'&&state&&difficulty!=='explore'&&<HuntPicker difficulty={difficulty} state={state} choice={hunt} onChange={setHunt}/>}
    {mode==='tower'&&state?<TowerMap state={state} band={band} select={setBand}/>:mode==='daily'?<>
      <p><b>今日守墓者　{VAULT_PRESETS.bosses[daily.boss].name}</b></p>
      <p aria-label="今日路线">{daily.layout.map(kind=>roomTypes[kind]).join(' › ')}</p>
      {daily.affixes.map(a=><p key={a.id}><b>{a.name}</b>　{a.description}</p>)}
      <div className="mission-note"><small>本地纪录 · 只计通关</small><b>{today?today.score+' 分 · '+Math.round(today.seconds)+' 秒':'今日尚未通关'}</b><p>每击倒一名非援兵 +{DELVE_BALANCE.dailyScore.kills}，最高连击每段 +{DELVE_BALANCE.dailyScore.combo}；每秒 −{DELVE_BALANCE.dailyScore.secondPenalty}，每点受伤 −{DELVE_BALANCE.dailyScore.damagePenalty}。</p></div>
    </>:mode==='bossrush'?<>
      <p>依次迎战赫尔、伊瑟尔、潮孀、霜骸王、噬日狮与无环之影。每场掉落遗物与核心。六场击杀共 1440 烬魂，后续对手出招更重。</p>
      {!rushOpen&&<p style={{color:'#fca5a5',fontSize:12}}>尚未解锁：需先击败全部 6 位主线执誓者（当前 {c?.state.defeated.length??0}/6）。</p>}
    </>:mode==='endless'?<>
      <p>第 3、6、9… 波遇精英，第 5、10、15… 波由首领镇守。清场后可深入，或从暂停菜单撤离。撤离保留已获物品。</p>
      <div className="mission-note"><small>下一站</small><b>{nextMilestone?nextMilestone.label:'里程碑全部领过 · 继续挑战个人最高波次'}</b></div>
      <div className="mission-note"><small>里程碑奖励（首次抵达领取）</small>{ENDLESS_MILESTONES.map(m=><div key={m.wave} style={{fontSize:11,color:(c?.state.endlessMilestones?.includes(m.wave))?'#4ade80':'#cbd5e1'}}>{(c?.state.endlessMilestones?.includes(m.wave))?'✓ ':'○ '}{m.label}</div>)}</div>
      <div className="mission-note"><small>可选目标 · 精英夺契</small><b>先单独斩杀，或独留到最后</b><p>认准头顶带两条金字词缀的精英。先斩优先借「陨星」，留后优先借「寒径」，仅在下一波生效；已拥有则换一招。没夺到也能进下一波。</p></div>
    </>:<>
      <p>第 1、3、5 房清场后三选一，赐福能组合并持续到本趟结束。第 7 房迎战守墓者。首次通关后，钟盾、双潮、熔角会交换站位顺序。</p>
      <div className="mission-note delve-bests" data-departure-record={record?'recorded':'new'}>
       <small>个人纪录{tier?' · 深度 '+tier:''} · {veteran} · {content.difficulties[difficulty].name}</small>
       {record?<dl aria-label="当前职业与难度的最佳纪录">
        <div><dt>最快</dt><dd>{vaultClearTime(record.tenths)}</dd></div>
        <div><dt>连击</dt><dd>{record.combo}</dd></div>
        <div><dt>最少受伤</dt><dd>{record.damage}</dd></div>
       </dl>:<p>{tier?'这个深度尚未通关。':'这个职业和难度尚未通关。'}完成七间房后记录用时、最高连击与最少受伤。</p>}
      </div>
      <div className="mission-note"><small>地窟遗物</small><b>两件激活 · 四件强化</b><p>靠近烛匣或祭坛{native?'点「交互」':'按交互键'}。回城后可以穿戴和强化遗物。</p></div>
    </>}
    {c&&<MapOrder s={c.state} dungeon={VAULT_ID} mode={mode}/>}
    <div className="mission-note" style={{marginTop:8}}>
     <small>秘境增幅印记（最多选 3 枚 · 当前 {mods.length}/3）</small>
     <div className="delve-modifiers">{DELVE_MODIFIERS.map(m=>{
      const on=mods.includes(m.id);
      return <label key={m.id} data-checked={on||undefined}>
       <input type="checkbox" checked={on} disabled={!on&&mods.length>=3} onChange={()=>{c?.toggleDelveModifier(m.id);runtime.publish();}}/>
       <span><b>{m.name}</b> · {m.summary}</span>
      </label>;
     })}</div>
    </div>
   </div>
   <div className="dungeon-actions">
    <label className="field-label" htmlFor="delve-difficulty">远征难度{mode==='daily'?' · 每日固定':''}</label>
    <select id="delve-difficulty" disabled={mode==='daily'} value={delveDifficulty(mode,difficulty)}
      onChange={e=>setDifficulty(e.target.value as Difficulty)}>{Object.entries(content.difficulties).map(([id,v])=>
      <option key={id} value={id} disabled={mode==='tower'&&id==='explore'}>{v.name}</option>)}</select>
    <button type="button" className="primary embark" id="enterDelve" disabled={mode==='bossrush'&&!rushOpen||mode==='tower'&&!open} onClick={()=>runtime.enterDelve(mode,difficulty,mode==='dungeon'&&difficulty!=='explore'?hunt:undefined,band)}>
      {mode==='tower'&&open?'前往第 '+towerFloor(band)+' 层':hunt&&mode==='dungeon'&&difficulty!=='explore'?'签契 · 深度 '+hunt.tier:'踏入 '+DELVE_MODES[mode].name} <span>→</span>
    </button>
   </div>
  </aside>
 </div>;
}
