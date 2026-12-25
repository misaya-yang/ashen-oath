import {useEffect,useRef,useState} from 'react';
import {crossings,type CrossingSlug} from '../data/crossings';
import {GEAR_RARITY_CONFIG,GEAR_SLOT_CONFIG} from '../data/gearConfig';
import type {Campaign} from '../domain/Campaign';
import {activeSoul,forgeSouls,soulCap,soulCost,soulEligible,soulPlan,soulSand,soulYield} from '../domain/forgeSoul';
import {gearName,gearPower,type GearItem} from '../domain/gear';
import {runtime} from '../game/Runtime';
import {gearArt} from './armamentArt';
import {FurnaceSigil} from './FurnaceSigil';
import './soul-forge.css';

export function SoulForge({campaign:c,selected}:{campaign:Campaign;selected?:string}){
 const s=c.state,g=s.gear,job=s.profession??s.classId,canEdit=s.route==='town';
 const worn=(it:GearItem)=>g?.equipped[it.slot]===it.id;
 const eligible=g?.items.filter(soulEligible)??[];
 const rank=(it:GearItem)=>(worn(it)?0:4)+(it.locked?2:0)+(it.forgeSoul?0:1);
 eligible.sort((a,b)=>rank(a)-rank(b));
 const [pick,setPick]=useState(selected);
 const piece=eligible.find(i=>i.id===pick)??eligible[0];
 const [choice,change]=useState<CrossingSlug>();
 const [pending,confirm]=useState<number>();
 const [receipt,setReceipt]=useState<string>();
 const panel=useRef<HTMLElement>(null);
 const status=useRef<HTMLDivElement>(null);
 const commit=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
   if(window.matchMedia('(max-width:800px)').matches)panel.current?.scrollIntoView({block:'nearest'});
 },[]);
 const active=activeSoul(s),master=eligible.find(it=>it.id===g?.soulId);
 const priority=choice??piece?.forgeSoul??active;
 const site=crossings.find(d=>d.slug===priority)??crossings.reduce((a,b)=>soulSand(s,b.slug)>soulSand(s,a.slug)?b:a);
 const {slug}=site,target=forgeSouls[slug],balance=soulSand(s,slug);
 const same=piece?.forgeSoul===slug;
 const atForge=piece&&worn(piece),armed=pending===s.revision;
 const costs=[
  {label:'魂砂',owned:balance,cost:soulCost.sand},
  {label:'核心',owned:g?.materials.cores??0,cost:soulCost.cores},
  {label:'铭尘',owned:g?.materials.dust??0,cost:soulCost.dust},
  {label:'烬魂',owned:s.runes,cost:soulCost.runes},
 ];
 const why=!canEdit?'回城后可再锻':!piece?'需要史诗或神话遗物':same?'此件已锻入该魂':
  piece.locked?'请先在装备页解除锁定':!soulPlan(s,piece.id,slug)?'材料不足':null;
 function reset(){
   confirm(undefined);setReceipt(undefined);
 }
 function notify(text:string){
   reset();setReceipt(text);
   requestAnimationFrame(()=>{
     status.current?.focus({preventScroll:true});
     status.current?.scrollIntoView({block:'nearest'});
   });
 }
 function toggle(it?:GearItem){
   const text=it?.forgeSoul?forgeSouls[it.forgeSoul].name+'已生效':'已停用主魂，刻魂保留';
   if(runtime.act(()=>c.selectSoul(it?.id??null)))notify(text);
 }
 function accept(){
   if(!piece||!armed||why)return;
   confirm(undefined);
   if(runtime.act(()=>c.reforgeSoul(piece.id,slug))){
     runtime.resultChime?.('reward');
     notify(target.name+'已锻入'+GEAR_SLOT_CONFIG[piece.slot].label+(atForge?'，新主魂已生效':'，穿戴后可设为主魂'));
   }
 }
 return <section className="soul-forge" data-soul-forge aria-label="炉魂再锻" ref={panel}>
  <div className="soul-choices">
   <h4>六地炉魂 <small>每地魂砂至多 {soulCap} 份</small></h4>
   <div className="soul-seals" role="group" aria-label="选择炉魂">
    {crossings.map(origin=>{
      const sand=soulSand(s,origin.slug);
      return <button type="button" key={origin.slug} data-soul={origin.slug} aria-pressed={origin.slug===slug}
        data-funded={sand>=soulCost.sand} onClick={()=>{reset();change(origin.slug);}}>
        <FurnaceSigil site={origin}/>
        <b>{forgeSouls[origin.slug].name}</b>
        <span>{origin.name}</span>
        <small>{active===origin.slug?'主魂 · ':''}魂砂 {sand}/{soulCost.sand}</small>
      </button>;
    })}
   </div>
   <div className="soul-effect" data-soul-preview={slug} aria-live="polite">
    <b>{target.name}</b>　{target.hint}
   </div>
   <p>再战「{site.name}」得当地魂砂，标准 {soulYield('standard',0)} 份，挑战 {soulYield('challenge',0)} 份。挑战中完成双令或破解仪式，共得 {soulYield('challenge',0,true)} 份。</p>
  </div>
  <div className="soul-anvil">
   <h4>主魂 <small>同时生效一枚 · 切换免费</small></h4>
   <div className="soul-live" data-main-soul={active??''}>
    <div>{active?<><b>{forgeSouls[active].name} · {master&&GEAR_SLOT_CONFIG[master.slot].label}</b>
       <small>{forgeSouls[active].hint}</small></>:master?.forgeSoul?
       <span>{forgeSouls[master.forgeSoul].name}休眠 · 重新穿上原件可恢复</span>:'尚未启用 · 选一件穿戴中的刻魂遗物'}</div>
    {master&&<button type="button" data-soul-off disabled={!canEdit} onClick={()=>toggle()}>停用</button>}
   </div>
   {piece?<div className="soul-piece">
    <img src={gearArt(piece.slot,job)} width="52" height="52" alt=""/>
    <label>选择遗物　<small>{atForge?'已穿戴':'行囊'} · {GEAR_RARITY_CONFIG[piece.rarity].label} · 评分 {gearPower(piece,s.classId==='mage')}{piece.locked?' · 已锁定':''}</small>
     <select data-soul-piece aria-label="再锻遗物" value={piece.id} onChange={e=>{
       reset();setPick(e.currentTarget.value);
     }}>{eligible.map((it,i)=><option key={it.id} value={it.id}>
       {i+1} · {it!==piece&&worn(it)?'已穿 ':''}{it!==piece&&it.locked?'已锁 ':''}{gearName(it,job)} +{it.level}
       {it!==piece?' · '+gearPower(it,s.classId==='mage')+(it.forgeSoul?' · '+forgeSouls[it.forgeSoul].name:''):''}
     </option>)}</select>
    </label>
   </div>:<p>收集未署名的史诗或神话遗物即可再锻。若遗物在溢出箱，先领回行囊。</p>}
   {piece?.forgeSoul&&piece!==master&&<div className="soul-current">
    <span>本件 · {forgeSouls[piece.forgeSoul].name}{!atForge?'（穿戴后可启用）':''}</span>
    {atForge&&<button type="button" data-soul-activate disabled={!canEdit} onClick={()=>toggle(piece)}>设为主魂</button>}
   </div>}
   <dl className="soul-cost" aria-label="再锻材料，持有及消耗">{costs.map(({label,owned,cost})=>
    <div key={label} data-short={owned<cost}><dt>{label}</dt><dd>{owned}<small> / {cost}</small></dd></div>)}</dl>
   {piece&&!same&&<p className="soul-intent">
     {piece.forgeSoul?'覆盖「'+forgeSouls[piece.forgeSoul].name+'」，':'保留强化、套装与词条，'}
     {atForge?'锻成后自动启用「'+target.name+'」':'锻成后保存在本件上，主魂不变'}。
   </p>}
   <div className="soul-commit">
    {armed&&!why?<><button type="button" data-soul-cancel onClick={()=>{reset();requestAnimationFrame(()=>commit.current?.focus());}}>取消</button>
     <button className="soul-confirm" type="button" data-soul-confirm onClick={accept}>确认消耗 · 锻入{target.name}</button></>:
     <button className="soul-confirm" type="button" ref={commit} data-soul-apply disabled={!!why} onClick={event=>{
       const box=event.currentTarget.parentElement;
       setReceipt(undefined);confirm(s.revision);
       requestAnimationFrame(()=>{
         box?.querySelector<HTMLButtonElement>('[data-soul-cancel]')?.focus({preventScroll:true});
         status.current?.scrollIntoView({block:'nearest'});
       });
     }}>{why??'再锻 · '+target.name}</button>}
   </div>
   <div ref={status} role="status" tabIndex={-1} className="soul-status">
    {receipt??(armed&&!why?costs.map(v=>v.label+' −'+v.cost).join('　'):'')}
   </div>
  </div>
 </section>;
}
