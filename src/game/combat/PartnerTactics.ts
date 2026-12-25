import {grantWard} from './wardDiscipline';
import {ASSIST_COOLDOWN,PARTNER_WINDOW,type AssistSkillDef} from '../../data/assistSkills';
import {company} from '../../data/company';
import {DUAL_OATH_COOLDOWN,V7_COMPANIONS} from '../../data/v7Companions';
import type {ActorViewState,PlayerLoadout} from '../../shared/types';
import type {Effects} from './Effects';
import {foot,type Action,type Arena,type Hit} from './model';
import {clamp} from './motions';
import {laneDistance} from './groundGeometry';

// A call marks only bodies that took the assist, for one short window.
// A second call, party swap or checkpoint restore never inherits its targets.
export class PartnerTactics{
 private spec?:AssistSkillDef;
 private castAt=0;
 private nextBell=0;
 private used=new WeakSet<Action>();
 private tagged=new Set<ActorViewState>();
 private charges=0;

 clear(p:ActorViewState){
  for(const foe of this.tagged)delete foe.statuses.partnerMark;
  this.tagged.clear();
  this.spec=undefined;
  p.statuses.partnerBeat=0;
 }

 update(p:ActorViewState){
  if(!this.spec)return;
  if(!(p.statuses.partnerBeat>0)||p.dead){this.clear(p);return;}
  if(this.spec.job==='guardian')return;
  for(const foe of this.tagged)if(!foe.dead)return;
  this.clear(p);
 }

 call(
  arena:Arena,
  fx:Effects,
  time:number,
  book:PlayerLoadout,
  spec:AssistSkillDef,
  chill:(boss:ActorViewState)=>void,
  reply?:{x:number;y:number},
  dualOathEligible=false,
 ):boolean{
  const p=arena.player,{job,element,color,radius}=spec,move='assist-'+job;
  const bondTier=book.partnerTier??1;
  const dualDef=V7_COMPANIONS[job]?.tier3DualOath;
  const dualOath=!!(dualOathEligible&&bondTier>=3&&dualDef&&!((p.cooldowns.dualOath||0)>0));
  this.clear(p);
  this.spec=spec;
  this.castAt=this.nextBell=time;
  this.used=new WeakSet<Action>();
  this.charges=job==='priest'?3:1;
  p.cooldowns.assist=ASSIST_COOLDOWN-(reply?8:0)-(book.passives.hearthAid_stride?3:0);
  if(dualOath)p.cooldowns.dualOath=dualDef.cooldown||DUAL_OATH_COOLDOWN;
  const x=reply?.x??clamp(p.x+p.dir*145,60,arena.width-60),y=reply?.y??p.y;
  const center={x,y,z:0};
  const effectRadius=dualOath?radius+36:radius;
  if(spec.pull)for(const foe of arena.enemies){
   if(foe.dead||foe.boss||foe.elite||foe.statuses.entering>0||foe.statuses.anchor||foe.invulnerable>0)continue;
   if(laneDistance(foe,center)<=effectRadius){
    foe.x+=(x-foe.x)*spec.pull;foe.y+=(y-foe.y)*spec.pull;
   }
  }
  const ward=spec.shieldPct??0;
  if(ward||book.passives.hearthAid_ward)grantWard(p,Math.round(p.maxHp*(ward+(book.passives.hearthAid_ward?.05:0))),ward?6:2.2,'support');
  const dualPower=dualOath?Math.min(2.6,dualDef.damageRatio):spec.power;
  const dualPoise=dualOath?Math.round(spec.poise*dualDef.poiseRatio):spec.poise;
  arena.emit('zone',{...center,actorId:p.uid,moveId:move,kind:dualOath?'dual-oath-'+job:move,phase:'burst',radius:effectRadius,dir:p.dir,element,color,
   text:dualOath?'合誓 · '+dualDef.name:'援护 · '+spec.name,data:{partnerJob:job,bondTier,dualOath}});
  arena.emit('shake',{...foot(p),actorId:p.uid,dir:p.dir,amount:dualOath?14:9,duration:dualOath?.28:.22});
  fx.radial(x,y,effectRadius,190,{attacker:p,move,dir:p.dir,element,amount:book.stats.attack*dualPower,
   poise:dualPoise+(reply?22:0)+(book.passives.hearthAid_impact?18:0),heavy:true,secondary:true,crowdControl:!!spec.freeze||!!spec.pull||dualOath,onHit:foe=>{
    if(foe.hp<=0||foe.statuses.anchor||foe.statuses.entering>0)return;
    if(job!=='guardian'){
     this.tagged.add(foe);
     foe.statuses.partnerMark=1;
    }
    if(spec.freeze){
     if(foe.boss)chill(foe);
     else foe.statuses.frozen=Math.max(foe.statuses.frozen||0,foe.elite?.54:spec.freeze);
    }
   }});
  const active=this.tagged.size>0||job==='guardian';
  if(active)p.statuses.partnerBeat=PARTNER_WINDOW;
  arena.emit('message',{...center,actorId:p.uid,kind:'assist',
   text:dualOath
    ?'合誓终结 · '+company[job].name+'「'+dualDef.name+'」　'+dualDef.cue
    :(reply?'截锋合击':'传火援护')+' · '+company[job].name+'「'+spec.name+'」'+(active?'　'+spec.cue:''),
   data:{partnerJob:job,bondTier,dualOath}});
  return dualOath;
 }

