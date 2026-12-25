import {weaponForms,type WeaponForm} from '../data/armaments';
import {gearArt} from './armamentArt';
import {useMemo,useState} from 'react';
import {GEAR_RULES,GEAR_SETS,GEAR_SET_IDS,GEAR_SLOT_CONFIG,GEAR_STAT_KEYS,GEAR_STAT_LABELS,type GearStats,type GearSetId} from '../data/gearConfig';
import {hybridFor,hybridTitle,hybridHint,type Hybrid} from '../shared/hybridSets';
import {hybridOutfit} from '../domain/hybridOutfit';
import {currentLoadout} from '../domain/progression';
import {SheetDelta} from './EquipmentDelta';
import {CrossingForge} from './CrossingForge';
import {forgeSouls} from '../data/forgeSouls';
import {GEAR_UNIQUE_EFFECTS,findUniqueEffect} from '../data/gearEffects';
import {CLOSET,acceptsGearFor,gearBonuses,gearName,storyDefinition,itemGearStats,type GearItem,type PageId} from '../domain/gear';
import type {Campaign} from '../domain/Campaign';
import {smeltingCost,temperPlan,setNameplate,type Temper} from '../domain/attunement';
import {runtime} from '../game/Runtime';
import './buildForge.css';

export function BuildForge({campaign:c,selected}:{campaign:Campaign;selected?:string}){
 const [pick,select]=useState(selected),[overwrite,confirm]=useState<PageId>();
 const {gear:g,route}=c.state;
 const edit=route==='town',counts=gearBonuses(g,c.state.classId).counts;
 const eligible=(g?.items??[]).filter(it=>it.rarity==='epic'||it.rarity==='mythic');
 const item=eligible.find(it=>it.id===pick)??eligible.find(it=>g?.equipped[it.slot]===it.id)??eligible[0];
 const pair=GEAR_SET_IDS.filter(k=>counts[k]>=2).length>=2;
 return <section className="build-forge">
   <section>
     <HybridForge c={c} active={hybridFor(counts)} full={GEAR_SET_IDS.find(id=>counts[id]>=4)}/>
     <h4>战装谱 <small>保存穿戴、契铭与主魂所在遗物 · 批量分解会保留谱中遗物</small></h4>
     <div className="build-pages">{CLOSET.map(id=>{
       const page=g?.pages?.[id],pieces=g?.items.filter(it=>page?.equipped[it.slot]===it.id)??[];
       const soul=pieces.find(it=>it.id===page?.soulId)?.forgeSoul;
       const title=GEAR_SET_IDS.map(k=>({k,n:pieces.filter(it=>it.setId===k).length})).filter(a=>a.n>=2).map(a=>GEAR_SETS[a.k].name+' ×'+a.n).join(' · ');
       return <div key={id}><b>{id}　{title||(page?pieces.length+' 件':'待录入')}</b>
         {soul&&<small>主魂 · {forgeSouls[soul].name}</small>}
         <div><button className="small" disabled={!edit||!g||!Object.keys(g.equipped).length} data-store={id} onClick={()=>{
          if(page&&overwrite!==id){confirm(id);return;}
          runtime.act(()=>c.saveOutfit(id),'战装已保存');confirm(undefined);
         }}>{page?overwrite===id?'确认覆盖':'覆盖':'保存'}</button>
         <button className="small" disabled={!edit||!page||pieces.some(it=>!acceptsGearFor(it,c.state.classId))} data-wear={id} onClick={()=>{confirm(undefined);runtime.act(()=>c.changeOutfit(id),'已换上战装 '+id);}}>穿戴</button></div>
       </div>;
     })}</div>
     <h4>套装共鸣 <small className={pair?'lit':''}>双二件 · 技能接普攻回复能量{pair?'　已生效':''}</small></h4>
     {GEAR_SET_IDS.map(k=>{
       const owned=new Set(g?.items.filter(it=>it.setId===k&&acceptsGearFor(it,c.state.classId)).map(it=>it.slot));
       return <div className={'build-set'+(counts[k]>=4?' lit':'')} key={k}>
         <div><b>{GEAR_SETS[k].name}　已穿 {counts[k]} 件</b>
         <small data-active={counts[k]>=2}>2 件 · {GEAR_STAT_KEYS.flatMap(id=>GEAR_SETS[k].bonus2[id]?[GEAR_STAT_LABELS[id]+' +'+GEAR_SETS[k].bonus2[id]+(id.endsWith('Pct')?'%':'')]:[]).join(' · ')}</small>
         <small data-active={counts[k]>=4}>4 件 · {setNameplate[k].title}　{setNameplate[k].hint}</small></div>
         <button className="small" data-wear-set={k} disabled={!edit||!owned.size} onClick={()=>{if(!c.wearSet(k))runtime.toast('已穿戴该套各部位的最高评分遗物');else runtime.act(()=>true,'已按套装穿戴，缺位保持原装');}}>穿上 {owned.size} 件</button>
       </div>;
     })}
   </section>
   <section>
     <h4>猎印熔炉 <small>烬魂 {c.state.runes} · 猎印 {c.state.huntSeals??0}</small></h4>
     <p>逐夜战册首胜与地窟猎契可得猎印。精炼能改副词条，改型能换武器主属性。</p>
     {item&&g?<><select aria-label="精炼遗物" value={item.id} onChange={e=>select(e.target.value)}>
       {eligible.map((it,i)=><option key={it.id} value={it.id}>{i+1} · {g.equipped[it.slot]===it.id?'穿戴中 · ':''}{gearName(it,c.state.profession??c.state.classId)} +{it.level}</option>)}
     </select>
     <CrossingForge c={c} item={item}/>
     <Refinery key={item.id} it={item} c={c}/></>:<p>收集史诗或神话遗物后可在此打造。</p>}
     <h4>熔铸余烬核心</h4>
     <button data-smelt className="small" disabled={!edit||!g||g.materials.cores>=GEAR_RULES.maxMaterials||
        g.materials.iron<smeltingCost.iron||c.state.runes<smeltingCost.runes} onClick={()=>{
          if(runtime.act(()=>c.smeltCore(),'余烬核心 +1'))runtime.resultChime?.('reward');
        }}>炉铁 {smeltingCost.iron} ＋ 烬魂 {smeltingCost.runes} → 核心 ×1</button>
   </section>
 </section>;
}

