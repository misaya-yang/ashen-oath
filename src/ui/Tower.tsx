import {useState} from 'react';
import {createPortal} from 'react-dom';
import {WATCHES,marks,orderCount,watchTarget,markKey,openWatch,towerMarks,towerToll,watchName} from '../data/tower';
import {freeLootSpace} from '../domain/gear';
import {GEAR_SLOT_CONFIG,GEAR_SLOTS,GEAR_SETS,type GearSlot} from '../data/gearConfig';
import {HUNTS} from '../data/hunts';
import {content} from '../data/content';
import {VAULT_PRESETS} from '../data/vaultEnemies';
import type {CampaignState,Expedition} from '../domain/types';
import {runtime} from '../game/Runtime';
import './tower.css';

export function TowerMap({state,band,select}:{state:CampaignState;band:number;select:(band:number)=>void}){
  const open=openWatch(state);
  if(!open)return <p>通关一次暮灯地窟，或达到 20 级后开启。</p>;
  const watch=WATCHES[band-1],order=HUNTS[watch.order];
  const chief=watch.chief in VAULT_PRESETS.bosses?VAULT_PRESETS.bosses[watch.chief as keyof typeof VAULT_PRESETS.bosses]:content.bosses[watch.chief];
  return <div className="tower-map">
    <select aria-label="选择塔段" id="tower-stage" value={band} onChange={e=>select(Number(e.target.value))}>
      {WATCHES.map((w,i)=><option key={w.name} disabled={i>=open} value={i+1}>
        {watchName(i+1)}　{i>=open?'未点亮':marks.filter(m=>state.claims[markKey(i+1,m)]).length+'/4'}
      </option>)}
    </select>
    <p><b>{chief.name}</b>　{GEAR_SETS[watch.set].name} · 史诗起</p>
    <p>{state.claims[markKey(band,'risk')]?'再次执火须挑战难度且破令两层才保底神话。':'首次执火通关保底神话。'}</p>
    <p>当值 · {order.captain}　{order.tell}</p>
    <div className="tower-marks">{marks.map(m=><span key={m} data-earned={state.claims[markKey(band,m)]||undefined}>{state.claims[markKey(band,m)]?'◆':'◇'} {towerMarks[m]}</span>)}</div>
    <p>通关时结算新灯印。首通得 3 枚铭录残页，其余每印 1 枚。跨线接招命中可得「截锋」。</p>
  </div>;
}

export function TowerFork({state,band,native}:{state:CampaignState;band:number;native:boolean}){
  const [target,select]=useState<GearSlot>();
  const run=state.run!;
  const price=towerToll(band),cores=state.gear?.materials.cores??0;
  const room=freeLootSpace(state.gear);
  const canPay=room>0&&cores>=price.cores&&state.runes>=price.runes;
  const set=GEAR_SETS[WATCHES[band-1].set].name;
  const repeat=state.claims[markKey(band,'risk')];
  const prize=!repeat?'神话':run.difficulty==='challenge'?'破令两层保底神话':'史诗起 · 神话 5%';
  function choose(choice:'rest'|'risk'){
    if(runtime.paused||!runtime.campaign?.chooseBrazier(choice,target))return;
    runtime.toast(choice==='rest'?'借火 · 跨门回复四分之一生命':'执火 · 击败守灯人，夺取「'+set+'」'+prize);
  }
  const fork=<aside className={'tower-fire'+(native?' mobile-fire':'')} aria-label="选择灯火">
    <h3>还剩三层，灯火留给谁？</h3>
    {run.events.watchOrders&&<section className="tower-target">
      <b>破令 {Math.min(orderCount(run),2)}/2　·　指定守灯人掉落部位</b>
      <p>打断号手或避开标线，每层至多一印。未集齐仍按原规则掉落。</p>
      <div role="group" aria-label="指定掉落部位">
        <button type="button" aria-pressed={!target} onClick={()=>select(undefined)}>补缺</button>
        {GEAR_SLOTS.map(slot=><button key={slot} type="button" aria-pressed={target===slot}
          onClick={()=>select(slot)}>{GEAR_SLOT_CONFIG[slot].label}</button>)}
      </div>
    </section>}
    <button type="button" data-tower-rest onClick={()=>choose('rest')}>
      <b>借火 · 疗伤</b><span>进下一层回复 25% 最大生命</span><small>免费　·　{set} 史诗起</small>
    </button>
    <button type="button" data-tower-risk disabled={!canPay} onClick={()=>choose('risk')}>
      <b>执火 · {set} {prize}</b><span>余敌生命 +18%　伤害 +22%</span>
      <small>付 {price.runes} 烬魂、{price.cores} 核心 · 败退不返还</small>
    </button>
    {room===0?<small>行囊和溢出箱已满，只可借火。掉落将自动分解。</small>:!canPay?<small>持有 {state.runes} 烬魂与 {cores} 核心，尚不足以执火。</small>:room<9?<small>执火后最后一格留给守灯人，多余掉落自动分解。</small>:null}
  </aside>;
  return native?createPortal(fork,document.body):fork;
}

export function towerReceipt(run:Expedition,band:number){
  const earned=marks.filter(m=>run.events[markKey(band,m)]);
  const target=watchTarget(run);
  const lead=target?(orderCount(run)>=2?'破令成功 · 定向'+GEAR_SLOT_CONFIG[target].label+'。':'破令未满 · 按原规则掉落。'):'';
  if(!earned.length)return lead+'该段已点亮，灯印可分趟补齐。';
  return lead+'新灯印 · '+earned.map(m=>towerMarks[m]).join(' / ')+'　铭录残页 +'+(earned.length+(earned.includes('clear')?2:0))+'。';
}
