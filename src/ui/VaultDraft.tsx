import {TowerFork} from './Tower';
import {GEAR_SLOT_CONFIG} from '../data/gearConfig';
import {orderCount,watchTarget,waitingAtBrazier} from '../data/tower';
import {createPortal} from 'react-dom';
import {useEffect,useMemo,useState,type CSSProperties} from 'react';
import {runtime,type UiState} from '../game/Runtime';
import {BINDINGS,keyLabel,remappable} from '../game/combat/bindings';
import {BOON_PAIRS,boonOffers,draftedBoons,edictGift,pairFor,partnerOf,VAULT_BOONS,type BoonPair,type VaultBoon} from '../data/vaultBoons';
import {activeEdict,isEdictWave,pendingEdict} from '../data/delveEdicts';
import type {Expedition} from '../domain/types';
import './vault-draft.css';

function sigil(id:VaultBoon):CSSProperties{
  const {frame,color}=VAULT_BOONS[id];
  return {backgroundPosition:(frame%4)*100/3+'% '+Math.floor(frame/4)*50+'%','--hue':color} as CSSProperties;
}

function spirit(pair:BoonPair):CSSProperties{
  return {backgroundImage:'url("assets/vault/confluence.webp")',backgroundPosition:pair.frame*50+'% 0%'};
}

function choose(id:VaultBoon){
  if(runtime.paused||!runtime.campaign?.chooseBoon(id))return;
  const pair=pairFor(id),linked=draftedBoons(runtime.campaign.state.run).includes(partnerOf(id));
  runtime.toast(linked?'共鸣 · '+pair.name+'　'+pair.description:'获得赐福 · '+VAULT_BOONS[id].name+'　下间生效');
}

