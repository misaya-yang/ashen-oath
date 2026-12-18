import {createPortal} from 'react-dom';
import {useEffect,useRef,useState,useSyncExternalStore,type CSSProperties} from 'react';
import {runtime,type SceneTransfer as SceneTransferState} from '../game/Runtime';
import {PhaserHost} from '../game/PhaserHost';
import {Title} from './Title';
import {HUD} from './HUD';
import {WorldMap} from './WorldMap';
import {Results} from './Results';
import {Panels} from './Panels';
import {TouchControls} from './TouchControls';
import {GameFullscreen} from './GameFullscreen';
import './styles.css';
import './vault.css';
import './combat-hud.css';
import './field-manual.css';
import './muster.css';
import './expedition-polish.css';
import './expedition-routes.css';
import './scene-transfer.css';
import './dnf-feel.css';
function SceneTransfer({transfer}:{transfer:SceneTransferState}){
 const dialog=useRef<HTMLDivElement>(null), dismiss=useRef<HTMLButtonElement>(null);
 const failed=!!transfer.error;
 useEffect(()=>{dialog.current?.focus({preventScroll:true});},[failed]);
 return createPortal(<div className="scene-transfer" ref={dialog} tabIndex={-1} onKeyDown={event=>{
  if(event.key==='Tab'){event.preventDefault();dismiss.current?.focus({preventScroll:true});}
 }} data-scene-transfer role="dialog" aria-modal="true" aria-labelledby="transfer-title">
  <section className="scene-transfer-card">
   <p className="eyebrow">烬誓 · 无王之环</p>
   <h2 id="transfer-title" role={failed?undefined:"status"}>{failed?'这段旅程没能载入':'正在进入'+transfer.label}</h2>
   {failed?<p className="scene-transfer-note" role="alert">{transfer.error}</p>:<>
    <p className="scene-transfer-note">正在准备场景与角色，抵达后即可继续。</p>
    <div className="scene-transfer-track" role="progressbar" aria-label="场景加载资源" aria-valuemin={0} aria-valuemax={100}
     aria-valuenow={transfer.progress||undefined}><i style={{width:Math.max(3,transfer.progress)+'%'}}/></div>
   </>}
   <button ref={dismiss} type="button" onClick={()=>window.location.reload()}>返回标题</button>
  </section>
 </div>,document.body);
}
const portraitQuery='(orientation: portrait)';
const isPortrait=()=>window.matchMedia(portraitQuery).matches;
function subscribePortrait(refresh:()=>void){
 const query=window.matchMedia(portraitQuery);
 query.addEventListener('change',refresh);
 return ()=>query.removeEventListener('change',refresh);
}
export function App(){const view=useSyncExternalStore(runtime.subscribe,runtime.getSnapshot),stage=useRef<HTMLDivElement>(null),[scale,setScale]=useState(1),[coarse,setCoarse]=useState(()=>window.matchMedia('(pointer:coarse)').matches);
 useEffect(()=>{const media=window.matchMedia('(pointer:coarse)');const refresh=()=>setCoarse(media.matches);
  refresh();media.addEventListener('change',refresh);return ()=>media.removeEventListener('change',refresh);},[]);
 useEffect(()=>{const observer=new ResizeObserver(entries=>setScale(entries[0].contentRect.width/1280));if(stage.current)observer.observe(stage.current);return ()=>observer.disconnect();},[]);
 const portrait=useSyncExternalStore(subscribePortrait,isPortrait);
 const aboveStage=coarse&&portrait&&view.screen==='play'&&!view.panels.length&&!view.message;
 const nativeScreen=coarse&&(view.screen==='map'||view.screen==='results');
 const blocked=!!(view.transfer||view.message);
 const panelKind=view.panels.at(-1)?.kind;
 const notice=view.toast&&<div className={'toast'+(view.screen!=='play'||view.panels.length?' toast-menu':'')} role="status">{view.toast}</div>;
 return <><GameFullscreen blocked={blocked} scene={view.scene} town={view.campaign?.town} dungeon={view.campaign?.run?.dungeon}/><main id="stage" ref={stage} inert={blocked}><PhaserHost/><div className="ui-root" style={{transform:`scale(${scale})`,'--stage-scale':scale} as CSSProperties}>
  {!blocked&&<>{view.screen==='loading'?<div className="loading-screen"><span className="eyebrow">烬誓 · 无王之环</span><h1>替无名者，留一盏灯。</h1><div className="load-track"><i style={{width:view.loading*100+'%'}}/></div><p>点燃余火　{Math.round(view.loading*100)}%</p></div>:view.screen==='title'?<Title view={view} native={coarse}/>:view.screen==='map'?(coarse?createPortal(<div className="native-expedition"><WorldMap view={view} native/>{!view.panels.length&&notice}</div>,document.body):<WorldMap view={view}/>)
   :view.screen==='results'?(coarse?createPortal(<div className="native-expedition"><Results view={view}/>{!view.panels.length&&notice}</div>,document.body):<Results view={view}/>):view.combat&&view.campaign?<HUD view={view} nativeCombat={coarse}/>:null}
  {coarse&&!view.message&&(['skills','pause','dialogue'].includes(panelKind??'')||view.screen==='results'&&view.panels.length>0)?createPortal(
   <div className={panelKind==='skills'?'native-skillbook':panelKind==='pause'?'native-pause':panelKind==='dialogue'?'native-dialogue':'native-result-panel'}><Panels view={view}/>{notice}</div>,document.body):<><Panels view={view}/>{nativeScreen?null:aboveStage?createPortal(<div className="portrait-notice">{notice}</div>,document.body):notice}</>}
  {!view.focused&&view.screen==='play'&&<div className="focus-pause"><span>旅途已暂停</span><small>回到窗口后继续</small></div>}
  </>}
 </div></main>{coarse&&view.screen==='play'&&view.combat&&view.focused&&!view.panels.length&&!view.message&&!view.transfer&&<TouchControls view={view}/>}
 {view.transfer&&<SceneTransfer transfer={view.transfer}/>}
 {!view.transfer&&view.message&&createPortal(<div className="scene-transfer" role="alert"><section className="scene-transfer-card"><h2>余火暂未点燃</h2><p className="scene-transfer-note">{view.message}</p><button type="button" onClick={()=>window.location.reload()}>重新读取</button></section></div>,document.body)}</>;
}
