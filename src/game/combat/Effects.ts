import type {ActorViewState,Direction,ProjectileViewState,Vec3,ZoneViewState} from '../../shared/types';
import {body,shotEntry} from './collision';
import {laneDistance,radialContactRadius} from './groundGeometry';
import {clamp} from './motions';
import {direction,foot,palettes,type Arena,type Hit} from './model';
import {flightPoint,lanceArrowContact,type FlightSlice} from './lanceClash';

export interface ShotOptions {
  kind:string; origin:Vec3; face:Direction; speed:number; range:number; radius:number; pierce?:number;
  target?:ActorViewState; aim?:Vec3; cruiseZ?:number; pitchToAim?:true; spread?:number; homing?:boolean; retainForward?:true; returning?:boolean; recallOnly?:boolean; returnOnly?:boolean;
  splash?:number; returnDamage?:number; color?:string; manualLane?:true; hit:Hit; alreadyHit?:string;
  shieldGrip?:Vec3;
  end?:()=>void;
  /** Natural arrival of an aimed ground strike. Clearing a cast cannot trigger it. */
  land?:(position:Vec3)=>void;
  cover?:{targets:()=>ActorViewState[]; entry:(e:ActorViewState,from:Vec3,to:Vec3,r:number)=>number; contact:(e:ActorViewState,point:Vec3)=>void};
}
export function shotVelocity(s:ShotOptions){
  const focus=s.aim??(s.target?{x:s.target.x,y:s.target.y,z:s.target.z+52}:undefined);
  if(focus&&s.pitchToAim){
    const dx=s.face*Math.max(0,(focus.x-s.origin.x)*s.face),dy=focus.y-s.origin.y,dz=focus.z-s.origin.z;
    const scale=s.speed/(Math.hypot(dx,dy,dz)||1);
    return {x:dx===0&&dy===0&&dz===0?s.face*s.speed:dx*scale,y:dy*scale+(s.spread||0),z:dz*scale};
  }
  const flight=Math.max(.09,Math.abs((focus?.x??s.origin.x+s.range*s.face)-s.origin.x)/s.speed);
  return {x:s.face*s.speed,y:(focus?clamp((focus.y-s.origin.y)/flight,-355,355):0)+(s.spread||0),
    z:focus?clamp((focus.z-s.origin.z)/flight,-425,425):s.cruiseZ!==undefined?(s.cruiseZ-s.origin.z)*s.speed/98:0};
}
interface Shot {view:ProjectileViewState; spec:ShotOptions; vz:number; seen:Set<string>; left:number; back:boolean; cutArrow?:true;reel?:(foe:ActorViewState)=>void}
interface FieldOptions {
  kind:string; owner:ActorViewState; x:number; y:number; radius:number; depth:number; element:string; dir:Direction;
  delay:number; duration:number; count?:number; interval?:number; color?:string; safe?:boolean; warningMelee?:ZoneViewState['warningMelee']; warningBeat?:ZoneViewState['warningBeat']; warningRush?:ZoneViewState['warningRush']; warningCharge?:ZoneViewState['warningCharge']; warningLineProjected?:true; warningNovaLife?:number; warningContact?:ZoneViewState['warningContact']; warningFlight?:ZoneViewState['warningFlight']; painting?:ZoneViewState['painting'];
  width?:number; originZ?:number; endX?:number; endY?:number; move:string; boltFootprint?:ZoneViewState['boltFootprint']; beamRear?:number;
  detonation?:true; ignitionFrom?:Vec3;
  approach?:(progress:number)=>void;
  absorb?:(amount:number)=>void;
  pulse?:(beat:number)=>void; every?:(dt:number,progress:number)=>void; cancel?:()=>boolean;
}
interface Field {view:ZoneViewState; spec:FieldOptions; age:number; next:number; beat:number}
export class Effects {
  private serial=0;
  private shots:Shot[]=[];private fields:Field[]=[];
  private terminalRings:ZoneViewState[]|undefined;
  constructor(private arena:Arena){}
  get projectiles(){return this.shots.map(s=>s.view);}
  recallShots(move:string){
    this.shots=this.shots.filter(s=>s.view.sourceMove!==move);
  }
  /** Turn the real disc around in flight. A late call accelerates its
   * existing return without resetting the victims already hit on that leg. */
  recallShield(owner:ActorViewState,reel:(foe:ActorViewState)=>void){
    const shot=this.shots.find(s=>s.view.kind==='shield'&&s.view.life>0&&s.spec.returning&&s.spec.hit.attacker===owner);
    if(!shot)return;
    const {view,spec}=shot;
    if(!shot.reel)spec.speed*=1.75;
    shot.reel=reel;
    if(!shot.back){
      shot.back=view.returning=true;
      shot.seen.clear();shot.left=spec.pierce??1;
      view.life=view.duration=Math.hypot(owner.x-view.x,owner.y-view.y)/spec.speed+.45;
      this.arena.emit('projectile',{...foot(view),moveId:spec.hit.move,actorId:owner.uid,
        phase:'return',kind:view.kind,element:view.element});
    }
    return foot(view);
  }
  get zones(){return this.fields.map(s=>s.view);}
  remainingShell(owner:string,move:string){
    let seconds=0;for(const z of this.fields){const f=z.view;if(f.owner===owner&&f.sourceMove===move&&f.kind==='ward')seconds=Math.max(seconds,f.life);}
    return seconds;
  }
  get terminalEnemyRings(){return this.terminalRings;}
  // Only an actual, individual absorption may trigger a ward's counter.
  // Spending, replacing or expiring a shell never enters this path.
  absorbWard(owner:ActorViewState,amount:number){
    if(amount<=0||!(owner.statuses.wardTime>0))return;
    for(let i=this.fields.length-1;i>=0;i--){
      const {view,spec}=this.fields[i];
      if(spec.owner!==owner||!spec.absorb||view.life<=0)continue;
      // The final blow can deplete the shield. Its receipt still belongs to
      // the shell that absorbed the blow, before the next update retires it.
      spec.absorb(amount);
      break;
    }
  }
  nearest(owner:ActorViewState,range:number,depth:number,origin:Vec3=owner,face:Direction=owner.dir,accept?:(target:ActorViewState)=>boolean):ActorViewState|undefined{
    let result:ActorViewState|undefined,best=Infinity;
    for(const e of owner.team==='enemy'?[this.arena.player]:this.arena.enemies){
      const dx=(e.x-origin.x)*face,dy=Math.abs(e.y-origin.y);
      if(e.dead||dx< -22||dx>range+18||dy>depth||accept&&!accept(e))continue;
      const score=Math.max(dx,0)+dy*1.6;if(score<best){best=score;result=e;}
    }
    return result;
  }
  radial(x:number,y:number,radius:number,height:number,hit:Hit,exclude?:ActorViewState,pushOriginX=x){
    const targets=hit.attacker.team==='player'?this.arena.enemies:[this.arena.player];
    for(const e of targets){
      if(e===exclude||e.dead||e.z>height||laneDistance(e,{x,y})>radialContactRadius(radius,e.boss))continue;
      this.arena.hit(e,{...hit,dir:direction(e.x-pushOriginX,hit.dir),point:{x:e.x,y:e.y,z:e.z+44}});
    }
  }
  beam(origin:Vec3,dir:Direction,range:number,depth:number,hit:Hit,height=72,endY=origin.y,rear=0){
    const targets=hit.attacker.team==='player'?this.arena.enemies:[this.arena.player];
    for(const e of targets){
      const dx=(e.x-origin.x)*dir,z=origin.z+height,hull=body(e);
      const lane=origin.y+(endY-origin.y)*clamp(dx/Math.max(1,range),0,1);
      if(e.dead||dx< -hull.x-rear||dx>range+hull.x||Math.abs(e.y-lane)>depth+(e.boss?10:0)||z<e.z-10||z>e.z+hull.height+10)continue;
      const contact=clamp(dx-hull.x,-rear,range);
      const contactY=origin.y+(endY-origin.y)*Math.max(0,contact)/Math.max(1,range);
      this.arena.hit(e,{...hit,point:{x:origin.x+dir*contact,y:clamp(e.y,contactY-depth,contactY+depth),z}});
    }
  }
  shoot(s:ShotOptions){
    const point=s.origin,travel=s.range/s.speed,target=s.target,v=shotVelocity(s);
    const view:ProjectileViewState={...point,id:++this.serial,owner:s.hit.attacker.uid,team:s.hit.attacker.team,
      kind:s.kind,sourceMove:s.hit.move,element:s.hit.element,vx:v.x,vy:v.y,radius:s.radius,life:travel,duration:travel,dir:s.face,
      color:s.color||palettes[s.hit.element]||palettes.arcane,targetId:target?.uid,returning:false,
      ...(s.hit.attacker.team==='enemy'?{warningVelocityZ:v.z,warningContact:s.hit.parryable===false?'danger' as const:'guard' as const}:{}),
      ...(s.manualLane?{manualLane:true}:{}),
      ...(s.returnOnly?{committedReturn:true}:{}),
      ...(s.hit.move==='mage_spark'?{starterFire:'spark'}:s.hit.move==='cinder_bolt'?{starterFire:'cinder'}:{}),
      ...(s.hit.move==='rime_bolt'?{starterRimeNeedle:true}:{}),
      ...(s.hit.move==='reed_wave'?{starterReedWave:true}:{}),
      ...(s.hit.move==='returning_wave'&&s.returning&&s.kind==='wave'?{steerableReturn:true}:{}),};
    this.shots.push({view,spec:s,vz:v.z,seen:new Set(s.alreadyHit===undefined?undefined:[s.alreadyHit]),left:s.pierce??1,back:false});
    // The fan at the staff mouth reads the shot that actually left, not
    // the nominal target (which may have been abandoned or velocity-clamped).
    const cinderSlope=s.hit.move==='cinder_bolt'?(v.y-v.z)/Math.abs(v.x):undefined;
    const data=s.manualLane||s.returnOnly||cinderSlope!==undefined
      ?{...(s.manualLane?{manualLane:true}:{}),...(s.returnOnly?{committedReturn:true}:{}),
        ...(cinderSlope!==undefined?{projectedSlope:cinderSlope}:{})}:undefined;
    this.arena.emit('projectile',{...point,kind:s.kind,moveId:s.hit.move,actorId:view.owner,dir:s.face,element:s.hit.element,phase:'release',
      targetX:s.aim?.x??target?.x??point.x+s.face*s.range,targetY:s.aim?.y??target?.y??point.y,color:view.color,...(data?{data}:{})});
  }
  zone(s:FieldOptions){
    const view:ZoneViewState={id:++this.serial,owner:s.owner.uid,team:s.owner.team,kind:s.kind,sourceMove:s.move,element:s.element,x:s.x,y:s.y,
      radius:s.radius,width:s.width??s.radius*2,depth:s.depth,originZ:s.originZ,dir:s.dir,life:s.duration,duration:s.duration,delay:s.delay,
      progress:0,active:s.delay<=0,safe:s.safe,...(s.warningMelee?{warningMelee:s.warningMelee}:{}),...(s.warningBeat?{warningBeat:s.warningBeat}:{}),...(s.warningRush?{warningRush:s.warningRush}:{}),...(s.warningCharge?{warningCharge:s.warningCharge}:{}),...(s.warningLineProjected?{warningLineProjected:true as const}:{}),...(s.warningNovaLife?{warningNovaLife:s.warningNovaLife}:{}),...(s.warningContact?{warningContact:s.warningContact}:{}),...(s.warningFlight?{warningFlight:s.warningFlight}:{}),...(s.ignitionFrom?{ignitionFrom:s.ignitionFrom}:{}),...(s.detonation?{detonation:true as const}:{}),...(s.painting?{painting:s.painting}:{}),...(s.boltFootprint?{boltFootprint:s.boltFootprint}:{}),...(s.beamRear!==undefined?{beamRear:s.beamRear}:{}),color:s.color||palettes[s.element]||palettes.physical,targetX:s.endX,targetY:s.endY};
    this.fields.push({view,spec:s,age:0,next:s.delay,beat:0});
    this.arena.emit('zone',{x:s.x,y:s.y,z:s.originZ,moveId:s.move,actorId:s.owner.uid,kind:s.kind,phase:'mark',dir:s.dir,radius:s.radius,
      targetX:s.endX??s.x,targetY:s.endY??s.y,color:view.color,element:s.element,duration:s.duration});
    return view;
  }
  private slice(shot:Shot,dt:number):FlightSlice{
    const b=shot.view,full=Math.min(dt,b.life),floor=shot.spec.cruiseZ;
    let vz=shot.vz;
    if(floor!==undefined&&(floor-b.z)*(floor-b.z-vz*full)<=0)vz=(floor-b.z)/full;
    const wall=b.vx>0?(this.arena.width-18-b.x)/b.vx:(18-b.x)/b.vx;
    return {from:foot(b),velocity:{x:b.vx,y:b.vy,z:vz},seconds:Math.max(0,Math.min(full,wall))};
  }
  private clashLance(dt:number){
    const lances=this.shots.filter(l=>l.view.life>0&&l.left>0&&!l.cutArrow&&l.spec.hit.move==='ember_lance'&&l.view.team==='player');
    if(!lances.length)return;
    const arrows=this.shots.filter(a=>a.view.life>0&&a.view.kind==='enemy-bolt'&&a.spec.hit.move==='cinderbow-0');
    if(!arrows.length)return;
    const candidates=[];
    for(const lance of lances)for(const arrow of arrows){
      const l=this.slice(lance,dt),a=this.slice(arrow,dt);
      const time=lanceArrowContact(l,a,lance.view.radius+arrow.view.radius);
      if(!Number.isFinite(time))continue;
      const lpos=flightPoint(l,time),apos=flightPoint(a,time);
      candidates.push({time,lance,arrow,l,a,lpos,apos});
    }
    // Check both physical routes before consuming anything. A body or an
    // authored cleaver can be first this beat and keeps that precedence.
    for(const {lance,arrow,l,a,lpos,apos} of candidates.sort((a,b)=>a.time-b.time||a.arrow.view.id-b.arrow.view.id||a.lance.view.id-b.lance.view.id)){
      if(lance.cutArrow||lance.view.life<=0||arrow.view.life<=0)continue;
      if(this.arena.enemies.some(e=>!e.dead&&!lance.seen.has(e.uid)&&Number.isFinite(shotEntry(l.from,lpos,e,lance.view.radius))))continue;
      const cover=arrow.spec.cover,hero=this.arena.player;
      if(!hero.dead&&!arrow.seen.has(hero.uid)&&Number.isFinite(shotEntry(a.from,apos,hero,arrow.view.radius))
        ||cover?.targets().some(e=>!e.dead&&Number.isFinite(cover.entry(e,a.from,apos,arrow.view.radius))))continue;
      lance.cutArrow=true;arrow.view.life=0;
      if(--lance.left<=0)lance.view.life=0;
      const point={x:(lpos.x+apos.x)/2,y:(lpos.y+apos.y)/2,z:(lpos.z+apos.z)/2};
      this.arena.emit('action',{...point,actorId:lance.view.owner,targetId:arrow.view.owner,moveId:'ember_lance',
        phase:'intercept',kind:'lance-clash',element:'sword',dir:lance.view.dir,
        data:{arrow:arrow.view.id,lance:lance.view.id,remainingPierce:lance.left}});
    }
  }
  /** A live arrow must physically be on the visible, already established
   * three-dimensional wire. Called after flight/body checks, never backdated. */
  takeFrostWireArrow(from:Vec3,to:Vec3):ProjectileViewState|undefined{
    const lane=1.65,dx=to.x-from.x,dy=(to.y-from.y)*lane,dz=to.z-from.z;
    const length=dx*dx+dy*dy+dz*dz;
    if(length<1)return;
    let first:Shot|undefined,best=Infinity;
    for(const shot of this.shots){
      const b=shot.view;
      if(b.life<=0||b.team!=='enemy'||b.kind!=='enemy-bolt'||shot.spec.hit.move!=='cinderbow-0')continue;
      const x=b.x-from.x,y=(b.y-from.y)*lane,z=b.z-from.z;
      const t=(x*dx+y*dy+z*dz)/length;
      // Leave bodies at either end to the existing target/hit logic.
      if(t<.12||t>.88||t>=best||Math.hypot(x-dx*t,y-dy*t,z-dz*t)>b.radius)continue;
      first=shot;best=t;
    }
    if(!first)return;
    this.shots=this.shots.filter(shot=>shot!==first);
    return first.view;
  }
  update(dt:number){
    this.terminalRings=undefined;
    this.clashLance(dt);
    for(const shot of this.shots){
      if(shot.view.life<=0)continue;
      const s=shot.spec,b=shot.view,from=foot(b);
      let target=shot.back?s.hit.attacker:undefined;
      if(s.homing&&!shot.back){
        const focus=s.target;
        const keep=focus&&!focus.dead&&(!s.retainForward||!shot.seen.has(focus.uid)&&(focus.x-b.x)*b.dir>=-4);
        target=keep?focus:this.nearest(s.hit.attacker,s.range,160,b,b.dir,
          s.retainForward?e=>!shot.seen.has(e.uid)&&(e.x-b.x)*b.dir>=-4:undefined);
      }
      if(target){
        const dx=(s.retainForward&&!shot.back)?b.dir*Math.max(14,(target.x-b.x)*b.dir):target.x-b.x;
        const dy=target.y-b.y,dz=target.z+(shot.back?68:52)-b.z,dist=Math.hypot(dx,dy,dz)||1;
        b.vx=dx/dist*s.speed;b.vy=dy/dist*s.speed;shot.vz=dz/dist*s.speed;b.dir=direction(dx,b.dir);
        if(shot.back&&dist<=s.speed*dt+4)b.life=Math.min(b.life,dist/s.speed);
      }
      const flight=Math.max(0,Math.min(dt,b.life));b.x+=b.vx*flight;b.y+=b.vy*flight;b.z+=shot.vz*flight;b.life-=dt;
      if(!target&&!shot.back&&s.cruiseZ!==undefined&&(s.cruiseZ-from.z)*(s.cruiseZ-b.z)<=0){
        b.z=s.cruiseZ;shot.vz=0;if(b.team==='enemy')b.warningVelocityZ=0;
        if(s.pitchToAim)b.vx=b.dir*Math.sqrt(Math.max(0,s.speed*s.speed-b.vy*b.vy));
      }
      b.rotation=Math.atan2(b.vy-(flight>0?(b.z-from.z)/flight:0),b.vx);
      if(b.starterReedWave&&!shot.back)for(const e of this.arena.enemies){
        if(e.dead||e.boss||e.tier==='elite'||e.elite||e.z>86)continue;
        const rel=(e.x-b.x)*b.dir,dy=b.y-e.y;
        if(rel>=-34&&rel<=142&&Math.abs(dy)<=108)e.vy=clamp(e.vy*.62+dy*8,-430,430);
      }
      const candidates=s.hit.attacker.team==='player'?this.arena.enemies:[this.arena.player,...(s.cover?.targets()??[])];
      // A deliberate recall has no outbound hit; ordinary Swallow has no return hit.
      if(shot.left>0&&(shot.back?!s.recallOnly:!s.returnOnly)){
        // The first shield sample starts at the grip before extending to
        // the release socket. Keep one pierce budget and one hit per leg.
        const grip=s.shieldGrip;
        if(grip){Object.assign(from,grip);s.shieldGrip=undefined;}
        const contacts=candidates.filter(e=>!e.dead&&!shot.seen.has(e.uid)&&(!grip||(e.x-s.hit.attacker.x)*s.face>=0))
          .map(e=>({e,t:s.cover&&e.team===s.hit.attacker.team?s.cover.entry(e,from,b,b.radius):shotEntry(from,b,e,b.radius)}))
          .filter(v=>Number.isFinite(v.t)).sort((a,c)=>a.t-c.t);
        for(const {e,t} of contacts){
          const point={x:from.x+(b.x-from.x)*t,y:from.y+(b.y-from.y)*t,z:from.z+(b.z-from.z)*t};
          // A projectile can carry an authored cover rule. Its same swept
          // contact order still decides whether the fighter or the cover is hit first.
          if(s.cover&&e.team===s.hit.attacker.team){s.cover.contact(e,point);Object.assign(b,point);b.life=0;break;}
          const enemyBolt=b.team==='enemy'&&b.kind==='enemy-bolt'?b.id:undefined;
          const landed=this.arena.hit(e,{...s.hit,point,dir:b.dir,amount:s.hit.amount*(shot.back?(s.returnDamage??.78):1),
            ...(enemyBolt===undefined?{}:{enemyBolt})});
          // A timed catch consumes just the intercepted arrow. An ordinary
          // dodge or a neighbouring projectile still follows its own route.
          if(enemyBolt!==undefined&&e.statuses.signatureBolt===enemyBolt){
            delete e.statuses.signatureBolt;
            Object.assign(b,point);b.life=0;break;
          }
          if(!landed)continue;
          if(shot.back)shot.reel?.(e);
          if(b.kind==='hook'&&s.hit.attacker.profession==='priest')b.detachedWeight=true;
          shot.seen.add(e.uid);
          if(s.splash){this.arena.emit('zone',{...point,moveId:s.hit.move,actorId:b.owner,phase:'burst',dir:b.dir,element:s.hit.element,radius:s.splash,kind:'burst'});this.radial(e.x,e.y,s.splash,e.z+125,{...s.hit,amount:s.hit.amount*.67},e);}
          if(--shot.left<=0){
            // Reversing right at the near edge loses the second hit as
            // soon as impact knocks the victim away. Coast through the
            // last hull with collisions off, still bounded by cast range.
            if(s.returning&&!shot.back&&!s.recallOnly){
              const exit=(e.x-b.x)*b.dir+body(e).x+b.radius;
              b.life=Math.min(b.life,Math.max(0,exit)/Math.max(1,Math.abs(b.vx)));
            }else{Object.assign(b,point);b.life=0;}
            break;
          }
        }
      }
      if(s.land){
        if(b.life<=0)s.land(foot(b));
      }else if(b.x<18||b.x>this.arena.width-18)b.life=0;
      if(b.life<=0&&s.returning&&!shot.back&&!s.hit.attacker.dead){
        shot.back=true;shot.seen.clear();shot.left=s.pierce??1;b.returning=true;b.life=b.duration=Math.max(.42,Math.hypot(s.hit.attacker.x-b.x,s.hit.attacker.y-b.y)/s.speed+.48);
        this.arena.emit('projectile',{...foot(b),moveId:s.hit.move,actorId:b.owner,phase:'return',kind:b.kind,element:b.element,
          ...(s.returnOnly?{data:{committedReturn:true}}:{})});
      }
    }
    this.shots=this.shots.filter(shot=>{
      if(shot.view.life>0)return true;
      shot.spec.end?.();return false;
    });
    for(const f of this.fields){
      const v=f.view,s=f.spec;if(s.cancel?.()){v.life=0;continue;}
      f.age+=dt;v.life=Math.max(0,s.duration-f.age);v.delay=Math.max(0,s.delay-f.age);
      v.active=f.age>=s.delay;v.progress=clamp((f.age-s.delay)/Math.max(.001,s.duration-s.delay),0,1);
      if(s.approach&&!f.beat&&s.delay>0)s.approach(f.age+.000001>=s.delay?1:f.age/s.delay);
      if(v.active)s.every?.(dt,v.progress);
      while(f.beat<(s.count??1)&&f.age+.000001>=f.next){
        f.beat++;f.next+=s.interval??s.duration;
        this.arena.emit('zone',{x:v.x,y:v.y,z:v.originZ,moveId:s.move,actorId:v.owner,phase:'pulse',kind:s.kind,
          dir:v.dir,radius:s.radius,element:s.element,color:v.color,data:{beat:f.beat}});
        s.pulse?.(f.beat);
        if(s.move==='bellsaint-rite'&&['ritual-ring','ritual-circle'].includes(s.kind)&&f.beat===(s.count??1))
          v.bellSounded=true;
      }
      if((s.count??1)>1&&v.team==='enemy'){
        if(f.beat>0&&f.beat<s.count!)v.nextWarning={due:Math.max(0,f.next-f.age),interval:s.interval??s.duration};
        else delete v.nextWarning;
      }
      // every() has just tested this final front. Keep its exact sample for
      // this tick's picture, but never leave it in the live field collection.
      if(v.team==='enemy'&&v.kind==='ring'&&v.active&&v.life===0&&f.age>=s.duration)
        (this.terminalRings??=[]).push({...v});
    }
    // A later field can break a foe after its earlier windup field has already
    // stepped. Reap that canceled warning now, before hitstop can display it.
    // Released attacks, armed hazards and the separate safe marks keep their
    // own lifetime; a live warning is never cleared just because a hit landed.
    this.fields=this.fields.filter(f=>f.view.life>0&&!(f.view.team==='enemy'&&
      f.view.kind.startsWith('tell-')&&f.view.delay>0&&f.spec.cancel?.()));
  }
  clearOwner(uid:string){
    this.shots=this.shots.filter(shot=>{
      if(shot.view.owner!==uid)return true;
      shot.spec.end?.();return false;
    });
    this.fields=this.fields.filter(field=>field.view.owner!==uid);
    this.terminalRings=this.terminalRings?.filter(ring=>ring.owner!==uid);
  }
  clear(){for(const shot of this.shots)shot.spec.end?.();this.shots=[];this.fields=[];this.terminalRings=undefined;}
}
