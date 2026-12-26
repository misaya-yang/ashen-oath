import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {combatBalance} from '../data/combatBalance';
import {runtime,type UiState} from '../game/Runtime';
import {skillUnlockProfile} from '../domain/skillUnlock';
import {CombatHotbar} from './CombatHotbar';
import {TouchJoystick} from './TouchJoystick';
import {executionTarget} from '../game/combat/execution';
import './touch-deck.css';
import {liveFollowCombat,followReady,FollowRim} from './ClassFollowCue';
function Key({code,label,core,face=label,className='',recovering=false,classLink=false,soft=false}:{code:string;label:string;core?:string;face?:string;className?:string;recovering?:boolean;classLink?:boolean;soft?:boolean}){
 const contacts=useRef(new Set<number>());
 useEffect(()=>{
   const active=contacts.current;
   return ()=>{if(active.size)runtime.input?.cancelPointerKey(code);active.clear();};
 },[code]);
 const done=(id:number,cancelled=false)=>{
  if(!contacts.current.delete(id)||contacts.current.size)return;
  if(cancelled)runtime.input?.cancelPointerKey(code);else runtime.input?.setKey(code,false);
 };
 const down=(e:PointerEvent<HTMLButtonElement>)=>{
   if(e.button!==0)return;
   e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
   const first=!contacts.current.size;
   contacts.current.add(e.pointerId);
   if(first)runtime.input?.setKey(code,true);
 };
 const up=(e:PointerEvent<HTMLButtonElement>)=>{e.preventDefault();done(e.pointerId);};
 return <button type="button" className={className} data-core-touch={core} data-class-follow={classLink||undefined} data-soft={soft||undefined} data-recovering={recovering||undefined} aria-label={label} aria-description={classLink?'连携就绪':recovering?label+'暂不可用':undefined} onPointerDown={down} onPointerUp={up}
   onClick={e=>{if(e.detail===0){runtime.input?.setKey(code,true);runtime.input?.setKey(code,false);}}}
   onPointerCancel={e=>{e.preventDefault();done(e.pointerId,true);}} onLostPointerCapture={e=>done(e.pointerId,true)}>{classLink&&<FollowRim/>}{face}</button>;
}
function TouchForks({view}:{view:UiState}){
 const c=runtime.campaign,room=c?.currentRoom(),d=c?.currentDungeon();
 // Canvas door names can sit behind the right touch cluster. Duplicate only a
 // usable pair after combat, at native reading size, with no extra click target.
 if(!c||!d||!room||room.exits.length!==2
    ||view.combat?.enemies.some(e=>!e.dead)||!room.exits.every(id=>c.doorOpen(id)))return null;
 return <aside className="touch-forks" aria-label="已开启的岔路">{room.exits.map((id,i)=>{
   const next=d.rooms.find(r=>r.key===id);if(!next)return null;
   const name=room.exitLabels?.[id]??(next.optional?'支路 · ':'')+next.name;
   return <span key={id}><b>{i===0?(room.exitHeights?'中门':'上路'):'下路'}</b>{name}</span>;
 })}</aside>;
}
const hintKey='ash:portrait-tip-dismissed';
function tipDismissed(){try{return typeof sessionStorage!=='undefined'&&sessionStorage.getItem(hintKey)==='yes';}catch{return false;}}
export function TouchControls({view}:{view:UiState}){
 const [drawer,setDrawer]=useState(false),[dismissed,setDismissed]=useState(tipDismissed);
 const handle=useRef<HTMLButtonElement>(null),gesture=useRef<{id:number;y:number;opened:boolean}|null>(null),swiped=useRef(false);
 const links=liveFollowCombat(view);
 // A generic counterattack may also be available. Don't let its existing
 // prompt hide an actual paid art tucked behind this mobile drawer.
 const hiddenLink=!drawer&&links?.activeFollowSkillIds?.length
  ?[...runtime.combat?.auxiliaryArts??[],runtime.combat?.freeArt].find(art=>art&&followReady(links,art.id)):undefined;
 const player=view.combat?.player,execute=player&&executionTarget(player,view.combat!.enemies);
 const interactionFace=view.interaction?.id==='river-bell'?'敲渡铃':view.interaction?.name;
 const unlock=skillUnlockProfile(view.campaign,view.training||view.scene==='Training');
 const menu=unlock.auxiliaryUnlocked?'副栏':'菜单';
 const close=()=>{setDrawer(false);handle.current?.focus({preventScroll:true});};
 return <div className="touch-controls v6-touch" data-drawer={drawer?'open':'closed'} data-unlock-stage={unlock.stage}>
   {!dismissed&&(view.scene==='Training'||view.scene==='Dungeon'&&!view.combat?.enemies.some(e=>e.boss&&!e.dead))&&<aside className="v6-turn-tip"><span>↺　横屏体验更佳</span><button type="button" aria-label="关闭横屏提示"
      onClick={()=>{setDismissed(true);try{sessionStorage.setItem(hintKey,'yes');}catch{/* Ephemeral storage is optional. */}}}>×</button></aside>}
   <TouchJoystick/>
   <div className="v6-actions" role="group" aria-label="身法与攻击">
    <Key code="TouchJump" core="jump" label={view.groundLesson==='chase'?'跳追':'跳跃'}/>
    <Key code="TouchDodge" core="dodge" label="闪避" classLink={followReady(links,'dodge')} soft={view.campaign?.settings.reducedFlash} recovering={(player?.cooldowns.dodge??0)>0||(player?.stamina??0)<combatBalance.defense.dodgeCost}/>
    {unlock.parryHintShown&&<Key code="TouchParry" core="parry" label="招架" recovering={(player?.cooldowns.parry??0)>0||(player?.stamina??0)<combatBalance.defense.parryCost}/>}
    <Key code="TouchLight" core="light" className="v6-attack" label="轻击 / 按住蓄力" face="轻击"/>
   </div>
   {(view.interaction||execute)&&<div className="v6-interact"><Key code="TouchInteract" label={execute?'处决':'交互'} face={execute?'处决':interactionFace}/></div>}
   <TouchForks view={view}/>
   <CombatHotbar view={view} touch drawer={drawer} onCloseDrawer={close}/>
   <button className="v6-drawer-toggle" ref={handle} type="button" aria-expanded={drawer} aria-controls="touch-arts-drawer"
    aria-label={(drawer?'收起':'展开')+menu} data-follow-drawer={hiddenLink?.id} aria-description={hiddenLink?'可用连携：副栏 → '+hiddenLink.name:undefined} onPointerDown={e=>{if(!gesture.current&&e.button===0){swiped.current=false;e.currentTarget.setPointerCapture(e.pointerId);gesture.current={id:e.pointerId,y:e.clientY,opened:false};}}}
    onPointerMove={e=>{const g=gesture.current;if(g?.id===e.pointerId&&g.y-e.clientY>=20&&!g.opened){g.opened=true;swiped.current=true;setDrawer(true);}}}
    onPointerCancel={()=>{gesture.current=null;swiped.current=false;}} onClick={e=>{if(e.detail===0||!swiped.current)setDrawer(v=>!v);swiped.current=false;}}
    onLostPointerCapture={()=>{gesture.current=null;}} onPointerUp={e=>{if(gesture.current?.id===e.pointerId)gesture.current=null;}}
    >{drawer?'收起':hiddenLink?'副栏·连携':menu} <span aria-hidden="true">{drawer?'⌄':'⌃'}</span></button>
 </div>;
}
