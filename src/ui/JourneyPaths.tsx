import {company} from '../data/company';
import {useId,useState,type CSSProperties,type KeyboardEvent,type Ref} from 'react';
import {firstOath,quickArts,auxiliaryStart} from '../data/auxiliaryArts';
import {content} from '../data/content';
import {PROFESSIONS} from '../data/professions';
import {grantStarterBodyArts} from '../domain/Campaign';
import {currentLoadout,freshState} from '../domain/progression';
import {isProfession} from '../domain/professionBars';
import {prepareTrainingBook} from '../domain/trainingBook';
import {keyboardLabel,skillControls} from '../game/combat/bindings';
import {skillCost} from '../game/combat/skillCost';
import {runtime} from '../game/Runtime';
import type {SkillDefinition} from '../shared/types';
import {pickerPaths,PathRoster,PathPortrait,type PathId} from './ProfessionSelect';
import {Icon} from './components';
import {combatRouteGuide,routeGuideKeys} from './combatRouteGuide';

// Recommend two opening decisions while leaving the complete bar visible.
const fieldNotes={
 swordsman:{style:'近战 · 接斩',color:'#ebba7a',description:'六段连斩，挑飞后可追跳。按住普攻蓄力，松手斩出重击。',pair:[3,0],uses:['穿线','追斩']},
 mage:{style:'法术 · 冰雷',color:'#9fdbf2',description:'轻击法弹命中可以回星辉。先用霜针留住同线敌人，再引雷打成团的目标。',pair:[1,2],uses:['留霜','跳雷']},
 paladin:{style:'近战 · 浮空',pair:[0,1],uses:['挑空','贯穿']},
 assassin:{style:'机动 · 背袭',pair:[1,3],uses:['穿背','追击']},
 guardian:{style:'防御 · 反震',pair:[1,2],uses:['护身','冲阵']},
 priest:{style:'重击 · 拉拽',pair:[1,0],uses:['拉近','击倒']},
 elementalist:{style:'远程 · 聚爆',pair:[3,2],uses:['聚敌','传雷']},
} as const;


export function pathInfo(id:PathId){
 if(isProfession(id)){
  const job=PROFESSIONS[id];
  return {...fieldNotes[id],name:job.name,color:job.color,description:job.description};
 }
 return {...fieldNotes[id],name:content.classes[id].name};
}

type Entry='practice'|'town'|'vault'|'prologue';
function previewLoadout(id:PathId,entry:Entry){
 const practice=entry==='practice';
 const base=isProfession(id)?PROFESSIONS[id].baseClass:id;
 const state=freshState(base);
 if(isProfession(id))state.profession=id;
 if(entry==='vault'||entry==='prologue')grantStarterBodyArts(state,entry==='prologue');
 if(practice)prepareTrainingBook(state.books[base],base);
 return currentLoadout(state,practice);
}

type PreviewArt={art:SkillDefinition;slot:number;locked?:boolean;recommendation?:string};
const slotName=({slot,art}:PreviewArt)=>slot===4?(art.ultimate?'觉醒':'初誓'):slot===8?'专属':slot===9?'自由槽':slot>=auxiliaryStart?'常驻':'主栏';
const slotKey=(slot:number)=>keyboardLabel(skillControls[slot],runtime.input);

function getPreviewArts(book:ReturnType<typeof previewLoadout>,info:ReturnType<typeof pathInfo>,practice:boolean){
 const definition=(id:string)=>book.skillDefinitions.find(art=>art.id===id);
 const main=book.equipped.slice(0,4).flatMap((id,slot):PreviewArt[]=>{
  const art=id&&definition(id);
  const recommendation=practice?undefined:info.uses[info.pair.findIndex(pairSlot=>pairSlot===slot)];
  return art?[{art,slot,recommendation}]:[];
 });
 const {numbered,free,signature}=quickArts(book);
 const extra=[...numbered,signature].map((art,index):PreviewArt=>({art,slot:auxiliaryStart+index}));
 const equippedUltimate=book.equipped[4];
 const awakening=equippedUltimate?definition(equippedUltimate):firstOath[book.classId];
 return [{art:free,slot:9},...main,...extra,...(awakening?[{art:awakening,slot:4,locked:false}]:[])];
}

