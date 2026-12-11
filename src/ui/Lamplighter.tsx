import {useState} from 'react';
import {runtime} from '../game/Runtime';
import {IVRA_ART,waybill} from '../domain/lamplighter';
import {BINDINGS,keyLabel,type KeyboardControl} from '../game/combat/bindings';
import './lamplighter.css';

const key=(id:KeyboardControl)=>keyLabel(runtime.input?.keyboardFor(id)??BINDINGS[id][0]);
export function Lamplighter(){
 const c=runtime.campaign!,s=c.state;
 const bill=waybill(c.missionStatus('q1'),s.defeated.includes('rootwarden'),c.seventhLampHome(),['active','ready','complete'].includes(c.missionStatus('q2')));
 const [lesson,setLesson]=useState(false);
 return <article className="ivra-desk" aria-label="伊芙拉的路签">
  <figure className="ivra-portrait"><img src={IVRA_ART} alt="伊芙拉，铜簪挽发，靛蓝短披风下提着一盏双窗灯。"/><figcaption>守火庭 · 夜路有人等</figcaption></figure>
  <section className="ivra-letter">
   <span className="ivra-stamp">守灯会 ／ 路签 01</span><h2>引灯人 · 伊芙拉</h2>
   <p className="spoken" data-ivra-greeting>“{bill.line}”</p>
   <p className="ivra-direction">{bill.directions}</p>
   <div className="ivra-options"><button className="primary" data-ivra-guide={bill.destination} onClick={()=>{
    if(runtime.sceneBridge?.lightGuideRoute?.(bill.destination)){runtime.closePanel();runtime.toast('顺着地上的双窗路签走。');}
   }}>{bill.label} <span aria-hidden="true">↗</span></button>
   <button aria-expanded={lesson} onClick={()=>setLesson(!lesson)}>问问林里的招式</button></div>
   {lesson&&<aside className="ivra-lesson">
    <strong>别朝猎犬直直往后退。</strong><p>它压低前爪时，看脚下的扑线。用上下方向（<kbd>{key('up')}</kbd> / <kbd>{key('down')}</kbd>）横过那条线；它刹脚时，再用普攻（<kbd>{key('light')}</kbd>）追一下。</p>
    <button data-ivra-practice onClick={()=>{if(!runtime.transitioning)runtime.startTraining(s.classId);}}>进演武场试步，不动行囊</button>
   </aside>}
  </section></article>;
}
