import {useState} from 'react';
import {townResidentName} from '../data/districtDesks';
import {CARE,SLING,SOUNDING} from '../data/districtRoster';
import {runtime} from '../game/Runtime';
import {campaignWaybill,IVRA_ART} from '../domain/lamplighter';
import {BINDINGS,keyLabel,type KeyboardControl} from '../game/combat/bindings';
import './lamplighter.css';

const key=(id:KeyboardControl)=>keyLabel(runtime.input?.keyboardFor(id)??BINDINGS[id][0]);
const localHelp:Record<string,{summary:string;resident:string;hint:string}>={
 sanctuary:{summary:'守火庭的炉火',resident:'smith',hint:'索恩能强化武器、护甲和圣露。想少花些烬魂，挑一件最缺的先练。'},
 greyharbor:{summary:'灰港的东堤吊索',resident:'smith',hint:'去封蜡卷宗库前可以请佟叔系索。清场拓印后，拉索取证词副本并打开可选侧门。'},
 moonquay:{summary:'沉月的两处泊位',resident:'merchant',hint:'出发去末班灯船前，找竹湾选泊位。北泊先遇叉手，南泊先遇盐盾。'},
 frostwatch:{summary:'霜境的随军伤药',resident:'mentor',hint:'出发去白骨军径前，请绒枝留一份伤药。清完埋旗雪沟，到背风处的白布夹取用。'}
};
export function Lamplighter(){
 const c=runtime.campaign!,s=c.state,town=c.currentTown(),help=localHelp[town.id];
 const serviceStatus=town.id==='greyharbor'&&s.flags[SLING]?'佟叔已经系好吊索，下次出发就可以用。'
  :town.id==='moonquay'?(s.flags[SOUNDING]?'当前停北泊。':'当前停南泊。')
  :town.id==='frostwatch'?(s.claims['district:medicine']?'绒枝那份雪沟伤药已经领过，可以先去歇息。'
    :s.flags[CARE]?'绒枝已经在白布夹留药，下次去雪沟就能找。':null):null;
 const [lesson,setLesson]=useState(false);
 const [services,setServices]=useState(false);
 const [mainOnly,setMainOnly]=useState(false);
 const main=c.nextMainQuest(),tracked=c.trackedMission(),canSwitch=!!tracked&&tracked.id!==main?.id;
 const bill=campaignWaybill(c,mainOnly&&canSwitch),{action,expedition}=bill;
 const lead=(stop:string)=>{
  if(runtime.sceneBridge?.lightGuideRoute?.(stop)){
   runtime.closePanel();
   runtime.toast('顺着地上的双窗路签走。');
  }
 };
 const follow=()=>{
  if(action.kind==='trail')lead(action.stop);
  else if(action.kind==='expedition')runtime.openMap(action.dungeon);
  else runtime.followLampGuide(action.town,mainOnly&&canSwitch);
 };
 return <article className="ivra-desk" aria-label="伊芙拉的路签">
  <figure className="ivra-portrait"><img src={IVRA_ART} alt="伊芙拉，铜簪挽发，靛蓝短披风下提着一盏双窗灯。"/><figcaption>{town.name} · 引灯人</figcaption></figure>
  <section className="ivra-letter">
   <h2>引灯人 · 伊芙拉</h2>
   <p className="spoken" data-ivra-greeting>“{bill.line}”</p>
   <p className="ivra-task" data-ivra-task>{bill.task}</p>
   <p className="ivra-direction">{bill.directions}</p>
   <div className="ivra-options">
    <button type="button" className="primary" data-ivra-guide={action.kind==='trail'?action.stop:undefined}
     data-ivra-travel={action.kind==='travel'?action.town:undefined}
     data-ivra-expedition={action.kind==='expedition'?action.dungeon:undefined} onClick={follow}>{action.label} <span aria-hidden="true">↗</span></button>
    {expedition&&<button type="button" data-ivra-expedition={expedition.dungeon}
     onClick={()=>runtime.openMap(expedition.dungeon)}>{expedition.label}</button>}
    {canSwitch&&<button type="button" onClick={()=>setMainOnly(!mainOnly)}>{mainOnly?'查看追踪委托':main?'查看主线':'查看归途'}</button>}
   </div>
   <div className="ivra-options ivra-support">
    {help&&<button type="button" aria-expanded={services} onClick={()=>setServices(!services)}>问问本地帮手</button>}
    <button type="button" aria-expanded={lesson} onClick={()=>setLesson(!lesson)}>{s.town==='sanctuary'?'问问林里的招式':'请教行路招式'}</button>
   </div>
   {services&&help&&<aside className="ivra-lesson">
    <strong>{help.summary}</strong><p>{town.id==='frostwatch'&&serviceStatus?serviceStatus:<>{help.hint}{serviceStatus&&' '+serviceStatus}</>}</p>
    <div className="ivra-options">
     <button type="button" data-ivra-service={help.resident} onClick={()=>lead(help.resident)}>照路去见{townResidentName(town.id,help.resident)}</button>
     <button type="button" data-ivra-service="inn" onClick={()=>lead('inn')}>照路去{town.inn}</button>
    </div>
   </aside>}
   {lesson&&<aside className="ivra-lesson">
    {s.town==='sanctuary'?<>
     <strong>别朝猎犬直直往后退。</strong><p>它压低前爪时，看脚下的扑线。用上下方向（<kbd>{key('up')}</kbd> / <kbd>{key('down')}</kbd>）横过那条线；它刹脚时，再用普攻（<kbd>{key('light')}</kbd>）追一下。</p>
    </>:<>
     <strong>错开一条线，再还手。</strong><p>对方压肩或停顿时，先用上下方向换线。用闪避（<kbd>{key('dodge')}</kbd>）避开冲势，再用轻击（<kbd>{key('light')}</kbd>）接回自己的节奏。</p>
    </>}
    <button type="button" data-ivra-practice onClick={()=>{if(!runtime.transitioning)runtime.startTraining(s.classId);}}>进演武场试步，不动行囊</button>
   </aside>}
  </section></article>;
}
