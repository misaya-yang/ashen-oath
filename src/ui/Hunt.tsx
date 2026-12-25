import type {Difficulty} from '../shared/types';
import {useState} from 'react';
import {bagOccupancy} from '../domain/gear';
import {GEAR_RULES,GEAR_SETS,GEAR_SET_IDS,type GearSetId} from '../data/gearConfig';
import {crownProgress,orders,HUNTS,sealYield,unlockedTier,type Hunt} from '../data/hunts';
import type {CampaignState} from '../domain/types';
import {setNameplate} from '../domain/attunement';
import './hunt.css';

export function HuntPicker({state,difficulty,choice,onChange}:{state:CampaignState;difficulty:Difficulty;choice?:Hunt;onChange:(h?:Hunt)=>void}){
 const max=unlockedTier(state);
 if(!max)return <p className="hunt-picker">首次通关地窟后，可接猎契追索套装并赚取猎印。</p>;
 const rule=choice?.rule??'bond',set=choice?.set??'gale';
 const cycle=choice&&crownProgress(state.flags,choice,difficulty);
 const owned=new Set([...state.gear?.items??[],...state.gear?.overflow??[]].filter(g=>g.setId===set&&
   (g.rarity==='mythic'||g.rarity==='epic')).map(g=>g.slot));
 return <section className="hunt-picker" aria-label="地窟猎契">
  <label htmlFor="hunt-tier">地窟猎契 <small>猎印 {state.huntSeals??0}</small></label>
  <select id="hunt-tier" value={choice?.tier??0} onChange={e=>{
    const tier=Number(e.currentTarget.value);onChange(tier?{tier,rule,set}:undefined);
  }}>
   <option value="0">常规巡猎</option>
   {Array.from({length:max},(_,i)=><option key={i} value={i+1}>深度 {i+1} · 猎印 ×{sealYield(i+1)}</option>)}
  </select>
  {choice?<div>
    <div className="hunt-rules">{orders.map(r=>
      <button key={r} type="button" data-hunt-rule={r} aria-pressed={r===rule} onClick={()=>onChange({...choice,rule:r})}>{HUNTS[r].title}{cycle?.held.includes(r)?' ✓':''}</button>)}</div>
    <p>{HUNTS[rule].tell}</p>
    {max>=4&&cycle&&<small>三令猎冠 · {cycle.held.length}/3　{cycle.completes?'本趟凑齐三令，首领必掉所选套装神话！':
      '挑战难度深度 4 以上各胜一令，第三令必出指定套装神话。重复不计，失败保留。'}</small>}
    <label htmlFor="hunt-set">追索套装 <small>史诗以上 {owned.size} / 5</small></label>
    <select id="hunt-set" value={set} onChange={e=>onChange({...choice,set:e.currentTarget.value as GearSetId})}>
      {GEAR_SET_IDS.map(k=><option key={k} value={k}>{GEAR_SETS[k].name} · {setNameplate[k].title}</option>)}
    </select>
    <p>四件 · {setNameplate[set].hint}</p>
    {bagOccupancy(state.gear)>=GEAR_RULES.capacity&&<p>行囊已满，请先清理。溢出箱也满时掉落将分解为材料与残页。</p>}
    <p>{cycle?.completes?null:'首领必掉所选套装的史诗或神话，优先补缺位。'}清掉余火柱双煞再通关，另得 1 猎印。</p>
  </div>:<p>提高深度，选择敌方队长与目标套装。通关后在工坊用猎印精炼遗物。</p>}
 </section>;
}

export function HuntReceipt({state}:{state:CampaignState}){
 const d=state.run?.delve;
 if(d?.mode!=='dungeon'||!d.hunt||state.result?.reason!=='victory')return null;
 const {tier,rule,set}=d.hunt;
 return <div className="hunt-receipt" data-hunt-result={tier}>
   <strong>深度 {tier} · {HUNTS[rule].title}　{GEAR_SETS[set].name}</strong>
   <span>{state.run?.events.huntCrown?'三令齐备 · 神话保底　':null}猎印 +{sealYield(tier)+(state.run?.events.huntDuel?1:0)}　{state.run?.events.huntDuel?'含双煞加赏':'可在工坊精炼'}</span>
 </div>;
}

export function HuntRetry({state,difficulty,choice,onChange}:{state:CampaignState;difficulty:Difficulty;choice?:Hunt;onChange:(h?:Hunt)=>void}){
 const [open,setOpen]=useState(false);
 if(!unlockedTier(state))return null;
 return <section className="hunt-retry">
  <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>{choice?
   '下趟 · 深度 '+choice.tier+'　'+HUNTS[choice.rule].title+' / '+GEAR_SETS[choice.set].name:'下趟签猎契 · 指定套装'}　{open?'收起':'调整'}</button>
  {open&&<HuntPicker state={state} difficulty={difficulty} choice={choice} onChange={onChange}/>}
 </section>;
}
