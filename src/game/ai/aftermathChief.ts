import {content,type BossDefinition} from '../../data/content';
import type {Frontier} from '../../data/frontiers';
import type {Expedition} from '../../domain/types';
import {attackForBeat,type GraphBeat,type GraphMove} from './BossMoveGraph';

const chiefs={
  wick:{name:'焚驿獒·烙齿',skill:'焚辙低噬',counter:'火线掠地时跳起',phase:'兽火奔驿',color:'#ff8942',speed:148,ally:'thornhound'},
  rope:{name:'吞声祭·哑弦',skill:'封舱丧钟',counter:'抢在钟响前击碎铜钟',phase:'缄口封舱',color:'#d99ffd',speed:101,ally:'bellpilgrim'},
  raft:{name:'税潮卫·青锈',skill:'逆税潮闸',counter:'绕过重盾，站入背后青印',phase:'逆流开闸',color:'#60cbd0',speed:96,ally:'tidepriest'},
  beacon:{name:'伪烽师·寒瞳',skill:'假烽引雪',counter:'先踩亮青烽，再离开冰爆',phase:'白夜迷途',color:'#9fcdff',speed:104,ally:'icecharger'},
  ladle:{name:'熔契匠·铜舌',skill:'铸印重锤',counter:'趁举锤时削去一成架势',phase:'铜模烧红',color:'#ffb83f',speed:112,ally:'furnaceimp'},
  veil:{name:'窃名客·无面',skill:'借名还魂',counter:'把脚下影印引到无面身上，再离开',phase:'千面借名',color:'#c59bff',speed:152,ally:'ringshade'},
} as const;
export type AftermathKey=keyof typeof chiefs;
export function aftermathKey(id:string):AftermathKey|undefined{
  if(!id.startsWith('frontier_after_')&&!id.startsWith('aftermath_'))return;
  const key=id.replace(/^(frontier_after_|aftermath_)/,'');
  return Object.hasOwn(chiefs,key)?key as AftermathKey:undefined;
}
export function aftermathChiefName(site:Pick<Frontier,'id'|'elite'>):string{
  const key=aftermathKey(site.id);
  return key?chiefs[key].name:content.enemies[site.elite].name;
}

