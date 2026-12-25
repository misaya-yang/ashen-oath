import {ForgeSoulStatus} from './PlayerVitalsHud';
import {company} from '../data/company';
import {laneCount} from '../data/tower';
import type {CampaignState} from '../domain/types';
import {FollowConfirmation} from './ClassFollowCue';
import type {CombatSnapshot,ActorViewState} from '../shared/types';
import {preview} from './components';
import './portrait-battle.css';

function Bar({value,cap,tone}:{value:number;cap:number;tone:string}){
  const ratio=Math.max(0,Math.min(1,value/Math.max(1,cap)));
  const style={transform:'scaleX('+ratio+')'};
  return <i className={'portrait-track '+tone}>{tone==='life'&&<i className="life-trail" style={style}/>}<i style={style}/></i>;
}

export function PortraitBattle({s,p,boss,soul,place,task,warning,action,combo,brief,receipt,advance,response,seconds,cue}:{
  s:CampaignState;p:ActorViewState;boss?:ActorViewState;place:string;task:string;
  soul?:CombatSnapshot['forgeSoul'];warning?:string;action:string|null;combo:number;brief:boolean;receipt?:CombatSnapshot['followConfirmation'];
  advance?:number;response?:string;seconds?:number;cue?:string;
}){
  const lead=s.profession??s.classId,partner=s.assistJob;
  const support=partner?company[partner].name+' · '+(p.cooldowns.assist>0?Math.ceil(p.cooldowns.assist)+' 秒':'援护就绪'):null;
  const run=s.run;
  const lights=run?.delve?.mode==='tower'?'截锋 '+Math.min(2,laneCount(run))+'/2'+(run.events.towerRisk?' · 执火':''):null;
  return <aside className="portrait-battle" data-brief={brief||undefined} aria-label="战局">
    <strong>{place}{soul&&<ForgeSoulStatus soul={soul}/>}</strong>
    <div className="portrait-pair">
      <img src={preview('face-'+lead)} alt=""/>
      <div>
        <div className="portrait-caption"><b>{company[lead].name}</b><span>{Math.ceil(p.hp)} / {p.maxHp}</span></div>
        <Bar tone="life" value={p.hp} cap={p.maxHp}/>
        <Bar tone={p.maxMana?'mana':'stamina'} value={p.maxMana?p.mana:p.stamina} cap={p.maxMana||p.maxStamina}/>
      </div>
      <div className="portrait-companion">
        <b>{combo>1?combo+' 连击':'誓阶 '+s.level}</b>
        {receipt?<FollowConfirmation receipt={receipt} soft={s.settings.reducedFlash}/>:<span>{support??'圣露瓶 × '+p.flasks}</span>}
      </div>
    </div>
    {!brief&&<div className="portrait-foe">
      {boss?<><div className="portrait-caption"><b>{boss.name}</b>
        <span>架势 {Math.ceil(boss.poise)}　{Math.ceil(boss.hp/boss.maxHp*100)}%</span></div>
        <Bar tone="life" value={boss.hp} cap={boss.maxHp}/><Bar tone="guard" value={boss.poise} cap={boss.maxPoise}/></>
        :lights&&<div className="portrait-caption"><b>归灯塔</b><span>{lights}</span></div>}
      <p data-warning={!!warning||undefined} data-cue={cue}>
       {warning||action||task}
       {response&&<b>{response}</b>}
       {!!seconds&&seconds>0&&<b>{(Math.ceil(seconds*10)/10).toFixed(1)} s</b>}
       {advance!==undefined&&<span className="cast-advance" style={{transform:'scaleX('+advance+')'}} aria-hidden="true"/>}
      </p>
    </div>}
  </aside>;
}
