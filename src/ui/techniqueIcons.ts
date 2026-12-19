import type {PathId} from '../data/advancedArts';


// All marks share the small brass frame on the bar. The large shape is
// the weapon, the line behind it tells the player how the move travels.
const metal:Record<PathId,[string,string]>={
 guardian:['#ffbf42','#5b3113'],assassin:['#d893ff','#412074'],swordsman:['#ff8143','#78231a'],
 paladin:['#ffe595','#a04818'],priest:['#ff6241','#6f1d27'],mage:['#87bbff','#3f3187'],elementalist:['#72faff','#18538b'],
};
const tools:Record<PathId,string>={
 guardian:'<path d="M-16-16L0-23L16-16V7L0 24L-16 7Z"/><path fill="#21253a" d="M-12-13L0-18L12-13V6L0 18L-12 6Z"/><path d="M0-18L4-4L12 0L4 3L0 18L-4 3L-12 0L-4-4Z"/><path d="M-9-10h3v3h-3zM6-10h3v3H6z"/>',
 priest:'<path d="M-6-10L-5-23H5L6-10M-16 6L-21-7L-15-13H15L21-7L16 6L12 13H-12Z"/><path fill="#261222" d="M-12-10H12L16-6L11 8H-11L-16-6Z"/><path d="M-7 0L0-10L7 0L0 11ZM-3 13H3L0 21Z"/><path d="M-3-25Q-20-38-26-14" fill="none" stroke-dasharray="4 2" stroke-width="3"/>',
 swordsman:'<path d="M-3 10L-6-11L1-27L6-11L3 10L13 6L9 14H3L2 23L0 27L-2 23L-3 14H-9L-13 6Z"/><path d="M0 11L1-20L4-10L2 9Z" fill="#6e1a0d" stroke="none"/>',
 assassin:'<path d="M-5 9Q4 3 5-21L-3-11L-11 5L-16 3L-14 10L-12 12L-18 20L-13 19L-6 13L1 14Z"/><path d="M5 15Q15 6 21-20L10-10L2 8L-2 6L-2 12L1 15L-4 23L1 22L6 18L11 20L12 13Z"/>',
 paladin:'<path d="M0-29L7-13L3-10V-5L20-12L14-3L7 0L17-2L10 5L3 6L2 22L0 27L-2 22L-3 6L-10 5L-17-2L-7 0L-14-3L-20-12L-3-5V-10L-7-13Z"/><path d="M0-8L4 0L0 6L-4 0Z" fill="#a53917"/>',
 mage:'<circle r="17" fill="#141d51"/><ellipse rx="25" ry="7" fill="none" transform="rotate(-32)" stroke-width="2"/><path d="M0-26L4-6L15 0L4 5L0 24L-4 5L-15 0L-4-6Z"/><circle r="4" fill="#fff"/>',
 elementalist:'<path d="M-3-22L-17 0L-11 18L-1 8Z" fill="#85eaff"/><path d="M2-11Q18-5 9-24Q26-4 10 9Z" fill="#ff8942"/><path d="M0-3L-7 13L2 10L-2 25L12 4L4 6L8-2Z" fill="#fff1a2"/>',
};
const trails={
 rush:'M-15 25L57 17L20 31L62 35L-7 44L25 35ZM0 13L29 16L4 19Z',
 drop:'M24 -6L33 30L41 -6L37 36L60 24L45 44L65 47L41 50L32 60L21 51L0 48L20 44L5 26L27 37Z',
 whirl:'M65 24Q47-5 16 12L25 13Q-13 26 8 49Q0 30 35 21L21 19Q42 9 65 24M0 41Q26 59 58 29L54 40L64 33Q46 63 10 54L22 51Z',
 rise:'M9 59Q46 54 50 15L60 22L54 0L32 19L45 16Q38 44 9 59M0 51Q27 43 26 16L32 13Q34 43 0 51',
 cross:'M1 8L31 25L63 3L41 33L64 57L31 41L0 59L23 31ZM7 1L51 62L31 39Z',
 guard:'M32 2L61 16Q59 49 32 63Q7 50 3 16ZM32 9L9 20Q13 44 32 56Q52 44 54 20Z',
 burst:'M32-3L37 18L56 3L47 24L67 27L47 34L61 54L38 44L34 68L26 45L4 57L18 34L-4 28L19 24L9 5L28 18Z',
 beam:'M0 45L28 26L21 12L39 19L64 0L44 27L51 45L37 39L12 63L26 39Z',
 fold:'M2 13L63 7L20 39L62 29L41 63L46 41L0 54L41 18Z',
 pull:'M-3 4L28 29L-3 58L12 31ZM67 4L36 29L67 58L52 31Z',
};
type Mark=[keyof typeof trails,number,number?];
const sequence:Record<PathId,Mark[]>={
 guardian:[['rush',19],['drop',-8],['rush',-8,2],['guard',0],['burst',0]],
 swordsman:[['beam',58],['whirl',-54],['fold',33],['pull',107],['cross',0,2]],
 paladin:[['cross',-29],['rush',65],['burst',0],['rise',143],['drop',180]],
 assassin:[['cross',-36],['pull',38],['fold',55],['whirl',166],['burst',45]],
 priest:[['whirl',-35],['pull',104],['drop',19],['burst',151],['drop',0,2]],
 mage:[['whirl',-10,3],['fold',42],['beam',43],['pull',0],['burst',0]],
 elementalist:[['cross',0],['rush',24],['beam',-10],['guard',178],['whirl',0]],
};
const openings:Record<PathId,Mark>={
 guardian:['cross',32],swordsman:['pull',48,2],mage:['rush',66],paladin:['fold',15],
 assassin:['beam',17],priest:['rush',-17],elementalist:['rise',32],
};
const signatures:Record<PathId,Mark>={
 guardian:['whirl',28],swordsman:['guard',-53],mage:['pull',-34,2],
 paladin:['rise',22],assassin:['rush',75,2],priest:['whirl',62],elementalist:['burst',20],
};
const cache=new Map<string,string>();
export function techniqueIcon(id:string){
 const cached=cache.get(id);
 if(cached)return cached;
 const parts=/^([a-z]+)_(?:adv_([1-4])|ult2|signature|free|lesson_(\d+))$/.exec(id);
 if(!parts||!Object.hasOwn(metal,parts[1]))return;
 const role=parts[1] as PathId,lesson=!!parts[3];
 const [path,angle,count=1]=id.endsWith('_free')?openings[role]:id.endsWith('_signature')?signatures[role]:lesson?sequence[role][3]:sequence[role][Number(parts[2]||5)-1];
 const [light,dark]=metal[role];
 const tone=id.endsWith('_signature')?'#47f0d5':light;
 const weapon=(x:number,y:number,r:number,size:number,opacity=1)=>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${size})" stroke="#fff0bc" stroke-width=".9" fill="url(#edge)" opacity="${opacity}">${tools[role]}</g>`;
 const shape=count===3?weapon(16,36,angle,.57)+weapon(45,42,angle,.52)+weapon(37,19,angle,.71):
  count===2?weapon(18,32,angle,.79,.64)+weapon(40,32,angle,1.02):weapon(32,31,angle,.99);
 const spark='<path fill="#fff8ce" d="M0-10L1-1L7 0L1 1L0 9L-1 1L-7 0L-1-1Z"/>';
 const dots=Array.from({length:14},(_,i)=>`<circle cx="${i*19%61+1}" cy="${(i*i*13+7)%60+2}" r="${i%3*.37+.32}" fill="${i%2?tone:'#fff8d9'}"/>`).join('');
 const ink=`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 64 64">
 <defs><radialGradient id="glow"><stop stop-color="${tone}"/><stop offset=".52" stop-color="${dark}"/><stop offset="1" stop-color="#110f19"/></radialGradient>
 <linearGradient id="edge" x2=".72" y2="1"><stop stop-color="${dark}"/><stop offset=".24" stop-color="${light}"/><stop offset=".45" stop-color="#fffde2"/><stop offset=".52" stop-color="${tone}"/><stop offset=".77" stop-color="${dark}"/><stop offset=".95" stop-color="${light}"/></linearGradient></defs>
 ${lesson?'<g transform="translate(2 33) scale(.43)"><circle cx="32" cy="32" r="31" fill="#18121a" stroke="'+light+'" stroke-width="3"/>'+weapon(32,32,0,.94)+'</g>':`<rect width="64" height="64" fill="url(#glow)"/>${dots}
 <path fill="${tone}" fill-rule="evenodd" opacity=".64" d="${trails[path]}"/><path fill="none" stroke="${tone}" stroke-width=".9" transform="translate(-5 5)" d="${trails[path]}"/>
 ${shape}<g transform="translate(43 16)">${spark}</g><g transform="translate(15 46) scale(.6)">${spark}</g>`}</svg>`;
 const uri='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(ink);
 cache.set(id,uri);
 return uri;
}
