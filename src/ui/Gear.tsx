import {BuildForge} from './BuildForge';
import type {Campaign} from '../domain/Campaign';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  GEAR_ENHANCEMENT, GEAR_MATERIAL_LABELS, GEAR_MATERIALS, GEAR_RARITIES, GEAR_RARITY_CONFIG, GEAR_RULES,
  GEAR_SET_IDS, GEAR_SETS, GEAR_SLOT_CONFIG, GEAR_SLOTS, GEAR_STAT_KEYS, GEAR_STAT_LABELS,
  RARITY_SUBSTAT_COUNT, RELIC_OATH_IDS, RELIC_OATH_LEVELS, RELIC_OATHS,
  type RelicOath, type GearMaterials, type GearRarity, type GearSetId, type GearSlot, type GearStats,
} from '../data/gearConfig';
import { GEAR_UNIQUE_EFFECTS, findUniqueEffect } from '../data/gearEffects';
import {
  canEnhanceGear, enhanceCost, equipGear, gearBonuses, gearName, gearPower, itemGearStats, oathRelic, oathTier,
  quickSalvagePlan, salvageCodexShards, salvageValue, type GearItem, type GearState,
} from '../domain/gear';
import { asset } from './components';
import { DELVE_MODES } from '../data/delves';
import './gear.css';

interface GearProps {
  campaign?:Campaign;
  gear:GearState|undefined;
  editable:boolean;
  caster?:boolean;
  codex?:string[];
  codexShards?:number;
  forgePerk?:string;
  discountFor?:(slot:GearSlot)=>number;
  onEquip:(id:string)=>void;
  onUnequip:(slot:GearSlot)=>void;
  onSalvage:(id:string)=>void;
  onEnhance:(id:string)=>void;
  onInscribe:(id:string,kind:RelicOath|null)=>void;
  onToggleLock?:(id:string)=>void;
  onEquipBest?:()=>void;
  onBatchSalvage?:(max:'common'|'uncommon'|'rare')=>void;
  onClaimOverflow?:(id:string)=>void;
  onInherit?:(fromId:string,toId:string)=>void;
  onReroll?:(id:string)=>void;
  onCraftCodex?:(slot:GearSlot,uniqueId:string,setId:GearSetId)=>void;
}

const gearArt=(slot:GearSlot|'crystal')=>asset('reliquary/'+slot+'.webp');
const spend=(materials:GearMaterials)=>GEAR_MATERIALS
  .filter(key=>materials[key]>0)
  .map(key=>GEAR_MATERIAL_LABELS[key]+' '+materials[key])
  .join(' · ');
const statNumber=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1,signDisplay:'exceptZero'});
const RARITY_ORDER:Record<GearRarity,number>={common:0,uncommon:1,rare:2,epic:3,mythic:4};

export function WorkshopBanner({children}: {children:ReactNode}){
  return <div className="workshop-banner">
    <img className="workshop-painting" src={asset('ui/reliquary-forge.webp')} alt="" width={1320} height={440} />
    <div className="workshop-banner-content">{children}</div>
  </div>;
}

function readStats(stats:Partial<GearStats>):string {
  return GEAR_STAT_KEYS.flatMap(key=>{
    const amount=stats[key];
    return amount?[GEAR_STAT_LABELS[key]+' '+statNumber.format(Math.round(amount*10)/10)+(key.endsWith('Pct')?'%':'')]:[];
  }).join(' · ');
}

export function DeltaLine({deltas}:{deltas:Partial<GearStats>}){
  const parts=GEAR_STAT_KEYS.flatMap(key=>{
    const v=Math.round((deltas[key]??0)*10)/10;
    return v?[{key,v}]:[];
  });
  if(!parts.length)return <span>属性保持不变</span>;
  return <>{parts.map(({key,v},i)=><span key={key} style={{color:v>0?'#4ade80':'#f87171',marginRight:6}}>
    {i>0?'· ':''}{GEAR_STAT_LABELS[key]} {statNumber.format(v)}{key.endsWith('Pct')?'%':''}
  </span>)}</>;
}