const lampCalls:Record<string,string>={
 'vault-1':'有人困在地底了。留一盏灯，给他们认路。',
 'vault-3':'烛匣里有张旧图，第二盏灯标在这里。',
 'vault-5':'“看见了！再点一盏，我们跟着你走！”',
};
function BoonOffer({signature,native,taken,story}:{signature:string;native:boolean;taken:readonly VaultBoon[];story?:string}){
  const options=useMemo(()=>signature.split(',') as VaultBoon[],[signature]);
  const [open,setOpen]=useState(true);
  const fixedKeys=[BINDINGS.pause[0],BINDINGS.map[0]];
  const reserved=new Set<string>([...fixedKeys,...remappable.map(c=>runtime.input?.keyboardFor(c)??BINDINGS[c][0])]);
  const keys=[...'ZXCVFGHMYRT4567890'].map(c=>(/\d/.test(c)?'Digit':'Key')+c).filter(code=>!reserved.has(code)).slice(0,options.length);
  const shortcut=keys.join(',');
  useEffect(()=>{
    if(native)return;
    const active=shortcut.split(',');
    const onKey=(e:KeyboardEvent)=>{
      if(e.defaultPrevented||e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
      const id=options[active.indexOf(e.code)];
      if(!id)return;
      e.preventDefault();choose(id);
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[shortcut,options,native]);
  const buttons=options.map((id,i)=>{
    const boon=VAULT_BOONS[id],pair=pairFor(id),other=partnerOf(id),linked=taken.includes(other);
    return <button type="button" key={id} data-boon={id} data-resonance={linked?pair.name:undefined}
      aria-keyshortcuts={!native?keyLabel(keys[i]):undefined} onClick={()=>choose(id)} style={{'--hue':boon.color} as CSSProperties}>
      <i style={sigil(id)} aria-hidden="true"/><span><b>{boon.name}</b><em>{boon.trigger}</em>
      {!native&&keys[i]&&<kbd>{keyLabel(keys[i])}</kbd>}
      <small>{boon.description}</small></span>
      <div className="pair-recipe" style={{'--spirit':pair.color} as CSSProperties}>
        <i style={spirit(pair)} aria-hidden="true"/><div><strong>{linked?'激活':'配「'+VAULT_BOONS[other].name+'」'} · {pair.name}</strong>
        <small>{pair.description}</small></div>
      </div>
    </button>;
  });
  if(native)return createPortal(<aside className="touch-draft" data-open={open||undefined} aria-label="选择本局赐福">
    {open?<><header><div><strong>余火赐福</strong><p>{story??'任选一枚 · 下间生效'}</p></div>
      <button type="button" onClick={()=>setOpen(false)}>暂不选</button></header>
      <div className="draft-choices">{buttons}</div></>
    :<button type="button" className="touch-draft-return" onClick={()=>setOpen(true)}>余火赐福 · 尚未选择</button>}
   </aside>,document.body);
  return <section aria-label="选择本局赐福" className="vault-draft">
    <div className="draft-heading"><b>余火赐福</b><span>{story&&story+'　·　'}择一带入下一间　·　本次远征有效</span></div>
    <div className="draft-choices">{buttons}</div>
  </section>;
}

const edictNames={strike:'先斩',watch:'留灯'} as const;
function EdictReadout({run,drafted,remaining}:{run:Expedition;drafted:readonly VaultBoon[];remaining?:number}){
  if(!isEdictWave(run.delve))return null;
  const outcome=pendingEdict(run);
  const prize=(side:keyof typeof edictNames)=>VAULT_BOONS[edictGift(side,drafted)].name;
  const hasFallen=!!run.slain[run.room]?.length;
  const title=outcome==='missed'?'未夺契':outcome?edictNames[outcome]+'成契':'精英夺契';
  const note=outcome==='missed'?'照常通行，无额外借契。':outcome?'下一波借「'+prize(outcome)+'」':
     hasFallen?'把金字精英独留最后：借「'+prize('watch')+'」':'先单独斩金字精英：'+prize('strike')+'　／　独留最后：'+prize('watch');
  return <aside className="endless-edict" data-endless-edict={outcome??(hasFallen?'hold':'open')} aria-label="无尽夺契">
    <strong>{title}{remaining!==undefined&&remaining>0&&<small>　余敌 {remaining}</small>}</strong><span>{note}</span>
  </aside>;
}

export function VaultDraft({view,native}:{view:UiState;native:boolean}){
  const run=view.campaign?.run;
  if(view.scene!=='Dungeon'||view.campaign?.route!=='dungeon'||!run?.delve||!view.combat||
    view.combat.player.dead||!view.focused||view.panels.length)return null;
  if(run.delve.mode==='tower'&&waitingAtBrazier(run)&&!view.combat.awakening&&!view.combat.hitstop&&runtime.campaign?.roomClear())
    return <TowerFork state={view.campaign} band={run.delve.band} native={native}/>;
  const target=watchTarget(run);
  const taken=draftedBoons(run);
  const style=activeEdict(run),gift=style?edictGift(style,taken):undefined;
  const pairs=BOON_PAIRS.filter(pair=>pair.parts.every(id=>taken.includes(id)||gift===id));
  const offered=boonOffers(run);
  const options=offered.length&&!view.combat.awakening&&!view.combat.hitstop&&runtime.campaign?.roomClear()?offered:[];
  return <><EdictReadout run={run} drafted={taken} remaining={view.combat.encounter?.remaining}/>{(taken.length>0||gift||target)&&<aside className="vault-boons" aria-label="本局赐福">
    {target&&<span className="watch-target">{GEAR_SLOT_CONFIG[target].label} · 破令 {Math.min(2,orderCount(run))}/2</span>}
    {taken.map(id=><span key={id} title={VAULT_BOONS[id].description}><i style={sigil(id)}/>{VAULT_BOONS[id].name}</span>)}
    {gift&&<span className="edict-gift" data-edict-gift={gift} title={VAULT_BOONS[gift].description+' 仅本波生效。'}><i style={sigil(gift)}/>借 · {VAULT_BOONS[gift].name}<small>仅本波</small></span>}
    {pairs.map(pair=><b key={pair.name} className="pair-mark" title={pair.description} style={{color:pair.color}}>
      <i style={spirit(pair)}/>{pair.name}</b>)}
  </aside>}
    {options.length>0&&<BoonOffer key={run.id+':'+run.room} story={run.delve.mode==='dungeon'?lampCalls[run.room]:undefined} taken={taken} signature={options.join(',')} native={native}/>}
  </>;
}
