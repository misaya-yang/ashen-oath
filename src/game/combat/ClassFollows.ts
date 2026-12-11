import type {ActorViewState,CombatSnapshot,Direction,SkillDefinition,Vec3} from '../../shared/types';
import {foot,type Action,type Arena,type Hit} from './model';
import {laneDistance} from './groundGeometry';
import {clamp} from './motions';
import {combatBalance} from '../../data/combatBalance';

export type FollowKind='well-lead'|'lift-wave'|'shadow-return'|'ward-drive'|'chain-anvil'|'ice-conductor';
export interface FollowReceipt {kind:FollowKind;target:ActorViewState;ground:Vec3;from:Vec3;until:number}
export interface FollowChoice {receipt:FollowReceipt;x:number;y:number}
export interface FollowResult {kind:FollowKind;target:ActorViewState;point:Vec3}
const label:Record<FollowKind,string>={'well-lead':'移井','lift-wave':'追空裁波','shadow-return':'返影','ward-drive':'卸盾横推','chain-anvil':'落链钉砧','ice-conductor':'冰芯导雷'};
const followArts:Record<FollowKind,readonly string[]>={
 'well-lead':['winter_well','aux_frost_sink'],'lift-wave':['paladin_flame'],'shadow-return':['dodge'],
 'ward-drive':['guardian_crush'],'chain-anvil':['priest_quake'],'ice-conductor':['elementalist_thunder']
};

