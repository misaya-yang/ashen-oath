import {combatBalance} from '../../data/combatBalance';
import {hybridClock,hybridCooldown,hybridFor} from '../../shared/hybridSets';
import {PROFESSION_RULES} from '../../data/professions';
import {
  normalizeReactionElement,
  resolveUniversalReaction,
  V7_WEAPON_FORM_TRAITS,
  type KeystoneRuneDef,
  type ReactionBaseElement,
  type ReactionFlash,
  type StatusBadge,
} from '../../data/v7BuildSystem';
import {V7_NPC_BLESSINGS} from '../../data/v7LivingWorld';
import type {ActorViewState,CombatEvent,Element,PlayerLoadout} from '../../shared/types';
import {laneDistance} from './collision';
import type {Foes} from './Foes';
import type {Hit} from './model';

const SET_BADGE_META:Readonly<Record<string,{label:string;color:string}>>={
  hearth:{label:'炉心',color:'#fb923c'},
  vigil:{label:'守夜',color:'#fde68a'},
  gale:{label:'疾风',color:'#38bdf8'},
  reliquary:{label:'圣匣',color:'#f472b6'},
  astral:{label:'星轨',color:'#a78bfa'},
  breaker:{label:'破势',color:'#facc15'},
};

export interface ElementalReactionHost {
  readonly time:number;
  readonly player:ActorViewState;
  readonly enemies:readonly ActorViewState[];
  readonly foes:Foes;
  emit(type:CombatEvent['type'],data:Omit<CombatEvent,'type'|'id'|'time'>):void;
  applyFrost(target:ActorViewState,strength:number,skill:boolean):void;
  bumpFreezeFrames(frames:number):void;
  onReactionResolved(target:ActorViewState,element:Element):void;
}

export class ElementalReactionEngine {
  private elementPrimes=new WeakMap<ActorViewState,{element:ReactionBaseElement;until:number}>();
  lastReaction?:ReactionFlash;

  constructor(private readonly host:ElementalReactionHost){}

  clear(){
    this.elementPrimes=new WeakMap();
    this.lastReaction=undefined;
  }

  hasPrime(target:ActorViewState):boolean{
    return !!this.elementPrimes.get(target);
  }

  prime(target:ActorViewState,element:ReactionBaseElement,duration=4.5){
    this.elementPrimes.set(target,{element,until:this.host.time+duration});
  }

  existingElement(target:ActorViewState):ReactionBaseElement|null{
    const primed=this.elementPrimes.get(target);
    if(primed&&primed.until>this.host.time)return primed.element;
    const s=target.statuses;
    if(s.ignited>0||s.burn>0)return 'fire';
    if(s.frozen>0||s.slow>0)return 'frost';
    if(s.shocked>0)return 'lightning';
    return null;
  }

