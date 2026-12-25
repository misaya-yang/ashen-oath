import {useEffect,useRef,useState} from 'react';
import {GEAR_RARITY_CONFIG,GEAR_SLOT_CONFIG,GEAR_STAT_KEYS,GEAR_STAT_LABELS,type GearStats} from '../data/gearConfig';
import type {Campaign} from '../domain/Campaign';
import {gearName,gearPower,itemGearStats,type GearItem} from '../domain/gear';
import {quarryDesk,quarryFee,quarryPreview,type QuarryDesk,type QuarryWork} from '../domain/quarry';
import {runtime} from '../game/Runtime';
import {gearArt} from './armamentArt';
import './quarry-forge.css';

type Stat=keyof GearStats;

function line(name:Stat,value:number){
  return GEAR_STAT_LABELS[name]+' +'+value+(name.endsWith('Pct')?'%':'');
}
function costs(base:boolean){
  return (base?'炉铁 '+quarryFee.iron:'铭尘 '+quarryFee.dust)+' · 烬魂 '+quarryFee.runes;
}
function change(before:GearItem,after:GearItem){
  const a=itemGearStats(before),b=itemGearStats(after);
  return GEAR_STAT_KEYS.filter(k=>a[k]!==b[k]).map(k=>{
    const unit=k.endsWith('Pct')?'%':'';
    return <span className={(a[k]??0)>(b[k]??0)?'gear-loss':'gear-gain'} key={k}>
      {GEAR_STAT_LABELS[k]} {a[k]??0}{unit} → {b[k]??0}{unit}
    </span>;
  });
}

export function QuarryForge({campaign:c}:{campaign:Campaign}){
  const desk=quarryDesk(c.state);
  return desk?<ForgeChoice key={desk.runId} desk={desk} c={c}/>:null;
}

function ForgeChoice({desk,c}:{desk:QuarryDesk;c:Campaign}){
  const s=c.state,g=s.gear!,job=s.profession??s.classId,slot=GEAR_SLOT_CONFIG[desk.slot].label;
  const [open,setOpen]=useState(false),[piece,pick]=useState('');
  const [done,record]=useState<{before:GearItem;after:GearItem}>();
  const box=useRef<HTMLDivElement>(null);
  const receipt=useRef<HTMLParagraphElement>(null);
  const item=desk.pieces.find(i=>i.id===piece)??desk.pieces[0];
  useEffect(()=>{
    const el=box.current;
    if(!el)return;
    if(open&&desk.used)receipt.current?.focus({preventScroll:true});
    if(el.closest('.native-expedition')){
      if(open)el.scrollIntoView({block:'nearest'});
    }else if(open&&!desk.used){
      el.scrollIntoView({block:'start'});
    }else{
      el.closest('.result-body')?.scrollTo({top:0});
    }
  },[open,desk.used]);
  const inVault=(it:GearItem)=>g.overflow?.includes(it);
  const usedBase=!!s.run?.events.quarryBase;
  return <div className="quarry-forge" data-quarry={desk.site.slug} ref={box}>
    {desk.used?<p role="status" tabIndex={-1} ref={receipt} data-quarry-receipt>
      {slot} · {usedBase?'淬胚':'刻纹'}完成　已付{costs(usedBase)}，炉印留存
      {done&&<span className="quarry-preview"><b>{gearName(done.after,job)} +{done.after.level}</b>
        {change(done.before,done.after)}
      </span>}
    </p>:item?<><button className="quarry-open" data-quarry-open type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <img src={gearArt(desk.slot,job)} width="36" height="36" alt=""/>
      <b>炉心余温 · {slot}</b><small>{desk.catchup?'破仪升档':'持印重访'} · 离场失效</small><span>{open?'收起':'选一件'} {open?'−':'＋'}</span>
    </button>
    {open&&<div className="quarry-bench">
      <select aria-label="本次淬炼的遗物" data-quarry-piece value={item.id} onChange={e=>pick(e.currentTarget.value)}>
        {desk.pieces.map((it,index)=><option key={it.id} value={it.id}>
          {index+1} · {it.id===desk.dropId?'本趟掉落 ':''}{it.id===g.equipped[desk.slot]?'已穿戴 ':inVault(it)?'溢出箱 ':''}
          {GEAR_RARITY_CONFIG[it.rarity].label} · {gearName(it,job)} +{it.level} · 战力 {gearPower(it,s.classId==='mage')}
        </option>)}
      </select>
      <QuarryOptions key={item.id} item={item} desk={desk} c={c} onDone={after=>record({before:item,after})}/>
    </div>}</>:<p>炉心余温 · 没有可处理的{slot}，须为未锁定的非署名史诗或神话。</p>}
  </div>;
}

