import {OATH_SHIFT_SECONDS} from './bossPhaseShift';
import {EncounterField} from './EncounterField';
import {BELL_SCYTHE_ID,BELL_SCYTHE_SWEEP,bellScytheBeat} from '../ai/bellChain';
import {committedReap,isReapingDouble,reapBeat,REAP_SWEEP} from '../ai/reapingBeat';
import type {ActorPose,ActorViewState,CombatConfig,CombatSnapshot,Direction,EnemyAttackSpec,EnemyDefinition,EnemySpawn,Vec3,ZoneViewState} from '../../shared/types';
import {pursuitRules} from '../../data/bossPursuit';
import {tactics} from '../../data/regionalEncounters';
import {planArrivals,wavePacks,WAVE_ENTER_SECONDS,WAVE_REST_SECONDS} from './encounterFlow';
import {content,type BossDefinition} from '../../data/content';
import {EnemyDirector} from '../ai/EnemyDirector';
import {signalCompanyStep} from '../ai/companySignal';
import {EliteEscort} from '../ai/EliteEscort';
import {aftermathKey} from '../ai/aftermathChief';
import {startAftermathRite} from '../ai/aftermathRites';
import {returnWarrant,startCrossingRite} from '../ai/crossingRites';
import {castFurnaceTrial,furnaceTrial} from '../ai/crossingHeat';
import {NightSignal} from '../ai/nightSignal';
import {nightApproach,nightReflection,nightRite} from '../ai/nightChief';
import {counterseal,isMarshalRally} from '../ai/nightMarshals';
import {attackForBeat,BossGraphBrain,nextGraphBeat,type BeatRead,type GraphBeat,type GraphMove} from '../ai/BossMoveGraph';
import {capsLegacyFirstChapterCharge,clampLegacyWarningToRoomWall,insideMarkedGroundLane,isLaneRush,laneRushContact,planLaneRush,type LaneRush} from '../ai/charges';
import {aftershockTimeline,chainRitualRay,ritualTimeline} from '../ai/rituals';
import {Effects,shotVelocity,type ShotOptions} from './Effects';
import {foeClip,foeModel,foeReleaseSocket,monsterId,nativeFoe} from '../animation/foeRig';
import {body,laneDistance,shotGroundExtents,shotGroundLeg} from './collision';
import {ENEMY_NOVA_HALF_BAND,slamWarningAxes} from './groundGeometry';
import {actorBase,direction,foot,pose,type Arena,type Hit} from './model';
import {clamp} from './motions';
import {combatBalance} from '../../data/combatBalance';
import {ENEMY_STEALTH_RESPONSE} from '../../data/vaultEnemies';

interface GraphActive {move:GraphMove;beat:GraphBeat;read:BeatRead;wall?:boolean;beatCount?:number}
interface GraphFight {
  furnace?:ReturnType<typeof furnaceTrial>;
  brain:BossGraphBrain;sideUntil?:number;nextSide?:number;side?:1|-1;readyAt:number;
  transitionUntil?:number;queued?:GraphActive;disarmed?:true;rally?:GraphMove;
  laneHit?:{time:number;y:number};echoReadyAt?:number;lastCatch?:Vec3;
  nextWarrant?:number;
  hunt?:{y:number;until:number};
}
interface Attack {bell?:ActorViewState;graph?:GraphActive;spec:EnemyAttackSpec; age:number; start:Vec3; target:Vec3; dir:Direction; fired:boolean; contacts:Set<number>; active:boolean; landed:boolean; opening:boolean;rush?:LaneRush;laneEnd?:Pick<Vec3,'x'|'y'>;bolts?:ShotOptions[];trackRitualAim?:()=>void}
const DEFAULT_SLAM_RADIUS=95;
// The graph window is a tactical preference. Before paying a cooldown also
// check the actual shape of the first strike in the combat plane.
function canThreaten(beat:GraphBeat,dx:number,dy:number){
  switch(beat.attack){
    case 'melee':case 'combo':
      return Math.abs(dy)<=beat.depth&&Math.abs(dx)<=beat.range+tactics.openingMargin;
    case 'beam':return Math.abs(dy)<=beat.depth*.52;
    case 'ring':return Math.hypot(dx,dy*1.65)<(beat.radius??beat.range)+ENEMY_NOVA_HALF_BAND;
    case 'bolt':return Math.abs(dx)>=72&&Math.abs(dy)<=Math.max(24,(Math.abs(dx)-44)*355/(beat.speed??410));
    default:return true;
  }
}
/** The painted axe interrupts an arrow, not an invisible inflated body box. */
function cleaverArrowEntry(e:ActorViewState,from:Vec3,to:Vec3,r:number){
  const m=foeModel(e,foeClip(e,nativeFoe(e)??monsterId(e)),0),dir=(e.action?.dir??e.dir)*m.facing,
    [hx,hz]=[e.x+(m.hand[0]-m.origin[0])*m.scale*dir,e.z+(m.origin[1]-m.hand[1])*m.scale],
    dx=(m.tip[0]-m.hand[0])*m.scale*dir,dz=(m.hand[1]-m.tip[1])*m.scale,len=dx*dx+dz*dz;
  const n=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,(to.y-from.y)*1.65,to.z-from.z)/2));
  for(let i=0;i<=n;i++){
    const f=i/n,x=from.x+(to.x-from.x)*f-hx,y=(from.y+(to.y-from.y)*f-e.y)*1.65,z=from.z+(to.z-from.z)*f-hz;
    const u=clamp((x*dx+z*dz)/Math.max(.001,len),0,1);
    if(Math.hypot(x-u*dx,y,z-u*dz)<=r)return f;
  }
  return Infinity;
}

// The summoned diver's live strip shares the renderer's 1.45 depth
// projection and 30-unit half width. No hit before the start, past the
// drawn end, or in an unpainted flank; the old local contact must still hit.
function withinTideDiveTell(from:{x:number;y:number},to:{x:number;y:number},p:{x:number;y:number}){
  const dx=to.x-from.x,dy=(to.y-from.y)*1.45,L=Math.hypot(dx,dy);
  if(L<.001)return false;
  const x=p.x-from.x,y=(p.y-from.y)*1.45,along=(x*dx+y*dy)/L,across=(y*dx-x*dy)/L;
  return along>=-1e-6&&along<=L+1e-6&&Math.abs(across)<=30+1e-6;
}
const parryable=(s:EnemyAttackSpec)=>!s.unparryable&&
  (s.mechanic===nightReflection||['melee','charge','combo','bolt'].includes(s.kind));
