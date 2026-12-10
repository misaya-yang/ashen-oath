import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  GEAR_ENHANCEMENT, GEAR_MATERIAL_LABELS, GEAR_MATERIALS, GEAR_RARITY_CONFIG, GEAR_RULES,
  GEAR_SET_IDS, GEAR_SETS, GEAR_SLOT_CONFIG, GEAR_SLOTS, GEAR_STAT_KEYS, GEAR_STAT_LABELS,
  type GearMaterials, type GearSlot, type GearStats,
} from '../data/gearConfig';
import {
  canEnhanceGear, equipGear, gearBonuses, gearName, itemGearStats, salvageValue, type GearItem, type GearState,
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

function ItemDetail({item,gear,editable,onEquip,onUnequip,onEnhance,onSalvage}:Omit<GearProps,'gear'>&{gear:GearState;item:GearItem}){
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
      {replaced?'替换 '+gearName(replaced):'佩戴后'} · {readStats(deltas)||'属性保持不变'}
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
  </article>;
}

export function Gear(props:GearProps){
  const {gear,editable}=props;
  const [selectedId,select]=useState<string|null>(null);
  const selected=gear?.items.find(item=>item.id===selectedId)??gear?.items[0];
  const sets=gearBonuses(gear).counts;
  return <section className="reliquary workshop-panel" aria-label="遗物装备">
    <WorkshopBanner>
      <h3>装备与强化</h3>
      <div className="reliquary-materials">
        <img src={gearArt('crystal')} alt="" width={36} height={36} />
        <dl>{GEAR_MATERIALS.map(key=><div key={key}><dt>{GEAR_MATERIAL_LABELS[key]}</dt><dd>{gear?.materials[key]??0}</dd></div>)}</dl>
      </div>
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
    </div>:<p className="reliquary-empty">尚未获得遗物。前往{DELVE_MODES.dungeon.name}搜集装备和强化材料。</p>}
  </section>;
}
