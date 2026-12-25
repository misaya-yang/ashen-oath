import {nightHunts,armies} from '../data/nightHunts';
import {nightWitness} from '../data/nightLegends';
import {NightMemorial} from './NightMemorial';
import {chronicles} from '../data/chronicles';
import {returnees} from '../data/returnees';
import {DistrictJournal,DistrictLetter} from './DistrictLetters';
import {innDispatch} from '../data/frontiers';
import {HandOff} from './Letters';
import {activeBlessing,activeV7NpcBlessing,blessing,favorite} from '../domain/letters';
import {CREW,homeGuests,workOrders} from '../domain/homecoming';
import {Arrival,CrewDialogue,ResidentOrders,PassageAtDesk,PassageJournal} from './Homecoming';
import {WhiteClothLetter} from './WhiteClothLetter';
import {scoutTopic,surveyTopics,xiaoheReply} from '../domain/residentVoice';
import {XIAOHE_ART,XIAOHE_CHARM_ID,XIAOHE_TOPICS} from '../data/prologue';
import {TownKeepsake} from './TownKeepsake';
import {lazy,Suspense,useEffect,useRef,useState,type CSSProperties} from 'react';
import {Gear} from './Gear';
import {VolumeControl} from './VolumeControl';
import {Company} from './Company';
import {company} from '../data/company';
import {PROFESSIONS} from '../data/professions';
import {content} from '../data/content';
import type {ForgeKind} from '../domain/types';
import {earnedRootImprint} from '../domain/progression';
import {runtime,type Panel,type UiState} from '../game/Runtime';
import {Modal,num} from './components';
import {KeyboardSettings} from './KeyboardSettings';
import {Skills} from './Skills';
import {SkillEffectsSettings} from './SkillEffectsSettings';
import {districtHostArt,districtDesk,forgeSpecialties,townForgeBonus,townResidentName} from '../data/districtDesks';
import {downloadSaveFile} from '../save/backup';
import {AFFINITY_GIFTS,AFFINITY_THRESHOLDS,affinityLevel,PROFESSION_GREETINGS,REGIONAL_PACKS,TOWN_MEALS,findTownMeal} from '../data/townLife';
import {ACHIEVEMENT_TITLES} from '../data/endgame';
import {DistrictServicePanel} from './DistrictService';
import {Lamplighter} from './Lamplighter';
import './town-residents.css';
import {BellLesson} from './BellLesson';
import {RootImprintChoice} from './RootImprintChoice';
import {EndingChoice} from './EndingChoice';
import {runningBuild} from './buildBadge';
import {keyboardLabel,skillControls,type KeyboardControl} from '../game/combat/bindings';
import {combatRouteGuide,routeGuideKeys} from './combatRouteGuide';
import {boundSkillKey,equippedImprintTip} from './progressionGuide';
import {DEAD_LEGACY_BRANCH_FLAGS,bondVisit,isCorePortrait,npcStorySceneFor,v7ExpressionSheet,type CoreTownNpcId} from '../data/v7Narrative';
import {CORE_NPC_BONDS,npcGiftReaction,pickTelemetryReaction,V7_NPC_BLESSINGS,type TelemetryReaction} from '../data/v7LivingWorld';

