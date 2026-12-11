import {useId,useState,type CSSProperties,type KeyboardEvent,type Ref} from 'react';
import {auxiliaryArts,auxiliaryStart} from '../data/auxiliaryArts';
import {content} from '../data/content';
import {PROFESSIONS} from '../data/professions';
import {currentLoadout,freshState} from '../domain/progression';
import {isProfession} from '../domain/professionBars';
import {prepareTrainingBook} from '../domain/trainingBook';
import {keyboardLabel,skillControls} from '../game/combat/bindings';
import {skillCost} from '../game/combat/skillCost';
import {runtime} from '../game/Runtime';
import type {SkillDefinition} from '../shared/types';
import {bust,portrait,type PathId} from './ProfessionSelect';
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

export const pickerPaths=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'] as const;

function pathInfo(id:PathId){
 if(isProfession(id)){
  const job=PROFESSIONS[id];
  return {...fieldNotes[id],name:job.name,color:job.color,description:job.description};
 }
 return {...fieldNotes[id],name:content.classes[id].name};
}

function previewLoadout(id:PathId,practice:boolean){
 const base=isProfession(id)?PROFESSIONS[id].baseClass:id;
 const state=freshState(base);
 if(isProfession(id))state.profession=id;
 if(practice)prepareTrainingBook(state.books[base],base);
 return currentLoadout(state,practice);
}

type PreviewArt={art:SkillDefinition;slot:number;locked?:boolean;recommendation?:string};
const slotName=({slot}:PreviewArt)=>slot===4?'觉醒':slot>=auxiliaryStart?'副栏':'主栏';
const slotKey=(slot:number)=>keyboardLabel(skillControls[slot],runtime.input);

function getPreviewArts(book:ReturnType<typeof previewLoadout>,info:ReturnType<typeof pathInfo>,practice:boolean){
 const definition=(id:string)=>book.skillDefinitions.find(art=>art.id===id);
 const main=book.equipped.slice(0,4).flatMap((id,slot):PreviewArt[]=>{
  const art=id&&definition(id);
  const recommendation=practice?undefined:info.uses[info.pair.findIndex(pairSlot=>pairSlot===slot)];
  return art?[{art,slot,recommendation}]:[];
 });
 const extra=auxiliaryArts(book).map((art,index):PreviewArt=>({art,slot:auxiliaryStart+index}));
 const equippedUltimate=book.equipped[4];
 const awakening=equippedUltimate?definition(equippedUltimate):book.skillDefinitions.find(art=>art.ultimate);
 return [...main,...extra,...(awakening?[{art:awakening,slot:4,locked:!equippedUltimate}]:[])];
}

function ArtPreview({moves,defaultSlot,native}:{moves:PreviewArt[];defaultSlot:number;native:boolean}){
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
  const next=event.key==='Home'?0:event.key==='End'?count-1:
   event.key==='ArrowLeft'?(index+count-1)%count:event.key==='ArrowRight'?(index+1)%count:
   event.key==='ArrowUp'||event.key==='ArrowDown'?(index+4)%count:-1;
  if(next<0)return;
  event.preventDefault();
  const nextSlot=moves[next].slot;
  pick(nextSlot);
  event.currentTarget.querySelector<HTMLButtonElement>(`[data-muster-slot="${nextSlot}"]`)?.focus();
 }
 return <section className="muster-armory" aria-label="职业招式详情">
  <div className="muster-armory-heading">
   <h4>出场招式</h4><small>主栏 {moves.filter(move=>move.slot<4).length} 招 <i>·</i> 副栏 {moves.filter(move=>move.slot>=auxiliaryStart).length} 招 <i>·</i> {moves.some(move=>move.locked)?'觉醒待习':'觉醒已装'}</small>
  </div>
  <div className="muster-art-grid" role="tablist" aria-label="选择招式查看详解" onKeyDown={navigate}>
   {moves.map(move=><button key={move.art.id} type="button" role="tab"
    id={tabId(move.slot)} aria-controls={panel} aria-selected={move.slot===slot} tabIndex={move.slot===slot?0:-1}
    data-muster-art={move.art.id} data-muster-slot={move.slot} data-awaken={move.slot===4||undefined}
    data-starting-art={move.recommendation?move.art.id:undefined} data-locked={move.locked||undefined}
    onClick={()=>pick(move.slot)}>
    <Icon id={move.art.icon??move.art.id}/>
    <span><b>{move.art.name}</b><small>{move.locked?'待习觉醒':move.recommendation??slotName(move)}</small></span>
    {!native&&<kbd>{slotKey(move.slot)}</kbd>}
   </button>)}
  </div>
  <div className="muster-art-detail" id={panel} role="tabpanel" aria-labelledby={tabId(slot)}>
   <div className="muster-art-heading"><h4>{art.name}</h4>
    <small>{slotName(selected)}{locked?'待习':'已装'} <i>·</i> {art.cooldown} 秒冷却 <i>·</i> {amount} {kind==='mana'?'星辉':'气力'}</small>
   </div>
   <p>{art.description.replace(/\bJ\b/g,native?'普攻键':keyboardLabel('light',runtime.input))}</p>
   {locked&&<p className="muster-unlock">解锁条件　{requirements.join(' · ')}。习得后可装入觉醒槽{native?'':`（${slotKey(4)}）`}。</p>}
  </div>
 </section>;
}

