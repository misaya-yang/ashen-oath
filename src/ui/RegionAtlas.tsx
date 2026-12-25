import {chronicles} from '../data/chronicles';
import {useLayoutEffect,useRef} from 'react';
import {content,type DungeonDefinition} from '../data/content';
import {frontier,frontiers} from '../data/frontiers';
import {crossing,crossings} from '../data/crossings';
import {GEAR_SETS} from '../data/gearConfig';
import {hasForgeMark} from '../domain/crossingForge';
import {FurnaceSigil} from './CrossingBrief';
import {requestState,returnees} from '../data/returnees';
import {surveyAtDeparture} from '../data/expeditionSurvey';
import {unlockedHunt} from '../data/returnHunts';
import type {CampaignState} from '../domain/types';
import {runtime} from '../game/Runtime';

const districts=Object.values(content.regions);
const destinations=Object.values({...content.dungeons,...frontiers});
const charts=districts.map(region=>destinations.filter(d=>d.region===region.id));
const sequels=districts.map(region=>chronicles.filter(c=>c.region===region.id));
const furnaces=districts.map(region=>crossings.find(s=>s.region===region.id)!);
const guests=charts.map(chart=>returnees.find(person=>chart.some(site=>site.id===person.deep)));
const letterStatus={waiting:'新委托',sent:'已接取',ready:'可交付',done:'可再访'};
function visibleLetters(state:CampaignState){
 return guests.map(person=>{
  if(!person)return;
  const phase=requestState(state,person),site=frontier(person.dungeon);
  if(!site||phase==='away')return;
  return {person,site,phase} as const;
 });
}
const landmarks={
 main:{label:'主线',path:'M12 2 9 7v7l3 4 3-4V7zM5 15l7 3 7-3M12 18v4'},
 side:{label:'委托',path:'M6 22V3m0 2q4-3 8 0t6 0v9q-3 2-6 0t-8 0'},
 near:{label:'浅层',path:'M3 20V11a9 9 0 0 1 18 0v9h-5v-9a4 4 0 0 0-8 0v9zM12 2v5M3 11h5m8 0h5'},
 deep:{label:'深层',path:'M2 7l4 9 6 5 6-5 4-9-7 5-3-9-3 9zM12 15v2'},
};
// Coordinates use the same 100 × 100 chart as the trails so the markers
// remain anchored to the paths as the landscape changes aspect ratio.
type Terrain=Record<keyof typeof landmarks,[number,number]>&{trails:string};
const terrain:Record<string,Terrain>={
 ashwood:{main:[19,30],side:[37,65],near:[62,22],deep:[81,59],
  trails:'M19 30C17 55 46 42 37 65M19 30C29 36 36 11 62 22M62 22C75 29 72 43 81 59M37 65C53 81 55 49 81 59'},
 bellcrypt:{main:[44,23],side:[19,63],near:[81,26],deep:[61,64],
  trails:'M19 63L25 39 44 23 61 17 81 26 76 45 61 64 49 53 35 55Z'},
 drowned:{main:[19,58],side:[42,20],near:[59,64],deep:[80,26],
  trails:'M19 58Q9 31 42 20C63 12 53 44 80 26C91 46 65 40 59 64Q46 44 19 58'},
 frostpeak:{main:[35,64],side:[19,23],near:[80,58],deep:[57,20],
  trails:'M35 64L17 51 28 38 19 23M35 64L48 50 40 42 57 20 68 39 80 58 57 71 35 64'},
 sunforge:{main:[66,23],side:[81,63],near:[29,21],deep:[19,62],
  trails:'M19 62L12 47 29 21 46 33 66 23 85 42 81 63 58 54 43 67Z'},
 throne:{main:[54,21],side:[81,62],near:[18,25],deep:[39,63],
  trails:'M18 25Q38 13 54 21Q79 23 81 62Q56 74 39 63Q18 58 18 25M39 63L54 21'},
};
export function landmark(d:DungeonDefinition){
 const f=frontier(d.id);
 const kind=f?(f.deep?'deep':'near'):d.side?'side':'main';
 const [x,y]=terrain[d.region][kind];
 return {...landmarks[kind],x,y};
}

