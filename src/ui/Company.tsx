import {useState} from 'react';
import {company} from '../data/company';
import {partners,PARTNER_WINDOW} from '../data/assistSkills';
import {companionBondTier,deriveCompanionTrialState,V7_COMPANIONS} from '../data/v7Companions';
import {keyboardLabel} from '../game/combat/bindings';
import {runtime} from '../game/Runtime';
import {isProfession} from '../domain/professionBars';
import {content} from '../data/content';
import {PROFESSIONS} from '../data/professions';
import {PathPortrait,pickerPaths,type PathId} from './ProfessionSelect';
import {preview} from './components';
import './company.css';

const TRIAL_STATUS_LABEL={
 locked:'宿命未启',
 hinted:'线索已现',
 ready:'试炼就绪',
 complete:'誓约已成',
} as const;

export function Company(){
 const c=runtime.campaign!,s=c.state,lead=s.profession??s.classId;
 const [picked,choose]=useState<PathId>(s.assistJob??lead);
 const partner=partners[picked],member=company[picked],v7=V7_COMPANIONS[picked];
 const trial=deriveCompanionTrialState(s,picked),tier=companionBondTier(s,picked);
 const role=(id:PathId)=>isProfession(id)?PROFESSIONS[id].name:content.classes[id].name;
 return <div className="company">
   <section className="company-stage">
     <PathPortrait id={picked}/>
     <article>
       <small>守火庭　／　{role(picked)}　／　羁绊阶 {tier} / 3</small>
       <h2>{member.name}</h2><p>「{member.vow}」</p>
       <h4>{partner.name}　<kbd>{keyboardLabel('assist',runtime.input)}</kbd></h4>
       <p>{partner.summary}</p>
       <p>{PARTNER_WINDOW} 秒内接招，觉醒除外。先换线命中打出「截锋」，再呼援可追到敌人处，冷却缩短 8 秒。</p>
       <section className="company-v7-oath" data-trial-status={trial} data-bond-tier={tier} style={{marginTop:10,padding:'8px 10px',borderRadius:4,background:'rgba(10,12,18,.72)',border:'1px solid rgba(201,163,98,.38)',display:'grid',gap:5,fontSize:12.5,lineHeight:1.5}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8}}>
         <strong style={{color:'#f7d99a'}}>宿命试炼 · {v7.trialTitle}</strong>
         <span style={{color:trial==='complete'?'#86efac':trial==='ready'?'#fde047':'#cbd5e1',fontWeight:600}}>{TRIAL_STATUS_LABEL[trial]}</span>
        </div>
        <span style={{color:'#d9ceb8'}}>{trial==='complete'?v7.trialCompleteStory:v7.trialHint}</span>
        <div style={{borderTop:'1px solid rgba(201,163,98,.2)',paddingTop:5,color:tier>=2?'#fde68a':'#9ca3af'}}>
         <b>二阶同契 · {v7.tier2Synergy.name}</b>{tier>=2?'（已激活）':'（完成试炼解锁）'}：{v7.tier2Synergy.summary}
        </div>
        <div style={{color:tier>=3?'#ffcf77':'#9ca3af'}}>
         <b>三阶合誓 · {v7.tier3DualOath.name}</b>{tier>=3?'（已就绪）':'（试炼完成且羁绊三阶解锁）'}：{v7.tier3DualOath.cue}（血月或处决窗按援护触发，{v7.tier3DualOath.cooldown}s 冷却）
        </div>
       </section>
       <div>
        <button type="button" disabled={picked===lead} onClick={()=>{
          if(isProfession(picked)?c.switchProfession(picked):c.switchClass(picked))runtime.route();
        }}>{picked===lead?'正在领队':'改为领队'}</button>
        <button type="button" data-pair={picked} className="primary" disabled={picked===lead} onClick={()=>{
          const release=s.assistJob===picked;
          if(runtime.act(()=>c.setAssistJob(release?null:picked),release?'搭档已休整':member.name+' · '+member.voice))runtime.resultChime?.('reward');
        }}>{picked===s.assistJob?'解除援护':'结为搭档'}</button>
       </div>
     </article>
   </section>
   <nav aria-label="誓团名册">{pickerPaths.map(id=>{
    const mTier=companionBondTier(s,id),mTrial=deriveCompanionTrialState(s,id);
    return <button type="button" key={id} aria-pressed={picked===id} data-member={id} data-member-tier={mTier} onClick={()=>choose(id)}>
     <img src={preview('face-'+id)} alt=""/><span>{company[id].name}</span>
     <small>{id===lead?'领队':id===s.assistJob?`援护 · ${mTier}阶`:mTrial==='complete'?`${mTier}阶 · 已誓`:role(id)}</small>
    </button>;
   })}</nav>
 </div>;
}