/** One short-lived, real contact, not another permanent character buff. */
export class ClassFollows{
 private last?:FollowReceipt;
 private credited=new WeakSet<Action>();
 private wardUntil=0;
 clear(){this.last=undefined;this.wardUntil=0;this.credited=new WeakSet();}
 retireWard(){this.wardUntil=0;if(this.last?.kind==='ward-drive')this.last=undefined;}
 openWard(now:number,duration:number){this.retireWard();this.wardUntil=now+duration;}
 ward(now:number,p:ActorViewState,attacker:ActorViewState,absorbed:number){
   if(p.profession==='guardian'&&now<this.wardUntil&&absorbed>0&&p.statuses.ward>0){
     this.last={kind:'ward-drive',target:attacker,ground:foot(attacker),from:foot(p),until:Math.min(now+1.6,this.wardUntil)};
   }
 }
 lift(now:number,a:Action,e:ActorViewState){
   // Called only after the physical blade sweep raises this living foe's juggle
   // counter. A delayed launch-wake, block, corpse arc or preexisting lift cannot qualify.
   if(a.motion.id!=='paladin_rise'||this.credited.has(a))return;
   this.credited.add(a);this.last={kind:'lift-wave',target:e,ground:foot(e),from:{...a.start},until:now+1.08};
 }
 contact(now:number,p:ActorViewState,e:ActorViewState,h:Hit,open:boolean){
   const a=h.sourceAction;if(!open||h.secondary||!a||h.attacker!==p||p.dead||e.team!=='enemy')return;
   let kind:FollowKind|undefined;
   if(!p.profession&&p.classId==='mage'&&(h.move==='mage_spark'||h.move==='mage_twin'||h.move==='mage_orb'))kind='well-lead';
   else if(p.profession==='assassin'&&h.move==='assassin_backstab'&&(p.x-e.x)*e.dir<0)kind='shadow-return';
   else if(p.profession==='priest'&&h.move==='priest_hook'&&!e.boss&&!e.statuses.anchor&&!e.dead)kind='chain-anvil';
   else if(p.profession==='elementalist'&&h.move==='elementalist_spike'&&!e.dead&&e.statuses.reactionMark===2)kind='ice-conductor';
   if(!kind||this.credited.has(a))return;
   this.credited.add(a);this.last={kind,target:e,ground:foot(e),from:{...a.start},until:now+(kind==='lift-wave'?1.08:1.5)};
 }
 /** Freeze the opportunity on the input edge. A buffered premature cast cannot buy a future contact. */
 choose(now:number,p:ActorViewState,key:string|undefined,x:number,y:number):FollowChoice|undefined{
   const r=this.last;if(!r||r.until<now)return;
   if(!key||!followArts[r.kind].includes(key))return;
   const ok=r.kind==='shadow-return'?!y&&x*(r.from.x-p.x)>4:
     r.kind==='ward-drive'||r.kind==='chain-anvil'||r.kind==='well-lead'?x===p.dir:true;
   if(ok)return {receipt:r,x,y};
 }
 private available(r:FollowReceipt,p:ActorViewState,now:number,dir:Direction,spell?:SkillDefinition){
   const t=r.target;
   switch(r.kind){
    case 'well-lead':return p.z<=1&&(r.ground.x-p.x)*dir>=0&&laneDistance(p,r.ground)<=(spell?.range??370);
    case 'lift-wave':return !t.dead&&t.z>1&&(t.x-p.x)*dir>=0&&laneDistance(p,t)<=(spell?.range??0)&&Math.abs(t.y-p.y)<=64;
    case 'shadow-return':return p.z<=1&&Math.abs(r.from.x-p.x)>4;
    case 'ward-drive':return p.statuses.ward>0&&p.statuses.wardTime>0&&p.z<=1&&!(p.statuses.shieldAway>0)&&now<=this.wardUntil;
    case 'chain-anvil':return !t.dead&&!t.boss&&!t.statuses.anchor&&p.z<=1&&laneDistance(p,t)<=145&&(t.x-p.x)*dir>=-16;
    case 'ice-conductor':return !t.dead&&t.invulnerable<=0&&t.statuses.reactionMark===2&&t.statuses.reactionMarkTime>0&&
       (t.x-p.x)*dir>=0&&laneDistance(p,t)<=(spell?.range??0);
   }
 }
 preview(now:number,p:ActorViewState,ready:(id:string)=>SkillDefinition|undefined,canDodge:boolean):CombatSnapshot['followUp']{
   const r=this.last;if(!r||r.until<=now)return;
   const name=label[r.kind],remaining=r.until-now;
   if(r.kind==='shadow-return'){
     if(canDodge&&this.available(r,p,now,p.dir))return {name,remaining,control:'dodge',direction:r.from.x<p.x?'left':'right'};
     return;
   }
   for(const id of followArts[r.kind]){
     const skill=ready(id);
     if(!skill||!this.available(r,p,now,p.dir,skill))continue;
     const direction=r.kind==='well-lead'||r.kind==='chain-anvil'||r.kind==='ward-drive'?(p.dir>0?'right':'left'):undefined;
     return {name,remaining,skill:id,direction};
   }
 }
 apply(arena:Arena,now:number,a:Action,c?:FollowChoice){
   const r=c?.receipt;if(!c||!r||r!==this.last||r.until<now)return;
   const p=arena.player,t=r.target,dir=a.direction,kind=r.kind;
   if(!this.available(r,p,now,dir,a.spell))return;
   let point={...r.ground};
   switch(kind){
    case 'well-lead':{
      const reach=a.spell?.range??370;
      // Split the distance to the nearest off-lane enemy. A solo target
      // anchors the vortex at the point of contact even while we move.
      const {reachY,neighbourRange}=combatBalance.wellLead;
      let nearest:number=neighbourRange,offset=0;
      for(const other of arena.enemies){
        if(other===t||other.dead||other.hp<=0||other.invulnerable>0)continue;
        const dist=laneDistance(point,other);
        if(dist<nearest){nearest=dist;offset=(other.y-point.y)*.5;}
      }
      point.y=clamp(point.y+clamp(offset,-reachY,reachY),332,566);point.z=0;
      const d=laneDistance(p,point);if(d>reach){const k=reach/d;point.x=p.x+(point.x-p.x)*k;point.y=p.y+(point.y-p.y)*k;}
      a.target={...point};break;
    }
    case 'lift-wave':{
      point=foot(t);break;
    }
    case 'shadow-return':{
      if(c.x*(r.from.x-p.x)<=4)return;
      const dx=r.from.x-p.x,dy=r.from.y-p.y,d=Math.hypot(dx,dy*1.65);
      const k=Math.min(1,166/Math.max(1,d));point={x:p.x+dx*k,y:p.y+dy*k,z:0};break;
    }
    case 'ward-drive':{
      p.statuses.ward=0;p.statuses.wardTime=0;this.wardUntil=0;
      break;
    }
    case 'chain-anvil':{
      point={x:clamp(p.x+dir*58,38,arena.width-38),y:p.y,z:0};break;
    }
    case 'ice-conductor':{
      point=foot(t);break;
    }
   }
   this.last=undefined;a.follow={kind,target:t,point};
   arena.emit('action',{...foot(p),actorId:p.uid,targetId:t.uid,moveId:a.motion.id,phase:'class-link',kind,text:label[kind],dir,
     targetX:point.x,targetY:point.y,data:{targetZ:point.z}});
 }
}