function HybridForge({c,active,full}:{c:Campaign;active?:Hybrid;full?:GearSetId}){
 const {gear:g,classId,profession,route}=c.state;
 const [choice,select]=useState<Hybrid>();
 const preview=useMemo(()=>{
   let best={lead:'hearth',echo:'astral'} as Hybrid,filled=0,score=0;
   if(!g)return best;
   for(const lead of GEAR_SET_IDS)for(const echo of GEAR_SET_IDS){
     const fit=hybridOutfit(g,classId,{lead,echo});
     if(fit&&(fit.filled>filled||fit.filled===filled&&fit.score>score)){
       best={lead,echo};filled=fit.filled;score=fit.score;
     }
   }
   return best;
 },[g,classId]);
 const mix=choice??active??preview;
 const {lead,echo}=mix,fit=hybridOutfit(g,classId,mix)!;
 const live=lead===active?.lead&&echo===active.echo;
 const flip=()=>select({lead:echo,echo:lead});
 const options=GEAR_SET_IDS.map(id=><option key={id} value={id}>{GEAR_SETS[id].name}</option>);
 const losesOath=g?.oath&&Object.values(g.equipped).includes(g.oath.id)&&!Object.values(fit.equipped).includes(g.oath.id);
 const losesSoul=g?.soulId&&Object.values(g.equipped).includes(g.soulId)&&!Object.values(fit.equipped).includes(g.soulId);
 const change=g&&fit.filled===5&&fit.same!==5?{...g,equipped:fit.equipped}:undefined;
 return <div className="hybrid-forge" data-hybrid={lead+'+'+echo}>
   <h4>合契 <small>{active?'生效中　'+hybridTitle(active):'3 件定起手，2 件定回响'}</small></h4>
   <div className="hybrid-selection">
     <label>起手 ×3<select aria-label="合契起手" value={lead} onChange={e=>{
       const key=e.currentTarget.value as GearSetId;select({lead:key,echo:key===echo?lead:echo});
     }}>{options}</select></label>
     <button type="button" aria-label="对调起手与回响" title="对调起手与回响" onClick={flip}>⇄</button>
     <label>回响 ×2<select aria-label="合契回响" value={echo} onChange={e=>{
       const key=e.currentTarget.value as GearSetId;select({lead:key===lead?echo:lead,echo:key});
     }}>{options}</select></label>
   </div>
   <p aria-live="polite"><b>{hybridTitle(mix)}</b>　{hybridHint(mix)}</p>
   <div className="hybrid-slots">{fit.pieces.map(({item,slot,set})=>
     <span key={slot} data-role={set===lead?'lead':'echo'} data-missing={!item}
      title={item?gearName(item,profession??classId):'缺少'+GEAR_SETS[set].name+GEAR_SLOT_CONFIG[slot].label}>
       <img src={gearArt(slot,profession??classId)} alt="" width="34" height="34"/>
       <span>{GEAR_SETS[set].name}</span>
       <small>{item?'':'缺'}{GEAR_SLOT_CONFIG[slot].label}</small>
     </span>)}</div>
   {change&&<details className="hybrid-preview">
     <summary>替换 {5-fit.same} 件 · 查看属性变化</summary>
     <SheetDelta before={currentLoadout(c.state).stats} after={currentLoadout({...c.state,gear:change}).stats}/>
   </details>}
   <div className="hybrid-action">
     <small>{fit.filled<5?'最少还差 '+(5-fit.filled)+' 件，可转套补缺':fit.same===5?'双二件回能同时生效':'按单件总分择优'}
       {change&&full&&<strong>　失去{setNameplate[full].title}</strong>}
       {change&&losesSoul&&<strong>　主魂休眠</strong>}
       {change&&losesOath&&<strong>　契铭将失效</strong>}</small>
     <button type="button" className="small" data-wear-hybrid disabled={route!=='town'||fit.filled!==5||fit.same===5}
       onClick={()=>runtime.act(()=>c.wearHybrid(lead,echo),'合契生效 · '+hybridTitle(mix))}>
       {fit.same===5?'已穿戴':live?'择优替换':'穿戴合契'}
     </button>
   </div>
 </div>;
}

