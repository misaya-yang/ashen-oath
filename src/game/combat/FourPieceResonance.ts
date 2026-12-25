import {GEAR_SET_IDS,SET_NAMEPLATES as setNameplate,type GearSetId} from '../../data/gearConfig';
import type {ActorViewState,CombatEvent,Element,PlayerLoadout,ProjectileViewState,SkillDefinition,Vec3,ZoneViewState} from '../../shared/types';
import {readSetResonance,resonanceDuration,type ResonanceDebt,type SetResonanceSave} from '../../shared/setResonance';
import {hybridClock,hybridCooldown,hybridFor,hybridTitle,type Hybrid} from '../../shared/hybridSets';
import {grantWard} from './wardDiscipline';
import {between,body,shotEntry} from './collision';
import {laneDistance,radialContactRadius} from './groundGeometry';
import {direction,foot,type Action,type Arena,type Hit} from './model';

const marks={
  hearth:{move:'set-hearth-trail',radius:89,height:54,element:'fire',color:'#ffa46a'},
  vigil:{move:'set-vigil-wave',radius:142,height:100,element:'physical',color:'#ffe09c'},
  gale:{move:'set-gale-echo',radius:112,height:105,element:'arcane',color:'#87e9cc'},
  reliquary:{move:'set-reliquary-seal',radius:42,height:0,element:'arcane',color:'#dbd1f7'},
  astral:{move:'set-astral-bolt',radius:5,height:0,element:'arcane',color:'#c5cdff'},
  breaker:{move:'set-breaker-echo',radius:37,height:0,element:'sword',color:'#ef809e'}
} as const;
const starTint={fire:'#ff9b66',frost:'#98e1ff',lightning:'#c6b4ff'};
const EPS=1e-7,boltSpeed=610;
type Active=ResonanceDebt&{serial:number;orientation?:number;vx?:number;vy?:number};
type Data=NonNullable<CombatEvent['data']>;
export class FourPieceResonance {
  private mix?:Hybrid;
  private critical=0;
  private fields:Active[]=[];
  private serial=0;
  private trails=new WeakSet<Action>();
  private echoes=new WeakSet<Action>();
  constructor(private readonly arena:Arena,private readonly build:()=>PlayerLoadout,private readonly library:()=>ReadonlyMap<string,SkillDefinition>){}
  private get p(){return this.arena.player;}
  private wearing(id:GearSetId){return !this.p.dead&&(this.build().setCounts?.[id]??0)>=4;}
  private retains(d:ResonanceDebt){
    return d.lead?!this.p.dead&&this.mix?.lead===d.lead&&this.mix.echo===d.kind:this.wearing(d.kind);
  }
  private remember(d:ResonanceDebt){const f={...d,serial:--this.serial};this.fields.push(f);return f;}
  private start(kind:GearSetId,at:Vec3,power:number,more:Partial<ResonanceDebt>={}){
    return this.remember({kind,...at,dir:this.p.dir,age:0,paid:0,power,...more});
  }
  private receipt(id:GearSetId,v:Vec3,target?:string,data?:Data){
    this.p.statuses.setIndex=GEAR_SET_IDS.indexOf(id);this.p.statuses.setPulse=.84;
    const mix=this.mix;
    this.p.statuses.setLead=mix?GEAR_SET_IDS.indexOf(mix.lead)+1:0;
    this.arena.emit('action',{...v,actorId:this.p.uid,targetId:target,moveId:'set-'+id,phase:'resonance',kind:id,
      dir:this.p.dir,element:typeof data?.element==='string'?data.element:marks[id].element,color:marks[id].color,
      text:mix?hybridTitle(mix):setNameplate[id].title,data:{resonance:id,...(mix?{lead:mix.lead}:{}),...data}});
  }
  /** Clear only set-owned state on unequip, not the saved real-time cooldown. A 5→4 swap is still a four-piece. */
  reconcile(reset=false){
    this.mix=hybridFor(this.build().setCounts);
    this.fields=this.fields.filter(d=>!reset&&this.retains(d));
    if(reset||!this.wearing('breaker'))this.critical=0;
  }
  expireCombo(){this.critical=0;}
  get zones():ZoneViewState[]{
    const out:ZoneViewState[]=[];
    for(const f of this.fields){
      if(f.kind==='astral')continue;
      const m=marks[f.kind],duration=resonanceDuration[f.kind];
      const target=f.kind==='breaker'?this.arena.enemies.find(e=>e.uid===f.target&&!e.dead):undefined;
      out.push({id:f.serial,owner:this.p.uid,team:'player',kind:m.move,sourceMove:m.move,element:m.element,
        x:target?.x??f.x,y:target?.y??f.y,dir:f.dir,radius:m.radius,width:m.radius*2,depth:m.radius/1.65,
        delay:0,life:duration-f.age,duration,active:true,color:m.color,progress:f.age/duration});
    }
    return out;
  }
  get projectiles():ProjectileViewState[]{
    return this.fields.filter(f=>f.kind==='astral').map(f=>({id:f.serial,owner:this.p.uid,team:'player',kind:'star-arrow',
      sourceMove:marks.astral.move,element:f.element!,x:f.x,y:f.y,z:f.z,dir:f.dir,vx:f.vx??0,vy:f.vy??0,rotation:f.orientation,
      radius:marks.astral.radius,color:starTint[f.element!],targetId:f.target,life:resonanceDuration.astral-f.age,duration:resonanceDuration.astral}));
  }
  get hasFields(){return this.fields.length>0;}
  save():SetResonanceSave|undefined{
    if(!this.fields.length&&!this.critical)return;
    return {critical:this.critical,pending:this.fields.map(({serial:_s,orientation:_o,vx:_x,vy:_y,...d})=>d)};
  }
  restore(save:unknown,liveCombo:boolean){
    this.clear();const state=readSetResonance(save);if(!state)return;
    if(liveCombo&&this.wearing('breaker'))this.critical=state.critical;
    for(const d of state.pending){
      if(!this.retains(d)||d.x<0||d.x>this.arena.width||d.y<260||d.y>650)continue;
      if(d.kind==='breaker'&&!d.lead&&!this.arena.enemies.some(e=>e.uid===d.target&&!e.dead))continue;
      this.remember(d); // No new cast, reward, sound or initial pulse on load.
    }
  }
  /** Room-local geometry and old action identities cannot follow a player through a door. */
  finishRoom(){this.fields=[];this.trails=new WeakSet();this.echoes=new WeakSet();}
  clear(){this.finishRoom();this.critical=0;}
  contact(foe:ActorViewState,h:Hit,actual:number,crit:boolean,final:boolean,moon:boolean){
    const a=h.sourceAction;if(!a||h.secondary||foe.statuses.anchor||actual<=0)return;
    if(this.mix?.lead==='hearth'&&(final||a.chargedRelease)&&!this.trails.has(a)){
      this.trails.add(a);this.answer(foe,final?'finisher':'charge');
    }
    if(this.mix?.lead==='breaker'&&(moon||crit&&a.spell?.kind==='active')&&!this.echoes.has(a)){
      this.echoes.add(a);this.answer(foe,moon?'moon':'skill-crit');
    }
    if(this.wearing('hearth')&&(final||a.chargedRelease)&&!this.trails.has(a)){
      this.trails.add(a);const v={...foot(foe),z:0};
      this.start('hearth',v,this.build().stats.attack*.23,{dir:h.dir});
      this.receipt('hearth',v,foe.uid,{sourceMove:h.move,trigger:final?'finisher':'charge'});
    }
    if(!this.wearing('breaker'))return;
    if(crit)this.critical=Math.min(15,this.critical+1);
    const melee=a.motion.family==='light'||a.motion.family==='heavy';
    if((moon||this.critical>=15)&&(a.normalStage!==undefined||a.spell||melee||h.move==='blood_moon_finisher')&&!foe.dead&&!this.echoes.has(a)){
      this.echoes.add(a);this.start('breaker',foot(foe),actual*.25,{target:foe.uid,dir:h.dir});
      this.receipt('breaker',foe,foe.uid,{sourceMove:h.move,base:actual,fraction:.25,trigger:moon?'moon':'critical-chain'});
    }
  }
  guard(foe:ActorViewState,reason:'parry'|'overflow'){
    if(foe.dead||foe.team!=='enemy'||!this.arena.enemies.includes(foe))return;
    if(this.mix?.lead==='vigil'&&reason==='parry')this.answer(foe,reason);
    if(!this.wearing('vigil')||(this.p.cooldowns['set-vigil-wave']||0)>EPS)return;
    this.p.cooldowns['set-vigil-wave']=3;
    this.start('vigil',{...foot(this.p),z:0},this.build().stats.attack*.80);
    this.receipt('vigil',this.p,foe.uid,{trigger:reason});
  }
  evade(origin:Vec3,foe:ActorViewState){
    if(foe.dead||foe.team!=='enemy'||!this.arena.enemies.includes(foe))return;
    if(this.mix?.lead==='gale')this.answer(foe,'perfect-dodge',origin);
    if(!this.wearing('gale'))return;
    this.start('gale',{...origin,z:0},this.build().stats.attack*.92);
    this.receipt('gale',origin,foe.uid,{trigger:'perfect-dodge'});
  }
  break(foe:ActorViewState,reason:'break'|'execute'){
    if(!(foe.boss||foe.elite||foe.tier==='elite'))return;
    if(this.mix?.lead==='reliquary')this.answer(foe,reason);
    if(!this.wearing('reliquary'))return;
    let choice='',best=Infinity;
    for(const [id,s] of this.library()){
      const cd=this.p.cooldowns[id]||0;
      if(s.kind==='active'&&!s.ultimate&&cd>0&&(cd<best||cd===best&&id<choice)){best=cd;choice=id;}
    }
    if(choice)this.p.cooldowns[choice]=0;
    const before=this.p.hp;
    if(!(this.p.statuses.ashSeal>0))this.p.hp=Math.min(this.p.maxHp,before+this.p.maxHp*.10);
    const heal=this.p.hp-before;
    this.start('reliquary',{...foot(foe),z:0},0);
    this.receipt('reliquary',foe,foe.uid,{trigger:reason,reset:choice,healed:heal});
    if(heal>0)this.arena.emit('heal',{...foot(this.p),actorId:this.p.uid,moveId:'set-reliquary',amount:heal,text:setNameplate.reliquary.title});
  }
  private victim(v:Vec3,source:string){
    let candidate:ActorViewState|undefined,origin:ActorViewState|undefined,nearest=390;
    for(const e of this.arena.enemies){
      if(e.dead||e.invulnerable>0||e.statuses.anchor)continue;
      const n=laneDistance(v,e);if(n>390)continue;
      if(e.uid===source){origin=e;continue;}
      if(n<nearest){nearest=n;candidate=e;}
    }
    return candidate??origin;
  }
  reaction(foe:ActorViewState,source:Element,trigger:string){
    if(this.mix?.lead==='astral')this.answer(foe,trigger);
    if(!this.wearing('astral')||foe.statuses.anchor)return;
    const element=source==='ice'?'frost':source;
    if(element!=='fire'&&element!=='frost'&&element!=='lightning')return;
    // A reaction was earned even if its original target fell to that reaction.
    const victim=this.victim(foe,foe.uid);
    for(const [id,s] of this.library())if(s.kind==='active'&&this.p.cooldowns[id]>0)
      this.p.cooldowns[id]=Math.max(0,this.p.cooldowns[id]-.6);
    this.receipt('astral',foe,victim?.uid,{trigger,element});
    if(!victim)return;
    this.launchStar(foe,victim,element,this.build().stats.attack*.65);
  }
  private launchStar(foe:ActorViewState,victim:ActorViewState,element:keyof typeof starTint,power:number,lead?:GearSetId){
    const at={x:foe.x,y:foe.y,z:foe.z+body(foe).height+56};
    this.start('astral',at,power,{element,source:foe.uid,target:victim.uid,dir:direction(victim.x-at.x,this.p.dir),...(lead?{lead}:{})});
    this.arena.emit('projectile',{...at,actorId:this.p.uid,targetId:victim.uid,moveId:marks.astral.move,kind:'star-arrow',phase:'release',
      element,color:starTint[element],targetX:victim.x,targetY:victim.y,dir:this.p.dir});
  }
  /** Each directional 3+2 pair gets one response. Only its field continues
   * ticking after a save. Shields and cooldown changes were paid on cast. */
  private answer(foe:ActorViewState,trigger:string,origin:Vec3=this.p){
    const p=this.p,mix=this.mix;
    if(!mix||p.dead||foe.statuses.anchor||(p.cooldowns[hybridClock]||0)>EPS)return;
    const {lead,echo}=mix,atk=this.build().stats.attack;
    const contact={...foot(foe),z:0},here={...foot(origin),z:0};
    let target=foe,at=contact;
    const data:Data={trigger};
    switch(echo){
      case 'hearth':
        this.start(echo,contact,atk*.12,{lead});
        break;
      case 'vigil':
        at={...foot(p),z:0};
        this.start(echo,at,atk*.38,{lead});
        grantWard(p,p.maxHp*.04,2.4,'trigger');
        break;
      case 'gale':
        at=here;
        p.cooldowns.dodge=Math.max(0,(p.cooldowns.dodge||0)-.6);
        this.start(echo,at,atk*.50,{lead});
        break;
      case 'reliquary':{
        let id='',longest=0;
        for(const [key,skill] of this.library()){
          const cd=p.cooldowns[key]||0;
          if(skill.kind==='active'&&!skill.ultimate&&cd>longest){id=key;longest=cd;}
        }
        if(!id)return;
        p.cooldowns[id]=Math.max(0,longest-2);
        data.skill=id;data.seconds=longest-p.cooldowns[id];
        this.start(echo,at,0,{lead});
        break;
      }
      case 'astral':{
        const victim=this.victim(foe,foe.uid);if(!victim)return;
        target=victim;
        const element=lead==='hearth'?'fire':lead==='gale'?'frost':'lightning';
        data.element=element;this.launchStar(foe,target,element,atk*.88,lead);
        break;
      }
      case 'breaker':{
        const victim=foe.dead?this.victim(foe,foe.uid):foe;if(!victim)return;
        target=victim;at=foot(target);
        this.start(echo,at,atk*.82,{lead,target:target.uid});
        break;
      }
    }
    p.cooldowns[hybridClock]=hybridCooldown;
    this.receipt(echo,at,target.uid,data);
  }
  private hit(f:Active,e:ActorViewState,element:string,poise:number,point?:Vec3){
    return this.arena.hit(e,{attacker:this.p,move:marks[f.kind].move,element,amount:f.power,poise,knock:0,
      secondary:true,resonanceSource:f.kind,sharedImpact:true,dir:direction(e.x-f.x,f.dir),point,piercesGuard:f.kind==='breaker',
      ...(f.kind==='breaker'?{echoAmount:true}:{})});
  }
  private splash(f:Active,beat:number){
    const m=marks[f.kind];
    this.arena.emit('zone',{x:f.x,y:f.y,z:0,actorId:this.p.uid,moveId:m.move,kind:m.move,phase:'pulse',element:m.element,radius:m.radius,dir:f.dir,data:{beat}});
    for(const e of this.arena.enemies){
      if(e.dead||e.statuses.anchor||e.z>m.height||laneDistance(f,e)>radialContactRadius(m.radius,e.boss))continue;
      const poise=f.kind==='hearth'?10+beat*1.5:f.kind==='gale'?21:34;
      this.hit(f,e,m.element,f.lead?poise*.55:poise);
    }
  }
  private advanceStar(f:Active,dt:number){
    let target=this.arena.enemies.find(e=>e.uid===f.target&&!e.dead);
    if(!target){target=this.victim(f,f.source??'');if(!target)return true;f.target=target.uid;}
    const dx=target.x-f.x,dy=target.y-f.y,dz=target.z+49-f.z,n=Math.hypot(dx,dy,dz)||1,travel=Math.min(n,dt*boltSpeed);
    const from=foot(f),to={x:f.x+dx/n*travel,y:f.y+dy/n*travel,z:f.z+dz/n*travel};
    f.vx=dx/n*boltSpeed;f.vy=dy/n*boltSpeed;f.orientation=Math.atan2(dy-dz,dx);f.dir=direction(dx,f.dir);
    // Earliest real swept body, excluding only the body that launched the arrow if another is targeted.
    let first:ActorViewState|undefined,t=Infinity;
    for(const e of this.arena.enemies){
      if(e.dead||e.invulnerable>0||e.statuses.anchor||e.uid===f.source&&e!==target)continue;
      const u=shotEntry(from,to,e,marks.astral.radius);if(u<t){first=e;t=u;}
    }
    if(first&&this.hit(f,first,f.element!,13,between(from,to,t)))return true;
    Object.assign(f,to);return false;
  }
  tick(dt:number){
    if(!this.fields.length||!(dt>0))return;
    // New receipts from a resolved hit belong to subsequent world ticks.
    for(const f of this.fields.slice()){
      const life=resonanceDuration[f.kind],live=Math.min(dt,life-f.age);f.age+=live;
      if(!this.retains(f)){f.age=life;continue;}
      if(f.kind==='hearth'){
        while(f.paid<6&&f.age+EPS>=(f.paid+1)*.5)this.splash(f,++f.paid);
      }else if(f.kind==='vigil'&&!f.paid&&f.age+EPS>=.07){f.paid=1;this.splash(f,1);}
      else if(f.kind==='gale'&&!f.paid&&f.age+EPS>=life){
        f.paid=1;this.splash(f,1);
        const before=this.p.stamina;this.p.stamina=Math.min(this.p.maxStamina,before+(f.lead?8:12));
        this.arena.emit('action',{...foot(f),actorId:this.p.uid,moveId:marks.gale.move,kind:'gale',phase:'refund',amount:this.p.stamina-before});
      }else if(f.kind==='breaker'&&!f.paid&&f.age+EPS>=life){
        f.paid=1;const target=this.arena.enemies.find(e=>e.uid===f.target&&!e.dead)??(f.lead?this.victim(f,f.target!):undefined);
        if(target)this.hit(f,target,'sword',0);
      }else if(f.kind==='astral'&&this.advanceStar(f,live))f.age=life;
    }
    this.fields=this.fields.filter(f=>f.age+EPS<resonanceDuration[f.kind]);
  }
}
