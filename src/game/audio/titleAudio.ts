import {installMenuChimes} from './MenuChimes';
import type {VisualSettings} from '../../shared/types';
// A gesture unlocks the same context that the game later adopts. Browsing
// the title without interacting never allocates an audio or graphics device.
let context:AudioContext|undefined;
export const entryAudioContext=()=>context;
export function installTitleAudio(settings:()=>VisualSettings|undefined){
 function unlock(){
  const s=settings();if(s?.muted||s?.effectsVolume===0||document.hidden)return;
  try{context??=new AudioContext();if(context.state==='suspended')void context.resume().catch(()=>{});}catch{/* no web audio */}
 }
 const pointer=(e:PointerEvent)=>{if((e.target as Element|null)?.closest?.('.title-screen button'))unlock();};
 const key=(e:KeyboardEvent)=>{if((e.key==='Enter'||e.key===' ')&&(e.target as Element|null)?.closest?.('.title-screen button'))unlock();};
 document.addEventListener('pointerdown',pointer,true);document.addEventListener('keydown',key,true);
 const chimes=installMenuChimes(()=>{unlock();return {ctx:context,settings:settings()};});
 return {dispose(){document.removeEventListener('pointerdown',pointer,true);document.removeEventListener('keydown',key,true);chimes.dispose(true);}};
}
