import {useLayoutEffect,useRef} from 'react';
import type {ActorViewState as Actor,CombatSnapshot} from '../shared/types';
import {VAULT_AFFIXES} from '../data/vaultEnemies';
import {PROFESSION_RULES} from '../data/professions';
import {bossLayers,castAdvance,type bossSignal} from './bossReadout';
import {shortBossCallout} from '../shared/battlePrompts';
import {num} from './components';
import {meterReading} from './hudMeters';

const stretch=(fraction:number)=>({transform:'scaleX('+fraction+')'});
export function BossHealth({boss,combat}:{boss:Actor;combat:CombatSnapshot}){
 const layers=bossLayers(boss,combat.time,combat.field?.ghost);
 const {now,max}=meterReading(boss.hp,boss.maxHp);
 const badge=useRef<HTMLElement>(null),prevLayers=useRef(layers.remaining);
 useLayoutEffect(()=>{
  if(layers.remaining<prevLayers.current){
   badge.current?.animate?.([{transform:'scale(1.48)',color:'#ffffff'},{transform:'scale(1)'}],{duration:220,easing:'cubic-bezier(.2,1.4,.4,1)'});
  }
  prevLayers.current=layers.remaining;
 },[layers.remaining]);
 return <div className="boss-lives" data-boss-layers={layers.total} data-boss-remaining={layers.remaining}>
   <div className="bar health hud-meter" role="meter" aria-label="首领生命" aria-valuemin={0} aria-valuemax={max} aria-valuenow={now}
     style={{backgroundColor:layers.under}}>
     {layers.white>layers.fill+1e-6&&<i className="lost-life" data-ghost={layers.delayed?'hold':'drain'} style={stretch(layers.white)}/>}
     <i className="current-life" style={{...stretch(layers.fill),backgroundColor:layers.color}}/>
     <span className="boss-hp-num" aria-hidden="true">{num(now)} / {num(max)}</span>
     <span className="life-track" aria-hidden="true">
       <i className="life-history" style={stretch(layers.trail)}/><i style={stretch(layers.health)}/>
     </span>
   </div>
   <b ref={badge} aria-label={'剩余 '+layers.remaining+' 管，共 '+layers.total+' 管'}>×{layers.remaining}</b>
 </div>;
}

export function BossMechanic({signal,actionName,seconds,bell,tide,advance,response}:{
 signal:ReturnType<typeof bossSignal>|null; actionName?:string;seconds:number;bell:boolean;tide:boolean;
 advance?:number;response?:string;
}){
 const cue=signal&&shortBossCallout(signal,actionName);
 return <small className="boss-callout" data-boss-danger={signal?.kind==='danger'||undefined}
   data-boss-parry={!!signal?.parryHint||undefined} data-bell-direction={bell||undefined} data-tide-direction={tide||undefined}>
   {cue&&<><span className="boss-cue-name"><i aria-hidden="true"/>{cue}</span>
     {response&&<span className="boss-cue-response">{response}</span>}
     {advance!==undefined&&<span className="cast-advance" aria-hidden="true" style={stretch(advance)}/>}
     {seconds>0&&<span className="boss-window" data-boss-window={signal?.kind}>{(Math.ceil(seconds*10)/10).toFixed(1)} s</span>}</>}
 </small>;
}

