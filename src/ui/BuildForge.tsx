import {useState} from 'react';
import {GEAR_RULES,GEAR_SETS,GEAR_SET_IDS,GEAR_SLOT_CONFIG,GEAR_STAT_KEYS,GEAR_STAT_LABELS,type GearStats} from '../data/gearConfig';
import {GEAR_UNIQUE_EFFECTS,findUniqueEffect} from '../data/gearEffects';
import {CLOSET,gearBonuses,gearName,type GearItem,type PageId} from '../domain/gear';
import type {Campaign} from '../domain/Campaign';
import {smeltingCost,temperPlan,setNameplate,type Temper} from '../domain/attunement';
import {runtime} from '../game/Runtime';
import {asset} from './components';
import './buildForge.css';

export function BuildForge({campaign:c,selected}:{campaign:Campaign;selected?:string}){
 const [pick,select]=useState(selected),[overwrite,confirm]=useState<PageId>();
 const {gear:g,route}=c.state;
 const edit=route==='town',counts=gearBonuses(g).counts;
 const eligible=(g?.items??[]).filter(it=>it.rarity==='epic'||it.rarity==='mythic');
 const item=eligible.find(it=>it.id===pick)??eligible.find(it=>g?.equipped[it.slot]===it.id)??eligible[0];
 const pair=GEAR_SET_IDS.filter(k=>counts[k]>=2).length>=2;
 return <section className="build-forge">
   <section>
     <h4>战装谱 <small>保存穿戴与契铭 · 批量分解会保留谱中遗物</small></h4>
     <div className="build-pages">{CLOSET.map(id=>{
       const page=g?.pages?.[id],pieces=g?.items.filter(it=>page?.equipped[it.slot]===it.id)??[];
       const title=GEAR_SET_IDS.map(k=>({k,n:pieces.filter(it=>it.setId===k).length})).filter(a=>a.n>=2).map(a=>GEAR_SETS[a.k].name+' ×'+a.n).join(' · ');
       return <div key={id}><b>{id}　{title||(page?pieces.length+' 件':'待录入')}</b>
         <div><button className="small" disabled={!edit||!g||!Object.keys(g.equipped).length} data-store={id} onClick={()=>{
          if(page&&overwrite!==id){confirm(id);return;}
          runtime.act(()=>c.saveOutfit(id),'战装已保存');confirm(undefined);
         }}>{page?overwrite===id?'确认覆盖':'覆盖':'保存'}</button>
         <button className="small" disabled={!edit||!page} data-wear={id} onClick={()=>{confirm(undefined);runtime.act(()=>c.changeOutfit(id),'已换上战装 '+id);}}>穿戴</button></div>
       </div>;
     })}</div>
     <h4>套装共鸣 <small className={pair?'lit':''}>双二件 · 技能接普攻回复能量{pair?'　已生效':''}</small></h4>
     {GEAR_SET_IDS.map(k=>{
       const owned=new Set(g?.items.filter(it=>it.setId===k).map(it=>it.slot));
       return <div className={'build-set'+(counts[k]>=4?' lit':'')} key={k}>
         <div><b>{GEAR_SETS[k].name}　{counts[k]} / 4 · {setNameplate[k].title}</b>
         <small>{setNameplate[k].hint}</small></div>
         <button className="small" data-wear-set={k} disabled={!edit||!owned.size} onClick={()=>{if(!c.wearSet(k))runtime.toast('已穿戴该套各部位的最高评分遗物');else runtime.act(()=>true,'已按套装穿戴，缺位保持原装');}}>穿上 {owned.size} 件</button>
       </div>;
     })}
   </section>
   <section>
     <h4>猎印熔炉 <small>烬魂 {c.state.runes} · 猎印 {c.state.huntSeals??0}</small></h4>
     <p>通关地窟后，接取猎契追索指定套装。击败余火柱双煞可多拿一枚猎印。</p>
     {item&&g?<><select aria-label="精炼遗物" value={item.id} onChange={e=>select(e.target.value)}>
       {eligible.map((it,i)=><option key={it.id} value={it.id}>{i+1} · {g.equipped[it.slot]===it.id?'穿戴中 · ':''}{gearName(it)} +{it.level}</option>)}
     </select>
     <Refinery key={item.id} it={item} c={c}/></>:<p>收集史诗或神话遗物后可在此打造。</p>}
     <h4>熔铸余烬核心</h4>
     <button data-smelt className="small" disabled={!edit||!g||g.materials.cores>=GEAR_RULES.maxMaterials||
        g.materials.iron<smeltingCost.iron||c.state.runes<smeltingCost.runes} onClick={()=>{
          if(runtime.act(()=>c.smeltCore(),'余烬核心 +1'))runtime.resultChime?.('reward');
        }}>炉铁 {smeltingCost.iron} ＋ 烬魂 {smeltingCost.runes} → 核心 ×1</button>
   </section>
 </section>;
}

