import {Icon} from './components';
import type {Campaign} from '../domain/Campaign';
import type {PathId} from '../data/advancedArts';
import {RUNE_UNLOCK_LEVELS,runesForPath,unlockedRuneSlots} from '../data/skillRunes';
import {runtime} from '../game/Runtime';

export function SkillRunesPanel({campaign,training}:{campaign:Campaign;training:boolean}){
  const st=campaign.state;
  const path:PathId=st.profession??st.classId;
  const cap=unlockedRuneSlots(st.level,training);
  const equipped=st.skillRunes?.[path]??[];
  const book=campaign.getLoadout(training);
  const pool=runesForPath(path);
  return <section className="skill-runes-panel" aria-label="炉心印记">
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
