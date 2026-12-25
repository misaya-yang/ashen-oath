import {grantWard} from './wardDiscipline';
import {spellLine} from './SpellLines';
import {awakeningContact,awakeningContactKind,type AwakeningCast} from './AwakeningMotion';
import {PROFESSION_RULES} from '../../data/professions';
import type {ActorViewState, SkillDefinition, Vec3} from '../../shared/types';
import type {Effects} from './Effects';
import {body,shotGroundExtents} from './collision';
import {professionSocket} from '../animation/skillVaultArt';
import {GUARD_REACTION} from '../animation/guardReaction';
import {laneDistance} from './groundGeometry';
import {direction, foot, type Action, type Arena, type Hit} from './model';
import {clamp} from './motions';

const rules=PROFESSION_RULES;
export function professionDamage(player:ActorViewState,hit:Hit,combo:number):number{
  let multiplier=player.statuses.professionBlessing>0?rules.stance.damage:1;
  if(player.profession==='paladin'&&(hit.heavy||hit.move==='ultimate_final'))multiplier+=rules.paladin.finisher-1;
  if(player.profession==='assassin'&&!hit.secondary){
    if(player.statuses.stealth>0&&!player.statuses.veilSpent){
      multiplier+=rules.shadow.ambush-1;
      if(player.statuses.shadowVeil>0)player.statuses.veilSpent=1;
      else player.statuses.stealth=0;
    }
  }
  if(player.profession==='priest'){
    const momentum=clamp(1-player.hp/player.maxHp+combo*rules.fury.comboScaling,0,1);
    multiplier+=rules.fury.maxDamage*momentum;
    if(player.statuses.professionFury>0)multiplier+=rules.fury.stanceDamage-1;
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
      arena.elementalReaction?.(target,element,'element-pair');return true;
    }
    case 5: {
      arena.emit('zone',{...center,actorId:arena.player.uid,targetId:target.uid,moveId:hit.move,
        kind:'shatter',phase:'burst',radius:rules.reaction.steamRadius,element:'frost'});
      fx.radial(center.x,center.y,rules.reaction.steamRadius,center.z+rules.reaction.height,
        {...followup,element:'frost',amount:hit.amount*rules.reaction.steamDamage,poise:rules.reaction.shatterPoise});
      arena.elementalReaction?.(target,element,'element-pair');return true;
    }
    default: {
      const other=fx.nearest(arena.player,rules.reaction.arcRange,rules.reaction.arcRange*rules.reaction.arcDepth,target,hit.dir,e=>e!==target)
        ??fx.nearest(arena.player,rules.reaction.arcRange,rules.reaction.arcRange*rules.reaction.arcDepth,target,hit.dir===1?-1:1,e=>e!==target);
      if(!other)return;
      const point={x:other.x,y:other.y,z:other.z+rules.hitPresentationHeight};
      arena.emit('projectile',{...center,actorId:arena.player.uid,targetId:other.uid,moveId:hit.move,kind:'chain',
        phase:'arc',targetX:point.x,targetY:point.y,element:'lightning',data:{targetZ:point.z}});
      arena.hit(other,{...followup,point,element:'lightning',amount:hit.amount*rules.reaction.arcDamage,poise:hit.poise*rules.reaction.arcPoise});
      arena.elementalReaction?.(target,element,'element-pair');return true;
    }
  }
}

export function professionIncoming(player:ActorViewState):number{
  return player.statuses.professionFury>0?rules.fury.vulnerability:1;
}

export function canPayProfessionArt(player:ActorViewState,skill:SkillDefinition):boolean{
  if(skill.requiresShield&&player.statuses.shieldAway>0)return false;
  return skill.effect!=='profession-fury'||player.hp-Math.ceil(player.maxHp*rules.fury.lifeCost)>=player.maxHp*rules.fury.lowHpFloor;
}

export function professionLeech(player:ActorViewState):number{
  if(player.profession!=='priest')return 0;
  return rules.fury.lifesteal*(player.statuses.professionFury>0?rules.fury.stanceLifesteal:1);
}

