import {PROFESSION_RULES} from '../../data/professions';
import type {ActorViewState, SkillDefinition, Vec3} from '../../shared/types';
import type {Effects} from './Effects';
import {body,shotGroundExtents} from './collision';
import {laneDistance} from './groundGeometry';
import {direction, foot, type Action, type Arena, type Hit} from './model';
import {clamp} from './motions';

const rules=PROFESSION_RULES;
export function professionDamage(player:ActorViewState,target:ActorViewState,hit:Hit,combo:number):number{
  let multiplier=player.statuses.professionBlessing>0?rules.stance.damage:1;
  if(player.profession==='paladin'&&(hit.heavy||hit.move==='ultimate_final'))multiplier*=rules.paladin.finisher;
  if(player.profession==='assassin'&&!hit.secondary){
    const behind=(player.x-target.x)*target.dir<0;
    if(behind)multiplier*=rules.shadow.backstab;
    if(player.statuses.stealth>0&&!player.statuses.veilSpent){
      multiplier*=rules.shadow.ambush;
      if(player.statuses.shadowVeil>0)player.statuses.veilSpent=1;
      else player.statuses.stealth=0;
    }
  }
  if(player.profession==='priest'){
    const momentum=clamp(1-player.hp/player.maxHp+combo*rules.fury.comboScaling,0,1);
    multiplier*=1+rules.fury.maxDamage*momentum;
    if(player.statuses.professionFury>0)multiplier*=rules.fury.stanceDamage;
  }
  return multiplier;
}

type ReactionElement='fire'|'frost'|'lightning';
const reactionMarks:Record<ReactionElement,number>={fire:1,frost:2,lightning:3};
function reactionElement(element:string):ReactionElement|undefined{
  if(element==='ice')return 'frost';
  if(element==='fire'||element==='frost'||element==='lightning')return element;
}
export function reactToElement(arena:Arena,fx:Effects,target:ActorViewState,hit:Hit){
  const element=reactionElement(hit.element);
  if(!element||target.dead)return;
  const previous=target.statuses.reactionMarkTime>0?target.statuses.reactionMark:0;
  const next=reactionMarks[element];
  if(!previous||previous===next){
    target.statuses.reactionMark=next;
    target.statuses.reactionMarkTime=rules.reaction.duration;
    return;
  }
  target.statuses.reactionMark=0;
  target.statuses.reactionMarkTime=0;
  const center={x:target.x,y:target.y,z:target.z+rules.hitPresentationHeight};
  const followup={...hit,secondary:true,onHit:undefined,slow:undefined,burn:undefined,piercesGuard:true};
  switch(previous+next){
    case 3: {
      arena.emit('zone',{...center,actorId:arena.player.uid,targetId:target.uid,moveId:hit.move,
        kind:'steam',phase:'burst',radius:rules.reaction.steamRadius,color:'#e9e8ff',element:'arcane'});
      fx.radial(center.x,center.y,rules.reaction.steamRadius,center.z+rules.reaction.height,
        {...followup,element:'arcane',amount:hit.amount*rules.reaction.steamDamage,poise:0});
      return;
    }
    case 5: {
      arena.emit('zone',{...center,actorId:arena.player.uid,targetId:target.uid,moveId:hit.move,
        kind:'shatter',phase:'burst',radius:rules.reaction.steamRadius,element:'frost'});
      fx.radial(center.x,center.y,rules.reaction.steamRadius,center.z+rules.reaction.height,
        {...followup,element:'frost',amount:hit.amount*rules.reaction.steamDamage,poise:rules.reaction.shatterPoise});
      return;
    }
    default: {
      const other=fx.nearest(arena.player,rules.reaction.arcRange,rules.reaction.arcRange*rules.reaction.arcDepth,target,hit.dir,e=>e!==target)
        ??fx.nearest(arena.player,rules.reaction.arcRange,rules.reaction.arcRange*rules.reaction.arcDepth,target,hit.dir===1?-1:1,e=>e!==target);
      if(!other)return;
      const point={x:other.x,y:other.y,z:other.z+rules.hitPresentationHeight};
      arena.emit('projectile',{...center,actorId:arena.player.uid,targetId:other.uid,moveId:hit.move,kind:'chain',
        phase:'arc',targetX:point.x,targetY:point.y,element:'lightning',data:{targetZ:point.z}});
      arena.hit(other,{...followup,point,element:'lightning',amount:hit.amount*rules.reaction.arcDamage,poise:hit.poise*rules.reaction.arcPoise});
    }
  }
}

export function professionIncoming(player:ActorViewState):number{
  return player.statuses.professionFury>0?rules.fury.vulnerability:1;
}

export function canPayProfessionArt(player:ActorViewState,skill:SkillDefinition):boolean{
  return skill.effect!=='profession-fury'||player.hp-Math.ceil(player.maxHp*rules.fury.lifeCost)>=player.maxHp*rules.fury.lowHpFloor;
}

