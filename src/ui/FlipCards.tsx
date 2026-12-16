import type {Campaign} from '../domain/Campaign';
import type {RunResult} from '../domain/types';
import {EXTRA_FLIP_COST,rollFlipCards,secretMerchantOffers} from '../domain/flipRewards';
import {runtime} from '../game/Runtime';

function playFlipChime(gold:boolean){
  try{
    const Ctx=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!Ctx)return;
    const ctx=new Ctx();
    const notes=gold?[523,659,784,1046]:[392,523];
    notes.forEach((f,i)=>{
      const osc=ctx.createOscillator(),g=ctx.createGain();
      osc.type=gold?'triangle':'sine';
      osc.frequency.value=f;
      g.gain.setValueAtTime(0.08,ctx.currentTime+i*0.06);
      g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+i*0.06+0.28);
      osc.connect(g).connect(ctx.destination);
      osc.start(ctx.currentTime+i*0.06);
      osc.stop(ctx.currentTime+i*0.06+0.3);
    });
  }catch{ /* audio optional */ }
}

export function FlipCards({campaign,result}:{campaign:Campaign;result:RunResult}){
  if(result.reason!=='victory')return null;
  const st=campaign.state;
  const runId=result.runId;
  const cards=rollFlipCards(runId,result.grade,st.delveModifiers?.length??0);
  const freeUsed=st.claims[`flip:${runId}:free`]===true;
  const paidUsed=st.claims[`flip:${runId}:paid`]===true;
  const canFlip=!freeUsed||(!paidUsed&&st.runes>=EXTRA_FLIP_COST);
  const offers=result.secretMerchant?secretMerchantOffers(runId):[];

  return <section className="flip-rewards" aria-label="通关翻牌奖励">
    <header style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:8}}>
      <strong style={{color:'#fde68a',fontSize:14}}>通关翻牌 · 命运四选一</strong>
      <small style={{color:'#cbd5e1',fontSize:12}}>
        {!freeUsed?'免费翻开 1 张牌':!paidUsed?`可消耗 ${EXTRA_FLIP_COST} 烬魂再翻 1 张（当前 ${st.runes}）`:'本局翻牌已完成'}
      </small>
    </header>
    <div style={{display:'grid',gridTemplateColumns:'repeat(4,minmax(0,1fr))',gap:8}}>
      {cards.map(card=>{
        const opened=st.claims[`flip:${runId}:card:${card.index}`]===true;
        const disabled=opened||!canFlip;
        return <button key={card.index} type="button" disabled={disabled}
          onClick={()=>{
            const outcome=campaign.flipRewardCard(card.index);
            if(outcome){
              if(!st.settings.muted)playFlipChime(outcome.card.gold);
              runtime.toast((outcome.card.gold?'★ 金卡大奖！':'翻牌获得：')+outcome.summary);
              runtime.publish();
            }
          }}
          style={{minHeight:78,padding:'8px 6px',borderRadius:3,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:4,
            border:opened?(card.gold?'2px solid #f7ca78':'1px solid #c6a97f'):'1px solid #91704c',
            background:opened?(card.gold?'linear-gradient(160deg,rgba(245,158,11,.35),rgba(244,63,94,.22))':'#44301d'):'linear-gradient(135deg,#382919,#151310 56%,#332515)',
            color:opened?(card.gold?'#fef08a':'#f1f5f9'):'#e2c896',cursor:disabled?'default':'pointer',textAlign:'center'}}>
          {opened?<>
            <span style={{fontSize:16}}>{card.gold?'✦':'◇'}</span>
            <small style={{fontSize:11,lineHeight:1.3,fontWeight:600}}>{card.label}</small>
          </>:<>
            <span style={{fontSize:18}}>❖</span>
            <small style={{fontSize:11}}>{!freeUsed?'免费翻开':`${EXTRA_FLIP_COST} 烬魂`}</small>
          </>}
        </button>;
      })}
    </div>
    {offers.length>0&&<div style={{marginTop:10,paddingTop:8,borderTop:'1px solid rgba(255,255,255,.12)'}}>
      <small style={{color:'#c4b5fd',display:'block',marginBottom:6,fontWeight:600}}>✦ 巡游密商现身！（离场即走，限购一次）</small>
      <div style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:6}}>
        {offers.map(o=>{
          const bought=st.claims[`secret:${runId}:${o.id}`]===true;
          return <button key={o.id} type="button" disabled={bought||st.runes<o.price}
            onClick={()=>{if(campaign.buySecretOffer(o.id)){runtime.toast('已购入：'+o.label);runtime.publish();}}}
            style={{padding:'6px 8px',borderRadius:6,textAlign:'left',background:'rgba(46,16,101,.35)',border:'1px solid rgba(196,181,253,.4)',opacity:bought?.5:1}}>
            <b style={{display:'block',fontSize:12,color:'#ede9fe'}}>{o.label}</b>
            <small style={{display:'block',fontSize:10,color:'#cbd5e1'}}>{o.detail}</small>
            <small style={{display:'block',fontSize:11,color:'#fde68a',marginTop:2}}>{bought?'已售罄':`${o.price} 烬魂`}</small>
          </button>;
        })}
      </div>
    </div>}
  </section>;
}
