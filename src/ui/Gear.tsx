import {gearArt} from './armamentArt';
import {hybridFor,hybridHint,hybridTitle} from '../shared/hybridSets';
import {content} from '../data/content';
import {previewRelic} from './progressionGuide';
import {SheetDelta,statNumber} from './EquipmentDelta';
import type {Wielder} from '../data/armaments';
import {chronicles} from '../data/chronicles';
import {setNameplate} from '../domain/attunement';
import {BuildForge} from './BuildForge';
import {SoulForge} from './SoulForge';
import {activeSoul,forgeSouls} from '../domain/forgeSoul';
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
  acceptsGearFor, bagOccupancy, legacyStoryMark, storyStatLine, storyEffectText, canEnhanceGear, enhanceCost, equipGear, gearBonuses, gearName, gearPower, itemGearStats, oathRelic, oathTier,
  quickSalvagePlan, salvageCodexShards, salvageValue, type GearItem, type GearState,
} from '../domain/gear';
import {asset} from './components';
import {DELVE_MODES} from '../data/delves';
import {findKeystoneRune,weaponFormTrait} from '../data/v7BuildSystem';
import {activeBlessing,activeV7NpcBlessing} from '../domain/letters';
import {V7_NPC_BLESSINGS} from '../data/v7LivingWorld';
import './gear.css';

