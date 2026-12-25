import {QuickBarGuide,QuickBarDetail} from './QuickBarGuide';
import {AwakeningPage} from './AwakeningPage';
import {catalogueOf,comboCard,heritageSchools} from './skillCurriculum';
import {MANUAL_REWARD_LABEL,PROFESSIONS} from '../data/professions';
import {linkFor} from '../data/links';
import {skillCost} from '../game/combat/skillCost';
import type {SkillDefinition} from '../shared/types';
import {combatBalance} from '../data/combatBalance';
import {SchoolPicker,SkillPages,reserveLabel} from './SkillPages';
import {lessonsFor} from '../data/learnable';
import {Manual,SkillSeal} from './Manual';
import {firstOath} from '../data/auxiliaryArts';
import {quickSlotFor,quickSlots,quickControls} from './quickSlots';
import {keyboardLabel,skillControls} from '../game/combat/bindings';
import {acceptsSkill} from '../domain/skillSlots';
import {useEffect,useRef,useState} from 'react';
import {content} from '../data/content';
import {LEGACY_SLOT_COMMANDS,isSecondAwakening} from '../data/advancedArts';
import {findSkillRune} from '../data/skillRunes';
import {findKeystoneRune} from '../data/v7BuildSystem';
import {runtime} from '../game/Runtime';
import {Icon,Notice} from './components';
import {BookResetFooter} from './BookResetFooter';
import {liveSkillCooldown,mageRelayBindings,boundSkillKeys} from './progressionGuide';

