import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  GEAR_ENHANCEMENT, GEAR_MATERIAL_LABELS, GEAR_MATERIALS, GEAR_RARITY_CONFIG, GEAR_RULES,
  GEAR_SET_IDS, GEAR_SETS, GEAR_SLOT_CONFIG, GEAR_SLOTS, GEAR_STAT_KEYS, GEAR_STAT_LABELS,
  RELIC_OATH_IDS, RELIC_OATH_LEVELS, RELIC_OATHS, type RelicOath, type GearMaterials, type GearSlot, type GearStats,
} from '../data/gearConfig';
import {
  canEnhanceGear, equipGear, gearBonuses, gearName, itemGearStats, oathRelic, oathTier, salvageValue, type GearItem, type GearState,
} from '../domain/gear';
import { asset } from './components';
import { DELVE_MODES } from '../data/delves';
import './gear.css';

interface GearProps {
  gear:GearState|undefined;
  editable:boolean;
  onEquip:(id:string)=>void;
  onUnequip:(slot:GearSlot)=>void;
  onSalvage:(id:string)=>void;
  onEnhance:(id:string)=>void;
  onInscribe:(id:string,kind:RelicOath|null)=>void;
}

const gearArt=(slot:GearSlot|'crystal')=>asset('reliquary/'+slot+'.webp');
const spend=(materials:GearMaterials)=>GEAR_MATERIALS
  .filter(key=>materials[key]>0)
  .map(key=>GEAR_MATERIAL_LABELS[key]+' '+materials[key])
  .join(' · ');
const statNumber=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1,signDisplay:'exceptZero'});
export function WorkshopBanner({children}: {children:ReactNode}){
  return <div className="workshop-banner">
    <img className="workshop-painting" src={asset('ui/reliquary-forge.webp')} alt="" width={1320} height={440} />
    <div className="workshop-banner-content">{children}</div>
  </div>;
}

function readStats(stats:Partial<GearStats>):string {
  return GEAR_STAT_KEYS.flatMap(key=>{
    const amount=stats[key];
    return amount?[GEAR_STAT_LABELS[key]+' '+statNumber.format(amount)+(key.endsWith('Pct')?'%':'')]:[];
  }).join(' · ');
}

function RelicOaths({gear,item,editable,onInscribe}:Pick<GearProps,'editable'|'onInscribe'>&{gear:GearState;item:GearItem}){
  const tier=oathTier(item.level),index=Math.max(0,tier-1),bound=oathRelic(gear),same=bound?.id===item.id;
  const equipped=gear.equipped[item.slot]===item.id;
  return <section className="reliquary-oaths" aria-label="遗物契铭">
    <header><h4>契铭</h4><small>一枚印，只系一件遗物</small></header>
    <p>{!tier?'把这件遗物强化至 +1，再装备，即可刻铭。':!equipped?'装备这件遗物后，可在城里刻铭。':bound&&!same?'在此刻铭会解开「'+gearName(bound)+'」的旧铭。':'在城里可免费改刻或抹去；卸下遗物后，收益与代价一并休眠。'}</p>
    <div className="oath-choices">{RELIC_OATH_IDS.map(kind=>{
      const rule=RELIC_OATHS[kind],chosen=same&&gear.oath?.kind===kind;
      return <button type="button" key={kind} data-relic-oath={kind} aria-pressed={chosen}
        disabled={!editable||!tier||!equipped||chosen} onClick={()=>onInscribe(item.id,kind)}>
        <strong>{rule.name}{chosen?(equipped?' · 已生效':' · 休眠'):''}</strong>
        <span>{kind==='siphon'?'生命上限 −'+rule.costPct+'%。每招首次打出未被格挡的直接伤害，按实伤 '+rule.yield[index]+'% 回血。':'气力上限 −'+rule.costPct+'%。命中未被挡下，收招前接技能、重击或防御，返 '+rule.yield[index]+' 气力（间隔 0.65 秒）。'}</span>
      </button>;
    })}</div>
    <footer><small>{tier<RELIC_OATH_LEVELS.length?'下一档 +'+RELIC_OATH_LEVELS[tier]+'：饮烬 '+RELIC_OATHS.siphon.yield[tier]+'% / 回梭 '+RELIC_OATHS.weave.yield[tier]+' 气力':'契铭已达最高档'}{!tier?' · 首次强化必成':''}</small>
      {same?<button type="button" data-clear-oath disabled={!editable} onClick={()=>onInscribe(item.id,null)}>抹去契铭</button>:null}</footer>
  </section>;
}