interface GearProps {
  campaign?:Campaign;
  training?:boolean;
  initialStoryId?:string;
  supplies?:ReactNode;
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

function wielder(props:Pick<GearProps,'campaign'|'caster'>):Wielder{
 const state=props.campaign?.state;
 return state?.profession??state?.classId??(props.caster?'mage':'swordsman');
}
const spend=(materials:GearMaterials)=>GEAR_MATERIALS
  .filter(key=>materials[key]>0)
  .map(key=>GEAR_MATERIAL_LABELS[key]+' '+materials[key])
  .join(' · ');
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

function RelicOaths({gear,item,editable,onInscribe,job}:Pick<GearProps,'editable'|'onInscribe'>&{gear:GearState;item:GearItem;job:Wielder}){
  const tier=oathTier(item.level),index=Math.max(0,tier-1),bound=oathRelic(gear),same=bound?.id===item.id;
  const equipped=gear.equipped[item.slot]===item.id;
  return <section className="reliquary-oaths" aria-label="遗物契铭">
    <header><h4>契铭（6 选 1）</h4><small>一枚印，只系一件遗物</small></header>
    <p>{!tier?'把这件遗物强化至 +1，再装备，即可刻铭。':!equipped?'装备这件遗物后，可在城里刻铭。':bound&&!same?'在此刻铭会解开「'+gearName(bound,job)+'」的旧铭。':'在城里可免费改刻或抹去；卸下遗物后，收益与代价一并休眠。'}</p>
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
  const job=wielder(props);
  const {item,gear,editable,caster,discountFor,onEquip,onUnequip,onEnhance,onSalvage,onInscribe,onToggleLock,onInherit,onReroll}=props;
  const {label,color}=GEAR_RARITY_CONFIG[item.rarity];
  const equipped=gear.equipped[item.slot]===item.id;
  const baseClass=props.campaign?.state.classId??(caster?'mage':'swordsman');
  const permitted=acceptsGearFor(item,baseClass);
  const story=item.storyId?content.items[item.storyId]:undefined;
  const oldMark=legacyStoryMark(item,baseClass),fixedStats=storyStatLine(item,baseClass);
  const disc=discountFor?.(item.slot)??0;
  const step=GEAR_ENHANCEMENT[item.level];
  const cost=enhanceCost(item.level,disc);
  const pity=gear.pity?.[item.id]??0;
  const active=gearBonuses(gear,baseClass);
  const pending=permitted?equipGear(gear,item.id):null;
  const compare=pending?gearBonuses(pending,baseClass):null;
  const currentPair=hybridFor(active.counts),newPair=compare&&hybridFor(compare.counts);
  const changedPair=currentPair?.lead!==newPair?.lead||currentPair?.echo!==newPair?.echo;
  const thresholdShifts=compare?GEAR_SET_IDS.flatMap(id=>[2,4].flatMap(tier=>{
    const before=active.counts[id]>=tier,after=compare.counts[id]>=tier;
    return before===after?[]:[{id,tier,gain:after}];
  })):[];
  const replaced=gear.items.find(piece=>piece.id===gear.equipped[item.slot]);
  const effectLost=replaced?.uniqueEffectId&&compare&&active.uniqueIds.includes(replaced.uniqueEffectId)&&
    !compare.uniqueIds.includes(replaced.uniqueEffectId)?findUniqueEffect(replaced.uniqueEffectId):undefined;
  const fullDelta=useMemo(()=>props.campaign&&permitted?previewRelic(props.campaign.state,item,props.training):null,[props.campaign,props.campaign?.state,props.training,gear,item.id,permitted]);
  const deltas:Partial<GearStats>={};
  if(compare)for(const key of GEAR_STAT_KEYS)deltas[key]=compare.stats[key]-active.stats[key];
  const unique=findUniqueEffect(item.uniqueEffectId);
  const donors=gear.items.filter(p=>!p.storyId&&!p.locked&&p.id!==item.id&&p.slot===item.slot&&p.level>item.level);
  const [donorId,setDonorId]=useState('');
  const donor=donors.find(d=>d.id===donorId)??donors[0];
  const shards=salvageCodexShards(item);
  const pages=Object.entries(gear.pages??{}).filter(([,page])=>page.equipped[item.slot]===item.id).map(([id])=>id);
  const valuable=!!item.forgeSoul||pages.length>0||shards>0||item.level>0||pity>0||gear.oath?.id===item.id;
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

  return <article className="reliquary-detail" tabIndex={-1} aria-label="装备详情" data-detail-item={item.id} data-enhance-fx={enhanceFx?.kind}>
    <header>
      <div className="reliquary-item-art"><img src={gearArt(item.slot,job)} alt="" width={82} height={82} /></div>
      <div>
        <small style={{color}}>{story?'主线署名 · ':''}{label} · {GEAR_SLOT_CONFIG[item.slot].label}{equipped?' · 已装备':''}{item.locked?' · 已锁定':''}</small>
        <h3>{gearName(item,job)}{item.level>0?' +'+item.level:''}<span className="reliquary-power-badge" title="单件参考评分，不计整套组合">评分 {gearPower(item,caster)}</span></h3>
      </div>
    </header>
    {oldMark&&<p className="legacy-armour-mark">旧装承印 · {oldMark}<small>　随本件穿戴生效。</small></p>}
    {!permitted&&<p className="gear-restriction" role="status">需切换为{content.classes[story?.classId==='mage'?'mage':'swordsman'].name}系职业才可穿戴；装备会保留。</p>}
    {fixedStats&&<p data-signature-stats>{fixedStats}</p>}
    {readStats(itemGearStats(item))&&<p>装备属性：{readStats(itemGearStats(item))}</p>}
    {item.affixes&&<p style={{fontSize:12,color:'var(--ao-gold)',margin:'2px 0'}}>副词条：{readStats(item.affixes)}</p>}
    {item.forgeSoul&&<p className="soul-known" data-item-soul={item.forgeSoul}>
      <b>{gear.soulId===item.id?(equipped?'主魂生效':'主魂休眠'):'已刻魂'} · {forgeSouls[item.forgeSoul].name}</b>　{forgeSouls[item.forgeSoul].hint}
    </p>}
    {unique&&<section className="gear-legendary" data-legendary-effect={unique.id} aria-label={story?'固定传奇词条':'专属特效'}>
      <strong>{story?'固定传奇':'专属特效'} · {story?.relic?.name??unique.name}</strong>
      <p>{storyEffectText(item.storyId)||unique.summary}</p>{story&&<small>同类金效取最高值，不相加；洗练不改变署名与传奇。</small>}
    </section>}
    {compare&&!equipped&&<section className="reliquary-contrast" aria-label="换装预览">
     <h4>{replaced?'替换 '+gearName(replaced,job):'佩戴后'}<small>整套面板 · 当前 → 换装后</small></h4>
     {fullDelta?<SheetDelta {...fullDelta} detailed/>:<DeltaLine deltas={deltas}/>}
     {changedPair&&currentPair&&<strong className="gear-loss">失去合契 · {hybridTitle(currentPair)}</strong>}
     {changedPair&&newPair&&<strong className="gear-gain">激活合契 · {hybridTitle(newPair)}　{hybridHint(newPair)}</strong>}
     {thresholdShifts.map(({id,tier,gain})=><strong key={id+tier} className={gain?'gear-gain':'gear-loss'}>
      {gain?'激活':'失去'}「{GEAR_SETS[id].name}」{tier} 件 · {tier===4?setNameplate[id].title:readStats(GEAR_SETS[id].bonus2)}
     </strong>)}
     {effectLost&&<strong className="gear-loss">失去特效 · {replaced?.storyId&&content.items[replaced.storyId]?.relic?.name||effectLost.name}</strong>}
     {gear.oath&&replaced?.id===gear.oath.id&&<strong className="gear-loss">原契铭将休眠</strong>}
     {gear.oath?.id===item.id&&<strong className="gear-gain">本件契铭将生效</strong>}
     {gear.soulId&&replaced?.id===gear.soulId&&<strong className="gear-loss">主魂将休眠 · 穿回此件可恢复</strong>}
     {gear.soulId===item.id&&<strong className="gear-gain">本件主魂将生效</strong>}
    </section>}
    <div className="reliquary-actions">
      {equipped?<button type="button" data-gear-unequip={item.slot} disabled={!editable} onClick={()=>onUnequip(item.slot)}>卸下</button>
        :<button type="button" className="primary" data-gear-equip={item.id} disabled={!editable||!permitted} onClick={()=>onEquip(item.id)}>装备</button>}
      {!story&&onToggleLock&&<button type="button" disabled={!editable} onClick={()=>onToggleLock(item.id)}>{item.locked?'解锁':'锁定'}</button>}
      {!story&&<button type="button" disabled={!editable||equipped||!!item.locked} onClick={()=>{
        if(valuable&&!confirm){setPendingSalvage(item);return;}
        setPendingSalvage(undefined);onSalvage(item.id);
      }}>{confirm?'确认分解此件':'分解'}</button>}
      {confirm&&<button type="button" onClick={()=>setPendingSalvage(undefined)}>保留</button>}
      <button type="button" data-gear-enhance={item.id} disabled={!editable||!canEnhanceGear(gear,item,disc)} onClick={()=>onEnhance(item.id)}>
        {step?(pity>=100?'保底强化 +':'强化至 +')+(item.level+1):'强化已满'}
      </button>
      {onReroll&&RARITY_SUBSTAT_COUNT[item.rarity]>0&&<button type="button" data-gear-reroll={item.id} disabled={!editable||!canReroll} onClick={()=>onReroll(item.id)}>
        洗练词条 ({GEAR_RULES.rerollDustCost} 铭尘)
      </button>}
    </div>
    {confirm&&item.forgeSoul&&<p className="gear-loss" role="alert">分解会销毁此件炉魂「{forgeSouls[item.forgeSoul].name}」，不返还魂砂。</p>}
    {story&&<p className="story-flavour">{story.description}</p>}
    {item.setId?<section className="set-journey">
      <h4>{GEAR_SETS[item.setId].name} <small>穿戴 {active.counts[item.setId]} 件{compare&&compare.counts[item.setId]!==active.counts[item.setId]?'　换上后 '+compare.counts[item.setId]+' 件':''}</small></h4>
      <div className="set-slots">{GEAR_SLOTS.map(slot=>{
        const parts=gear.items.filter(g=>g.slot===slot&&g.setId===item.setId);
        const worn=parts.some(g=>g.id===gear.equipped[slot]);
        return <span key={slot} data-held={worn?'worn':parts.length?'stored':'absent'}>{GEAR_SLOT_CONFIG[slot].label}<small>{worn?'穿戴':parts.length?'在包':'缺少'}</small></span>;
      })}</div>
      <dl className="reliquary-set">
      <div data-set-tier="2"><dt>2 件</dt><dd data-active={active.counts[item.setId]>=2}>{readStats(GEAR_SETS[item.setId].bonus2)}</dd></div>
      <div data-set-tier="4"><dt>4 件</dt><dd data-active={active.counts[item.setId]>=4}><b>{setNameplate[item.setId].title}</b> · {setNameplate[item.setId].hint}<small className="gear-set-stat">{readStats(GEAR_SETS[item.setId].bonus4)}</small></dd></div>
      </dl>
      <small>定向获取　{chronicles.filter(v=>v.set===item.setId).map(v=>v.name+' · '+GEAR_SLOT_CONFIG[v.preferred!].label).join('　/　')}</small>
    </section>:null}
    {confirm&&<p className="salvage-warning" role="status">将永久拆解「{gearName(item,job)}」{item.level?' +'+item.level:''}，强化、保底和契铭不会转移。{pages.length>0&&'同时移除战装方案 '+pages.join('、')}</p>}
    {story?<small>署名珍藏独立收纳，不占掉落装备容量，不可分解。</small>:equipped?null:<small>分解可得 {spend(salvageValue(item))}{shards>0?` · 铭录残页 ${shards}`:''}</small>}
    {step&&cost?<div className="reliquary-forge">
      <p style={{margin:'4px 0'}}>{spend(cost)}{disc>0?`（本城 -${Math.round(disc*100)}%）`:''} · 成功率 {pity>=100?100:Math.round(step.chance*100)}%</p>
      <div style={{display:'flex',alignItems:'center',gap:8,fontSize:11,color:'var(--ao-muted)'}}>
        <span>匠魂保底</span>
        <div style={{flex:1,height:6,borderRadius:3,background:'rgba(255,255,255,.12)',overflow:'hidden'}}>
          <div style={{width:`${Math.min(100,pity)}%`,height:'100%',background:pity>=100?'var(--ao-jade)':'var(--ao-gold)'}}/>
        </div>
        <b>{pity}%</b>
      </div>
      <small>失败不降级不碎装，累计保底至 100% 下次必成。</small>
    </div>:null}
    {onInherit&&donor&&<div style={{marginTop:8,display:'flex',gap:6,alignItems:'center',flexWrap:'wrap'}}>
      <select value={donor.id} onChange={e=>setDonorId(e.target.value)} style={{fontSize:12,padding:'4px 6px'}}>
        {donors.map(d=><option key={d.id} value={d.id}>从 {gearName(d,job)} +{d.level} 继承</option>)}
      </select>
      <button type="button" className="small" disabled={!editable||gear.materials.iron<Math.ceil(GEAR_RULES.inheritIronCost*.7)}
        onClick={()=>onInherit(donor.id,item.id)}>继承强化（{GEAR_RULES.inheritIronCost} 炉铁起）</button><small>转出件归零，双方保底重置。</small>
    </div>}
    <RelicOaths job={job} gear={gear} item={item} editable={editable} onInscribe={onInscribe}/>
  </article>;
}

export function Gear(props:GearProps){
  const {gear,editable,codex=[],codexShards=0,forgePerk,onEquipBest,onBatchSalvage,onClaimOverflow,onCraftCodex}=props;
  const job=wielder(props);
  const [setFilter,filterSet]=useState<'all'|GearSetId>('all');
  const [tab,setTab]=useState<'bag'|'codex'|'build'|'supplies'|'soul'>('bag');
  const [slotFilter,setSlotFilter]=useState<'all'|GearSlot>('all');
  const [rarityFilter,setRarityFilter]=useState<'all'|GearRarity>('all');
  const [source,filterSource]=useState<'all'|'signed'|'loot'>('all');
  const [search,setSearch]=useState('');
  const [sortBy,setSortBy]=useState<'rarity'|'level'>('rarity');
  const [selectedId,select]=useState<string|null>(()=>gear?.items.find(it=>it.storyId&&it.storyId===props.initialStoryId)?.id??gear?.equipped.weapon??null);
  const [craftSlot,setCraftSlot]=useState<GearSlot>('weapon');
  const [craftSet,setCraftSet]=useState<GearSetId>('breaker');
  const [craftUnique,setCraftUnique]=useState(GEAR_UNIQUE_EFFECTS[0].id);

  const mode=props.campaign?.codexMode(craftUnique,craftSet);
  const base=props.campaign?.state.classId??(props.caster?'mage':'swordsman');
  const term=search.trim().toLocaleLowerCase();
  const candidates=(gear?.items??[]).filter(it=>
    (source==='all'||(source==='signed')===!!it.storyId)&&(setFilter==='all'||it.setId===setFilter)&&(rarityFilter==='all'||it.rarity===rarityFilter)&&
    (!term||[gearName(it,job),legacyStoryMark(it,base),it.storyId&&content.items[it.storyId]?.relic?.name,findUniqueEffect(it.uniqueEffectId)?.name,it.setId&&GEAR_SETS[it.setId].name,it.forgeSoul&&('炉魂'+forgeSouls[it.forgeSoul].name)].some(value=>value?.toLocaleLowerCase().includes(term))));
  const visible=candidates.filter(it=>slotFilter==='all'||it.slot===slotFilter)
    .sort((a,b)=>sortBy==='level'?(b.level-a.level||RARITY_ORDER[b.rarity]-RARITY_ORDER[a.rarity]):(RARITY_ORDER[b.rarity]-RARITY_ORDER[a.rarity]||b.level-a.level));
  const selected=visible.find(item=>item.id===selectedId)??visible[0];
  const activeFilters=[
    slotFilter!=='all'&&GEAR_SLOT_CONFIG[slotFilter].label,
    setFilter!=='all'&&GEAR_SETS[setFilter].name,
    rarityFilter!=='all'&&GEAR_RARITY_CONFIG[rarityFilter].label,
  ].filter(Boolean).join(' · ');
  function clearFilters(){filterSlot('all');setRarityFilter('all');filterSet('all');filterSource('all');setSearch('');}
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
  },[setFilter,slotFilter,rarityFilter,sortBy,selected?.id,tab]);
  const sets=gearBonuses(gear).counts,bound=oathRelic(gear);
  const soul=activeSoul({gear});
  const overflow=gear?.overflow??[],occupied=bagOccupancy(gear),signedCount=(gear?.items.length??0)-occupied;
  const plan=useMemo(()=>quickSalvagePlan(gear,'rare',props.caster),[gear,props.caster]);
  const fourSet=GEAR_SET_IDS.find(id=>sets[id]>=4);
  const twoSets=GEAR_SET_IDS.filter(id=>sets[id]>=2);
  const setSummary=fourSet?`${setNameplate[fourSet].title}（4件）`:twoSets.length?twoSets.map(id=>`${GEAR_SETS[id].name}×${sets[id]}`).join(' / '):'未成套';
  const oathActive=!!(bound&&gear?.oath&&gear.equipped[bound.slot]===bound.id);
  const oathSummary=bound&&gear?.oath?`${RELIC_OATHS[gear.oath.kind].name}${oathActive?'':'（休眠）'}`:'未刻铭';
  const activeKs=findKeystoneRune(props.campaign?.activeKeystone?.());
  const wornWeapon=gear?.items.find(it=>it.id===gear.equipped.weapon);
  const formTrait=weaponFormTrait(wornWeapon?.form);
  const v7BlessId=props.campaign?activeV7NpcBlessing(props.campaign.state):null;
  const legacyBless=props.campaign?activeBlessing(props.campaign.state):null;
  const blessSummary=v7BlessId?V7_NPC_BLESSINGS[v7BlessId].name:legacyBless?`${legacyBless.name}叮嘱`:'未戴叮嘱';

  return <section className="reliquary workshop-panel" data-unified-equipment aria-label="五部位装备">
    <WorkshopBanner>
      <h3>五部位行囊</h3><p className="gear-kicker">{signedCount} 件署名珍藏　·　掉落装备 {occupied}/{GEAR_RULES.capacity}</p>
      <div className="reliquary-materials">
        <img src={gearArt('crystal',job)} alt="" width={36} height={36} />
        <dl>
          {GEAR_MATERIALS.map(key=><div key={key}><dt>{GEAR_MATERIAL_LABELS[key]}</dt><dd>{gear?.materials[key]??0}</dd></div>)}
          <div><dt>铭录残页</dt><dd>{codexShards}</dd></div>
        </dl>
      </div>
      {forgePerk&&<small style={{color:'var(--ao-gold-bright)',display:'block'}}>本城锻炉专精：{forgePerk}</small>}
      {bound&&gear?.oath?<small className="oath-status" role="status">契铭：{RELIC_OATHS[gear.oath.kind].name} · {gearName(bound,job)} · {gear.equipped[bound.slot]===bound.id?'已生效':'休眠'}</small>:null}
      {editable?null:<small>返回城镇后可更换、强化或分解遗物。</small>}
    </WorkshopBanner>
    <div className="build-summary-strip" data-build-summary aria-label="构筑机制摘要带">
      <span className="build-summary-title">构筑摘要</span>
      <span className="build-summary-chip" data-summary-part="set" data-active={!!(fourSet||twoSets.length)||undefined}><small>套装</small><b>{setSummary}</b></span>
      <span className="build-summary-chip" data-summary-part="oath" data-active={oathActive||undefined}><small>契铭</small><b>{oathSummary}</b></span>
      {soul&&<span className="build-summary-chip" data-summary-part="soul" data-active><small>主魂</small><b>{forgeSouls[soul].name}</b></span>}
      <span className="build-summary-chip" data-summary-part="keystone" data-active={!!activeKs||undefined}><small>基石</small><b>{activeKs?activeKs.name:'未嵌基石'}</b></span>
      <span className="build-summary-chip" data-summary-part="form" data-active={!!formTrait||undefined}><small>形态</small><b>{formTrait?`${formTrait.name}·${formTrait.tag}`:'标准形态'}</b></span>
      <span className="build-summary-chip" data-summary-part="blessing" data-active={!!(v7BlessId||legacyBless)||undefined}><small>叮嘱</small><b>{blessSummary}</b></span>
    </div>
    <div className="workshop-tabs" role="group" aria-label="行囊分区">
      <button type="button" aria-pressed={tab==='bag'} className={`relic-open small ${tab==='bag'?'selected':''}`} onClick={()=>setTab('bag')}>装备 {gear?.items.length??0}</button>
      {props.supplies&&<button type="button" data-pack-supplies aria-pressed={tab==='supplies'} onClick={()=>setTab('supplies')}>物资与角色</button>}
      {props.campaign&&<button type="button" aria-pressed={tab==='build'} className={tab==='build'?'selected small':'small'} data-build-tab onClick={()=>setTab('build')}>套装与精炼 · 猎印 {props.campaign.state.huntSeals??0}</button>}
      {props.campaign&&<button type="button" aria-pressed={tab==='soul'} className={tab==='soul'?'selected small':'small'} data-soul-tab onClick={()=>setTab('soul')}>炉魂再锻</button>}
      {onCraftCodex&&<button type="button" aria-pressed={tab==='codex'} className={tab==='codex'?'selected small':'small'} onClick={()=>setTab('codex')}>图鉴定向合成（残页 {codexShards}/{GEAR_RULES.codexCraftShards}）</button>}
    </div>
    {tab==='bag'&&overflow.length>0&&<div style={{padding:'6px 8px',margin:'6px 0',borderRadius:4,background:'var(--ao-obsidian)',border:'1px solid var(--ao-gold-line)'}}>
      <small style={{color:'var(--ao-gold-bright)'}}>溢出暂存箱（史诗/神话防丢失，{overflow.length}/{GEAR_RULES.overflowCapacity}）：</small>
      <div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:4}}>
        {overflow.map(it=><button key={it.id} type="button" className="small" disabled={!editable||!onClaimOverflow||occupied>=GEAR_RULES.capacity}
          onClick={()=>onClaimOverflow?.(it.id)}>领取 {gearName(it,job)}</button>)}
      </div>
    </div>}
    {tab==='supplies'?props.supplies:tab==='soul'&&props.campaign?<SoulForge campaign={props.campaign} selected={selected?.id}/>:tab==='build'&&props.campaign?<BuildForge campaign={props.campaign} selected={selected?.id}/>:tab==='codex'&&onCraftCodex?<section className="relic-codex">
      <header className="codex-preview">
        <img src={gearArt(craftSlot,job)} alt=""/>
        <div><small>神话图鉴 · {GEAR_SLOT_CONFIG[craftSlot].label}</small>
          <h4>{GEAR_SETS[craftSet].name} · {findUniqueEffect(craftUnique)?.name}</h4></div>
        <span>已收录 {GEAR_UNIQUE_EFFECTS.filter(u=>codex.includes('u:'+u.id)).length} / {GEAR_UNIQUE_EFFECTS.length}</span>
      </header>
      <p style={{fontSize:12,color:'var(--ao-muted)'}}>分解史诗获 1 残页、神话获 3 残页。集齐 {GEAR_RULES.codexCraftShards} 枚铭录残页，可组合已收录的套装和特效。誓阶 30 获一次破例研究，可合成未收录的组合。</p>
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
        const count=candidates.filter(piece=>piece.slot===slot).length;
        const hint=active?'再次点击显示全部部位':'只看'+label;
        const fallback=props.campaign?.state&&({'weapon':content.items[base==='mage'?'pilgrim_staff':'pilgrim_sword'].name,'coat':content.items.pilgrim_coat.name} as Partial<Record<GearSlot,string>>)[slot];
        const name=item?gearName(item,job):(fallback?'基础 · '+fallback:'空位');
        return <button type="button" key={slot} aria-pressed={active} data-gear-slot={slot}
          data-worn={!!item||undefined} onClick={()=>filterSlot(active?'all':slot)}
          title={name+' · '+hint} aria-label={label+' · '+name+'，'+count+' 件，'+hint}>
          <img src={gearArt(slot,job)} alt="" width={44} height={44} />
          <span className="slot-tag"><b>{label}{item?.level?' +'+item.level:''}</b><em>{name}</em></span>
          <small aria-hidden="true">{count}</small>
        </button>;
      })}
    </div>
    <ul aria-label="已装备的套装" className="reliquary-sets">
      {GEAR_SET_IDS.filter(id=>sets[id]>0).map(id=>
        <li key={id} data-active={sets[id]>=2}><button type="button" aria-pressed={setFilter===id} onClick={()=>filterSet(setFilter===id?'all':id)}>{GEAR_SETS[id].name}　{sets[id]} 件 · {sets[id]>=4?'四件生效':sets[id]>=2?'距四件差 '+(4-sets[id]):'距两件差 1'}</button></li>)}
    </ul>
    {gear&&gear.items.length>0?<div className="reliquary-grid">
      <section className="reliquary-list" aria-label="统一装备列表">
        <header className="relic-filters">
          <h3>装备目录</h3><b role="status">{visible.length} / {gear.items.length}</b>
          <div className="gear-sources" role="group" aria-label="装备来源">{([['all','全部'],['signed','主线署名'],['loot','掉落与打造']] as const).map(([key,label])=><button key={key} type="button" data-gear-source={key} aria-pressed={source===key} onClick={()=>filterSource(key)}>{label}</button>)}</div>
          <label className="gear-search"><span>查找</span><input type="search" aria-label="查找装备" placeholder="名称、套装或词条" value={search} onChange={e=>setSearch(e.currentTarget.value)}/></label>
          <details className="gear-advanced"><summary>{activeFilters||'部位、品级与排序'}</summary><div>
          <select aria-label="套装筛选" value={setFilter} onChange={e=>filterSet(e.target.value as 'all'|GearSetId)}>
            <option value="all">全部套装</option>{GEAR_SET_IDS.map(id=><option key={id} value={id}>{GEAR_SETS[id].name} · {sets[id]} 件穿戴</option>)}
          </select>
          <select aria-label="部位筛选" value={slotFilter} onChange={e=>filterSlot(e.target.value as 'all'|GearSlot)}>
            <option value="all">全部部位</option>{GEAR_SLOTS.map(s=><option key={s} value={s}>{GEAR_SLOT_CONFIG[s].label}</option>)}
          </select>
          <select aria-label="品级筛选" value={rarityFilter} onChange={e=>setRarityFilter(e.target.value as 'all'|GearRarity)}>
            <option value="all">全部品级</option>{GEAR_RARITIES.map(r=><option key={r} value={r}>{GEAR_RARITY_CONFIG[r].label}</option>)}
          </select>
          <button type="button" className="small" onClick={()=>setSortBy(s=>s==='rarity'?'level':'rarity')}>{sortBy==='rarity'?'按品级':'按强化'}</button></div></details>
          {selected&&(activeFilters||term||source!=='all')&&<button type="button" className="reset-catalog" onClick={clearFilters}>清除筛选　×</button>}
        </header>
        <ul ref={list} key={setFilter+slotFilter+rarityFilter+sortBy}>{visible.map(item=><li key={item.id}>
          <button type="button" aria-pressed={item.id===selected?.id} data-relic-slot={item.slot} data-gear-id={item.id} data-story-id={item.storyId} onClick={e=>{select(item.id);if(typeof window!=='undefined'&&window.matchMedia?.('(max-width:730px)').matches){const host=e.currentTarget.closest('[data-unified-equipment]');requestAnimationFrame(()=>host?.querySelector<HTMLElement>('[data-detail-item]')?.focus());}}}
            style={{'--reliquary-rarity':GEAR_RARITY_CONFIG[item.rarity].color} as CSSProperties}>
            <img src={gearArt(item.slot,job)} alt="" width={36} height={36} loading="lazy" />
            <span>{item.storyId&&<em className="signed-tag">署名</em>}{item.forgeSoul&&<em className="soul-tag">{gear.soulId===item.id?'主魂':'刻魂'}</em>}{item.locked&&!item.storyId?'🔒 ':''}{gearName(item,job)}{item.level?' +'+item.level:''}</span>
            {gear.equipped[item.slot]===item.id?<small>已装备</small>:null}
          </button>
        </li>)}</ul>
      </section>
      {selected?<ItemDetail key={selected.id} {...props} gear={gear} item={selected} />:
        <div className="reliquary-empty relic-no-match">
          <p role="status">当前没有符合条件的{slotFilter==='all'?'遗物':GEAR_SLOT_CONFIG[slotFilter].label}。</p>
          <button type="button" onClick={clearFilters}>清除筛选</button>
        </div>}
    </div>:<section className="reliquary-empty first-armament">
      <img src={gearArt('weapon',job)} width={88} height={88} alt=""/>
      <div><h3>初始兵装已随身</h3>
       <p>初始兵装不占行囊。完成主线委托或拜访铁匠，收下第一件署名装备。</p>
       <p>想自己打造？去{DELVE_MODES.dungeon.name}收集遗物和炉铁，强化到 +1 后装备，即可刻铭。</p>
       {props.supplies&&<button type="button" className="small" onClick={()=>setTab('supplies')}>查看物资与角色 →</button>}
      </div>
    </section>}
    {editable&&!!gear?.items.length&&(onEquipBest||onBatchSalvage)&&<details className="pack-maintenance">
      <summary>全包整理 · 自动择优与批量分解</summary><div className="reliquary-actions">
        {onEquipBest&&<button type="button" data-equip-best onClick={onEquipBest} title="按单件评分，可能拆散套装">单件择优</button>}
        {onBatchSalvage&&<button type="button" disabled={!plan.ids.size} onClick={()=>onBatchSalvage('rare')}>分解闲置 · {plan.ids.size} 件</button>}
      </div>{onBatchSalvage&&<div className="salvage-preview"><b>{plan.ids.size?'可回收 '+spend(plan.gain):'暂无可批量分解的遗物'}</b>
        <span>仅收稀有及以下，不按当前筛选。保留署名、已装备、同部位推荐、锁定、强化、配装方案、保底与刻铭遗物。</span></div>}
    </details>}
    </>}
  </section>;
}
