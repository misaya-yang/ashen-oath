import type {GraphBeat,GraphMove} from '../game/ai/BossMoveGraph';

// The first beat fixes its line before the wind-up. There is no pursuit
// until a visible target has spent a continuous interval playing at range.
const routes={
  rootwarden:['枝牢截路','breach',362, .71, 48],
  bellsaint:['散钟追音','echo',388,.69,51],
  tidalwidow:['双潮夹岸','undertow',372,.82,54],
  frostking:['越阵踏雪','breach',408,.73,51],
  sunbeast:['逐火折返','pounce',459,.60,42],
  ringless:['无名折光','volley',436,.55,41],
  'vault-castellan':['破门追锁','breach',385,.68,47],
  'vault-choirmaster':['错声叠唱','undertow',370,.80,52],
  'vault-beast':['棺兽再扑','pounce',437,.59,38],
} as const;
export const pursuitRules={routes,cooldown:6.8,range:550,phaseTwoInterval:4.8,farSpeed:1.32,
  phaseTwoSpeed:1.48,sidestepSpeed:.69,repositionTime:.63,rest:1.15,
  approach:105,exposure:.56,far:280} as const;
export function pursuitMove(key:string,damage:number):GraphMove{
  const [name,style,reach,windup,depth]=routes[key as keyof typeof routes];
  const beat=(id:string,props:Partial<GraphBeat>):GraphBeat=>({
    id,attack:'melee',pose:'sweep',windup:.46,range:171,damage,depth,active:.16,recovery:.62,missRecovery:1.04,...props,
  });
  const charge=(move:number):Partial<GraphBeat>=>({attack:'charge',pose:'lunge',range:move,move,active:.38});
  const close=beat('cross',{});
  const flank=beat('crosswind',{attack:'bolt',pose:'brace',windup:.63,speed:435,projectiles:2,spread:.29,range:600});
  const ground=beat('breach',{attack:'slam',pose:'overhead',windup:.74,radius:86,range:600,targeted:true,recovery:.89});
  const press=beat('press',{...charge(reach),windup,recovery:.16,missRecovery:undefined,
    next:[{to:'cross',when:'near'},{to:'breach'}]});
  const fan=beat('fan',{attack:'bolt',pose:'brace',windup,range:660,speed:417,projectiles:3,spread:.21,
    recovery:.23,missRecovery:undefined,next:[{to:'cross',when:'near'},{to:'breach'}]});
  const beats:GraphBeat[]=style==='breach'?[press,close,ground]:
    style==='undertow'?[{...ground,id:'undertow',windup,recovery:.18,missRecovery:undefined,next:[{to:'crosswind'}]},flank]:
    style==='echo'?[{...ground,id:'chime',windup,radius:72,recovery:.21,missRecovery:undefined,
      next:[{to:'cross',when:'near'},{to:'echo'}]},close,{...ground,id:'echo',windup:.63,radius:96}]:
    style==='volley'?[fan,close,ground]:
    [press,close,beat('breach',{...charge(228),windup:.51,wallRecovery:1.14,recovery:.78,missRecovery:1.05})];
  return {id:key+'-pursuit',name,phases:[1,2],starts:beats[0].id,beats,weight:1,
    window:[pursuitRules.far,beats[0].move?Math.min(pursuitRules.range,reach+135):pursuitRules.range],cooldown:pursuitRules.cooldown,reacts:'outreach'};
}
