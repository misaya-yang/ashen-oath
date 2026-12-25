import {TowerFork} from './Tower';
import {GEAR_SLOT_CONFIG} from '../data/gearConfig';
import {orderCount,watchTarget,waitingAtBrazier} from '../data/tower';
import {createPortal} from 'react-dom';
import {useEffect,useMemo,useState,type CSSProperties} from 'react';
import {runtime,type UiState} from '../game/Runtime';
import {BINDINGS,keyLabel,remappable} from '../game/combat/bindings';
import {acceptEndlessAscension,BOON_PAIRS,boonOffers,boonTier,draftedBoons,edictGift,endlessAscensionOffers,pairFor,partnerOf,VAULT_BOONS,type BoonArchetype,type BoonPair,type EndlessAscensionOption,type VaultBoon} from '../data/vaultBoons';
import {activeEdict,isEdictWave,pendingEdict} from '../data/delveEdicts';
import {cursedBargainOffers,type CursedBargainDef} from '../data/v7ArenaMechanics';
import {vowRank} from '../data/v7Endgame';
import type {Expedition} from '../domain/types';
import './vault-draft.css';

export const CURSED_BARGAIN_OPEN_EVENT='ashen:cursed-bargain-open';
export const CURSED_BARGAIN_RESOLVED_EVENT='ashen:cursed-bargain-resolved';

const ARCHETYPE_PILL:Record<BoonArchetype,CSSProperties>={
  skill_mod:{
    display:'inline-block',marginLeft:6,padding:'1px 6px',borderRadius:2,
    fontSize:10,lineHeight:1.35,fontWeight:600,letterSpacing:1,verticalAlign:'middle',
    color:'#fde68a',background:'rgba(66,44,14,0.88)',border:'1px solid rgba(217,155,56,0.75)',
  },
  rule_flip:{
    display:'inline-block',marginLeft:6,padding:'1px 6px',borderRadius:2,
    fontSize:10,lineHeight:1.35,fontWeight:600,letterSpacing:1,verticalAlign:'middle',
    color:'#f3d0ff',background:'rgba(48,18,62,0.88)',border:'1px solid rgba(192,132,252,0.72)',
  },
  resonance:{
    display:'inline-block',marginLeft:6,padding:'1px 6px',borderRadius:2,
    fontSize:10,lineHeight:1.35,fontWeight:600,letterSpacing:1,verticalAlign:'middle',
    color:'#99f6e4',background:'rgba(14,44,48,0.88)',border:'1px solid rgba(94,234,212,0.72)',
  },
};

const TIER_BADGE:CSSProperties={
  display:'inline-block',marginLeft:4,padding:'0 4px',borderRadius:2,
  fontSize:10,lineHeight:1.3,fontWeight:700,fontStyle:'normal',
  color:'#1b1408',background:'linear-gradient(135deg,#fde68a,#d4a348)',
};

const ASCEND_KIND_META:Record<EndlessAscensionOption['kind'],{label:string;accent:string;bg:string}>={
  upgrade:{label:'升华强化',accent:'#f5c86b',bg:'linear-gradient(90deg,#3d2b0bcc,#1a140a88)'},
  swap:{label:'易契共鸣',accent:'#c084fc',bg:'linear-gradient(90deg,#311245cc,#160f1e88)'},
  purify:{label:'净烬续航',accent:'#5eead4',bg:'linear-gradient(90deg,#0c3633cc,#0d191c88)'},
};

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

function chooseAscension(opt:EndlessAscensionOption){
  const campaign=runtime.campaign;
  const run=campaign?.state.run;
  if(runtime.paused||!campaign||!run||!campaign.roomClear())return;
  if(!acceptEndlessAscension(run,opt.id))return;
  if(opt.kind==='purify'&&runtime.combat){
    const p=runtime.combat.snapshot.player;
    if(!p.dead){
      p.hp=Math.min(p.maxHp,p.hp+Math.round(p.maxHp*.35));
      if(p.statuses.ashSeal)p.statuses.ashSeal=0;
      if(p.statuses.slow)p.statuses.slow=0;
      if(p.statuses.burn)p.statuses.burn=0;
    }
  }
  campaign.state={...campaign.state,revision:campaign.state.revision+1};
  campaign.save();
  runtime.sceneBridge?.checkpoint?.();
  runtime.sceneBridge?.refresh?.();
  runtime.publish();
  runtime.toast(`无尽升华 · ${opt.title}`);
}

