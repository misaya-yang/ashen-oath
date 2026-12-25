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

// A challenge counter starts only on the next legal turn after two catches
// or two missed cuts. No poise protection: a riposte can still break it.
function reversal(id:string,strike:number):GraphMove{
  const hit=(id:string,attack:GraphBeat['attack'],pose:GraphBeat['pose'],windup:number,
    scale:number,props:Partial<GraphBeat>):GraphBeat=>({
      id,attack,pose,windup,active:.17,recovery:.87,missRecovery:1.16,range:188,
      damage:Math.round(strike*scale),depth:43,...props,
    });
  const link=(to:string)=>({recovery:.15,missRecovery:undefined,next:[{to}]});
  const sequence=(name:string,counterHint:string,reach:number,...beats:GraphBeat[]):GraphMove=>({
    id:id+'-reversal',name,counterHint,phases:[1,2],window:[0,reach],starts:beats[0].id,
    beats,reacts:'clash',cooldown:8.5,weight:1,
  });
  switch(id){
    case 'rootwarden':return sequence('伏根逐影','三道根刺 · 不要走回旧脚印',495,
      hit('root','slam','root-cast',.8,.54,{radius:69,active:.79,range:495,footprint:'tracking-cracks'}));
    case 'bellsaint':return sequence('钝钟晚鸣','先撤出镰下 · 钟响时起跳',187,
      hit('snag','melee','snare',.74,.65,{unparryable:true,footprint:'throw',...link('chime')}),
      hit('chime','ring','crown',.76,.87,{radius:355,range:355,active:.55}));
    case 'tidalwidow':return sequence('潜流倒卷','换线避开潜流 · 回潮时迎击',356,
      hit('undertow','charge','lunge',.76,.81,{move:324,range:356,active:.35,unparryable:true,...link('return')}),
      hit('return','charge','return',.57,.92,{move:320,range:355,active:.36,wallRecovery:1.38}));
    case 'frostking':return sequence('薄冰下的列枪','薄冰碎两次 · 再纵移避枪阵',515,
      hit('fracture','slam','overhead',.85,.71,{radius:94,targeted:true,range:515,afterimage:'fracture',...link('pikes')}),
      hit('pikes','beam','brace',.63,.96,{range:630,depth:82}));
    case 'sunbeast':return sequence('熔炉长驱','诱它撞墙熄火 · 纵移避开火路',445,
      hit('rush','charge','lunge',.78,1.24,{move:509,range:445,active:.48,depth:53,wallRecovery:1.64,unparryable:true,afterimage:'wake'}));
    default:return sequence('割裂旧誓','穿过环隙 · 横移避开脚下断誓线',340,
      hit('crown','ring','crown',.75,.74,{radius:357,range:357,active:.68,footprint:'crown-gaps',
        afterimage:'split',recovery:.13,missRecovery:undefined,next:[{to:'answer',when:'near'},{to:'verdict'}]}),
      hit('answer','melee','return',.49,.88,{range:191}),
      hit('verdict','slam','overhead',.74,1.02,{range:740,radius:109,targeted:true}));
  }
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
  return {...graph,echo:echoes[id],openWithRite:true,moves:[...moves,punish(id,profile),reversal(id,profile.strike)]};
}
