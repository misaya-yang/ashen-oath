import type {BossGraph,GraphBeat,GraphMove} from '../game/ai/BossMoveGraph';

/**
 * The chapter's weapon, not the hero's equipment, sets the price of a missed read.
 * In the final two chapters the native opener is a rapid combo. Its PER-HIT damage
 * used to be discounted again for the much slower, separately telegraphed chain.
 */
const duels:Record<string,{name:string;strike:number;chain:number;heavy:number;reach:number}>={
  rootwarden:{name:'拔桩 · 封烬',strike:25,chain:0,heavy:1,reach:320},
  bellsaint:{name:'断弦 · 封烬',strike:47,chain:27,heavy:1.14,reach:235},
  tidalwidow:{name:'离岸潮 · 封烬',strike:64,chain:36,heavy:1.31,reach:320},
  frostking:{name:'雪崩 · 封烬',strike:86,chain:46,heavy:1.45,reach:520},
  sunbeast:{name:'炉心爆 · 封烬',strike:109,chain:55,heavy:1.63,reach:350},
  ringless:{name:'断誓 · 封烬',strike:133,chain:65,heavy:1.78,reach:460},
};

// A pair of unguarded hits down the same lane leaves an echo at the
// second impact. These are fixed costs; gear or level cannot inflate them.
const echoes:Partial<Record<string,BossGraph['echo']>>={
  frostking:{name:'碎雪回震',damage:104,radius:103,delay:1.18,color:'#8eebff'},
  sunbeast:{name:'余焰复燃',damage:136,radius:92,delay:1.02,color:'#ff8c49'},
  ringless:{name:'昨日重临',damage:182,radius:114,delay:1.12,color:'#c799ff'},
};

function punish(id:string,profile:typeof duels[string]):GraphMove{
  const {name,strike,reach}=profile;
  const beat=(key:string,part:Partial<GraphBeat>):GraphBeat=>({
    id:key,attack:'melee',pose:'sweep',windup:.63,active:.16,recovery:.88,missRecovery:1.12,
    damage:strike,range:reach,depth:48,...part,
  });
  const fall=(key:string,radius:number,delay:number)=>beat(key,{
    attack:'slam',pose:'overhead',windup:delay,radius,targeted:true,range:720,
  });
  // First beat can be interrupted by a clean parry (gold) or sidestepped (red).
  // The next beat, when earned, must paint its OWN new tell and release point.
  const moves:Record<string,()=>GraphBeat[]>={
    rootwarden:()=>[
      {...fall('stake',85,.94),recovery:.34,missRecovery:undefined,next:[{to:'rip',when:'near'}]},
      beat('rip',{pose:'lift',range:159,windup:.61}),
    ],
    bellsaint:()=>[
      beat('toll',{attack:'ring',pose:'crown',radius:235,windup:.82,active:.55,recovery:.15,missRecovery:undefined,
        damage:Math.round(strike*.68),next:[{to:'sever',when:'near'}]}),
      beat('sever',{pose:'return',range:178,depth:38,windup:.57}),
    ],
    tidalwidow:()=>[
      beat('ebb',{attack:'charge',pose:'lunge',move:296,windup:.72,depth:40,active:.35,
        recovery:.19,missRecovery:undefined,damage:Math.round(strike*.61),next:[{to:'tide'}]}),
      beat('tide',{attack:'ring',pose:'crown',range:305,radius:305,windup:.69,active:.55}),
    ],
    frostking:()=>[
      beat('pin',{attack:'beam',pose:'brace',depth:81,windup:.86,recovery:.2,missRecovery:undefined,
        damage:Math.round(strike*.77),next:[{to:'shatter',when:'near'},{to:'drift'}]}),
      beat('shatter',{pose:'overhead',range:193,windup:.58}),
      fall('drift',90,.87),
    ],
    sunbeast:()=>[
      beat('pounce',{attack:'charge',pose:'lunge',move:325,windup:.59,depth:36,active:.34,
        recovery:.2,missRecovery:undefined,damage:Math.round(strike*.7),
        next:[{to:'maul',when:'near'},{to:'furnace'}]}),
      beat('maul',{pose:'return',range:182,windup:.55}),
      fall('furnace',90,.78),
    ],
    ringless:()=>[
      {...fall('silence',103,.86),damage:Math.round(strike*.7),recovery:.16,missRecovery:undefined,
        next:[{to:'draw',when:'near'},{to:'sever'}]},
      beat('draw',{pose:'snare',range:151,windup:.76,unparryable:true,footprint:'throw'}),
      beat('sever',{attack:'beam',pose:'brace',range:650,depth:72,windup:.69}),
    ],
  };
  const beats=moves[id]();
  return {id:id+'-breakline',name,starts:beats[0].id,phases:id==='rootwarden'?[2]:[1,2],
    window:[0,reach],beats,weight:1,earliest:3.8,cooldown:10,reacts:'dug-in'};
}

export function duelGraph(id:string,graph:BossGraph):BossGraph{
  const profile=duels[id];
  if(!profile)return graph;
  const moves=graph.moves.map(move=>{
    if(!profile.chain)return move;
    const chained=move.id===id+'-cadence'||move.id===id+'-reprise';
    const advance=move.id===id+'-advance'||move.id===id+'-pursuit';
    return {...move,beats:move.beats.map(beat=>{
      if(chained||advance){
        const end=chained&&!beat.next;
        return {...beat,damage:Math.round(profile.chain*(end?1.77:advance?1.16:1))};
      }
      // Don't multiply the native flurries, summons, floor ticks or rituals.
      if(['slam','beam','charge','ring','melee'].includes(beat.attack))
        return {...beat,damage:Math.round(beat.damage*profile.heavy)};
      return beat;
    })};
  });
  return {...graph,echo:echoes[id],openWithRite:true,moves:[...moves,punish(id,profile)]};
}