// A room snapshot is enough. Changing equipment, levelling up mid-run or
// reloading the checkpoint must not reroll a captain or alter its patrol.
export function aftermathChief(site:Pick<Frontier,'id'|'elite'|'level'>,run:Pick<Expedition,'entryLevel'|'difficulty'|'events'>):BossDefinition{
  const key=aftermathKey(site.id),base=content.enemies[site.elite];
  if(!key)return base;
  const profile=chiefs[key],challenge=run.difficulty==='challenge',explore=run.difficulty==='explore';
  const growth=Math.min(14,Math.max(0,run.entryLevel-site.level));
  const hp=Math.round((1350+site.level*185)*(1+growth*.042)*(challenge?1.25:explore?.76:1));
  const poise=Math.round(185+site.level*11+growth*3),damage=Math.round(24+site.level*1.38+growth*.43);
  const moves:GraphMove[]=[];
  const beat=(id:string,options:Partial<GraphBeat>):GraphBeat=>({
    id,attack:'melee',pose:'sweep',range:158,depth:42,damage,windup:.51,active:.16,recovery:.62,color:profile.color,...options,
  });
  const add=(label:string,name:string,window:[number,number],cooldown:number,beats:GraphBeat[],weight=1)=>{
    moves.push({id:'aftermath-'+key+'-'+label,name,window,cooldown,beats,starts:beats[0].id,weight,phases:[1,2]});
  };
  const rush=(travel:number,windup:number)=>beat('rush',{attack:'charge',pose:'lunge',range:travel,move:travel,windup,active:.38,
    depth:38,recovery:.57,missRecovery:.86,wallRecovery:1.17});
  const smash=(radius:number,windup:number)=>beat('fall',{attack:'slam',pose:'overhead',targeted:true,
    range:850,radius,windup,recovery:.68,unparryable:true});
  const bolts=(count:number,speed:number)=>beat('fan',{attack:'bolt',pose:'brace',range:830,windup:.62,
    speed,projectiles:count,spread:.21,damage:Math.round(damage*.82)});
  const ring=(radius:number)=>beat('wave',{attack:'ring',pose:'crown',range:radius,radius,windup:.7,active:.56,unparryable:true});
  const close=beat('sweep',{missRecovery:.86});
  switch(key){
    case 'wick':
      add('close','撕辔连咬',[0,154],2.4,[{...close,windup:.4,recovery:.13,next:[{when:'last-hit',to:'fang'}]},
        beat('fang',{pose:'lift',windup:.42,range:179,footprint:'throw',missRecovery:1.05})]);
      add('chase','蹬墙扑杀',[124,532],2.6,[rush(425,.56)],1.7);
      add('cast','焚蹄飞炭',[176,720],4.1,[smash(85,.73)]);
      break;
    case 'rope':
      add('close','闭舱回音',[0,246],3.3,[ring(261)]);
      add('chase','三缕断弦',[148,755],2.7,[bolts(3,417)]);
      add('cast','隔板催钟',[0,633],4.3,[{...smash(92,.78),recovery:.14,next:[{to:'sweep',when:'near'}]},close]);
      break;
    case 'raft':
      add('close','扣关盾推',[0,180],2.6,[{...close,pose:'brace',range:178,depth:49,footprint:'throw'}]);
      add('chase','锈闸撞船',[110,498],3.3,[{...rush(395,.67),recovery:.19,next:[{when:'near',to:'sweep'}]},close]);
      add('cast','逆潮截滩',[162,730],3.8,[{...smash(98,.81),next:[{to:'wave',when:'near'}],recovery:.24},ring(205)]);
      break;
    case 'beacon':
      add('close','雪井碎晶',[0,203],3.6,[{...ring(213),footprint:'crown-gaps'}]);
      add('chase','穿雾雪箭',[155,786],2.7,[bolts(5,481)]);
      add('cast','踏雪追烽',[0,735],5.1,[{...smash(76,.81),footprint:'tracking-cracks',active:.78,recovery:.52}]);
      break;
    case 'ladle':
      add('close','错锤二铸',[0,168],2.7,[{...close,windup:.55,recovery:.2,next:[{to:'fall',when:'near'}]},smash(106,.72)]);
      add('chase','炉肩开路',[132,490],3.6,[rush(367,.62)]);
      add('cast','滚铜浇地',[171,743],4.3,[{...smash(108,.79),recovery:.21,next:[{to:'fan'}]},bolts(3,386)]);
      break;
    case 'veil':
      add('close','勾字割喉',[0,178],2.9,[{...close,pose:'return',range:178,windup:.45,recovery:.23,
        next:[{to:'rush',when:'last-hit'}]},rush(198,.49)]);
      add('chase','折页穿身',[117,492],3.3,[{...rush(362,.54),next:[{to:'turn',when:'near'}]},
        beat('turn',{pose:'return',windup:.45,depth:53,missRecovery:.97})]);
      add('cast','抹名墨雨',[125,755],4,[{...bolts(3,512),recovery:.22,next:[{to:'fall'}]},smash(87,.74)]);
      break;
  }
  // The chief's native attack inventory also drives the texture loader.
  // The bell is a destructible root node, never an invisible weak spot.
  const rite=beat('rite',{attack:'ritual',pose:key==='ladle'?'overhead':key==='wick'?'lunge':'root-cast',
    range:1900,windup:key==='wick'?1.05:key==='rope'?2.25:key==='beacon'?1.12:1.48,
    active:key==='beacon'?1.14:key==='ladle'?.78:.29,recovery:.72,unparryable:true,mechanic:key==='rope'?'root':key});
  add('rite',profile.skill,[0,1900],challenge?8.3:10.1,[rite],2.2);
  moves.at(-1)!.phases=[2];
  const summons=run.events.frontierRisk===true;
  if(summons){
    add('call','追兵入阵',[0,800],10.6,[beat('call',{attack:'summon',pose:'snare',windup:.73,range:820,
      summon:profile.ally,count:1,damage:0,recovery:.4})],1.6);
    moves.at(-1)!.earliest=2;
  }
  const ally=content.enemies[profile.ally];
  return {...base,id:'aftermath_'+key,name:profile.name,kind:'boss',boss:true,elite:true,tier:'elite',color:profile.color,
    speed:profile.speed,scale:key==='wick'?.77:key==='veil'?.81:.93,altitude:0,damage,hp,poise,
    phaseAt:.56,phaseGate:true,phaseTwoPoise:poise,phaseName:profile.phase,signatureName:profile.skill,
    counter:key==='ladle'&&challenge?'趁举锤时削去两成架势':profile.counter,
    ...(summons?{reinforcement:{limit:1,fieldLimit:2,lifetime:9,definition:{...ally,xp:0,reward:0}}}:{}),
    moves:moves.flatMap(move=>move.beats.map(b=>attackForBeat(move,b))),
    graph:{openWithRite:true,transition:.72,pursuit:true,phaseTwo:{damage:1.05,speed:1.12},executeTime:explore?2.45:challenge?1.55:1.9,
      liveness:{approach:99,maxBeats:2,afterInterrupt:.33,afterBeat:explore?.31:challenge?.08:.16},moves}};
}