function pickBargain(bargain:CursedBargainDef){
  if(runtime.paused||!runtime.campaign?.resolveCursedBargain(bargain.id))return;
  window.dispatchEvent(new CustomEvent(CURSED_BARGAIN_RESOLVED_EVENT,{detail:{bargainId:bargain.id}}));
  runtime.toast(`血誓已成 · ${bargain.title}　${bargain.rewardLabel}`);
}

function skipBargain(altar:{id:string;x:number;y:number}){
  if(runtime.paused||!runtime.campaign)return;
  runtime.campaign.inspectObject(altar.id,{x:altar.x,y:altar.y});
  runtime.sceneBridge?.refresh?.();
  runtime.toast('暂不缔誓 · 封烛微明，前路已开。');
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
    return <button type="button" key={id} data-boon={id} data-archetype={boon.archetype} data-resonance={linked?pair.name:undefined}
      aria-keyshortcuts={!native?keyLabel(keys[i]):undefined} onClick={()=>choose(id)} style={{'--hue':boon.color} as CSSProperties}>
      <i style={sigil(id)} aria-hidden="true"/><span><b>{boon.name}</b><em>{boon.trigger}</em>
      <strong className="boon-archetype-pill" data-archetype-pill={boon.archetype} style={ARCHETYPE_PILL[boon.archetype]}>{boon.archetypeLabel}</strong>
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

function EndlessAscensionOffer({wave,offers,native}:{wave:number;offers:readonly EndlessAscensionOption[];native:boolean}){
  const [open,setOpen]=useState(true);
  const fixedKeys=[BINDINGS.pause[0],BINDINGS.map[0]];
  const reserved=new Set<string>([...fixedKeys,...remappable.map(c=>runtime.input?.keyboardFor(c)??BINDINGS[c][0])]);
  const keys=[...'ZXCVFGHMYRT4567890'].map(c=>(/\d/.test(c)?'Digit':'Key')+c).filter(code=>!reserved.has(code)).slice(0,offers.length);
  const shortcut=keys.join(',');
  useEffect(()=>{
    if(native||!open)return;
    const active=shortcut.split(',');
    const onKey=(e:KeyboardEvent)=>{
      if(e.defaultPrevented||e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
      const picked=offers[active.indexOf(e.code)];
      if(!picked)return;
      e.preventDefault();chooseAscension(picked);
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[shortcut,offers,native,open]);

  const cards=offers.map((opt,i)=>{
    const meta=ASCEND_KIND_META[opt.kind];
    const previewBoon=opt.newBoon??opt.targetBoon;
    const archetype=previewBoon?VAULT_BOONS[previewBoon].archetype:undefined;
    return <button type="button" key={opt.id} className="bargain-card"
      data-ascension-id={opt.id} data-ascension-kind={opt.kind}
      aria-keyshortcuts={!native&&keys[i]?keyLabel(keys[i]):undefined}
      onClick={()=>chooseAscension(opt)}
      style={{borderColor:meta.accent,minHeight:native?44:128}}>
      <div className="bargain-card-top">
        <b style={{color:meta.accent}}>{opt.title}</b>
        {!native&&keys[i]&&<kbd>{keyLabel(keys[i])}</kbd>}
      </div>
      <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
        <em style={{display:'inline-block',padding:'2px 7px',borderRadius:2,fontStyle:'normal',fontSize:11,fontWeight:600,letterSpacing:1,color:meta.accent,background:meta.bg,borderLeft:`3px solid ${meta.accent}`}}>
          {meta.label}
        </em>
        {previewBoon&&archetype&&<strong style={ARCHETYPE_PILL[archetype]}>{VAULT_BOONS[previewBoon].archetypeLabel}</strong>}
      </div>
      <p style={{margin:'4px 0 0',fontSize:native?12:13,lineHeight:1.5,color:'#efe6d4'}}>{opt.summary}</p>
    </button>;
  });

  if(native){
    return createPortal(<aside className="touch-draft touch-bargain" data-endless-ascension={wave}
      data-open={open||undefined} aria-label="无尽升华台">
      {open?<>
        <header className="bargain-header">
          <div>
            <strong>无尽升华台 · 第 {wave} 波</strong>
            <p>首领已破 · 三选一长线升华</p>
          </div>
          <div className="bargain-header-actions">
            <button type="button" className="bargain-collapse" style={{minHeight:44}} onClick={()=>setOpen(false)}>收起</button>
          </div>
        </header>
        <div className="bargain-choices">{cards}</div>
      </>
      :<button type="button" className="touch-draft-return touch-bargain-return" style={{minHeight:44}} onClick={()=>setOpen(true)}>无尽升华台 · 第 {wave} 波待择</button>}
    </aside>,document.body);
  }

  return <section aria-label="无尽升华台" className="vault-draft cursed-bargain" data-endless-ascension={wave}>
    <div className="draft-heading bargain-heading">
      <b>无尽升华台</b>
      <span>第 {wave} 波首领已破 · 三选一长线升华</span>
    </div>
    <div className="bargain-choices">{cards}</div>
  </section>;
}

function CursedBargainOffer({seed,roomKey,altar,native}:{seed:number;roomKey:string;altar:{id:string;x:number;y:number};native:boolean}){
  const narrow=vowRank(runtime.campaign?.state.run?.ashenVows,'narrow_boon')>0;
  const options=useMemo(()=>cursedBargainOffers(seed,roomKey).slice(0,narrow?2:3),[seed,roomKey,narrow]);
  const [open,setOpen]=useState(true);
  const fixedKeys=[BINDINGS.pause[0],BINDINGS.map[0]];
  const reserved=new Set<string>([...fixedKeys,...remappable.map(c=>runtime.input?.keyboardFor(c)??BINDINGS[c][0])]);
  const keys=[...'ZXCVFGHMYRT4567890'].map(c=>(/\d/.test(c)?'Digit':'Key')+c).filter(code=>!reserved.has(code)).slice(0,options.length);
  const shortcut=keys.join(',');
  useEffect(()=>{
    const reopen=()=>setOpen(true);
    window.addEventListener(CURSED_BARGAIN_OPEN_EVENT,reopen);
    return ()=>window.removeEventListener(CURSED_BARGAIN_OPEN_EVENT,reopen);
  },[]);
  useEffect(()=>{
    if(native||!open)return;
    const active=shortcut.split(',');
    const onKey=(e:KeyboardEvent)=>{
      if(e.defaultPrevented||e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
      const picked=options[active.indexOf(e.code)];
      if(!picked)return;
      e.preventDefault();pickBargain(picked);
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[shortcut,options,native,open]);

  const cards=options.map((b,i)=><button type="button" key={b.id} className="bargain-card"
    data-bargain-id={b.id} aria-keyshortcuts={!native&&keys[i]?keyLabel(keys[i]):undefined}
    onClick={()=>pickBargain(b)}>
    <div className="bargain-card-top">
      <b>{b.title}</b>
      {!native&&keys[i]&&<kbd>{keyLabel(keys[i])}</kbd>}
    </div>
    <div className="bargain-split">
      <div className="bargain-cost"><em>血誓代价</em><span>{b.costLabel}</span></div>
      <div className="bargain-reward"><em>炽金回报</em><span>{b.rewardLabel}</span></div>
    </div>
    {b.flavor&&<p className="bargain-flavor">{b.flavor}</p>}
  </button>);

  if(native){
    return createPortal(<aside className="touch-draft touch-bargain" data-cursed-bargain={roomKey}
      data-open={open||undefined} aria-label="血誓赌局">
      {open?<>
        <header className="bargain-header">
          <div>
            <strong>血誓赌局</strong>
            <p>以赤红代价换取炽金质变</p>
          </div>
          <div className="bargain-header-actions">
            <button type="button" className="bargain-collapse" onClick={()=>setOpen(false)}>收起</button>
          </div>
        </header>
        <div className="bargain-choices">{cards}</div>
        <div className="bargain-footer">
          <button type="button" className="bargain-leave" data-bargain-leave onClick={()=>skipBargain(altar)}>暂不缔誓 (离开)</button>
        </div>
      </>
      :<button type="button" className="touch-draft-return touch-bargain-return" onClick={()=>setOpen(true)}>血誓赌局 · 祭坛待择</button>}
    </aside>,document.body);
  }

  if(!open){
    return <div className="bargain-reopen-wrap">
      <button type="button" className="bargain-reopen-btn" onClick={()=>setOpen(true)}>开启血誓赌局</button>
    </div>;
  }

  return <section aria-label="血誓赌局" className="vault-draft cursed-bargain" data-cursed-bargain={roomKey}>
    <div className="draft-heading bargain-heading">
      <b>血誓赌局</b>
      <span>三选一 · 红字代价换金字质变</span>
      <button type="button" className="bargain-leave" data-bargain-leave onClick={()=>skipBargain(altar)}>暂不缔誓 (离开)</button>
    </div>
    <div className="bargain-choices">{cards}</div>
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
  if(view.scene!=='Dungeon'||view.campaign?.route!=='dungeon'||!run||!view.combat||
    view.combat.player.dead||!view.focused||view.panels.length)return null;
  const room=runtime.campaign?.currentRoom();
  const altarObj=room?.objects?.find(o=>o.cursedAltar||(room.archetype==='altar'&&(o.prop==='vault-altar'||o.id.endsWith('-altar'))));
  const enemiesClear=view.combat.enemies.every(e=>e.dead);
  const bargainPending=!!(altarObj&&!run.events[altarObj.id]&&!run.events['v7:bargain:'+run.room]&&enemiesClear&&!view.combat.awakening&&!view.combat.hitstop);
  if(bargainPending&&altarObj){
    const seed=run.delve?.seed??(view.campaign.runCounter+17);
    return <CursedBargainOffer key={run.id+':bargain:'+run.room} seed={seed} roomKey={run.room} altar={altarObj} native={native}/>;
  }
  if(!run.delve)return null;
  if(run.delve.mode==='tower'&&waitingAtBrazier(run)&&!view.combat.awakening&&!view.combat.hitstop&&runtime.campaign?.roomClear())
    return <TowerFork state={view.campaign} band={run.delve.band} native={native}/>;
  const target=watchTarget(run);
  const taken=draftedBoons(run);
  const style=activeEdict(run),gift=style?edictGift(style,taken):undefined;
  const pairs=BOON_PAIRS.filter(pair=>pair.parts.every(id=>taken.includes(id)||gift===id));
  const canDraft=!view.combat.awakening&&!view.combat.hitstop&&!!runtime.campaign?.roomClear();
  const offered=boonOffers(run);
  const options=offered.length&&canDraft?offered:[];
  const ascension=canDraft?endlessAscensionOffers(run):[];
  return <><EdictReadout run={run} drafted={taken} remaining={view.combat.encounter?.remaining}/>{(taken.length>0||gift||target)&&<aside className="vault-boons" aria-label="本局赐福">
    {target&&<span className="watch-target">{GEAR_SLOT_CONFIG[target].label} · 破令 {Math.min(2,orderCount(run))}/2</span>}
    {taken.map(id=>{
      const tier=boonTier(run,id);
      const boon=VAULT_BOONS[id];
      return <span key={id} data-boon-owned={id} data-boon-tier={tier}
        title={`[${boon.archetypeLabel}${tier>1?' Lv.'+tier:''}] ${boon.description}`}>
        <i style={sigil(id)}/>{boon.name}
        {tier>1&&<em style={TIER_BADGE}>Lv.{tier}</em>}
      </span>;
    })}
    {gift&&<span className="edict-gift" data-edict-gift={gift} title={VAULT_BOONS[gift].description+' 仅本波生效。'}><i style={sigil(gift)}/>借 · {VAULT_BOONS[gift].name}<small>仅本波</small></span>}
    {pairs.map(pair=><b key={pair.name} className="pair-mark" title={pair.description} style={{color:pair.color}}>
      <i style={spirit(pair)}/>{pair.name}</b>)}
  </aside>}
    {options.length>0&&<BoonOffer key={run.id+':'+run.room} story={run.delve.mode==='dungeon'?lampCalls[run.room]:undefined} taken={taken} signature={options.join(',')} native={native}/>}
    {options.length===0&&ascension.length>0&&run.delve.mode==='endless'&&<EndlessAscensionOffer key={run.id+':ascend:'+run.delve.wave} wave={run.delve.wave} offers={ascension} native={native}/>}
  </>;
}
