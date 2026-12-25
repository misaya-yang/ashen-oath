import type {Chronicle} from '../../data/chronicles';
import {content,type BossDefinition} from '../../data/content';
import type {Expedition} from '../../domain/types';
import {attackForBeat,type GraphBeat,type GraphMove} from './BossMoveGraph';

type Cut='stab'|'turn'|'pin'|'rush'|'ring'|'fan'|'shaft'|'call';
const patterns={
 fork:['回枝','fan','rush','turn'],surge:['两重潮','ring','pin','rush'],
 pincer:['回马','rush','turn','rush'],volley:['穿灯','fan','shaft','pin'],
 siege:['折梁','pin','rush','ring'],reap:['执镰','turn','ring','fan']
} as const;

export function chronicleChief(site:Chronicle,run:Expedition):BossDefinition{
 const base=content.enemies[site.elite],risk=!!run.events.frontierRisk;
 const level=site.level+Math.min(12,Math.max(0,run.entryLevel-site.level))*.46;
 const damage=Math.round(22+level*1.45),hard=run.difficulty==='challenge',easy=run.difficulty==='explore';
 const poise=Math.round(176+level*13),ally=content.enemies[site.rooms[0].foes[0].type];
 const [title,opening,reply,finish]=patterns[site.pattern];
 const shots=site.volume===1?3:5;
 const beats:Record<Cut,Partial<GraphBeat>>={
  stab:{pose:'lift',windup:.42,move:65,range:182},
  turn:{pose:'return',windup:.48,range:194,depth:48},
  pin:{attack:'slam',pose:'overhead',targeted:true,windup:.85,range:880,radius:106,unparryable:true},
  rush:{attack:'charge',pose:'lunge',range:391,move:391,active:.4,windup:.56,depth:38,wallRecovery:1.25},
  ring:{attack:'ring',pose:'crown',radius:192,range:192,windup:.81,active:.52,unparryable:true},
  fan:{attack:'bolt',pose:'brace',projectiles:shots,speed:457,range:878,spread:.19,damage:Math.round(.72*damage)},
  shaft:{attack:'beam',pose:'brace',range:894,depth:31,windup:.79,active:.31},
  call:{attack:'summon',pose:'snare',range:944,windup:.9,count:1,summon:ally.id,damage:0}
 };
 const moves:GraphMove[]=[];
 function phrase(name:string,cuts:Cut[],cooldown:number,late=false){
  const sequence=cuts.map((cut,i):GraphBeat=>{
    const next=cuts[i+1],follow=next&&next!=='turn'&&next!=='stab'&&next!=='ring';
    return {id:'beat'+i,attack:'melee',pose:'sweep',windup:.61,active:.16,
      range:172,depth:40,damage,color:base.color,recovery:next?.18:.68,missRecovery:.92,...beats[cut],
      ...(next?{next:[{to:'beat'+(i+1),when:follow?undefined:'near'}]}:{})};
  });
  moves.push({id:site.id+'-'+cuts.join('-'),name,beats:sequence,starts:'beat0',window:[0,sequence[0].range],
    cooldown,phases:late?[2]:[1,2],weight:late?3.2:1.5});
 }
 phrase('抵身挑击',['stab','turn'],2.3);
 phrase(title,[opening,reply],3.8);
 phrase('截归路',opening==='fan'?['pin']:['fan'],4.4);
 phrase('踏步追击',['rush','stab'],3.6);
 phrase(title+' · 终式',[reply,finish,site.volume===1?'turn':'pin'],5.8,true);
 if(risk)phrase('残部应召',['call'],8.8,true);
 return {...base,id:site.id+'-chief',name:site.captain,boss:true,elite:true,kind:'boss',tier:'elite',
  phaseName:title+' · 终式',phaseAt:.59,phaseGate:true,phaseTwoPoise:poise,reprisal:!easy,
  altitude:0,scale:1.16,speed:hard?196:171,hp:Math.round((1350+level*198)*(hard?1.34:easy?.69:1)),damage,poise,
  reinforcement:risk?{definition:{...ally,xp:0,reward:0},limit:1,fieldLimit:1,lifetime:10}:undefined,
  moves:moves.flatMap(m=>m.beats.map(b=>attackForBeat(m,b))),
  graph:{moves,pursuit:true,transition:.78,phaseTwo:{damage:1.07,speed:1.13},executeTime:hard?1.58:2,
    liveness:{approach:109,maxBeats:3,afterBeat:hard?.09:.19,afterInterrupt:.37}}};
}
