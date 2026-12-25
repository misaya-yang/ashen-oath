import {createPortal} from 'react-dom';
import {Component,lazy,Suspense,useEffect,useRef,useState,useSyncExternalStore,type CSSProperties,type ReactNode} from 'react';
import {runtime} from '../game/Runtime';
import {SceneTransfer} from './SceneTransfer';
import {prepareBattlePaint} from './battlePaint';
import {firstJourney} from '../game/deferredEntry';
const PhaserHost=lazy(()=>import('../game/PhaserHost').then(m=>({default:m.PhaserHost})));
const Title=lazy(()=>import('./Title').then(m=>({default:m.Title})));
const HUD=lazy(()=>import('./HUD').then(m=>({default:m.HUD})));
const WorldMap=lazy(()=>import('./WorldMap').then(m=>({default:m.WorldMap})));
const Results=lazy(()=>import('./Results').then(m=>({default:m.Results})));
const Panels=lazy(()=>import('./Panels').then(m=>({default:m.Panels})));
const TouchControls=lazy(()=>import('./TouchControls').then(m=>({default:m.TouchControls})));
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
class ChunkBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<SceneTransfer bootProgress={0} message="游戏资源未能载入。请确认本地服务仍在运行，然后重新读取。"/>:this.props.children;}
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
 const activePath=view.campaign?.profession??view.campaign?.classId;
 useEffect(()=>{if(activePath)void prepareBattlePaint(activePath);},[activePath]);
 const engineStarted=useSyncExternalStore(firstJourney.subscribe,firstJourney.started);
 // Begin the first HUD download alongside Phaser, once the player commits to
 // a destination. Otherwise the first room can be live before its controls.
 useEffect(()=>{
  if(!engineStarted)return;
  void import('./HUD').catch(()=>{});
  if(coarse)void import('./TouchControls').catch(()=>{});
  if(firstJourney.peek()==='Dungeon')void import('./StoryStage').catch(()=>{});
 },[engineStarted,coarse]);
 const portrait=useSyncExternalStore(subscribePortrait,isPortrait);
 const aboveStage=coarse&&portrait&&view.screen==='play'&&!view.panels.length&&!view.message&&!view.storyStage;
 const adaptiveMenus=coarse||portrait||scale<.78;
 const nativeScreen=adaptiveMenus&&(view.screen==='map'||view.screen==='results');
 const boot=view.screen==='loading';
 const blocked=!!(boot||view.transfer||view.message);
 const touchPlay=coarse&&portrait&&view.screen==='play'&&!blocked&&!view.panels.length&&!view.storyStage;
 const panelKind=view.panels.at(-1)?.kind;
 const fullMenu=panelKind==='dialogue'||panelKind==='gear'||panelKind==='inventory'||panelKind==='journal'||panelKind==='lore'||panelKind==='ending'||panelKind==='route';
 const notice=view.screen!=='title'&&view.toast&&<div className={'toast'+(view.screen!=='play'||view.panels.length?' toast-menu':'')} role="status">{view.toast}</div>;
 return <ChunkBoundary><GameFullscreen blocked={blocked||!!view.storyStage||!!view.chapterCard||panelKind==='skills'||panelKind==='classes'||panelKind==='inventory'||panelKind==='gear'} scene={view.scene} town={view.campaign?.town} dungeon={view.campaign?.run?.dungeon}/><main id="stage" data-touch-play={touchPlay||undefined} ref={stage} inert={blocked}>{engineStarted&&<Suspense fallback={null}><PhaserHost touchPlay={touchPlay}/></Suspense>}<div className="ui-root" style={{transform:`scale(${scale})`,'--stage-scale':scale} as CSSProperties}>
  {!blocked&&<Suspense fallback={<div role="status" className="ui-loading">{view.screen==='title'?'正在打开角色名册…':'正在打开…'}</div>}>{view.screen==='title'?<Title view={view} native={coarse}/>:view.screen==='map'?(adaptiveMenus?createPortal(<div className="native-expedition"><WorldMap view={view} native/>{!view.panels.length&&notice}</div>,document.body):<WorldMap view={view}/>)
   :view.screen==='results'?(adaptiveMenus?createPortal(<div className="native-expedition"><Results view={view}/>{!view.panels.length&&notice}</div>,document.body):<Results view={view}/>):view.combat&&view.campaign?<HUD view={view} touchInput={coarse} nativeCombat={coarse} storyAbove={aboveStage}/>:null}
  {adaptiveMenus&&!view.message&&(fullMenu||['skills','pause','classes'].includes(panelKind??'')||view.screen==='results'&&view.panels.length>0)?createPortal(
   <div className={panelKind==='skills'?'native-skillbook':panelKind==='pause'?'native-pause':fullMenu?'native-dialogue':panelKind==='classes'?'native-classes':'native-result-panel'}><Panels view={view}/>{notice}</div>,document.body):<>{view.panels.length>0&&<Panels view={view}/>}{nativeScreen?null:aboveStage?createPortal(<div className="portrait-notice">{notice}</div>,document.body):notice}</>}
  {!view.focused&&view.screen==='play'&&<div className="focus-pause"><span>旅途已暂停</span><small>回到窗口后继续</small></div>}
  </Suspense>}
 </div></main>{coarse&&view.screen==='play'&&view.combat&&view.focused&&!view.panels.length&&!view.storyStage&&!view.message&&!view.transfer&&<Suspense fallback={null}><TouchControls view={view}/></Suspense>}
 {blocked&&<SceneTransfer transfer={view.transfer} bootProgress={view.loading} message={view.message}/>}</ChunkBoundary>;
}
