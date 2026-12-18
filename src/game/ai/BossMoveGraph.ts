import {pursuitRules} from '../../data/bossPursuit';
import type {EnemyAttackSpec} from '../../shared/types';

export type MoveSignal='near'|'last-hit'|'dodged-twice'|'heal-near';
export type BeatShape='sweep'|'return'|'lift'|'overhead'|'lunge'|'brace'|'root-cast'|'snare'|'crown';
export interface GraphBeat extends Pick<EnemyAttackSpec,'speed'|'projectiles'|'spread'|'hits'|'interval'|'targeted'|'color'> {
  id:string;
  windup:number; active:number; recovery:number;
  attack:EnemyAttackSpec['kind']; pose:BeatShape;
  range:number; damage:number; depth:number;
  move?:number; missRecovery?:number; wallRecovery?:number;
  unparryable?:true; radius?:number;
  summon?:string; count?:number; mechanic?:string;
  footprint?:'tracking-cracks'|'crown-gaps'|'throw';
  next?: readonly {to:string;when?:MoveSignal}[];
}
export interface GraphMove {
  id:string; name:string; starts:string; phases:readonly (1|2)[];
  window:readonly [number,number]; cooldown:number;
  weight:number; earliest?:number; reacts?:'dodged-twice'|'heal-near'|'outreach';
  beats:readonly GraphBeat[];
}
export interface BossGraph {
  transition:number; executeTime:number; moves:readonly GraphMove[];
  pursuit?:boolean; openWithRite?:boolean;
  phaseTwo?:{damage:number;speed:number};
  liveness?:{approach:number;maxBeats:number;afterInterrupt:number;afterBeat:number};
}
export interface BeatRead {distance:number; landed?:boolean; dodged?:boolean; healed?:boolean}
export function nextGraphBeat(move:GraphMove,beat:GraphBeat,read:BeatRead):GraphBeat|undefined {
  const selected=beat.next?.find(({when})=>{
    if(when==='near')return read.distance<=145;
    if(when==='last-hit')return !!read.landed;
    if(when==='dodged-twice')return !!read.dodged;
    if(when==='heal-near')return !!read.healed&&read.distance<=400;
    return true;
  });
  return move.beats.find(b=>b.id===selected?.to);
}
export class BossGraphBrain {
  private cursor:number; private cooling=new Map<string,number>();private lastMove='';private heal=-Infinity;
  private dodges:number[]=[];
  private spacing=0;
  private secondStance=false;
  observeRange(distance:number,dt:number){
    this.spacing=distance>pursuitRules.far?this.spacing+dt:0;
  }
  private readonly pursuit?:GraphMove;
  constructor(private readonly graph:BossGraph,seed:number){
    this.cursor=(seed||1)>>>0;
    this.pursuit=graph.moves.find(m=>m.reacts==='outreach');
  }
  note(signal:'dodge'|'heal',time:number){
    if(signal==='heal')this.heal=time;
    else this.dodges=[...this.dodges.filter(v=>time-v<=1.5),time];
  }
  read(time:number,distance:number,landed=false):BeatRead{
    return {distance,landed,dodged:this.dodges.filter(t=>time-t<=1.5).length>=2,healed:time-this.heal<=2};
  }
  choose(time:number,phase:number,distance:number,available?:(move:GraphMove)=>boolean):{move:GraphMove;beat:GraphBeat;read:BeatRead}|undefined {
    // Once the player has stayed outside the threat lane, close the gap
    // instead of chaining room-wide rituals forever. A committed sequence
    // finishes first. During pursuit cooldown the ranged kit stays available.
    const pursuit=this.pursuit;
    if(pursuit&&this.spacing>=pursuitRules.exposure&&distance>pursuit.window[1]&&
       (this.cooling.get(pursuit.id)??0)<=time&&pursuit.phases.includes(phase as 1|2))return;
    const range=this.graph.moves.filter(m=>(m.reacts!=='outreach'||this.spacing>=pursuitRules.exposure)&&time>=(m.earliest??0)&&m.phases.some(p=>p===phase)&&distance>=m.window[0]&&distance<=m.window[1]&&(!available||available(m)));
    const read=this.read(time,distance);
    const ready=range.filter(m=>(this.cooling.get(m.id)??0)<=time);
    const heal=read.healed&&distance<=400?range.find(m=>m.reacts==='heal-near'):undefined,
      delay=!heal&&read.dodged?range.find(m=>m.reacts==='dodged-twice'):undefined;
    if(!ready.length&&!heal&&!delay)return;
    const pool=ready.length>1?ready.filter(m=>m.id!==this.lastMove):ready;
    this.cursor=(Math.imul(1664525,this.cursor)+1013904223)>>>0;
    let lottery=this.cursor/4294967296*pool.reduce((v,m)=>v+m.weight,0);
    const counter=ready.find(m=>m.reacts==='outreach');
    // Respect range, cooldown, minimum time and responses to the player's
    // actual actions. Never force an unavailable ritual or queue it twice.
    const rite=phase===2&&this.graph.openWithRite&&!this.secondStance&&
      ready.find(m=>m.beats.some(b=>b.id===m.starts&&b.attack==='ritual'));
    const move=heal||delay||counter||rite||pool.find(m=>(lottery-=m.weight)<=0)||pool[0];
    const beat=move.beats.find(b=>b.id===move.starts);if(!beat)return;
    if(phase===2)this.secondStance=true;
    if(move.reacts==='outreach')this.spacing=0;
    this.cooling.set(move.id,time+(move.reacts==='outreach'&&phase===2?pursuitRules.phaseTwoInterval:move.cooldown));this.lastMove=move.id;
    if(heal)this.heal=-Infinity;
    if(delay)this.dodges=[];
    return {move,beat,read};
  }
}
export function attackForBeat(move:GraphMove,beat:GraphBeat):EnemyAttackSpec{
  return {
    id:beat.id===move.starts?move.id:move.id+':'+beat.id,name:move.name,kind:beat.attack,
    windup:beat.windup,active:beat.active,recovery:beat.recovery,cooldown:move.cooldown,
    damage:beat.damage,range:beat.range,depth:beat.depth,radius:beat.radius,speed:beat.move?beat.move/Math.max(.01,beat.active):beat.speed,
    projectiles:beat.projectiles,spread:beat.spread,hits:beat.hits,interval:beat.interval,color:beat.color,
    summon:beat.summon,count:beat.count,mechanic:beat.mechanic,unparryable:beat.unparryable,targeted:beat.targeted||beat.footprint==='tracking-cracks',
  };
}