const ChronicleJournal=lazy(()=>import('./ChronicleJournal').then(m=>({default:m.ChronicleJournal})));
const EndingStage=lazy(()=>import('./EndingStage').then(m=>({default:m.EndingStage})));
const statusName={locked:'尚无消息',available:'可接取',active:'进行中',ready:'可交付',complete:'已完成'};
export function Panels({view}:{view:UiState}){return <>{view.panels.map((p,i)=><div key={p.id} className="panel-layer" data-panel={p.kind} data-combat-pause={p.kind==='pause'&&!view.training&&view.campaign?.route==='dungeon'&&!!view.campaign.run || undefined} style={{zIndex:50+i*2,visibility:i===view.panels.length-1?'visible':'hidden'}}><PanelBody panel={p} view={view}/></div>)}</>;}
function PanelBody({panel,view}:{panel:Panel;view:UiState}){
 if(panel.kind==='gear'||panel.kind==='inventory'){
  const c=runtime.campaign!;
  const perk=townForgeBonus(c.state.town).perk;
  return <Modal title="行囊与锻造" wide><Gear campaign={c} training={runtime.openStudy}
    initialStoryId={panel.subject} supplies={<Supplies view={view}/>} gear={c.state.gear} editable={c.state.route==='town'} caster={c.state.classId==='mage'}
    codex={c.state.codex} codexShards={c.state.codexShards} forgePerk={perk}
    discountFor={slot=>c.relicEnhanceDiscount(slot)}
    onEquip={id=>runtime.act(()=>c.equipRelic(id),'遗物已装备')}
    onUnequip={slot=>runtime.act(()=>c.removeRelic(slot),'遗物已卸下')}
    onInscribe={(id,kind)=>runtime.act(()=>c.inscribeRelic(id,kind),kind?'新契铭已生效':'契铭已抹去')}
    onSalvage={id=>runtime.act(()=>c.salvageRelic(id),'已分解为强化材料')}
    onToggleLock={id=>runtime.act(()=>c.toggleLockRelic(id))}
    onEquipBest={()=>{
      const n=c.equipBestRelics();
      if(n>0){runtime.act(()=>true,`已一键换装 ${n} 件更强遗物`);runtime.resultChime?.('reward');}
      else runtime.toast('未发现单件评分更高的遗物');
    }}
    onBatchSalvage={max=>{
     const before=c.state.gear?.materials,n=c.batchSalvageRelics(max),after=c.state.gear?.materials;
     if(n>0&&before&&after){
      runtime.resultChime?.('reward');
      runtime.toast(`分解 ${n} 件 · 炉铁 +${after.iron-before.iron} · 铭尘 +${after.dust-before.dust}`);
     }
    }}
    onClaimOverflow={id=>runtime.act(()=>c.claimOverflowRelic(id),'已从溢出箱领取')}
    onInherit={(fromId,toId)=>runtime.act(()=>c.inheritRelic(fromId,toId),'强化等级已继承')}
    onReroll={id=>runtime.act(()=>c.rerollRelic(id),'副词条已重铸')}
    onCraftCodex={(slot,uid,setId)=>runtime.act(()=>c.craftMythicFromCodex(slot,uid,setId),'神话遗物已铸成！')}
    onEnhance={id=>{
      const result=c.enhanceRelic(id);
      if(result===null){runtime.toast('材料不足或已达上限');return;}
      runtime.resultChime?.(result?'enhance-ok':'enhance-fail');
      if(result)runtime.act(()=>true,'强化成功');
      else{runtime.toast('强化未成功，保留当前等级并累计保底');runtime.publish();}
    }}/></Modal>;
 }
 if(panel.kind==='skills')return <Modal title={panel.subject==='retry-prep'?'重试前整备':view.campaign?.profession?'职业招式':'技能传承'} wide>
  <Skills key={view.campaign?.profession??view.campaign?.classId} retryPrep={panel.subject==='retry-prep'}/></Modal>;
 const title={pause:'火光稍歇',dialogue:panel.subject?.startsWith('returnee_')?'城中来信':panel.subject===CREW?'驿路来客':panel.subject==='board'?'公会委托':panel.subject==='xiaohe'?'小禾 · 巡夜灯童':districtDesk(view.campaign?.town??'',panel.subject??'')?.name||content.npcs[panel.subject||'']?.name||'城镇',journal:'旅途手记',shop:'整备与交易',help:'行路须知',lore:'无王之书',ending:'环心的选择',route:'本次远征',classes:'余火誓团','confirm-new':'新的旅程'}[panel.kind];
 return <Modal title={title} wide={['dialogue','journal','lore','shop','route','ending','classes'].includes(panel.kind)}>
  {panel.kind==='pause'?<Pause view={view}/>:panel.kind==='dialogue'?<Dialogue id={panel.subject||'keeper'} view={view}/>:panel.kind==='shop'?<Shop id={panel.subject||'merchant'} view={view}/>:panel.kind==='journal'?<Suspense fallback={<Journal view={view}/>}><ChronicleJournal view={view} initialTab="journey"/></Suspense>:panel.kind==='help'?<Help view={view}/>:panel.kind==='lore'?<Suspense fallback={<p role="status">正在翻开无王之书…</p>}><ChronicleJournal view={view} initialTab="codex"/></Suspense>:panel.kind==='ending'?<Suspense fallback={<Ending view={view}/>}><EndingStage view={view}/></Suspense>:panel.kind==='route'?<Route view={view}/>:panel.kind==='classes'?<Company/>:null}
 </Modal>;
}
function Pause({view}:{view:UiState}){
 const c=runtime.campaign!;
 const run=!view.training&&view.campaign?.route==='dungeon'?view.campaign.run:null;
 const consequence=run?.dungeon==='rootcourt'&&run.events.seventh_lamp_rescue&&!c.seventhLampHome()?(c.state.flags.prologueRescued?'窗灯尚未送回，重开要重新护灯。':'小禾尚未归家，重开要重新护送。')
  :run?.dungeon==='belltower'&&c.bellRollRecovered()?'第十三响原页已入行囊，重开仍在。':'';
 const pauseNote=run?'保存回标题：续当前房间；结束远征：经验、烬魂、物品照留，重试从入口开始。'+consequence:'时间停在此刻。关闭界面后，旅途继续。';
 const rootTrial=runtime.canFinishRootImprintTrial();
 const lightChain=!c.state.profession&&c.state.classId==='swordsman'&&(view.training||c.state.route==='town');
 const s=c.state;
 const name=s.profession?PROFESSIONS[s.profession].name:content.classes[s.classId].name;
 return <div className="pause-content">
  <div className="pause-travel">
   <div className="pause-seal">
    <img src={'assets/overhaul/cutin-'+(s.profession??s.classId)+'.webp'} alt=""/>
    <div><strong>{company[s.profession??s.classId].name} · {name}</strong><small>誓阶 {s.level}　·　{view.training?'独立演武场':run?'远征途中':'城镇休整'}</small></div>
   </div>
   <p className="pause-note">{pauseNote}</p>
   {view.lastRitualHint&&<p className="pause-note"><strong>最近的机制提示：</strong>{view.lastRitualHint}</p>}
   <button className="primary" onClick={()=>runtime.closePanel()}>继续旅途 <kbd>Esc</kbd></button>{rootTrial&&<button type="button" className="root-trial-exit" data-root-trial="pause" onClick={()=>runtime.retreat('root-imprint-trial')}>结束试印 · 保留收获</button>}<div className="menu-grid"><button onClick={()=>runtime.openPanel('journal')}>委托手记</button>
    <button onClick={()=>runtime.openPanel('lore')}>世界与人物</button>
    <button onClick={()=>runtime.openPanel('help')}>操作与连招</button>
    <button onClick={()=>runtime.openPanel('skills')}>技能传承</button>
    {!view.training&&!run&&<><button data-company onClick={()=>runtime.openPanel('classes')}>誓团 · 配对</button>
    <button data-owned onClick={()=>runtime.trainEquipped()}>实装测伤</button></>}</div>
   {view.training?<div className="menu-grid">{runtime.openStudy&&<button onClick={()=>runtime.equipPracticeDrill()}>装配连段练习</button>}
    <button onClick={()=>runtime.leaveTraining()}>离开演武场</button></div>:view.campaign?.route==='dungeon'?<button onClick={()=>runtime.retreat()}>结束远征 · 保留已获物品</button>:<button onClick={()=>runtime.startTraining(c.state.classId,false,c.state.profession)}>前往独立演武场</button>}{lightChain&&<button type="button" data-light-chain-practice="" onClick={()=>runtime.startLightChainPractice()}>检验六段轻击</button>}<button className="text-button" onClick={()=>runtime.quit()}>保存并返回标题</button>
   <div className="pause-backup"><button type="button" className="text-button" onClick={()=>{downloadSaveFile(c.state);runtime.toast('已导出存档 JSON');}}>导出存档备份</button><label className="text-button backup-entry">导入存档备份<input type="file" accept="application/json" aria-label="导入存档备份" onChange={e=>{const f=e.target.files?.[0];if(f)f.text().then(t=>runtime.importSave(t));}}/></label></div>
   <small className="muted" data-pause-build={runningBuild}>当前构建 {runningBuild}</small>
  </div>
  <div className="pause-options">
   <fieldset className="pause-mix" data-muted={s.settings.muted}>
    <legend>声音</legend>
    <label className="mute-all"><input type="checkbox" checked={s.settings.muted} onChange={e=>c.setSettings({muted:e.target.checked})}/>静音</label>
    <VolumeControl campaign={c} channel="musicVolume" label="配乐音量"/>
    <VolumeControl campaign={c} channel="effectsVolume" label="音效音量"/>
   </fieldset>
   <fieldset className="settings"><legend>视听与战斗</legend>
    <SkillEffectsSettings campaign={c} preview={view.training}/>{([['reducedShake','减轻镜头震动'],['reducedFlash','减轻闪光'],['autoExecute','轻击自动处决'],['autoPot','濒危自动喝药']] as const).map(([id,label])=>
    <label key={id}><input type="checkbox" checked={view.campaign!.settings[id]===true} onChange={e=>c.setSettings({[id]:e.target.checked})}/>{label}</label>)}
    <label><input type="checkbox" checked={view.campaign!.settings.damageNumbers!==false} onChange={e=>c.setSettings({damageNumbers:e.target.checked})}/>显示伤害数字</label>
    <label><input type="checkbox" checked={s.settings.softenBattlefield!==false} onChange={e=>c.setSettings({softenBattlefield:e.target.checked})}/>柔化战场背景</label>
    <label><input type="checkbox" checked={view.campaign!.settings.dangerAssist===true} onChange={e=>c.setSettings({dangerAssist:e.target.checked})}/>危险提示辅助</label>
   </fieldset>
   <KeyboardSettings/>
  </div>
 </div>;
}
function supplyIcon(id:string,kind:string):string{
 if(id==='forge_shard')return 'assets/overhaul/gear-iron.webp';
 if(id==='rune_shard')return 'assets/overhaul/gear-core.webp';
 if(id==='ember_vial'||id==='stamina_leaf'||kind==='consumable'||kind==='upgrade')return 'assets/overhaul/gear-elixir.webp';
 if(kind==='key')return 'assets/overhaul/gear-seal.webp';
 return 'assets/overhaul/gear-dust.webp';
}
// Materials and consumables never compete with equipment for a slot. This pane retains
// story seals, root imprint, titles, money and all original use/sell actions.
function Supplies({view}:{view:UiState}){
 const c=runtime.campaign!,s=view.campaign!,load=c.getLoadout(runtime.openStudy);
 const [filter,setFilter]=useState('all');
 const imprint=!view.training&&earnedRootImprint(s),activeImprint=imprint?equippedImprintTip(s,runtime.input):null;
 const groups=[['all','全部'],['consumable','消耗品'],['material','材料'],['key','印记与凭证'],['upgrade','补给升级']] as const;
 const rows=Object.entries(s.inventory).filter(([id,n])=>{
   const kind=content.items[id]?.kind;
   return n>0&&!!kind&&!['weapon','armor','talisman'].includes(kind)&&(filter==='all'||kind===filter);
 });
 return <div className="inventory-workshop pack-supplies"><div className="inventory-layout">
  <aside className="equipment-card">
   <h3>行旅名牌</h3><div className="inventory-banner-meta"><span>{s.profession?PROFESSIONS[s.profession].name:content.classes[s.classId].name} · 誓阶 {s.level}</span><span>烬魂 <b>{num(s.runes)}</b></span></div>
   <div className="attributes">{[['攻击',load.stats.attack],['减伤',load.stats.defense],['生命上限',load.stats.maxHp],['气力上限',load.stats.maxStamina],...(s.classId==='mage'?[['星辉上限',load.stats.maxMana]]:[])].map(([k,v])=><span key={k}>{k}<b>{k==='减伤'?(Number(v)*100).toFixed(1)+'%':num(Number(v))}</b></span>)}</div>
   <div style={{marginTop:8,fontSize:12}}>
    <b style={{color:'var(--ao-gold)',display:'block',marginBottom:4}}>成就称号（{c.unlockedTitles().length}/{ACHIEVEMENT_TITLES.length}）</b>
    <select aria-label="成就称号" value={s.equippedTitle??''} onChange={e=>runtime.act(()=>c.equipTitle(e.target.value||null),e.target.value?'已佩戴称号':'已卸下称号')} style={{width:'100%',fontSize:12,padding:'4px 6px'}}>
     <option value="">不佩戴称号</option>
     {ACHIEVEMENT_TITLES.map(t=>{const ok=t.check(s);return <option key={t.id} value={t.id} disabled={!ok}>{t.name}{ok?'':'（未解锁：'+t.condition+'）'}</option>;})}
    </select>
   </div>
   {imprint?<section className="imprint-choice settled" aria-label="根誓刻印">
    <strong>{activeImprint?.name||'根誓刻印待选'}</strong><br/>
    <small>{activeImprint?activeImprint.description:'已击败赫尔。回守火庭找璃灯，可在两种打法中选一个。'}</small>
    {activeImprint?<><br/><small className="muted">常驻，不占护符槽。</small></>:null}
   </section>:null}
  </aside>
  <section className="inventory-contents" aria-label="物资与凭证">
   <header><h3>物资与凭证</h3>{s.route==='town'&&<button type="button" className="small" onClick={()=>{const r=c.sellAllJunk();runtime.toast(r.count>0?`已售出 ${r.count} 件普通材料，获 ${r.runes} 烬魂`:'没有可一键出售的材料（已保留余铁碎片）');runtime.publish();}}>一键卖杂物</button>}</header>
   <nav className="filter-tabs" aria-label="物品分类">{groups.map(([id,label])=><button type="button" key={id} className={filter===id?'selected':''} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</nav>
   <div className="item-list">{rows.map(([id,n])=>{
    const item=content.items[id];
    return <article key={id} data-inventory-item={id}>
     <img className="inventory-art" alt="" width={42} height={42} loading="lazy" src={supplyIcon(id,item.kind)}/>
     <div><h3>{item.name} <small>×{n}</small></h3><p>{item.description}</p></div>
     <div className="item-actions">{item.kind==='consumable'&&<button type="button" data-use={id} onClick={()=>runtime.act(()=>c.useItem(id,(effect,power)=>runtime.combat?.useConsumable?.(effect,power)||false),'使用了 '+item.name)}>使用</button>}
      {s.route==='town'&&item.sell&&<button type="button" className="text-button" onClick={()=>runtime.act(()=>c.sell(id),'售出 '+item.sell)}>售出 {item.sell}</button>}
     </div>
    </article>;
   })}{!rows.length&&<p className="empty-note">行囊里还没有这一类物品。</p>}</div>
  </section></div></div>;
}
function QuestCard({id,host,view}:{id:string;host?:string;view:UiState}){
 const c=runtime.campaign!,q=content.quests[id],st=c.missionStatus(id);
 const routeAtDesk=host&&(!q.side||id==='banner_hem')&&st==='active'&&!view.training&&c.atQuestDesk(q,false,host)&&c.canEnter(q.dungeon);
 return <article className={'quest-card '+st}><span className="eyebrow">{q.side?'支线':'主线'} · {statusName[st]}</span><h3>{q.title}</h3><p>{c.questText(q.id)}</p><div className="quest-reward">{q.reward.xp} 经验 · {q.reward.runes} 烬魂 · {q.reward.skillPoints} 悟点{q.reward.item?' · '+content.items[q.reward.item]?.name:''}</div>{st==='available'&&host?<button className="primary small" data-accept={id} disabled={!c.atQuestDesk(q,false,host)} onClick={()=>runtime.act(()=>c.acceptQuest(id,host),'已接取：'+q.title)}>接取委托</button>:st==='ready'&&host?<button className="primary small" data-report={id} disabled={!c.atQuestDesk(q,true,host)} onClick={()=>runtime.act(()=>c.reportQuest(id,host),'已交付，报酬已收入行囊。')}>交付委托</button>:['active','ready'].includes(st)?<button disabled={view.campaign?.trackedQuest===id} onClick={()=>c.trackQuest(id)}>{view.campaign?.trackedQuest===id?'正在追踪':'追踪委托'}</button>:null}
 {host&&!q.side&&<Arrival s={c.state} quest={id}/>}
 {id==='q2'&&host==='scribe'&&!view.training&&<WhiteClothLetter/>}
 {routeAtDesk&&<button type="button" className="small" data-quest-route={id} aria-label={'查看「'+q.title+'」的远征'} onClick={()=>runtime.openMap(q.dungeon)}>查看远征</button>}
 </article>;
}
function AffinityCard({id,view}:{id:string;view:UiState}){
 const c=runtime.campaign!,s=view.campaign!;
 const word=blessing(s,s.town,id),selected=activeBlessing(s)?.key===word.key;
 const pts=s.affinity?.[word.key]||0,lv=affinityLevel(pts);
 const floor=AFFINITY_THRESHOLDS[lv-1]??0,ceil=AFFINITY_THRESHOLDS[lv]??AFFINITY_THRESHOLDS[AFFINITY_THRESHOLDS.length-1];
 const maxed=lv>=AFFINITY_THRESHOLDS.length,pct=maxed?100:Math.max(0,Math.min(100,((pts-floor)/Math.max(1,ceil-floor))*100));
 const coreBond=!districtDesk(s.town,id)&&Object.hasOwn(CORE_NPC_BONDS,id)?CORE_NPC_BONDS[id as CoreTownNpcId]:undefined;
 const coreId=coreBond?.id;
 const bondStage=coreId?c.npcBondStage(coreId):0;
 const visit=coreId?bondVisit(s,coreId):null;
 const activeV7=activeV7NpcBlessing(s);
 const v7Blessing=coreId?V7_NPC_BLESSINGS[coreId]:undefined;
 const v7Unlocked=!!coreId&&(lv>=5||bondStage>=4);
 const v7Active=!!coreId&&activeV7===coreId;
 const stageDef=coreBond?coreBond.stages[Math.min(3,Math.max(0,bondStage>0?bondStage-1:0))]:undefined;
 return <div className="affinity-card">
  <div className="affinity-head"><strong>羁绊 Lv.{lv}</strong><span>{maxed?`挚友 · ${pts}`:`${pts} / ${ceil}`}</span></div>
  <div className="affinity-bar" aria-hidden="true"><i style={{width:pct+'%'}}/></div>
  {coreBond&&stageDef&&<div className="affinity-bond-arc" data-bond-stage={bondStage}>
   <div style={{display:'flex',justifyContent:'space-between',gap:6,color:'var(--ao-gold)'}}>
    <b>心结 {bondStage} / 4 · {stageDef.title}</b>
    <span>{bondStage>=4?'已圆满':'推进中'}</span>
   </div>
   <div style={{color:'var(--ao-muted)'}}>{visit?'守火庭可对谈「'+visit.title+'」':bondStage>=4?'叮嘱已解锁，羁绊 2 级可携带。':coreBond.stages[Math.min(3,bondStage)].hint}</div>
   {v7Blessing&&<div data-v7-blessing={coreId} data-v7-blessing-active={v7Active?'true':undefined} style={{marginTop:4,paddingTop:4,borderTop:'1px solid var(--ao-gold-line)',color:v7Active?'var(--ao-gold-bright)':v7Unlocked?'var(--ao-gold)':'var(--ao-muted)'}}>
    <b>{v7Active?'✦ 满阶叮嘱生效中':'◇ 满阶单槽叮嘱'} · {v7Blessing.name}</b>：{v7Blessing.shortDesc}
    {!v7Unlocked&&'（羁绊 Lv.5 或心结 4 阶解锁）'}
   </div>}
  </div>}
  <div className="affinity-gifts">{AFFINITY_GIFTS.map(g=>{
    const liked=favorite(id)===g.itemId,delta=g.points+(liked?1:0);
    return <button key={g.itemId} type="button" className="small" disabled={maxed||(s.inventory[g.itemId]||0)<1}
     onClick={()=>runtime.act(()=>c.giftNpc(id,g.itemId),`${word.name}：「${npcGiftReaction(districtDesk(s.town,id)?word.key:id,g.itemId,liked)}」（羁绊 +${delta}）`)}>
      {liked?'偏爱 · ':''}{g.label} ×{s.inventory[g.itemId]||0}　+{delta}</button>;
   })}</div>
  <div className="letter-option">
   {lv<2?'羁绊 2 级可带走一句叮嘱。':word.effect+' · 仅带一人叮嘱'}
   {id==='merchant'&&'　3 级起本店九折'}
   {lv>=2&&<button className="small" data-blessing={id} disabled={selected} onClick={()=>runtime.act(()=>c.carryWord(id),word.name+'的叮嘱已生效')}>
    {selected?'已随身携带':'带上叮嘱'}</button>}
  </div>
 </div>;
}
function npcPortraitSrc(id:string,localPortrait?:string):string{
 if(id==='xiaohe')return XIAOHE_ART;
 if(localPortrait)return localPortrait;
 return districtHostArt(id)?.path??'assets/npcbody-'+id+'.png';
}
function DialoguePortrait({id,name,localPortrait}:{id:string;name:string;localPortrait?:string}){
 const [failed,setFailed]=useState(false);
 if(!localPortrait&&isCorePortrait(id)&&!failed){
  const sheet=v7ExpressionSheet(id);
  return <div className="dialogue-portrait" data-core-portrait={id}>
   <div
    role="img"
    aria-label={name}
    style={{
     height:'100%',
     aspectRatio:'1 / 1',
     marginLeft:'auto',
     backgroundImage:`url("${sheet}")`,
     backgroundSize:'200% 200%',
     backgroundPosition:'0% 0%',
     backgroundRepeat:'no-repeat',
    }}
   />
   <img src={sheet} alt="" aria-hidden="true" style={{display:'none'}} onError={()=>setFailed(true)}/>
  </div>;
 }
 return <div className="dialogue-portrait"><img src={npcPortraitSrc(id,localPortrait)} alt={name} onError={e=>{e.currentTarget.parentElement?.setAttribute('hidden','');}}/></div>;
}
function Dialogue({id,view}:{id:string;view:UiState}){
 const c=runtime.campaign!,s=view.campaign!,n=content.npcs[id];const [topic,setTopic]=useState<{title:string;greeting:string}|null>(null);
 const [deskTab,setDeskTab]=useState<'story'|'bounties'>('story');
 const reactionRef=useRef<{npcId:string;reaction:TelemetryReaction|null}>({npcId:'',reaction:null});
 if(reactionRef.current.npcId!==id){
  reactionRef.current={npcId:id,reaction:!view.training?pickTelemetryReaction(s,id):null};
 }
 const liveReaction=reactionRef.current.reaction;
 useEffect(()=>{
  if(liveReaction)c.consumeTelemetryReaction(liveReaction.id);
 },[c,liveReaction]);
 const reactionText=liveReaction?liveReaction.lines.join(' '):null;
 const qs=Object.values(content.quests).filter(q=>q.town===s.town&&(id==='board'?q.side:q.host===id)&&c.missionStatus(q.id)!=='locked');
 const guest=returnees.find(v=>v.id===id);
 if(guest)return <DistrictLetter person={guest}/>;
 if(id===CREW)return <CrewDialogue state={s}/>;
 if(id==='ivra')return <Lamplighter/>;
 if(id==='inn'){
  const dispatch=innDispatch(s);
  const meals=TOWN_MEALS.filter(m=>m.town===s.town),activeMeal=findTownMeal(s.mealBuff);
  return <div className="inn-panel"><span className="eyebrow">{c.currentTown().inn}</span><h2>让盔甲先坐一会儿。</h2><p>{c.townNews()}</p>
   {dispatch&&c.canEnter(dispatch.destination.id)&&<div className="notice"><p>{dispatch.news}</p>
    <button type="button" data-inn-route={dispatch.destination.id} onClick={()=>runtime.openMap(dispatch.destination.id)}>查看去往{dispatch.destination.name}的路 →</button>
   </div>}
   <p>在余火旁歇息，补满生命、气力、星辉与圣露。</p>{activeMeal&&<p style={{color:'var(--ao-gold)',fontSize:13}}>当前料理增益：<b>{activeMeal.name}</b> — {activeMeal.summary}</p>}<div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:8,margin:'10px 0'}}>{meals.map(m=><button key={m.id} type="button" disabled={s.runes<m.price||s.mealBuff===m.id} onClick={()=>runtime.act(()=>c.orderMeal(m.id),'享用了 '+m.name)} style={{textAlign:'left',padding:'8px 10px',borderRadius:4,background:'var(--ao-obsidian)',border:s.mealBuff===m.id?'1px solid var(--ao-gold)':'1px solid var(--ao-gold-line)'}}><b style={{display:'block',color:'var(--ao-parchment)'}}>{m.name} · {m.price} 烬魂</b><small style={{color:'var(--ao-muted)'}}>{m.summary}</small></button>)}</div><button className="primary" onClick={()=>{runtime.route();runtime.toast('余火温热，圣露已补满。');}}>歇息后起身</button><button onClick={()=>runtime.openPanel('lore')}>听一听城里的故事</button></div>;
 }
 if(id==='board'){
  const bounties=c.bountyStatus();
  return <div className="quest-list"><p className="muted">{c.currentTown().guild} · 失物、归途与未了的承诺。支线亦可直接在此交付。</p><NightMemorial state={s}/><section style={{padding:'8px 10px',marginBottom:8,borderRadius:4,background:'var(--ao-obsidian)',border:'1px solid var(--ao-gold-line)'}}><h3 style={{margin:'0 0 6px',fontSize:14,color:'var(--ao-gold)'}}>今日悬赏（每日刷新）</h3><div style={{display:'grid',gap:6}}>{bounties.map(({def,count,claimed})=>{const done=count>=def.goal;return <div key={def.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,fontSize:12}}><span><b>{def.title}</b>（{Math.min(count,def.goal)}/{def.goal}）<br/><small style={{color:'var(--ao-muted)'}}>{def.runes} 烬魂 · {def.xp} 经验 · 炉铁×{def.iron}{def.dust?` 铭尘×${def.dust}`:''}{def.cores?` 核心×${def.cores}`:''}</small></span><button type="button" className={done&&!claimed?'primary small':'small'} disabled={!done||claimed} onClick={()=>runtime.act(()=>c.claimBounty(def.id),'已领取悬赏报酬！')}>{claimed?'已领取':done?'领取':'进行中'}</button></div>;})}</div></section>{qs.map(q=><QuestCard key={q.id} id={q.id} host="board" view={view}/>)}{!qs.length&&<p>暂时没有新的委托。先听听驻地负责人的消息。</p>}</div>;
 }
 if(id==='xiaohe'){
  const home=c.seventhLampHome(),worn=s.gear?.equipped?.charm===XIAOHE_CHARM_ID;
  const greeting=xiaoheReply(c)||(worn?'你真的戴着我编的「暖灯护符」呀！在守火庭待着好安心——你要去缠根庭院时，一定记得先找索恩大叔磨磨兵器哦！':'呼……回到守火庭终于暖和起来了！谢谢你把我从铁笼里救出来，第七盏窗灯就拜托你了！');
  const sel=topic?.greeting===greeting?XIAOHE_TOPICS.findIndex(t=>t.title===topic.title):-1;
  const xiaoheStory=!view.training?npcStorySceneFor('xiaohe',s):null;
  return <div className="dialogue-layout" data-dialogue-npc="xiaohe">
   <aside>
    <div className="dialogue-head">
     <DialoguePortrait key="xiaohe" id="xiaohe" name="小禾"/>
     <div className="dialogue-id"><span className="eyebrow">守火庭 · 巡夜灯童</span><h2>小禾</h2></div>
    </div>
    {liveReaction&&sel<0&&<span className="eyebrow" data-telemetry-reaction={liveReaction.id} style={{color:'#f6cf7f',marginBottom:4,display:'block'}}>✦ 战后回响 · {liveReaction.eyebrow}</span>}
    <p className="spoken">“{sel>=0?XIAOHE_TOPICS[sel].text:(reactionText??greeting)}”</p>
    <div className="topic-list">{XIAOHE_TOPICS.map((t,i)=><button key={t.title} className={sel===i?'selected':''} onClick={()=>setTopic(sel===i?null:{title:t.title,greeting})}>{t.title}</button>)}</div>
    {xiaoheStory&&<div className="npc-services">
     <button type="button" className="primary" data-open-story-stage={xiaoheStory.id}
      style={{background:'linear-gradient(135deg,#b58336,#7c5119)',borderColor:'#f0ca7d',color:'#fff7e1',boxShadow:'0 0 14px rgba(245,188,88,.28)'}}
      onClick={()=>{runtime.closePanel();runtime.openStoryStage(xiaoheStory);}}>✦ {xiaoheStory.id.startsWith('bond_')?xiaoheStory.title:'开启剧场对谈'}</button>
    </div>}
    <AffinityCard id="xiaohe" view={view}/>
   </aside>
   <section className="dialogue-quests">
    <article className="xiaohe-status-card">
     <span className="eyebrow">窗灯记事</span>
     <h3>{home?'七盏窗灯已全部点亮':'小禾平安归来 · 第七盏待寻'}</h3>
     <p>{home?'树洞里的白布已经带着第七盏窗灯回家了。小禾每晚都会守在璃灯身旁替远行的人留一束光。':'虽然小禾已经被救回守火庭，但第七盏窗灯与赫尔的根誓仍在缠根庭院深处。走炭窑下门，护送窗灯后击败赫尔，就能重新点亮它。'}</p>
     <div className="xiaohe-badges">
      {s.gear?.items.some(it=>it.id===XIAOHE_CHARM_ID)&&<span data-active={worn||undefined}>{worn?'✦ 已佩戴暖灯护符':'◇ 暖灯护符已入行囊'}</span>}
      <span data-active={home||undefined}>{home?'✦ 第七盏窗灯已亮':'◇ 缠根庭院待探'}</span>
     </div>
     <div className="npc-services">
      {c.canEnter('rootcourt')&&<button type="button" className="primary" onClick={()=>runtime.openMap('rootcourt')}>查看远征 · 缠根庭院</button>}
      <button type="button" onClick={()=>runtime.openPanel('gear')}>前往契印锻造工坊</button>
     </div>
    </article>
   </section>
  </div>;
 }
 if(!n)return null;
 const local=districtDesk(s.town,id);
 const scout=scoutTopic(c,id);
 const stories=local?.topics??n.dialogue?.topics.filter(t=>!t.requiresBoss||s.defeated.includes(t.requiresBoss))??[];
 const visitor=homeGuests(s).find(g=>g.desk===id);
 const nightWord=!view.training&&!runtime.isVaultSession&&nightWitness(s,id);
 const topics=[...(nightWord?[{title:nightWord.returned?nightWord.story.relic:nightWord.story.title,text:nightWord.clue}]:[]),...(visitor?[{title:'跟我们回来的人',text:visitor.answer}]:[]),...stories,...(scout?[scout]:[]),...surveyTopics(c,id)];
 const chosen=s.flags['choice_'+id],reply=n.branches?.find(b=>b.id===chosen);
 const {greeting:chapterLine,destination}=c.chapterDialogue(id);
 const axle=id==='smith'&&s.town==='frostwatch'?c.missionStatus('gate_axle'):null;
 const axleLine=axle==='ready'?'这一对没裂，把领料簿也翻开吧。新轴交给我，村里的人已经在外头等了。'
  :axle==='complete'?'下山门试过三回，谁从里面都能推了。索恩那张图我记得，下次换我给他寄东西。':null;
 const profLine=!local&&!chapterLine&&(id==='keeper'||id==='mentor')&&s.profession?PROFESSION_GREETINGS[id][s.profession]:undefined;
 const rescuedKeeperLine=id==='keeper'&&s.flags.prologueRescued===true&&!c.seventhLampHome()&&c.missionStatus('q1')==='active'
  ?'谢谢你把小禾平安带回守火庭，她终于肯捧着热茶喘口气了。只是第七盏窗灯还留在缠根庭院深处——炭窑下边那条路，顺着她系下的白布去看看吧。':undefined;
 const greeting=rescuedKeeperLine||chapterLine||axleLine||visitor?.call||profLine||local?.greeting||n.classDialogues?.[s.classId]?.greeting||n.dialogue.greeting;
 const selected=topic?.greeting===greeting?topics.findIndex(t=>t.title===topic.title):-1;
 const main=c.nextMainQuest();
 if(main)qs.sort((a,b)=>Number(b.id===main.id)-Number(a.id===main.id));
 const forge=id==='smith'?forgeSpecialties[s.town]:undefined;
 const vista=s.town==='sanctuary'?'bg-sanctuary-hd':'world/town-'+s.town+'-stage';
 const reports=!view.training&&chronicles.filter(v=>v.town===s.town&&content.quests[v.mission].host===id&&s.clears[v.parent]);
 const trail=reports&&reports.find(v=>c.canEnter(v.id)&&!s.clears[v.id]);
 const last=reports&&reports.filter(v=>s.clears[v.id]).at(-1);
 const raid=!view.training&&nightHunts.find(h=>h.town===s.town&&content.quests[h.mission].host===id&&c.canEnter(h.id)&&!s.clears[h.id]);
 const rawStoryScene=!view.training?npcStorySceneFor(id,s):null;
 const storyScene=rawStoryScene&&(!local||rawStoryScene.id.startsWith('town_act'))?rawStoryScene:null;
 const hasOrders=workOrders(s,id).length>0;
 const hasPeripheral=!!(hasOrders||nightWord||trail||last||raid);
 const activeDeskTab=hasPeripheral?deskTab:'story';
 const liveBranches=!local&&!chosen?n.branches?.filter(b=>(!b.requiresBoss||s.defeated.includes(b.requiresBoss))&&(!b.flag||!DEAD_LEGACY_BRANCH_FLAGS.includes(b.flag)))??[]:[];
 const visiting=!qs.length&&!local&&!forge;
 const conversation=<>
   <div className="topic-list">{topics.map((t,i)=><button key={t.title} data-scout-topic={t===scout?'':undefined} className={selected===i?'selected':''} onClick={()=>setTopic(selected===i?null:{title:t.title,greeting})}>{t.title}</button>)}</div>
   {id==='scribe'&&s.town==='greyharbor'&&view.focused&&view.panels.at(-1)?.kind==='dialogue'&&<BellLesson/>}
   <div className="npc-services">
    {storyScene&&<button type="button" className="primary" data-open-story-stage={storyScene.id}
     style={{background:'linear-gradient(135deg,#b58336,#7c5119)',borderColor:'#f0ca7d',color:'#fff7e1',boxShadow:'0 0 14px rgba(245,188,88,.28)'}}
     onClick={()=>{runtime.closePanel();runtime.openStoryStage(storyScene);}}>✦ {storyScene.id.startsWith('bond_')||storyScene.id==='town_act5_spark_upgrade'?storyScene.title:'开启剧场对谈'}</button>}
    <PassageAtDesk s={s} host={id}/>
    {destination&&<button className="primary" data-chapter-travel={destination.id} onClick={()=>runtime.followChapter(destination.id)}>前往{content.towns[destination.town].name} · 找{townResidentName(destination.town,destination.host)}</button>}
    {n.shop&&<button onClick={()=>runtime.openPanel('shop',id)}>{id==='smith'?'锻造与装备':'交易'}</button>}
    {id==='smith'&&<button className="primary" onClick={()=>runtime.openPanel('gear')}>打开契印锻造工坊</button>}
    {id==='mentor'&&<><button onClick={()=>runtime.openPanel('skills')}>研习传承</button><button onClick={()=>runtime.openPanel('classes')}>余火誓团 · 换人和援护</button><button onClick={()=>runtime.startTraining(s.classId,false,s.profession)}>独立演武场</button></>}
    {id==='keeper'&&<button onClick={()=>runtime.openPanel('lore')}>无王之书</button>}
    {id==='keeper'&&c.missionStatus('q6')==='complete'&&<button className="primary" onClick={()=>runtime.openPanel('ending')}>{s.ending?'回看结局':'走向环心'}</button>}
    {id==='wanderer'&&<button disabled={!!s.claims.names||!n.sideQuest?.requires.every(v=>s.defeated.includes(v))} onClick={()=>runtime.act(()=>c.claimNames(),'那些名字被留在了册页上。')}>交还寻名册</button>}
   </div>
   <AffinityCard id={id} view={view}/>
 </>;
 return <div className="dialogue-layout" data-visiting={visiting||undefined} style={{'--homeland':'url("/assets/'+vista+'.webp")'} as CSSProperties}>
  <aside>
   <div className="dialogue-head">
    <DialoguePortrait key={id+':'+(local?.portrait??'')} id={id} name={local?.name??n.name} localPortrait={local?.portrait}/>
    <div className="dialogue-id"><span className="eyebrow">{local?.tag??n.title}</span><h2>{local?.name??n.name}</h2></div>
   </div>
   {liveReaction&&selected<0&&<span className="eyebrow" data-telemetry-reaction={liveReaction.id} style={{color:'#f6cf7f',marginBottom:4,display:'block'}}>✦ 战后回响 · {liveReaction.eyebrow}</span>}
   <p className="spoken">“{selected>=0?topics[selected]?.text:(reactionText??greeting)}”</p>
   {!local&&reply&&<p className="reply">{reply.response}</p>}
   {!visiting&&conversation}
  </aside>
  <section className="dialogue-quests" data-resident-town={local||forge?s.town:undefined}
    style={local||forge?{'--vista':'url("/assets/'+vista+'.webp")'} as CSSProperties:undefined}>
   {hasPeripheral&&<nav className="filter-tabs" role="tablist" aria-label="对谈与卷宗分页" style={{marginBottom:10}}>
    <button type="button" role="tab" data-dialogue-tab="story" className={activeDeskTab==='story'?'selected':''} aria-selected={activeDeskTab==='story'} onClick={()=>setDeskTab('story')}>主线与心结</button>
    <button type="button" role="tab" data-dialogue-tab="bounties" className={activeDeskTab==='bounties'?'selected':''} aria-selected={activeDeskTab==='bounties'} onClick={()=>setDeskTab('bounties')}>赏金卷宗</button>
   </nav>}
   {activeDeskTab==='story'?<>
    {visiting&&conversation}
    <HandOff s={s} host={id}/>
    {local?.service&&<DistrictServicePanel desk={local}/>}
    {forge&&<article className="town-resident-feature" data-forge-specialty={forge.kind}>
     {!local?.service&&<img src={local?.portrait??'assets/npcbody-smith.png'} alt=""/>}
     <div><h3>{forge.name}</h3><p>{forge.detail}</p><small style={{color:'#fde68a'}}>{forge.perk}</small></div>
    </article>}
    {local&&!forge&&!local.service&&<figure className="town-resident-portrait"><img src={local.portrait} alt=""/><figcaption>{c.currentTown().name} · {local.tag}</figcaption></figure>}
    {id==='keeper'&&<RootImprintChoice/>}
    {qs.map(q=><QuestCard key={q.id} id={q.id} host={id} view={view}/>)}
    {!view.training&&<TownKeepsake key={id} npc={id}/>}
    {liveBranches.map(b=><button className="story-choice" key={b.id} onClick={()=>runtime.act(()=>c.replyToNPC(id,b.id))}>{b.label}</button>)}
   </>:<>
    <ResidentOrders s={s} desk={id}/>
    {nightWord&&<article className="campaign-word" data-night-witness={nightWord.lord.army}>
     <span className="eyebrow">{armies[nightWord.lord.army].name} · {nightWord.returned?'战后见证':nightWord.seats+' / 8'}</span>
     <h3>{nightWord.story.title}</h3><p>{nightWord.clue}</p>
     {!nightWord.returned&&(!raid||raid.id!==nightWord.lord.id)&&c.canEnter(nightWord.lord.id)&&
       <button onClick={()=>runtime.openMap(nightWord.lord.id)}>追到{nightWord.lord.name} →</button>}
    </article>}
    {(trail||last||raid)&&<article className="campaign-word">
     <span className="eyebrow">{c.currentTown().name} · 夜巡回报</span>
     {last&&<p>{last.outcome}</p>}
     {trail&&<><h3>{trail.name}</h3><p>{trail.hook}</p><button type="button" onClick={()=>runtime.openMap(trail.id)}>查看续章 · {trail.name}</button></>}
     {raid&&<button type="button" onClick={()=>runtime.openMap(raid.id)}>追查{armies[raid.army].name} · {raid.captain}</button>}
    </article>}
   </>}
  </section>
 </div>;
}
function Journal({view}:{view:UiState}){return <div className="quest-list journal-list"><DistrictJournal s={view.campaign!}/><PassageJournal s={view.campaign!}/>{Object.values(content.quests).map(q=><QuestCard key={q.id} id={q.id} view={view}/>)}</div>;}
function Shop({id,view}:{id:string;view:UiState}){
 const c=runtime.campaign!,s=view.campaign!,npc=content.npcs[id],specialty=forgeSpecialties[s.town];
 return <div className="shop-content"><div className="shop-heading"><p>{districtDesk(s.town,id)?.name??npc?.name} · <strong>{num(s.runes)} 烬魂</strong></p><span>余铁碎片 {s.inventory.forge_shard||0}</span></div>{id==='smith'&&<><h3>温锻与养护 <small style={{color:'#fde68a',fontWeight:400}}>· {specialty?.perk}</small></h3><div style={{marginBottom:8}}><button type="button" className="small" disabled={(s.inventory.forge_shard||0)<1} onClick={()=>runtime.act(()=>c.exchangeForgeShard(),'已兑换 余烬核心 ×2 · 铭尘 ×6')}>余铁碎片兑换核心（1 余铁 → 2 核心 + 6 铭尘）</button></div><div className="forge-grid">{(['weapon','armor','flask'] as ForgeKind[]).map(k=><article key={k} data-local-forge={specialty?.kind===k||undefined}><h4>{{weapon:'武器温锻',armor:'护甲加固',flask:'圣露调和'}[k]} +{s.forge[k]}</h4>{specialty?.kind===k&&<small>{specialty.name}</small>}<p>{{weapon:'提升当前职业武器的攻击力。',armor:'提升共享护甲的防御。',flask:'提升每次饮用的恢复量。'}[k]}</p><button disabled={s.runes<c.forgeCost(k)} data-upgrade={k} onClick={()=>runtime.act(()=>c.upgrade(k),'锻造完成。')}>{c.forgeCost(k)} 烬魂</button></article>)}</div><h3>有来处的装备</h3><div className="recipe-list">{Object.values(content.recipes).map(r=><article key={r.id}><div><h4>{r.title}</h4><p>{r.description}</p><small>{r.shards} 余铁 · {r.runes} 烬魂 · 击败 {content.bosses[r.requiresBoss]?.name}</small></div><button disabled={!!s.claims['craft:'+r.id]||!!s.inventory[r.output]||!s.defeated.includes(r.requiresBoss)||(s.inventory.forge_shard||0)<r.shards||s.runes<r.runes} onClick={()=>runtime.act(()=>c.craft(r.id),'署名装备已收入五部位行囊。')}>{s.claims['craft:'+r.id]?'已制成':s.inventory[r.output]?'已持有':'锻造'}</button>{s.gear?.items.some(it=>it.storyId===r.output)&&<button type="button" className="text-button" data-locate-crafted={r.output} onClick={()=>runtime.openPanel('gear',r.output)}>查看装备</button>}</article>)}</div></>}<h3>货架</h3><div className="shop-items">{npc?.shop?.map(key=>{const it=content.items[key],price=c.price(key,id),locked=!!it.requiresBoss&&!s.defeated.includes(it.requiresBoss),owned=!!it.relic&&!!s.inventory[key];return <article key={key}><div><h4>{it.name}</h4><p>{it.description}</p><small>{locked?'需要击败 '+content.bosses[it.requiresBoss!]?.name:'已持有 '+(s.inventory[key]||0)}</small></div><button disabled={owned||locked||s.runes<price||it.effect==='flask'&&s.maxFlasks>=7} data-buy={key} onClick={()=>runtime.act(()=>c.buy(key,id),'购入 '+it.name)}>{owned?'已购入':price+' 烬魂'}</button>{owned&&<button type="button" className="text-button" data-locate-purchased={key} onClick={()=>runtime.openPanel('gear',key)}>查看装备</button>}</article>;})}</div>{id==='merchant'&&<><h3>本城特产补给</h3><div className="shop-items">{REGIONAL_PACKS.filter(p=>p.town===s.town).map(p=><article key={p.id}><div><h4>{p.name}</h4><p>{p.detail}</p></div><button disabled={s.runes<p.price} onClick={()=>runtime.act(()=>c.buyRegionalPack(p.id),'购入 '+p.name)}>{p.price} 烬魂</button></article>)}</div></>}<button className="text-button" onClick={()=>runtime.openPanel('inventory')}>整理装备与出售物品</button></div>;
}
function Ending({view}:{view:UiState}){
 const c=runtime.campaign!,chosen=view.campaign?.ending;
 const [preview,setPreview]=useState<string|null>(null);
 return <div className="ending-content">{chosen?
  <><span className="eyebrow">{content.endings[chosen].subtitle}</span><h2>{content.endings[chosen].title}</h2>
   {c.epilogue().map((t,i)=><p key={i}>{t}</p>)}</>:
  <EndingChoice preview={preview} onPreview={setPreview}
   onConfirm={id=>runtime.act(()=>c.chooseEnding(id))}/>}
 </div>;
}
function Route({view}:{view:UiState}){
 const c=runtime.campaign!,d=c.currentDungeon(),run=view.campaign?.run;if(!d||!run)return <p>城镇中可按 Tab 选择远征。</p>;
 return <div className="route-content"><h2>{d.name}</h2><p>{d.hook}</p><div className="room-route">{d.rooms.map(r=><article key={r.key} className={r.key===run.room?'selected':run.visited.includes(r.key)?'visited':''}><span>{r.key===run.room?'当前位置':run.visited.includes(r.key)?'已到访':r.optional?'可选支路':'未到访'}</span><h3>{r.name}</h3><p>{r.chief?'执誓者据守':r.feature}</p><small>{r.exits.length?'通往 '+r.exits.map(k=>d.rooms.find(v=>v.key===k)?.name).join(' / '):'远征终点'}</small></article>)}</div><p className="muted">清理敌人并完成房间目标后，走进亮起的门自动前进。岔路由你选择，靠近出口也可按 E。</p></div>;
}
function IceChargeHelp({view}:{view:UiState}){
 const s=view.campaign;
 if(!s||s.classId!=='swordsman'||view.training)return null;
 const preparing=view.scene==='Town'&&s.route==='town'&&s.town==='frostwatch'&&s.quests.q3==='complete';
 const facingBoar=view.scene==='Dungeon'&&s.route==='dungeon'&&view.combat?.enemies.some(e=>e.definitionId==='icecharger'&&!e.dead);
 if(!preparing&&!facingBoar)return null;
 return <section className="journey-lessons" data-encounter-help="ice-charge-riposte" aria-label="裂冰奔兽：剑士反击">
  <h3>裂冰奔兽 · 招架反击 <small>剑士应对</small></h3>
  <p>面对裂冰奔兽，用 {keyboardLabel('parry',runtime.input)} 架住冲锋。先站到能碰到它的位置，招架成功后及时按 {keyboardLabel('light',runtime.input)} 反击。</p>
 </section>;
}

