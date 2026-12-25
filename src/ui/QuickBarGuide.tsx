import {Icon} from './components';
import {keyboardLabel,skillControls} from '../game/combat/bindings';
import {skillCost} from '../game/combat/skillCost';
import {runtime} from '../game/Runtime';
import {quickSlots,quickControls} from './quickSlots';
import type {PlayerLoadout} from '../shared/types';
import './quick-bar-guide.css';

const label=(index:number)=>keyboardLabel(skillControls[quickControls[index]],runtime.input);
export type QuickSelection={book:PlayerLoadout;index:number};
export function QuickBarGuide({book,index,choose}:QuickSelection&{choose:(index:number)=>void}){
 const list=quickSlots(book);
 const slot=(i:number)=>{
    const a=list[i];
    return <button key={i} type="button" onClick={()=>choose(i)} data-quick-index={i} aria-pressed={i===index}>
     <kbd>{label(i)}</kbd>
     {a&&<Icon id={a.icon??a.id} move={a.id}/>}
     <span><small>{i===4?'职业专属':book.numberPins?.[i]?'已固定':i===3?'自由槽':'自动装配'}</small><b>{a?.name??'空槽'}</b></span>
    </button>;
 };
 return <div className="quick-guide">
   {[0,1].map(slot)}
   <details className="quick-archive" open={index>=2||undefined}><summary>更多常驻招式 <small>第三副槽 · 自由槽 · 职业专属</small></summary>
    <div>{[2,3,4].map(slot)}</div></details>
   <p>这些招式随身携带。按 {keyboardLabel('page',runtime.input)} 切换招式页时，只替换 {skillControls.slice(0,4).map(key=>keyboardLabel(key,runtime.input)).join(' / ')}。</p>
 </div>;
}

export function QuickBarDetail({book,index}:QuickSelection){
 const c=runtime.campaign!,a=quickSlots(book)[index],pin=book.numberPins?.[index];
 const list=book.skillDefinitions.filter(s=>s.kind==='active'&&!s.ultimate&&book.skills[s.id]>0&&
   !book.equipped.includes(s.id)&&!book.reserveSkills?.includes(s.id));
 const change=(id:string|null)=>{
  if(c.pinNumber(id,index)){
    runtime.resultChime?.('reward');
    runtime.publish();
  }
 };
 const cost=a&&skillCost(a);
 const note=a?.description.replaceAll('再按 4','再按 '+label(4));
 return <section className="quick-detail" aria-label="常驻招式详情">
  <small>{label(index)}　/　{index===4?'职业专属技':'常驻招式'}</small>
  <h3>{a?.name??'选择已学招式'}</h3>
  {cost&&<span>{cost.kind==='mana'?'星辉':'气力'} {cost.amount}　·　基础冷却 {a.cooldown} 秒</span>}
  <p>{note}</p>
  {index===4?<div className="quick-set">每个职业都有一式专属技。切换职业时随身带入，无需消耗悟点。</div>:
   <><div className="quick-set">
    <b>固定到 {label(index)}</b>
    {pin&&<button type="button" data-release-pin={index} onClick={()=>change(null)}>恢复自动</button>}
   </div>
   <small>从已学且未装入主栏和备用页的招式中选。已固定在别处的招式会互换。</small>
   <div className="quick-pool">
    {list.map(s=>{
     const where=book.numberPins?.indexOf(s.id)??-1;
     return <button type="button" data-pin={s.id} key={s.id} onClick={()=>change(s.id)} disabled={s.id===pin}>
      <Icon id={s.icon??s.id} move={s.id}/>{s.name}
      {where>=0&&<kbd>{label(where)}</kbd>}
     </button>;
    })}
    {!list.length&&<p>领悟一招小技能后，可在这里固定按键。</p>}
   </div></>}
 </section>;
}