export class Foes {
  readonly field:EncounterField;
  readonly defs=new Map<string,BossDefinition>();private attacks=new Map<string,Attack>();
  private signal?:NightSignal;
  private companyLast=new WeakMap<ActorViewState,string>();
  private escort=new EliteEscort();
  private director:EnemyDirector;private serial=0;private nextFootstep=0;private time=0;
  private waiting:EnemySpawn[]=[];
  private readonly routCoreIds:Set<string>;
  private currentPack?:number;private packs:number[]=[];
  private nextWaveAt:number|undefined;private arrivals:readonly EnemySpawn[]=[];
  private graphFights=new Map<string,GraphFight>();
  private summons=new Map<string,{owner:ActorViewState;expires:number}>();
  private footsteps:Array<{x:number;y:number}>=[];
  private fallenCensers=new Set<ActorViewState>();
  constructor(private arena:Arena,private fx:Effects,private config:CombatConfig){
    this.routCoreIds=new Set(config.routCoreIds??config.enemies.filter(s=>s.routRole==='core').map(s=>s.id));
    this.director=new EnemyDirector(config.seed??1);
    this.field=new EncounterField(arena,a=>this.interrupt(a),a=>this.defs.get(a.uid)?.damage??14,
      (boss,text)=>this.breakRite(boss,text),(x,y)=>{
        const definition:EnemyDefinition={id:'votive',kind:'caster',name:'丧灯',visualId:'votive',scale:1,hp:1,speed:0,poise:999,
          damage:0,xp:0,reward:0,range:0,color:'#fccf81',moves:[]};
        const lamp=this.spawn({id:'votive-'+(++this.serial),x,y,pack:0,definition},true);
        lamp.statuses.anchor=1;
        return lamp;
      },(boss,move,text,duration)=>this.openRite(boss,move,text,duration),boss=>!!this.graphFights.get(boss.uid)?.queued,config.difficulty);
    if(config.routSpentSource&&this.routCoreIds.has(config.routSpentSource))this.field.restoreRout(config.routSpentSource,0);
    if(config.waves){
      this.waiting=[...config.enemies].sort((a,b)=>a.pack-b.pack);
      this.packs=[...new Set([...config.wavePacks??[],...wavePacks(config.enemies)])].sort((a,b)=>a-b);
      this.nextWave(0,!config.announceOpeningPack);
    }else for(const spawn of config.enemies)this.spawn(spawn);
  }
  nextWave(time=this.time,opening=false):number|undefined{
    this.time=time;
    const pack=this.waiting[0]?.pack;
    if(pack===undefined||this.field.pendingBlast)return;
    if(this.arena.enemies.some(e=>!e.dead&&!e.statuses.temporary))return;
    if(!opening){
      if(this.nextWaveAt===undefined){
        this.nextWaveAt=time+WAVE_REST_SECONDS;
        this.arrivals=planArrivals(this.waiting.filter(s=>s.pack===pack),this.arena.player,this.arena.width);
      }
      if(time+1e-6<this.nextWaveAt)return;
    }
    const group=opening?this.waiting.filter(s=>s.pack===pack):this.arrivals;
    this.waiting.splice(0,group.length);
    this.arrivals=[];this.nextWaveAt=undefined;this.currentPack=pack;
    for(const spawn of group)this.spawn(spawn,false,!opening);
    return this.packs.indexOf(pack);
  }
  get pendingWaves(){return this.waiting.length>0;}
  get betweenWaves(){return this.nextWaveAt!==undefined;}
  get encounter():CombatSnapshot['encounter']{
    if(!this.packs.length)return undefined;
    const nextIn=this.nextWaveAt===undefined?null:Math.max(0,this.nextWaveAt-this.time);
    const arrivals=this.arrivals.map(s=>({id:s.id,x:s.x,y:s.y,tier:s.definition.tier,elite:!!s.definition.elite}));
    const upcoming=this.waiting[0];
    const wave=this.currentPack!==undefined?this.packs.indexOf(this.currentPack)+1:upcoming?this.packs.indexOf(upcoming.pack):this.packs.length;
    return {wave,total:this.packs.length,remaining:this.arena.enemies.filter(e=>!e.dead&&!e.statuses.temporary).length,nextIn,arrivals};
  }
  reinforce(group:readonly EnemySpawn[]){
    const present=new Set(this.waiting.map(s=>s.id));
    const incoming=group.filter(s=>!this.defs.has(s.id)&&!present.has(s.id));
    if(!incoming.length)return;
    this.packs=[...new Set([...this.packs,...wavePacks(incoming)])].sort((a,b)=>a-b);
    this.waiting=[...this.waiting,...incoming].sort((a,b)=>a.pack-b.pack);
    // Interactive reinforcement can be called after the simulation cleared
    // this room. Announce from the live clock rather than the creation clock.
    this.nextWave();
  }
  private spawn(s:EnemySpawn,temp=false,arrival=false){
    const a=actorBase(s.id,s.x,s.y),source=s.definition;
    const adapt=this.config.waves&&!s.authoredMoves;
    const d=adapt&&source.tier==='grunt'?{...source,poise:Math.min(20,source.poise),
      moves:source.moves.slice(0,1).map(m=>({...m,windupBounds:[.4,.6] as const}))}:
      adapt&&source.tier==='elite'?{...source,moves:source.moves.map((m,i)=>!i&&m.kind==='melee'?
        {...m,kind:'combo' as const,hits:2,interval:.39,active:.55,recovery:.79}:m)}:source;
    Object.assign(a,{name:d.name,definitionId:d.id,visualId:d.visualId,hp:d.hp,maxHp:d.hp,poise:d.poise,maxPoise:d.poise,
      routRole:temp?undefined:s.routRole,command:d.command,boss:!!d.boss,elite:!!d.elite||!!s.chief,tier:d.tier,enemyRole:d.kind,affixes:d.affixes,phaseName:d.phaseName,
      forgeOrder:d.forgeOrder,windupCue:d.windupCue,color:d.color,scale:d.scale||1,dir:-1,z:d.altitude||0});
    a.previous=foot(a);a.statuses.pack=s.pack;if(temp)a.statuses.temporary=1;
    if(arrival){
      a.dir=direction(this.arena.player.x-a.x,-1);
      a.statuses.entering=a.invulnerable=WAVE_ENTER_SECONDS;
      this.arena.emit('action',{...foot(a),actorId:a.uid,moveId:'encounter',kind:'reinforcement',phase:'enter',duration:WAVE_ENTER_SECONDS});
    }
    this.defs.set(a.uid,d);this.arena.enemies.push(a);this.field.admit(a,d.watchOrder,d.huntsFooting);
    const patrol=/^night-(lead|wing)-([0-5])$/.exec(d.moves[0]?.id??'');
    if(patrol)(this.signal??=new NightSignal(Number(patrol[2]),this.arena,this.fx,this.config.difficulty??'standard'))
      .admit(a,patrol[1]==='lead',d.damage);
    if(source.boss&&(source as BossDefinition).graph)this.createGraph(a.uid,(source as BossDefinition).graph!);
    this.syncRetainer(a);
    return a;
  }
  /** Updating this in the actual contact path makes a second same-tick hit see
   * the break immediately, before the director, projectile or next cast can run. */
  breakFormation(a:ActorViewState){
    if(this.field.breakFormation(a,this.arena.enemies.some(e=>e.routRole==='reserve'&&!e.dead)||
      this.waiting.some(s=>s.routRole==='reserve')))for(const e of this.arena.enemies)this.syncRetainer(e);
  }
  restoreRout(state:{source:string;remaining:number}|undefined){
    state??=this.config.routSpentSource?{source:this.config.routSpentSource,remaining:0}:undefined;
    if(!state||!this.routCoreIds.has(state.source)||!Number.isFinite(state.remaining))return;
    if(this.waiting.some(s=>s.id===state.source)||this.arena.enemies.some(a=>a.uid===state.source&&!a.dead))return;
    this.field.restoreRout(state.source,state.remaining);
    for(const a of this.arena.enemies)this.syncRetainer(a);
  }
  syncRetainer(a:ActorViewState){
    if(a.routRole==='core'&&this.field.formationBroken)a.statuses.standardLowered=1;
    if(a.routRole!=='reserve'||a.dead)return false;
    const left=this.field.routTime(a);
    if(left<=1e-7){if(a.statuses.routed)delete a.statuses.routed;return false;}
    if(!(a.statuses.routed>0)){
      this.interrupt(a);this.fx.clearOwner(a.uid);this.director.interrupt(a.uid);
      a.statuses.aegis=0;a.statuses.tethered=0;
    }
    a.statuses.routed=left;
    if(a.hp>0&&a.hp/a.maxHp<.35){
      a.statuses.fled=1;a.dir=direction(a.x-this.arena.player.x,a.dir);
      this.dismiss(a);a.aiState='逃散';
      this.arena.emit('action',{...foot(a),actorId:this.arena.player.uid,targetId:a.uid,kind:'formation-rout',phase:'flee',dir:a.dir});
    }
    return true;
  }
  private createGraph(uid:string,graph:NonNullable<BossDefinition['graph']>){
    const salt=Array.from(uid).reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0),1);
    this.graphFights.set(uid,{brain:new BossGraphBrain(graph,(this.config.seed??1)^salt,this.config.difficulty==='challenge'),
      furnace:furnaceTrial(this.config,this.defs.get(uid)),readyAt:.28});
  }
  noteBossStruck(a:ActorViewState){
    if(a.stagger>0||a.statuses.opening>0||a.action?.kind==='ritual'||a.statuses.bossTransition>0)return;
    this.graphFights.get(a.uid)?.brain.noteBlow(this.time);
  }
  noteBossParry(a:ActorViewState){
    const fight=this.graphFights.get(a.uid);
    if(fight)fight.laneHit=undefined;
    if(!fight||this.config.difficulty==='explore')return;
    const first=fight.lastCatch,paired=fight.brain.noteCatch(this.time);
    if(this.config.difficulty!=='challenge')return;
    fight.lastCatch=paired?undefined:foot(this.arena.player);
    // The earlier catch leaves a footprint. A new lane between two clean
    // parries avoids the warrant altogether, without shortening the riposte.
    if(paired&&first&&this.time>=(fight.nextWarrant??0)){
      const def=this.defs.get(a.uid),warrant=def?.graph?.warrant;
      if(warrant&&returnWarrant(this.arena,this.fx,a,warrant,first,def.id+'-guard-warrant',def.damage*.83))
        fight.nextWarrant=this.time+8;
    }
    if(!paired||a.phase<2||!fight.brain.orderReady(this.time))return;
    const def=this.defs.get(a.uid)!;
    counterseal(this.arena,this.fx,a,def.damage,def.graph?.marshalArmy,first);
  }
  private duelEcho(a:ActorViewState,fight:GraphFight){
    const echo=this.defs.get(a.uid)?.graph?.echo;
    if(!echo||this.time<(fight.echoReadyAt??0))return;
    const p=this.arena.player,prior=fight.laneHit;
    if(!prior||this.time-prior.time>5||Math.abs(p.y-prior.y)>41){
      fight.laneHit={time:this.time,y:p.y};return;
    }
    // The ticks of one flurry never count as two mistakes.
    if(this.time-prior.time<.56)return;
    fight.laneHit=undefined;fight.echoReadyAt=this.time+5;
    const {radius,delay,damage,color,name}=echo,depth=radius/1.65;
    const x=p.x,y=p.y,dir=a.dir,move=a.definitionId+'-echo';
    const cancel=()=>a.dead||p.dead||a.statuses.bossCollapse>0||a.statuses.bossTransition>0;
    const zone=this.fx.zone({owner:a,move,kind:'ritual-circle',x,y,radius,depth,dir,color,
      element:'arcane',warningContact:'danger',delay,duration:delay+.16,cancel,
      pulse:()=>{
        if(cancel()||p.z>=40||Math.hypot(p.x-x,(p.y-y)*1.65)>radius)return;
        const hp=p.hp;
        this.arena.hit(p,{attacker:a,move,dir,element:'arcane',amount:damage,
          parryable:false,poise:10,knock:72});
        if(p.hp<hp){
          p.statuses.ashSeal=Math.max(5,p.statuses.ashSeal||0);
          this.arena.emit('message',{...foot(p),actorId:a.uid,kind:'ash-seal',text:'回震封烬 · 5 秒禁吸血，仍可饮药'});
        }
      }});
    zone.groundContactAxes={x:radius,y:depth};
    this.arena.emit('message',{x,y,z:0,actorId:a.uid,kind:'ritual-hint',text:name+' · 换线或跳起'});
  }
  noteBossContact(a:ActorViewState,move:string){
    const hit=this.attacks.get(a.uid);
    // Independent fields, summoned bodies and glancing ward contacts don't
    // count as a follow-up on the boss's planted weapon.
    if(!hit?.graph||hit.spec.id!==move)return;
    const fight=this.graphFights.get(a.uid);
    fight?.brain.noteContact(this.time);
    if(fight)this.duelEcho(a,fight);
    const reprisal=hit.graph.move.reacts==='pressure'&&this.defs.get(a.uid)?.graph?.warrant;
    if(!reprisal&&hit.graph.move.reacts!=='dug-in'&&hit.graph.move.reacts!=='clash')return;
    hit.landed=true;
    this.sealDuelWound(a);
  }
  private sealDuelWound(a:ActorViewState){
    const p=this.arena.player;
    const fight=this.graphFights.get(a.uid);
    if(fight&&this.config.difficulty==='challenge'&&!fight.hunt){
      fight.hunt={y:p.y,until:this.time+4};
      this.arena.emit('message',{...foot(p),actorId:p.uid,kind:'ash-seal',text:'封烬 · 4 秒禁吸血，换线解除追猎'});
    }else if(!(p.statuses.ashSeal>0))
      this.arena.emit('message',{...foot(p),actorId:p.uid,kind:'ash-seal',text:'封烬 · 4 秒内不能吸血，仍可饮药'});
    p.statuses.ashSeal=Math.max(p.statuses.ashSeal||0,4);
  }
  notePlayer(signal:'dodge'|'heal',time:number){for(const fight of this.graphFights.values())fight.brain.note(signal,time);}
  executeWindow(a:ActorViewState):number{
    const rule=combatBalance.defense.execution,def=this.defs.get(a.uid);
    // Depleting poise during a cast grants the captain's normal opening.
    // Solving the ritual awards the full execution through breakRite.
    if(a.boss&&def?.phaseGate&&def.graph)
      return def.graph.executeTime;
    return a.boss?rule.bossWindow:(a.elite||a.tier==='elite')?rule.eliteWindow:0;
  }
  collapse(a:ActorViewState,duration:number){
    a.poise=0;a.stagger=a.statuses.bossCollapse=a.statuses.opening=duration;
    a.statuses.breakGuard=duration+.27;
    a.vx=a.vy=a.vz=0;a.z=0;
    this.interrupt(a);pose(a,'knockdown');
    this.arena.emit('action',{...foot(a),actorId:a.uid,kind:'boss-collapse',phase:'start',duration});
  }
  private keepsHollowShieldRecovery(a:ActorViewState,m:Attack):boolean{
    return m.spec.id==='rootguard-0'&&m.opening&&!m.landed&&!a.dead&&
      a.uid.startsWith('hollow/');
  }
  interrupt(a:ActorViewState,completed=false){
    if(!completed)this.escort.interrupted(this.arena,a,other=>this.interrupt(other));
    if(a.dead)this.signal?.fallen(a,other=>this.interrupt(other));
    const attack=this.attacks.get(a.uid);
    // The ordinary hit reaction doesn't make an already missed shield swing
    // reset its pose and suddenly re-block inside its announced opening.
    if(attack&&!completed&&this.keepsHollowShieldRecovery(a,attack))return;
    if(attack?.bell&&!attack.bell.dead)this.dismiss(attack.bell);
    if(attack){attack.active=false;this.attacks.delete(a.uid);if(!completed)this.director.interrupt(a.uid);}
    if(!completed){
      const graph=this.graphFights.get(a.uid);
      if(graph){
        graph.queued=undefined;
        const liveness=this.defs.get(a.uid)?.graph?.liveness;
        if(attack&&liveness)graph.readyAt=Math.max(graph.readyAt,this.time+liveness.afterInterrupt);
        if(liveness&&!graph.disarmed&&(a.hp<=0||a.statuses.bossCollapse>0)){
          graph.disarmed=true;
          this.fx.clearOwner(a.uid);
          this.dismissSummons(a);
        }
      }
    }
    a.statuses.rootBound=0;a.action=null;
  }
  forget(uid:string){this.graphFights.delete(uid);this.summons.delete(uid);this.defs.delete(uid);this.attacks.delete(uid);this.director.forget(uid);}
  reset(){this.escort.reset();this.companyLast=new WeakMap();for(const a of this.arena.enemies)delete a.companyCue;this.signal?.reset();this.field.reset();for(const a of this.attacks.values())a.active=false;this.attacks.clear();this.director.reset();this.footsteps=[];this.nextFootstep=0;this.nextWaveAt=undefined;this.arrivals=[];this.fallenCensers.clear();this.graphFights.clear();
    this.summons.clear();for(const [id,d] of this.defs)if(d.graph)this.createGraph(id,d.graph); }
  noteGroundThrustKill(a:ActorViewState){
    if(a.definitionId==='censer'&&a.uid.startsWith('choir/'))
      this.fallenCensers.add(a);
  }
  private resolveFallenCensers(){
    for(const a of this.fallenCensers){
      if(!a.dead||!(a.statuses.deathDrift>0)){this.fallenCensers.delete(a);continue;}
      if(a.x===a.previous.x||a.z>30)continue;
      const shell=body(a);
      for(const g of this.arena.enemies){
        if(g.dead||g.z>6||g.stagger>0||g.definitionId!=='bellpilgrim'||!g.uid.startsWith('choir/')||
          g.action?.id!=='bellpilgrim-1'||g.action.phase!=='startup')continue;
        const facing=g.action.dir,hull=body(g),x=(a.x-g.x)*facing,previous=(a.previous.x-g.x)*facing,
          edge=hull.x+shell.x;
        // Only the thrust's existing moving corpse may reach the planted
        // front edge. Mere adjacency, depth misses and late recoveries don't.
        if(previous<=edge||x>edge||x<0||Math.abs(a.y-g.y)>hull.y+shell.y)continue;
        this.fallenCensers.delete(a);
        this.interrupt(g);g.stagger=.52;g.statuses.opening=.52;pose(g,'hurt');
        const point={x:g.x+facing*hull.x,y:clamp(a.y,g.y-hull.y,g.y+hull.y),z:a.z+36};
        this.arena.emit('action',{...point,actorId:a.uid,targetId:g.uid,moveId:'ground_3',kind:'fallen-censer',phase:'shield-open',duration:.52,dir:facing});
        this.arena.emit('message',{...foot(g),actorId:g.uid,moveId:'ground_3',text:'倒炉撞盾 · 进身续斩'});
        break;
      }
    }
  }

  update(dt:number,time:number){
    this.time=time;this.resolveFallenCensers();this.field.tick(dt,time);this.signal?.tick(time);
    if(time>=this.nextFootstep){
      const player=this.arena.player;this.footsteps.push({x:player.x,y:player.y});
      if(this.footsteps.length>7)this.footsteps.shift();
      this.nextFootstep=time+.33;
    }
    const threats=this.fx.zones;
    for(const a of this.arena.enemies.slice()){
      const cue=a.companyCue;
      if(cue){cue.age=Math.max(0,time-cue.start);
        if(cue.age>=cue.duration||a.dead||a.stagger>0||a.action||a.statuses.down>0)delete a.companyCue;}
      if(a.dead||a.statuses.anchor)continue;
      if(this.syncRetainer(a)){
        // Give ground, but never issue attacks/blocks or move a hit reaction.
        if(!a.dead&&a.stagger<=0&&a.z<=(this.defs.get(a.uid)?.altitude??0)+1&&
           !(a.statuses.entering>0||a.statuses.down>0||a.statuses.stand>0||a.statuses.frozen>0)){
          a.dir=direction(a.x-this.arena.player.x,a.dir);
          a.x=clamp(a.x+a.dir*46*dt,38,this.arena.width-38);a.aiState='溃势';pose(a,'walk');
        }
        continue;
      }
      if(this.arena.holdsBoss?.(a)){pose(a,'ritual');continue;}
      const def=this.defs.get(a.uid);if(!def)continue;
      const summoner=this.summons.get(a.uid);
      if(summoner&&(summoner.owner.dead||summoner.expires<=time)){this.dismiss(a);continue;}
      if(a.statuses.entering>0){a.aiState='入场';a.vx=0;a.vy=0;pose(a,a.stagger>0?'hurt':'idle');continue;}
      const graph=this.graphFights.get(a.uid);
      if(graph?.disarmed&&!(a.statuses.bossCollapse>0))graph.disarmed=undefined;
      const observation={time,dt,self:a,player:this.arena.player,allies:this.arena.enemies,width:this.arena.width,
        difficulty:this.config.difficulty,threats,canSummon:def.reinforcement?this.freeSummonSlots(a,def)>0:undefined};
      const unseen=this.arena.player.statuses.stealth>0;
      const pressing=def.graph?.pursuit&&this.config.difficulty!=='explore';
      if(graph&&def.graph?.pursuit){
        const p=this.arena.player;
        const exposed=!unseen&&pressing&&!(a.statuses.bossCollapse>0||a.statuses.channeling||a.statuses.bossTransition>0);
        if(graph.hunt&&(!exposed||time>=graph.hunt.until||Math.abs(p.y-graph.hunt.y)>40))graph.hunt=undefined;
        graph.brain.observeRange(unseen?0:laneDistance(a,p),dt,exposed&&this.config.difficulty==='challenge');
        if(def.graph.warrant&&(!exposed||p.stagger>0||a.stagger>0||a.statuses.opening>0||this.field.brace(a)))graph.brain.clearPressure();
        graph.brain.observeTarget(exposed&&p.stagger<=0?p:undefined,dt);
        const furnace=graph.furnace;
        if(furnace&&exposed&&time>=furnace.at&&p.stagger<=0&&a.stagger<=0&&!(a.statuses.opening>0)&&
          a.action&&a.action.kind!=='ritual'&&!this.field.brace(a)&&laneDistance(a,p)<465&&
          (a.phase===2||a.hp/a.maxHp>=(def.phaseAt??.5))){
          furnace.at=time+(furnace.trial==='comb'?4.12:4.68);
          castFurnaceTrial(furnace.trial,this.arena,this.fx,a,def.damage,dt,
            (move,text)=>this.openRite(a,move,text,1.04));
        }
      }
      if(!unseen)this.director.observe(observation);
      if(def.boss&&a.phase===1&&!a.statuses.finishBurst&&a.hp/a.maxHp<(def.phaseAt??.5)){
        // Both legacy attack selectors and graph-driven bosses enter here on their actual HP
        // threshold. Key the shot by authored identity, never by renderer, graph, or sprite.
        a.phase=2;this.interrupt(a);
        const cinematic=this.arena.startBossTransition?.(a)===true;
        if(graph&&def.graph){
          if(a.statuses.bossCollapse>0&&def.phaseGate&&
            def.graph.executeTime<combatBalance.defense.execution.bossWindow){
            // Transition pauses the collapse clock. Bank one actionable
            // execution beat, so a pre-transition knockdown cannot consume
            // the entire next stance. A fresh break in phase two is untouched.
            const bank=this.config.difficulty==='challenge'?.56:this.config.difficulty==='explore'?.94:.72;
            const left=Math.min(a.statuses.bossCollapse,bank);
            a.statuses.bossCollapse=a.statuses.opening=a.stagger=left;
            a.statuses.breakGuard=Math.min(a.statuses.breakGuard||0,left+.27);
          }
          a.maxPoise=def.phaseTwoPoise??a.maxPoise;
          if(!(a.statuses.bossCollapse>0))a.poise=a.maxPoise;
          if(def.phaseGate){
            a.z=0;a.vx=0;a.vy=0;a.vz=0;
            if(!(a.statuses.bossCollapse>0)){a.stagger=0;a.statuses.opening=0;}
            this.fx.clearOwner(a.uid);
            this.dismissSummons(a);
          }
          const duration=cinematic?OATH_SHIFT_SECONDS:def.graph.transition;
          // Only the eligible oath clock governs both unlock and pose: never wait out the old
          // graph hold a second time after a heavily time-dilated shot.
          graph.transitionUntil=cinematic?undefined:time+duration;graph.readyAt=graph.transitionUntil??time;
          graph.rally=def.graph.moves.find(isMarshalRally);
          if(!cinematic)a.invulnerable=Math.max(a.invulnerable,duration);
          a.statuses.bossTransition=duration;
          pose(a,'ritual');this.arena.emit('phase',{...foot(a),actorId:a.uid,phase:'2',kind:'boss-transition',
            duration,text:def.phaseName??'誓相更迭',...(cinematic?{data:{cinematic:true}}:{})});continue;
        }
        if(!(a.statuses.bossCollapse>0))a.poise=a.maxPoise;
        if(cinematic){
          // Existing earned collapse/opening resumes after the cut; don't install the old
          // 0.68s AI-only stagger in addition to the new wall-clock director.
          a.statuses.bossTransition=OATH_SHIFT_SECONDS;
          this.fx.clearOwner(a.uid);
          pose(a,'ritual');this.arena.emit('phase',{...foot(a),actorId:a.uid,phase:'2',kind:'boss-transition',
            duration:OATH_SHIFT_SECONDS,text:def.phaseName??'誓相更迭',data:{cinematic:true}});continue;
        }
        const keepRhythm=def.id==='rootwarden'||def.id==='bellsaint';
        a.stagger=keepRhythm?Math.max(a.stagger,a.statuses.opening||0,.68):.68;
        a.invulnerable=keepRhythm?0:.44;
        pose(a,'ritual');this.arena.emit('phase',{...foot(a),actorId:a.uid,phase:'2',text:def.phaseName??'誓相更迭'});continue;
      }
      if(graph?.transitionUntil!==undefined){
        const remain=graph.transitionUntil-time;
        a.statuses.bossTransition=Math.max(0,remain);
        if(remain>1e-6){pose(a,'ritual');continue;}
        graph.transitionUntil=undefined;a.statuses.bossTransition=0;pose(a,'idle');
      }
      if(a.statuses.frozen>0&&!(a.statuses.bossCollapse>0)){a.aiState='冻僵';pose(a,'hurt');continue;}
      if(a.statuses.patrolCalling){a.aiState='传令';pose(a,'windup');continue;}
      if(a.statuses.calling){pose(a,'windup');continue;}
      if(a.statuses.channeling){pose(a,'ritual');continue;}
      if(a.statuses.shellCharge>0){pose(a,'windup');continue;}
      const m=this.attacks.get(a.uid);
      const reaction=a.statuses.bossCollapse>0||a.statuses.down>0?'knockdown':a.stagger>0?'hurt':a.statuses.stand>0?'rise':undefined;
      if(reaction&&(!m||!this.keepsHollowShieldRecovery(a,m))){
        if(reaction!=='rise')this.interrupt(a);
        pose(a,reaction);continue;
      }
      // Show the real recoil while the original recovery clock keeps moving.
      if(m){this.actionStep(a,m,dt,reaction);continue;}
      // A marshal can sound the second phase call without seeing an enemy.
      // Resolve any earned stagger first. Stealth changes the tell to the
      // marshal's own feet, never the hidden player's current position.
      if(graph?.rally&&time+1e-6>=graph.readyAt){
        const target=unseen?a:this.arena.player;
        const plan=graph.brain.choose(time,a.phase,laneDistance(a,target),move=>move===graph.rally);
        graph.rally=undefined;
        if(plan){this.startGraphBeat(a,plan,dt,target);continue;}
      }
      if(unseen){
        this.searchForHiddenPlayer(a,def,dt,time);
        continue;
      }
      const player=this.arena.player;
      if(graph&&def.graph){
        const dx=player.x-a.x,dy=player.y-a.y,distance=Math.hypot(dx,dy*1.6);
        const laneAware=!!def.graph.liveness||!!def.graph.pursuit;
        let needsAlignment=false,levelShot=false;
        const ready=time>=graph.readyAt;
        // A linked cut hasn't been telegraphed yet. Step into its lane first,
        // or abandon the unfinished string if the player has really escaped.
        // Never drag the body or the warning after a beat begins.
        if(ready&&pressing&&graph.queued&&!canThreaten(graph.queued.beat,dx,dy)){
          const beat=graph.queued.beat,hard=this.config.difficulty==='challenge';
          const level=beat.attack==='beam';
          const advance=level?0:Math.sign(dx)*Math.max(0,Math.abs(dx)-beat.range*.76);
          const gap=Math.hypot(advance,dy*1.6);
          const stride=def.speed+(hard?212:158);
          if(gap<=stride*.46&&time-graph.readyAt<.42&&def.speed>0&&
            (beat.attack==='melee'||beat.attack==='combo'||level)){
            const step=Math.min(1,stride*dt/Math.max(1,gap));
            a.x=clamp(a.x+advance*step,38,this.arena.width-38);
            a.y=clamp(a.y+dy*step,332,566);
            a.dir=direction(dx,a.dir);a.aiState='移步接击';pose(a,'run');continue;
          }
          graph.queued=undefined;
          graph.readyAt=time+.18;
          a.aiState='中断追击';pose(a,'recover');continue;
        }
        const plan=ready?(graph.queued??graph.brain.choose(time,a.phase,distance,move=>{
          const lead=move.beats.find(beat=>beat.id===move.starts);
          if(!lead||lead.attack==='summon'&&def.reinforcement&&observation.canSummon!==true)return false;
          // Short single dashes cannot stop a distant caster. A pursuit with
          // a second beat can still use its first leap to close the distance.
          if(pressing&&lead.attack==='charge'&&lead.move&&
             move.reacts!=='outreach'&&distance>lead.move+78+graph.brain.closingDistance(dx,dy,lead.windup))return false;
          if(laneAware&&!canThreaten(lead,dx,dy)){
            if(lead.attack!=='bolt'||Math.abs(dx)>=72)needsAlignment=true;
            if(lead.attack==='beam')levelShot=true;
            return false;
          }
          return true;
        })):undefined;
        if(plan){
          graph.queued=undefined;graph.sideUntil=undefined;
          this.startGraphBeat(a,plan,dt);continue;
        }
        // Close longitudinal distance or step into the fight's depth lane.
        // During the latter, hold x rather than following the player on top
        // of their silhouette while waiting for the next ready move.
        a.dir=direction(dx,a.dir);
        const approach=def.graph.liveness?.approach??pursuitRules.approach;
        const align=needsAlignment&&(levelShot||Math.abs(dx)<approach)&&Math.abs(dy)>5;
        const moving=ready&&(align||distance>approach);
        if(moving){
          const close=def.graph.pursuit&&distance>pursuitRules.far?
            (a.phase===2?pursuitRules.phaseTwoSpeed:pursuitRules.farSpeed):1;
          const pace=def.speed*(a.phase===2?(def.graph.phaseTwo?.speed??1):1);
          const challenge=this.config.difficulty==='challenge';
          // Heavy walkers can break into a run while closing a long gap.
          // Ease back down around melee reach. Never move a committed tell.
          const urgency=pressing?clamp((distance-156)/224,0,1):0;
          const sprint=pace+(challenge?200:140);
          const speed=align&&pressing?pace+(challenge?100:70):
            pace*close+Math.max(0,sprint-pace*close)*urgency;
          const step=def.speed>0?Math.min(distance,speed*dt):0;
          if(align){
            a.y+=Math.sign(dy)*Math.min(Math.abs(dy),step);
          }else{
            a.x=clamp(a.x+dx/(distance||1)*step,38,this.arena.width-38);
            a.y=clamp(a.y+dy/(distance||1)*step,332,566);
          }
        }
        // Between committed sequences, circle toward the open half of the
        // lane instead of idling on the player's toes during long cooldowns.
        if(ready&&!moving&&def.graph.pursuit&&!needsAlignment){
          if(time>=(graph.nextSide??0)){
            graph.side=a.y<408?1:a.y>488?-1:graph.side===1?-1:1;
            graph.sideUntil=time+pursuitRules.repositionTime;
            graph.nextSide=graph.sideUntil+pursuitRules.rest;
          }
          if((graph.sideUntil??0)>time&&graph.side){
            const step=def.speed*pursuitRules.sidestepSpeed*dt;
            a.y=clamp(a.y+step*graph.side,332,566);
            if(Math.abs(dx)<approach*.72)a.x=clamp(a.x-step*a.dir*.61,38,this.arena.width-38);
            a.aiState='换步封线';pose(a,'run');continue;
          }
        }
        a.aiState=moving?(align?'调整攻击线路':'逼近'):'observe';
        pose(a,moving?'run':'idle');continue;
      }
      const choice=this.escort.step(a)??this.director.decide(observation,def);
      a.aiState=choice.state;if(choice.face)a.dir=choice.face;
      if(choice.company||a.companyCue)signalCompanyStep(this.arena,a,choice,time,this.companyLast);
      if(choice.attack){
        const target=choice.target??this.arena.player,spec=committedReap(choice.attack);
        const aim={x:clamp(target.x,30,this.arena.width-30),y:clamp(target.y,332,566),z:0};
        if(spec.detonation){aim.x=a.x;aim.y=a.y;}
        if(spec.kind==='beam')aim.y=a.y;
        a.dir=direction(aim.x-a.x,a.dir);
        const rush=spec.kind==='charge'&&(spec.laneRush||isLaneRush(spec.id))?planLaneRush(a,aim,this.arena.width,a.dir,spec):undefined;
        if(rush){
          aim.x=rush.to.x;aim.y=rush.to.y;
        }else if(spec.kind==='charge'){
          const dx=aim.x-a.x,dy=aim.y-a.y,d=Math.hypot(dx,dy*1.6)||1;
          const travel=(spec.speed??520)*spec.active;
          aim.x=clamp(a.x+(dx||(!dy?a.dir:0))/d*travel,40,this.arena.width-40);
          aim.y=clamp(a.y+dy/d*travel,332,566);
        }
        a.target={x:aim.x,y:aim.y};
        const start=foot(a),bounded=spec.kind==='charge'&&
          (capsLegacyFirstChapterCharge(spec.id)||spec.id==='brineknight-1');
        // The trench and rib-bridge ice beasts keep their original travel
        // and the exact endpoints players see, without hits outside the tell.
        const namedIceLane=a.uid==='trench/mob1'||a.uid==='ribs/mob1';
        const iceLane=spec.id==='icecharger-0'&&namedIceLane;
        const laneEnd=iceLane?aim:bounded?clampLegacyWarningToRoomWall(start,aim,this.arena.width):undefined;
        const m:Attack={spec:rush?{...spec,active:rush.duration}:spec,age:0,start,target:aim,dir:a.dir,
          fired:false,contacts:new Set(),active:true,landed:false,opening:false,rush,laneEnd};
        this.attacks.set(a.uid,m);a.vx=0;a.vy=0;a.statuses.armorShown=0;a.statuses.opening=0;a.cooldowns[spec.id]=spec.cooldown;
        this.mark(a,m,dt);this.actionStep(a,m,0);
        if(def.individualFootwork&&this.config.difficulty!=='explore')
          this.escort.start(this.arena,this.defs,a,spec,time);
        continue;
      }
      const speed=def.speed*(a.statuses.slow>0?1-(a.statuses.slowPower||.28):1);
      a.x=clamp(a.x+choice.x*speed*dt,38,this.arena.width-38);a.y=clamp(a.y+choice.y*speed*.73*dt,332,566);
      if(def.altitude&&a.vz<=0){
        const hover=def.altitude+Math.sin(time*2.7+a.x*.013)*4;
        // Allow a moth to visibly lift off again instead of popping back to its hover height.
        if(def.id==='moth'&&a.z<=def.altitude+4){a.z=Math.min(hover,a.z+dt*240);a.vz=0;}
        else if(a.z<=def.altitude){a.z=hover;a.vz=0;}
      }
      pose(a,Math.abs(choice.x)+Math.abs(choice.y)>.1?'run':'idle');
    }
    this.separateCrowd(dt);
  }
  private freeSummonSlots(owner:ActorViewState,def:BossDefinition):number{
    const rule=def.reinforcement;
    if(!rule)return 0;
    let inField=0,owned=0;
    for(const enemy of this.arena.enemies){
      if(enemy.dead||!enemy.statuses.temporary||enemy.statuses.anchor)continue;
      inField++;
      if(this.summons.get(enemy.uid)?.owner===owner)owned++;
    }
    return Math.max(0,Math.min(rule.fieldLimit-inField,rule.limit-owned));
  }
  private dismiss(a:ActorViewState){
    this.interrupt(a);this.fx.clearOwner(a.uid);
    a.dead=true;a.hp=0;a.vx=0;a.vy=0;a.vz=0;pose(a,'dead');
    this.summons.delete(a.uid);
  }
  private dismissSummons(owner:ActorViewState){
    for(const actor of this.arena.enemies){
      if(!actor.dead&&this.summons.get(actor.uid)?.owner===owner)this.dismiss(actor);
    }
  }
  private searchForHiddenPlayer(a:ActorViewState,def:BossDefinition,dt:number,time:number){
    const cfg=ENEMY_STEALTH_RESPONSE;
    const patrol=this.arena.width*.5+Math.cos(time*cfg.patrolRate)*this.arena.width*cfg.patrolWidth;
    const sight=a.target??{x:a.x,y:a.y};
    const dx=(a.boss?patrol:sight.x)-a.x,dy=(a.boss?cfg.patrolLane:sight.y)-a.y;
    const distance=Math.hypot(dx,dy);
    if(distance<cfg.stopDistance||!def.speed){
      a.aiState='搜寻';pose(a,'idle');return;
    }
    const step=Math.min(distance,def.speed*(a.boss?cfg.bossSpeed:cfg.normalSpeed)*dt);
    a.x=clamp(a.x+dx/distance*step,38,this.arena.width-38);
    a.y=clamp(a.y+dy/distance*step,332,566);
    a.dir=direction(dx,a.dir);a.aiState='巡弋';pose(a,'run');
  }
  private startGraphBeat(a:ActorViewState,plan:GraphActive,dt:number,p=this.arena.player){
    const spec=attackForBeat(plan.move,plan.beat),start=foot(a);
    const fight=this.graphFights.get(a.uid)!;
    // A sealed lane makes ONE clearly named weapon attack heavier. Never
    // consume it on the same string, an existing field, a flurry or a ritual.
    if(fight.hunt&&plan.move.starts===plan.beat.id&&
       (spec.kind==='melee'||spec.kind==='charge'||spec.kind==='beam')&&!plan.beat.afterimage){
      fight.hunt=undefined;
      spec.name='追猎 · '+spec.name;
      spec.damage=Math.round(spec.damage*1.65);
      spec.windup+=.14;
    }
    if(plan.move.counterHint&&plan.beat.id===plan.move.starts)
      this.arena.emit('message',{...start,actorId:a.uid,moveId:spec.id,kind:'ritual-hint',text:plan.move.counterHint});
    if(spec.kind==='ritual'&&spec.mechanic?.startsWith('night-'))nightApproach(spec,laneDistance(p,a));
    if(spec.mechanic?.startsWith('cross-sluice'))spec.windup+=Math.max(0,laneDistance(p,a)-110)/260;
    if(spec.kind==='ritual'&&aftermathKey(a.definitionId)){
      // A ranged fighter must have time to reach a back plate, strike the
      // forge or bait the echo before its final, locked 830 ms.
      const extra=Math.max(0,laneDistance(p,a)-110)/265;
      if(spec.mechanic==='raft'||spec.mechanic==='veil'||spec.mechanic==='ladle')spec.windup+=extra;
    }
    const phaseTwo=a.phase===2?this.defs.get(a.uid)?.graph?.phaseTwo:undefined;
    if(phaseTwo)spec.damage=Math.round(spec.damage*phaseTwo.damage);
    a.dir=direction(p.x-a.x,a.dir);
    const aim={x:p.x,y:spec.kind==='beam'?a.y:p.y,z:0};
    // Lock here, before the windup event. Shot, sprite and telegraph all
    // receive the same aim even if the player reverses on the next frame.
    if(this.config.difficulty!=='explore'&&this.defs.get(a.uid)?.graph?.pursuit&&
        !plan.beat.footprint&&
        (spec.kind==='bolt'||spec.kind==='slam'||spec.kind==='charge')){
      const lead=this.graphFights.get(a.uid)!.brain.intercept(this.time,spec,this.config.difficulty==='challenge');
      if(lead){
        const x=clamp(aim.x+lead.x,38,this.arena.width-38);
        if(spec.kind!=='bolt'||(x-a.x)*a.dir>=72)aim.x=x;
        aim.y=clamp(aim.y+lead.y,332,566);
        a.dir=direction(aim.x-a.x,a.dir);
      }
    }
    if(plan.beat.move){
      const dx=aim.x-a.x,dy=(aim.y-a.y)*1.6,length=Math.hypot(dx,dy)||1;
      const travelX=(dx||dy?dx/length:a.dir)*plan.beat.move,travelY=dy/length*plan.beat.move/1.6;
      let fraction=1,left=40,right=this.arena.width-40;
      if(plan.beat.wallRecovery||(travelY!==0&&travelX!==0)){
        // Stop on the FIRST edge along the committed ray. Independently clamping
        // X/Y turned a diagonal into a different lane and slowed short charges.
        const edgeTime=(at:number,by:number,lo:number,hi:number)=>
          by>0?(hi-at)/by:by<0?(lo-at)/by:Infinity;
        // Walking/knockback can plant a foot slightly outside a charge rail.
        // Facing out means immediate impact there, not a backwards teleport.
        left=Math.min(left,a.x);right=Math.max(right,a.x);
        const first=Math.min(edgeTime(a.x,travelX,left,right),edgeTime(a.y,travelY,332,566));
        fraction=clamp(first,0,1);
        if(plan.beat.wallRecovery){
          plan={...plan,wall:first<=1};
          spec.active*=fraction;
        }
      }
      aim.x=clamp(a.x+travelX*fraction,left,right);aim.y=clamp(a.y+travelY*fraction,332,566);
    }
    const m:Attack={graph:plan,spec,age:0,start,target:aim,dir:a.dir,fired:false,contacts:new Set(),active:true,landed:false,opening:false};
    a.target={x:aim.x,y:aim.y};a.vx=0;a.vy=0;a.statuses.opening=0;
    this.attacks.set(a.uid,m);this.mark(a,m,dt);this.actionStep(a,m,0);
  }
  private separateCrowd(dt:number){
    const live=this.arena.enemies.filter(e=>!e.dead&&!e.statuses.anchor);
    for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
      const a=live[i],b=live[j];if(Math.abs(a.z-b.z)>72)continue;
      const dx=b.x-a.x,dy=(b.y-a.y)*1.6,distance=Math.hypot(dx,dy);
      const radius=a.boss||b.boss?82:54;if(distance>=radius)continue;
      const moveA=!a.boss&&!a.action,moveB=!b.boss&&!b.action;if(!moveA&&!moveB)continue;
      const push=Math.min((radius-distance)/(moveA&&moveB?2:1),dt*108);
      const ux=distance>0?dx/distance:0,uy=distance>0?dy/distance:(a.uid<b.uid?1:-1);
      if(moveA){a.x=clamp(a.x-ux*push,38,this.arena.width-38);a.y=clamp(a.y-uy*push/1.6,332,566);}
      if(moveB){b.x=clamp(b.x+ux*push,38,this.arena.width-38);b.y=clamp(b.y+uy*push/1.6,332,566);}
    }
    // Preserve the player's chosen foot point. The free enemy makes room, while a
    // committed attacker, flying target, or stationary practice fixture holds its mark.
    const p=this.arena.player;
    for(const e of live){
      if(e.action||e.stagger||e.statuses.down||e.boss||!this.defs.get(e.uid)?.speed||Math.abs(e.z-p.z)>48)continue;
      const dx=e.x-p.x,dy=(e.y-p.y)*1.6,dist=Math.hypot(dx,dy),space=e.elite?43:35;
      if(dist>=space)continue;
      const push=Math.min(space-dist,dt*112);
      e.x=clamp(e.x+(dist?dx/dist:-e.dir)*push,38,this.arena.width-38);
      e.y=clamp(e.y+(dist?dy/dist:0)*push/1.6,332,566);
    }
  }
  private meleeCeiling(a:ActorViewState,s:EnemyAttackSpec):number|'caster'{
    // The path hound and Herl's summoned hound use the planted body's top, not
    // the taller generic swing ceiling. This is shared by damage and its projection.
    const low=s.id==='thornhound-0'||s.id==='thornhound-1'&&(
      a.uid==='path/mob1'||a.statuses.temporary&&a.uid.startsWith('chief/chief-shade-')&&
      this.defs.get('chief/chief')?.id==='rootwarden');
    return low||s.laneRush?'caster':115;
  }
  private markReap(a:ActorViewState,m:Attack,untilStrike:number,tick:number){
    const s=m.spec,delay=Math.max(0,untilStrike)+tick;
    this.fx.zone({kind:'tell-combo',owner:a,x:m.start.x,y:m.start.y,radius:Math.min(s.range,150),
      warningContact:parryable(s)?'guard':'danger',warningMelee:{top:this.meleeCeiling(a,s),sweep:REAP_SWEEP},width:s.range,depth:s.depth,dir:m.dir,element:'physical',move:s.id,delay,duration:delay+REAP_SWEEP,
      endX:m.target.x,endY:m.target.y,color:s.color||'#df8258',cancel:()=>a.dead||!m.active});
  }
  private kilnBowFront(a:ActorViewState,s:EnemyAttackSpec):number|undefined{
    // A held bow is not a long sword. The authored active edge is inside
    // 64 world units; a receiver can still overlap it with its actual body.
    if(s.id==='cinderbow-1'&&a.uid==='kiln/mob1')return 64+body(this.arena.player).x;
    return undefined;
  }
  private mark(a:ActorViewState,m:Attack,tick:number){
    const s=m.spec;
    this.arena.emit('action',{...foot(a),actorId:a.uid,moveId:s.id,kind:s.kind,phase:'windup',text:s.name,
      duration:s.windup,targetX:m.target.x,targetY:m.target.y,dir:m.dir,element:'physical',color:s.color||a.color});
    if(s.id==='rootwarden-3')this.arena.emit('message',{...foot(a),actorId:a.uid,moveId:s.id,text:'棘环将至 · 向内闪过可反击'});
    if(s.kind==='ritual'){this.ritual(a,m,tick);return;}
    if(m.graph?.beat.footprint==='tracking-cracks'){
      // The counter's first root is tied to the weapon release. Existing
      // independent crack volleys run from the field's own birth clock.
      this.trackGraphCracks(a,m,m.graph.move.reacts==='clash'?tick:0);return;
    }
    if(m.graph?.beat.afterimage&&!m.graph.wall)this.markAfterimage(a,m,m.graph.beat.afterimage,tick);
    if(isReapingDouble(s.id)){this.markReap(a,m,s.windup,tick);return;}
    const markedEnd=m.laneEnd??m.target,bowFront=this.kilnBowFront(a,s);
    // The graphics clock consumes this birth step; the attached attack is
    // still at zero age. Don't erase the final live melee contact one step
    // early, nor paint the active warning before the attack is active.
    const bailiffBeam=s.id==='mute_bailiff-1';
    const marketBoard=s.id==='bellpilgrim-1'&&a.uid==='market/mob0';
    // A still-interruptible Starseer must not flash or sound its locked impact.
    const gateStarfall=s.id==='starseer-0'&&a.uid==='namegate/mob1';
    // Herl's normal ground thrust follows the impact frame, not the
    // earlier mark clock. His distant thorn and separate rite keep theirs.
    const herlSlam=s.id==='rootwarden-1'&&a.uid==='chief/chief';
    const birthBeat=m.rush||m.laneEnd||m.graph?.beat.wallRecovery||m.graph?.move.reacts==='clash'||m.graph?.move.reacts==='pressure'||s.kind==='melee'||s.kind==='combo'||bailiffBeam||marketBoard||gateStarfall||herlSlam?tick:0;
    const aimed=s.kind==='slam',rad=s.radius??(aimed?DEFAULT_SLAM_RADIUS:s.kind==='ring'?s.range:Math.min(s.range,150));
    if(s.kind==='bolt'){
      const socket=foeReleaseSocket(a,s.id,s.kind),origin={x:a.x+m.dir*socket.x,y:a.y,z:a.z+socket.z};
      const aim={...m.target,z:58},speed=s.speed??410,count=s.projectiles??1,range=s.range+180;
      // The kiln's heavy ashbone cleaver can get in the way of an already
      // committed shot. Idle bodies are not portable shields in every room.
      const kilnCover=s.id==='cinderbow-0'&&a.uid==='kiln/mob1'?{
        targets:()=>this.arena.enemies.filter(e=>!e.dead&&e.uid.startsWith('kiln/')&&e.definitionId==='ashbone'
          &&e.action?.id==='ashbone-0'&&e.action.phase==='active'),
        entry:cleaverArrowEntry,
        contact:(e:ActorViewState,point:Vec3)=>{
          this.interrupt(e);e.stagger=Math.max(e.stagger,.43);e.hitFlash=.075;
          this.arena.emit('action',{...point,actorId:a.uid,targetId:e.uid,moveId:s.id,phase:'intercept',kind:'bolt-cover',element:'physical',dir:m.dir});
          this.arena.emit('message',{...foot(e),actorId:e.uid,moveId:s.id,text:'柴刀挡箭 · 亡卒失势'});
        },
      }:undefined;

      m.bolts=Array.from({length:count},(_,i)=>({
        kind:'enemy-bolt',origin,aim,face:m.dir,speed,range,radius:12,
        spread:(i-(count-1)/2)*(s.spread??.15)*speed,color:a.color,hit:this.enemyHit(a,m),cover:kilnCover
      }));
      const harpoon=s.id==='harpooner-0',boltBirth=harpoon?tick:0;
      for(const shot of m.bolts){
        const endX=clamp(origin.x+m.dir*range,18,this.arena.width-18),velocity=shotVelocity(shot);
        const flight=Math.abs(endX-origin.x)/speed,widow=s.id==='tidalwidow-1',p=this.arena.player;
        const boltFootprint:NonNullable<ZoneViewState['boltFootprint']>=shotGroundExtents(p,shot.radius);
        if(widow){
          // The high volley does not threaten grounded feet until the
          // projectiles descend. Collisions on the last wall-crossing step
          // are tested before the shot is removed; still respect its lifetime.
          const wallSeconds=Math.max(0,((m.dir<0?18:this.arena.width-18)-origin.x)/velocity.x);
          const last=Math.min(range/speed,tick*(Math.floor(wallSeconds/tick)+1));
          boltFootprint.floorLeg=shotGroundLeg(origin,velocity,last,p,shot.radius);
        }
        this.fx.zone({kind:'tell-bolt',owner:a,x:origin.x,y:origin.y,originZ:origin.z,radius:12,width:range,depth:12,
          endX,endY:origin.y+velocity.y*flight,dir:m.dir,element:'physical',move:s.id,
          // A field advances on its birth tick; the harpoon animation doesn't.
          // Paint the whole threatened foot slab and brighten on actual release.
          delay:s.windup+boltBirth,duration:s.windup+s.active+boltBirth,
          boltFootprint,warningContact:parryable(s)?'guard':'danger',warningFlight:{vx:velocity.x,vy:velocity.y,vz:velocity.z,seconds:Math.min(flight,range/speed),radius:shot.radius},
          color:s.color||a.color,cancel:()=>a.dead||!m.active});
      }
    }else this.fx.zone({kind:'tell-'+s.kind,warningContact:s.kind==='summon'?'none':parryable(s)?'guard':'danger',owner:a,x:aimed?m.target.x:a.x,y:aimed?m.target.y:a.y,radius:rad,
      // Ordinary melee fallback adds 17 at the front. Keep its edge aligned
      // when the visible bow no longer uses the borrowed long-sword reach.
      width:m.rush?.span??(bowFront===undefined?s.range:bowFront-17),depth:m.rush?.halfWidth??(aimed||s.kind==='ring'?rad/1.65:s.kind==='charge'?s.depth*1.45:s.depth),
      dir:m.dir,element:'physical',move:s.id,
      // The beam may catch a grounded body just behind its source.
      ...(bailiffBeam?{beamRear:body(this.arena.player).x}:{}),
      ...(s.id==='moth-0'&&m.rush?{originZ:m.start.z}:{}),
      ...(s.detonation?{detonation:true as const}:{}),
      ...(s.kind==='ring'?{warningNovaLife:m.graph?.beat.footprint==='crown-gaps'?s.active:.55}:{}),
      ...(['melee','combo','charge'].includes(s.kind)?{warningMelee:{top:this.meleeCeiling(a,s),
        sweep:s.id===BELL_SCYTHE_ID?BELL_SCYTHE_SWEEP:s.kind==='combo'?Math.min(s.interval??.23,s.active):s.active}}:{}),
      ...(s.kind==='combo'?{warningBeat:{interval:s.interval??(s.id===BELL_SCYTHE_ID?.29:.23),count:s.hits??(s.id===BELL_SCYTHE_ID?3:2)}}:{}),
      ...(m.rush?{warningRush:m.rush}:s.kind==='charge'?{warningCharge:{toX:m.target.x,toY:m.target.y,seconds:s.active,depth:s.depth}}:{}),
      // Effects advances on the spawn tick while the attack remains at age zero.
      // Charge warning and strike must gain and lose danger on the same ticks.
      delay:s.windup+birthBeat,duration:s.windup+s.active+birthBeat,
      endX:markedEnd.x,endY:markedEnd.y,color:s.color||'#df8258',cancel:()=>a.dead||!m.active});
    if(s.id==='rootwarden-thorn'){
      // The distant thorn stays at the observed foot point. The raised roots
      // pulse twice; walking a lane during the long tell avoids all three hits.
      const first=s.windup+.68,hit=this.enemyHit(a,m),radius=76;
      const pulse=this.fx.zone({owner:a,kind:'ritual-circle',warningContact:'danger',move:s.id,dir:m.dir,element:'physical',color:s.color,x:m.target.x,y:m.target.y,
        radius,depth:46,delay:first,duration:first+.79,count:2,interval:.72,cancel:()=>a.dead||!m.active&&!m.fired,
        pulse:()=>this.fx.radial(m.target.x,m.target.y,radius,61,{...hit,amount:hit.amount*.53,heavy:false,knock:12,parryable:false})});
      // Like the opening slam, these two radial pulses hit padded ground,
      // unlike a scripted ritual ellipse. Leave the original pulse clock alone.
      pulse.groundContactAxes=slamWarningAxes(radius);
    }
    if(aimed)for(const beat of aftershockTimeline(s.id,m.target,this.arena.width)){
      const delay=s.windup+beat.at,hit=this.enemyHit(a,m);
      const echo=this.fx.zone({owner:a,kind:'ritual-circle',warningContact:'danger',move:s.id,dir:m.dir,element:'physical',color:s.color||a.color,x:beat.x,y:beat.y,
        radius:beat.radius,depth:beat.depth,delay,duration:delay+beat.duration,cancel:()=>a.dead||!m.active&&!m.fired,
        pulse:()=>this.fx.radial(beat.x,beat.y,beat.radius,96,{...hit,amount:hit.amount*beat.damageScale,parryable:false})});
      echo.groundContactAxes=slamWarningAxes(beat.radius);
    }
  }
  /** A second, independent contact is announced with the first. It never
   * follows later movement. A wall crash extinguishes the beast's fire path. */
  private markAfterimage(a:ActorViewState,m:Attack,kind:NonNullable<GraphBeat['afterimage']>,tick:number){
    const p=this.arena.player,s=m.spec,move=s.id+'-trace';
    const split=kind==='split',circle=kind==='fracture';
    const from=split?{x:p.x,y:332}:circle?m.target:m.start;
    const to=split?{x:p.x,y:566}:m.target;
    const dx=to.x-from.x,dy=to.y-from.y,span=Math.hypot(dx,dy);
    const radius=circle?122:span,depth=circle?radius/1.65:split?55:67;
    const delay=s.windup+(circle?.56:split?.68:.72)+tick;
    const cancel=()=>a.dead||p.dead||a.statuses.bossCollapse>0||a.statuses.bossTransition>0||(!m.active&&!m.fired);
    const element=kind==='wake'?'fire':circle?'frost':'arcane';
    const at=this.fx.zone({owner:a,move,kind:circle?'ritual-circle':'ritual-line',dir:m.dir,
      x:from.x,y:from.y,endX:to.x,endY:to.y,radius,depth,element,
      color:a.color,warningContact:'danger',delay,duration:delay+.16,cancel,pulse:()=>{
        if(cancel()||p.z>=40)return;
        const x=p.x-from.x,y=p.y-from.y;
        const u=clamp((x*dx+y*dy)/(span*span||1),0,1);
        if(circle?Math.hypot(x,y*1.65)>radius:Math.hypot(x-u*dx,(y-u*dy)*1.45)>depth)return;
        const before=p.hp;
        this.arena.hit(p,{attacker:a,move,dir:m.dir,element,
          amount:Math.round(s.damage*(circle?1.12:split?1.22:.65)),poise:14,knock:90,parryable:false});
        if(p.hp<before)this.sealDuelWound(a);
      }});
    if(circle)at.groundContactAxes={x:radius,y:depth};
  }
  private enemyHit(a:ActorViewState,m:Attack):Hit{
    const s=m.spec;return {attacker:a,move:s.id,dir:m.dir,element:s.detonation?'fire':'physical',amount:s.damage,
      poise:15,knock:s.kind==='charge'?205:90,heavy:a.boss||s.kind==='slam',parryable:parryable(s)};
  }
  private actionStep(a:ActorViewState,m:Attack,dt:number,reaction?:ActorPose){
    const s=m.spec,before=m.age;m.age+=dt;
    // The final windup tick commits the breath. Afterwards the player can
    // step off without dragging the line away from the clasp.
    if(m.trackRitualAim){
      m.trackRitualAim();
      if(m.age+1e-6>=s.windup)m.trackRitualAim=undefined;
    }
    const phase=m.age<s.windup?'startup':m.age<s.windup+s.active?'active':'recovery';
    const recovery=phase==='recovery'&&m.graph?(m.graph.wall&&m.graph.beat.wallRecovery?
      m.graph.beat.wallRecovery:!m.landed&&m.graph.beat.missRecovery?m.graph.beat.missRecovery:s.recovery):
      phase==='recovery'&&!m.landed&&s.missRecovery?s.missRecovery:
      s.recovery+(phase==='recovery'&&!m.landed&&s.id==='rootwarden-2'?.24:0);
    const total=s.windup+s.active+recovery;
    const dive=s.id==='moth-0';
    if(s.kind==='charge'&&m.age>=s.windup){
      const u=s.active>0?clamp((m.age-s.windup)/s.active,0,1):1;
      a.x=m.start.x+(m.target.x-m.start.x)*u;a.y=m.start.y+(m.target.y-m.start.y)*u;
      if(dive){a.z=m.start.z*(1-u);a.vz=0;}
    }else if(dive){
      // Only this committed animation overrides gravity. A real interrupt still drops the moth.
      a.z=m.start.z;a.vz=0;
    }
    if(dive&&phase==='recovery'&&before<s.windup+s.active&&m.start.z>8)
      this.arena.emit('land',{...foot(a),actorId:a.uid,moveId:s.id});
    const danger=!parryable(s)&&s.kind!=='summon'&&s.kind!=='ritual';
    const dangerCue=s.windup-.15;
    if(s.mechanic===nightReflection&&before<dangerCue&&m.age>=dangerCue)
      this.arena.emit('sound',{...foot(a),actorId:a.uid,moveId:s.id,kind:nightReflection,phase:'prepare'});
    if(danger&&before<dangerCue&&m.age>=dangerCue)
      this.arena.emit('sound',{...foot(a),actorId:a.uid,moveId:s.id,kind:'enemy-danger',phase:'prepare'});
    a.action={id:s.id,name:s.name,kind:s.kind,phase,parryable:parryable(s),elapsed:m.age,duration:total,startup:s.windup,active:s.active,
      ...(danger?{unparryable:true as const}:{}),...(m.graph?{graphPose:m.graph.beat.pose}:{}),
      ...(this.config.waves&&a.tier==='elite'&&s.kind==='combo'?{repeatInterval:s.interval??.39}:{}),
      recovery,dir:m.dir,hit:m.contacts.size>0,progress:clamp(m.age/total,0,1)};
    a.aiState=phase==='startup'?'windup':phase==='active'?'attack':'recover';pose(a,reaction??(phase==='startup'?'windup':phase==='recovery'?(m.graph?.wall?'knockdown':'recover'):s.kind==='ritual'?'ritual':'attack'));
    if(m.age>0&&m.graph?.beat.footprint==='tracking-cracks')this.trackGraphCracks(a,m);
    if(m.age>=s.windup&&!m.fired){this.escort.release(a);m.fired=true;this.release(a,m);}
    if(s.detonation&&!m.active)return;
    if(this.config.waves&&a.tier==='elite'&&s.kind==='combo'&&before<s.windup+(s.interval??.39)&&m.age>=s.windup+(s.interval??.39))
      this.arena.emit('action',{...foot(a),actorId:a.uid,moveId:s.id,kind:'combo',phase:'strike',dir:m.dir,data:{beat:2}});
    const reap=isReapingDouble(s.id),interval=s.interval??.29;
    if(reap&&before<s.windup+REAP_SWEEP&&m.age>=s.windup+REAP_SWEEP)
      this.markReap(a,m,s.windup+interval-m.age,dt);
    if(reap&&before<s.windup+interval&&m.age>=s.windup+interval)
      this.arena.emit('action',{...foot(a),actorId:a.uid,moveId:s.id,kind:s.kind,phase:'strike',
        targetX:m.target.x,targetY:m.target.y,dir:m.dir,data:{beat:2}});
    const scythe=s.id===BELL_SCYTHE_ID?bellScytheBeat(m.age-s.windup,interval,s.hits??3):undefined;
    if(phase==='active'&&(!reap||reapBeat(m.age-s.windup,interval)!==0)&&(!scythe||scythe.live)){
      const hit=this.enemyHit(a,m),p=this.arena.player;
      if(['melee','combo','charge'].includes(s.kind)){
        const beat=scythe?.beat??(s.kind==='combo'?Math.min(s.hits??2,Math.floor((m.age-s.windup)/(s.interval??.23))+1):1);
        const dx=(p.x-a.x)*m.dir,reach=s.kind==='charge'?61:s.range;
        const bowFront=this.kilnBowFront(a,s);
        let frontOverlap=true;
        if(bowFront!==undefined){
          const last=(p.previous.x-a.previous.x)*m.dir;
          const start=clamp((s.windup-before)/(m.age-before),0,1);
          // Consider only the active portion of this step's overlap. A
          // frame crossing the deadline doesn't get old startup reach.
          frontOverlap=Math.min(dx,last+(dx-last)*start)<=bowFront;
        }
        const contact=m.rush?laneRushContact(m.rush,p,before-s.windup,m.age-s.windup):
          dx>=-28&&dx<=reach+17&&frontOverlap&&Math.abs(p.y-a.y)<=s.depth;
        // Keep the legacy travelling body, but don't hit beyond the announced cap.
        const cap=m.laneEnd??(s.id==='bellpilgrim-1'?m.target:undefined);
        const summonedTideDive=s.id==='drownedglider-0'&&
          !!a.statuses.temporary&&a.uid.startsWith('chief/chief-shade-')&&
          this.defs.get('chief/chief')?.id==='tidalwidow';
        const visible=(!cap||insideMarkedGroundLane(m.start,cap,p,s.depth))&&
          (!summonedTideDive||withinTideDiveTell(m.start,m.target,p));
        const ceiling=this.meleeCeiling(a,s),top=ceiling==='caster'?a.z+body(a).height:ceiling;
        // A descending moth doesn't leave an invisible upper hitbox behind.
        // Require full separation throughout the step; a crossing can hit.
        const overScriptDive=dive&&a.uid==='script/mob2'&&
          Math.min(p.previous.z,p.z)>Math.max(a.previous.z,a.z)+body(a).height;
        // The path's planted chop and these dragged cuts only swing forward.
        // Keep shoulder overlap and crossings, not the wholly trailing box.
        const forwardCleaver=a.uid==='path/mob0'&&(s.id==='ashbone-0'||s.id==='ashbone-1')||
          a.uid==='kiln/mob0'&&s.id==='ashbone-1';
        const behindCleaver=forwardCleaver&&
          Math.max(dx,(p.previous.x-a.previous.x)*m.dir)<-body(p).x;
        if(!m.contacts.has(beat)&&contact&&visible&&!behindCleaver&&!overScriptDive&&p.z<top){
          m.contacts.add(beat);
          const landed=this.arena.hit(p,hit);m.landed=landed||m.landed;
          if(landed&&!p.dead&&m.graph?.beat.footprint==='throw'){p.vx=m.dir*680;p.vz=230;}

        }
      }
    }
    if(!m.active)return;
    if(phase==='recovery'&&!m.opening){
      m.opening=true;
      if((m.graph?.wall&&m.graph.beat.wallRecovery)||(!m.landed&&(m.graph?!!m.graph.beat.missRecovery:s.kind==='charge'||s.kind==='melee'||s.kind==='combo'))){
        a.statuses.opening=recovery;
        if(m.graph?.wall)this.arena.emit('land',{...foot(a),actorId:a.uid,moveId:s.id,kind:'wall-impact',dir:m.dir});
        this.arena.emit('action',{...foot(a),actorId:a.uid,moveId:s.id,phase:'opening',kind:s.kind,dir:a.dir,duration:recovery});
        if(s.id==='rootwarden-2')this.arena.emit('message',{...foot(a),actorId:a.uid,moveId:s.id,text:'赫尔冲锋落空 · 追击破绽'});
      }
    }
    if(m.age>=total){
      this.interrupt(a,true);a.aiState='observe';pose(a,reaction??'idle');
      const graph=this.graphFights.get(a.uid),active=m.graph;
      if(graph&&active){
        const p=this.arena.player,now=this.time;
        if(this.config.difficulty!=='explore'&&(s.kind==='charge'||s.kind==='melee'||s.kind==='combo'))
          graph.brain.noteSwing(now,m.landed);
        const read=graph.brain.read(now,Math.hypot(p.x-a.x,(p.y-a.y)*1.6),m.landed);
        read.dodged||=active.read.dodged;read.healed||=active.read.healed;
        const liveness=this.defs.get(a.uid)?.graph?.liveness;
        const beatCount=(active.beatCount??0)+1;
        const next=(!liveness||beatCount<liveness.maxBeats)?nextGraphBeat(active.move,active.beat,read):undefined;
        if(next)graph.queued={move:active.move,beat:next,read,beatCount};
        graph.readyAt=now+(next?0:(liveness?.afterBeat??.12));
      }
    }
  }
  private trackGraphCracks(a:ActorViewState,m:Attack,birth=0){
    const s=m.spec, p=this.arena.player, hit=this.enemyHit(a,m),r=s.radius??104;
    for(const [i,at] of [0,.28,.56].entries()){
      if(m.age+1e-6<at||m.contacts.has(i))continue;
      m.contacts.add(i);
      const {x,y}=p.statuses.stealth>0?m.target:p,lag=.8+birth;
      this.fx.zone({kind:'graph-crack',warningContact:hit.parryable?'guard':'danger',owner:a,x,y,radius:r,depth:r/1.65,dir:m.dir,element:'physical',move:s.id,
        delay:lag,duration:lag+.23,color:s.color??a.color,cancel:()=>a.dead||!m.active,
        pulse:()=>this.fx.radial(x,y,r,68,hit)});
    }
  }
  private release(a:ActorViewState,m:Attack){
    const s=m.spec,hit=this.enemyHit(a,m),p=this.arena.player;
    this.arena.emit('action',{...foot(a),actorId:a.uid,moveId:s.id,kind:s.kind,phase:'strike',targetX:m.target.x,targetY:m.target.y,dir:m.dir});
    if(m.graph?.beat.footprint==='tracking-cracks')return;
    if(s.kind==='bolt'){
      for(const shot of m.bolts??[])this.fx.shoot(shot);
    }else if(s.kind==='beam')this.fx.beam(m.start,m.dir,s.range,s.depth*.52,hit);
    else if(s.kind==='slam'){
      const radius=s.radius??DEFAULT_SLAM_RADIUS;
      this.fx.radial(m.target.x,m.target.y,radius,s.detonation?.height??88,hit);
      if(s.detonation){this.detonate(a,m,radius);return;}
      if(s.id==='censer-0'){
        // The same pulse can shake a confession board but never takes an
        // enemy's health or steals the player's kill. Test the painted ellipse.
        const duration=.86*content.difficulties[this.config.difficulty].recovery;
        for(const guard of this.arena.enemies){
          if(guard.definitionId!=='bellpilgrim'||guard.dead||guard.z>88||guard.stagger>0||
             guard.statuses.down>0||guard.statuses.stand>0||laneDistance(guard,m.target)>radius)continue;
          this.interrupt(guard);guard.stagger=duration;guard.statuses.opening=Math.max(guard.statuses.opening||0,duration);
          pose(guard,'hurt');
          this.arena.emit('action',{...foot(guard),actorId:a.uid,targetId:guard.uid,moveId:s.id,phase:'shield-open',kind:'slam',duration});
          this.arena.emit('message',{...foot(guard),actorId:guard.uid,moveId:s.id,text:'香炉震开告解板 · 趁隙追斩'});
        }
      }
    }
    else if(s.kind==='ring'){
      let touched=false,crossed=false,won=false,previousFront=0;const radius=s.radius??s.range;
      // The tell, the expanding ring and its damage share the committed origin.
      // A Winter Well can pull the caster between those beats without moving the strike.
      const gap=m.graph?.beat.footprint==='crown-gaps'?Math.atan2(m.target.y-m.start.y,(m.target.x-m.start.x)*.62)+.56:undefined;
      const ring=this.fx.zone({owner:a,warningContact:hit.parryable?'guard':'danger',kind:gap===undefined?'ring':'graph-crown',move:s.id,x:m.start.x,y:m.start.y,radius,depth:radius*.61,dir:m.dir,element:'physical',color:a.color,
        delay:0,duration:gap===undefined?.55:s.active,every:(_dt,t)=>{
          const footDistance=laneDistance(p,m.start),front=t*radius,edge=footDistance-front;
          const angle=Math.atan2((p.y-m.start.y)/.61,p.x-m.start.x);
          const sheltered=gap!==undefined&&Math.abs(Math.sin(angle-gap))<Math.sin(.29);
          if(!touched&&!sheltered&&p.z<43&&Math.abs(edge)<ENEMY_NOVA_HALF_BAND)touched=this.arena.hit(p,hit);
          if(s.id==='rootwarden-3'&&m.active&&!a.dead&&!p.dead&&!touched&&!won){
            const priorDistance=laneDistance(p.previous,m.start),evading=p.invulnerable>0&&
              (p.action?.id==='dodge'||p.action?.id==='mage_blink');
            // Advance through the live front, not just wait for it to travel through
            // your feet. A blink may cross between frame endpoints, just like a roll.
            if(edge>0)crossed=false;
            else if(priorDistance-previousFront>0&&priorDistance-footDistance>1&&(evading||p.z>=43))crossed=true;
            if(crossed&&edge<=-ENEMY_NOVA_HALF_BAND&&a.action?.phase==='recovery'){
              const opening=Math.min(.70,s.windup+s.active+s.recovery-m.age);
              if(opening>.16){
                won=true;a.statuses.opening=Math.max(a.statuses.opening||0,opening);
                this.arena.emit('action',{...foot(a),actorId:a.uid,moveId:s.id,phase:'opening',kind:s.kind,dir:a.dir,duration:opening});
                this.arena.emit('message',{...foot(a),actorId:a.uid,moveId:s.id,text:'迎棘入圈 · 王冠露出破绽'});
              }
            }
          }
          previousFront=front;
        }});
      if(gap!==undefined)ring.crownGapHeading=gap;
    }else if(s.kind==='summon'){
      const definition=this.defs.get(a.uid),reinforcement=definition?.reinforcement;
      if(definition&&reinforcement){
        const count=Math.min(s.count??1,this.freeSummonSlots(a,definition));
        for(let i=0;i<count;i++){
          const x=clamp(a.x+(i%2===0?-1:1)*125,45,this.arena.width-45),y=clamp(a.y+(i%2===0?42:-42),335,560);
          const child=this.spawn({id:a.uid+'-summon-'+(++this.serial),definition:reinforcement.definition,pack:0,x,y,authoredMoves:true},true);
          child.statuses.entering=child.invulnerable=WAVE_ENTER_SECONDS;
          this.summons.set(child.uid,{owner:a,expires:this.time+reinforcement.lifetime});
          this.arena.emit('action',{...foot(child),actorId:a.uid,targetId:child.uid,moveId:s.id,kind:'summon',phase:'arrive',duration:reinforcement.lifetime});
        }
        return;
      }
      const type=s.summon?content.enemies[s.summon]:undefined;if(!type)return;
      const living=this.arena.enemies.filter(v=>v.statuses.temporary&&!v.dead&&!v.statuses.anchor).length;
      for(let i=0;i<Math.max(0,Math.min(s.count??1,2-living));i++)this.spawn({id:a.uid+'-shade-'+(++this.serial),
        definition:type,pack:0,x:clamp(a.x+(i?1:-1)*125,45,this.arena.width-45),y:clamp(a.y+(i?39:-39),335,560)},true);
    }
  }
  private detonate(a:ActorViewState,m:Attack,radius:number){
    const def=this.defs.get(a.uid),origin=m.target;
    this.arena.emit('zone',{...origin,actorId:a.uid,moveId:m.spec.id,kind:'detonation',phase:'burst',radius,element:'fire',color:m.spec.color??a.color});
    // The ignition circle is fixed when the pot plants. Walking a pursuing
    // pack through it buys a punish, not a free kill or a chain reaction.
    const duration=.82*content.difficulties[this.config.difficulty].recovery;
    const reach=slamWarningAxes(radius).x;
    let shaken=0;
    for(const other of this.arena.enemies){
      if(other===a||other.dead||other.boss||other.elite||other.tier!=='grunt'||other.invulnerable>0||
        other.z>(m.spec.detonation?.height??88)||laneDistance(other,origin)>reach||
        other.statuses.anchor||other.statuses.down>0||other.statuses.stand>0||other.statuses.frozen>0||
        other.statuses.channeling||other.statuses.shellCharge>0||this.attacks.get(other.uid)?.spec.detonation)continue;
      this.interrupt(other);
      other.stagger=Math.max(other.stagger,duration);
      other.statuses.opening=Math.max(other.statuses.opening||0,duration);
      other.hitFlash=Math.max(other.hitFlash,.07);
      pose(other,'hurt');shaken++;
      this.arena.emit('action',{...foot(other),actorId:other.uid,moveId:m.spec.id,phase:'opening',kind:'detonation',dir:other.dir,duration});
    }
    if(shaken)this.arena.emit('message',{...origin,actorId:a.uid,moveId:m.spec.id,text:'借火破阵 · '+shaken+' 名敌人失衡'});
    this.dismiss(a);
    if(!a.statuses.temporary)this.arena.emit('kill',{...foot(a),actorId:a.uid,targetId:a.uid,moveId:m.spec.id,kind:a.tier,
      data:{definitionId:a.definitionId,xp:def?.xp??0,runes:def?.reward??0,boss:false,elite:a.elite,selfDestruct:true}});
  }
  private openRite(a:ActorViewState,move:string,text:string,duration:number){
    // A well-read hazard earns a punish, not a full execution or refill.
    this.interrupt(a);a.stagger=Math.max(a.stagger,duration);a.statuses.opening=a.stagger;pose(a,'hurt');
    this.arena.emit('action',{...foot(a),actorId:a.uid,moveId:move,phase:'opening',kind:'ritual',dir:a.dir,duration});
    this.arena.emit('message',{...foot(a),actorId:a.uid,moveId:move,kind:'ritual-opening',text});
  }
  private breakRite(a:ActorViewState,text:string,move='vault-rite'){
      const p=this.arena.player;
      const rule=combatBalance.defense.execution,duration=rule.bossWindow;
      this.collapse(a,duration);
      p.mana=Math.min(p.maxMana,p.mana+p.maxMana*rule.refill);
      p.stamina=Math.min(p.maxStamina,p.stamina+p.maxStamina*rule.refill);
      for(const id of this.arena.encounterSkills??this.config.player.skillDefinitions.map(skill=>skill.id)){
        if(p.cooldowns[id]>0)p.cooldowns[id]=Math.max(0,p.cooldowns[id]-rule.refund);
      }
      this.arena.emit('action',{...foot(a),actorId:a.uid,moveId:move,phase:'opening',kind:'ritual',dir:a.dir,duration});
      this.arena.emit('message',{...foot(a),actorId:a.uid,moveId:move,kind:'ritual-break',text});
  }
  private ritual(a:ActorViewState,m:Attack,tick:number){
    if(m.spec.mechanic?.startsWith('cross-')){
      startCrossingRite(this.arena,this.fx,a,m,this.enemyHit(a,m),tick,text=>this.breakRite(a,text,m.spec.id),
        this.defs.get(a.uid)?.graph?.warrant);
      return;
    }
    if(m.spec.mechanic?.startsWith('night-')){
      nightRite(this.arena,this.fx,a,m,this.enemyHit(a,m),tick,
        text=>this.breakRite(a,text,m.spec.id),(at,name='影扣')=>{
          const definition:EnemyDefinition={id:'votive',visualId:'votive',name,kind:'caster',color:'#ade8ff',
            hp:Math.max(12,Math.round(this.config.player.stats.attack*1.16)),poise:999,scale:.69,
            speed:0,range:0,damage:0,xp:0,reward:0,moves:[]};
          m.bell=this.spawn({...at,id:a.uid+'-seal-'+(++this.serial),definition,pack:0},true);
          m.bell.statuses.anchor=1;
          return m.bell;
        },text=>this.openRite(a,m.spec.id,text,1.1),this.config.difficulty==='challenge');
      return;
    }
    const district=aftermathKey(a.definitionId);
    if(district){
      startAftermathRite(district,this.arena,this.fx,a,m,this.enemyHit(a,m),tick,this.config.difficulty==='challenge',
        text=>this.breakRite(a,text,m.spec.id),(x,y)=>{
          const bell:EnemyDefinition={id:'ritual_anchor',kind:'caster',visualId:'caster',name:'封舱铜钟',color:'#e0ac63',
            hp:Math.max(36,Math.round(a.maxHp*.026)),poise:999,scale:.69,
            damage:0,range:0,speed:0,xp:0,reward:0,moves:[]};
          m.bell=this.spawn({id:a.uid+'-bell-'+(++this.serial),definition:bell,pack:0,x,y},true);
          m.bell.statuses.anchor=1;
          return m.bell;
        });
      return;
    }
    const s=m.spec,p=this.arena.player,pattern=ritualTimeline(s.mechanic??'root',m.start,m.target,this.arena.width,m.dir,this.footsteps,a.phase);
    let anchor:ActorViewState|undefined,echoHits=0;
    const bellCore=s.mechanic==='bells'?pattern.find(v=>v.kind==='circle'):undefined;
    const tideLead=s.mechanic==='tide'?pattern[0]:undefined;
    const chainLatch=s.mechanic==='chain'?pattern.find(v=>v.kind==='safe'):undefined;
    let readBell=!!bellCore,leftTideMark=false,readFirstRank=false;
    const rankFlags=s.mechanic==='ranks'?pattern.filter(v=>v.kind==='safe'):[];
    const rankTails=rankFlags.map(flag=>pattern.filter(v=>v.at===flag.at&&v.kind==='line').at(-1));
    // A paid transfer consumes the knot. Only a player break before that
    // pulse (including a hit resolved earlier on the same tick) earns the opening.
    const expireKnot=(knot:ActorViewState)=>{if(!knot.dead){knot.statuses.expired=1;knot.dead=true;knot.hp=0;pose(knot,'dead');}};
    const innerScale=.82;
    const bellRead=bellCore?{x:bellCore.x,y:bellCore.y,radius:innerScale*bellCore.radius,depth:innerScale*bellCore.depth,eligible:true}:undefined;
    const hit=this.enemyHit(a,m);
    const unravel=(text:string)=>{
      if(!m.active||a.dead||p.dead)return;
      this.breakRite(a,text,s.id);
    };
    for(const beat of pattern){
      const at=s.windup+beat.at;
      const rank=rankFlags.findIndex(v=>v.at===beat.at);
      if(beat.kind==='anchor'){
        const id=a.uid+'-anchor-'+(++this.serial);
        const def:EnemyDefinition={...this.defs.get(a.uid)!,id:'ritual_anchor',visualId:'caster',kind:'caster',name:beat.text||'誓结',
          hp:Math.max(30,this.config.player.stats.attack*2.5),boss:false,elite:false,poise:999,xp:0,reward:0,scale:.69,moves:[]};
        anchor=this.spawn({id,definition:def,pack:0,x:beat.x,y:beat.y},true);anchor.statuses.anchor=1;a.statuses.rootBound=1;
      }
      const danger=beat.kind!=='safe'&&beat.kind!=='anchor';
      const canceled=()=>{
        if(anchor?.dead&&!anchor.statuses.expired)unravel('誓结破裂 · 反击');
        return !m.active||a.dead;
      };
      const view=this.fx.zone({owner:a,kind:'ritual-'+beat.kind,move:s.id,dir:m.dir,element:'arcane',x:beat.x,y:beat.y,radius:beat.radius,
        width:beat.radius*2,depth:beat.depth,safe:beat.kind==='safe',warningContact:!danger||beat.damageScale<=0?'none':'danger',endX:beat.endX,endY:beat.endY,color:beat.kind==='safe'?'#6ed8b1':'#e68080',
        delay:at,duration:at+Math.max(.14,beat.duration),cancel:canceled,pulse:()=>{
          if(!danger||canceled())return;
          if(beat.kind==='line'&&s.mechanic==='chain'&&beat.damageScale===0){
            unravel('炉扣断裂 · 反击');return;
          }
          if(beat.damageScale<=0)return;
          if(s.mechanic==='root'&&anchor&&!anchor.dead){a.statuses.rootBound=0;expireKnot(anchor);const amount=Math.min(a.maxHp-a.hp,Math.round(a.maxHp*.055));a.hp+=amount;
            if(amount>0)this.arena.emit('heal',{...foot(a),actorId:a.uid,moveId:s.id,amount,text:'根脉回涌'});}
          const safe=pattern.some(v=>v.kind==='safe'&&Math.abs(v.at-beat.at)<=v.duration+.08&&
            (s.mechanic==='ranks'?(Math.abs(p.x-v.x)<=v.radius&&Math.abs(p.y-v.y)<=v.depth):Math.hypot((p.x-v.x)/v.radius,(p.y-v.y)/v.depth)<=1));
          const dx=p.x-beat.x,dy=p.y-beat.y;
          const ellipse=Math.hypot(dx/Math.max(1,beat.radius),dy/Math.max(1,beat.depth));
          let inside=ellipse<1;
          if(s.mechanic==='echoes'&&beat.kind==='circle'&&Math.hypot((a.x-beat.x)/beat.radius,(a.y-beat.y)/beat.depth)<1){
            echoHits++;
            if(echoHits===2){
              // The telegraphed echo has already landed. Cancel future beats,
              // not the damage of this one if the player stayed inside.
              unravel('倒影反噬 · 反击');
            }
          }
          if(beat.kind==='ring')inside=Math.abs(ellipse-1)<=.12;
          if(beat.kind==='line'){
            const ex=(beat.endX??(beat.x+m.dir*beat.radius))-beat.x,ey=(beat.endY??beat.y)-beat.y;
            const u=clamp((dx*ex+dy*ey)/(ex*ex+ey*ey||1),0,1);inside=Math.hypot(dx-ex*u,(dy-ey*u)*1.45)<=beat.depth;
          }
          if(bellCore){
            // Outer notes ask the player to stand near the bell; the inner note
            // asks them to leave. Standing safely between concentric marks still
            // avoids damage but cannot claim a two-direction counter window.
            const fromCore=Math.hypot((p.x-bellCore.x)/bellCore.radius,(p.y-bellCore.y)/bellCore.depth);
            readBell=readBell&&(beat.kind==='ring'?ellipse<.88&&fromCore<=innerScale:fromCore>1);
            if(bellRead)bellRead.eligible=readBell;
            if(beat===pattern.at(-1)&&readBell&&!p.dead){
              unravel('错拍已过 · 追击钟圣');return;
            }
          }
          if(tideLead){
            // Staying in the thin safe rim can avoid both hits. To earn an
            // opening, leave the visible red mark at impact and genuinely
            // return to that same core once the big wave reaches the eye.
            const core=Math.hypot((p.x-tideLead.x)/tideLead.radius,(p.y-tideLead.y)/tideLead.depth);
            if(beat===tideLead)leftTideMark=p.z<=.01&&!inside;
            else if(beat===pattern.at(-1)&&leftTideMark&&safe&&core<1&&p.z<=.01&&!p.dead){
              unravel('回潮眼读准 · 追击弥娅');return;
            }
          }
          if(beat===rankTails[rank]){
            // Simply living through the order (gaps, invulnerability or a
            // missed first lane) isn't the same as following both flags.
            const read=safe&&p.z<=.01&&!p.dead;
            if(rank===0)readFirstRank=read;
            else if(rank===1&&readFirstRank&&read){
              unravel('两列军令读准 · 追击霜王');return;
            }
          }
          if(inside&&!safe&&p.z<(beat.kind==='ring'?53:180))this.arena.hit(p,{...hit,amount:hit.amount*beat.damageScale,parryable:false});
        }});
      if(danger){
        // Exactly the islands excluded by this beat’s pulse above. Objective plates,
        // enemy anchors and unrelated safe markers do not carve arbitrary holes.
        const refuges=pattern.filter(v=>v.kind==='safe'&&Math.abs(v.at-beat.at)<=v.duration+.08);
        if(refuges.length)view.warningRefuges=refuges.map(({x,y,radius,depth})=>({x,y,radius,depth,rect:s.mechanic==='ranks'}));
      }
      if(s.mechanic==='tide')view.tideCue=beat.kind==='safe'?'eye':beat===pattern[0]?'lead':'surge';
      if(s.mechanic==='chain'&&beat.kind==='safe')view.groundContactAxes={x:beat.radius,y:beat.depth};
      if(bellRead&&danger)view.bellRead=bellRead;
      if(beat.restBefore)view.bellRestBefore=beat.restBefore;
      if(rank===0||rank===1)view.ranksCue=rank;
      if(chainLatch&&beat.kind==='line')m.trackRitualAim=()=>{
        const {end,broken}=chainRitualRay(beat,p,chainLatch,this.arena.width,m.dir);
        beat.endX=view.targetX=end.x;beat.endY=view.targetY=end.y;
        beat.damageScale=broken?0:1.28;
      };
    }
    if(anchor){const knot=anchor;this.fx.zone({owner:a,kind:'anchor-life',move:s.id,dir:m.dir,element:'arcane',x:knot.x,y:knot.y,radius:0,depth:0,
      delay:s.windup+s.active-.005,duration:s.windup+s.active+.04,
      pulse:()=>expireKnot(knot),
      cancel:()=>{if(!m.active||a.dead){expireKnot(knot);return true;}return false;}});}
  }
}
