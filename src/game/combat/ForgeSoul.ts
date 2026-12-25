import type {CrossingSlug} from '../../data/crossings';
import {forgeSouls} from '../../data/forgeSouls';
import type {ActorViewState,CombatSnapshot,Direction,PlayerLoadout,Vec3} from '../../shared/types';
import {isSecondAwakening} from '../../data/advancedArts';
import type {Effects} from './Effects';
import {laneDistance} from './groundGeometry';
import {clamp} from './motions';
import {direction,foot,type Action,type Arena,type Hit} from './model';

export const forgeClock='forge-soul';
type SoulView=NonNullable<CombatSnapshot['forgeSoul']>;
type Chase={target:ActorViewState;delay:number};
const duration=.37;

/** One equipment slot, one shared clock. Readiness and follow-ups belong to
 * the current fight and wearer only, never to the targeting item in storage. */
export class ForgeSoul {
  private ready=0;
  private pulse?:SoulView['pulse'];
  private chase?:Chase;
  private landing?:Action;
  private anchor?:Vec3;
  private glide?:Action;
  private fired=new WeakSet<Action>();
  constructor(private arena:Arena,private book:()=>PlayerLoadout,private fx:()=>Effects){}
  private get p(){return this.arena.player;}
  private get cooldown(){return this.p.cooldowns[forgeClock]||0;}
  get view():SoulView{
    return {id:this.book().forgeSoul!,cooldown:this.cooldown,ready:this.ready,
      ...(this.pulse?{pulse:{...this.pulse}}:{})};
  }
  clear(){
    this.ready=0;this.pulse=undefined;this.glide=undefined;
    this.landing=undefined;this.anchor=undefined;this.chase=undefined;
  }
  prime(soul:'pendulum'|'whiteout',attacker:ActorViewState){
    if(this.book().forgeSoul===soul&&!this.cooldown&&!attacker.dead&&!attacker.statuses.anchor&&
        this.arena.enemies.includes(attacker))this.ready=3;
  }
  private spend(action:Action){
    this.fired.add(action);
    this.p.cooldowns[forgeClock]=4;
    this.ready=0;
  }
  private strike(id:CrossingSlug,point:Vec3,dir:Direction){
    this.pulse={...foot(point),dir,progress:0};
    this.arena.emit('action',{...foot(point),actorId:this.p.uid,moveId:'forge-'+id,dir,kind:'forge-soul',
      text:forgeSouls[id].name,phase:'forge',duration});
  }
  private hit(id:CrossingSlug,dir:Direction,ratio:number,poise:number):Hit{
    return {attacker:this.p,move:'forge-'+id,dir,amount:this.book().stats.attack*ratio,poise,
      element:'physical',secondary:true,sharedImpact:true};
  }
  normal(a:Action){
    if(this.book().forgeSoul!=='whiteout'||!this.ready||a.start.z>1||this.cooldown)return;
    this.spend(a);this.glide=a;
    const start={...a.start,z:41};
    this.strike('whiteout',start,a.direction);
    this.fx().beam({...a.start,z:0},a.direction,241,23,{...this.hit('whiteout',a.direction,.60,11),element:'frost'},41);
  }
  /** Add to the initiating stroke's normal root motion, keeping its existing
   * wall, body and shield stops. Interrupted attacks do not slide on. */
  step(a:Action,before:number){
    if(this.glide!==a)return 0;
    const time=Math.min(.12,a.motion.startup+a.motion.active);
    return 78*(Math.min(a.age,time)-Math.min(before,time))/time;
  }
  contact(target:ActorViewState,h:Hit,final:boolean,paidSkill:boolean){
    const id=this.book().forgeSoul,a=h.sourceAction;
    if(!id||!a||this.cooldown||this.fired.has(a)||this.p.dead)return;
    switch(id){
      case 'comb': {
        if(!final)return;
        this.spend(a);
        const origin={x:target.x-h.dir*12,y:target.y,z:target.z+48};
        this.strike(id,origin,h.dir);
        for(const spread of [-163,0,163])this.fx().shoot({kind:'forge-needle',origin,face:h.dir,
          speed:650,range:365,spread,radius:7,pierce:3,color:'#ffd06e',hit:this.hit(id,h.dir,.32,4)});
        break;
      }
      case 'pendulum':
      case 'masque':
        if(target.dead||target.hp<=0)return;
        if(id==='pendulum'&&!this.ready)return;
        if(id==='masque'&&(!paidSkill||!a.spell||a.spell.ultimate||isSecondAwakening(a.spell.id)))return;
        this.spend(a);this.chase={target,delay:id==='pendulum'?.30:.24};
        break;
      case 'keel':
        if(!a.chargedRelease)return;
        this.spend(a);
        this.anchor={x:target.x,y:target.y,z:0};
        this.strike(id,this.anchor,h.dir);
        break;
      case 'sluice':
        if(a.start.z>1&&(a.normalStage!==undefined||/(?:^|_)air_[123]$/.test(a.motion.id))){
          this.landing=a;this.ready=2;
        }
        break;
    }
  }
  private wave(id:'sluice'|'keel',center:Vec3){
    const pull=id==='keel',radius=pull?220:155;
    for(const e of this.arena.enemies){
      if(e.dead||e.statuses.anchor||e.z>128||laneDistance(e,center)>radius)continue;
      const movable=!e.boss&&!e.elite&&e.tier!=='elite',dir=direction(e.x-center.x,this.p.dir);
      const touched=this.arena.hit(e,{...this.hit(id,dir,pull?.45:.65,pull?9:14),
        point:{...foot(e),z:e.z+29},crowdControl:movable,launch:movable&&!pull?290:undefined});
      if(pull&&touched&&movable&&!e.dead){
        e.vx=clamp((center.x-e.x)*7,-675,675);
        e.vy=clamp((center.y-e.y)*7,-350,350);
      }
    }
  }
  tick(dt:number){
    const id=this.book().forgeSoul;
    if(!id)return;
    this.ready=Math.max(0,this.ready-dt);
    if(this.pulse){
      this.pulse.progress+=dt/duration;
      if(this.pulse.progress>=1)this.pulse=undefined;
    }
    // Defer area contact until the parent hit, including death, has settled.
    if(this.anchor){
      const point=this.anchor;this.anchor=undefined;
      this.wave('keel',point);
    }
    if(this.landing){
      if(!this.ready)this.landing=undefined;
      else if(this.p.z<=0&&this.p.vz<=0){
        this.spend(this.landing);this.landing=undefined;
        this.strike('sluice',this.p,this.p.dir);
        this.wave('sluice',foot(this.p));
      }
    }
    if(this.chase&&(this.chase.delay-=dt)<=1e-7){
      const {target}=this.chase;this.chase=undefined;
      if(target.dead||target.invulnerable>0||!this.arena.enemies.includes(target))return;
      const shadow=id==='masque',dir=shadow?target.dir:direction(target.x-this.p.x,this.p.dir);
      const point={x:target.x-dir*18,y:target.y,z:target.z+53};
      this.strike(id,point,dir);
      this.arena.hit(target,{...this.hit(id,dir,shadow?.70:.80,shadow?10:35),point,piercesGuard:true});
    }
  }
}
