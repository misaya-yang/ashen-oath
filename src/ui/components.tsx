import {findLesson} from '../data/learnable';
import {techniqueIcon} from './techniqueIcons';
import {useEffect,useLayoutEffect,useRef,type ReactNode,type KeyboardEvent} from 'react';
import {runtime} from '../game/Runtime';
import {dialogTabStops} from '../shared/dialogFocus';
export const asset=(path:string)=>'assets/'+path;
// Keep the seven faces available on the very first selection. The combat
// icons are requested for the actual bar, not embedded for every profession.
const previews:Record<string,string>={
 ...import.meta.glob<string>('/assets/muster/{face,cutin}-*.webp',{eager:true,query:'?inline',import:'default'}),
 ...import.meta.glob<string>('/assets/muster/art-*.webp',{eager:true,query:'?url&no-inline',import:'default'}),
};
let warming:Promise<void>|undefined;
export function warmBarIcons(){
 warming??=import('./barIcons').then(({icons})=>{Object.assign(previews,icons);}).catch(()=>{warming=undefined;});
}
export const preview=(key:string)=>previews['/assets/muster/'+key+'.webp'];
const previewIcon=(id:string)=>techniqueIcon(id)??preview('art-'+id.split('/').pop())??asset('skills/'+id+'.webp');
export function Icon({id,label,move}:{id:string;label?:string;move?:string}){
 const lesson=move&&findLesson(move);
 const mark=lesson?techniqueIcon(lesson.id):null;
 // Let the painted action occupy the center. A small weapon seal in the
 // corner distinguishes shared paintings without covering their silhouette.
 const style=mark?{backgroundImage:'url("'+previewIcon(id)+'")',backgroundSize:'cover'}:undefined;
 return <img className="skill-icon" src={mark??previewIcon(id)} style={style} alt={label||''} draggable={false}/>;
}
export function Modal({title,kicker,children,wide=false}:{title:string;kicker?:string;children:ReactNode;wide?:boolean}){
 const ref=useRef<HTMLElement>(null),entered=useRef(false);
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;ref.current?.focus();entered.current=true;return()=>{entered.current=false;if(previous?.isConnected)queueMicrotask(()=>previous.focus());};},[]);
 // A game action can consume its own button, e.g. reporting a quest.
 // Restore the keyboard entry point only if focus fell back to the body,
 // and only for the top dialog. Never move focus that still has an owner.
 useLayoutEffect(()=>{
   const node=ref.current;
   if(!entered.current||!node||document.activeElement!==document.body)return;
   const dialogs=document.querySelectorAll('[role="dialog"][aria-modal="true"]');
   if(dialogs.item(dialogs.length-1)===node)node.focus();
 });
 const cycle=(e:KeyboardEvent)=>{if(e.key!=='Tab')return;const nodes=dialogTabStops(ref.current);const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&(document.activeElement===first||document.activeElement===ref.current)){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}};
 return <div className="modal-scrim"><section className={'modal '+(wide?'wide':'')} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} onKeyDown={cycle}><header className="modal-heading"><div><small>{kicker}</small><h2>{title}</h2></div><button className="icon-button" aria-label="关闭面板" onClick={()=>runtime.closePanel()}>×</button></header><div className="modal-body">{children}</div></section></div>;
}
export function Notice({children}:{children:ReactNode}){return <p className="notice">{children}</p>;}
export const num=(n:number)=>Math.round(n).toLocaleString('zh-CN');