function RelicOaths({gear,item,editable,onInscribe}:Pick<GearProps,'editable'|'onInscribe'>&{gear:GearState;item:GearItem}){
  const tier=oathTier(item.level),index=Math.max(0,tier-1),bound=oathRelic(gear),same=bound?.id===item.id;
  const equipped=gear.equipped[item.slot]===item.id;
  return <section className="reliquary-oaths" aria-label="遗物契铭">
    <header><h4>契铭（6 选 1）</h4><small>一枚印，只系一件遗物</small></header>
    <p>{!tier?'把这件遗物强化至 +1，再装备，即可刻铭。':!equipped?'装备这件遗物后，可在城里刻铭。':bound&&!same?'在此刻铭会解开「'+gearName(bound)+'」的旧铭。':'在城里可免费改刻或抹去；卸下遗物后，收益与代价一并休眠。'}</p>
    <div className="oath-choices">{RELIC_OATH_IDS.map(kind=>{
      const rule=RELIC_OATHS[kind],chosen=same&&gear.oath?.kind===kind;
      return <button type="button" key={kind} data-relic-oath={kind} aria-pressed={chosen}
        disabled={!editable||!tier||!equipped||chosen} onClick={()=>onInscribe(item.id,kind)}>
        <strong>{rule.name} ({rule.yield[index]}{kind==='weave'?' 气力':'%'}){chosen?(equipped?' · 已生效':' · 休眠'):''}</strong>
        <span>{rule.desc}</span>
      </button>;
    })}</div>
    <footer><small>{tier<RELIC_OATH_LEVELS.length?'下一档 +'+RELIC_OATH_LEVELS[tier]+' 提升全契铭数值':'契铭已达最高档'}{!tier?' · 首次强化必成':''}</small>
      {same?<button type="button" data-clear-oath disabled={!editable} onClick={()=>onInscribe(item.id,null)}>抹去契铭</button>:null}</footer>
  </section>;
}