function Help({view}:{view:UiState}){
 const key=(c:KeyboardControl)=>keyboardLabel(c,runtime.input),light=key('light'),jump=key('jump');
 const state=view.campaign,done=state?.tutorial||[],hero=state?.classId,job=state?.profession;
 const route=job?combatRouteGuide[job]:hero==='mage'?combatRouteGuide.mage:null;
 const loadout=route&&runtime.campaign?.getLoadout(runtime.openStudy);
 const routeKeys=route&&loadout?routeGuideKeys(route,loadout,runtime.input):[];
 const book=state?.books.mage,needle=!job&&hero==='mage'&&book?boundSkillKey(book,'rime_bolt',runtime.input):null;
 const spark=!job&&hero==='mage'&&book?boundSkillKey(book,'spark_chain',runtime.input):null;
 const swordKeys=[
  [light,'点按立即出刀；续按蓄力，松开出重斩或剑潮。第四刀可挑空'],
  ['双击 '+key('left')+' / '+key('right')+'，再按 '+light,'奔跑中的踏云穿'],
  ['空中按住 '+light,'坠星下劈'],
 ];
 const mageKeys=[
  [light,'点按火、冰、雷三连法弹；继续按住蓄光束，松手发射'],
  ...(needle?[[needle,'凝霜针 · 按实际纵深发射，命中留霜标']]:[]),
 ];
 const keys=[
  [[key('up'),key('left'),key('down'),key('right')].join(' '),'走位 · 上下只用于纵深'],
  ...(job?[[light,'点按发动职业普攻，方向控制站位']]:hero==='swordsman'?swordKeys:hero==='mage'?mageKeys:[]),
  ['鼠标右键','直接蓄力，不先出轻击'],
  [jump+' / '+key('dodge'),'跳跃 / 闪避'],
  [key('parry'),job?'防御 / 抢反击窗口':'剑士招架 / 法师折镜'],
  [skillControls.slice(0,4).map(key).join(' ')+' / '+key('slot4'),'普通技能 / 觉醒'],
  [[skillControls[9],...skillControls.slice(5,9)].map(key).join(' '),'常驻招式 · 招式书中可固定自由槽和前三格，末格为职业专属技'],
  [key('heal')+' / '+key('interact'),'饮用圣露 / 交互'],
  ['Tab / '+key('inventory')+' / '+key('skills')+' / Esc','地图 / 行囊 / 传承 / 暂停'],
 ];
 return <div className="help-content">
  <IceChargeHelp view={view}/>
  <div className="key-guide" data-class-controls={hero}>
   {keys.map(([key,text])=><div key={key}><kbd>{key}</kbd><span>{text}</span></div>)}
  </div>
  <div className="combat-advice">
   <h3>先打赢一拍</h3>
   <p>迎着命中瞬间按 {key('dodge')} 精准闪避。若上一招还在冷却，按亮起的原键可再放一次。照常消耗资源，原冷却继续计时。觉醒不参与。</p>
   {route&&<div data-route-guide={job??'mage'}>
    <p><strong>{route.title}：</strong>{route.summary}</p>
    {routeKeys.map(({key,label},i)=><p key={label+i} data-route-action={label}>{key?<kbd>{key}</kbd>:<span>未装配</span>} · {label}</p>)}
   </div>}
   {!job&&hero==='swordsman'&&<p>先走到够得着的距离并对齐脚下纵深，{light} 命中再接招。第四刀实际挑起后按 {jump} 追跳，点按 {light} 空连；按住 {light} 结束空连并下劈。</p>}
   {!job&&hero==='mage'&&needle&&spark&&<p>{needle} 凝霜针先留霜标，再接 {spark} 叩星电可跨更远一跳。普攻两次命中后接普通技能可回蓝并减速，不能替代霜标。</p>}
   <p>弓手已经放箭，就向上或向下换道，再上前。不要用同一套招式硬顶敌人的起手；首领仪式另有具体提示。</p>
  </div>
  <section className="journey-lessons">
   <h3>行路记录 <small>{content.tutorial.filter(t=>done.includes(t.id)).length} / {content.tutorial.length}</small></h3>
   <p>记录正式旅途中已经完成的操作；所有说明随时可以回看。</p>
   {content.tutorial.map(t=><article key={t.id} className={done.includes(t.id)?'done':''}><b>{done.includes(t.id)?'✓':'○'} {t.title}</b><p>{t.text}</p></article>)}
  </section>
 </div>;
}
