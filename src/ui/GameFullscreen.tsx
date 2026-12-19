import {frontier} from '../data/frontiers';
import {createPortal} from 'react-dom';
import {memo,useEffect,useState,type CSSProperties} from 'react';
import type {UiState} from '../game/Runtime';
import {content} from '../data/content';
import './game-fullscreen.css';

export const GameFullscreen=memo(function GameFullscreen({blocked=false,scene,town,dungeon}:{blocked?:boolean;scene:UiState['scene'];town?:string;dungeon?:string}){
 const townBackdrop=town==='moonquay'||town==='frostwatch'||town==='greyharbor'?town:null;
 const dungeonRegion=dungeon&&(frontier(dungeon)??content.dungeons[dungeon])?.region||'ashwood';
 const art=scene==='Town'&&townBackdrop?'/assets/world/town-'+townBackdrop+'-stage.webp':
  scene==='Title'?'/assets/vault/ui/eclipse.webp':scene==='Dungeon'?'/assets/bg-'+dungeonRegion+'-hd.webp':
  '/assets/bg-sanctuary-hd.webp';
 const [supported]=useState(()=>document.fullscreenEnabled===true&&typeof document.documentElement.requestFullscreen==='function');
 const [active,setActive]=useState(()=>!!document.fullscreenElement);
 const [error,setError]=useState('');
 useEffect(()=>{
  const sync=()=>{setActive(!!document.fullscreenElement);setError('');};
  document.addEventListener('fullscreenchange',sync);
  return ()=>document.removeEventListener('fullscreenchange',sync);
 },[]);
 if(blocked)return null;
 const toggle=async()=>{
  setError('');
  try{
   // Fullscreen the page, not #stage: touch controls and native overlays use portals.
   if(document.fullscreenElement)await document.exitFullscreen();
   else await document.documentElement.requestFullscreen();
  }catch{setError('浏览器未允许全屏。可试用浏览器菜单的「进入全屏幕」。');}
 };
 return createPortal(<>
  {scene!=='Title'&&<div className="game-fullscreen-overscan" aria-hidden="true"
   style={{'--fullscreen-art':'url("'+art+'")'} as CSSProperties}/>}
  {supported&&<div className="game-fullscreen-control">
  <button type="button" onClick={toggle} aria-label={active?'退出全屏':'进入全屏'} aria-pressed={active}
   title={active?'退出全屏':'进入全屏'}>{active?'退出全屏':'全屏'} <span aria-hidden="true">{active?'⤢':'⛶'}</span></button>
  {error&&<span className="game-fullscreen-error" role="status">{error}</span>}
 </div>}</>,document.body);
});
