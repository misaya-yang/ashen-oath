import flaskArt from '../../assets/icon-flask.webp?inline';
import {findLesson} from '../data/learnable';
import {pageNames} from '../domain/skillPages';
import {memo,useRef,useLayoutEffect, type RefObject, type MouseEvent, type PointerEvent} from 'react';
import {runtime,type UiState} from '../game/Runtime';
import {BINDINGS,keyLabel,keyboardLabel,skillControls} from '../game/combat/bindings';
import {content} from '../data/content';
import {findAdvancedOrPassive} from '../data/advancedArts';
import {auxiliaryStart,firstOath} from '../data/auxiliaryArts';
import {isSignatureArt} from '../data/signatureArts';
import {bloodMoonMove} from '../data/combatBalance';
import {PROFESSIONS} from '../data/professions';
import {partners} from '../data/assistSkills';
import {professionBar} from '../domain/professionBars';
import type {SkillDefinition} from '../shared/types';
import {Icon,preview} from './components';
import {skillReadout,skillLaneHint,touchLaneSummary} from './skillReadout';
import './auxiliary-hotbar.css';
import {skillUnlockProfile} from '../domain/skillUnlock';
import {liveFollowCombat,followReady,FollowRim} from './ClassFollowCue';

const secondPress:Readonly<Record<string,string>>={
 assassin_signature:'返影',paladin_signature:'坠裁',mage_signature:'换位',
};

// Match by equipped move, not by slot. An old save or a remapped keyboard
// must never be coached into a different attack.
const firstString:Record<string,readonly [string,string][]>={
 swordsman:[['sky_break','挑空'],['cinder_slash','接斩']],
 mage:[['mage_adv_2','穿行聚怪'],['mage_adv_1','追星']],
 guardian:[['guardian_adv_2','擒敌砸盾'],['guardian_crush','撞起']],
 assassin:[['assassin_backstab','绕背'],['assassin_rise','影牙挑空']],
 priest:[['priest_hook','拽回一排'],['priest_quake','落锤']],
 paladin:[['paladin_adv_2','推敌成排'],['paladin_flame','贯穿']],
 elementalist:[['elementalist_adv_2','滑行冰封'],['elementalist_orb','引爆']],
};

type SlotProps={
 shortfall?:boolean;cooling?:number;soft?:boolean;classLink?:boolean;
 label:string;index:number;skill:SkillDefinition|null;state?:NonNullable<ReturnType<typeof skillReadout>>['state'];
 opportunity?:'reprise'|'follow';readoutLabel?:string;description?:string;laneMark?:string;touch:boolean;fastTouch:boolean;bloodMoon?:boolean;
};

// The input shell owns touch de-duplication. The icon, glass, timer and
// captions reconcile only on a visible change; the simulation may publish
// many snapshots in between.
const SkillFace=memo(function SkillFace({label,skill,state,readoutLabel,laneMark,bloodMoon,touch}:Pick<SlotProps,
 'label'|'skill'|'state'|'readoutLabel'|'laneMark'|'bloodMoon'|'touch'>){
 const name=bloodMoon?bloodMoonMove.name:skill?.name;
 return <>
   {!touch&&<kbd>{label}</kbd>}{laneMark&&!bloodMoon&&<span className="slot-lane-mark" aria-hidden="true">{laneMark}</span>}
   {bloodMoon?<span className="blood-moon-icon" aria-hidden="true"/>:skill?<Icon move={skill.id} id={skill.icon||skill.id}/>:<span className="empty-glyph">◇</span>}

   {readoutLabel&&!bloodMoon&&<span className="slot-readout" aria-hidden="true"><b>{readoutLabel}</b>{state==='cooldown'&&<small>秒</small>}</span>}
   {touch&&<span className="touch-art-label" aria-hidden="true">{bloodMoon?'绝斩':skill?.ultimate?'觉醒':name??'空槽'}</span>}
   <span className="slot-title"><b>{name||'空槽'}</b>{skill&&!bloodMoon&&<small data-skill-role={skill.role||undefined}>{skill.ultimate?'觉醒':skill.role||skill.branch}</small>}</span>
 </>;
});

