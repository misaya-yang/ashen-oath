import {useState} from 'react';
import {crossings} from '../data/crossings';
import {GEAR_SETS,GEAR_SET_IDS,SET_NAMEPLATES} from '../data/gearConfig';
import type {Campaign} from '../domain/Campaign';
import {forgeCost,forgePlan,hasForgeMark} from '../domain/crossingForge';
import {gearBonuses,type GearItem} from '../domain/gear';
import {hybridFor,hybridHint,hybridTitle} from '../shared/hybridSets';
import {runtime} from '../game/Runtime';
import './crossing-forge.css';

export function CrossingForge({c,item}:{c:Campaign;item:GearItem}){
  const s=c.state,held=crossings.filter(site=>hasForgeMark(s,site.id));
  return <details className="cross-forge" data-forge-transfer>
    <summary>三印转套 <span>炉印 {held.length} / {crossings.length}</span></summary>
    <div>选一枚主印决定套装，再添两地炉印。保留部位、强化、词条与契铭，战装谱里的同件遗物也会改变。</div>
    <StampChoice key={item.id+'-'+item.setId} c={c} item={item}/>
  </details>;
}
function StampChoice({c,item}:{c:Campaign;item:GearItem}){
  const s=c.state,g=s.gear!;
  const held=crossings.filter(site=>hasForgeMark(s,site.id));
  const [target,pick]=useState((held.find(site=>site.set!==item.setId)??crossings.find(site=>site.set!==item.setId))!.id);
  const [support,setSupport]=useState<string[]>(()=>held.filter(x=>x.id!==target).slice(0,2).map(x=>x.id));
  const [confirmed,confirm]=useState<number>();
  const dest=crossings.find(site=>site.id===target)!;
  const quote=forgePlan(s,item.id,target,support);
  const worn=g.equipped[item.slot]===item.id;
  const resulting=worn?gearBonuses({...g,items:g.items.map(i=>i===item?{...i,setId:dest.set}:i)},s.classId):undefined;
  const mix=hybridFor(resulting?.counts),full=GEAR_SET_IDS.find(id=>(resulting?.counts[id]??0)>=4);
  const ready=confirmed===s.revision;
  const why=s.route!=='town'?'回城后可转套':item.storyId?'署名遗物保留原套装':item.locked?'请先解除遗物锁定':
    !hasForgeMark(s,target)?'主印未得 · 标准或挑战通关「'+dest.name+'」':
    support.length<2?'另选两处已点亮的炉印':!quote?'材料不足':undefined;
  return <>
    <div className="cross-forge__discs">{crossings.map(site=>{
      const primary=target===site.id,active=hasForgeMark(s,site.id);
      return <button key={site.id} type="button" data-stamp={site.slug} aria-pressed={primary}
        disabled={site.set===item.setId} data-lit={active} onClick={()=>{
          pick(site.id);confirm(undefined);
          setSupport(held.filter(x=>x!==site).slice(0,2).map(x=>x.id));
        }}>
        <b>{GEAR_SETS[site.set].name}</b><small>{site.name}</small>
        <span>{site.set===item.setId?'原套装':primary?'主印':active?'已点亮':'未得'}</span>
      </button>;
    })}</div>
    <div className="cross-forge__supports">辅印
      {held.filter(site=>site.id!==target).map(site=>
        <button type="button" key={site.id} aria-pressed={support.includes(site.id)} onClick={()=>{
          confirm(undefined);
          setSupport(support.includes(site.id)?support.filter(id=>id!==site.id):[...support.slice(-1),site.id]);
        }}>{support.includes(site.id)?'✓ ':''}{GEAR_SETS[site.set].name}</button>)}
      {support.length<2&&<span>还需 {2-support.length} 枚</span>}
    </div>
    <div className="cross-forge__preview">
      <strong>{item.setId?GEAR_SETS[item.setId].name:'散件'} → {GEAR_SETS[dest.set].name}</strong>
      {resulting?<small>转套后穿戴　{GEAR_SET_IDS.filter(id=>resulting.counts[id]).map(id=>GEAR_SETS[id].name+' ×'+resulting.counts[id]).join('　')}
        {mix?'　'+hybridTitle(mix)+' · '+hybridHint(mix):full?'　'+SET_NAMEPLATES[full].title:'　无四件共鸣或合契'}</small>:
        <small>当前未穿戴，转套后留在行囊。</small>}
      <small>消耗三印　铭尘 {g.materials.dust}/{forgeCost.dust}　核心 {g.materials.cores}/{forgeCost.cores}　烬魂 {s.runes}/{forgeCost.runes}</small>
      {ready&&<strong>本次消耗　{[target,...support].map(id=>GEAR_SETS[crossings.find(site=>site.id===id)!.set].name).join('、')}</strong>}
    </div>
    <button className="small" type="button" data-apply-stamps disabled={!!why} onClick={()=>{
      if(!ready){confirm(s.revision);return;}
      confirm(undefined);
      if(runtime.act(()=>c.transferSet(item.id,target,support),'转套完成 · '+GEAR_SETS[dest.set].name))runtime.resultChime?.('reward');
    }}>{why??(ready?'确认消耗三印与材料':'转为'+GEAR_SETS[dest.set].name+'套装')}</button>
  </>;
}