export function RegionAtlas({state,dungeon,onChoose}:{state:CampaignState;dungeon:DungeonDefinition;onChoose:(id:string)=>void}){
 const c=runtime.campaign!,active=districts.findIndex(r=>r.id===dungeon.region);
 const letters=visibleLetters(state);
 const forging=!!crossing(dungeon.id);
 const routes=charts.map((chart,i)=>[...chart,...sequels[i],furnaces[i],...(letters[i]?[letters[i].site]:[])]);
 const rail=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const el=rail.current!;
  el.scrollLeft=(el.children[active] as HTMLElement).offsetLeft;
 },[active]);
 function changeRegion(index:number){
  if(index===active||!charts[index])return;
  if(forging){onChoose(furnaces[index].id);return;}
  const chart=charts[index],tracked=c.trackedMission()?.dungeon,letter=letters[index];
  const next=chart.find(d=>d.id===tracked)??(letter?.phase!=='done'?letter?.site:undefined)??chart.find(d=>c.canEnter(d.id)&&!state.clears[d.id])??chart[0];
  onChoose(next.id);
 }
 return <>
  <nav className="atlas-index" aria-label="选择地区" data-forging={forging}>
   {districts.map((region,i)=>{
    const site=furnaces[i],mark=hasForgeMark(state,site.id);
    const seal=GEAR_SETS[site.set].name+'炉印 · '+(mark?'已亮':c.canEnter(site.id)?'待点亮':'未开放');
    return <button key={region.id} data-region={region.id} data-letter={forging?undefined:letters[i]?.phase} aria-pressed={active===i}
     data-mark={forging?mark:undefined} aria-label={forging?region.name+' · '+seal:undefined}
     title={forging?seal:letters[i]&&letterStatus[letters[i].phase]+' · '+letters[i].person.title} onClick={()=>changeRegion(i)}>
     {forging?<FurnaceSigil site={site}/>:<i>{['I','II','III','IV','V','VI'][i]}</i>}{region.name}
     <small>{forging?GEAR_SETS[site.set].name+(mark?' ✓':''):routes[i].filter(d=>state.clears[d.id]).length+'/'+routes[i].length}</small>
    </button>;
   })}
  </nav>
  <div className="atlas-left">
   <div className="atlas-rail" ref={rail} onScroll={event=>{
    const {scrollLeft,clientWidth}=event.currentTarget;
    // Only switch orders at the snap point. A partial drag must not select another expedition.
    const index=Math.round(scrollLeft/clientWidth),land=event.currentTarget.children[index] as HTMLElement|undefined;
    if(land&&Math.abs(scrollLeft-land.offsetLeft)<1)changeRegion(index);
   }}>
    {districts.map((region,i)=>{
     const letter=letters[i],site=furnaces[i];
     const seal=hasForgeMark(state,site.id)?'印已亮':c.canEnter(site.id)?'可点亮':'未开放';
     return <section className="atlas-slide" key={region.id} aria-label={region.name}>
     <div className="atlas-land">
     <img src={region.background} alt="" loading={active===i?'eager':'lazy'} draggable={false}/>
     <div className="atlas-caption"><b>{region.name}</b><span>{region.subtitle}</span></div>
     <svg className="atlas-tracks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d={terrain[region.id].trails}/>
     </svg>
     {charts[i].map(d=>{
      const loc=landmark(d),f=frontier(d.id),open=c.canEnter(d.id),clear=!!state.clears[d.id];
      const hint=f?f.objective.split(/[，。]/,1)[0]:!open?'未开放':unlockedHunt(d.id,state)?'追猎':clear?'已通关':surveyAtDeparture(d.id,state.flags)?'调查':'可出发';
      const status=!open?'未开放':clear?'已通关':'可出发';
      return <button key={d.id} className="atlas-pin" data-dungeon={d.id} aria-pressed={d.id===dungeon.id}
       data-open={open} aria-label={d.name+' · '+loc.label+' · '+(f?f.objective+' · ':'')+status} tabIndex={active===i?0:-1} style={{left:loc.x+'%',top:loc.y+'%'}} onClick={()=>onChoose(d.id)}>
       <span className="atlas-sigil" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d={loc.path}/></svg>
        {(!open||clear)&&<i><svg viewBox="0 0 16 16"><path d={open?'M2 9l4 4 8-9':'M3 7h10v7H3zM5 7V5a3 3 0 0 1 6 0v2M8 10v1'}/></svg></i>}
       </span>
       <b>{d.name}</b><small>{loc.label} · {hint}</small>
      </button>;
     })}
     </div>
     <nav className="atlas-tales" aria-label={region.name+'续章与炉纹远征'}>
      {sequels[i].map(part=><button type="button" key={part.id} data-dungeon={part.id} aria-pressed={dungeon.id===part.id}
        tabIndex={active===i?0:-1} onClick={()=>onChoose(part.id)}>
        <i>续章 · {part.volume===1?'上':'下'}</i>{part.name}
        <small>{state.clears[part.id]?'已通关':c.canEnter(part.id)?'可出发':'未开放'}</small>
      </button>)}
      <button type="button" className="atlas-furnace" data-dungeon={site.id} aria-pressed={dungeon.id===site.id}
       tabIndex={active===i?0:-1} aria-label={'炉纹远征 · '+site.name+' · '+GEAR_SETS[site.set].name+' · '+seal}
       onClick={()=>onChoose(site.id)}>
       <FurnaceSigil site={site}/><i>炉纹远征</i>{site.name}<small>{seal}</small>
      </button>
     </nav>
     {letter&&<button className="atlas-letter" data-dungeon={letter.site.id} aria-pressed={letter.site.id===dungeon.id}
      tabIndex={active===i?0:-1} data-letter={letter.phase} onClick={()=>onChoose(letter.site.id)}>
       <svg viewBox="0 0 40 40" aria-hidden="true">
        <path d="M3 11h34v20H3zM3 11l17 13 17-13M3 31l11-11m23 11L26 20"/>
        <path d="m20 15 6 6-6 6-6-6z" className="atlas-wax"/>
       </svg>
       <span>{letterStatus[letter.phase]}<small>{letter.person.name}</small></span>
       <b>{letter.site.name}</b>
       <em>{letter.person.title}</em>
       <i aria-hidden="true">→</i>
     </button>}
    </section>;
    })}
   </div>
   <nav className="atlas-travel" aria-label="驿路旅行"><span>驿路</span>
    {Object.values(content.towns).map(t=>{
     const here=t.id===state.town,open=c.townUnlocked(t.id);
     return <button key={t.id} data-town={t.id} aria-current={here?'location':undefined} disabled={!open} title={open?t.district:'尚未接通驿路'} onClick={()=>runtime.travel(t.id)}>
      {here&&<i aria-hidden="true">◆ </i>}{t.name}
     </button>;
    })}
   </nav>
  </div>
 </>;
}