// Keep the transient, DOM-only cue out of the input shell. Remapping a
// skill, unmounting the bar or starting another CD cancels the old pulse.
function ReadyPulse({button,id,cooling}:{button:RefObject<HTMLButtonElement|null>;id?:string;cooling?:boolean}){
 const previous=useRef({id,cooling});
 useLayoutEffect(()=>{
  const old=previous.current;previous.current={id,cooling};
  if(!button.current||old.id!==id||!old.cooling||cooling)return;
  const node=button.current;
  node.dataset.cdReady='true';
  const timer=setTimeout(()=>delete node.dataset.cdReady,250);
  return ()=>{clearTimeout(timer);delete node.dataset.cdReady;};
 },[cooling,id,button]);
 return null;
}

// Trace the remaining time of this cast. Refunds and speed
// boosts shrink the arc at the same moment the simulation updates the label.
// No wall clock: the ring is still on pause, hit-stop and background tabs.
function CooldownArc({seconds,visible}:{seconds:number;visible:boolean}){
 const arc=useRef<HTMLSpanElement>(null),peak=useRef(seconds);
 useLayoutEffect(()=>{
   peak.current=Math.max(peak.current,seconds);
   arc.current?.style.setProperty('--cooling',(seconds/peak.current*360).toFixed(1)+'deg');
 },[seconds]);
 return <span className="cooldown-arc" hidden={!visible} ref={arc} aria-hidden="true"/>;
}

const SkillSlot=memo(function SkillSlot({label,index,skill,shortfall,cooling,soft,classLink,opportunity,state,readoutLabel,description,laneMark,touch,fastTouch,bloodMoon}:SlotProps){
 const touchStarted=useRef(false);
 const button=useRef<HTMLButtonElement>(null);
 const down=(e:PointerEvent<HTMLButtonElement>)=>{
  touchStarted.current=e.pointerType==='touch';
  if(!touchStarted.current||e.button!==0)return;
  // Match the direction/attack controls: the physical touch is the input
  // edge. Secondary fingers are intentional (e.g. moving + casting).
  e.preventDefault();
  e.currentTarget.setPointerCapture(e.pointerId);
  runtime.input?.setKey('TouchSlot'+index,true);
 };
 const click=(e:MouseEvent<HTMLButtonElement>)=>{
  const native=e.nativeEvent as globalThis.PointerEvent & {sourceCapabilities?:{firesTouchEvents?:boolean}};
  // WebKit can label the compatibility click after a touch as 'mouse'.
  // A real mouse press has already cleared touchStarted on pointerdown.
  // Zero-detail keyboard and assistive clicks remain actionable.
  if(touchStarted.current&&(native.pointerType==='touch'||native.sourceCapabilities?.firesTouchEvents||e.detail>0)){
    return;
  }
  if(!skill&&!bloodMoon){runtime.openPanel('skills');return;}
  runtime.cast(index);
 };
 const text=bloodMoon?'全场绝斩 · 破势':description;
 const name=bloodMoon?bloodMoonMove.name:skill?.name;
 return <button ref={button} type="button" data-shortfall={shortfall||undefined} data-soft={soft||undefined} className={'hot-slot '+(skill||bloodMoon?'':'empty')} data-skill-state={bloodMoon?'blood-moon':state}
   data-aux-idle={!touch&&index>=auxiliaryStart&&index<=8&&!cooling&&!opportunity&&!classLink||undefined} data-class-follow={classLink||undefined}
   data-opportunity={opportunity} data-combat-slot={index} data-core-touch={touch&&index<=4?'slot'+index:undefined} data-combat-skill={skill?.id} data-touch-label={touch&&index>=auxiliaryStart?label:undefined}
   onPointerDown={fastTouch?down:undefined}
   onLostPointerCapture={fastTouch?()=>runtime.input?.setKey('TouchSlot'+index,false):undefined} onClick={click}
   title={text??skill?.description??'学习传承后自由装配'} aria-description={text} aria-label={(touch?'':label+' ')+(name||'空技能槽')}>
   {!!cooling&&<CooldownArc key={skill?.id} seconds={cooling} visible={state==='cooldown'&&!bloodMoon}/>}
   {classLink&&<FollowRim/>}
   <ReadyPulse button={button} id={skill?.id} cooling={!!cooling}/>
   <SkillFace label={label} touch={touch} skill={skill} state={state} readoutLabel={readoutLabel} laneMark={laneMark} bloodMoon={bloodMoon}/>
 </button>;
});