type Stat=keyof GearStats;
function Refinery({it,c}:{it:GearItem;c:Campaign}){
 const s=c.state,m=s.gear!.materials,lines=GEAR_STAT_KEYS.filter(k=>it.affixes?.[k]);
 const effects=GEAR_UNIQUE_EFFECTS.filter(e=>s.codex?.includes('u:'+e.id)&&(it.rarity==='epic'||it.uniqueEffectId!==e.id));
 const [source,setSource]=useState<Stat>(),[dest,setDest]=useState<Stat>(),[effect,setEffect]=useState<string>();
 const from=source&&lines.includes(source)?source:lines[0];
 const targets=GEAR_STAT_KEYS.filter(k=>k===from||!lines.includes(k));
 const to=dest&&targets.includes(dest)?dest:from;
 const imprint=effects.find(e=>e.id===(effect??it.uniqueEffectId))??effects[0];
 function quote(choice:Temper,label:string){
   const plan=temperPlan(it,choice,s.codex??[]);
   if(!plan)return <small>{choice.kind==='refine'?'已达该属性上限，可改铸其他属性。':'需要完整的三条副属性。'}</small>;
   const {seals,iron,dust,cores,runes,item}=plan;
   const enough=(s.huntSeals??0)>=seals&&m.iron>=iron&&m.dust>=dust&&m.cores>=cores&&s.runes>=runes;
   return <>
    <strong>{GEAR_STAT_KEYS.filter(k=>item.affixes?.[k]&&item.affixes[k]!==it.affixes?.[k]).map(k=>GEAR_STAT_LABELS[k]+' +'+item.affixes![k]).join(' · ')}</strong>
    <small>猎印 {seals} · 炉铁 {iron} · 铭尘 {dust} · 核心 {cores} · 烬魂 {runes}</small>
    <button className="primary small" data-temper={choice.kind} disabled={!enough||s.route!=='town'} onClick={()=>{
       if(runtime.act(()=>c.temperRelic(it.id,choice),label+'成功 · '+gearName(item)))runtime.resultChime?.('reward');
    }}>{label}{!enough?' · 材料不足':''}</button>
   </>;
 }
 return <div className="build-refinery">
   <div><img width="64" height="64" alt="" src={asset('reliquary/'+it.slot+'.webp')}/>
    <b>{GEAR_SLOT_CONFIG[it.slot].label} · {it.rarity==='epic'?'史诗':'神话'} +{it.level}　{findUniqueEffect(it.uniqueEffectId)?.name}
     <small>{lines.map(k=>GEAR_STAT_LABELS[k]+' +'+it.affixes![k]).join('　')}</small></b></div>
   {it.locked?<p>请先在行囊中解锁这件遗物。</p>:<>
     <h4>定向精炼 <small>替换一条副属性，直接达到上限</small></h4>
     {from?<><div>
       <select aria-label="原副属性" value={from} onChange={e=>{setSource(e.target.value as Stat);setDest(undefined);}}>{lines.map(k=><option key={k} value={k}>{GEAR_STAT_LABELS[k]} +{it.affixes![k]}</option>)}</select>
       → <select aria-label="目标副属性" value={to} onChange={e=>setDest(e.target.value as Stat)}>{targets.map(k=><option key={k} value={k}>{GEAR_STAT_LABELS[k]}</option>)}</select>
     </div>{quote({kind:'refine',from,to},'精炼')}</>:<small>这件遗物没有可替换的副属性。</small>}
     <h4>{it.rarity==='epic'?'升格神话':'更换特效'} <small>保留强化与副属性 · 刻印将覆盖原特效</small></h4>
     {it.level<4?<small>在行囊将遗物强化至 +4 解锁。</small>:!imprint?<small>收录其他神话专属特效后可在此刻入。</small>:<>
       <select aria-label="神话刻印" value={imprint.id} onChange={e=>setEffect(e.target.value)}>{effects.map(e=><option value={e.id} key={e.id}>{e.name}</option>)}</select>
       <small>{imprint.summary}</small>
       {quote({kind:'ascend',effect:imprint.id},it.rarity==='epic'?'升格神话':'替换特效')}
     </>}
   </>}
 </div>;
}
