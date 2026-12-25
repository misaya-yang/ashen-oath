import type {Wielder} from '../data/armaments';
import type {GearSlot} from '../data/gearConfig';
import {asset} from './components';

// Weapon medallions share the same bevel, with a distinct silhouette at 32px.
const designs={
 mage:'<path d="M46 36L50 98 54 36Z M24 13Q32 60 50 52Q68 60 76 13L64 22 60 36 50 41 40 36 36 22Z"/><path fill="url(#j)" d="M50 1 64 23 50 39 36 23Z"/><circle cx="50" cy="23" r="5" fill="ivory"/>',
 elementalist:'<g fill="none" stroke="url(#m)" stroke-width="5"><circle cx="50" cy="50" r="34"/><ellipse cx="50" cy="50" rx="47" ry="19"/><ellipse cx="50" cy="50" rx="19" ry="47"/></g><path d="M50 7 57 40 90 50 57 59 50 92 43 59 10 50 43 40Z"/><circle cx="50" cy="50" r="13" fill="url(#j)"/>',
 assassin:'<g transform="rotate(-34 50 50)"><path d="M22 9Q12 37 27 65L23 70 34 67 36 90 41 92 42 67 54 65 43 59Q27 45 22 9Z"/></g><path d="M55 1Q20 35 39 62L24 69 44 70 45 94 54 97 56 70 74 66 57 60Q42 32 55 1Z"/><path fill="url(#j)" d="M48 51 58 64 48 76 39 64Z"/>',
 guardian:'<path d="M50 3L89 20 81 64 50 97 19 64 11 20Z"/><path fill="#23313e" d="M50 13L79 25 72 59 50 85 28 59 21 25Z"/><path d="M50 11 59 35 81 29 64 49 50 85 36 49 19 29 41 35Z"/><circle cx="50" cy="44" r="11" fill="url(#j)"/>',
 priest:'<path d="M47 21H54L57 94 51 99 46 93Z"/><path fill="none" stroke="url(#m)" stroke-width="5" stroke-dasharray="5 2" d="M49 23Q8 12 19 54"/><path d="M47 24 36 10 51 2 65 10 55 24Z M3 59 19 45 35 59 32 81 18 90 5 80Z"/><path d="M18 50 25 66 17 83 10 66Z" fill="url(#j)"/>',
 paladin:'<path d="M50 1 66 22 58 66 86 54 76 74 55 73 54 96 46 96 45 73 24 74 14 54 42 66 34 22Z"/><path d="M50 7 57 23 50 63 43 23Z" fill="#fff1c5"/><circle cx="50" cy="67" r="8" fill="url(#j)"/>',
};
const gems={mage:'#41b9ff',elementalist:'#c487ff',guardian:'#e69e33',priest:'#ff6126',assassin:'#b678ff',paladin:'#ffc335'};
const cache=new Map<string,string>();
export function gearArt(slot:GearSlot|'crystal',job?:Wielder){
 if(slot!=='weapon'||!job||job==='swordsman')return asset('reliquary/'+slot+'.webp');
 const old=cache.get(job);if(old)return old;
 const icon=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>
 <linearGradient id="m"><stop stop-color="#935735"/><stop offset=".31" stop-color="#edc786"/><stop offset=".48" stop-color="#fffceb"/><stop offset=".57" stop-color="#764225"/><stop offset=".85" stop-color="#ecbf72"/><stop offset="1" stop-color="#fff2cb"/></linearGradient>
 <radialGradient id="j" cx=".36" cy=".3" r=".7"><stop stop-color="white"/><stop offset=".4" stop-color="${gems[job]}"/><stop offset="1" stop-color="#452235"/></radialGradient>
 </defs><g stroke="#4b291e" stroke-width="1" fill="url(#m)" transform="rotate(${job==='guardian'?-11:job==='priest'?-29:job==='assassin'?58:37} 50 50)">${designs[job]}</g></svg>`;
 const src='data:image/svg+xml,'+encodeURIComponent(icon);
 cache.set(job,src);return src;
}