export function CombatHotbar({view,touch=false,drawer=false,onCloseDrawer}:{view:UiState;touch?:boolean;drawer?:boolean;onCloseDrawer?:()=>void}){
 const s=view.campaign,p=view.combat?.player;if(!s||!p)return null;
 const book=s.books[s.classId],inCombat=view.scene==='Dungeon'||view.scene==='Training',combatTouch=touch&&inCombat;
 const unlock=skillUnlockProfile(s,view.training||view.scene==='Training');
 const job=s.profession,bar=job?professionBar(s,job):book.equipped;
 const reserve=unlock.auxiliaryUnlocked?s.skillPages?.[job??s.classId]?.slots:undefined,page=unlock.auxiliaryUnlocked?(runtime.input?.skillPage??0):0;
 const equipped=Array.from({length:auxiliaryStart},(_,i)=>bar[i]).map((key,i)=>page&&i<4?reserve?.[(page-1)*4+i]:key).map(id=>
  job?(PROFESSIONS[job].skills.find(skill=>skill.id===id)??(id?findAdvancedOrPassive(id)??findLesson(id)??null:null)):id?(content.skills[id]??findAdvancedOrPassive(id)??findLesson(id)??null):null);
 if(!job&&!bar[4]&&unlock.awakeningUnlocked)equipped[4]=firstOath[s.classId];
 const auxiliary=unlock.auxiliaryUnlocked?(runtime.combat?.auxiliaryArts??[]):[];
 const prepare=(skill:SkillDefinition|null,index:number)=>{
  const control=skillControls[index],key=keyLabel(runtime.input?.keyboardFor(control)??BINDINGS[control][0]);
  return {key,skill,index,hint:inCombat&&skill?skillLaneHint(skill,key,touch):null};
 };
 const mainBar=equipped
  .map(prepare)
  .filter(item=>(item.index<unlock.primarySlots)||(item.index===4&&unlock.awakeningUnlocked));
 // A partially filled legacy book must not move the signature to keys 1–3.
 const secondaryBar=auxiliary.map((skill,i)=>prepare(skill,isSignatureArt(skill.id)?8:i+auxiliaryStart));
 const signature=secondaryBar.find(item=>item.index===8);
 const free=unlock.freeArtUnlocked?runtime.combat?.freeArt:undefined;
 // Y stays on the first key of every page. The input layer translates its
 // physical slot; page offsets never affect this binding.
 if(free)mainBar.unshift(prepare(free,9));
 const touchLane=combatTouch&&view.focused&&!view.panels.length?touchLaneSummary([...mainBar,...secondaryBar].map(({hint})=>hint)):null;
 const links=liveFollowCombat(view);
 const hinted=links?.followUp,hintedId=hinted?.skill??(hinted?.control==='dodge'?'dodge':undefined);
 // The legacy guide also describes generic attacks, free recasts and ripostes.
 // A paid class destination must survive the actual buffer/cost ledger before
 // either the old outline or the new rim advertises it as a current choice.
 const follow=hintedId&&!hinted?.free&&!followReady(links,hintedId)?undefined:hinted,reprise=links?.reprise;
 const all=[...mainBar,...secondaryBar];
 const slot=all.find(item=>item.skill&&item.skill.id===(reprise?.id??follow?.skill));
 // If a custom loadout parks a follow on another page, show the actual way there;
 // don't put a gold frame on the unrelated move that now occupies the same key.
 const pageForFollow=links?.activeFollowSkillIds?.length&&reserve?.some(Boolean)
   ?pageNames.find((_name,n)=>n!==page&&(n===0?bar.slice(0,4):reserve.slice((n-1)*4,n*4))
      .some(id=>!!id&&followReady(links,id)&&!all.some(item=>item.skill?.id===id))):undefined;
 const needsDrawer=touch&&!drawer&&slot&&slot.index>=auxiliaryStart&&followReady(links,slot.skill?.id);
 const activeKey=slot?.key??(follow?.control&&keyboardLabel(follow.control,runtime.input));
 const direction=!reprise&&follow?.direction;
 const modifier=!direction?'':touch?{left:'←',right:'→'}[direction]:keyboardLabel(direction,runtime.input);
 const action=touch?(slot?.skill?(needsDrawer?'副栏 → ':'')+slot.skill.name:(follow?.control&&{light:'轻击',jump:'跳跃',dodge:'闪避'}[follow.control])):activeKey;
 const chain=links?.chainWindow;
 const intro=unlock.stage==='prologue'&&inCombat&&!view.storyStage&&!action&&!chain&&
   !p.dead&&view.combat?.enemies.some(e=>!e.dead);
 const starters=intro?firstString[job??s.classId].flatMap(([id,verb])=>{
   const item=mainBar.find(it=>it.skill?.id===id);
   if(!item?.skill||skillReadout(item.skill,p))return [];
   return [touch?item.skill.name:item.key+' '+verb];
 }):[];
 const light=touch?'轻击':keyboardLabel('light',runtime.input);
 const armed=p.statuses.linkCount===2&&p.statuses.linkWindow>0;
 const tip=intro&&starters.length
  ?(armed?'趁势接招':light+' × 2')+'  →  '+starters.join('  →  ')
  :!touch&&inCombat&&unlock.badgeText&&!action&&!chain?unlock.badgeText:null;
 const returnMove=chain&&secondPress[chain.skillId];
 const returnKey=chain&&all.find(item=>item.skill?.id===chain.skillId)?.key;
 const renderSlot=({key,skill,index,hint}:ReturnType<typeof prepare>)=>{
   const bloodMoon=index===4&&view.combat?.bloodMoon?.finisherReady;
   const opportunity=skill&&skill.id===chain?.skillId?'follow':skill&&slot?.index===index?(reprise?'reprise':'follow'):undefined;
   const isFreeRecast=!!skill&&!!follow?.free&&follow.skill===skill.id;
   const readout=skill?skillReadout(skill,p,opportunity==='reprise'||chain?.skillId===skill.id||isFreeRecast):null;
   const prompt=skill&&chain?.skillId===skill.id?returnMove:undefined;
   const details=index===8?skill?.description.replace('再按 4','再按 '+key):skill?.description;
   const classLink=!!skill&&!bloodMoon&&followReady(links,skill.id),dir=skill&&links?.followDirections?.[skill.id];
   const instruction=!dir?'':dir==='neutral'?' · 松开方向键':' · '+(touch?{left:'←',right:'→'}[dir]:keyboardLabel(dir,runtime.input));
   const description=[classLink?'连携就绪'+instruction:undefined,prompt?prompt+' · 再按 '+key:readout?.description,hint?.description,details].filter(Boolean).join('；')||undefined;
   return <SkillSlot cooling={skill&&!isFreeRecast&&!prompt?Math.max(0,Math.ceil((p.cooldowns[skill.id]??0)*10-1e-8))/10:0} soft={s.settings?.reducedFlash}
     shortfall={!!skill&&p.statuses?.['shortfall:'+skill.id]>(view.combat?.time??0)} key={index} classLink={classLink} opportunity={opportunity} label={key} index={index} skill={skill} state={isFreeRecast||prompt?'confirm':readout?.state}
     readoutLabel={prompt??(isFreeRecast?'二段':readout?.label)} description={description} laneMark={hint?.mark}
     touch={touch} fastTouch={touch&&(inCombat||index>=auxiliaryStart)&&!!(skill||bloodMoon)} bloodMoon={bloodMoon}/>;
 };
 const vial=keyboardLabel('quickItem',runtime.input),support=keyboardLabel('assist',runtime.input);
 const heal=keyLabel(runtime.input?.keyboardFor('heal')??'KeyQ');
 const pageButton=reserve?.some(Boolean)&&<button type="button" data-skill-page={page} data-follow-page={pageForFollow} aria-description={pageForFollow?'第'+pageForFollow+'页有可用连携':undefined} className="turn-skill-page"
    aria-label={'切换招式页 · 第'+pageNames[page]+'页'} onClick={()=>runtime.turnSkillPage()}>
    {!touch&&<kbd>{keyboardLabel('page',runtime.input)}</kbd>}{pageForFollow?'连携 · 第'+pageForFollow+'页':touch?pageNames[page]+'页':'第'+pageNames[page]+'页'} ›</button>;
 const flask=<button type="button" className="flask-slot" data-core-touch={touch?'heal':undefined} data-touch-label={touch?heal:undefined} onClick={()=>runtime.heal()} aria-label="使用圣露瓶"><kbd>{heal}</kbd><img src={flaskArt} alt=""/><b>{p.flasks} / {s.maxFlasks}</b></button>;
 const consumable=(s.inventory[s.quickItem||'ember_vial']||0)>0&&<button type="button" className="flask-slot quick-vial" data-touch-label={touch?vial:undefined} aria-label="使用快捷药水" onClick={()=>runtime.input?.trigger('quickItem')} title={'快捷药水 ('+vial+')'}><kbd>{vial}</kbd><img className="vial-icon" src={flaskArt} alt=""/><b>×{s.inventory[s.quickItem||'ember_vial']}</b></button>;
 const assist=s.assistJob&&<button type="button" className="hot-slot assist-slot" data-touch-label={touch?support:undefined} aria-label="传火援护" onClick={()=>runtime.input?.trigger('assist')} disabled={(view.combat?.assistCooldown??0)>0} title={`传火援护 · ${partners[s.assistJob].name} (${support}) · ${partners[s.assistJob].summary}`}><kbd>{support}</kbd><img className="partner-face" alt="" src={preview('face-'+s.assistJob)}/><span style={{fontSize:10,lineHeight:1.1}}>{(view.combat?.assistCooldown??0)>0?`${Math.ceil(view.combat!.assistCooldown!)}s`:touch?'援护':partners[s.assistJob].name.slice(0,2)}</span></button>;
 const secondary=secondaryBar.length>0&&<div className="auxiliary-hotbar">
    {!touch&&<span className="auxiliary-hotbar-label">副栏招式</span>}
    <div role="group" aria-label="副栏招式" className="auxiliary-skills">{secondaryBar.filter(item=>item.index<8).map(renderSlot)}</div>
    {signature&&<div role="group" aria-label="职业专属技" className="signature-skill">{renderSlot(signature)}</div>}
  </div>;
 return <div className={'hotbar'+(free?' has-free-art':'')+(touch?' touch-hotbar':'')+(secondaryBar.length?' has-auxiliary':'')} data-unlock-stage={unlock.stage}>
  {touch?<><div className="v6-core-arts" role="group" aria-label="主招式与圣露">{mainBar.filter(item=>item.index<=4).map(renderSlot)}{flask}</div>
    <div id="touch-arts-drawer" className="v6-arts-drawer" hidden={!drawer} role="group" aria-label="副栏与旅途工具"
      onKeyDown={e=>{if(e.key==='Escape'&&onCloseDrawer){e.preventDefault();e.stopPropagation();onCloseDrawer();}}}>
      {free&&renderSlot(mainBar[0])}{secondary}{consumable}{assist}{pageButton}
      {view.scene==='Dungeon'&&!view.training&&s.run&&<>
        <button type="button" className="v6-tool" onClick={()=>runtime.openMap()}>远征路线</button>
        <button type="button" className="v6-tool" onClick={()=>runtime.openPanel('inventory')}>行囊</button>
      </>}
      <button type="button" className="v6-tool" onClick={()=>runtime.openPanel('skills')}>招式手册</button>
      <button type="button" className="v6-tool" onClick={()=>runtime.openPanel('pause')}>暂停</button>
    </div></>:<>{pageButton}{flask}{consumable}<span className="hotbar-divider"/>{mainBar.map(renderSlot)}{assist}{secondary}</>}
  {chain&&(!action||returnMove)&&<div className="art-window" data-action-window="follow">
   <b>{returnMove??('连突 · 余 '+chain.segmentsLeft+' 段')}</b>
   <strong>{returnMove?'再按 '+returnKey:'方向 ＋ '+(touch?'再按':returnKey)}</strong>
   <small>{chain.remaining.toFixed(1)}s</small>
  </div>}
  {!returnMove&&action&&(reprise||follow)&&<div className="art-window" data-action-window={reprise?'reprise':'follow'} data-recast={follow?.free||undefined}>
    <b>{reprise?'精准闪避':follow?.free?'二段派生 · '+follow.name:follow?.name}</b>
    <strong>{modifier&&<>{modifier} ＋ </>}{action}</strong>
    {(reprise||follow?.free)&&<em>{follow?.free?'免费追击':'再放一次'}</em>}
    <small>{(Math.ceil((reprise??follow)!.remaining*10)/10).toFixed(1)}s</small>
  </div>}
  {touchLane&&!action&&!chain&&<span className="hotbar-lane-note" aria-hidden="true">{touchLane}</span>}
  {tip&&!drawer&&<span className="hotbar-unlock-note" data-unlock-note={unlock.stage} data-primed={armed||undefined} aria-hidden="true">{tip}</span>}
 </div>;
}
