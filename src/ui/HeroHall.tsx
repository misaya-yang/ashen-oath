import {useEffect,useRef,useState,type CSSProperties,type KeyboardEvent} from 'react';
import {prepareBattlePaint} from './battlePaint';
import {company} from '../data/company';
import {content} from '../data/content';
import {CHAPTER_BEAT_DUNGEONS} from '../data/v7NarrativeCore';
import {skillUnlockProfile} from '../domain/skillUnlock';
import {Campaign,VAULT_IMPORT_RECEIPT} from '../domain/Campaign';
import {PROFESSIONS} from '../data/professions';
import {isProfession} from '../domain/professionBars';
import type {Difficulty} from '../shared/types';
import {gearName} from '../domain/gear';
import {runtime} from '../game/Runtime';
import type {HeroRecord,HeroSlot} from '../save/heroSlots';
import {runningBuild} from './buildBadge';
import {Icon,preview} from './components';
import {pathInfo} from './pathInfo';
import {pickerPaths,type PathId} from './ProfessionSelect';
import sanctuary from '../../assets/bg-sanctuary-hd.webp?url';
import './hero-hall.css';

export type HeroChoice={path:PathId;record:HeroRecord};
// Aiming at the embark controls is the first opportunity to overlap the
// renderer download with a human decision. Only mounting the host starts
// WebGL. Campaign, audio and the room-specific packs still wait for click.
function prepareRenderer(){
 const network=(navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection;
 if(network?.saveData||network?.effectiveType?.endsWith('2g'))return;
 void import('../game/PhaserHost').catch(()=>{});
}
export function hallChoices(records:HeroRecord[]):HeroChoice[]{
 const saved=records.filter(r=>r.story||r.vault).map(record=>{
  const state=(record.story??record.vault)!;
  return {path:state.profession??state.classId,record};
 });
 const fresh=records.filter(r=>r.free);
 const missing=pickerPaths.filter(path=>!saved.some(entry=>entry.path===path));
 return [...saved,...fresh.map((record,i)=>({record,path:missing[i]}))];
}

interface Props{
 entries:HeroChoice[];selected:HeroChoice;free?:HeroSlot;
 select:(id:HeroSlot)=>void;practice:()=>void;refresh:()=>void;
}
export function HeroHall({entries,selected,free,select,practice,refresh}:Props){
 const {record,path}=selected,{story,vault,slot}=record;
 useEffect(()=>{void prepareBattlePaint(path);},[path]);
 const state=story??vault,hero=company[path],job=pathInfo(path);
 const trip=state&&new Campaign(state,null);
 const loadout=trip?.getLoadout();
 const unlock=skillUnlockProfile(state);
 const worn=loadout?.equipped.slice(0,unlock.awakeningUnlocked?5:unlock.primarySlots).map(id=>loadout.skillDefinitions.find(a=>a.id===id));
 const chapters=story&&CHAPTER_BEAT_DUNGEONS.map(([,id])=>({
  id,done:!!story.clears[id]||story.quests[content.dungeons[id].mission]==='complete',
 }));
 const gear=state?.gear;
 const weapon=gear?.items.find(item=>item.id===gear.equipped.weapon);
 const place=trip&&state?(state.route==='town'?trip.currentTown().name:state.route==='results'?'远征结算':trip.currentRoom()?.name??'远征途中'):'林径劫灯';
 const backup=useRef<HTMLInputElement>(null);
 const [chosenDifficulty,setDifficulty]=useState<Partial<Record<HeroSlot,Difficulty>>>({});
 const difficulty=chosenDifficulty[slot]??state?.difficulty??'standard';
 const jobId=isProfession(path)?path:undefined,base=isProfession(path)?PROFESSIONS[path].baseClass:path;
 const canImport=!!vault&&(!!story||record.storyFree)&&!story?.claims[VAULT_IMPORT_RECEIPT];
 const enter=()=>state?runtime.continueJourney(slot):runtime.startPrologue(base,difficulty,jobId,slot);
 function navigate(e:KeyboardEvent){
  const move=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
  if(!move)return;
  e.preventDefault();
  const next=entries[(entries.indexOf(selected)+move+entries.length)%entries.length];
  select(next.record.slot);
  document.getElementById('hero-'+next.record.slot)?.focus({preventScroll:true});
 }
 return <main className="hero-hall" aria-label="选择角色" data-path={path} style={{'--ember':job.color,'--hall-scenery':'url("'+sanctuary+'")'} as CSSProperties}>
  <div className="hall-paint" key={path} aria-hidden="true">
   <img src={preview('cutin-'+path)} fetchPriority="high" alt=""/>
   <img src={'assets/overhaul/cutin-'+path+'.webp'} fetchPriority="high" alt="" onLoad={e=>e.currentTarget.classList.add('ready')}/>
  </div>
  <header>
   <strong>烬誓 <span>无王之环</span></strong>
   {canImport&&<button type="button" className="hall-legacy" id="importLegacyVault" onClick={()=>{runtime.importLegacyVault(slot);refresh();}}>导入旧地窟战利品</button>}

  </header>
  <section className="hall-focus" aria-labelledby="hall-hero">
   <small className="hall-kicker">{state?'Lv. '+state.level+'　·　'+content.difficulties[state.difficulty].name:'新角色'}　 /　{job.style}</small>
   <h1 id="hall-hero">{hero.name}<span>{job.name}</span></h1>
   <p>{hero.vow}</p>
   <div className="hall-status">
    <strong>{state?(story?'上次停留':'上次探索'):'序章'}　 ·　{place}
     {chapters&&<span className="hall-chapters" aria-label={'主线已过 '+chapters.filter(c=>c.done).length+' 幕'}>
      {chapters.map(({id,done})=><i key={id} data-clear={done||undefined}
        title={content.dungeons[id].name+(done?' · 已过关':' · 未过关')}/>)}
     </span>}
    </strong>
    {state?<span>{weapon?gearName(weapon,path)+' +'+weapon.level:'武器锻造 +'+state.forge.weapon+'　 ·　防具 +'+state.forge.armor}　 ·　{state.runes.toLocaleString('zh-CN')} 烬魂</span>
      :<span>{job.description}</span>}
   </div>
   {worn?.some(Boolean)&&<div className="hall-moves" aria-label="已装配招式">{worn.map((a,i)=>a&&<span key={i} title={a.name}><Icon move={a.id} id={a.icon??a.id} label={a.name}/></span>)}</div>}
   <nav className="hall-enter" aria-label="开始游戏" onPointerEnter={prepareRenderer} onFocus={prepareRenderer}>
    <button id={state?'continueGame':'startPrologue'} onClick={enter}>{state?'继续旅程':'开始旅程'} <span aria-hidden="true">→</span></button>
    <button id="quickVault" onClick={()=>runtime.startMainVault(difficulty,jobId,base,slot)}>暮灯地窟<small>快速刷宝</small></button>
    <button id="practiceGame" onClick={practice}>演武场<small>七职业试玩</small></button>
   </nav>
  </section>
  <section className="hall-roster" aria-label="角色名册">
   <div className="hall-caption"><strong>选择角色</strong><span>{entries.filter(e=>!e.record.free).length} / 7</span>
    <i/><label className="hall-difficulty">难度 <select aria-label="新旅程与地窟难度" value={difficulty} onChange={e=>setDifficulty({...chosenDifficulty,[slot]:e.currentTarget.value as Difficulty})}>
     {Object.entries(content.difficulties).map(([id,d])=><option key={id} value={id}>{d.name}</option>)}
    </select></label><button disabled={free===undefined} onClick={()=>backup.current?.click()}>导入备份</button>
    <input ref={backup} type="file" aria-label="导入角色备份" hidden accept="application/json" onChange={e=>{
     const file=e.target.files?.[0];e.target.value='';
     if(file&&free!==undefined)file.text().then(t=>runtime.importSave(t,free)).catch(()=>runtime.toast('无法读取备份。'));
    }}/>
   </div>
   <div className="hall-row" role="group" aria-label="选择出战角色" onKeyDown={navigate}>
    {entries.map(entry=>{
     const r=entry.record,id=entry.path,saved=r.story??r.vault;
     const label=pathInfo(id).name;
     return <button type="button" key={r.slot} id={'hero-'+r.slot} aria-pressed={slot===r.slot}
      aria-label={company[id].name+' '+label+(saved?' 等级 '+saved.level:' 新角色')}
      onClick={()=>select(r.slot)}>
       <img src={preview('face-'+id)} alt="" draggable={false}/>
       <span>{company[id].name}<small>{saved?'Lv. '+saved.level:<><span className="hall-prefix">{label.slice(0,2)}</span>{label.slice(2)}</>}</small></span>
     </button>;
    })}
   </div>
  </section>
  <aside className="hall-build" data-running-build={runningBuild}>{runningBuild}</aside>
 </main>;
}
