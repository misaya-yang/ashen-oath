import type {Campaign} from '../domain/Campaign';
import type {PathId} from '../data/advancedArts';
import {RUNE_UNLOCK_LEVELS,runesForPath,unlockedRuneSlots} from '../data/skillRunes';
import {runtime} from '../game/Runtime';

export function SkillRunesPanel({campaign,training}:{campaign:Campaign;training:boolean}){
  const st=campaign.state;
  const path:PathId=st.profession??st.classId;
  const cap=unlockedRuneSlots(st.level,training);
  const equipped=st.skillRunes?.[path]??[];
  const pool=runesForPath(path);
  return <section className="skill-runes-panel" aria-label="炉心印记">
    <header style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:6}}>
      <strong style={{fontSize:13,color:'#f6d28b'}}>炉心印记 · 技能符文</strong>
      <small style={{fontSize:11,color:'#d6c5af'}}>已装配 {Math.min(cap,equipped.length)} / {cap} · {training?'演武试戴，不改存档':'誓阶 '+RUNE_UNLOCK_LEVELS.join('/')+' 解锁'}{cap>0&&equipped.length>=cap?' · 已满，再选替换最早一枚':''}</small>
    </header>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(175px,1fr))',gap:6}}>
      {pool.map(r=>{
        const on=equipped.includes(r.id);
        return <button key={r.id} type="button" aria-pressed={on} disabled={cap<=0}
          onClick={()=>{if(campaign.toggleSkillRune(r.id,training)){runtime.toast((on?'已卸下 ':'已嵌入 ')+r.name);runtime.publish();}}}
          style={{textAlign:'left',padding:'6px 8px',borderRadius:6,border:on?'1px solid #fbbf24':'1px solid rgba(148,163,184,.28)',
            background:on?'rgba(251,191,36,.16)':'rgba(43,32,24,.6)',opacity:cap<=0?.55:1,cursor:cap>0?'pointer':'default'}}>
          <div style={{display:'flex',justifyContent:'space-between',fontSize:12,color:on?'#fde68a':'#f1f5f9'}}>
            <b>{r.name}</b><small style={{color:'#c2aa8b'}}>{r.skillName}</small>
          </div>
          <small style={{display:'block',fontSize:11,color:'#d6c5af',marginTop:2,lineHeight:1.35}}>{r.summary}</small>
        </button>;
      })}
    </div>
  </section>;
}
