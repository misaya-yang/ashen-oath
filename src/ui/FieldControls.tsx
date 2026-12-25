import {useEffect,useState} from 'react';
import type {ActorViewState} from '../shared/types';
import type {KeyboardControl} from '../game/combat/bindings';
import {runtime} from '../game/Runtime';
import {combatBalance} from '../data/combatBalance';

type Props={
 battle:boolean;experienced:boolean;enabled:boolean;prologue?:boolean;lessonTitle?:string;
 dodgeFollow?:boolean;p:ActorViewState;label:(c:KeyboardControl)=>string;
};
export function FieldControls({battle,experienced,enabled,prologue=false,lessonTitle,p,label,dodgeFollow}:Props){
 const [manual,setManual]=useState<boolean|null>(null);
 const open=!battle||(manual??!experienced);
 useEffect(()=>{
  if(!battle||!enabled)return;
  function toggle(e:KeyboardEvent){
   if(e.code!=='F1'||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
   e.preventDefault();
   if(!e.repeat)setManual(was=>!(was??!experienced));
  }
  window.addEventListener('keydown',toggle);
  return ()=>window.removeEventListener('keydown',toggle);
 },[battle,enabled,experienced]);
 const toggle=battle&&<button type="button" className="field-keys-toggle" aria-expanded={open}
   aria-label={open?'折叠键位提示（F1）':'展开键位提示（F1）'} aria-keyshortcuts="F1"
   title="F1 · 展开或收起键位" onClick={()=>setManual(!open)}><b aria-hidden="true">?</b> 键位</button>;
 return <div className="control-hints field-controls" aria-label="战斗操作" data-folded={!open||undefined}>
  {!open?toggle:<>
   {lessonTitle&&!battle&&<strong className="lesson-next">下一步 · {lessonTitle}</strong>}
   <div className="field-actions"><span className="evasion" data-class-follow={dodgeFollow||undefined} title={dodgeFollow?'连携就绪':undefined} data-recovering={p.cooldowns.dodge>0||p.stamina<combatBalance.defense.dodgeCost||undefined}><kbd>{label('dodge')}</kbd>{p.stamina<combatBalance.defense.dodgeCost?'缺气':'闪避'}</span><span><kbd>{label('jump')}</kbd>跳跃</span>{!prologue&&<span data-recovering={p.cooldowns.parry>0||p.stamina<combatBalance.defense.parryCost||undefined}><kbd>{label('parry')}</kbd>{p.stamina<combatBalance.defense.parryCost?'缺气':'防御'}</span>}</div>
   <span>{[label('up'),label('left'),label('down'),label('right')].join(' ')} 移动 · {label('light')} 轻击 / 蓄力</span>
   <div className="field-links">{toggle}{!prologue&&<button onClick={()=>runtime.openPanel('skills')}>{label('skills')} · 装配招式</button>}<button onClick={()=>runtime.openPanel('help')}>战斗手札</button></div>
  </>}
 </div>;
}
