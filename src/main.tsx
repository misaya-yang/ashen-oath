import {createRoot} from 'react-dom/client';
import {App} from './ui/App';
if(document.documentElement.dataset.launch!=='unstyled'){
 createRoot(document.getElementById('root')!).render(<App/>);
}

if(import.meta.env.DEV)void import('./game/feel/tuningPanel').then(({installHitFeelPanel})=>installHitFeelPanel());