function ArtPreview({moves,defaultSlot,native,entry}:{moves:PreviewArt[];defaultSlot:number;native:boolean;entry:Entry}){
 const panel=useId();
 const [picked,pick]=useState(defaultSlot);
 const selected=moves.find(move=>move.slot===picked)??moves[0];
 const {art,slot,locked}=selected;
 const {kind,amount}=skillCost(art);
 const requirements=[
  `${art.level} 级`,
  ...(art.requiresBoss?[`击败${content.bosses[art.requiresBoss].name}`]:[]),
  ...(art.prerequisites??[]).map(id=>`习得${content.skills[id].name}`),
  ...(art.cost?[`${art.cost} 技能点`]:[]),
 ];
 const tabId=(slot:number)=>panel+'-'+slot;
 function navigate(event:KeyboardEvent<HTMLDivElement>){
  const index=moves.indexOf(selected),count=moves.length;
  const columns=event.currentTarget.querySelectorAll('button')[5]?.offsetTop===event.currentTarget.querySelectorAll('button')[0]?.offsetTop?count:5;
  const next=event.key==='Home'?0:event.key==='End'?count-1:
   event.key==='ArrowLeft'?(index+count-1)%count:event.key==='ArrowRight'?(index+1)%count:
   event.key==='ArrowUp'?(index+count-columns)%count:event.key==='ArrowDown'?(index+columns)%count:-1;
  if(next<0)return;
  event.preventDefault();
  const nextSlot=moves[next].slot;
  pick(nextSlot);
  event.currentTarget.querySelector<HTMLButtonElement>(`[data-muster-slot="${nextSlot}"]`)?.focus();
 }
 return <section className="muster-armory" aria-label="职业招式详情">
  <div className="muster-armory-heading"><h4>{entry==='vault'?'独立档招式':entry==='prologue'?'序章招式':entry==='town'?'守火庭招式':'演武招式'}</h4><i/><small>{native?'轻触查看':'选择查看'}</small></div>
  <div className="muster-art-grid" role="tablist" aria-label="选择招式查看详解" onKeyDown={navigate}>
   {moves.map(move=><button key={move.art.id} type="button" role="tab"
    id={tabId(move.slot)} aria-controls={panel} aria-selected={move.slot===slot} tabIndex={move.slot===slot?0:-1}
    data-muster-art={move.art.id} data-muster-slot={move.slot} data-awaken={move.slot===4||undefined}
    data-starting-art={move.recommendation?move.art.id:undefined} data-locked={move.locked||undefined}
    title={move.art.name} onClick={()=>pick(move.slot)}>
    <Icon move={move.art.id} id={move.art.icon??move.art.id}/>
    <span className="muster-art-label"><b>{move.art.name}</b><small>{move.locked?'待习觉醒':move.recommendation??slotName(move)}</small></span>
    {!native&&<kbd>{slotKey(move.slot)}</kbd>}
   </button>)}
  </div>
  <div className="muster-art-detail" id={panel} role="tabpanel" aria-labelledby={tabId(slot)}>
   <div className="muster-art-heading"><h4>{art.name}</h4>
    <small>{slotName(selected)}{locked?'待习':''} <i>·</i> {art.cooldown} 秒冷却 <i>·</i> {amount} {kind==='mana'?'星辉':'气力'}</small>
   </div>
   <p>{art.description.replace(/\bJ\b/g,native?'普攻键':keyboardLabel('light',runtime.input))}</p>
   {locked&&<p className="muster-unlock">解锁条件　{requirements.join(' · ')}。习得后可装入觉醒槽{native?'':`（${slotKey(4)}）`}。</p>}
  </div>
 </section>;
}

