import type {ActorPose,ActorViewState,BladeContactSweep,CombatEvent,Direction,Element,SkillDefinition,Vec3} from '../../shared/types';
import type {Motion} from './motions';

export interface Hit {
  /** An actual parry/counter release, for presentation only. */
  riposte?:boolean; tacticalBonus?:number;
  attacker:ActorViewState; move:string; amount:number; poise:number; dir:Direction; element:Element;
  sourceAction?:Action; point?:Vec3; enemyBolt?:number; bladeSweep?:BladeContactSweep; knock?:number; launch?:number; slam?:boolean; piercesGuard?:boolean; heavy?:boolean;
  burn?:number; slow?:number; secondary?:boolean; crowdControl?:boolean; parryable?:boolean; onHit?:(target:ActorViewState,point:Vec3)=>void;
  /** Contacts still react, but a simultaneous finisher supplies its own pause and camera pulse. */
  sharedImpact?:boolean;
  /** Quarter of already resolved outgoing damage, never run its offensive modifiers twice. */
  echoAmount?:true; resonanceSource?:import('../../shared/setResonance').ResonanceKind;
}
export interface Arena {
  readonly encounterTime?:number;
  readonly encounterSkills?:Iterable<string>;
  readonly player:ActorViewState; readonly enemies:ActorViewState[]; readonly width:number;
  /** Own the 12 authored oaths' real-time phase; other graph bosses retain their own choreography. */
  startBossTransition?(boss:ActorViewState):boolean;
  holdsBoss?(boss:ActorViewState):boolean;
  hit(target:ActorViewState,hit:Hit):boolean;
  cleanse?(target:ActorViewState):boolean;
  elementalReaction?(target:ActorViewState,element:Element,trigger:string):void;
  emit(type:CombatEvent['type'],data:Omit<CombatEvent,'type'|'id'|'time'>):void;
}
export type RecastKind='cross'|'slam'|'return-slash'|'upper-burst'|'quake-slam';
export interface Action {
  normalStage?:number; chargedRelease?:true;
  recast?:{kind:RecastKind;element:Element};
  manual?:boolean; earnedWake?:true; executionFinale?:boolean; cancelled?:boolean; lastContact?:number; refundsOnHit?:boolean;
  motion:Motion; age:number; startedAt:number; direction:Direction; start:Vec3; target:Vec3; hit:boolean; released:boolean;
  follow?:import('./ClassFollows').FollowResult;
  targetUid?:string; variant?:'compact'|'ember-trap'|'ash-step-depth'|'rime-fence'|'storm-lance-down'|'lamp-pursuit'|'lamp-pursuit-turn';
  beat:number; hitIds:Set<string>; previousSweep:number; charge:number; releaseRequested:boolean;
  spell?:SkillDefinition; rank:number; power:number; poise:number; chargeY:number; chargeX:number;
}
export const foot=(actor:Vec3):Vec3=>({x:actor.x,y:actor.y,z:actor.z});
export const direction=(x:number,fallback:Direction=1):Direction=>x>0?1:x<0?-1:fallback;
export function pose(actor:ActorViewState,p:ActorPose){if(actor.pose!==p){actor.pose=p;actor.poseTime=0;}}
export function actorBase(uid:string,x:number,y:number):ActorViewState{
  return {uid,definitionId:uid,visualId:uid,name:uid,team:'enemy',x,y,z:0,previous:{x,y,z:0},dir:1,pose:'idle',poseTime:0,
    action:null,hp:1,maxHp:1,poise:1,maxPoise:1,stamina:0,maxStamina:0,mana:0,maxMana:0,flasks:0,
    vx:0,vy:0,vz:0,dead:false,invulnerable:0,hitFlash:0,stagger:0,boss:false,elite:false,phase:1,scale:1,color:'#d9c7a1',
    cooldowns:{},statuses:{}};
}
export const palettes:Record<string,string>={sword:'#83dfcb',fire:'#ff9964',frost:'#9ce6ff',ice:'#9ce6ff',lightning:'#c0acff',arcane:'#b6daff',physical:'#e9bc84'};