export function releaseProfessionArt(arena:Arena,fx:Effects,action:Action,skill:SkillDefinition,hit:Hit,emitter:()=>Vec3):boolean{
  const p=arena.player,dir=action.direction,element=hit.element,origin=foot(p),color=skill.color;
  // The hero drives into the first fracture. The rest of the wave still
  // travels from the original plant, including when the step is blocked.
  if(skill.id==='priest_quake'||skill.id==='guardian_fault')origin.x=action.start.x;
  const stamp={owner:p,dir,element,color,move:skill.id};
  const arts=rules.activeArts;
  const ground=(advance:number,y=origin.y)=>({x:clamp(origin.x+dir*advance,38,arena.width-38),y,z:0});
  const focused=()=>({
    x:clamp(action.target.x,38,arena.width-38),y:clamp(action.target.y,332,566),z:0
  });
  const area=(point:Vec3,kind:string,radius:number,delay:number,height:number,share:number,extra:Partial<Hit>={})=>{
    const damage={...hit,amount:hit.amount*share,poise:hit.poise*share,...extra};
    fx.zone({...stamp,...point,kind,radius,depth:radius/arts.depthScale,delay,duration:delay+arts.zoneTail,
      detonation:true,pulse:()=>fx.radial(point.x,point.y,radius,height,damage)});
  };
  if(skill.style==='launch-wake'&&action.follow?.kind!=='ward-drive'){
    area(ground(arts.launchWake.advance),'pillar',skill.radius!,arts.launchWake.delay,arts.launchWake.height,
      arts.launchWake.ratio,{launch:undefined,knock:arts.launchWake.knock,secondary:true});
  }else if(skill.style==='shield-wake'&&action.follow?.kind!=='ward-drive'){
    const tune=arts.launchWake,reach=skill.radius??155,from=ground(52);
    const impact={...hit,amount:hit.amount*tune.ratio,poise:hit.poise*tune.ratio,launch:undefined,
      knock:tune.knock,secondary:true,onHit:undefined};
    const touched=new Set<string>();
    // This is a traveling low front, not a full circle that arrives at once.
    // It does not hit lifted foes and never applies a second direct rebound.
    fx.zone({...stamp,...from,kind:'shield-pressure',radius:reach,depth:28,delay:.07,duration:.41,count:0,
      every:(_dt,u)=>{
        const x=Math.min(arena.width-38,Math.max(38,from.x+dir*reach*u));
        for(const foe of arena.enemies){
          const along=(foe.x-x)*dir,box=body(foe);
          if(foe.dead||touched.has(foe.uid)||foe.z>34||Math.abs(foe.y-from.y)>28+box.y||along>box.x+16||along< -box.x-16)continue;
          if(arena.hit(foe,{...impact,point:{x:Math.max(foe.x-box.x,Math.min(foe.x+box.x,x)),y:foe.y,z:foe.z+23}}))touched.add(foe.uid);
        }
      }});
  }else if(skill.id==='guardian_ram'){
    // Stop at the shield rim, even if an anchored enemy stopped the actual
    // advance early. After a cancel the last planted point stays committed.
    const radius=skill.radius!,delay=action.motion.active,share=arts.chargeWake.ratio;
    const front=fx.zone({...stamp,...ground(66),kind:'rupture',radius,depth:radius/arts.depthScale,
      delay,duration:delay+arts.zoneTail,detonation:true,approach:()=>{
        if(p.action?.id!==skill.id)return;
        front.x=clamp(p.x+dir*66,38,arena.width-38);front.y=p.y;
      },pulse:()=>fx.radial(front.x,front.y,radius,arts.standardHeight,
        {...hit,amount:hit.amount*share,poise:hit.poise*share,secondary:true})});
  }else if(skill.style==='charge-wake'||skill.style==='withdraw-fire'){
    const flank=skill.id==='priest_shoulder'&&action.chargeY;
    const y=flank?clamp(action.start.y+Math.sign(action.chargeY)*74,332,566):origin.y;
    area(ground((skill.distance??action.motion.travel)*arts.chargeWake.advance,y),'rupture',skill.radius!,
      arts.chargeWake.delay,arts.standardHeight,arts.chargeWake.ratio,{secondary:true});
  }else if(skill.style==='impact-wake'||skill.style==='relay-impact'){
    const original=hit.onHit;
    let armed=false;
    hit.onHit=(target,point)=>{
      original?.(target,point);
      if(armed)return;
      armed=true;
      const relay=skill.style==='relay-impact';
      area({...point,z:0},'burst',skill.radius!,relay?arts.relay.delay:arts.follow.delay,
        relay?arts.relay.height:arts.follow.height,relay?arts.relay.share:arts.follow.share,
        {onHit:undefined,secondary:true,knock:arts.follow.knock});
    };
  }else if(skill.style==='ward-rupture'){
    let spent=false;
    fx.zone({...stamp,...origin,kind:'ward-receipt',radius:skill.radius!,depth:skill.radius!/arts.depthScale,
      delay:0,count:0,duration:skill.duration!,
      cancel:()=>p.dead||spent||!(p.statuses.ward>0&&p.statuses.wardTime>0),
      absorb:absorbed=>{
        if(!spent&&!p.dead&&absorbed>=p.maxHp*arts.wardRupture.absorbThreshold){
          spent=true;
          area(foot(p),'burst',skill.radius!,arts.wardRupture.delay,arts.standardHeight,
            arts.wardRupture.ratio,{heavy:true,piercesGuard:true});
        }
      }});
  }
  if(action.follow?.kind==='lift-wave'&&skill.id==='paladin_flame'){
    const t=action.follow.target,from=emitter(),lock=t.dead?action.follow.point:foot(t);
    // The same paid piercing fire wave leaves the hand once, along the
    // actual lifted foe's line. It never homes and gives up its ground sweep.
    const aim={x:lock.x,y:lock.y,z:lock.z+body(t).height*.52+clamp(t.vz*.055,0,23)};
    fx.shoot({kind:'wave',origin:from,face:dir,speed:skill.speed!,range:skill.range!,radius:13,pierce:Number(skill.pierce??1),aim,pitchToAim:true,manualLane:true,color,hit});
    return true;
  }
  if(skill.id==='assassin_cross'){
    // The old single thrust could not distinguish a centred opponent from
    // one grazing the edge. Two independently swept blades share the cost
    // and damage, crossing one another before opening out behind the pack.
    const reach=skill.range!,lane=Math.sign(action.chargeY)*52;
    for(const side of [-1,1]){
      const from={x:origin.x+dir*12,y:origin.y+side*16,z:origin.z+(side>0?24:94)};
      const aim={x:origin.x+dir*reach,y:clamp(origin.y+lane,332,566)-side*16,z:origin.z+(side>0?94:24)};
      fx.shoot({kind:'blades',origin:from,face:dir,speed:side>0?880:1080,range:reach-12,radius:14,
        aim,pierce:Math.max(1,arena.enemies.length),color,
        hit:{...hit,amount:hit.amount*.5,poise:hit.poise*.5,piercesGuard:true}});
    }
    return true;
  }
  switch(skill.effect){
    case 'profession-collapse': {
      const lotus=skill.id==='assassin_lotus';
      const center=lotus?ground(52):skill.style==='near-center'?ground(Math.min(skill.radius!*arts.collapse.leadFraction,arts.reachFallback)):focused();
      if(skill.style==='near-center'){
        // Commit the hero's body into the vortex edge instead of casting a detached floating cyclone.
        // The assassin already lunged to the near side during windup.
        if(!lotus)p.x=clamp(center.x-dir*28,42,arena.width-42);
        p.y=center.y;
        p.statuses.armor=Math.max(p.statuses.armor||0,.28);
      }
      const radius=skill.radius!,n=skill.hits!,interval=skill.interval!;
      const final=(n-1)*interval,cfg=arts.collapse;
      fx.zone({...stamp,...center,kind:'vortex',radius,depth:radius/arts.depthScale,delay:0,
        duration:final,count:n-1,interval,every:dt=>{
          for(const foe of arena.enemies){
            if(foe.dead||foe.boss||foe.statuses.anchor||foe.z>cfg.height)continue;
            const distance=laneDistance(center,foe);
            if(distance>radius||distance<=1)continue;
            const step=Math.min(distance,(skill.pull??0)*dt,cfg.maxDisplacement)/distance;
            foe.x+=(center.x-foe.x)*step;foe.y+=(center.y-foe.y)*step;
          }
        },pulse:()=>{
          const share=(1-cfg.share)/(n-1);
          fx.radial(center.x,center.y,radius,cfg.height,{...hit,amount:hit.amount*share,
            poise:hit.poise*share,knock:cfg.lightKnock});
        }});
      area(center,'burst',radius,final,cfg.height,cfg.share,{heavy:true,knock:cfg.extraKnock});
      return true;
    }
    case 'profession-fronts': {
      if(skill.style==='frost-gate'){
        const y=clamp(origin.y+action.chargeY*68,332,566);
        const edge=(side:number)=>ground(skill.range!,clamp(y+side*66,332,566));
        const axis=action.chargeY||1;
        spellLine(arena,fx,hit,'frost-gate',edge(-axis),edge(axis),skill.radius!,skill.duration!);
        return true;
      }
      if(skill.id==='priest_free'){
        const burning=p.statuses.professionFury>0;
        area(ground(74),'rupture',skill.radius!,0,arts.standardHeight,.52);
        area(ground(burning?131:-75),'rupture',skill.radius!,skill.interval!,arts.standardHeight,.63,{heavy:true});
        return true;
      }
      const count=skill.hits!,span=skill.range!,radius=skill.radius!,interval=skill.interval!;
      for(let i=0;i<count;i++){
        const along=span*(i+1)/count;
        const x=clamp(origin.x+dir*along,38,arena.width-38);
        const y=skill.style==='frost-fronts'?origin.y+(action.target.y-origin.y)*(i+1)/count:origin.y;
        area({x,y,z:0},skill.style==='frost-fronts'?'pillar':'rupture',radius,i*interval,
          arts.standardHeight,1/count,{heavy:i===count-1,knock:i===count-1?arts.collapse.extraKnock:arts.collapse.lightKnock});
      }
      return true;
    }
    case 'profession-cross': {
      const offset=rules.paladin.crossAngle;
      for(const [i,fraction] of rules.paladin.crossDamage.entries()){
        // The two glints and their hit tests share a real crossing. The
        // planted oath can shift the intersection onto the previous dive.
        const branded=action.follow?.kind==='cross-brand'?action.follow.point:undefined;
        const sign=i?1:-1,range=skill.range!;
        const from={...origin,y:clamp(origin.y+sign*offset,332,566)};
        // Clamp the shared aim before separating the far tips. Even when
        // the stamp is on a wall, neither blade collapses onto the other.
        const aim=branded?clamp(origin.y+(branded.y-origin.y)/clamp((branded.x-from.x)*dir/range,.26,.78),332,566):origin.y;
        const endY=clamp(aim-sign*offset,332,566);
        fx.zone({...stamp,kind:'beam',x:from.x,y:from.y,radius:range,depth:skill.width!,width:range,
          ...(skill.id==='paladin_cross'?{originZ:from.z+72,endX:from.x+dir*range,endY}:{}),
          delay:i*rules.paladin.crossDelay,duration:rules.paladin.crossDelay*(i+1),
          pulse:()=>fx.beam(from,dir,range,skill.width!,{...hit,amount:hit.amount*fraction,poise:hit.poise*fraction},
            72,skill.id==='paladin_cross'?endY:from.y)});
      }
      return true;
    }
    case 'profession-shield': {
      const guardian=rules.guardian,from=emitter(),radius=guardian.returningShieldRadius;
      const caught=action.follow?.kind==='counter-disc'?action.follow.target:undefined;
      const target=caught&&!caught.dead&&(caught.x-from.x)*dir>0?caught:fx.nearest(p,skill.range!,guardian.airborneTargetDepth,p,dir,e=>
        (e.x-p.x)*dir>=0&&(e.x-from.x)*dir+shotGroundExtents(e,radius).x>=0);
      const focus=target?{x:target.x,y:target.y,z:target.z+body(target).height*rules.elementalist.torsoRatio}:undefined;
      p.statuses.shieldAway=1;
      fx.shoot({kind:'shield',origin:from,face:dir,shieldGrip:{x:p.x+dir*21,y:p.y,z:p.z+68},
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
        const switchable=skill.style==='trade-shadow'&&!enemy.boss&&!enemy.elite&&!enemy.statuses.anchor
          &&enemy.z<1&&p.z<1&&laneDistance(origin,enemy)>=55;
        const at=foot(enemy);
        const struck=arena.hit(enemy,{...hit,dir:p.dir,point:{...at,z:at.z+rules.hitPresentationHeight},piercesGuard:true});
        if(struck&&switchable&&!enemy.dead){
          p.x=at.x;p.y=at.y;
          enemy.x=origin.x;enemy.y=origin.y;enemy.vx=enemy.vy=0;
          p.dir=direction(enemy.x-p.x,dir);
          arena.emit('action',{...at,actorId:p.uid,targetId:enemy.uid,moveId:skill.id,
           phase:'blink',kind:'trade-shadow',targetX:enemy.x,targetY:enemy.y,element});
        }
        action.direction=p.dir;
      }
      arena.emit('action',{...origin,actorId:p.uid,moveId:skill.id,phase:'blink',targetX:p.x,targetY:p.y,element});
      return true;
    }
    case 'profession-echo': {
      const shadow=rules.shadow,at=emitter(),reach=skill.radius??shadow.echoReach,acquire=skill.range??shadow.echoAcquire;
      const duration=skill.duration!,count=skill.hits!;
      let pursued:ActorViewState|undefined,progress=0;
      // Send the echo out while the first cut is winding up. A stationary
      // foe at full range is reachable, but dodging away can still evade it.
      // After that first rush it has to track on foot at its ordinary pace.
      const approachDistance=acquire-reach*.8;
      const pursue=(travel:number)=>{
        if(!pursued||pursued.dead||pursued.statuses.anchor||laneDistance(pursued,echo)>acquire){
          let best=acquire;pursued=undefined;
          for(const target of arena.enemies){
            const distance=laneDistance(target,echo);
            if(!target.dead&&!target.statuses.anchor&&distance<=best){pursued=target;best=distance;}
          }
        }
        if(!pursued)return;
        const dx=pursued.x-echo.x,dy=pursued.y-echo.y;
        const distance=laneDistance(pursued,echo)||1;
        echo.dir=direction(dx,echo.dir);
        const step=Math.min(travel,Math.max(0,distance-reach*shadow.echoStopFraction))/distance;
        echo.x+=dx*step;echo.y+=dy*step;
      };
      const echo=fx.zone({...stamp,kind:'echo',painting:'assassin-echo',x:at.x,y:origin.y,
        radius:reach,depth:shadow.echoDepth,delay:skill.delay!,duration,count,interval:skill.interval!,
        cancel:()=>p.dead,approach:u=>{pursue((u-progress)*approachDistance);progress=u;},
        every:dt=>pursue(shadow.echoSpeed*dt),
        pulse:()=>{
          if(!pursued||pursued.dead||laneDistance(pursued,echo)>reach)return;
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
      if(action.follow?.kind==='chain-anvil'){
        const at=action.follow.point,radius=112;
        arena.emit('zone',{...at,actorId:p.uid,moveId:skill.id,phase:'burst',kind:'rupture',radius,color,element,dir});
        fx.radial(at.x,at.y,radius,rules.fury.quakeHeight,{...hit,amount:hit.amount*1.18,poise:hit.poise*1.65,heavy:true,slam:true});
        return true;
      }
      const socket=skill.id==='priest_charged'?professionSocket(skill.id):undefined;
      const range=socket?.x??skill.range??rules.fury.quakeAdvance,x=clamp(origin.x+dir*range,38,arena.width-38),radius=skill.radius!;
      arena.emit('zone',{x,y:origin.y,z:0,actorId:p.uid,moveId:skill.id,phase:'burst',
        kind:'rupture',radius,color,element,dir});
      const advance=skill.style==='quake-fronts',profile=arts.quake;
      const share=advance?profile.shares[0]:1;
      // The first shock is driven from the priest's boots. A victim
      // caught between the hero and the landing bell must not be pushed
      // back through the caster. The distant fissures radiate normally.
      fx.radial(x,origin.y,radius,rules.fury.quakeHeight,{...hit,amount:hit.amount*share,heavy:true,slam:true},
        undefined,skill.id==='priest_quake'?p.x:x);
      if(advance)for(let i=1;i<profile.shares.length;i++){
        area(ground(range+profile.step*i),'rupture',radius*profile.falloff[i],i*profile.interval,
          rules.fury.quakeHeight,profile.shares[i],{heavy:true,slam:true,knock:profile.tailKnock});
      }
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
      const duration=skill.duration??rules.stance.duration,radius=skill.radius??rules.stance.range,interval=rules.stance.pulse;
      const sanctuary=skill.style==='banner-sanctuary';
      let cleansed=false;
      if(sanctuary){
        area(origin,'ring',radius,arts.follow.delay,arts.launchWake.height,arts.launchWake.ratio,{knock:arts.collapse.extraKnock});
      }
      fx.zone({...stamp,kind:'ward',painting:p.profession==='priest'?'priest-banner':'paladin-banner',x:origin.x,y:origin.y,radius,depth:radius/1.65,delay:0,duration,
        count:Math.floor(duration/interval),interval,cancel:()=>p.dead,
        pulse:()=>{
          if(laneDistance(p,origin)>radius)return;
          if(!sanctuary)p.statuses.professionBlessing=interval;
          if(sanctuary&&!cleansed&&arena.cleanse?.(p)){
            cleansed=true;
            arena.emit('zone',{...foot(p),actorId:p.uid,moveId:skill.id,kind:'sanctuary-cleansing',phase:'burst',
              radius:66,element:'physical',color:'#f7db9f'});
            arena.emit('message',{...foot(p),actorId:p.uid,moveId:skill.id,kind:'sanctuary-cleansing',text:'归坛 · 净除'});
          }
          grantWard(p,p.maxHp*rules.stance.wardPulse,interval,'trigger');
        }});
      return true;
    }
  }
  return false;
}

function braceAt(arena:Arena,cast:AwakeningCast,foe:ActorViewState){
  const gap=cast.action.direction===1?arena.width-foe.x:foe.x;
  return !!(foe.boss||foe.elite||foe.statuses.anchor||gap<=body(foe).x+60);
}

function markCrossing(arena:Arena,cast:AwakeningCast,foe:ActorViewState){
  const start=cast.from.x-foe.x,end=arena.player.x-foe.x;
  // Both passes must actually get to the far side. Merely grazing with
  // the knife's reach or repeatedly striking from one side cannot seal.
  if(start*end>=0||cast.crossings.get(foe.uid)===3)return;
  const crossed=(cast.crossings.get(foe.uid)??0)|(end>0?1:2);
  cast.crossings.set(foe.uid,crossed);
  if(crossed===3)arena.emit('action',{x:foe.x,y:foe.y,z:foe.z+52,actorId:arena.player.uid,
    moveId:cast.action.motion.id,targetId:foe.uid,kind:'cross-seal',phase:'lock'});
}

export function professionAwakeningStrike(arena:Arena,fx:Effects,cast:AwakeningCast,hit:Hit,final:boolean):boolean{
  const {action,beat,tick,from,second}=cast,p=arena.player,book=rules.awakening;
  const job=p.profession??p.classId!,profile=p.profession?book[p.profession]:undefined;
  const point=awakeningContact(arena,cast),{x,y,radius,depth,dir}=point;
  const signature=cast.signature;
  const element=signature==='prism'&&final?cast.aspect:
    job==='elementalist'?rules.elementalist.awakeningElements[beat]:hit.element;
  const braced=signature==='bastion'&&final&&arena.enemies.some(e=>!e.dead&&e.z<=book.maxAltitude&&
    braceAt(arena,cast,e)&&awakeningContactKind(cast,point,p,e));
  arena.emit('action',{x,y,z:0,actorId:p.uid,moveId:action.motion.id,kind:'awakening',targetX:x,targetY:y,
    phase:final?'finisher':'volley',radius,dir,color:action.spell?.color,element,
    data:{beat,wallTick:tick,depth,ult2:second,...(profile?{choreography:profile.choreography}:{}),
      ...(point.wave?{swordWaveX:point.wave.endX,swordWaveDepth:point.wave.depth}:{}),
      ...(signature?{signature,originX:action.start.x,originY:action.start.y}:{}),
      ...(point.trace?{endX:point.trace.endX,endY:point.trace.endY,traceDepth:point.trace.depth}:{}),
      ...(braced?{braced}:{}),
      fromX:from.x,fromY:from.y,fromZ:from.z,actorX:p.x,actorY:p.y,actorZ:p.z}});
  let landed=false;
  for(const foe of arena.enemies){
    if(foe.dead||foe.z>book.maxAltitude)continue;
    const contact=awakeningContactKind(cast,point,p,foe);
    if(!contact)continue;
    const mobile=!foe.boss&&!foe.elite&&!foe.statuses.anchor;
    const lift=mobile&&contact==='strike'&&!final&&(beat===1&&(job==='paladin'||job==='swordsman'&&!second)||
      signature==='bell'&&(beat===1||beat===2));
    const slam=final&&(job==='paladin'||job==='swordsman'||signature==='bell');
    const hitDir=signature==='sheath'&&final?direction(-action.direction,dir):
      job==='guardian'||job==='assassin'?dir:direction(foe.x-x,dir);
    const pinned=braced&&braceAt(arena,cast,foe);
    // A wall or a solid opponent stores part of each real shield contact.
    // Nothing is awarded for a whiff, and it cannot spill to another foe.
    const reserve=signature==='bastion'&&!final&&braceAt(arena,cast,foe)?book.preFinalPoise/2:0;
    const held=cast.pressure.get(foe.uid)??0;
    const share=final?book.finalPoise+(pinned?held:0):book.preFinalPoise-reserve;
    const poise=signature==='prism'&&final&&cast.aspect!=='lightning'?share*.65:share;
    const attack:Hit={...hit,dir:hitDir,move:final?'ultimate_final':action.motion.id,element,
      amount:hit.amount*(final?book.finalDamage:book.preFinalDamage),poise:hit.poise*poise,
      heavy:final,secondary:!final,piercesGuard:true,knock:final?profile?.finalKnock:book.terrainKnock,
      crowdControl:mobile&&(lift||job==='guardian'||job==='priest'),
      launch:lift?(job==='paladin'?480:signature==='bell'?450:391):final&&!slam?profile?.finalLaunch||undefined:undefined,slam};
    const priorLift=foe.vz;
    if(!arena.hit(foe,attack))continue;
    landed=true;
    if(job==='elementalist'&&!final)reactToElement(arena,fx,foe,attack);
    if(!foe.dead&&signature==='seal'&&!final)markCrossing(arena,cast,foe);
    if(reserve)cast.pressure.set(foe.uid,held+reserve);
    if(pinned&&!foe.dead){
      foe.statuses.frontalBreak=Math.max(foe.statuses.frontalBreak||0,GUARD_REACTION);
      if(mobile){foe.vx=foe.vy=0;foe.stagger=Math.max(foe.stagger,.62);}
    }
    if(mobile&&!foe.dead&&final){
      if(signature==='prism'&&element==='frost'){
        foe.statuses.frozen=Math.max(foe.statuses.frozen||0,.86);
        foe.vx=foe.vy=0;
      }else if(signature==='prism'&&element==='fire'){
        foe.vx=hitDir*690;
        foe.vy=clamp((foe.y-y)*4,-270,270);
      }else if(signature==='orbit'){
        foe.vx=clamp((x-foe.x)*6,-760,760);
        foe.vy=clamp((y-foe.y)*6,-360,360);
      }
    }
    if(!mobile||foe.dead||final)continue;
    // Convey only confirmed contacts. Integrate through the regular body
    // solver so a wall, an escape or a missed swing changes the next beat.
    if(contact==='wave'){
      // At range the edge passes straight through. The melee juggle and
      // its inward carry should only happen under the physical blade.
      foe.vz=priorLift;
      foe.vx=dir*68;
    }else if(job==='guardian'){
      const behind=signature==='bastion'&&(foe.x-p.x)*dir<0;
      foe.vx=dir*Math.max(dir*foe.vx,behind?996:second?885:686);
      if(second)foe.vy=clamp((p.y-foe.y)*7,-340,340);
    }else if(job==='priest'||job==='elementalist'||job==='mage'&&second){
      const limit=job==='priest'?825:second?650:421;
      const anchor=job==='priest'?p.x+dir*91:x;
      foe.vx=clamp((anchor-foe.x)*8,-limit,limit);
      foe.vy=clamp((y-foe.y)*8,-limit*.6,limit*.6);
    }
  }
  return landed;
}
