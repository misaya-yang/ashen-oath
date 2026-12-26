import {useState} from 'react';
import {content} from '../data/content';
import {XIAOHE_ART} from '../data/prologue';
import {
 computeSharedDawnStatus,
 isCorePortrait,
 V7_ENDING_LIST,
 V7_ENDINGS,
 v7BossPortrait,
 v7EndingArt,
 v7EpilogueCards,
 v7ExpressionSheet,
 type EpilogueCardDef,
 type StoryExpression,
 type V7EndingId,
} from '../data/v7Narrative';
import {runtime,type UiState} from '../game/Runtime';
import {bust,type PathId} from './ProfessionSelect';
import './ending-stage.css';

const EPILOGUE_EXPR_POS:Record<StoryExpression,string>={
 neutral:'0% 0%',
 warm:'100% 0%',
 grim:'0% 100%',
 sorrow:'100% 100%',
};

function EpiloguePortrait({card,playerPath}:{card:EpilogueCardDef;playerPath:PathId}){
 const [failedSheet,setFailedSheet]=useState<string|null>(null);
 if(card.portraitId==='player'){
  return <div className="ending-epilogue-portrait">
   <img src={bust(playerPath)} alt={card.name}/>
  </div>;
 }
 if(isCorePortrait(card.portraitId)||card.portraitId==='sangjiu'){
  const sheet=card.portraitId==='sangjiu'?'assets/v7/expr-sangjiu.webp':v7ExpressionSheet(card.portraitId);
  if(failedSheet!==sheet){
   return <div
    className="ending-epilogue-portrait"
    data-expr={card.expression}
    role="img"
    aria-label={card.name}
    style={{
     backgroundImage:`url("${sheet}")`,
     backgroundSize:'200% 200%',
     backgroundPosition:EPILOGUE_EXPR_POS[card.expression],
    }}
   >
    <img src={sheet} alt="" aria-hidden="true" style={{display:'none'}} onError={()=>setFailedSheet(sheet)}/>
   </div>;
  }
  if(card.portraitId==='sangjiu')return null;
  const fb=card.portraitId==='xiaohe'?XIAOHE_ART:card.portraitId==='aether'?(v7BossPortrait('ringless')??'assets/npcbody-keeper.png'):'assets/npcbody-'+card.portraitId+'.png';
  return <div className="ending-epilogue-portrait">
   <img src={fb} alt={card.name} style={{objectPosition:'50% 8%'}}/>
  </div>;
 }
 return <div className="ending-epilogue-portrait">
  <img src={bust(playerPath)} alt={card.name}/>
 </div>;
}

