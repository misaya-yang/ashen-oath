import {createPortal} from 'react-dom';
import {useEffect,useState} from 'react';
import './game-fullscreen.css';

export function GameFullscreen({blocked=false}:{blocked?:boolean}){
 const [supported]=useState(()=>document.fullscreenEnabled===true&&typeof document.documentElement.requestFullscreen==='function');
 const [active,setActive]=useState(()=>!!document.fullscreenElement);
 const [error,setError]=useState('');
 useEffect(()=>{
  const sync=()=>{setActive(!!document.fullscreenElement);setError('');};
  document.addEventListener('fullscreenchange',sync);
  return ()=>document.removeEventListener('fullscreenchange',sync);
 },[]);
 if(!supported||blocked)return null;
 const toggle=async()=>{
  setError('');
  try{
   // Fullscreen the page, not #stage: touch controls and native overlays use portals.
   if(document.fullscreenElement)await document.exitFullscreen();
   else await document.documentElement.requestFullscreen();
  }catch{setError('浏览器未允许全屏。可试用浏览器菜单的「进入全屏幕」。');}
 };
 return createPortal(<div className="game-fullscreen-control">
  <button type="button" onClick={toggle} aria-label={active?'退出全屏':'进入全屏'} aria-pressed={active}
   title={active?'退出全屏':'进入全屏'}>{active?'退出全屏':'全屏'} <span aria-hidden="true">{active?'⤢':'⛶'}</span></button>
  {error&&<span className="game-fullscreen-error" role="status">{error}</span>}
 </div>,document.body);
}