  trigger(target:ActorViewState,rawElement:string|undefined,hit:Hit,allowDamage=true):boolean{
    const incoming=normalizeReactionElement(rawElement);
    if(!incoming||target.dead)return false;
    const host=this.host,p=host.player;
    const existing=this.existingElement(target);
    const reaction=resolveUniversalReaction(existing??undefined,incoming);
    if(!reaction){
      this.prime(target,incoming);
      return false;
    }
    if(allowDamage&&(target.statuses.reactionIcd||0)>0)return false;
    const center={x:target.x,y:target.y,z:target.z+PROFESSION_RULES.hitPresentationHeight};
    const spreadNeighbors=reaction.kind==='spread'
      ?host.enemies.filter(foe=>foe!==target&&!foe.dead&&laneDistance(foe,center)<=180)
      :undefined;
    if(reaction.kind==='spread'&&!spreadNeighbors?.length)return false;
    this.elementPrimes.delete(target);
    if(allowDamage)target.statuses.reactionIcd=p.profession==='elementalist'?.85:(target.boss?6.0:2.0);
    this.lastReaction={kind:reaction.kind,label:reaction.label,color:reaction.color,time:host.time,x:target.x,y:target.y};
    host.emit('message',{...center,actorId:p.uid,targetId:target.uid,moveId:hit.move,kind:'element-reaction',
      element:incoming,color:reaction.color,text:reaction.label,
      data:{reaction:reaction.kind,label:reaction.label,color:reaction.color}});
    if(reaction.kind==='steam'){
      host.emit('zone',{...center,actorId:p.uid,targetId:target.uid,moveId:hit.move,
        kind:'steam',phase:'burst',radius:130,color:reaction.color,element:'arcane'});
      for(const foe of host.enemies){
        if(foe.dead||laneDistance(foe,center)>160)continue;
        foe.statuses.steamDisrupt=2.5;
        if((foe.enemyRole==='ranged'||foe.enemyRole==='caster')&&!foe.boss){
          host.foes.interrupt(foe);
          foe.stagger=Math.max(foe.stagger,.45);
        }
      }
    }else if(reaction.kind==='superconduct'){
      host.emit('zone',{...center,actorId:p.uid,targetId:target.uid,moveId:hit.move,
        kind:'superconduct',phase:'burst',radius:120,color:reaction.color,element:'frost'});
      if(allowDamage){
        if(target.poise>0&&!(target.statuses.breakGuard>0))target.poise=Math.max(0,target.poise-35);
        target.statuses.superconduct=5.0;
      }
    }else if(reaction.kind==='overload'){
      host.emit('zone',{...center,actorId:p.uid,targetId:target.uid,moveId:hit.move,
        kind:'overload',phase:'burst',radius:128,color:reaction.color,element:'fire'});
      if(!target.boss&&!target.statuses.anchor){
        target.vx=hit.dir*420;
        target.vz=Math.max(target.vz,310);
        target.z=Math.max(target.z,10);
        target.stagger=Math.max(target.stagger,.42);
        host.foes.interrupt(target);
      }
      if(allowDamage){
        host.bumpFreezeFrames(target.boss?4:6);
        host.emit('shake',{...center,actorId:p.uid,dir:hit.dir,amount:8,duration:.16,data:{feel:'heavy',reaction:'overload'}});
        if(target.poise>0&&!(target.statuses.breakGuard>0))target.poise=Math.max(0,target.poise-14);
      }
    }else if(reaction.kind==='spread'){
      const spreadEl:ReactionBaseElement=existing==='arcane'?incoming:(existing??incoming);
      host.emit('zone',{...center,actorId:p.uid,targetId:target.uid,moveId:hit.move,
        kind:'spread',phase:'burst',radius:180,color:reaction.color,element:spreadEl});
      for(const foe of host.enemies){
        if(foe===target||foe.dead||laneDistance(foe,center)>180)continue;
        this.prime(foe,spreadEl);
        if(spreadEl==='fire'){
          foe.statuses.burn=Math.max(foe.statuses.burn||0,target.statuses.burn||2.2);
          if(target.statuses.ignited>0)foe.statuses.ignited=Math.max(foe.statuses.ignited||0,target.statuses.ignited);
        }else if(spreadEl==='frost'){
          host.applyFrost(foe,foe.boss?.12:.30,true);
        }else if(spreadEl==='lightning'){
          foe.statuses.shocked=Math.max(foe.statuses.shocked||0,target.statuses.shocked||2.5);
        }
        host.emit('projectile',{...center,actorId:p.uid,targetId:foe.uid,moveId:hit.move,kind:'spread-arc',
          phase:'arc',targetX:foe.x,targetY:foe.y,element:spreadEl,color:reaction.color,data:{targetZ:foe.z+42}});
      }
    }
    if(allowDamage)host.onReactionResolved(target,incoming);
    return true;
  }
}

