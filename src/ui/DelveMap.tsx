import {useState} from 'react';
import {content} from '../data/content';
import {DELVE_MODES,getDailyDelve,type DelveMode,type DelveRecords} from '../data/delves';
import {runtime} from '../game/Runtime';
import type {Difficulty} from '../shared/types';
import {asset} from './components';

const modes=Object.keys(DELVE_MODES) as DelveMode[];
const headlines={dungeon:'暮灯尽头，守墓者静候',endless:'一层又一层，直到余火熄灭',daily:'星轨重合，今夜再赴旧约'};

export function DelveMap({difficulty,setDifficulty,records}:{
 difficulty:Difficulty;setDifficulty:(value:Difficulty)=>void;records?:DelveRecords;
}){
 const [mode,setMode]=useState<DelveMode>('dungeon');
 const daily=getDailyDelve(),today=records?.daily?.date===daily.date?records.daily:undefined;
 return <div className="world-layout delve-map">
  <div className="delve-menu">
    <div className="delve-art" style={{backgroundImage:'linear-gradient(0deg,#090f19fa 0%,#090f19cb 24%,transparent 64%),url('+asset('vault/ui/'+mode+'.webp')+')'}}>
      <span className="eyebrow">地窟远征　 /　{DELVE_MODES[mode].name}</span>
      <h2>{headlines[mode]}</h2>
      <p>击败精英和首领，收集遗物。回城后打开行囊，穿戴套装或强化至 +10。</p>
    </div>
    <nav aria-label="地窟模式">{modes.map(id=>{
      const entry=DELVE_MODES[id];
      return <button key={id} className={id===mode?'selected':''} data-mode={id}
        aria-pressed={id===mode} onClick={()=>setMode(id)}>
        <b>{entry.name}</b><p>{entry.description}</p>
        <small>{id==='daily'?daily.date:id==='endless'?'最高纪录　'+(records?.endlessBest??0)+' 波':'七间房　·　三位守墓者轮值'}</small>
      </button>;
    })}</nav>
  </div>
  <aside className="dungeon-detail">
   <div className="dungeon-scroll">
    <div className="delve-spoils" aria-hidden="true">
     <img src={asset('reliquary/weapon.webp')} alt=""/><img src={asset('reliquary/coat.webp')} alt=""/><img src={asset('reliquary/charm.webp')} alt=""/>
    </div>
    <span className="eyebrow">远征准备</span><h2>{DELVE_MODES[mode].name}</h2>
    {mode==='daily'?<>
      {daily.affixes.map(a=><p key={a.id}><b>{a.name}</b>　{a.description}</p>)}
      <p>今日最佳　{today?today.score+' 分 · '+Math.round(today.seconds)+' 秒':'尚未通关'}</p>
    </>:mode==='endless'?<p>敌人的生命与伤害逐波增长。清场后可前往下一波，或按 Esc 结束远征。</p>:
     <p>清场后从右侧光门前进。靠近烛匣或祭坛按交互键。击破首领架势后近身轻击，可触发处决。</p>}
    <div className="mission-note"><small>地窟遗物</small><b>两件激活 · 四件强化</b><p>穿戴和强化仅在城镇开放。已有的委托进度会保留。</p></div>
   </div>
   <div className="dungeon-actions">
    <label className="field-label" htmlFor="delve-difficulty">远征难度{mode==='daily'?' · 每日固定':''}</label>
    <select id="delve-difficulty" disabled={mode==='daily'} value={mode==='daily'?'standard':difficulty}
      onChange={e=>setDifficulty(e.target.value as Difficulty)}>{Object.entries(content.difficulties).map(([id,v])=>
      <option key={id} value={id}>{v.name}</option>)}</select>
    <button className="primary embark" id="enterDelve" onClick={()=>runtime.enterDelve(mode,difficulty)}>
      踏入 {DELVE_MODES[mode].name} <span>→</span>
    </button>
   </div>
  </aside>
 </div>;
}