export function professionLeech(player:ActorViewState):number{
  if(player.profession!=='priest')return 0;
  return rules.fury.lifesteal*(player.statuses.professionFury>0?rules.fury.stanceLifesteal:1);
}

export function releaseProfessionArt(arena:Arena,fx:Effects,action:Action,skill:SkillDefinition,hit:Hit,emitter:()=>Vec3):boolean{
  const p=arena.player,dir=action.direction,element=hit.element,origin=foot(p),color=skill.color;
  const stamp={owner:p,dir,element,color,move:skill.id};
  switch(skill.effect){
    case 'profession-cross': {
      const offset=rules.paladin.crossAngle;
      for(const [i,fraction] of rules.paladin.crossDamage.entries()){
        const from={...origin,y:clamp(origin.y+(i?offset:-offset),332,566)};
        fx.zone({...stamp,kind:'beam',x:from.x,y:from.y,radius:skill.range!,depth:skill.width!,width:skill.range!,
          delay:i*rules.paladin.crossDelay,duration:rules.paladin.crossDelay*(i+1),
          pulse:()=>fx.beam(from,dir,skill.range!,skill.width!,{...hit,amount:hit.amount*fraction,poise:hit.poise*fraction})});
      }
      return true;
    }
    case 'profession-shield': {
      const guardian=rules.guardian,from=emitter(),radius=guardian.returningShieldRadius;
      const target=fx.nearest(p,skill.range!,guardian.airborneTargetDepth,p,dir,e=>
        (e.x-p.x)*dir>=0&&(e.x-from.x)*dir+shotGroundExtents(e,radius).x>=0);
      const focus=target?{x:target.x,y:target.y,z:target.z+body(target).height*rules.elementalist.torsoRatio}:undefined;
      p.statuses.shieldAway=1;
      fx.shoot({kind:'shield',origin:from,face:dir,
        speed:skill.speed!,range:skill.range!,pierce:skill.pierce as number,radius,returning:true,returnDamage:guardian.returnDamage,
        target,aim:focus,cruiseZ:focus?.z??p.z+guardian.shieldCruiseZ,pitchToAim:focus?true:undefined,
        color,end:()=>{p.statuses.shieldAway=0;},hit:{...hit,piercesGuard:true}});
      return true;
    }
    case 'profession-shadow': {
      p.statuses.stealth=p.statuses.shadowVeil=rules.shadow.stealth;
      p.statuses.veilSpent=0;
      const enemy=fx.nearest(p,skill.range??rules.shadow.dashRange,rules.shadow.targetDepth);
      if(!enemy){
        p.x=clamp(p.x+dir*rules.shadow.dashRange*rules.shadow.emptyStride,38,arena.width-38);
      }else{
        p.x=clamp(enemy.x-enemy.dir*rules.shadow.behindOffset,38,arena.width-38);
        p.y=enemy.y;p.dir=direction(enemy.x-p.x,dir);
        arena.hit(enemy,{...hit,dir:p.dir,point:{x:enemy.x,y:enemy.y,z:enemy.z+rules.hitPresentationHeight},piercesGuard:true});
      }
      arena.emit('action',{...origin,actorId:p.uid,moveId:skill.id,phase:'blink',targetX:p.x,targetY:p.y,element});
      return true;
    }
    case 'profession-echo': {
      const shadow=rules.shadow,at=emitter();
      const duration=skill.duration!,count=skill.hits!;
      let pursued:ActorViewState|undefined;
      const echo=fx.zone({...stamp,kind:'echo',painting:'assassin-echo',x:at.x,y:origin.y,
        radius:shadow.echoReach,depth:shadow.echoDepth,delay:skill.delay!,duration,count,interval:skill.interval!,
        cancel:()=>p.dead,every:dt=>{
          if(!pursued||pursued.dead||laneDistance(pursued,echo)>shadow.echoAcquire){
            let best:number=shadow.echoAcquire;pursued=undefined;
            for(const target of arena.enemies){
              const distance=laneDistance(target,echo);
              if(!target.dead&&!target.statuses.anchor&&distance<best){pursued=target;best=distance;}
            }
          }
          if(!pursued)return;
          const dx=pursued.x-echo.x,dy=pursued.y-echo.y;
          const distance=Math.hypot(dx,dy)||1;
          echo.dir=direction(dx,echo.dir);
          const step=Math.min(shadow.echoSpeed*dt,Math.max(0,distance-shadow.echoReach*shadow.echoStopFraction))*1/distance;
          echo.x+=dx*step;echo.y+=dy*step;
        },
        pulse:()=>{
          if(!pursued||pursued.dead||laneDistance(pursued,echo)>shadow.echoReach)return;
          const target=pursued;
          const point={x:target.x,y:target.y,z:target.z+rules.hitPresentationHeight};
          if(arena.hit(target,{...hit,point,dir:echo.dir,amount:hit.amount/count,poise:hit.poise/count,
            secondary:true,sharedImpact:true,onHit:undefined})){
            if(!target.boss)target.statuses.opening=Math.max(target.statuses.opening||0,shadow.echoStagger);
            arena.emit('action',{x:echo.x,y:echo.y,z:0,actorId:p.uid,targetId:target.uid,moveId:skill.id,kind:'shadow-echo',
              phase:'volley',element,color,dir:echo.dir,targetX:target.x,targetY:target.y});
          }
        }});
      return true;
    }
    case 'profession-quake': {
      const range=skill.range??rules.fury.quakeAdvance,x=clamp(origin.x+dir*range,38,arena.width-38),radius=skill.radius!;
      arena.emit('zone',{x,y:origin.y,z:0,actorId:p.uid,moveId:skill.id,phase:'burst',
        kind:'rupture',radius,color,element,dir});
      fx.radial(x,origin.y,radius,rules.fury.quakeHeight,{...hit,heavy:true,slam:true});
      return true;
    }
    case 'profession-fury':
      if(!canPayProfessionArt(p,skill))return true;
      p.hp-=Math.ceil(p.maxHp*rules.fury.lifeCost);
      arena.emit('message',{...origin,actorId:p.uid,moveId:skill.id,kind:'fury-cost',text:'血誓 · 献出生命'});
      p.statuses.professionFury=skill.duration??rules.stance.duration;
      arena.emit('zone',{...origin,actorId:p.uid,moveId:skill.id,kind:'rage',phase:'burst',radius:rules.stance.range,
        duration:p.statuses.professionFury,element:'fire',color});
      return true;
    case 'profession-stance': {
      const duration=skill.duration??rules.stance.duration,radius=rules.stance.range,interval=rules.stance.pulse;
      fx.zone({...stamp,kind:'ward',painting:p.profession==='priest'?'priest-banner':'paladin-banner',x:origin.x,y:origin.y,radius,depth:radius/1.65,delay:0,duration,
        count:Math.floor(duration/interval),interval,cancel:()=>p.dead,
        pulse:()=>{
          if(laneDistance(p,origin)>radius)return;
          p.statuses.professionBlessing=interval;
          p.statuses.ward=Math.max(p.statuses.ward||0,p.maxHp*rules.stance.wardPulse);
          p.statuses.wardTime=Math.max(p.statuses.wardTime||0,interval);
        }});
      return true;
    }
  }
  return false;
}

