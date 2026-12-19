import {createPortal} from 'react-dom';
import {useEffect,useRef,useState,useSyncExternalStore,type CSSProperties} from 'react';
import {runtime} from '../game/Runtime';
import {SceneTransfer} from './SceneTransfer';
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
import './dnf-feel.css';
import './surfaces.css';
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
 const adaptiveMenus=coarse||portrait||scale<.78;
 const nativeScreen=adaptiveMenus&&(view.screen==='map'||view.screen==='results');
 const boot=view.screen==='loading';
 const blocked=!!(boot||view.transfer||view.message);
 const panelKind=view.panels.at(-1)?.kind;
 const fullMenu=panelKind==='dialogue'||panelKind==='gear'||panelKind==='inventory'||panelKind==='journal';
 const notice=view.screen!=='title'&&view.toast&&<div className={'toast'+(view.screen!=='play'||view.panels.length?' toast-menu':'')} role="status">{view.toast}</div>;
 return <><GameFullscreen blocked={blocked||panelKind==='skills'||panelKind==='classes'||panelKind==='inventory'||panelKind==='gear'} scene={view.scene} town={view.campaign?.town} dungeon={view.campaign?.run?.dungeon}/><main id="stage" ref={stage} inert={blocked}><PhaserHost/><div className="ui-root" style={{transform:`scale(${scale})`,'--stage-scale':scale} as CSSProperties}>
  {!blocked&&<>{view.screen==='title'?<Title view={view} native={coarse}/>:view.screen==='map'?(adaptiveMenus?createPortal(<div className="native-expedition"><WorldMap view={view} native/>{!view.panels.length&&notice}</div>,document.body):<WorldMap view={view}/>)
   :view.screen==='results'?(adaptiveMenus?createPortal(<div className="native-expedition"><Results view={view}/>{!view.panels.length&&notice}</div>,document.body):<Results view={view}/>):view.combat&&view.campaign?<HUD view={view} nativeCombat={coarse} storyAbove={aboveStage}/>:null}
  {adaptiveMenus&&!view.message&&(fullMenu||['skills','pause','classes'].includes(panelKind??'')||view.screen==='results'&&view.panels.length>0)?createPortal(
   <div className={panelKind==='skills'?'native-skillbook':panelKind==='pause'?'native-pause':fullMenu?'native-dialogue':panelKind==='classes'?'native-classes':'native-result-panel'}><Panels view={view}/>{notice}</div>,document.body):<><Panels view={view}/>{nativeScreen?null:aboveStage?createPortal(<div className="portrait-notice">{notice}</div>,document.body):notice}</>}
  {!view.focused&&view.screen==='play'&&<div className="focus-pause"><span>旅途已暂停</span><small>回到窗口后继续</small></div>}
  </>}
 </div></main>{coarse&&view.screen==='play'&&view.combat&&view.focused&&!view.panels.length&&!view.message&&!view.transfer&&<TouchControls view={view}/>}
 {blocked&&<SceneTransfer transfer={view.transfer} bootProgress={view.loading} message={view.message}/>}</>;
}