function ItemDetail({item,gear,editable,onEquip,onUnequip,onEnhance,onSalvage,onInscribe}:Omit<GearProps,'gear'>&{gear:GearState;item:GearItem}){
  const {label,color}=GEAR_RARITY_CONFIG[item.rarity];
  const equipped=gear.equipped[item.slot]===item.id;
  const step=GEAR_ENHANCEMENT[item.level];
  const active=gearBonuses(gear);
  const pending=equipGear(gear,item.id);
  const compare=pending?gearBonuses(pending):null;
  const replaced=gear.items.find(piece=>piece.id===gear.equipped[item.slot]);
  const deltas:Partial<GearStats>={};
  if(compare)for(const key of GEAR_STAT_KEYS)deltas[key]=compare.stats[key]-active.stats[key];
  return <article className="reliquary-detail">
    <header>
      <div className="reliquary-item-art"><img src={gearArt(item.slot)} alt="" width={82} height={82} /></div>
      <div>
        <small style={{color}}>{label} · {GEAR_SLOT_CONFIG[item.slot].label}{equipped?' · 已装备':''}</small>
        <h3>{gearName(item)}{item.level>0?' +'+item.level:''}</h3>
      </div>
    </header>
    <p>{readStats(itemGearStats(item))}</p>
    {compare?<p className="reliquary-contrast">
      {replaced?'替换 '+gearName(replaced):'佩戴后'} · 装备与套装：{readStats(deltas)||'属性保持不变'}
      {gear.oath&&replaced?.id===gear.oath.id?'；原契铭将休眠':''}{gear.oath?.id===item.id?'；本件契铭将生效':''}
    </p>:null}
    {item.setId?<dl className="reliquary-set">
      <div><dt>2 件</dt><dd data-active={active.counts[item.setId]>=2}>{readStats(GEAR_SETS[item.setId].bonus2)}</dd></div>
      <div><dt>4 件</dt><dd data-active={active.counts[item.setId]>=4}>{readStats(GEAR_SETS[item.setId].bonus4)}</dd></div>
    </dl>:null}
    <div className="reliquary-actions">
      {equipped?<button type="button" disabled={!editable} onClick={()=>onUnequip(item.slot)}>卸下</button>
        :<button type="button" className="primary" disabled={!editable} onClick={()=>onEquip(item.id)}>装备</button>}
      <button type="button" disabled={!editable||equipped} onClick={()=>onSalvage(item.id)}>分解</button>
      <button type="button" disabled={!editable||!canEnhanceGear(gear,item)} onClick={()=>onEnhance(item.id)}>
        {step?'强化至 +'+(item.level+1):'强化已满'}
      </button>
    </div>
    {equipped?null:<small>分解可得 {spend(salvageValue(item))}</small>}
    {step?<p className="reliquary-forge">
      {spend(step.cost)} · 成功率 {Math.round(step.chance*100)}%<br />
      失败消耗材料，保留装备与当前强化等级。
    </p>:null}
    <RelicOaths gear={gear} item={item} editable={editable} onInscribe={onInscribe}/>
  </article>;
}

export function Gear(props:GearProps){
  const {gear,editable}=props;
  const [selectedId,select]=useState<string|null>(null);
  const selected=gear?.items.find(item=>item.id===selectedId)??gear?.items[0];
  const sets=gearBonuses(gear).counts,bound=oathRelic(gear);
  return <section className="reliquary workshop-panel" aria-label="遗物装备">
    <WorkshopBanner>
      <h3>装备与强化</h3>
      <div className="reliquary-materials">
        <img src={gearArt('crystal')} alt="" width={36} height={36} />
        <dl>{GEAR_MATERIALS.map(key=><div key={key}><dt>{GEAR_MATERIAL_LABELS[key]}</dt><dd>{gear?.materials[key]??0}</dd></div>)}</dl>
      </div>
      {bound&&gear?.oath?<small className="oath-status" role="status">契铭：{RELIC_OATHS[gear.oath.kind].name} · {gearName(bound)} · {gear.equipped[bound.slot]===bound.id?'已生效':'休眠'}</small>:null}
      {editable?null:<small>返回城镇后可更换、强化或分解遗物。</small>}
    </WorkshopBanner>
    <div className="reliquary-equipped" aria-label="装备槽">
      {GEAR_SLOTS.map(slot=>{
        const item=gear?.items.find(piece=>piece.id===gear.equipped[slot]);
        return <button type="button" key={slot} disabled={!item} onClick={()=>item&&select(item.id)} title={item?gearName(item):undefined}
          aria-label={item?GEAR_SLOT_CONFIG[slot].label+' '+gearName(item):'空置 '+GEAR_SLOT_CONFIG[slot].label}>
          <img src={gearArt(slot)} alt="" width={44} height={44} />
          <span>{GEAR_SLOT_CONFIG[slot].label}{item?.level?' +'+item.level:''}</span>
        </button>;
      })}
    </div>
    <ul aria-label="已装备的套装" className="reliquary-sets">
      {GEAR_SET_IDS.filter(id=>sets[id]>0).map(id=>
        <li key={id} data-active={sets[id]>=2}>{GEAR_SETS[id].name} {sets[id]} 件{sets[id]>=4?' · 完整套装':sets[id]>=2?' · 套装生效':''}</li>)}
    </ul>
    {gear&&selected?<div className="reliquary-grid">
      <section className="reliquary-list" aria-label="遗物背包">
        <header><h3>遗物背包</h3><b>{gear.items.length} / {GEAR_RULES.capacity}</b></header>
        <ul>{gear.items.map(item=><li key={item.id}>
          <button type="button" aria-pressed={item.id===selected.id} onClick={()=>select(item.id)}
            style={{'--reliquary-rarity':GEAR_RARITY_CONFIG[item.rarity].color} as CSSProperties}>
            <img src={gearArt(item.slot)} alt="" width={36} height={36} loading="lazy" />
            <span>{gearName(item)}{item.level?' +'+item.level:''}</span>
            {gear.equipped[item.slot]===item.id?<small>已装备</small>:null}
          </button>
        </li>)}</ul>
      </section>
      <ItemDetail {...props} gear={gear} item={selected} />
    </div>:<p className="reliquary-empty">尚未获得遗物。前往{DELVE_MODES.dungeon.name}搜集装备和强化材料。第一件遗物强化至 +1 就能刻铭，带回主线也生效。</p>}
  </section>;
}
