import {RIVER_STOPS,riverRecord,riverHomecoming,riverRescueCleared} from '../domain/riverWatch';
import type {CampaignState} from '../domain/types';
import type {EpilogueCardDef} from './v7NarrativeCore';

export function riverEpilogue(state:CampaignState):EpilogueCardDef|undefined{
  if(!state.ending||!riverRecord(state,0))return;
  const last=riverHomecoming(state)?riverRecord(state,5):undefined;
  const meal=riverRecord(state,2)?.reply;
  const nextField=RIVER_STOPS.find((_,i)=>!riverRescueCleared(state,i));
  const shore=state.ending==='shared_dawn'?'长桌末端':state.ending==='break'?'火把照亮的岸边':'第一班守夜人中间';
  const bowl=meal==='answer'?'她掀开锅盖，葱油还香。':'那只刻着九字的碗给人捞了回来，里头盛着热汤。';
  return {id:'epilogue_sangjiu',portraitId:'sangjiu',name:'桑九',role:'灰港扳闸人',expression:last?'warm':'neutral',
    text:last?(last.reply==='answer'
      ? '两岸的换班绳上挂了两百枚铜筹。'+shore+'，桑九这回只管吃饭。'
      : '旧渡棚顺流而去。天刚亮，桑九就在'+shore+'招呼人量新木料。')+bowl
      :'灰港捎来一串湿淋淋的铜筹。末尾一枚还攥在谁的掌心里。手记夹着一张路条：去'+(nextField?.location??'环轴之下')+'，清场后敲渡铃。还有人等着你亲手接她上岸。'};
}
