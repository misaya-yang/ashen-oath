import {useState} from 'react';
import {districtDesk} from '../data/districtDesks';
import {content} from '../data/content';
import {keepsakeDesk,keepsakeReturn} from '../domain/townKeepsakes';
import type {CampaignState,RunResult} from '../domain/types';
import {runtime} from '../game/Runtime';
import './town-keepsake.css';

const names=(id:string)=>districtDesk(runtime.campaign?.state.town??'',id)?.name??content.npcs[id]?.name??id;
const shortName=(id:string)=>names(id).split('·').at(-1);
const item=(id:string)=>content.items[id].name;
const useFor:Readonly<Record<string,string>>={ember_vial:'清房后使用，恢复 45% 最大生命',stamina_leaf:'清房后使用，回满气力',rune_shard:'使用后获 500 烬魂',forge_shard:'可用于署名装备锻造'};
export function KeepsakeReturnHint({state,result}:{state:CampaignState;result:RunResult}){
  const e=keepsakeReturn(state,result);if(!e)return null;
  return <p className="keepsake-return" data-keepsake-return={e.town}><b>返城捎件事</b> {item(e.material)}带回来了。找{e.desks.map(d=>shortName(d.npc)).join('或')}，{e.desks.length===1?'可换补给，也可先留着。':'可以任选一人换补给。'}</p>;
}
export function TownKeepsake({npc}:{npc:string}){
  const [pending,setPending]=useState(false),c=runtime.campaign;
  if(!c)return null;
  const d=keepsakeDesk(c.state,npc);if(!d)return null;
  const {e,offer,other,stock}=d,material=item(e.material),reward=item(offer.reward);
  if(d.settled!==undefined){
    const known=e.desks.find(o=>o.npc===d.settled);if(!known)return null;
    return <article className="keepsake-desk is-closed" data-keepsake-settled={known.npc}>
      <small>已托付 · {shortName(known.npc)}</small><h3>{material}的去处</h3><p>“{known.npc===npc?offer.thanks:offer.elsewhere}”</p>
    </article>;
  }
  if(!stock)return <details className="keepsake-desk empty"><summary>捎件事 · {material}</summary><p>“{offer.invite}”</p><p>去{e.source}，击败前两名守敌即可拾取。带一枚回城再作决定，不用另接委托。</p></details>;
  const choose=()=>{
    const v=runtime.getSnapshot(),panel=v.panels.at(-1);
    if(!v.focused||v.message||v.screen!=='play'||v.scene!=='Town'||v.training||panel?.kind!=='dialogue'||panel.subject!==npc)return;
    runtime.act(()=>c.claimTownKeepsake(npc),'已将'+material+'交给'+shortName(npc)+'，获得'+reward+' ×'+offer.count+'。');
    setPending(false);
  };
  return <article className="keepsake-desk" aria-label={material+'托付'} data-keepsake={e.town}>
    <small>回城托付 · 每城一次</small><h3>{offer.purpose}</h3><p>“{offer.invite}”</p>
    <div className="keepsake-swap"><span>{material} ×1<small>现有 {stock}</small></span><i aria-hidden="true">→</i><span>{reward} ×{offer.count}<small>{useFor[offer.reward]}</small></span></div>
    <p className="keepsake-alternative">另一条路：找{names(other.npc)}{other.purpose}，可得{item(other.reward)} ×{other.count}。两人只能选一位。</p>
    {!d.space?<p role="status">行囊放不下整份{reward}。先腾出位置再来，不会扣走{material}。</p>
     :pending?<div className="keepsake-actions"><button type="button" className="primary small" data-keepsake-confirm={npc} onClick={choose}>确认托付给{shortName(npc)}</button>
       <button type="button" className="small" onClick={()=>setPending(false)}>再想想</button></div>
     :<button type="button" className="small" data-keepsake-offer={npc} onClick={()=>setPending(true)}>把{material}留给{shortName(npc)}</button>}
  </article>;
}