export function EndingStage({view}:{view:UiState}){
 const c=runtime.campaign!;
 const s=view.campaign;
 const [preview,setPreview]=useState<V7EndingId|null>(null);
 const [cardIdx,setCardIdx]=useState(0);
 const [showAllCards,setShowAllCards]=useState(false);

 if(!c||!s)return null;

 const chosen=s.ending;
 const playerPath:PathId=s.profession??s.classId;
 const dawnStatus=computeSharedDawnStatus(s);

 if(chosen){
  const endingId:V7EndingId=
   chosen==='rekindle'||chosen==='break'||chosen==='shared_dawn'?chosen:'rekindle';
  const v7Def=V7_ENDINGS[endingId];
  const legacyDef=content.endings[chosen];
  const title=legacyDef?.title??v7Def.title;
  const subtitle=legacyDef?.subtitle??v7Def.subtitle;
  const computedProse=c.epilogue();
  const proseLines=computedProse.length>0?computedProse:v7Def.lines;
  const cards=v7EpilogueCards(s);
  const safeIdx=cards.length?((cardIdx%cards.length)+cards.length)%cards.length:0;
  const activeCard=cards[safeIdx];

  return <div className="ending-stage" data-ending-stage="" data-ending-chosen={chosen}>
   <header className="ending-stage-hero is-chosen">
    <img className="ending-stage-art" src={v7EndingArt(endingId)} alt={title}/>
    <div className="ending-stage-hero-veil" aria-hidden="true"/>
    <div className="ending-stage-hero-copy">
     <span className="eyebrow">{subtitle}</span>
     <h2>{title}</h2>
    </div>
   </header>

   <section className="ending-prose" aria-label="结局尾声">
    {proseLines.map((line,i)=><p key={i}>{line}</p>)}
   </section>

   {cards.length>0&&<section className="ending-epilogue-section" aria-label="群像后日谈">
    <div className="ending-epilogue-head">
     <h3>群像后日谈（{safeIdx+1} / {cards.length}）</h3>
     <div className="ending-epilogue-controls">
      {!showAllCards&&<>
       <button type="button" onClick={()=>setCardIdx(prev=>prev-1)}>← 上一位</button>
       <button type="button" onClick={()=>setCardIdx(prev=>prev+1)}>下一位 →</button>
      </>}
      <button type="button" onClick={()=>setShowAllCards(v=>!v)}>
       {showAllCards?'逐张翻阅':'平铺全部'}
      </button>
     </div>
    </div>

    {!showAllCards&&activeCard?<>
     <article key={activeCard.id} className="ending-epilogue-spotlight" data-epilogue-card={activeCard.id}>
      <EpiloguePortrait card={activeCard} playerPath={playerPath}/>
      <div className="ending-epilogue-copy">
       <small>{activeCard.role}</small>
       <h4>{activeCard.name}</h4>
       <p>{activeCard.text}</p>
      </div>
     </article>
     <nav className="ending-epilogue-roster" aria-label="选择尾声人物">
      {cards.map((card,idx)=><button
       key={card.id}
       type="button"
       aria-pressed={idx===safeIdx}
       onClick={()=>setCardIdx(idx)}
      >{card.name.split('·').at(-1)??card.name}</button>)}
     </nav>
    </>:<div className="ending-epilogue-grid">
     {cards.map(card=><article key={card.id} className="ending-epilogue-mini" data-epilogue-card={card.id}>
      <EpiloguePortrait card={card} playerPath={playerPath}/>
      <div>
       <small className="eyebrow">{card.role}</small>
       <h4>{card.name}</h4>
       <p>{card.text}</p>
      </div>
     </article>)}
    </div>}
   </section>}
  </div>;
 }

 const pending=preview?V7_ENDINGS[preview]:null;
 const heroArt=v7EndingArt(preview??'rekindle');
 const confirmBlocked=pending?.id==='shared_dawn'&&!dawnStatus.unlocked;

 return <div className="ending-stage" data-ending-stage="">
  <header className="ending-stage-hero">
   <img
    className={'ending-stage-art'+(preview?'':' is-ambient')}
    src={heroArt}
    alt={pending?pending.title:'无王长桌'}
   />
   <div className="ending-stage-hero-veil" aria-hidden="true"/>
   <div className="ending-stage-hero-copy">
    <span className="eyebrow">无王长桌 · 终局裁断</span>
    <h2>{pending?pending.title:'环心的选择'}</h2>
    <p>走过六处执念，你终于能把环放下。璃灯没有替你回答。</p>
   </div>
  </header>

  <p className="ending-stage-note">
   可先点击下方画卷预览三种结局的取舍。确认后会记入这份旅程，之后能回看群像尾声，不能重选；已得奖励不变。
  </p>

  <div className="ending-stage-grid" role="group" aria-label="查看结局的取舍">
   {V7_ENDING_LIST.map(e=>{
    const locked=!!e.hidden&&!dawnStatus.unlocked;
    return <button
     key={e.id}
     type="button"
     className={'ending-option-card'+(preview===e.id?' selected':'')}
     data-ending-preview={e.id}
     data-locked={locked?'true':undefined}
     aria-pressed={preview===e.id}
     onClick={()=>setPreview(e.id)}
    >
     <div className="ending-option-thumb">
      <img src={v7EndingArt(e.id)} alt="" loading="lazy"/>
      {e.hidden&&<span className="ending-option-pill" data-unlocked={dawnStatus.unlocked?'true':undefined}>
       {dawnStatus.unlocked?'✦ 真结局已启':'未解锁 · 隐藏'}
      </span>}
     </div>
     <div className="ending-option-body">
      <strong>{e.choice}</strong>
      <small>{e.subtitle}</small>
     </div>
    </button>;
   })}
  </div>

  {pending&&<section className="ending-draft-panel" data-ending-draft={pending.id} aria-label="当前只在预览">
   <h3>{pending.title}</h3>
   <p aria-live="polite">{pending.tradeoff}</p>

   {pending.id==='shared_dawn'&&!dawnStatus.unlocked&&<div className="ending-dawn-checklist" aria-label="真结局解锁条件">
    <span className="ending-dawn-item" data-met={dawnStatus.seventhLamp?'true':undefined}>
     {dawnStatus.seventhLamp?'✓':'○'} 第七盏窗灯归家（救回小禾）
    </span>
    <span className="ending-dawn-item" data-met={dawnStatus.bellRoll?'true':undefined}>
     {dawnStatus.bellRoll?'✓':'○'} 灰港东岸 29 名原页交由弦生抄录{!dawnStatus.bellRoll&&s.quests.q2==='complete'?'（本轮已错过）':''}
    </span>
    <span className="ending-dawn-item" data-met={dawnStatus.bondCount>=2?'true':undefined}>
     {dawnStatus.bondCount>=2?'✓':'○'} 守火庭两人完成心结终章或羁绊达 Lv.4（{dawnStatus.bondCount}/2）
    </span>
    <span className="ending-dawn-item" data-met={dawnStatus.act5Ready?'true':undefined}>
     {dawnStatus.act5Ready?'✓':'○'} 第五幕后找璃灯立下众火同明引信
    </span>
   </div>}

   <div className="ending-draft-actions">
    <button type="button" data-ending-cancel="" onClick={()=>setPreview(null)}>返回比较</button>
    <button
     type="button"
     className="primary"
     data-ending-confirm={pending.id}
     disabled={confirmBlocked}
     onClick={()=>{
      if(!confirmBlocked)runtime.act(()=>c.chooseEnding(pending.id));
     }}
    >
     {pending.id==='rekindle'?'确认续火':pending.id==='break'?'确认断环':dawnStatus.unlocked?'确认众火同明':'条件尚未达成'}
    </button>
   </div>
  </section>}
 </div>;
}
