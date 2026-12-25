import type {Crossing} from '../data/crossings';
import {content,type RoomDefinition} from '../data/content';
import type {Expedition} from './types';
import type {EnemySpawn} from '../shared/types';

// The contract belongs to the room's authored first wave. Summons, reserves
// and fleeing extras cannot complete or invalidate its kill order.
function hunt(site:Crossing,run:Expedition,room:RoomDefinition){
  const entry=room.key===site.rooms[0].key;
  if(!run.events.forgeHunt||run.difficulty==='explore'||(!entry&&room.key!=='risk'&&room.key!=='road'))return;
  const wave=room.foes.flatMap((foe,index)=>foe.pack===0?[{id:room.key+'/mob'+index,foe}]:[]);
  if(wave.length<2)return;
  const eligible=wave.filter(({foe})=>{
    const d=content.enemies[foe.type];
    return !d.reinforcement&&!d.moves.some(m=>m.detonation);
  });
  if(!eligible.length)return;
  const seed=Number(run.id.slice(4))||0;
  const target=eligible[(seed+site.chapter+(entry?0:1))%eligible.length];
  const order: 'first'|'last'=entry===!!run.events.firstMark?'first':'last';
  return {id:target.id,order,wave};
}

export function markHunt(site:Crossing,run:Expedition,room:RoomDefinition,list:EnemySpawn[]){
  const call=hunt(site,run,room);
  if(!call)return;
  const marked=list.find(e=>e.id===call.id);
  if(!marked)return;
  const body=marked.definition;
  // Reaching the jailer early stops his chain. Leaving a standard-bearer
  // alive forces us to draw the others out of her guard radius.
  marked.definition={...body,elite:true,tier:'elite',forgeOrder:call.order,
    affixes:call.order==='first'?['snare_chain','cinder_martyr']:['aegis_aura','rebound_shell']};
}

export function huntOutcome(site:Crossing,run:Expedition,room:RoomDefinition){
  const call=hunt(site,run,room);
  if(!call)return;
  const kills=(run.slain[room.key]??[]).filter(id=>call.wave.some(x=>x.id===id));
  if(!kills.length)return call.order;
  if(call.order==='first')return kills[0]===call.id?'won':'lost';
  if(!kills.includes(call.id))return 'last';
  return kills.length===call.wave.length&&kills.at(-1)===call.id?'won':'lost';
}

export function huntWins(site:Crossing,run:Expedition){
  const path=run.events.frontierRisk?'risk':'road';
  return site.rooms.filter(room=>(room===site.rooms[0]||room.key===path)&&huntOutcome(site,run,room)==='won').length;
}