export function Skills({retryPrep=false}:{retryPrep?:boolean}={}){
 const c=runtime.campaign!,s=c.state,b=c.currentBook(),job=s.profession,path=job??s.classId;
 const loadout=c.getLoadout(runtime.openStudy),keys=boundSkillKeys(runtime.input),assigned=quickSlots(loadout);
 const all=loadout.skillDefinitions,equipped=loadout.equipped,rankOf=(id:string)=>(job?loadout.skills:b.skills)[id]||0;
 const points=job?c.professionSp():b.points,builds=job?s.professionBooks?.[job]?.builds:b.builds;
 const canLearn=(id:string)=>job?c.canLearnProfessionSkill(id):c.canLearn(id);
 const accepts=(i:number,id:string)=>!job?acceptsSkill(i,id):all.some(a=>a.id===id&&a.kind==='active'&&!!a.ultimate===(i===4));
 const lookup=(id:string)=>all.find(v=>v.id===id),base=job?'基础':'流派';
 const lessons=lessonsFor(path),course='小招 '+lessons.length,awakening='觉醒';
 const shelf=(art:SkillDefinition)=>catalogueOf(art,!!job,lessons);
 const asked=runtime.getSnapshot().panels.at(-1),subject=asked?.kind==='skills'&&asked.subject?lookup(asked.subject):undefined;
 const [selected,setSelected]=useState(()=>subject?.id??(job?all[0]:all.find(v=>shelf(v)===base&&!b.skills[v.id]&&canLearn(v.id))??all[0]).id);
 const [filter,setFilter]=useState(()=>subject?shelf(subject):base),[branch,selectBranch]=useState(()=>subject&&shelf(subject)===course?subject.branch:lessons[0].branch);
 const schools=heritageSchools[s.classId];
 const schoolOf=(id:string)=>schools.findIndex(group=>group.ids.includes(id));
 const [openSchool,setSchool]=useState(()=>Math.max(0,schoolOf(selected))),[scope,setScope]=useState('全部');
 const [quick,selectQuick]=useState(0),[armed,setArmed]=useState<number|null>(null);
 const [slotIntent,setSlotIntent]=useState<number|null>(null),confirmSlot=useRef<HTMLButtonElement>(null);
 const slotButtons=useRef<Array<HTMLButtonElement|null>>([]),returnFocus=useRef<number|null>(null);
 const skill=lookup(selected)??all[0],rank=rankOf(skill.id),main=equipped.indexOf(skill.id);
 const bound=main>=0?keys[main]:null,cooldown=liveSkillCooldown(skill,rank,loadout.passives,loadout.stats.cdr);
 const currentQuick=quickSlotFor(assigned,skill.id);
 const readyKey=bound??(currentQuick>=0?keyboardLabel(skillControls[currentQuick],runtime.input):null);
 const rune=loadout.skillRunes?.map(findSkillRune).find(r=>r?.moveId===skill.id);
 const keystone=findKeystoneRune(loadout.keystoneId);
 const onPage=reserveLabel(loadout,skill.id),cost=skillCost(skill);
 const sequence=job?PROFESSIONS[job].commands[skill.id]:LEGACY_SLOT_COMMANDS[main];
 const loop=comboCard(path,loadout,runtime.input),opening=job?undefined:firstOath[s.classId],link=linkFor(path);
 const glyph={up:'↑',left:'←',right:'→',down:'↓'};
 function openBranch(name:string){
   selectBranch(name);setFilter(course);setSelected(lessons.find(a=>a.branch===name)!.id);
 }
 const list=all.filter(a=>filter===course?a.branch===branch:filter===base?job?PROFESSIONS[job].skills.some(x=>x.id===a.id)&&!a.ultimate:schoolOf(a.id)>=0:shelf(a)===filter);
 const eligibleInScope=(a:SkillDefinition)=>scope==='全部'||(scope==='已习得'?rankOf(a.id)>0:canLearn(a.id));
 function revealArt(art:SkillDefinition){
   const tab=shelf(art);setFilter(tab);setSelected(art.id);
   if(tab===course)selectBranch(art.branch);if(tab===base&&!job)setSchool(schoolOf(art.id));
 }
 function choosePage(page:string){
   if(page==='常驻'){setSlotIntent(null);setFilter(page);return;}
   if(page===course){openBranch(branch);return;}
   setFilter(page);
   if(page===awakening){setSlotIntent(null);setSelected(equipped[4]??all.find(a=>a.ultimate)!.id);return;}
   const candidate=page===base&&!job?all.find(a=>schools[Math.max(openSchool,0)].ids.includes(a.id)&&eligibleInScope(a)):
      all.find(a=>shelf(a)===page&&eligibleInScope(a));
   if(candidate)setSelected(candidate.id);
 }
 const filters=[base,'本体进阶',course,'被动',awakening,'常驻'];
 const relay=path==='mage'?mageRelayBindings(b,runtime.input):null;
 const intendedKey=slotIntent===null?null:keys[slotIntent];
 const newActive=rank===0&&skill.kind==='active',learnSlot=newActive?slotIntent:null;
 const firstEmpty=equipped.findIndex((id,i)=>id===null&&accepts(i,skill.id));
 const target=newActive?learnSlot??(firstEmpty>=0?firstEmpty:null):null;
 const targetKey=target===null?null:keys[target],targetTaken=learnSlot!==null&&equipped[learnSlot]!==null;
 const eligible=!runtime.training&&canLearn(skill.id),canConfirm=eligible&&!targetTaken&&(learnSlot===null||accepts(learnSlot,skill.id));
 const formal=!job&&runtime.practiceFormalSkill(skill.id);
 const formalNote=formal&&(formal.rank>0?'正式档已习得 · '+(skill.kind==='passive'?'被动生效':formal.slot>=0?keys[formal.slot]+' 槽':'尚未装槽')
  :formal.learnable?'正式档可领悟 · '+skill.cost+' 悟点':'正式档尚缺：'+(formal.missing.join('、')||'当前不可领悟'));
 useEffect(()=>{
  // After spending a point the same button becomes a rank-up. Return focus
  // to the newly equipped slot, so the next Enter cannot buy another rank.
  if(returnFocus.current!==null){slotButtons.current[returnFocus.current]?.focus();returnFocus.current=null;}
  else if(slotIntent!==null)confirmSlot.current?.focus();
 },[slotIntent,skill.id,rank]);
 function openSlot(i:number,id:string|null){
  if(i===4){choosePage(awakening);return;}
  if(id){const art=lookup(id);if(art)revealArt(art);setSlotIntent(null);return;}
  if(filter===awakening||filter==='常驻')setFilter(base);
  // An explicit open slot complements, rather than replaces, a chosen new art.
  // As before, only the lower confirmation is allowed to change the book.
  const suitable=accepts(i,skill.id)&&(rank>0||eligible)?skill
   :all.find(v=>accepts(i,v.id)&&rankOf(v.id)>0&&!equipped.includes(v.id))
    ||all.find(v=>accepts(i,v.id)&&rankOf(v.id)>0);
  if(suitable)revealArt(suitable);
  if(i===slotIntent)confirmSlot.current?.focus();else setSlotIntent(i);
 }
 function assign(slot:number,key:string){
  if(runtime.act(()=>job?c.bindProfessionSkill(skill.id,slot):c.equipSkill(skill.id,slot),'已装入 '+key+' 槽'))setSlotIntent(null);
 }
 function learn(){
  if(c!==runtime.campaign||runtime.training)return;
  const receipt=(rank?'精进':'习得')+'「'+skill.name+'」'+(targetKey?' · 已装入 '+targetKey:newActive?' · 尚未装槽':'');
  // Confirm the exact destination shown, including the ordinary first vacancy.
  if(runtime.act(()=>job?c.learnProfessionSkill(skill.id):c.learn(skill.id,target??undefined),receipt)&&target!==null){
   returnFocus.current=target;setSlotIntent(null);
  }
 }
 function artButton(v:SkillDefinition){
   const r=rankOf(v.id),own=equipped.indexOf(v.id),aux=quickSlotFor(assigned,v.id),idx=own>=0?own:aux;
   const reserved=reserveLabel(loadout,v.id);
   return <button key={v.id} data-skill={v.id} data-art={job?v.id:undefined} aria-pressed={skill.id===v.id}
     className={'skill-card '+(v.id===skill.id?'selected ':'')+(!r&&!canLearn(v.id)?'locked':'')} onClick={()=>setSelected(v.id)}>
      <Icon move={v.id} id={v.icon??v.id}/><div><small>{v.ultimate?'一觉':v.role||v.branch}</small><b>{v.name}</b>
      <span>{r?'第 '+r+' 阶':canLearn(v.id)?'可领悟':'誓阶 '+v.level}</span></div>
      {idx>=0?<kbd data-aux={own<0||undefined}>{keyboardLabel(skillControls[idx],runtime.input)}</kbd>:reserved?<kbd>{reserved}</kbd>:null}
     </button>;
 }
 return <Manual id={path} points={points} retry={retryPrep} bio={<>
   <section className="workbench-core" aria-label="核心职业特性"><small>职业特性</small><b>{loop.name}</b><span>{loop.title}</span>
    <ol aria-label="连招循环">{loop.steps.map((beat,i)=><li key={i}><kbd>{beat.key??'未装'}</kbd> {beat.label}</li>)}</ol>
    <p>{loop.summary}</p>
    {keystone&&<small style={{color:'var(--ao-gold-bright)',display:'block',marginTop:4}} data-active-keystone={keystone.id}>✦ 流派基石 · {keystone.name}（{keystone.skillName}）</small>}
   </section>
   <div className="workbench-label">主技能 <span>4 槽</span><em>觉醒</em></div>
   <div className="book-loadout">{keys.map((key,i)=>{
    const id=equipped[i]??(i===4?opening?.id??null:null),found=id?(id===opening?.id?opening:lookup(id)):null,name=found?.name??'空槽';
    return <button key={key} data-primary-slot={i<4?i:undefined} data-awakening-slot={i===4||undefined}
      ref={el=>{slotButtons.current[i]=el;}} className={slotIntent===i?'selected':undefined} onClick={()=>openSlot(i,id)}
      title={id?name:'选择装入 '+key+' 槽'} aria-label={key+' 槽 · '+name+(id?'':'，选择装入')} aria-pressed={id?undefined:slotIntent===i}>
      <kbd>{key}</kbd>{id?<Icon move={id} id={found?.icon??id}/>:<span>＋</span>}<span className="workbench-move" aria-hidden="true">{name}</span></button>;
   })}</div>
   <div className="workbench-side" role="group" aria-label="可选快捷副槽"><small>副槽</small>{[0,1].map(i=><button type="button" key={i} data-secondary-slot={i}
     onClick={()=>{setSlotIntent(null);selectQuick(i);setFilter('常驻');}}><kbd>{keyboardLabel(skillControls[quickControls[i]],runtime.input)}</kbd> {assigned[i]?.name??'空槽'}</button>)}</div>
   </>} catalog={<>
    <nav className="filters" aria-label="招式分页">{filters.map(v=><button key={v} className={v===filter?'selected':''} aria-pressed={v===filter} data-curriculum-tab={v} data-lessons={v===course||undefined} data-awakenings={v===awakening||undefined} data-quick-page={v==='常驻'||undefined} onClick={()=>choosePage(v)}>{v}</button>)}</nav>
    {filter===course&&<SchoolPicker path={path} branch={branch} choose={openBranch}/>}
    {filter==='常驻'?<QuickBarGuide book={loadout} index={quick} choose={selectQuick}/>:filter===awakening?<AwakeningPage arts={all} current={equipped[4]} opening={opening?.name} selected={skill.id} binding={keys[4]} select={setSelected} rank={rankOf} profession={!!job}/>:<>
     <label className="workbench-filter">招式筛选 <select value={scope} onChange={e=>setScope(e.target.value)}>{['全部','已习得','可领悟'].map(n=><option key={n}>{n}</option>)}</select></label>
     {!job&&filter===base?<div className="workbench-schools" aria-label="三个战斗流派">{schools.map((g,i)=>{
       const arts=g.ids.map(lookup).filter((a):a is SkillDefinition=>!!a).filter(eligibleInScope);
       return <details key={g.title} data-heritage-school={i} open={openSchool===i}>
         <summary onClick={e=>{e.preventDefault();if(openSchool===i){setSchool(-1);return;}setSchool(i);if(arts.length)setSelected(arts[0].id);}}><b>{g.title}</b><span>{arts.length} 式</span><small>{g.cue}</small></summary>
         <div className="skill-grid">{arts.map(artButton)}{!arts.length&&<small>当前筛选下没有招式</small>}</div>
       </details>;
     })}</div>:<div className="skill-grid" key={filter+branch}>{list.filter(eligibleInScope).map(artButton)}{!list.some(eligibleInScope)&&<small>当前筛选下没有招式</small>}</div>}
    </>}
  </>} detail={filter==='常驻'?<QuickBarDetail book={loadout} index={quick}/>:
   <aside className="skill-detail" data-awake={filter===awakening||undefined}>
    <SkillSeal move={skill.id} icon={skill.icon??skill.id}/><div className="manual-title"><small>{skill.ultimate?(isSecondAwakening(skill.id)?'二觉':'一觉'):skill.branch} · {skill.role||(skill.kind==='active'?'主动招式':'被动传承')}</small><h3>{skill.name}</h3><b>{rank} / {skill.maxRank} 阶{readyKey?' · '+readyKey+' 槽':''}</b></div>
    <p>{skill.description}</p>
    {skill.requiresShield&&<p className="book-aux-note">需持盾 · 收回飞盾前只能用徒手攻击和非盾技。</p>}
    {rune&&<small style={{color:'var(--ao-gold)'}}>印记 · {rune.name}：{rune.summary.split('。')[0]}</small>}
    {keystone?.moveId===skill.id&&<small style={{color:'var(--ao-gold-bright)',display:'block',marginTop:3}} data-detail-keystone={keystone.id}>✦ 基石 · {keystone.name}：{keystone.mechanism} 代价：{keystone.tradeoff}</small>}
    {onPage&&<small className="reserve-location">已装入 {onPage}　·　{keyboardLabel('page',runtime.input)} 切换招式页</small>}
    {s.settings.directionCommands!==false&&sequence&&<small style={{display:'block'}}>手搓 {sequence.map(d=>glyph[d]).join(' ')} 松开方向再按 {keyboardLabel('light',runtime.input)} · {MANUAL_REWARD_LABEL}</small>}
    <dl className="detail-stats">
     <div><dt>{cost.kind==='mana'?'基础星辉':'基础气力'}</dt><dd>{cooldown===null?'—':cost.amount}</dd></div>
     <div><dt>{rank>0?'当前冷却':'初阶冷却'}</dt><dd>{cooldown===null?'—':cooldown.toFixed(1)+' 秒'}</dd></div>
     <div><dt>倍率 / 破势</dt><dd>{skill.kind==='passive'?'常驻':`${Math.round((skill.power??1)*(1+(skill.rankPower??.22)*Math.max(0,rank-1))*100)}% / ${skill.poiseDamage??0}`}</dd></div>
     <div><dt>{skill.ultimate?'打击节拍':'解锁誓阶'}</dt><dd>{skill.ultimate?combatBalance.awakening.beats.length:skill.level}</dd></div>
    </dl>
    {formalNote?<Notice>{formalNote}</Notice>:skill.requiresBoss&&!s.defeated.includes(skill.requiresBoss)?<Notice>{runtime.training?'正式解锁需':''}击败 {content.bosses[skill.requiresBoss].name} 后领悟。</Notice>:null}
    {skill.prerequisites?.length?<p className="muted">前置：{skill.prerequisites.map(id=>content.skills[id].name).join('、')}</p>:null}
    {formal?<button className="primary learn-button" data-practice-return={skill.id} onClick={()=>runtime.leaveTraining(skill.id)}>回城查看此招</button>
     :<button className="primary learn-button" ref={learnSlot!==null&&canConfirm?confirmSlot:null}
       data-learn={skill.id} data-study={job?skill.id:undefined} data-learn-slot={learnSlot===null?undefined:targetKey??undefined} disabled={!canConfirm}
       onClick={learn}>{runtime.training?(runtime.openStudy?'演武中已开放':'实装试打中'):rank>=skill.maxRank?'传承圆满':
        (rank?'升至 '+(rank+1)+' 阶':targetKey?'领悟并装入 '+targetKey:newActive?'领悟（暂不装槽）':'领悟')+' · '+(rank?1:skill.cost)+' 悟点'}</button>}
    {rank>0&&skill.kind==='active'?<SkillPages key={skill.id} book={loadout} skill={skill}><div className="equip-keys" role="group" aria-label="装配技能至指定槽">
     <small role={intendedKey?'status':undefined}>{intendedKey?intendedKey+' 槽待装：选好招式，再点 '+intendedKey+' 确认。':bound?bound+' 槽已装 · 有招则互换':'未装槽 · 有招则卸下原招'}</small>
     <div>{keys.map((key,i)=>{
      if(filter===awakening&&i!==4)return null;
      const occupant=equipped[i],same=occupant===skill.id,name=occupant?lookup(occupant)?.name??null:null;
      const consequence=same?'已装 '+skill.name
       :name?bound?'与 '+name+' 互换，原招移到 '+bound+' 槽':'装入 '+skill.name+'，卸下 '+name
       :bound?'移至空槽，原 '+bound+' 槽留空':'装入空槽';
      return <button key={key} ref={slotIntent===i?confirmSlot:null} className={slotIntent===i?'selected':undefined}
       data-equip-skill={skill.id} data-bind-slot={job?i:undefined} data-slot={i} aria-label={key} aria-description={consequence} title={consequence} disabled={same||!accepts(i,skill.id)}
       onClick={()=>assign(i,key)}><span>{key}</span><small aria-hidden="true">{filter===awakening?same?'已装备':'装备'+(isSecondAwakening(skill.id)?'二觉':'一觉'):name||'空槽'}</small></button>;
     })}</div>
    </div></SkillPages>
     :intendedKey?<p className="muted" role="status">{intendedKey} 槽待装：{targetTaken?'槽位已被占用，请重新选择。':learnSlot!==null&&canConfirm?'可直接领悟并装入。':'先选一招已学或可领悟的主动招式。'}</p>:null}
   </aside>
  }>
   {(!job||s.route==='town'&&!runtime.training)&&<div className="builds">{[0,1,2].map(i=><div key={i}><b>配装 {i+1}</b><button data-build-save={i} onClick={()=>runtime.act(()=>c.saveBuild(i),'配装已保存')}>保存</button><button data-build-load={i} disabled={!builds?.[i]} onClick={()=>{if(runtime.act(()=>c.loadBuild(i),'已套用配装'))setSlotIntent(null);}}>套用</button></div>)}</div>}
  {relay?<div aria-label="霜雷连携" className="notice">
   <b>霜雷连携：</b>{relay.map((part,i)=><span key={part.id}>{i?' → ':''}{part.key?<kbd>{part.key}</kbd>:null}{part.name}{part.key?'':part.learned?'（未装入技能槽）':'（未领悟）'}</span>)}
   <span>。先用冰针命中，再趁霜标还在接雷，下一跳更远。</span>
  </div>:null}
  {job?<div className="manual-notes"><b>{PROFESSIONS[job].name} · 普攻 {PROFESSIONS[job].chain.length} 段</b><p>{PROFESSIONS[job].chain.map(p=>p.name).join(' → ')}</p>{link&&<p>{link.name} · 普攻命中两次后接普通技能。{link.detail}</p>}
   {!runtime.training&&s.route==='town'&&(armed===null?<button onClick={()=>setArmed(s.revision)}>免费重修本职</button>:<div role="group" aria-label="重修本职"><p>退还本职悟点，当前技能页会重新整理。</p><button onClick={()=>setArmed(null)}>保留招式</button><button onClick={()=>{if(c===runtime.campaign&&armed===s.revision)runtime.act(()=>c.resetProfessionBook(),'已重修本职，悟点退还');setArmed(null);}}>确认重修</button></div>)}
  </div>:<BookResetFooter campaign={c} training={runtime.training} retryRunId={retryPrep?s.result?.runId:undefined}/>}
 </Manual>;
}
