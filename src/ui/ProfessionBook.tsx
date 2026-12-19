import {QuickBarGuide,QuickBarDetail} from './QuickBarGuide';
import {AwakeningPage} from './AwakeningPage';
import {combatBalance} from '../data/combatBalance';
import {SchoolPicker,SkillPages,reserveLabel} from './SkillPages';
import {lessonsFor} from '../data/learnable';
import {linkFor} from '../data/links';
import {Manual,SkillSeal} from './Manual';
import {useState} from 'react';
import {PROFESSIONS,PROFESSION_RULES,type ProfessionId} from '../data/professions';
import {advancedSkillsFor,isSecondAwakening,PROFESSION_PASSIVES} from '../data/advancedArts';
import {auxiliaryArts,auxiliaryStart} from '../data/auxiliaryArts';
import {findSkillRune} from '../data/skillRunes';
import {liveSkillCooldown} from './progressionGuide';
import {professionBar} from '../domain/professionBars';
import {runtime} from '../game/Runtime';
import {keyLabel,keyboardLabel,skillControls} from '../game/combat/bindings';
import {Icon} from './components';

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
  const lessons=lessonsFor(id),allActives=[...job.skills,...adv,...lessons];
  const [branch,selectBranch]=useState(lessons[0].branch);
  const [quick,selectQuick]=useState(4);
 const loadout=c.getLoadout(runtime.openStudy),extra=auxiliaryArts(loadout);
  const tags=job.baseClass==='mage'?{...EFFECT_TAG,'body-flurry':'星弹连射','body-grab':'隔空拘束','hold-release':'蓄力贯穿'}:EFFECT_TAG;
  const [folio,showFolio]=useState(0);
  const [tab,setTab]=useState<'base'|'adv'|'passive'|'lessons'|'awakening'|'quick'>('base');
  const [picked,setPicked]=useState(job.skills[0].id);

  const skill=loadout.skillDefinitions.find(s=>s.id===picked)??job.skills[0];
  const rune=loadout.skillRunes?.map(findSkillRune).find(r=>r?.moveId===skill.id);
  const light=keyLabel(runtime.input?.keyboardFor('light')??'KeyJ');
  const sp=c.professionSp();

  const rankOf=(artId:string)=>{
    const isBase=job.skills.some(s=>s.id===artId);
    const saved=st.professionBooks?.[id]?.skills[artId]??(isBase?1:0);
    if(runtime.openStudy&&adv.some(s=>s.id===artId))return Math.max(3,saved);
    return Math.max(saved,loadout.skills[artId]??0);
  };
  const visible=tab==='base'?job.skills.filter(v=>!v.ultimate):tab==='adv'?adv.filter(v=>!v.ultimate):tab==='lessons'?lessons.filter(a=>a.branch===branch):passives;
  const cooldown=(art:typeof skill)=>liveSkillCooldown(art,rankOf(art.id),loadout.passives,loadout.stats.cdr)?.toFixed(1);
  const phase=(art:typeof skill)=>art.ultimate?isSecondAwakening(art.id)?'二觉':'一觉':art.role&&art.branch==='本体进阶'?art.role:tags[art.effect];
  const curRank=rankOf(skill.id);
  const needCost=curRank===0?skill.cost:1;
  const canLearn=!runtime.training&&c.canLearnProfessionSkill(skill.id);
  const effPower=(skill.power??0)*(1+(skill.rankPower??.12)*Math.max(0,curRank-1));

  const link=linkFor(id),command=job.commands[skill.id]?.map(dir=>glyph[dir]).join(' ');
  function openBranch(name:string){
    selectBranch(name);setTab('lessons');setPicked(lessons.find(a=>a.branch===name)!.id);
  }
  return <Manual id={id} points={sp} bio={<>
      <h3>普攻 · {job.chain.length} 段　/　传承 {loadout.skillDefinitions.length} 式</h3>
      <p>{job.chain.map(strike=>strike.name).join(' → ')}</p>
      {link&&<p className="manual-link"><b>{link.name}</b>　普攻命中两次，2.6 秒内接普通技能。{link.detail}</p>}
      {runtime.openStudy&&<small>演武场 · 全进阶招式开放试用</small>}
    </>} catalog={<>
      <nav className="filter-tabs"  aria-label="招式分页">
        <button type="button" className={tab==='base'?'selected':''} onClick={()=>{setTab('base');setPicked(job.skills[0].id);}}>基础</button>
        <button type="button" data-quick-page className={tab==='quick'?'selected':''} aria-pressed={tab==='quick'} onClick={()=>setTab('quick')}>常驻</button>
        <button type="button" data-lessons className={tab==='lessons'?'selected':''} onClick={()=>openBranch(branch)}>小招 {lessons.length}</button>
        <button type="button" className={tab==='adv'?'selected':''} onClick={()=>{setTab('adv');setPicked(adv[0].id);}}>本体进阶</button>
        <button type="button" data-awakenings className={tab==='awakening'?'selected':''} aria-pressed={tab==='awakening'} onClick={()=>{setTab('awakening');setPicked(keys[4]);}}>觉醒</button>
        <button type="button" className={tab==='passive'?'selected':''} onClick={()=>{setTab('passive');setPicked(passives[0].id);}}>被动</button>
      </nav>
       {tab==='lessons'&&<SchoolPicker path={id} branch={branch} choose={openBranch}/>}
      {tab==='quick'?<QuickBarGuide book={loadout} index={quick} choose={selectQuick}/>:tab==='awakening'?<AwakeningPage arts={allActives} current={keys[4]} selected={picked} binding={bound(4)} select={setPicked} rank={rankOf} profession/>:<div className="discipline-list" key={tab+branch}>{visible.map(art=>{
        const main=keys.indexOf(art.id),aux=extra.findIndex(s=>s.id===art.id);
        const slot=main>=0?main:aux>=0?auxiliaryStart+aux:-1;
        const r=rankOf(art.id);
        const cmd=job.commands[art.id];
        const tag=phase(art)??(tab==='lessons'?art.role:undefined),reserved=reserveLabel(loadout,art.id);
        return <button key={art.id} data-art={art.id} aria-pressed={art.id===skill.id}
          onClick={()=>setPicked(art.id)} className={art.id===skill.id?'selected':''}
          data-unlearned={r===0||undefined}>
          <Icon move={art.id} id={art.icon!}/>
          <span>
            <b>{art.name}</b>
            <small>{r>0?'第 '+r+' 阶':'誓阶 '+art.level+' · '+art.cost+' 悟点'}　{tag||cmd?.map(dir=>glyph[dir]).join(' ')||(art.cooldown?cooldown(art)+' 秒':'常驻')}</small>
          </span>
          {slot>=0?<kbd data-aux={aux>=0||undefined}>{bound(slot)}</kbd>:reserved?<kbd>{reserved}</kbd>:null}
        </button>;
      })}</div>}
    </>} detail={tab==='quick'?<QuickBarDetail book={loadout} index={quick}/>:
      <section className="discipline-detail" data-awake={skill.ultimate||undefined}>
        <SkillSeal move={skill.id} icon={skill.icon??skill.id}/>
        <div className="manual-title">
          <small>{phase(skill)??skill.role??(skill.kind==='passive'?'常驻被动':'主动招式')}　/　{curRank>0?'第 '+curRank+' 阶':'尚未领悟'}</small>
          <h3>{skill.name}</h3>
          <span>{command&&command+' + '+light+'　·　'}
            {skill.kind==='passive'?'领悟后持续生效':skill.mana?'星辉 '+skill.mana:'气力 '+skill.stamina}</span>
        </div>
        <p>{skill.description}</p>
        {reserveLabel(loadout,skill.id)&&<small className="reserve-location">已装入 {reserveLabel(loadout,skill.id)}</small>}
        {rune&&<small style={{color:'#f6d28b'}}>印记 · {rune.name}：{rune.summary.split('。')[0]}</small>}
        {skill.kind==='active'&&<dl className="detail-stats">
          <div><dt>倍率</dt><dd>{effPower>0?Math.round(effPower*100)+'%':'—'}</dd></div>
          <div><dt>破势</dt><dd>{skill.poiseDamage??0}</dd></div>
          <div><dt>{skill.ultimate?'打击节拍':'段数'}</dt><dd>{skill.ultimate?combatBalance.awakening.beats.length:skill.id==='guardian_adv_2'?2:skill.hits??1}</dd></div>
          <div><dt>冷却</dt><dd>{cooldown(skill)} 秒</dd></div>
        </dl>}
        {!runtime.training&&curRank<skill.maxRank&&<div style={{margin:'8px 0'}}>
          <button type="button" data-study={skill.id} className="primary small" disabled={!canLearn} onClick={()=>{
            if(c.learnProfessionSkill(skill.id)){
              runtime.toast((curRank===0?'已领悟 ':'已升阶 ')+skill.name);
              runtime.publish();
            }
          }}>{curRank===0?`领悟（${needCost} 悟点${st.level<skill.level?' · 需誓阶 '+skill.level:''}）`:`升至第 ${curRank+1} 阶　·　1 悟点`}</button>
        </div>}
        {skill.requiresShield&&<p className="book-aux-note">需持盾 · 收回飞盾前只能用徒手攻击和非盾技。</p>}
        {curRank>0&&extra.some(s=>s.id===picked)&&<p className="book-aux-note">副栏已就绪 · 可直接按 <kbd>{bound(auxiliaryStart+extra.findIndex(s=>s.id===picked))}</kbd> 施放</p>}
        {curRank>0&&skill.kind==='active'&&(skill.ultimate
          ?<div className="discipline-slots"><span>觉醒槽</span><button type="button" disabled={keys[4]===skill.id}
              onClick={()=>{c.bindProfessionSkill(skill.id,4);runtime.publish();}}><kbd>{bound(4)}</kbd> {keys[4]===skill.id?'已装备':'装备'+(isSecondAwakening(skill.id)?'二觉':'一觉')}</button></div>
          :<SkillPages key={skill.id} book={loadout} skill={skill}><div className="discipline-slots"><span>装配至</span>{keys.slice(0,4).map((key,i)=>
              <button type="button" key={i} data-bind-slot={i} disabled={key===skill.id}
                onClick={()=>{c.bindProfessionSkill(skill.id,i);runtime.publish();}}><kbd>{bound(i)}</kbd> {allActives.find(a=>a.id===key)?.name}</button>)}</div></SkillPages>)}
      </section>
    }>
    <div className="manual-settings">
      {st.route==='town'&&!runtime.training&&<div className="folio-row">
        <select aria-label="招式方案" value={folio} onChange={e=>showFolio(Number(e.target.value))}>
         {[0,1,2].map(n=><option key={n} value={n}>招式谱 {n+1}{st.professionBooks?.[id]?.builds?.[n]?'':' · 空'}</option>)}
        </select>
        <button className="small" onClick={()=>runtime.act(()=>c.saveBuild(folio),'当前招式已保存')}>存入</button>
        <button className="small" disabled={!st.professionBooks?.[id]?.builds?.[folio]} onClick={()=>runtime.act(()=>c.loadBuild(folio),'已换招式谱')}>装配</button>
      </div>}
      {!runtime.training&&st.route==='town'&&<button type="button" className="small" style={{marginTop:10}}
        onClick={()=>runtime.act(()=>c.resetProfessionBook(),'已重修 '+job.name+'，悟点全额退还')}>免费重修本职</button>}
    </div>
    <div className="manual-notes">
      <b>{job.description}</b>
      <p>普攻 {job.chain.length} 段　{job.chain.map(strike=>strike.name).join(' → ')}</p>
      {link&&<p>{link.name} · 普攻命中两次，2.6 秒内接普通技能。{link.detail}</p>}
      <p>生命 ×{job.stats.health} · 攻击 ×{job.stats.attack} · 移速 ×{job.stats.speed} · 减伤 +{Math.round(job.stats.reduction*100)}%</p>
      <p>轻点两次方向再按 {light} 手搓释放，伤害 +{Math.round((PROFESSION_RULES.manualDamage-1)*100)}%、消耗 -10%。</p>
    </div>
  </Manual>;
}