function ClassProfile({id,practice,native}:{id:PathId;practice:boolean;native:boolean}){
 const info=pathInfo(id),book=previewLoadout(id,practice),moves=getPreviewArts(book,info,practice);
 const route=id==='swordsman'?null:combatRouteGuide[id];
 const routeKeys=route&&!native?routeGuideKeys(route,book,runtime.input).filter(step=>step.key):[];
 return <section className="muster-profile" data-path-profile={id} style={{'--ink-accent':info.color} as CSSProperties}>
  <div className="muster-portrait"><img src={portrait(id)} alt=""/></div>
  <div className="muster-dossier">
   <div className="muster-caption">
    <small>{info.style}</small>
    <h3>{info.name}</h3>
    <p>{info.description}</p>
   </div>
   <ArtPreview key={id} moves={moves} defaultSlot={practice?0:info.pair[0]} native={native}/>
   <aside className="muster-route">
    <h4>{route?.title??'引敌入刃'}</h4>
    <p>{route?.summary??'先用一线潮把杂兵牵到同一条线，接挑月式浮空，再追空中连击。贴身时，普攻命中可以省气力接余烬斩。'}</p>
    {routeKeys.length>0&&<div className="muster-route-keys">{routeKeys.map(({label,key})=><span key={label+'-'+key}><kbd>{key}</kbd> {label}</span>)}</div>}
   </aside>
  </div>
 </section>;
}

export function JourneyPaths({selected,practice,native,first,onSelect}:{
 selected:PathId;practice:boolean;native:boolean;first:Ref<HTMLButtonElement>;onSelect:(id:PathId)=>void;
}){
 const [preview,show]=useState<PathId>('swordsman');
 const chosen=practice?preview:selected;
 return <div className="journey-loadout">
  {practice&&native&&<label className="muster-preview-choice">招式预览
   <select value={chosen} onChange={event=>show(event.target.value as PathId)}>
    {pickerPaths.map(path=><option key={path} value={path}>{pathInfo(path).name}</option>)}
   </select>
  </label>}
  <div className="muster-list" role="group" aria-label="七种战斗流派">
   {pickerPaths.map(id=>{
    const info=pathInfo(id);
    return <button key={id} type="button" className="muster-card" style={{'--ink-accent':info.color} as CSSProperties}
     data-class={practice?undefined:id} data-practice-class={practice?id:undefined}
     ref={id===(practice?'swordsman':selected)?first:undefined}
     aria-pressed={practice?undefined:id===selected} data-previewed={practice&&id===preview||undefined}
     onPointerEnter={practice?event=>{if(event.pointerType!=='touch')show(id);}:undefined}
     onFocus={practice?()=>show(id):undefined} onClick={()=>onSelect(id)}>
     <img src={bust(id)} alt=""/><span><b>{info.name}</b><small>{info.style}</small></span>
    </button>;
   })}
  </div>
  <ClassProfile id={chosen} practice={practice} native={native}/>
 </div>;
}
