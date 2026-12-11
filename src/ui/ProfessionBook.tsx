import {ArtWeaveBook} from './ArtWeave';
import {useState} from 'react';
import {PROFESSIONS,PROFESSION_RULES,type ProfessionId} from '../data/professions';
import {auxiliaryArts,auxiliaryStart} from '../data/auxiliaryArts';
import {professionBar} from '../domain/professionBars';
import {runtime} from '../game/Runtime';
import {keyLabel,keyboardLabel,skillControls} from '../game/combat/bindings';
import {Icon} from './components';
import {portrait} from './ProfessionSelect';

const glyph={up:'↑',left:'←',right:'→',down:'↓'};
const bound=(index:number)=>keyboardLabel(skillControls[index],runtime.input);
export function ProfessionBook({id}:{id:ProfessionId}){
  const c=runtime.campaign!,job=PROFESSIONS[id],keys=professionBar(c.state,id);
  const extra=auxiliaryArts(c.getLoadout(runtime.training));
  const [picked,setPicked]=useState(job.skills[0].id);
  const skill=job.skills.find(s=>s.id===picked)??job.skills[0];
  const light=keyLabel(runtime.input?.keyboardFor('light')??'KeyJ');
  return <div className="discipline-book">
    <aside><img src={portrait(id)} alt=""/><h2>{job.name}</h2><p>{job.description}</p>
      <h3>普攻 · {job.chain.length} 段</h3><p>{job.chain.map(strike=>strike.name).join(' → ')}</p>
      <small>按顺序轻点并松开两个方向，再按 {light} 施放任一招式，伤害提高 {Math.round((PROFESSION_RULES.manualDamage-1)*100)}%。</small>
    </aside>
    <section><ArtWeaveBook key={c.state.profession??c.state.classId} campaign={c}/><div className="discipline-list">{job.skills.map(art=>{
      const main=keys.indexOf(art.id),aux=extra.findIndex(s=>s.id===art.id);
      const slot=main>=0?main:aux>=0?auxiliaryStart+aux:-1;
      return <button key={art.id} data-art={art.id} aria-pressed={art.id===skill.id}
        onClick={()=>setPicked(art.id)} className={art.id===skill.id?'selected':''}>
        <Icon id={art.icon!}/><span><b>{art.name}</b>
          <small>{job.commands[art.id].map(dir=>glyph[dir]).join(' ')} + {light}　·　{art.cooldown} s</small></span>
        {slot>=0&&<kbd data-aux={aux>=0||undefined}>{bound(slot)}</kbd>}
      </button>;
    })}</div>
    <section className="discipline-detail"><h3>{skill.name} <small>消耗 {skill.mana?'星辉 '+skill.mana:'气力 '+skill.stamina}</small></h3>
      <p>{skill.description}</p>
      {extra.some(s=>s.id===picked)&&<p className="book-aux-note">副栏已就绪 · 可直接按 <kbd>{bound(auxiliaryStart+extra.findIndex(s=>s.id===picked))}</kbd> 施放</p>}
      {skill.ultimate?<p>觉醒固定在 <kbd>{bound(4)}</kbd>。血月期间可用此键释放全屏绝斩。</p>:
        <div className="discipline-slots"><span>装配至</span>{keys.slice(0,4).map((key,i)=>
          <button type="button" key={i} data-bind-slot={i} disabled={key===skill.id}
            onClick={()=>c.bindProfessionSkill(skill.id,i)}><kbd>{bound(i)}</kbd> {job.skills.find(a=>a.id===key)?.name}</button>)}</div>}
    </section></section>
  </div>;
}
