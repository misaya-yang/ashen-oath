import {QuickBarGuide,QuickBarDetail} from './QuickBarGuide';
import {AwakeningPage} from './AwakeningPage';
import {combatBalance} from '../data/combatBalance';
import {SchoolPicker,SkillPages,reserveLabel} from './SkillPages';
import {lessonsFor} from '../data/learnable';
import {Manual,SkillSeal} from './Manual';
import {firstOath,auxiliaryArts,auxiliaryStart} from '../data/auxiliaryArts';
import {keyboardLabel,skillControls} from '../game/combat/bindings';
import {acceptsSkill} from '../domain/skillSlots';
import {useEffect,useRef,useState} from 'react';
import {content} from '../data/content';
import {LEGACY_SLOT_COMMANDS,isSecondAwakening} from '../data/advancedArts';
import {findSkillRune} from '../data/skillRunes';
import {runtime} from '../game/Runtime';
import {Icon,Notice} from './components';
import {BookResetFooter} from './BookResetFooter';
import {boundSkillKey,liveSkillCooldown,mageRelayBindings,boundSkillKeys} from './progressionGuide';

export function Skills({retryPrep=false}:{retryPrep?:boolean}={}){
 const c=runtime.campaign!,s=c.state,b=c.currentBook(),mage=s.classId==='mage';
 const [quick,selectQuick]=useState(4);
 const loadout=c.getLoadout(runtime.openStudy),keys=boundSkillKeys(runtime.input),extra=auxiliaryArts(loadout);
 const all=loadout.skillDefinitions;
 const lookup=(id:string)=>all.find(v=>v.id===id);
 const [filter,setFilter]=useState('全部'),[selected,setSelected]=useState(()=>{
  const panel=runtime.getSnapshot().panels.at(-1),asked=panel?.kind==='skills'&&panel.subject?lookup(panel.subject):null;
  return asked?.classId===s.classId?asked.id:all.find(v=>!b.skills[v.id]&&c.canLearn(v.id))?.id||all[0].id;
 });
 const [slotIntent,setSlotIntent]=useState<number|null>(null),confirmSlot=useRef<HTMLButtonElement>(null);
 const slotButtons=useRef<Array<HTMLButtonElement|null>>([]),returnFocus=useRef<number|null>(null);
 const skill=lookup(selected)?.classId===s.classId?lookup(selected)!:all[0];
 const rank=b.skills[skill.id]||0,bound=boundSkillKey(b,skill.id,runtime.input),cooldown=liveSkillCooldown(skill,rank,loadout.passives,loadout.stats.cdr);
 const rune=loadout.skillRunes?.map(findSkillRune).find(r=>r?.moveId===skill.id);
 const onPage=reserveLabel(loadout,skill.id);
 const sequence=LEGACY_SLOT_COMMANDS[b.equipped.indexOf(skill.id)];
 const glyph={up:'↑',left:'←',right:'→',down:'↓'};
 const lessons=lessonsFor(s.classId),[branch,selectBranch]=useState(lessons[0].branch);
 const course='小招 '+lessons.length;
 function openBranch(name:string){
   selectBranch(name);setFilter(course);setSelected(lessons.find(a=>a.branch===name)!.id);
 }
 const awakening='觉醒';
 function choosePage(page:string){
   if(page==='常驻'){setSlotIntent(null);setFilter(page);return;}
   if(page===course){openBranch(branch);return;}
   setFilter(page);
   if(page===awakening){
     setSlotIntent(null);
     setSelected(b.equipped[4]??all.find(a=>a.ultimate)!.id);
   }else if(filter===awakening||filter==='常驻'){
     const first=all.find(a=>page==='全部'||page===a.branch||page==='被动'&&a.kind==='passive'||page==='已习得'&&b.skills[a.id]||page==='可领悟'&&c.canLearn(a.id));
     if(first)setSelected(first.id);
   }
 }
 const list=all.filter(v=>(filter===course&&v.branch===branch)||filter==='全部'||filter==='已习得'&&b.skills[v.id]||filter==='可领悟'&&c.canLearn(v.id)||filter==='被动'&&v.kind==='passive'||v.branch===filter);
 const filters=['全部','常驻',course,'本体进阶',awakening,...content.classes[s.classId].branches,'被动','已习得','可领悟'];
 const relay=mage?mageRelayBindings(b,runtime.input):null;
 const intendedKey=slotIntent===null?null:keys[slotIntent];
 const newActive=rank===0&&skill.kind==='active',learnSlot=newActive?slotIntent:null;
 const firstEmpty=b.equipped.findIndex((id,i)=>id===null&&acceptsSkill(i,skill.id));
 const target=newActive?learnSlot??(firstEmpty>=0?firstEmpty:null):null;
 const targetKey=target===null?null:keys[target],targetTaken=learnSlot!==null&&b.equipped[learnSlot]!==null;
 const eligible=!runtime.training&&c.canLearn(skill.id),canConfirm=eligible&&!targetTaken&&(learnSlot===null||acceptsSkill(learnSlot,skill.id));
 const formal=runtime.practiceFormalSkill(skill.id);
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
  if(filter===awakening||filter==='常驻')setFilter('全部');
  if(id){setSelected(id);setSlotIntent(null);return;}
  // An explicit open slot complements, rather than replaces, a chosen new art.
  // As before, only the lower confirmation is allowed to change the book.
  const suitable=acceptsSkill(i,skill.id)&&(rank>0||eligible)?skill
   :list.find(v=>acceptsSkill(i,v.id)&&b.skills[v.id]>0&&!boundSkillKey(b,v.id,runtime.input))
    ||list.find(v=>acceptsSkill(i,v.id)&&b.skills[v.id]>0);
  if(suitable)setSelected(suitable.id);
  if(i===slotIntent)confirmSlot.current?.focus();else setSlotIntent(i);
 }
 function assign(slot:number,key:string){
  if(runtime.act(()=>c.equipSkill(skill.id,slot),'已装入 '+key+' 槽'))setSlotIntent(null);
 }
 function learn(){
  if(c!==runtime.campaign||runtime.training)return;
  const receipt=(rank?'精进':'习得')+'「'+skill.name+'」'+(targetKey?' · 已装入 '+targetKey:newActive?' · 尚未装槽':'');
  // Confirm the exact destination shown, including the ordinary first vacancy.
  if(runtime.act(()=>c.learn(skill.id,target??undefined),receipt)&&target!==null){
   returnFocus.current=target;setSlotIntent(null);
  }
 }
 return <Manual id={s.classId} points={b.points} retry={retryPrep} bio={<>
   <h3>快捷招式　·　习得 {all.filter(v=>b.skills[v.id]).length} / {all.length}</h3>
   <div className="book-loadout">{keys.map((key,i)=>{
    const id=b.equipped[i]??(i===4?firstOath[s.classId].id:null),found=id===firstOath[s.classId].id?firstOath[s.classId]:id?lookup(id):null,name=found?.name??'空槽';
    return <button key={key} ref={el=>{slotButtons.current[i]=el;}} className={slotIntent===i?'selected':undefined} onClick={()=>openSlot(i,id)} title={id?name:'选择装入 '+key+' 槽'} aria-label={key+' 槽 · '+name+(id?'':'，选择装入')} aria-pressed={id?undefined:slotIntent===i}><kbd>{key}</kbd>{id?<Icon move={id} id={found?.icon??id}/>:<span>＋</span>}</button>;
   })}</div>
  {extra.length>0&&<div className="book-reserves" aria-label="副栏招式">
    <strong>副栏</strong>{extra.map((art,i)=><span key={art.id} title={art.description}>
      <kbd>{keyboardLabel(skillControls[auxiliaryStart+i],runtime.input)}</kbd><Icon move={art.id} id={art.icon??art.id}/>{art.name}
    </span>)}
  </div>}
  </>} catalog={<>
    <nav className="filters">{filters.map(v=><button key={v} className={v===filter?'selected':''} aria-pressed={v===filter} data-lessons={v===course||undefined} data-awakenings={v===awakening||undefined} data-quick-page={v==='常驻'||undefined} onClick={()=>choosePage(v)}>{v}</button>)}</nav>
     {filter===course&&<SchoolPicker path={s.classId} branch={branch} choose={openBranch}/>}
    {filter==='常驻'?<QuickBarGuide book={loadout} index={quick} choose={selectQuick}/>:filter===awakening?<AwakeningPage arts={all} current={b.equipped[4]} opening={firstOath[s.classId].name} selected={skill.id} binding={keys[4]} select={setSelected} rank={id=>b.skills[id]||0}/>:<div className="skill-grid" key={filter+branch}>{list.map(v=><button key={v.id} data-skill={v.id} className={'skill-card '+(v.id===skill.id?'selected ':'')+(!b.skills[v.id]&&!c.canLearn(v.id)?'locked':'')} onClick={()=>setSelected(v.id)}><Icon move={v.id} id={v.icon??v.id}/><div><small>{reserveLabel(loadout,v.id)||v.branch+' · '+(v.kind==='passive'?'被动':v.role||'本体')}</small><b>{v.name}</b><span>{b.skills[v.id]?'◆'.repeat(Math.min(5,b.skills[v.id])):c.canLearn(v.id)?'可领悟':'Lv.'+v.level}</span></div></button>)}</div>}
  </>} detail={filter==='常驻'?<QuickBarDetail book={loadout} index={quick}/>:
   <aside className="skill-detail" data-awake={filter===awakening||undefined}>
    <SkillSeal move={skill.id} icon={skill.icon??skill.id}/><div className="manual-title"><small>{skill.ultimate?(isSecondAwakening(skill.id)?'二觉':'一觉'):skill.branch} · {skill.role||(skill.kind==='active'?'主动招式':'被动传承')}</small><h3>{skill.name}</h3><b>{rank} / {skill.maxRank} 阶{bound?' · '+bound+' 槽':''}</b></div>
    <p>{skill.description}</p>
    {rune&&<small style={{color:'#f6d28b'}}>印记 · {rune.name}：{rune.summary.split('。')[0]}</small>}
    {onPage&&<small className="reserve-location">已装入 {onPage}　·　{keyboardLabel('page',runtime.input)} 切换招式页</small>}
    {sequence&&<small style={{display:'block'}}>手搓 {sequence.map(d=>glyph[d]).join(' ')} 松开方向再按 {keyboardLabel('light',runtime.input)} · 伤害 +10%，消耗 -10%</small>}
    <dl className="detail-stats">
     <div><dt>{mage?'基础星辉':'基础气力'}</dt><dd>{cooldown===null?'—':mage?skill.mana??12:skill.stamina??15}</dd></div>
     <div><dt>{rank>0?'当前冷却':'初阶冷却'}</dt><dd>{cooldown===null?'—':cooldown.toFixed(1)+' 秒'}</dd></div>
     <div><dt>倍率 / 破势</dt><dd>{skill.kind==='passive'?'常驻':`${Math.round((skill.power??1)*(1+(skill.rankPower??.22)*Math.max(0,rank-1))*100)}% / ${skill.poiseDamage??0}`}</dd></div>
     <div><dt>{skill.ultimate?'打击节拍':'解锁誓阶'}</dt><dd>{skill.ultimate?combatBalance.awakening.beats.length:skill.level}</dd></div>
    </dl>
    {formalNote?<Notice>{formalNote}</Notice>:skill.requiresBoss&&!s.defeated.includes(skill.requiresBoss)?<Notice>{runtime.training?'正式解锁需':''}击败 {content.bosses[skill.requiresBoss].name} 后领悟。</Notice>:null}
    {skill.prerequisites?.length?<p className="muted">前置：{skill.prerequisites.map(id=>content.skills[id].name).join('、')}</p>:null}
    {formal?<button className="primary learn-button" data-practice-return={skill.id} onClick={()=>runtime.leaveTraining(skill.id)}>回城查看此招</button>
     :<button className="primary learn-button" ref={learnSlot!==null&&canConfirm?confirmSlot:null}
       data-learn={skill.id} data-learn-slot={learnSlot===null?undefined:targetKey??undefined} disabled={!canConfirm}
       onClick={learn}>{runtime.training?(runtime.openStudy?'演武中已开放':'实装试打中'):rank>=skill.maxRank?'传承圆满':
        (rank?'升至 '+(rank+1)+' 阶':targetKey?'领悟并装入 '+targetKey:newActive?'领悟（暂不装槽）':'领悟')+' · '+(rank?1:skill.cost)+' 悟点'}</button>}
    {rank>0&&skill.kind==='active'?<SkillPages key={skill.id} book={loadout} skill={skill}><div className="equip-keys" role="group" aria-label="装配技能至指定槽">
     <small role={intendedKey?'status':undefined}>{intendedKey?intendedKey+' 槽待装：选好招式，再点 '+intendedKey+' 确认。':bound?bound+' 槽已装 · 有招则互换':'未装槽 · 有招则卸下原招'}</small>
     <div>{keys.map((key,i)=>{
      if(filter===awakening&&i!==4)return null;
      const occupant=b.equipped[i],same=occupant===skill.id,name=occupant?lookup(occupant)?.name??null:null;
      const consequence=same?'已装 '+skill.name
       :name?bound?'与 '+name+' 互换，原招移到 '+bound+' 槽':'装入 '+skill.name+'，卸下 '+name
       :bound?'移至空槽，原 '+bound+' 槽留空':'装入空槽';
      return <button key={key} ref={slotIntent===i?confirmSlot:null} className={slotIntent===i?'selected':undefined}
       data-equip-skill={skill.id} data-slot={i} aria-label={key} aria-description={consequence} title={consequence} disabled={same||!acceptsSkill(i,skill.id)}
       onClick={()=>assign(i,key)}><span>{key}</span><small aria-hidden="true">{filter===awakening?same?'已装备':'装备'+(isSecondAwakening(skill.id)?'二觉':'一觉'):name||'空槽'}</small></button>;
     })}</div>
    </div></SkillPages>
     :intendedKey?<p className="muted" role="status">{intendedKey} 槽待装：{targetTaken?'槽位已被占用，请重新选择。':learnSlot!==null&&canConfirm?'可直接领悟并装入。':'先选一招已学或可领悟的主动招式。'}</p>:null}
   </aside>
  }>
   <div className="builds">{[0,1,2].map(i=><div key={i}><b>配装 {i+1}</b><button data-build-save={i} onClick={()=>runtime.act(()=>c.saveBuild(i),'配装已保存')}>保存</button><button data-build-load={i} disabled={!b.builds[i]} onClick={()=>{if(runtime.act(()=>c.loadBuild(i),'已套用配装'))setSlotIntent(null);}}>套用</button></div>)}</div>
  {relay?<div aria-label="霜雷连携" className="notice">
   <b>霜雷连携：</b>{relay.map((part,i)=><span key={part.id}>{i?' → ':''}{part.key?<kbd>{part.key}</kbd>:null}{part.name}{part.key?'':part.learned?'（未装入技能槽）':'（未领悟）'}</span>)}
   <span>。先用冰针命中，再趁霜标还在接雷，下一跳更远。</span>
  </div>:null}
  <BookResetFooter campaign={c} training={runtime.training} retryRunId={retryPrep?s.result?.runId:undefined}/>
 </Manual>;
}