const ailments=[
 ['fireBuildup','ignited','焚','烈焚','#ff996a'],['frostBuildup','frozen','霜','冻僵','#93e0fc'],
 ['lightningBuildup','shocked','电','感电','#ccabff'],
] as const;
export function Ailments({enemy}:{enemy:Actor}){
 const s=enemy.statuses;
 return <span className="ailment-row">{ailments.map(([key,active,glyph,label,color])=>{
   const full=s[active]>0,f=full?1:s[key];if(!(f>0))return null;
   const text=label+(full?' '+s[active].toFixed(1)+' 秒':'积蓄 '+Math.round(f*100)+'%');
   return <i key={key} title={text} aria-label={text} data-ailment={key} data-active={full||undefined}
     style={{color,background:'conic-gradient('+color+' '+(f*360)+'deg,#34343b 0)'}}><b>{glyph}</b></i>;
 })}</span>;
}
export function TargetReadout({combat}:{combat:CombatSnapshot}){
 const last=combat.field?.target;if(!last)return null;
 const enemy=combat.enemies.find(e=>e.uid===last.uid&&!e.dead&&!e.boss);
 if(!enemy||combat.time-last.at>4.24)return null;
 const elite=enemy.elite||enemy.tier==='elite',s=enemy.statuses;
 const armor=elite&&enemy.stagger<=0&&!(s.breakGuard>0)&&(enemy.action?.phase==='startup'||enemy.action?.phase==='active');
 const advance=elite&&enemy.stagger<=0?castAdvance(enemy.action):undefined;
 const message=s.bossCollapse>0?'崩解 '+s.bossCollapse.toFixed(1)+'s':s.shellCharge>0?'可破招':armor?'霸体':s.aegis>0?'护盾':s.tethered?'减伤 40%':null;
 const hp=meterReading(enemy.hp,enemy.maxHp),poise=meterReading(enemy.poise,enemy.maxPoise);
 return <section className="target-ribbon" aria-label="当前目标" data-target={enemy.uid} data-elite={elite||undefined}
   data-casting={advance===undefined?undefined:enemy.action?.unparryable?'danger':enemy.action?.parryable?'guard':'other'}
   data-fading={combat.time-last.at>=4||undefined}>
   <div className="target-title">
     <strong>{enemy.name.split(' · ')[0]}</strong>
     {enemy.affixes?.map(key=><span key={key} data-affix={key}>{VAULT_AFFIXES[key].name}</span>)}
     {message&&<em data-armor={armor||undefined}>{message}</em>}
   </div>
   <div className="target-values">
    <div>
     <div className="bar health hud-meter" role="meter" aria-label="目标生命" aria-valuemin={0} aria-valuemax={hp.max} aria-valuenow={hp.now}>
      <i style={stretch(hp.fill)}/>
     </div>
     <div className="bar poise hud-meter" role="meter" aria-label="目标架势" aria-valuemin={0} aria-valuemax={poise.max} aria-valuenow={poise.now}>
      <i style={stretch(poise.fill)}/>
     </div>
    </div>
    <Ailments enemy={enemy}/>
   </div>
   {advance!==undefined&&<div className="elite-cast">
     <span>{enemy.action?.name}</span>
     <span className="elite-beat"><span className="cast-advance" aria-hidden="true" style={stretch(advance)}/></span>
     <span>{enemy.action?.unparryable?'危招':enemy.action?.parryable?'可招架':'起势'}</span>
   </div>}
 </section>;
}
const buffSpecs=[
 ['professionBlessing','旗','誓旗庇护',PROFESSION_RULES.stance.pulse,'#ffd987'],
 ['professionFury','狂','狂化',PROFESSION_RULES.stance.duration,'#ff936a'],
 ['stealth','隐','潜行',PROFESSION_RULES.shadow.stealth,'#c6bfff'],
 ['meal','食','料理',30,'#e5b880'],['spirit','灵','精灵',15,'#98efba'],
 ['wardTime','盾','护盾',3.5,'#9ed8ff'],
] as const;
export function BuffReadout({player:p,action,risk}:{player:Actor;action:string|null;risk:boolean}){
 if(p.dead)return null;
 const s=p.statuses;
 const buffs=buffSpecs.filter(([id])=>s[id]>0&&(id!=='wardTime'||s.ward>0&&!s.professionBlessing));
 if(!buffs.length&&!action)return null;
 return <div className="oath-buffs" data-combat-status={risk?'risk':'active'} aria-label={action??'增益'}>
   {buffs.map(([key,glyph,name,duration,tone])=>{
     const max=s[key+'Duration']||duration,turn=Math.min(1,s[key]/max)*360;
     const note=(key==='professionFury'||key==='stealth'?action:null)??name+' · '+s[key].toFixed(1)+' 秒';
     return <span key={key} aria-label={note} title={note} data-buff={key}>
       <i style={{color:tone,background:'conic-gradient('+tone+' '+turn+'deg,#453f40 0)'}}><b>{glyph}</b></i>
       <small>{Math.ceil(s[key])}</small>
     </span>;
   })}
   {action&&(s.riposte>0||s.shieldAway>0||!buffs.length)&&<strong>{action}</strong>}
 </div>;
}
