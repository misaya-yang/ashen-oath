import {useEffect,useRef,type PointerEvent,type KeyboardEvent} from 'react';
import {runtime} from '../game/Runtime';

export const stickKeys=['TouchLeft','TouchRight','TouchUp','TouchDown'] as const;
type StickKey=typeof stickKeys[number];
const arrowKeys:Record<string,StickKey>={ArrowLeft:'TouchLeft',ArrowRight:'TouchRight',ArrowUp:'TouchUp',ArrowDown:'TouchDown'};

/** A stable eight-way contact. A smaller release threshold prevents chatter at
 * sector boundaries; a deliberate return to centre always releases both axes. */
export function stickAxes(x:number,y:number,old:ReadonlySet<StickKey>):Set<StickKey>{
 const next=new Set<StickKey>(),r=Math.hypot(x,y);
 if(r<.18)return next;
 for(const [k,v] of [[stickKeys[0],-x],[stickKeys[1],x],[stickKeys[2],-y],[stickKeys[3],y]] as const){
  if(v>(old.has(k)?.19:.27)&&v/r>(old.has(k)?.32:.41))next.add(k);
 }
 return next;
}
export function TouchJoystick(){
 const contact=useRef<number|null>(null),keys=useRef(new Set<StickKey>()),node=useRef<HTMLDivElement>(null);
 const bounds=useRef({cx:0,cy:0,r:1});
 const apply=(next:Set<StickKey>)=>{
  for(const k of keys.current)if(!next.has(k))runtime.input?.setKey(k,false);
  for(const k of next)if(!keys.current.has(k))runtime.input?.setKey(k,true);
  keys.current=next;
 };
 const reset=()=>{
  contact.current=null;apply(new Set());
  node.current?.style.removeProperty('--stick-x');node.current?.style.removeProperty('--stick-y');
  if(node.current)delete node.current.dataset.held;
 };
 useEffect(()=>{window.addEventListener('blur',reset);return ()=>{window.removeEventListener('blur',reset);reset();};},[]);
 const move=(e:PointerEvent<HTMLDivElement>)=>{
  if(e.pointerId!==contact.current)return;
  const {cx,cy,r}=bounds.current,x=(e.clientX-cx)/r,y=(e.clientY-cy)/r;
  const limit=Math.max(1,Math.hypot(x,y));
  apply(stickAxes(x/limit,y/limit,keys.current));
  e.currentTarget.style.setProperty('--stick-x',(x/limit*r*.54).toFixed(1)+'px');
  e.currentTarget.style.setProperty('--stick-y',(y/limit*r*.54).toFixed(1)+'px');
 };
 const begin=(e:PointerEvent<HTMLDivElement>)=>{
  if(contact.current!==null||e.button!==0)return;
  e.preventDefault();const b=e.currentTarget.getBoundingClientRect();bounds.current={cx:b.x+b.width/2,cy:b.y+b.height/2,r:b.width/2};
  contact.current=e.pointerId;e.currentTarget.dataset.held='true';e.currentTarget.setPointerCapture(e.pointerId);move(e);
 };
 const end=(e:PointerEvent<HTMLDivElement>)=>{if(e.pointerId===contact.current)reset();};
 const key=(e:KeyboardEvent,held:boolean)=>{const dir=arrowKeys[e.key];if(!dir||contact.current!==null)return;
  e.preventDefault();e.stopPropagation();const next=new Set(keys.current);if(held)next.add(dir);else next.delete(dir);apply(next);};
 return <div ref={node} className="v6-stick" data-core-touch="move" role="group" tabIndex={0} aria-label="移动摇杆，拖动或按方向键"
   onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
   onKeyDown={e=>key(e,true)} onKeyUp={e=>key(e,false)} onBlur={reset}>
   <i aria-hidden="true"/><span aria-hidden="true">移动</span>
 </div>;
}
