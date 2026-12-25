import type {CSSProperties} from 'react';
import {Icon} from './components';
import type {Campaign} from '../domain/Campaign';
import type {PathId} from '../data/advancedArts';
import {RUNE_UNLOCK_LEVELS,runesForPath,unlockedRuneSlots} from '../data/skillRunes';
import {keystonesForPath} from '../data/v7BuildSystem';
import {runtime} from '../game/Runtime';

export function SkillRunesPanel({campaign,training}:{campaign:Campaign;training:boolean}){
  const st=campaign.state;
  const path:PathId=st.profession??st.classId;
  const cap=unlockedRuneSlots(st.level,training);
  const equipped=st.skillRunes?.[path]??[];
  const book=campaign.getLoadout(training);
  const pool=runesForPath(path);
  const keystones=keystonesForPath(path);
  const activeKeystone=campaign.activeKeystone(path);
  return <section className="skill-runes-panel" aria-label="炉心印记">
    <div className="keystone-section" aria-label="流派基石符文">
      <header>
        <strong>流派基石符文</strong>
        <small>2 选 1 互斥 · 改写核心出招循环并带明确代价置换（功率中性）{training?' · 演武试戴':''}</small>
      </header>
      <div className="keystone-strip" role="group" aria-label="选择流派基石">
        {keystones.map(k=>{
          const on=activeKeystone===k.id;
          return <button key={k.id} type="button" className="keystone-card" data-keystone-id={k.id} aria-pressed={on}
            onClick={()=>{
              const next=on?null:k.id;
              if(campaign.setKeystoneRune(path,next)){
                runtime.combat?.applyLoadout(campaign.getLoadout(training));
                runtime.toast(next?'已装配流派基石：'+k.name:'已卸下流派基石：'+k.name);
                runtime.publish();
              }
            }}>
            <Icon move={k.moveId} id={book.skillDefinitions.find(a=>a.id===k.moveId)?.icon??k.moveId}/>
            <span className="keystone-body">
              <span className="keystone-head">
                <span className="keystone-pill" style={{color:k.badgeColor} as CSSProperties}>{k.badgeLabel}</span>
                <b>{on?'✦ ':''}{k.name}</b>
                <em>{k.skillName}</em>
              </span>
              <span className="keystone-mech"><b>机制</b>{k.mechanism}</span>
              <span className="keystone-trade"><b>代价</b>{k.tradeoff}</span>
            </span>
          </button>;
        })}
      </div>
    </div>
    <header>
      <strong>炉心印记</strong>
      <small>已装配 {Math.min(cap,equipped.length)} / {cap} · {training?'演武试戴，离场复原':'誓阶 '+RUNE_UNLOCK_LEVELS.join(' / ')+' 解锁'}{cap>0&&equipped.length>=cap?' · 已满，再选替换最早一枚':''}</small>
    </header>
    <div className="rune-list">
      {pool.map(r=>{
        const on=equipped.includes(r.id);
        return <button key={r.id} type="button" aria-pressed={on} disabled={cap<=0}
          onClick={()=>{if(campaign.toggleSkillRune(r.id,training)){runtime.toast((on?'已卸下 ':'已嵌入 ')+r.name);runtime.publish();}}}>
          <Icon move={r.moveId} id={book.skillDefinitions.find(a=>a.id===r.moveId)?.icon??r.moveId}/>
          <span><em>{r.skillName}</em><b>{on?'◆ ':''}{r.name}</b><small>{r.summary}</small></span>
        </button>;
      })}
    </div>
  </section>;
}
