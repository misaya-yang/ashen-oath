import type {TrainingReport} from '../game/combat/TrainingMeter';
import {runtime} from '../game/Runtime';
import {num} from './components';

export function TrainingBench({report,touch=false}:{report:TrainingReport;touch?:boolean}){
  const left=Math.max(0,report.duration-report.elapsed);
  const critPct=report.hits>0?Math.round((report.crits/report.hits)*100):0;
  const counterPct=report.hits>0?Math.round((report.counters/report.hits)*100):0;
  const meter=<aside className="training-bench" aria-label="20 秒打桩测伤" style={touch?undefined:{
    position:'absolute',right:0,top:'100%',width:272,padding:'10px 12px',color:'#f3ead9',
    fontSize:12,lineHeight:1.45,pointerEvents:'auto',zIndex:40,backdropFilter:'blur(4px)',
  }}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:6}}>
      <strong style={{color:'#f6d28b',fontSize:13}}>{runtime.openStudy?'试招':'实装 · '+runtime.campaign?.state.level+' 级'} · 20s</strong>
      <span style={{fontVariantNumeric:'tabular-nums',color:report.finished?'#fbbf24':'#e5c393'}}>
        {report.finished?'结算':report.running?left.toFixed(1)+' s':'首击计时'}
      </span>
    </div>
    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'4px 10px',marginBottom:8,fontSize:touch?13:11,color:'#d8cbb4'}}>
      <span>总伤 <b style={{color:'#fff'}}>{num(report.totalDamage)}</b></span>
      <span>DPS <b style={{color:'#fbbf24'}}>{num(report.dps)}/s</b></span>
      <span>暴击率 <b style={{color:'#fde047'}}>{critPct}%</b></span>
      <span>破隙率 <b style={{color:'#fb923c'}}>{counterPct}%</b></span>
    </div>
    {report.breakdown.length>0&&<div style={{display:'flex',flexDirection:'column',gap:4,marginBottom:8}}>
      {report.breakdown.slice(0,5).map(row=><div key={row.moveId} style={{fontSize:touch?13:11}}>
        <div style={{display:'flex',justifyContent:'space-between'}}>
          <span>{row.name}</span>
          <span style={{color:'#d6c7ae'}}>{num(row.damage)} ({row.share.toFixed(0)}%)</span>
        </div>
        <div style={{height:4,borderRadius:2,background:'rgba(255,255,255,.09)',overflow:'hidden'}}>
          <div style={{height:'100%',width:Math.min(100,row.share)+'%',background:'linear-gradient(90deg,#95603b,#ffce80)'}}/>
        </div>
      </div>)}
    </div>}
    <div style={{display:'flex',flexWrap:'wrap',gap:5}}>
      {([
        ['reset-meter','重置 20s'],
        ['clear-cd','清冷却'],
        ['fill-moon','满血月'],
        ['heal','满状态'],
      ] as const).map(([cmd,label])=><button key={cmd} type="button" onClick={()=>{
        runtime.combat?.trainingCommand?.(cmd);
        runtime.publish();
      }} style={{
        flex:'1 1 46%',padding:'4px 6px',fontSize:touch?14:11,borderRadius:5,cursor:'pointer',
        background:'rgba(214,179,124,.14)',border:'1px solid rgba(214,179,124,.38)',color:'#f7ebd4',
      }}>{label}</button>)}
    </div>
    {touch&&<footer>
      <button type="button" onClick={()=>runtime.sceneBridge?.reset?.()}>重置目标</button>
      <button type="button" onClick={()=>runtime.leaveTraining()}>结束演武</button>
    </footer>}
  </aside>;
  if(!touch)return <details className="desktop-meter">
    <summary aria-label="展开演武测伤明细"><b>测伤</b><span>{num(report.dps)}/s</span>
      <small>{report.finished?'结算':report.running?left.toFixed(1)+'s':'首击计时'}</small></summary>
    {meter}
  </details>;
  return <details className="touch-meter">
    <summary aria-label="演武测伤明细"><span>测伤</span><b>{num(report.dps)}/s</b></summary>
    {meter}
  </details>;
}
