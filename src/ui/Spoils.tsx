import {gearArt} from './armamentArt';
import {useState} from 'react';
import type {Campaign} from '../domain/Campaign';
import {equipGear,gearBonuses,gearName,gearPower,oathRelic,type GearItem} from '../domain/gear';
import {GEAR_RARITIES,GEAR_RARITY_CONFIG,GEAR_SETS} from '../data/gearConfig';
import {findUniqueEffect} from '../data/gearEffects';
import {forgeSouls} from '../data/forgeSouls';
import {hybridFor,hybridTitle} from '../shared/hybridSets';
import {runtime} from '../game/Runtime';
import {SheetDelta} from './EquipmentDelta';
import {previewRelic} from './progressionGuide';
import './spoils.css';

export function Spoils({campaign,items}:{campaign:Campaign;items:GearItem[]}){
 const [selection,select]=useState<string>();
 const [swaps,setSwaps]=useState<Partial<Record<string,()=>boolean>>>({});
 const gear=campaign.state.gear;
 if(!gear||!items.length)return null;
 const score=(piece:GearItem)=>gearPower(piece,campaign.state.classId==='mage');
 const delve=campaign.state.run?.delve,quarry=delve?.mode==='dungeon'?delve.hunt?.set:undefined;
 const sought=(piece:GearItem)=>quarry&&piece.setId===quarry?1:0;
 const sorted=[...items].sort((a,b)=>sought(b)-sought(a)||GEAR_RARITIES.indexOf(b.rarity)-GEAR_RARITIES.indexOf(a.rarity)||score(b)-score(a));
 const item=sorted.find(piece=>piece.id===selection)??sorted[0];
 const equipped=gear.items.find(piece=>piece.id===gear.equipped[item.slot]);
 const worn=equipped===item,undo=swaps[item.id];
 const rarity=GEAR_RARITY_CONFIG[item.rarity],unique=findUniqueEffect(item.uniqueEffectId);
 const current=gearBonuses(gear,campaign.state.classId),preview=gearBonuses(equipGear(gear,item.id)??gear,campaign.state.classId);
 const from=hybridFor(current.counts),to=hybridFor(preview.counts);
 const changesPair=from?.lead!==to?.lead||from?.echo!==to?.echo;
 const impact=worn?null:previewRelic(campaign.state,item);
 const set=item.setId,oldSet=equipped?.setId;
 const losesSet=oldSet&&oldSet!==set&&[2,4].includes(current.counts[oldSet]);
 const gainsSet=set&&oldSet!==set&&[2,4].includes(preview.counts[set]);
 function change(){
   if(worn){if(!undo?.())return;}
   else{
     const revert=campaign.wearSpoil(item.id);
     if(!revert)return;
     setSwaps(prev=>({...prev,[item.id]:revert}));
   }
   runtime.resultChime?.('reward');
 }
 return <section className="spoils" aria-label="本趟遗物">
  <div className="spoils-strip" role="group" aria-label="选择遗物比较">
   {sorted.map((piece,index)=>{
     const quality=GEAR_RARITY_CONFIG[piece.rarity];
     return <button type="button" key={piece.id} aria-pressed={piece===item}
       aria-label={quality.label+' '+gearName(piece,campaign.state.profession??campaign.state.classId)+' · 战力 '+score(piece)}
       style={{color:quality.color}} data-spoil={index} onClick={()=>select(piece.id)}>
       <img width="34" height="34" alt="" src={gearArt(piece.slot,campaign.state.profession??campaign.state.classId)}/>
       {gear.equipped[piece.slot]===piece.id&&<span>✓</span>}
     </button>;
   })}
  </div>
  <div className="spoil-info" aria-live="polite">
   <div><b style={{color:rarity.color}}>{gearName(item,campaign.state.profession??campaign.state.classId)}</b> <small>{rarity.label} · 战力 {score(item)}</small></div>
   <button type="button" className="small" data-wear-drop disabled={worn&&!undo} onClick={change}>
    {worn?undo?'撤销穿戴':'已穿戴':equipped?'换上':'穿戴'}
   </button>
   <p>{worn?'已穿戴，下一趟生效':<>{equipped?'替换 '+gearName(equipped,campaign.state.profession??campaign.state.classId)+'　':'空位　'}{impact?<SheetDelta {...impact}/>:null}</>}</p>
   {unique&&<p>{unique.name} · {unique.summary}</p>}
   {gainsSet&&<p>激活{GEAR_SETS[set].name} {preview.counts[set]} 件套</p>}
   {losesSet&&<p className="spoil-loss">失去{GEAR_SETS[oldSet].name} {current.counts[oldSet]} 件套加成</p>}
   {changesPair&&from&&<p className="spoil-loss">失去合契 · {hybridTitle(from)}</p>}
   {changesPair&&to&&<p>激活合契 · {hybridTitle(to)}</p>}
   {!worn&&equipped?.forgeSoul&&gear.soulId===equipped.id&&<p className="spoil-loss">主魂休眠 · {forgeSouls[equipped.forgeSoul].name}</p>}
   {!worn&&equipped&&oathRelic(gear)===equipped&&<p className="spoil-loss">原契铭将休眠</p>}
   {!worn&&equipped?.uniqueEffectId&&equipped.uniqueEffectId!==item.uniqueEffectId&&<p className="spoil-loss">卸下特效 · {findUniqueEffect(equipped.uniqueEffectId)?.name}</p>}
  </div>
 </section>;
}
