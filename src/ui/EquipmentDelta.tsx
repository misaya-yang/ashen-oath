import type {PlayerStats} from '../shared/types';
import './equipment-delta.css';
export const statNumber=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1,signDisplay:'exceptZero'});

// Use the very same assembled loadout as the next fight: a signed piece can
// change a flat story stat, an oath, an attribute cap or the old save's imprint.
const sheetStats:ReadonlyArray<[keyof PlayerStats,string,number,string]>=[
  ['attack','攻击',1,''],['maxHp','生命上限',1,''],['defense','减伤',100,' 个百分点'],
  ['maxStamina','气力上限',1,''],['maxMana','星辉上限',1,''],['speed','移速',1,''],
  ['poise','架势伤害',100,' 个百分点'],['critChance','暴击率',100,' 个百分点'],
  ['critDamage','暴击伤害',100,' 个百分点'],['cdr','冷却缩减',100,' 个百分点'],['elemDamage','元素增伤',100,' 个百分点'],
  ['staminaRegen','每秒回气',1,''],['manaRegen','每秒回星辉',1,''],
];
const total=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1});
export function SheetDelta({before,after,detailed=false}:{before:PlayerStats;after:PlayerStats;detailed?:boolean}){
  const lines=sheetStats.flatMap(([k,label,mul,unit])=>{
    const value=Math.round(((after[k]??0)-(before[k]??0))*mul*10)/10;
    const read=(stats:PlayerStats)=>total.format((stats[k]??0)*mul)+(mul===100?'%':'');
    return value?[{k,label,value,unit,from:read(before),to:read(after)}]:[];
  });
  if(detailed&&lines.length)return <span className="sheet-compare" data-equipment-impact>
    {lines.map(({k,label,value,unit,from,to})=>
     <span key={k} data-stat-change={k} data-value={value} className={value>0?'gear-gain':'gear-loss'}>
      <span>{label}</span> <span>{from} → <strong>{to}</strong></span> <b>{statNumber.format(value)}{unit}</b>
     </span>)}
  </span>;
  return <span data-equipment-impact>{lines.length?lines.map(({k,label,value,unit},i)=><span key={k} data-stat-change={k} data-value={value} className={value>0?'gear-gain':'gear-loss'}>{i?' · ':''}{label} {statNumber.format(value)}{unit}</span>):'面板属性不变'}</span>;
}

