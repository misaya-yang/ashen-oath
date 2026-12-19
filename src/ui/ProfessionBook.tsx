import {linkFor} from '../data/links';
import {ArtWeaveBook} from './ArtWeave';
import {useState} from 'react';
import {PROFESSIONS,PROFESSION_RULES,type ProfessionId} from '../data/professions';
import {advancedSkillsFor,PROFESSION_PASSIVES,isBodyArt} from '../data/advancedArts';
import {auxiliaryArts,auxiliaryStart} from '../data/auxiliaryArts';
import {findSkillRune} from '../data/skillRunes';
import {liveSkillCooldown} from './progressionGuide';
import {professionBar} from '../domain/professionBars';
import {runtime} from '../game/Runtime';
import {keyLabel,keyboardLabel,skillControls} from '../game/combat/bindings';
import {Icon} from './components';
import {portrait} from './ProfessionSelect';
import {SkillRunesPanel} from './SkillRunesPanel';

const glyph={up:'↑',left:'←',right:'→',down:'↓'};
const bound=(index:number)=>keyboardLabel(skillControls[index],runtime.input);
const EFFECT_TAG:Record<string,string>={
  'body-flurry':'本体狂舞','steerable-chain':'控向连突','hold-release':'蓄力爆发',
  'body-grab':'无敌抓投','stance-counter':'霸体防反','air-plunge-combo':'凌空猛砸',
  ultimate:'真誓绝技',
};

