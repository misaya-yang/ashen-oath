import {createRoot} from 'react-dom/client';
import {App} from './ui/App';
import {runtime} from './game/Runtime';
import {firstJourney} from './game/deferredEntry';
if(document.documentElement.dataset.launch!=='unstyled'){
 runtime.attachScene('Title',firstJourney.request);runtime.setScreen('title');
 // Before the engine exists this read-only snapshot represents the real
 // interactive title. Phaser replaces it with its extended live diagnostics.
 Object.defineProperty(window,'__ASHEN__',{value:Object.freeze({snapshot:()=>({screen:runtime.getSnapshot().screen,scene:runtime.sceneName,panels:[],paused:runtime.paused,training:false,campaign:null,combat:null})}),configurable:true});
 createRoot(document.getElementById('root')!).render(<App/>);
}

if(import.meta.env.DEV)void import('./game/feel/tuningPanel').then(({installHitFeelPanel})=>installHitFeelPanel());