function ItemDetail(props:Omit<GearProps,'gear'>&{gear:GearState;item:GearItem}){
  const {item,gear,editable,caster,discountFor,onEquip,onUnequip,onEnhance,onSalvage,onInscribe,onToggleLock,onInherit,onReroll}=props;
  const {label,color}=GEAR_RARITY_CONFIG[item.rarity];
  const equipped=gear.equipped[item.slot]===item.id;
  const disc=discountFor?.(item.slot)??0;
  const step=GEAR_ENHANCEMENT[item.level];
  const cost=enhanceCost(item.level,disc);
  const pity=gear.pity?.[item.id]??0;
  const active=gearBonuses(gear);
  const pending=equipGear(gear,item.id);
  const compare=pending?gearBonuses(pending):null;
  const replaced=gear.items.find(piece=>piece.id===gear.equipped[item.slot]);
  const deltas:Partial<GearStats>={};
  if(compare)for(const key of GEAR_STAT_KEYS)deltas[key]=compare.stats[key]-active.stats[key];
  const unique=findUniqueEffect(item.uniqueEffectId);
  const donors=gear.items.filter(p=>!p.locked&&p.id!==item.id&&p.slot===item.slot&&p.level>item.level);
  const [donorId,setDonorId]=useState('');
  const shards=salvageCodexShards(item);
  const pages=Object.entries(gear.pages??{}).filter(([,page])=>page.equipped[item.slot]===item.id).map(([id])=>id);
  const valuable=pages.length>0||shards>0||item.level>0||pity>0||gear.oath?.id===item.id;
  const [pendingSalvage,setPendingSalvage]=useState<GearItem>();
  const confirm=valuable&&pendingSalvage===item&&!equipped&&!item.locked;
  useEffect(()=>setPendingSalvage(undefined),[item,equipped]);
  const canReroll=RARITY_SUBSTAT_COUNT[item.rarity]>0&&gear.materials.dust>=GEAR_RULES.rerollDustCost;
  const prevRef=useRef({id:item.id,level:item.level,pity});
  const fxTimer=useRef<number|undefined>(undefined);
  const [enhanceFx,setEnhanceFx]=useState<{kind:'ok'|'fail';n:number}|null>(null);
  useEffect(()=>()=>{if(fxTimer.current!==undefined)window.clearTimeout(fxTimer.current);},[]);
  useEffect(()=>{
    const prev=prevRef.current;
    prevRef.current={id:item.id,level:item.level,pity};
    if(prev.id!==item.id)return;
    const kind=item.level>prev.level?'ok':pity>prev.pity?'fail':null;
    if(!kind)return;
    if(fxTimer.current!==undefined)window.clearTimeout(fxTimer.current);
    setEnhanceFx(cur=>({kind,n:(cur?.n??0)+1}));
    fxTimer.current=window.setTimeout(()=>{fxTimer.current=undefined;setEnhanceFx(null);},540);
  },[item.id,item.level,pity]);

  return <article className="reliquary-detail" data-enhance-fx={enhanceFx?.kind}>
    <header>
      <div className="reliquary-item-art"><img src={gearArt(item.slot)} alt="" width={82} height={82} /></div>
      <div>
        <small style={{color}}>{label} · {GEAR_SLOT_CONFIG[item.slot].label}{equipped?' · 已装备':''}{item.locked?' · 已锁定':''}</small>
        <h3>{gearName(item)}{item.level>0?' +'+item.level:''}<span className="reliquary-power-badge">战力 {gearPower(item,caster)}</span></h3>
      </div>
    </header>
    <p>{readStats(itemGearStats(item))}</p>
    {item.affixes&&<p style={{fontSize:12,color:'#93c5fd',margin:'2px 0'}}>副词条：{readStats(item.affixes)}</p>}
    {unique&&<div style={{padding:'6px 8px',margin:'6px 0',borderRadius:6,background:'rgba(245,188,113,.12)',border:'1px solid rgba(245,188,113,.4)'}}>
      <strong style={{fontSize:12,color:'#fde68a'}}>专属特效 · {unique.name}</strong>
      <p style={{fontSize:12,margin:'2px 0 0',color:'#fef3c7'}}>{unique.summary}</p>
    </div>}
    {compare?<p className="reliquary-contrast">
      {replaced?'替换 '+gearName(replaced):'佩戴后'}：<DeltaLine deltas={deltas}/>
      {gear.oath&&replaced?.id===gear.oath.id?'；原契铭将休眠':''}{gear.oath?.id===item.id?'；本件契铭将生效':''}
    </p>:null}
    {item.setId?<dl className="reliquary-set">
      <div><dt>2 件</dt><dd data-active={active.counts[item.setId]>=2}>{readStats(GEAR_SETS[item.setId].bonus2)}</dd></div>
      <div><dt>4 件</dt><dd data-active={active.counts[item.setId]>=4}>{readStats(GEAR_SETS[item.setId].bonus4)} · {GEAR_SETS[item.setId].trait4}</dd></div>
    </dl>:null}
    <div className="reliquary-actions">
      {equipped?<button type="button" disabled={!editable} onClick={()=>onUnequip(item.slot)}>卸下</button>
        :<button type="button" className="primary" disabled={!editable} onClick={()=>onEquip(item.id)}>装备</button>}
      {onToggleLock&&<button type="button" disabled={!editable} onClick={()=>onToggleLock(item.id)}>{item.locked?'解锁':'锁定'}</button>}
      <button type="button" disabled={!editable||equipped||!!item.locked} onClick={()=>{
        if(valuable&&!confirm){setPendingSalvage(item);return;}
        setPendingSalvage(undefined);onSalvage(item.id);
      }}>{confirm?'确认分解此件':'分解'}</button>
      {confirm&&<button type="button" onClick={()=>setPendingSalvage(undefined)}>保留</button>}
      <button type="button" disabled={!editable||!canEnhanceGear(gear,item,disc)} onClick={()=>onEnhance(item.id)}>
        {step?(pity>=100?'保底强化 +':'强化至 +')+(item.level+1):'强化已满'}
      </button>
      {onReroll&&RARITY_SUBSTAT_COUNT[item.rarity]>0&&<button type="button" disabled={!editable||!canReroll} onClick={()=>onReroll(item.id)}>
        洗练词条 ({GEAR_RULES.rerollDustCost} 铭尘)
      </button>}
    </div>
    {confirm&&<p className="salvage-warning" role="status">将永久拆解「{gearName(item)}」{item.level?' +'+item.level:''}，强化、保底和契铭不会转移。{pages.length>0&&'同时移除战装方案 '+pages.join('、')}</p>}
    {equipped?null:<small>分解可得 {spend(salvageValue(item))}{shards>0?` · 铭录残页 ${shards}`:''}</small>}
    {step&&cost?<div className="reliquary-forge">
      <p style={{margin:'4px 0'}}>{spend(cost)}{disc>0?`（本城 -${Math.round(disc*100)}%）`:''} · 成功率 {pity>=100?100:Math.round(step.chance*100)}%</p>
      <div style={{display:'flex',alignItems:'center',gap:8,fontSize:11,color:'#cbd5e1'}}>
        <span>匠魂保底</span>
        <div style={{flex:1,height:6,borderRadius:3,background:'rgba(255,255,255,.12)',overflow:'hidden'}}>
          <div style={{width:`${Math.min(100,pity)}%`,height:'100%',background:pity>=100?'#4ade80':'#f59e0b'}}/>
        </div>
        <b>{pity}%</b>
      </div>
      <small>失败不降级不碎装，累计保底至 100% 下次必成。</small>
    </div>:null}
    {onInherit&&donors.length>0&&<div style={{marginTop:8,display:'flex',gap:6,alignItems:'center',flexWrap:'wrap'}}>
      <select value={donorId||donors[0].id} onChange={e=>setDonorId(e.target.value)} style={{fontSize:12,padding:'4px 6px'}}>
        {donors.map(d=><option key={d.id} value={d.id}>从 {gearName(d)} +{d.level} 继承</option>)}
      </select>
      <button type="button" className="small" disabled={!editable||gear.materials.iron<Math.ceil(GEAR_RULES.inheritIronCost*.7)}
        onClick={()=>onInherit(donorId||donors[0].id,item.id)}>继承强化（{GEAR_RULES.inheritIronCost} 炉铁起）</button><small>转出件归零，双方保底重置。</small>
    </div>}
    <RelicOaths gear={gear} item={item} editable={editable} onInscribe={onInscribe}/>
  </article>;
}