 /** Tier-2 passive synergy hooks (strictly gated on partnerTier >= 2 and active assistJob). */
 onPoiseBreak(arena:Arena,fx:Effects,book:PlayerLoadout,target:ActorViewState){
  if((book.partnerTier??1)<2||!book.assistJob)return;
  const p=arena.player;
  if(book.assistJob==='paladin'){
   const center=foot(target);
   arena.emit('zone',{...center,actorId:p.uid,targetId:target.uid,kind:'partner-synergy-paladin',phase:'burst',radius:95,dir:p.dir,element:'fire',color:'#fbbf24'});
   fx.radial(center.x,center.y,95,150,{attacker:p,move:'synergy-paladin',dir:p.dir,element:'fire',amount:book.stats.attack*.26,poise:8,burn:2.5,heavy:false,secondary:true});
  }else if(book.assistJob==='priest'){
   this.pullShockwave(arena,target);
  }
 }

 onWallBounce(arena:Arena,book:PlayerLoadout,target:ActorViewState){
  if((book.partnerTier??1)<2||book.assistJob!=='priest')return;
  this.pullShockwave(arena,target);
 }

 onBackstab(arena:Arena,book:PlayerLoadout,target:ActorViewState,applyHit:(t:ActorViewState,h:Hit)=>void){
  if((book.partnerTier??1)<2||book.assistJob!=='assassin')return;
  const p=arena.player;
  if(p.cooldowns.dodge>0)p.cooldowns.dodge=Math.max(0,p.cooldowns.dodge-.15);
  if((p.cooldowns.partnerBackstab||0)>0||target.dead)return;
  p.cooldowns.partnerBackstab=1.5;
  applyHit(target,{attacker:p,move:'synergy-assassin',dir:p.dir,element:'lightning',amount:book.stats.attack*.12,poise:4,knock:0,secondary:true,heavy:false});
 }

 onParry(arena:Arena,book:PlayerLoadout){
  if((book.partnerTier??1)<2||book.assistJob!=='guardian')return;
  const p=arena.player;
  p.stamina=Math.min(p.maxStamina,p.stamina+10);
  p.statuses.armor=Math.max(p.statuses.armor||0,1.0);
 }

 onElementalReaction(arena:Arena,book:PlayerLoadout){
  if((book.partnerTier??1)<2||book.assistJob!=='elementalist')return;
  const p=arena.player;
  if((p.cooldowns.partnerElemRelay||0)>0)return;
  p.cooldowns.partnerElemRelay=1.5;
  if((p.cooldowns.assist||0)>0)p.cooldowns.assist=Math.max(0,p.cooldowns.assist-3);
 }

