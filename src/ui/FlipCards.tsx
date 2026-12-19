import type {Campaign} from '../domain/Campaign';
import type {RunResult} from '../domain/types';
import {EXTRA_FLIP_COST,rollFlipCards,secretMerchantOffers} from '../domain/flipRewards';
import {runtime} from '../game/Runtime';

export function FlipCards({campaign,result}:{campaign:Campaign;result:RunResult}){
  if(result.reason!=='victory')return null;
  const st=campaign.state;
  const runId=result.runId;
  const cards=rollFlipCards(runId,result.grade,result.delve?st.delveModifiers:0);
  const freeUsed=st.claims[`flip:${runId}:free`]===true;
  const paidUsed=st.claims[`flip:${runId}:paid`]===true;
  const canFlip=!freeUsed||(!paidUsed&&st.runes>=EXTRA_FLIP_COST);
  const offers=result.secretMerchant?secretMerchantOffers(runId):[];

  return <section className="flip-rewards" aria-label="通关翻牌奖励">
    <header className="flip-rewards-head">
      <strong>通关翻牌 · 命运四选一</strong>
      <small>
        {!freeUsed?'免费翻开 1 张牌':!paidUsed?`可消耗 ${EXTRA_FLIP_COST} 烬魂再翻 1 张（当前 ${st.runes}）`:'本局翻牌已完成'}
      </small>
    </header>
    <div className="flip-grid">
      {cards.map(card=>{
        const opened=st.claims[`flip:${runId}:card:${card.index}`]===true;
        const disabled=opened||!canFlip;
        return <button key={card.index} type="button" className="flip-card" data-flip-card={card.index}
          data-opened={opened||undefined} data-gold={(opened&&card.gold)||undefined} disabled={disabled}
          aria-label={opened?card.label:!freeUsed?'免费翻开奖励牌':`消耗 ${EXTRA_FLIP_COST} 烬魂翻开奖励牌`}
          onClick={()=>{
            const outcome=campaign.flipRewardCard(card.index);
            if(outcome){
              runtime.resultChime?.(outcome.card.gold?'reward-gold':'reward');
              runtime.toast((outcome.card.gold?'★ 金卡大奖！':'翻牌获得：')+outcome.summary);
              runtime.publish();
            }
          }}>
          <span className="flip-inner">
            <span className="flip-face flip-back" aria-hidden={opened||undefined}>
              <span className="flip-emblem">❖</span>
              <small>{!freeUsed?'免费翻开':!paidUsed?`${EXTRA_FLIP_COST} 烬魂`:'未翻开'}</small>
            </span>
            <span className="flip-face flip-front" aria-hidden={!opened||undefined}>
              {opened&&card.gold&&<span className="flip-gold-badge">金卡</span>}
              <span className="flip-emblem">{opened?(card.gold?'✦':'◇'):''}</span>
              <small>{opened?card.label:''}</small>
            </span>
          </span>
        </button>;
      })}
    </div>
    {offers.length>0&&<div style={{marginTop:10,paddingTop:8,borderTop:'1px solid rgba(255,255,255,.12)'}}>
      <small style={{color:'#c4b5fd',display:'block',marginBottom:6,fontWeight:600}}>✦ 巡游密商现身！（离场即走，限购一次）</small>
      <div style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:6}}>
        {offers.map(o=>{
          const bought=st.claims[`secret:${runId}:${o.id}`]===true;
          return <button key={o.id} type="button" data-secret-offer={o.id} disabled={bought||st.runes<o.price}
            onClick={()=>{if(campaign.buySecretOffer(o.id)){runtime.resultChime?.('reward');runtime.toast('已购入：'+o.label);runtime.publish();}}}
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