function QuarryOptions({item,desk,c,onDone}:{item:GearItem;desk:QuarryDesk;c:Campaign;onDone:(after:GearItem)=>void}){
  const s=c.state,materials=s.gear!.materials;
  const [source,chooseFrom]=useState<Stat>(),[dest,chooseTo]=useState<Stat>();
  const [confirm,ask]=useState<number>();
  const baseItem=quarryPreview(desk,item,{kind:'base'});
  const [base,setBase]=useState(!!baseItem);
  const choices=GEAR_STAT_KEYS.filter(k=>item.affixes?.[k]).flatMap(from=>
    desk.lines.flatMap(to=>{
      const work={kind:'line',from,to} as const;
      const after=quarryPreview(desk,item,work);
      return after?[{work,after}]:[];
    }));
  const from=source??choices.find(v=>v.work.from===v.work.to)?.work.from??choices[0]?.work.from;
  const available=choices.filter(v=>v.work.from===from);
  const selected=available.find(v=>v.work.to===dest)??available[0];
  const target=base?baseItem:selected?.after;
  const action:QuarryWork|undefined=base?{kind:'base'}:selected?.work;
  const enough=s.runes>=quarryFee.runes&&(base?materials.iron>=quarryFee.iron:materials.dust>=quarryFee.dust);
  const ready=confirm===s.revision;
  const availableCost=(base?'炉铁 '+materials.iron:'铭尘 '+materials.dust)+' · 烬魂 '+s.runes;
  return <>
    <div className="quarry-modes">
      <button type="button" data-quarry-kind="base" aria-pressed={base} disabled={!baseItem} onClick={()=>{setBase(true);ask(undefined);}}>
        淬胚 <small>{baseItem?'成色 '+Math.floor(item.roll*100)+' → '+Math.floor(baseItem.roll*100):'成色已满'}</small>
      </button>
      <button type="button" data-quarry-kind="line" aria-pressed={!base} disabled={!choices.length} onClick={()=>{setBase(false);ask(undefined);}}>
        刻纹 <small>{desk.lines.map(k=>GEAR_STAT_LABELS[k]).join(' / ')}</small>
      </button>
    </div>
    {!base&&selected&&<div className="quarry-lines">
      <select data-quarry-from aria-label="替换的副词条" value={from} onChange={e=>{
        chooseFrom(e.currentTarget.value as Stat);chooseTo(undefined);ask(undefined);
      }}>
        {[...new Set(choices.map(v=>v.work.from))].map(k=><option key={k} value={k}>{line(k,item.affixes![k]!)}</option>)}
      </select>
      <span>→</span>
      <select data-quarry-to aria-label="刻入当地纹样" value={selected.work.to} onChange={e=>{chooseTo(e.currentTarget.value as Stat);ask(undefined);}}>
        {available.map(v=><option key={v.work.to} value={v.work.to}>{line(v.work.to,v.after.affixes![v.work.to]!)}</option>)}
      </select>
    </div>}
    {target&&action?<><div className="quarry-preview" aria-live="polite">
      {change(item,target)}
    </div>
    <small>追令 {desk.orders} / 2{desk.catchup?' · 破仪 +1 档':''} · {base?'成色 +'+desk.gain+'，上限 100':'刻入值达该品质上限的 '+desk.grade+'%'} · 只可改造一次，保留炉印和魂砂</small>
    {item.forgeSoul&&<small>本件已刻魂，余温改造会保留炉魂。</small>}
    <button type="button" className="quarry-apply" data-quarry-apply disabled={!enough} onClick={()=>{
      if(!ready){ask(s.revision);return;}
      ask(undefined);
      if(c.applyQuarry(desk.runId,item.id,action)){
        onDone(target);
        runtime.resultChime?.('reward');
      }
      else runtime.toast('战利品或材料已变化，请重新查看。');
    }}>
      {ready?'确认支付':base?'淬胚':'刻纹'}　{costs(base)}
    </button>
    {ready&&<button type="button" data-quarry-cancel onClick={()=>ask(undefined)}>取消支付</button>}
    {!enough&&<small>材料不足，现有{availableCost}</small>}</>:<small>成色和当地纹样均无可用提升，换一件试试。</small>}
  </>;
}