 private pullShockwave(arena:Arena,target:ActorViewState){
  const p=arena.player,center=foot(target);
  arena.emit('zone',{...center,actorId:p.uid,targetId:target.uid,kind:'partner-synergy-priest',phase:'burst',radius:150,dir:p.dir,element:'fire',color:'#ff9969'});
  for(const foe of arena.enemies){
   if(foe===target||foe.dead||foe.boss||foe.elite||foe.statuses.entering>0||foe.statuses.anchor||foe.invulnerable>0)continue;
   if(laneDistance(foe,center)<=150){
    foe.x+=(center.x-foe.x)*.28;foe.y+=(center.y-foe.y)*.28;
   }
  }
 }

 private reward(arena:Arena,target:ActorViewState,spec:AssistSkillDef){
  const p=arena.player,{element,color,job,payoff}=spec;
  arena.emit('zone',{...foot(target),actorId:p.uid,targetId:target.uid,phase:'burst',moveId:'assist-'+job,
    kind:'partner-coda',dir:p.dir,element,color,radius:87});
  arena.emit('message',{...foot(target),actorId:p.uid,kind:'partner-coda',text:company[job].name+' · '+payoff});
  if(--this.charges<=0)this.clear(p);
 }

 absorb(arena:Arena){
  const p=arena.player;
  if(!(p.statuses.partnerBeat>0)||this.spec?.job!=='guardian')return;
  p.stamina=Math.min(p.maxStamina,p.stamina+18);
  p.statuses.armor=Math.max(p.statuses.armor||0,1.2);
  this.reward(arena,p,this.spec);
 }

 // Called only on actual unshielded direct damage, after phase gates.
 land(arena:Arena,fx:Effects,time:number,book:PlayerLoadout,target:ActorViewState,hit:Hit,paid:boolean,back:boolean){
  const p=arena.player,spec=this.spec,action=hit.sourceAction;
  if(!spec||!action||action.startedAt<=this.castAt||action.spell?.ultimate||p.dead||
    !(p.statuses.partnerBeat>0)||!this.tagged.has(target))return 0;
  let poise=0;
  switch(spec.job){
   case 'swordsman':
    if(action.normalStage===undefined)return 0;
    if(target.boss||target.elite)poise=24;
    else hit.launch=Math.max(hit.launch||0,325);
    break;
   case 'paladin':
    if(!hit.heavy&&!hit.launch&&!hit.slam)return 0;
    poise=46;break;
   case 'assassin':
    if(!back)return 0;
    p.cooldowns.dodge=0;
    // Backstab exposure is not a fire affliction. It must never
    // create a damage timer or refresh an existing ignition.
    target.statuses.partnerExposed=2;break;
   case 'mage':
    if(!paid)return 0;
    if(p.classId==='mage')p.mana=Math.min(p.maxMana,p.mana+18);
    else p.stamina=Math.min(p.maxStamina,p.stamina+18);
    break;
   case 'priest': {
    if(this.used.has(action)||time<this.nextBell||p.hp>=p.maxHp)return 0;
    this.used.add(action);this.nextBell=time+.6;
    const amount=Math.min(Math.round(p.maxHp*.03),p.maxHp-p.hp);
    p.hp+=amount;
    arena.emit('heal',{...foot(p),actorId:p.uid,moveId:'assist-priest',amount});
    break;
   }
   case 'elementalist': {
    if(!paid)return 0;
    const {x,y}=target,dir=p.dir,move='paired-lightning';
    // Reserve part of the old 2.4x summon for a dodgeable second
    // impact. No chase, additional on-hit procs or health scaling.
    fx.zone({owner:p,dir,kind:move,move,element:'lightning',x,y,radius:114,depth:69,delay:.21,duration:.49,
     pulse:()=>fx.radial(x,y,114,185,{attacker:p,move,dir,element:'lightning',heavy:true,secondary:true,
      amount:book.stats.attack*.85,poise:14})});
    break;
   }
   default:return 0;
  }
  this.reward(arena,spec.job==='mage'||spec.job==='priest'?p:target,spec);
  return poise;
 }
}
