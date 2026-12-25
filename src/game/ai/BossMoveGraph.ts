import {pursuitRules} from '../../data/bossPursuit';
import type {ActorViewState,EnemyAttackSpec} from '../../shared/types';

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
  private pocket=0;
  private riposteAt=0;
  private stride=0;
  private vx=0;
  private vy=0;
  private braced=0;
  private casting=0;
  private interceptAt=0;
  /** Observe the feet and the pose. A blink, hit, stop or change of direction
   * discards the old track. No input, intent or future position is sampled. */
  observeTarget(player:ActorViewState|undefined,dt:number){
    this.braced=player?.pose==='guard'?this.braced+dt:0;
    this.casting=player&&(player.pose==='charge'||player.pose==='cast')?this.casting+dt:0;
    if(!player||player.pose!=='run'||dt<=0){this.stride=0;return;}
    const vx=(player.x-player.previous.x)/dt,vy=(player.y-player.previous.y)/dt;
    const speed=Math.hypot(vx,vy);
    if(speed<50||speed>560){this.stride=0;return;}
    if(vx*this.vx+vy*this.vy<.9*speed*Math.hypot(this.vx,this.vy))this.stride=0;
    this.stride+=dt;this.vx=vx;this.vy=vy;
  }
  closingDistance(dx:number,dy:number,windup:number){
    if(this.stride<.1)return 0;
    const distance=Math.hypot(dx,dy*1.6);
    const lead=Math.min(.4,windup);
    return Math.max(0,distance-Math.hypot(dx+this.vx*lead,(dy+this.vy*lead)*1.6));
  }
  /** Prediction has its own cooldown. Dodge the lit area by reversing,
   * or bait the strike into the edge of the room. */
  intercept(time:number,attack:EnemyAttackSpec,hard:boolean){
    if(time<this.interceptAt||this.stride<(hard?.15:.21))return;
    const reach=attack.kind==='slam'?(attack.radius??95):attack.kind==='bolt'?148:175;
    const impact=attack.windup+(attack.kind==='charge'?attack.active*.6:0);
    const seconds=Math.min(impact*(hard?.92:.74),reach*(hard?1.12:.84)/Math.hypot(this.vx,1.6*this.vy));
    this.interceptAt=time+(hard?1.95:2.65);
    return {x:this.vx*seconds,y:this.vy*seconds};
  }
  private secondStance=false;
  observeRange(distance:number,dt:number,press=false){
    this.pocket=press&&distance<190?this.pocket+dt:0;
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
  private weight(move:GraphMove,time:number,distance:number){
    const start=move.beats.find(b=>b.id===move.starts);
    if(!start)return 0;
    const kind=start.attack;
    // Bias a seeded choice. A repeated tactic shouldn't force a single
    // response or make an entire fight identical across different runs.
    if(this.braced>=.16){
      if(start.footprint==='throw')return move.weight*9;
      if(kind==='slam'||kind==='ring'||kind==='beam')return move.weight*4;
    }
    if(this.casting>=.24){
      if(kind==='melee'||kind==='combo')return move.weight*2/start.windup;
      if(kind==='charge')return move.weight*2;
    }
    if(this.stride>=.21&&time>=this.interceptAt){
      if(kind==='slam'&&!start.footprint)return move.weight*6;
      if(kind==='ring'||kind==='bolt')return move.weight*2.6;
      if(kind==='charge'&&(distance>210||Math.abs(this.vy)>50))return move.weight*3;
    }
    return move.weight;
  }
  choose(time:number,phase:number,distance:number,available?:(move:GraphMove)=>boolean):{move:GraphMove;beat:GraphBeat;read:BeatRead}|undefined {
    // Once the player has stayed outside the threat lane, close the gap
    // instead of chaining room-wide rituals forever. A committed sequence
    // finishes first. During pursuit cooldown the ranged kit stays available.
    const pursuit=this.pursuit;
    if(pursuit&&this.spacing>=pursuitRules.exposure&&distance>pursuit.window[1]&&
       (this.cooling.get(pursuit.id)??0)<=time&&pursuit.phases.includes(phase as 1|2))return;
    const ready=this.graph.moves.filter(m=>(m.reacts!=='outreach'||this.spacing>=pursuitRules.exposure)&&
      time>=(m.earliest??0)&&m.phases.some(p=>p===phase)&&distance>=m.window[0]&&distance<=m.window[1]&&
      (this.cooling.get(m.id)??0)<=time&&(!available||available(m)));
    const read=this.read(time,distance);
    if(!ready.length)return;
    const heal=read.healed&&distance<=400?ready.find(m=>m.reacts==='heal-near'):undefined,
      delay=!heal&&read.dodged?ready.find(m=>m.reacts==='dodged-twice'):undefined;
    const pool=ready.length>1?ready.filter(m=>m.id!==this.lastMove):ready;
    this.cursor=(Math.imul(1664525,this.cursor)+1013904223)>>>0;
    let lottery=this.cursor/4294967296*pool.reduce((v,m)=>v+this.weight(m,time,distance),0);
    const counter=ready.find(m=>m.reacts==='outreach');
    // Respect range, cooldown, minimum time and responses to the player's
    // actual actions. Never force an unavailable ritual or queue it twice.
    const rite=phase===2&&this.graph.openWithRite&&!this.secondStance&&
      ready.find(m=>m.beats.some(b=>b.id===m.starts&&b.attack==='ritual'));
    // More than a second inside weapon reach invites a linked response.
    // Only spend a chain that is legal from the current lane; escaping,
    // vanishing or backing off before the tell cancels this preference.
    const punish=this.pocket>=1.12&&time>=this.riposteAt&&pool.find(m=>{
      const start=m.beats.find(b=>b.id===m.starts);
      return start?.attack==='melee'&&start.next?.length;
    });
    const move=heal||delay||counter||rite||punish||pool.find(m=>(lottery-=this.weight(m,time,distance))<=0)||pool[0];
    const beat=move.beats.find(b=>b.id===move.starts);if(!beat)return;
    if(phase===2)this.secondStance=true;
    if(move===punish)this.riposteAt=time+5.6;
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