type Stat=keyof GearStats;
function Refinery({it,c}:{it:GearItem;c:Campaign}){
 const s=c.state,m=s.gear!.materials,lines=GEAR_STAT_KEYS.filter(k=>it.affixes?.[k]);
 const effects=GEAR_UNIQUE_EFFECTS.filter(e=>s.codex?.includes('u:'+e.id)&&(it.rarity==='epic'||it.uniqueEffectId!==e.id));
 const [source,setSource]=useState<Stat>(),[dest,setDest]=useState<Stat>(),[effect,setEffect]=useState<string>();
 const [form,changeForm]=useState<WeaponForm>(it.form??'storm');
 const from=source&&lines.includes(source)?source:lines[0];
 const targets=GEAR_STAT_KEYS.filter(k=>k===from||!lines.includes(k));
 const to=dest&&targets.includes(dest)?dest:from;
 const imprint=effects.find(e=>e.id===(effect??it.uniqueEffectId))??effects[0];
 function quote(choice:Temper,label:string){
   const plan=temperPlan(it,choice,s.codex??[]);
   if(!plan&&choice.kind==='recast')return <small>当前品型，无须改铸。</small>;
   if(!plan)return <small>{choice.kind==='refine'?'已达该属性上限，可改铸其他属性。':'需要完整的三条副属性。'}</small>;
   const {seals,iron,dust,cores,runes,item}=plan;
   const enough=(s.huntSeals??0)>=seals&&m.iron>=iron&&m.dust>=dust&&m.cores>=cores&&s.runes>=runes;
   const prev=itemGearStats(it),next=itemGearStats(item);
   return <>
    {choice.kind==='recast'&&<span>改型变化　 {GEAR_STAT_KEYS.flatMap(k=>{
     const delta=Number(((next[k]??0)-(prev[k]??0)).toFixed(1));
     return delta?[GEAR_STAT_LABELS[k]+(delta>0?' +':' ')+delta+(k.endsWith('Pct')?'%':'')]:[];
    }).join('　')}</span>}
    <strong>{GEAR_STAT_KEYS.filter(k=>item.affixes?.[k]&&item.affixes[k]!==it.affixes?.[k]).map(k=>GEAR_STAT_LABELS[k]+' +'+item.affixes![k]).join(' · ')}</strong>
    <small>猎印 {seals} · 炉铁 {iron} · 铭尘 {dust} · 核心 {cores} · 烬魂 {runes}</small>
    <button className="primary small" data-temper={choice.kind} disabled={!enough||s.route!=='town'} onClick={()=>{
       if(runtime.act(()=>c.temperRelic(it.id,choice),label+'成功 · '+gearName(item,c.state.profession??c.state.classId)))runtime.resultChime?.('reward');
    }}>{label}{!enough?' · 材料不足':''}</button>
   </>;
 }
 return <div className="build-refinery">
   <div><img width="64" height="64" alt="" src={gearArt(it.slot,c.state.profession??c.state.classId)}/>
    <b>{GEAR_SLOT_CONFIG[it.slot].label} · {it.rarity==='epic'?'史诗':'神话'} +{it.level}　{storyDefinition(it.storyId)?.relic?.name??findUniqueEffect(it.uniqueEffectId)?.name}
     <small>{lines.map(k=>GEAR_STAT_LABELS[k]+' +'+it.affixes![k]).join('　')}</small></b></div>
   {it.locked?<p>请先在行囊中解锁这件遗物。</p>:<>
     {it.slot==='weapon'&&!it.storyId&&<>
       <h4>武器改型 <small>保留套装、强化、特效与副词条</small></h4>
       <select aria-label="武器品型" value={form} onChange={e=>changeForm(e.target.value as WeaponForm)}>
        {(Object.keys(weaponForms) as WeaponForm[]).map(k=><option key={k} value={k}>
         {weaponForms[k].name} · {Object.keys(weaponForms[k].base).slice(1).map(stat=>GEAR_STAT_LABELS[stat as Stat]).join('、')}{it.form===k?'（当前）':''}
        </option>)}
       </select>
       {quote({kind:'recast',form},'改型')}
     </>}
     <h4>定向精炼 <small>替换一条副属性，直接达到上限</small></h4>
     {from?<><div>
       <select aria-label="原副属性" value={from} onChange={e=>{setSource(e.target.value as Stat);setDest(undefined);}}>{lines.map(k=><option key={k} value={k}>{GEAR_STAT_LABELS[k]} +{it.affixes![k]}</option>)}</select>
       → <select aria-label="目标副属性" value={to} onChange={e=>setDest(e.target.value as Stat)}>{targets.map(k=><option key={k} value={k}>{GEAR_STAT_LABELS[k]}</option>)}</select>
     </div>{quote({kind:'refine',from,to},'精炼')}</>:<small>{it.storyId?'先在装备详情洗练，再选一条副属性精炼。':'这件遗物没有可替换的副属性。'}</small>}
     {it.storyId?<p className="gear-legendary"><strong>固定传奇 · {storyDefinition(it.storyId)?.relic?.name??findUniqueEffect(it.uniqueEffectId)?.name}</strong>　署名装备不能覆盖专属效果。</p>:<><h4>{it.rarity==='epic'?'升格神话':'更换特效'} <small>保留强化与副属性 · 刻印将覆盖原特效</small></h4>
     {it.level<4?<small>在行囊将遗物强化至 +4 解锁。</small>:!imprint?<small>收录其他神话专属特效后可在此刻入。</small>:<>
       <select aria-label="神话刻印" value={imprint.id} onChange={e=>setEffect(e.target.value)}>{effects.map(e=><option value={e.id} key={e.id}>{e.name}</option>)}</select>
       <small>{imprint.summary}</small>
       {quote({kind:'ascend',effect:imprint.id},it.rarity==='epic'?'升格神话':'替换特效')}
     </>}</>}
   </>}
 </div>;
}