export function professionAwakeningStrike(arena:Arena,fx:Effects,action:Action,hit:Hit,beat:number,tick:number,final:boolean):boolean{
  const player=arena.player,job=player.profession;
  if(!job)return false;
  const book=rules.awakening,profile=book[job],mode=profile.choreography;
  const facing=action.direction;
  const depth=final?book.finalLane:profile.lane;
  const dir=mode==='ambush'&&beat%2===1?(facing===1?-1:1):facing;
  const range=profile.radius*(book.falloff[beat]??1);
  const targetX=mode==='convergence'?action.target.x:action.start.x+facing*profile.advance[beat];
  const x=clamp(targetX,38,arena.width-38),y=clamp(action.start.y+profile.depth[beat],332,566);
  const element=mode==='convergence'?rules.elementalist.awakeningElements[beat]:hit.element;
  arena.emit('action',{x,y,z:0,actorId:player.uid,moveId:action.motion.id,kind:'awakening',
    phase:final?'finisher':'volley',radius:range,dir,color:action.spell?.color,element,
    data:{beat,wallTick:tick,choreography:mode,depth}});
  let landed=false;
  for(const foe of arena.enemies){
    if(foe.dead||foe.z>book.maxAltitude||Math.abs(foe.y-y)>depth)continue;
    const dx=foe.x-x,dy=foe.y-y;
    const circular=mode==='quake'||mode==='convergence';
    if(circular?Math.hypot(dx,dy*book.coordRadius)>range:Math.abs(dx)>range)continue;
    const hitDir=mode==='bulwark'||mode==='ambush'?dir:direction(dx,dir);
    if(profile.pull&&!final&&!foe.boss){
      foe.x+=clamp(-dx,-profile.pull,profile.pull);
      foe.y+=clamp(-dy,-profile.pull/book.coordRadius,profile.pull/book.coordRadius);
    }
    const attack:Hit={...hit,dir:hitDir,move:final?'ultimate_final':action.motion.id,element,
      amount:hit.amount*(final?book.finalDamage:book.preFinalDamage),poise:hit.poise*(final?book.finalPoise:book.preFinalPoise),
      heavy:final,secondary:!final,piercesGuard:true,knock:final?profile.finalKnock:book.terrainKnock,
      launch:final?profile.finalLaunch||undefined:undefined};
    if(arena.hit(foe,attack)){
      landed=true;
      if(mode==='convergence'&&!final)reactToElement(arena,fx,foe,attack);
    }
  }
  return landed;
}