export function ProfessionBook({id}:{id:ProfessionId}){
  const c=runtime.campaign!,st=c.state,job=PROFESSIONS[id],keys=professionBar(st,id);
  const adv=advancedSkillsFor(id),passives=PROFESSION_PASSIVES[id];
  const allActives=[...job.skills,...adv];
  const loadout=c.getLoadout(runtime.openStudy),extra=auxiliaryArts(loadout);
  const tags=job.baseClass==='mage'?{...EFFECT_TAG,'body-flurry':'星弹连射','body-grab':'隔空拘束','hold-release':'蓄力贯穿'}:EFFECT_TAG;
  const [folio,showFolio]=useState(0);
  const [tab,setTab]=useState<'base'|'adv'|'passive'>('base');
  const [picked,setPicked]=useState(job.skills[0].id);
  const [quickEquip,setQuickEquip]=useState<string|null>(null);
  const skill=loadout.skillDefinitions.find(s=>s.id===picked)??job.skills[0];
  const rune=loadout.skillRunes?.map(findSkillRune).find(r=>r?.moveId===skill.id);
  const light=keyLabel(runtime.input?.keyboardFor('light')??'KeyJ');
  const sp=c.professionSp();

  const rankOf=(artId:string)=>{
    const isBase=job.skills.some(s=>s.id===artId);
    const saved=st.professionBooks?.[id]?.skills[artId]??(isBase?1:0);
    if(runtime.openStudy&&adv.some(s=>s.id===artId))return Math.max(3,saved);
    return saved;
  };
  const visible=tab==='base'?job.skills:tab==='adv'?adv:passives;
  const cooldown=(art:typeof skill)=>liveSkillCooldown(art,rankOf(art.id),loadout.passives,loadout.stats.cdr)?.toFixed(1);
  const curRank=rankOf(skill.id);
  const needCost=curRank===0?skill.cost:1;
  const canLearn=!runtime.training&&c.canLearnProfessionSkill(skill.id);
  const effPower=(skill.power??0)*(1+(skill.rankPower??.12)*Math.max(0,curRank-1));

  return <div className="discipline-book">
    <aside>
      <img src={portrait(id)} alt=""/>
      <h2>{job.name}</h2>
      <p>{job.description}</p>
      <p style={{fontSize:12,color:'#f6d28b',margin:'6px 0'}}>可用悟点：<b>{sp}</b>{runtime.openStudy?'（演武场全进阶技开放试招）':''}</p>
      <h3>普攻 · {job.chain.length} 段</h3>
      <p>{job.chain.map(strike=>strike.name).join(' → ')}</p>
      <small style={{display:'block',marginBottom:8}}>生命 ×{job.stats.health} · 攻击 ×{job.stats.attack} · 移速 ×{job.stats.speed} · 减伤 +{Math.round(job.stats.reduction*100)}%</small>
      {linkFor(id)&&<p style={{color:'#ffe0a0'}}>{linkFor(id)!.name} · 普攻两次命中后，2.6 秒内接普通技能。{linkFor(id)!.detail}</p>}
      <small>轻点两次方向再按 {light} 手搓释放，伤害 +{Math.round((PROFESSION_RULES.manualDamage-1)*100)}%、消耗 -10%。</small>
      {!runtime.training&&st.route==='town'&&<button type="button" className="small" style={{marginTop:10}}
        onClick={()=>runtime.act(()=>c.resetProfessionBook(),'已重修 '+job.name+'，悟点全额退还')}>免费重修本职</button>}
    </aside>
    <section>
      <ArtWeaveBook key={st.profession??st.classId} campaign={c}/>
      {st.route==='town'&&!runtime.training&&<div className="folio-row">
        <select aria-label="招式方案" value={folio} onChange={e=>showFolio(Number(e.target.value))}>
         {[0,1,2].map(n=><option key={n} value={n}>招式谱 {n+1}{st.professionBooks?.[id]?.builds?.[n]?'':' · 空'}</option>)}
        </select>
        <button className="small" onClick={()=>runtime.act(()=>c.saveBuild(folio),'当前招式已保存')}>存入</button>
        <button className="small" disabled={!st.professionBooks?.[id]?.builds?.[folio]} onClick={()=>runtime.act(()=>c.loadBuild(folio),'已换招式谱')}>装配</button>
      </div>}
      <nav className="filter-tabs"  style={{marginBottom:8}} aria-label="招式分页">
        <button type="button" className={tab==='base'?'selected':''} onClick={()=>{setTab('base');setPicked(job.skills[0].id);}}>基础招式 ({job.skills.length})</button>
        <button type="button" className={tab==='adv'?'selected':''} onClick={()=>{setTab('adv');setPicked(adv[0].id);}}>本体进阶 · 二觉 ({adv.length})</button>
        <button type="button" className={tab==='passive'?'selected':''} onClick={()=>{setTab('passive');setPicked(passives[0].id);}}>专属被动 ({passives.length})</button>
      </nav>
      <div className="discipline-list">{visible.map(art=>{
        const main=keys.indexOf(art.id),aux=extra.findIndex(s=>s.id===art.id);
        const slot=main>=0?main:aux>=0?auxiliaryStart+aux:-1;
        const r=rankOf(art.id);
        const cmd=job.commands[art.id];
        const tag=tags[art.effect];
        return <button key={art.id} data-art={art.id} aria-pressed={art.id===skill.id}
          onClick={()=>setPicked(art.id)} className={art.id===skill.id?'selected':''}
          style={{opacity:r>0?1:.62}}>
          <Icon id={art.icon!}/>
          <span>
            <b>{art.name} {r>0?<small style={{color:'#fbbf24'}}>Lv.{r}/{art.maxRank}</small>:<small style={{color:'#94a3b8'}}>誓阶 {art.level} · {art.cost}悟点</small>}</b>
            <small>{tag?`[${tag}] `:''}{cmd?cmd.map(dir=>glyph[dir]).join(' ')+' + '+light+' · ':''}{art.cooldown?cooldown(art)+' s':'常驻'}</small>
          </span>
          {slot>=0&&<kbd data-aux={aux>=0||undefined}>{bound(slot)}</kbd>}
        </button>;
      })}</div>
      <section className="discipline-detail">
        <h3>
          {skill.name}{' '}
          {tags[skill.effect]&&<small style={{color:'#fb923c',marginRight:6}}>[{tags[skill.effect]}]</small>}
          <small>{skill.kind==='passive'?'常驻被动':skill.mana?'星辉 '+skill.mana:'气力 '+skill.stamina}</small>
        </h3>
        <p>{skill.description}</p>
        {rune&&<small style={{color:'#f6d28b'}}>印记 · {rune.name}：{rune.summary.split('。')[0]}</small>}
        {skill.kind==='active'&&<p style={{fontSize:12,color:'#d8cbb4',margin:'4px 0'}}>
          倍率 <b>{(effPower*100).toFixed(0)}%</b> · 破势 <b>{skill.poiseDamage??0}</b> · 段数 <b>{skill.hits??1}</b> · 冷却 <b>{cooldown(skill)}s</b>
          {isBodyArt(skill.effect)&&' · 可操控'}
        </p>}
        {!runtime.training&&curRank<skill.maxRank&&<div style={{margin:'8px 0'}}>
          <button type="button" className="primary small" disabled={!canLearn} onClick={()=>{
            if(c.learnProfessionSkill(skill.id)){
              runtime.toast((curRank===0?'已领悟 ':'已升阶 ')+skill.name);
              if(curRank===0&&skill.kind==='active')setQuickEquip(skill.id);
              runtime.publish();
            }
          }}>{curRank===0?`领悟（${needCost} 悟点${st.level<skill.level?' · 需誓阶 '+skill.level:''}）`:`升至 Lv.${curRank+1}（1 悟点${skill.kind==='active'?' · 基础倍率 +12%':''}）`}</button>
        </div>}
        {quickEquip===skill.id&&skill.kind==='active'&&<div style={{padding:'6px 8px',margin:'6px 0',borderRadius:6,background:'rgba(251,191,36,.12)',border:'1px solid rgba(251,191,36,.45)'}}>
          <small style={{color:'#fde68a',display:'block',marginBottom:4}}>一步直替：选择立刻装入的技能槽</small>
          <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
            {(skill.ultimate?[4]:[0,1,2,3]).map(i=><button key={i} type="button" className="small primary" onClick={()=>{
              c.bindProfessionSkill(skill.id,i);setQuickEquip(null);runtime.publish();
            }}><kbd>{bound(i)}</kbd> 替换 {allActives.find(a=>a.id===keys[i])?.name??''}</button>)}
            <button type="button" className="small" onClick={()=>setQuickEquip(null)}>稍后</button>
          </div>
        </div>}
        {skill.requiresShield&&<p className="book-aux-note">需持盾 · 收回飞盾前只能用徒手攻击和非盾技。</p>}
        {curRank>0&&extra.some(s=>s.id===picked)&&<p className="book-aux-note">副栏已就绪 · 可直接按 <kbd>{bound(auxiliaryStart+extra.findIndex(s=>s.id===picked))}</kbd> 施放</p>}
        {curRank>0&&skill.kind==='active'&&(skill.ultimate
          ?<div className="discipline-slots"><span>觉醒槽</span><button type="button" disabled={keys[4]===skill.id}
              onClick={()=>{c.bindProfessionSkill(skill.id,4);runtime.publish();}}><kbd>{bound(4)}</kbd> {keys[4]===skill.id?'已装备':'替换为 '+skill.name}</button></div>
          :<div className="discipline-slots"><span>装配至</span>{keys.slice(0,4).map((key,i)=>
              <button type="button" key={i} data-bind-slot={i} disabled={key===skill.id}
                onClick={()=>{c.bindProfessionSkill(skill.id,i);runtime.publish();}}><kbd>{bound(i)}</kbd> {allActives.find(a=>a.id===key)?.name}</button>)}</div>)}
      </section>
      <SkillRunesPanel campaign={c} training={runtime.openStudy}/>
    </section>
  </div>;
}
