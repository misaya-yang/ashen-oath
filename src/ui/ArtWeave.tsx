import {useEffect,useState} from 'react';
import {BRIDGE_LEVEL,REVERSE_LEVEL,WEAVE_LEVEL,WEAVE_WINDOW,WEAVE_COOLDOWN,eligibleWeaveArts,readArtWeave,weaveMilestones} from '../domain/artWeave';
import {runtime} from '../game/Runtime';
import type {Campaign} from '../domain/Campaign';
import type {ArtWeave as Pair} from '../shared/types';
import './art-weave.css';

export function ArtWeaveBook({campaign}:{campaign:Campaign}){
  const s=campaign.state,learned=eligibleWeaveArts(s),saved=readArtWeave(s);
  const initialLead=saved?.lead??learned[0]?.id??'',initialFinish=saved?.finish??learned[1]?.id??'',initialStyle=saved?.style??'breath';
  const [lead,setLead]=useState(initialLead),[finish,setFinish]=useState(initialFinish);
  const [style,setStyle]=useState<Pair['style']>(initialStyle);
  // The same panel may outlive a job switch, a loaded profile or a book reset.
  useEffect(()=>{setLead(initialLead);setFinish(initialFinish);setStyle(initialStyle);},
    [campaign,s.classId,s.profession,initialLead,initialFinish,initialStyle]);
  if(runtime.training)return null;
  if(s.level<WEAVE_LEVEL)return <p className="art-weave-locked" data-weave-locked>誓阶 {s.level} · 到 {WEAVE_LEVEL} 级可为两招编排连契，不消耗悟点。</p>;
  const writable=s.route==='town',next=weaveMilestones.find(row=>row.level>s.level);
  const name=(id:string)=>learned.find(art=>art.id===id)?.name??'—';
  const same=saved?.lead===lead&&saved?.finish===finish&&saved?.style===style;
  const ok=lead!==finish&&learned.some(a=>a.id===lead)&&learned.some(a=>a.id===finish);
  const label=style==='breath'?'回息':'回锋',arrow=s.level>=REVERSE_LEVEL?' ⇄ ':' → ';
  return <details className="art-weave" data-art-weave>
    <summary data-weave-open><strong>誓阶连契</strong><span>{saved?name(saved.lead)+arrow+name(saved.finish)+' · '+(saved.style==='breath'?'回息':'回锋'):'尚未编排 · 选两招接成一路'}</span></summary>
    <div className="weave-body">
      <p>{s.level>=REVERSE_LEVEL?'两招可正接或反接':'先出起手，再出收招'}，相隔不超过 {WEAVE_WINDOW} 秒。{s.level>=BRIDGE_LEVEL?'中途可插一次其他普通技能。':'两招间可普攻、移动或闪避，不可夹其他技能。'}觉醒打断连契。</p>
      <fieldset disabled={!writable}>
        <label><span>起手</span><select aria-label="连契起手" value={lead} onChange={e=>setLead(e.target.value)}>{learned.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label><span>收招</span><select aria-label="连契收招" value={finish} onChange={e=>setFinish(e.target.value)}>{learned.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <div className="weave-styles" role="group" aria-label="连契效果">
          <button type="button" data-weave-style="breath" aria-pressed={style==='breath'} onClick={()=>setStyle('breath')}><strong>{style==='breath'?'✓ ':''}回息</strong> <small>返还收招一半基础消耗</small></button>
          <button type="button" data-weave-style="return" aria-pressed={style==='return'} onClick={()=>setStyle('return')}><strong>{style==='return'?'✓ ':''}回锋</strong> <small>起手剩余冷却减少 {WEAVE_COOLDOWN} 秒</small></button>
        </div>
        <button type="button" data-weave-save className="primary" disabled={!ok||same} onClick={()=>runtime.act(()=>campaign.configureArtWeave({lead,finish,style}),'已编排：'+name(lead)+arrow+name(finish)+' · '+label)}>采用连契</button>
        {saved&&<button type="button" data-weave-clear onClick={()=>runtime.act(()=>campaign.configureArtWeave(null),'已解除连契，招式保留')}>解除</button>}
      </fieldset>
      <small>{!writable?'远征中只读，回城后可免费更改。':!ok?'起手与收招须为两种不同的已习得普通技能。':'本职业独立保存；回城可免费改招，不消耗悟点。'}{next?' 下一阶：Lv.'+next.level+' '+next.text+'。':''}</small>
    </div>
  </details>;
}