const openingRoutes={
 swordsman:{title:'引敌入刃',summary:'用拾烬索把弓手勾到面前，挑月式送上半空，接烬风七连舞。',steps:[['拉近',['aux_coal_hook']],['挑空',['sky_break']],['连斩',['swordsman_adv_2']]]},
 mage:{title:'引雷穿阵',summary:'雷翼滑翔冲穿过前排，再按一次转向聚敌。滑离后用星轨三重奏追击。',steps:[['滑行',['mage_adv_2']],['折返',['mage_adv_2']],['追击',['mage_adv_1']]]},
 guardian:{title:'借力破阵',summary:'举起壁垒接住第一击，以壁门震击消耗余盾，接铁山崩撞把敌阵推开。',steps:[['立盾',['guardian_wall']],['面朝右','right'],['震击',['guardian_crush']],['蓄力撞阵',['guardian_adv_1']]]},
 elementalist:{title:'踏冰碎阵',summary:'用冰墓棱阵冻住前排，踏着极寒冲浪步穿过去，转身再踏一次引爆碎冰。',steps:[['挂冰',['elementalist_spike']],['踏冰',['elementalist_adv_2']],['折返',['elementalist_adv_2']]]},
} as const;
function ClassProfile({id,entry,native}:{id:PathId;entry:Entry;native:boolean}){
 const practice=entry==='practice',starter=entry==='vault'||entry==='prologue';
 const info=pathInfo(id),book=previewLoadout(id,entry),moves=getPreviewArts(book,info,practice);
 const route=starter&&Object.hasOwn(openingRoutes,id)?openingRoutes[id as keyof typeof openingRoutes]:id==='swordsman'?null:combatRouteGuide[id];
 const routeKeys=route&&!native?routeGuideKeys(route,book,runtime.input).filter(step=>step.key):[];
 return <section className="muster-profile" data-path-profile={id} style={{'--ink-accent':info.color} as CSSProperties}>
  <PathPortrait id={id}/>
  <div className="muster-dossier">
   <div className="muster-caption">
    <small><PathMark id={id}/>{company[id].name}　·　{info.style}</small>
    <h3>{info.name}</h3>
    <p>{company[id].vow}</p>
   </div>
   <ArtPreview entry={entry} key={id} moves={moves} defaultSlot={practice?0:info.pair[0]} native={native}/>
   <aside className="muster-route">
    <h4><span>连招</span>{route?.title??'引敌入刃'}</h4>
    <p>{route?.summary??'一线潮聚敌，接挑月式挑空，跳起追斩。'}</p>
    {routeKeys.length>0&&<div className="muster-route-keys">{routeKeys.map(({label,key})=><span key={label+'-'+key}><kbd>{key}</kbd> {label}</span>)}</div>}
   </aside>
  </div>
 </section>;
}

export function JourneyPaths({entry,selected,practice,native,first,onSelect}:{
 entry:Entry;selected:PathId;practice:boolean;native:boolean;first:Ref<HTMLButtonElement>;onSelect:(id:PathId)=>void;
}){
 const [preview,show]=useState<PathId>('swordsman');
 const chosen=practice?preview:selected;
 return <div className="journey-loadout">
  {practice&&native&&<label className="muster-preview-choice">招式预览
   <select value={chosen} onChange={event=>show(event.target.value as PathId)}>
    {pickerPaths.map(path=><option key={path} value={path}>{pathInfo(path).name}</option>)}
   </select>
  </label>}
  <PathRoster selected={chosen} first={first} onSelect={onSelect} practice={practice} onPreview={practice?show:undefined}/>
  <ClassProfile id={chosen} entry={entry} native={native}/>
 </div>;
}

// Each crest is drawn in the same 32-unit circle as the title seal.
const crests:Record<PathId,string>={
 swordsman:'M6 26 12 20M7 16l9 9M11 19 23 5l5-1-1 5-14 12M19 15l8 6M6 11l9 3',
 mage:'M23 25A12 12 0 1 1 15 4a11 11 0 0 0 8 21ZM21 4l2 6 5 2-5 2-2 6-2-6-5-2 5-2Z',
 paladin:'M16 2 19 11l10 2-10 2-3 15-3-15-10-2 10-2ZM6 6l4 3M26 6l-4 3M6 23l5-5M26 23l-5-5',
 assassin:'M4 4l7 4 6 9-3 2-7-9ZM28 4l-7 4-13 18 4 1 15-17ZM17 21l5 6 2-1-4-7M6 19l9 7M26 19l-9 7',
 guardian:'M16 3 28 8l-2 10-10 11L6 18 4 8ZM16 7l7 4-1 6-6 7-6-7-1-6ZM16 7v17',
 priest:'M6 23 18 11l3 3L9 26ZM11 8l5-5 13 13-5 5ZM5 16l-2 8 5 5 8-2M22 6l4 4',
 elementalist:'M16 1l3 12 10 3-10 3-3 12-3-12-10-3 10-3ZM6 6l5 4M26 6l-5 4M26 26l-5-4M6 26l5-4',
};
function PathMark({id}:{id:PathId}){
 return <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" aria-hidden="true">
   <circle cx="20" cy="20" r="19" strokeDasharray="24 6" opacity=".6"/>
   <path transform="translate(4 4)" d={crests[id]} strokeWidth="1.55" strokeLinejoin="round"/>
 </svg>;
}
