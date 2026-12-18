import {PROFESSION_RULES} from '../../data/professions';
import type {ActorViewState, SkillDefinition, Vec3} from '../../shared/types';
import type {Effects} from './Effects';
import {body,shotGroundExtents} from './collision';
import {professionSocket} from '../animation/skillVaultArt';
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
  }else if(skill.style==='charge-wake'){
    area(ground((skill.distance??action.motion.travel)*arts.chargeWake.advance),'rupture',skill.radius!,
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
    let spent=false,baseline:number|undefined;
    fx.zone({...stamp,...origin,kind:'ward-receipt',radius:skill.radius!,depth:skill.radius!/arts.depthScale,
      delay:0,count:0,duration:skill.duration!,
      cancel:()=>p.dead||spent,every:()=>{
        const available=p.statuses.ward||0;
        if(baseline===undefined){baseline=available;return;}
        const absorbed=baseline-available;
        if(absorbed>=p.maxHp*arts.wardRupture.absorbThreshold&&p.statuses.wardTime>0){
          spent=true;
          area(foot(p),'burst',skill.radius!,arts.wardRupture.delay,arts.standardHeight,
            arts.wardRupture.ratio,{heavy:true,piercesGuard:true});
        }else if(available>baseline)baseline=available;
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
  switch(skill.effect){
    case 'profession-collapse': {
      const center=skill.style==='near-center'?ground(Math.min(skill.radius!*arts.collapse.leadFraction,arts.reachFallback)):focused();
      if(skill.style==='near-center'){
        // Commit the hero's body into the vortex edge instead of casting a detached floating cyclone.
        p.x=clamp(center.x-dir*28,42,arena.width-42);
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
      const shadow=rules.shadow,at=emitter(),reach=skill.radius??shadow.echoReach,acquire=skill.range??shadow.echoAcquire;
      const duration=skill.duration!,count=skill.hits!;
      let pursued:ActorViewState|undefined;
      const echo=fx.zone({...stamp,kind:'echo',painting:'assassin-echo',x:at.x,y:origin.y,
        radius:reach,depth:shadow.echoDepth,delay:skill.delay!,duration,count,interval:skill.interval!,
        cancel:()=>p.dead,every:dt=>{
          if(!pursued||pursued.dead||laneDistance(pursued,echo)>acquire){
            let best=acquire;pursued=undefined;
            for(const target of arena.enemies){
              const distance=laneDistance(target,echo);
              if(!target.dead&&!target.statuses.anchor&&distance<best){pursued=target;best=distance;}
            }
          }
          if(!pursued)return;
          const dx=pursued.x-echo.x,dy=pursued.y-echo.y;
          const distance=Math.hypot(dx,dy)||1;
          echo.dir=direction(dx,echo.dir);
          const step=Math.min(shadow.echoSpeed*dt,Math.max(0,distance-reach*shadow.echoStopFraction))*1/distance;
          echo.x+=dx*step;echo.y+=dy*step;
        },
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
      fx.radial(x,origin.y,radius,rules.fury.quakeHeight,{...hit,amount:hit.amount*share,heavy:true,slam:true});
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
    data:{beat,wallTick:tick,choreography:mode,depth,ult2:action.motion.id.endsWith('_ult2')}});
  let landed=false;
  for(const foe of arena.enemies){
    if(foe.dead||foe.z>book.maxAltitude||Math.abs(foe.y-y)>depth)continue;
    const dx=foe.x-x,dy=foe.y-y;
    const circular=mode==='quake'||mode==='convergence';
    if(circular?Math.hypot(dx,dy*book.coordRadius)>range:Math.abs(dx)>range)continue;
    const hitDir=mode==='bulwark'||mode==='ambush'?dir:direction(dx,dir);
    if(profile.pull&&!final&&!foe.boss&&!foe.statuses.anchor){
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