export function Gear(props:GearProps){
  const {gear,editable,codex=[],codexShards=0,forgePerk,onEquipBest,onBatchSalvage,onClaimOverflow,onCraftCodex}=props;
  const [tab,setTab]=useState<'bag'|'codex'|'build'>('bag');
  const [slotFilter,setSlotFilter]=useState<'all'|GearSlot>('all');
  const [rarityFilter,setRarityFilter]=useState<'all'|GearRarity>('all');
  const [sortBy,setSortBy]=useState<'rarity'|'level'>('rarity');
  const [selectedId,select]=useState<string|null>(null);
  const [craftSlot,setCraftSlot]=useState<GearSlot>('weapon');
  const [craftSet,setCraftSet]=useState<GearSetId>('breaker');
  const [craftUnique,setCraftUnique]=useState(GEAR_UNIQUE_EFFECTS[0].id);

  const mode=props.campaign?.codexMode(craftUnique,craftSet);
  const visible=(gear?.items??[])
    .filter(it=>(slotFilter==='all'||it.slot===slotFilter)&&(rarityFilter==='all'||it.rarity===rarityFilter))
    .sort((a,b)=>sortBy==='level'?(b.level-a.level||RARITY_ORDER[b.rarity]-RARITY_ORDER[a.rarity]):(RARITY_ORDER[b.rarity]-RARITY_ORDER[a.rarity]||b.level-a.level));
  const selected=visible.find(item=>item.id===selectedId)??visible[0];
  const filtered=slotFilter!=='all'||rarityFilter!=='all';
  function filterSlot(slot:GearSlot|'all'){
    setSlotFilter(slot);
    // An equipped piece is only a preference. It must pass the same
    // rarity and slot filters as every visible row.
    if(slot!=='all')select(gear?.equipped[slot]??null);
  }
  const list=useRef<HTMLUListElement>(null);
  useEffect(()=>{
    const box=list.current,row=box?.querySelector<HTMLElement>('button[aria-pressed=true]');
    if(!box||!row)return;
    const outer=box.getBoundingClientRect(),inner=row.getBoundingClientRect();
    if(inner.top<outer.top||inner.bottom>outer.bottom){
      // Scroll only the item list, leaving the slot strip in place.
      box.scrollTop+=((inner.top+inner.bottom)-(outer.top+outer.bottom))*.5*box.clientHeight/outer.height;
    }
  },[slotFilter,rarityFilter,sortBy,selected?.id,tab]);
  const sets=gearBonuses(gear).counts,bound=oathRelic(gear);
  const overflow=gear?.overflow??[];
  const plan=useMemo(()=>quickSalvagePlan(gear,'rare',props.caster),[gear,props.caster]);

  return <section className="reliquary workshop-panel" aria-label="遗物装备">
    <WorkshopBanner>
      <h3>装备与强化</h3>
      <div className="reliquary-materials">
        <img src={gearArt('crystal')} alt="" width={36} height={36} />
        <dl>
          {GEAR_MATERIALS.map(key=><div key={key}><dt>{GEAR_MATERIAL_LABELS[key]}</dt><dd>{gear?.materials[key]??0}</dd></div>)}
          <div><dt>铭录残页</dt><dd>{codexShards}</dd></div>
        </dl>
      </div>
      {forgePerk&&<small style={{color:'#fde68a',display:'block'}}>本城锻炉专精：{forgePerk}</small>}
      {bound&&gear?.oath?<small className="oath-status" role="status">契铭：{RELIC_OATHS[gear.oath.kind].name} · {gearName(bound)} · {gear.equipped[bound.slot]===bound.id?'已生效':'休眠'}</small>:null}
      {editable?null:<small>返回城镇后可更换、强化或分解遗物。</small>}
    </WorkshopBanner>
    <div className="workshop-tabs" role="group" aria-label="锻造工序">
      <button type="button" aria-pressed={tab==='bag'} className={tab==='bag'?'selected small':'small'} onClick={()=>setTab('bag')}>遗物行囊 ({gear?.items.length??0}/{GEAR_RULES.capacity})</button>
      {props.campaign&&<button type="button" aria-pressed={tab==='build'} className={tab==='build'?'selected small':'small'} data-build-tab onClick={()=>setTab('build')}>套装与精炼 · 猎印 {props.campaign.state.huntSeals??0}</button>}
      {onCraftCodex&&<button type="button" aria-pressed={tab==='codex'} className={tab==='codex'?'selected small':'small'} onClick={()=>setTab('codex')}>图鉴定向合成（残页 {codexShards}/{GEAR_RULES.codexCraftShards}）</button>}
      {tab==='bag'&&editable&&(gear?.items.length??0)>0&&(onEquipBest||onBatchSalvage)&&<div style={{marginLeft:'auto',display:'flex',gap:6,flexWrap:'wrap'}}>
        {onEquipBest&&<button type="button" className="small primary" data-equip-best onClick={onEquipBest} title="按单件评分，可能拆散套装">{filtered?'全包 · ':''}单件择优</button>}
        {onBatchSalvage&&<button type="button" className="small" disabled={!plan.ids.size} onClick={()=>onBatchSalvage('rare')}>{filtered?'全包 · ':''}分解闲置 · {plan.ids.size} 件</button>}
      </div>}
    </div>
    {editable&&onBatchSalvage&&tab==='bag'&&!!gear?.items.length&&<div className="salvage-preview">
      <b>{plan.ids.size?'可回收 '+spend(plan.gain):'暂无可批量分解的遗物'}</b>
      <span>仅收稀有及以下。保留已装备、同部位推荐、锁定、强化、配装方案、保底与刻铭遗物。</span>
    </div>}
    {overflow.length>0&&<div style={{padding:'6px 8px',margin:'6px 0',borderRadius:6,background:'rgba(251,191,36,.12)',border:'1px solid rgba(251,191,36,.4)'}}>
      <small style={{color:'#fde68a'}}>溢出暂存箱（史诗/神话防丢失，{overflow.length}/{GEAR_RULES.overflowCapacity}）：</small>
      <div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:4}}>
        {overflow.map(it=><button key={it.id} type="button" className="small" disabled={!editable||!onClaimOverflow||(gear?.items.length??0)>=GEAR_RULES.capacity}
          onClick={()=>onClaimOverflow?.(it.id)}>领取 {gearName(it)}</button>)}
      </div>
    </div>}
    {tab==='build'&&props.campaign?<BuildForge campaign={props.campaign} selected={selected?.id}/>:tab==='codex'&&onCraftCodex?<section className="relic-codex">
      <header className="codex-preview">
        <img src={gearArt(craftSlot)} alt=""/>
        <div><small>神话图鉴 · {GEAR_SLOT_CONFIG[craftSlot].label}</small>
          <h4>{GEAR_SETS[craftSet].name} · {findUniqueEffect(craftUnique)?.name}</h4></div>
        <span>已收录 {GEAR_UNIQUE_EFFECTS.filter(u=>codex.includes('u:'+u.id)).length} / {GEAR_UNIQUE_EFFECTS.length}</span>
      </header>
      <p style={{fontSize:12,color:'#cbd5e1'}}>分解史诗获 1 残页、神话获 3 残页。集齐 {GEAR_RULES.codexCraftShards} 枚铭录残页，可组合已收录的套装和特效。誓阶 30 获一次破例研究，可合成未收录的组合。</p>
      <div style={{display:'flex',gap:8,flexWrap:'wrap',margin:'8px 0'}}>
        <select aria-label="铸造部位" value={craftSlot} onChange={e=>setCraftSlot(e.target.value as GearSlot)}>{GEAR_SLOTS.map(s=><option key={s} value={s}>{GEAR_SLOT_CONFIG[s].label}</option>)}</select>
        <select aria-label="铸造套装" value={craftSet} onChange={e=>setCraftSet(e.target.value as GearSetId)}>{GEAR_SET_IDS.map(s=><option key={s} value={s}>{GEAR_SETS[s].name}套{codex.includes('s:'+s)?' (已收录)':''}</option>)}</select>
        <select aria-label="铸造特效" value={craftUnique} onChange={e=>setCraftUnique(e.target.value)}>{GEAR_UNIQUE_EFFECTS.map(u=><option key={u.id} value={u.id}>{u.name}{codex.includes('u:'+u.id)?' (已收录)':''}</option>)}</select>
        <button type="button" className="primary small" disabled={!editable||mode==='locked'||codexShards<GEAR_RULES.codexCraftShards}
          onClick={()=>{onCraftCodex(craftSlot,craftUnique,craftSet);setTab('bag');}}>{mode==='locked'?'尚未收录':(mode==='discovery'?'使用唯一研究机会 · ':'合成 · ')+GEAR_RULES.codexCraftShards+' 残页'}</button>
      </div>
      <div className="codex-effects" role="group" aria-label="选择要铸入的特效">
        {GEAR_UNIQUE_EFFECTS.map((u,i)=><button type="button" key={u.id} aria-pressed={craftUnique===u.id}
          data-known={codex.includes('u:'+u.id)||undefined} onClick={()=>setCraftUnique(u.id)}>
          <span aria-hidden="true">{String(i+1).padStart(2,'0')}</span>
          <span><b>{u.name}</b>{codex.includes('u:'+u.id)&&<em>已收录</em>}<small>{u.summary}</small></span>
        </button>)}
      </div>
    </section>:<>
    <div className="reliquary-equipped" role="group" aria-label="按装备部位筛选">
      {GEAR_SLOTS.map(slot=>{
        const item=gear?.items.find(piece=>piece.id===gear.equipped[slot]);
        const active=slotFilter===slot,label=GEAR_SLOT_CONFIG[slot].label;
        const count=gear?.items.filter(piece=>piece.slot===slot&&(rarityFilter==='all'||rarityFilter===piece.rarity)).length??0;
        const hint=active?'再次点击显示全部部位':'只看'+label;
        return <button type="button" key={slot} aria-pressed={active} data-gear-slot={slot}
          data-worn={!!item||undefined} onClick={()=>filterSlot(active?'all':slot)}
          title={(item?gearName(item):'空置')+' · '+hint} aria-label={label+' · '+count+' 件，'+hint}>
          <img src={gearArt(slot)} alt="" width={44} height={44} />
          <span>{label}{item?.level?' +'+item.level:''}</span>
          <small aria-hidden="true">{count}</small>
        </button>;
      })}
    </div>
    <ul aria-label="已装备的套装" className="reliquary-sets">
      {GEAR_SET_IDS.filter(id=>sets[id]>0).map(id=>
        <li key={id} data-active={sets[id]>=2}>{GEAR_SETS[id].name} {sets[id]} 件{sets[id]>=4?' · 完整套装':sets[id]>=2?' · 套装生效':''}</li>)}
    </ul>
    {gear&&gear.items.length>0?<div className="reliquary-grid">
      <section className="reliquary-list" aria-label="遗物背包">
        <header className="relic-filters">
          <h3>遗物背包</h3><b role="status">{visible.length} / {gear.items.length}</b>
          <select aria-label="部位筛选" value={slotFilter} onChange={e=>filterSlot(e.target.value as 'all'|GearSlot)}>
            <option value="all">全部部位</option>{GEAR_SLOTS.map(s=><option key={s} value={s}>{GEAR_SLOT_CONFIG[s].label}</option>)}
          </select>
          <select aria-label="品级筛选" value={rarityFilter} onChange={e=>setRarityFilter(e.target.value as 'all'|GearRarity)}>
            <option value="all">全部品级</option>{GEAR_RARITIES.map(r=><option key={r} value={r}>{GEAR_RARITY_CONFIG[r].label}</option>)}
          </select>
          <button type="button" className="small" onClick={()=>setSortBy(s=>s==='rarity'?'level':'rarity')}>{sortBy==='rarity'?'按品级':'按强化'}</button>
        </header>
        <ul ref={list} key={slotFilter+rarityFilter+sortBy}>{visible.map(item=><li key={item.id}>
          <button type="button" aria-pressed={item.id===selected?.id} data-relic-slot={item.slot} onClick={()=>select(item.id)}
            style={{'--reliquary-rarity':GEAR_RARITY_CONFIG[item.rarity].color} as CSSProperties}>
            <img src={gearArt(item.slot)} alt="" width={36} height={36} loading="lazy" />
            <span>{item.locked?'🔒 ':''}{gearName(item)}{item.level?' +'+item.level:''}</span>
            {gear.equipped[item.slot]===item.id?<small>已装备</small>:null}
          </button>
        </li>)}</ul>
      </section>
      {selected?<ItemDetail key={selected.id} {...props} gear={gear} item={selected} />:
        <div className="reliquary-empty relic-no-match">
          <p role="status">当前没有符合条件的{slotFilter==='all'?'遗物':GEAR_SLOT_CONFIG[slotFilter].label}。</p>
          <button type="button" onClick={()=>{filterSlot('all');setRarityFilter('all');}}>清除筛选</button>
        </div>}
    </div>:<p className="reliquary-empty">尚未获得遗物。主线精英/首领与{DELVE_MODES.dungeon.name}都会掉落遗物和强化材料。强化至 +1 即可刻铭。</p>}
    </>}
  </section>;
}
