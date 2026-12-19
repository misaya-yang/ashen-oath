import {useEffect,useRef,type PointerEvent} from 'react';
import {combatBalance} from '../data/combatBalance';
import {runtime,type UiState} from '../game/Runtime';
import {CombatHotbar} from './CombatHotbar';
function Key({code,label,className='',recovering=false}:{code:string;label:string;className?:string;recovering?:boolean}){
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
   e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
   const first=!contacts.current.size;
   contacts.current.add(e.pointerId);
   if(first)runtime.input?.setKey(code,true);
 };
 const up=(e:PointerEvent<HTMLButtonElement>)=>{e.preventDefault();done(e.pointerId);};
 return <button type="button" className={className} data-recovering={recovering||undefined} aria-label={label} aria-description={recovering?label+'暂不可用':undefined} onPointerDown={down} onPointerUp={up}
   onPointerCancel={e=>{e.preventDefault();done(e.pointerId,true);}} onLostPointerCapture={e=>done(e.pointerId,true)}>{label}</button>;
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
export function TouchControls({view}:{view:UiState}){return <div className="touch-controls">{view.scene==='Town'&&<p className="touch-portrait-hint">横屏视野更宽，招式更容易看清。</p>}<div className="touch-pad"><button type="button" className="touch-book" aria-label="打开招式手册" onClick={()=>runtime.openPanel('skills')}>招式</button><button type="button" className="touch-pause" aria-label="暂停" onClick={()=>runtime.openPanel('pause')}>暂停</button><Key code="TouchUp" label="↑" className="up"/><Key code="TouchLeft" label="←"/><Key code="TouchDown" label="↓"/><Key code="TouchRight" label="→"/></div><div className="touch-actions"><Key code="TouchInteract" label="交互"/><Key code="TouchJump" label={view.groundLesson==='chase'?'跳追':'跳跃'} className={view.groundLesson==='chase'?'touch-chase-ready':undefined}/><Key code="TouchDodge" label="闪避" className="touch-evade" recovering={(view.combat?.player.cooldowns.dodge??0)>0||(view.combat?.player.stamina??0)<combatBalance.defense.dodgeCost}/><Key code="TouchParry" label="招架" recovering={(view.combat?.player.cooldowns.parry??0)>0||(view.combat?.player.stamina??0)<combatBalance.defense.parryCost}/><Key code="TouchLight" label="轻击 / 按住蓄力" className="touch-main"/></div><TouchForks view={view}/><CombatHotbar view={view} touch/></div>;}