export function computeBuildStatusBadges(opts:{
  player:ActorViewState;
  book:PlayerLoadout;
  keystone?:KeystoneRuneDef;
  bloodMoonActive:boolean;
  bloodMoonRemaining:number;
  vowHeat?:number;
}):StatusBadge[]{
  const {player:p,book,keystone:ks,bloodMoonActive,bloodMoonRemaining,vowHeat}=opts;
  const badges:StatusBadge[]=[];
  if(book.setCounts){
    let bestSet='';let bestCount=0;
    for(const [id,count] of Object.entries(book.setCounts)){
      const n=count??0;
      if(n>=2&&(n>bestCount||(n===bestCount&&!bestSet))){bestSet=id;bestCount=n;}
    }
    const mix=bestCount===3&&hybridFor(book.setCounts);
    if(mix){
      const cd=p.cooldowns[hybridClock];
      badges.push({id:'set:'+mix.lead+'+'+mix.echo,kind:'set',label:'合契 3+2',
        color:SET_BADGE_META[mix.echo].color,...(cd>0?{remaining:cd,max:hybridCooldown}:{})});
    }else if(bestSet&&bestCount>=2){
      const meta=SET_BADGE_META[bestSet]??{label:bestSet,color:'#fbbf24'};
      const tier=bestCount>=4?4:2;
      badges.push({
        id:'set:'+bestSet,
        kind:'set',
        label:meta.label+tier,
        color:meta.color,
        stacks:bestCount,
        ...(p.statuses.setPulse>0?{remaining:Number(p.statuses.setPulse.toFixed(1)),max:5}:{}),
      });
    }
  }
  if(ks){
    let stacks:number|undefined;
    let remaining:number|undefined;
    let max:number|undefined;
    if(ks.id==='mage_ks_twin_prism'&&p.statuses.prismMirrors>0&&p.statuses.prismTime>0){
      stacks=p.statuses.prismMirrors;remaining=Number(p.statuses.prismTime.toFixed(1));max=8;
    }else if(ks.id==='assassin_ks_twin_oath'&&p.statuses.echoActive>0){
      remaining=Number(p.statuses.echoActive.toFixed(1));max=5;
    }else if(ks.id==='guardian_ks_wall_rebound'&&p.statuses.parryReboundPool>0&&p.statuses.parryReboundTime>0){
      stacks=Math.round(p.statuses.parryReboundPool);remaining=Number(p.statuses.parryReboundTime.toFixed(1));max=8;
    }else if(ks.id==='elementalist_ks_tri_cycle'&&p.statuses.triCycleStep>0){
      stacks=p.statuses.triCycleStep;max=3;
    }else if(ks.id==='swordsman_ks_moon_step'&&p.statuses.moonJump>0){
      remaining=Number(p.statuses.moonJump.toFixed(1));max=2.2;
    }
    badges.push({
      id:'ks:'+ks.id,
      kind:'keystone',
      label:ks.badgeLabel,
      color:ks.badgeColor,
      ...(stacks!==undefined?{stacks}:{}),
      ...(remaining!==undefined?{remaining}:{}),
      ...(max!==undefined?{max}:{}),
    });
  }
  if(book.npcBlessing){
    const def=V7_NPC_BLESSINGS[book.npcBlessing];
    const rem=book.npcBlessing==='keeper'&&p.statuses.wardTime>0?p.statuses.wardTime
      :book.npcBlessing==='xiaohe'&&p.statuses.pickupHaste>0?p.statuses.pickupHaste:undefined;
    badges.push({
      id:'bond:npc:'+def.id,
      kind:'bond',
      label:def.badgeLabel,
      color:'#fbbf24',
      ...(rem!==undefined?{remaining:Number(rem.toFixed(1))}:{}),
    });
  }else if((book.partnerTier??1)>=2&&book.assistJob){
    badges.push({
      id:'bond:partner:'+book.assistJob,
      kind:'bond',
      label:'同契'+book.partnerTier+'阶',
      color:'#38bdf8',
      stacks:book.partnerTier,
    });
  }
  if(bloodMoonActive){
    badges.push({
      id:'vow:bloodmoon',
      kind:'vow',
      label:'血月',
      color:'#f43f5e',
      remaining:Number(bloodMoonRemaining.toFixed(1)),
      max:combatBalance.bloodMoon.duration,
    });
  }else if((vowHeat??0)>0){
    badges.push({
      id:'vow:heat',
      kind:'vow',
      label:'烬度'+vowHeat,
      color:'#fb923c',
    });
  }else if(book.passives.frailVessel){
    badges.push({id:'vow:frail',kind:'vow',label:'烬誓',color:'#c084fc'});
  }else if(book.weaponForm){
    const trait=V7_WEAPON_FORM_TRAITS[book.weaponForm];
    badges.push({
      id:'vow:form:'+trait.id,
      kind:'vow',
      label:trait.name,
      color:trait.color,
      ...(trait.id==='storm'&&p.statuses.stormWind>0?{remaining:Number(p.statuses.stormWind.toFixed(1)),max:4}:{}),
    });
  }
  return badges.slice(0,4);
}
