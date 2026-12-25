import type {ActorViewState,CombatSnapshot,Direction,SkillDefinition,Vec3} from '../../shared/types';
import {foot,type Action,type Arena,type Hit} from './model';
import {laneDistance} from './groundGeometry';
import {clamp} from './motions';
import {combatBalance} from '../../data/combatBalance';

export type FollowKind='well-lead'|'lift-wave'|'shadow-return'|'ward-drive'|'chain-anvil'|'ice-conductor'|
 'hook-lift'|'cross-brand'|'turn-fan'|'counter-disc'|'shield-mark'|'frost-arc';
export interface FollowReceipt {kind:FollowKind;target:ActorViewState;ground:Vec3;from:Vec3;until:number}
export interface FollowChoice {receipt:FollowReceipt;x:number;y:number}
export interface FollowOption {id:string; name:string; remaining:number; direction:'left'|'right'|'neutral'; kind:FollowKind|'frost-fan'|'fury-wheel'}
const emptyOptions:readonly FollowOption[]=[];
/** Both arming and real release must use the paid status AND its actual authored shell. */
export function frostFanWindow(p:ActorViewState,shellSeconds:number){
 return p.statuses.ward>0?Math.max(0,Math.min(p.statuses.wardTime||0,shellSeconds)):0;
}
export const furyWheelWindow=(p:ActorViewState)=>p.statuses.professionFury||0;
export interface FollowResult {kind:FollowKind;target:ActorViewState;point:Vec3}
const label:Record<FollowKind,string>={'well-lead':'移井','lift-wave':'追空裁波','shadow-return':'返影','ward-drive':'卸盾横推','chain-anvil':'落链钉砧','ice-conductor':'冰芯导雷',
 'hook-lift':'收索挑空','cross-brand':'旗印裁线','turn-fan':'回身飞锋','counter-disc':'逆击追盾','shield-mark':'追盾落印','frost-arc':'沿霜迁步'};
const followArts:Record<FollowKind,readonly string[]>={
 'well-lead':['winter_well','aux_frost_sink'],'lift-wave':['paladin_flame'],'shadow-return':['dodge'],
 'ward-drive':['guardian_crush'],'chain-anvil':['priest_quake'],'ice-conductor':['elementalist_thunder'],
 'hook-lift':['aux_heel_quake'],'cross-brand':['paladin_cross'],'turn-fan':['assassin_fan'],
 'counter-disc':['guardian_boomerang'],'shield-mark':['guardian_drop'],'frost-arc':['elementalist_blink'],
};
const forward=(kind:FollowKind)=>kind==='well-lead'||kind==='ward-drive'||kind==='chain-anvil'||
  kind==='hook-lift'||kind==='cross-brand'||kind==='counter-disc'||kind==='shield-mark'||kind==='frost-arc';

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
   if(!open||h.secondary||h.attacker!==p||p.dead||e.team!=='enemy')return;
   // A successful counter is resolved after the guarding action ends, so
   // there is no source swing. A normal parry never earns this redirect.
   if(h.move==='guardian_reflect'&&p.profession==='guardian'&&!e.dead&&!e.statuses.anchor){
     this.last={kind:'counter-disc',target:e,ground:foot(e),from:foot(p),until:now+1.2};
     return;
   }
   const a=h.sourceAction;if(!a)return;
   let kind:FollowKind|undefined;
   if(!p.profession&&p.classId==='mage'&&(h.move==='mage_spark'||h.move==='mage_twin'||h.move==='mage_orb'||h.move==='aux_brazier_fan'))kind='well-lead';
   else if(h.move==='aux_coal_hook'&&!e.dead&&!e.boss&&!e.statuses.anchor)kind='hook-lift';
   else if(h.move==='paladin_fall'&&p.statuses.professionBlessing>0&&!e.dead)kind='cross-brand';
   else if(h.move==='assassin_flurry'&&!e.boss&&!e.statuses.anchor&&!e.dead)kind='turn-fan';
   else if(h.move==='guardian_boomerang'&&!e.dead)kind='shield-mark';
   else if(h.move==='elementalist_lance'&&!e.dead&&e.statuses.reactionMark===2)kind='frost-arc';
   else if(p.profession==='assassin'&&h.move==='assassin_backstab'&&(p.x-e.x)*e.dir<0)kind='shadow-return';
   else if(p.profession==='priest'&&h.move==='priest_hook'&&!e.statuses.anchor&&!e.dead)kind='chain-anvil';
   else if(p.profession==='elementalist'&&h.move==='elementalist_spike'&&!e.dead&&e.statuses.reactionMark===2)kind='ice-conductor';
   if(!kind||this.credited.has(a))return;
   this.credited.add(a);this.last={kind,target:e,ground:foot(e),from:{...a.start},until:now+(kind==='lift-wave'?1.08:1.5)};
 }
 /** Freeze the opportunity on the input edge. A buffered premature cast cannot buy a future contact. */
 choose(now:number,p:ActorViewState,key:string|undefined,x:number,y:number):FollowChoice|undefined{
   const r=this.last;if(!r||r.until<now)return;
   if(!key||!followArts[r.kind].includes(key))return;
   const ok=r.kind==='shadow-return'?!y&&x*(r.from.x-p.x)>4:r.kind==='turn-fan'?!x&&!y&&this.available(r,p,now,p.dir):
     !forward(r.kind)||x===p.dir;
   if(ok)return {receipt:r,x,y};
 }
 private available(r:FollowReceipt,p:ActorViewState,now:number,dir:Direction,spell?:SkillDefinition){
   const t=r.target;
   switch(r.kind){
    case 'hook-lift':return p.z<=1&&!t.dead&&t.invulnerable<=0&&(t.x-p.x)*dir>=-10&&laneDistance(t,p)<=121;
    case 'cross-brand':return !t.dead&&p.statuses.professionBlessing>0&&(r.ground.x-p.x)*dir>=0&&Math.abs(r.ground.y-p.y)<=88;
    case 'turn-fan':return !t.dead&&t.invulnerable<=0&&(t.x-r.from.x)*(p.x-t.x)>0&&Math.abs(t.x-p.x)>=25&&
      Math.abs(t.y-p.y)<=60&&laneDistance(t,p)<=(spell?.range??393);
    case 'counter-disc':return !t.dead&&t.invulnerable<=0&&(t.x-p.x)*dir>=52&&Math.abs(t.y-p.y)<=114&&
      laneDistance(t,p)<=(spell?.range??480);
    case 'shield-mark':return (r.ground.x-p.x)*dir>=0&&laneDistance(r.ground,p)<=(spell?.range??364);
    case 'frost-arc':return !t.dead&&t.invulnerable<=0&&t.statuses.reactionMark===2&&t.statuses.reactionMarkTime>0&&
      (t.x-p.x)*dir>=0&&laneDistance(p,t)>82&&laneDistance(p,t)<=(spell?.distance??185)+(spell?.radius??113)-8;
    case 'well-lead':return p.z<=1&&(r.ground.x-p.x)*dir>=0&&laneDistance(p,r.ground)<=(spell?.range??370);
    case 'lift-wave':return !t.dead&&t.z>1&&(t.x-p.x)*dir>=0&&laneDistance(p,t)<=(spell?.range??0)&&Math.abs(t.y-p.y)<=64;
    case 'shadow-return':return p.z<=1&&Math.abs(r.from.x-p.x)>4;
    case 'ward-drive':return p.statuses.ward>0&&p.statuses.wardTime>0&&p.z<=1&&!(p.statuses.shieldAway>0)&&now<=this.wardUntil;
    case 'chain-anvil':return !t.dead&&!t.statuses.anchor&&p.z<=1&&laneDistance(p,t)<=145&&(t.x-p.x)*dir>=-16;
    case 'ice-conductor':return !t.dead&&t.invulnerable<=0&&t.statuses.reactionMark===2&&t.statuses.reactionMarkTime>0&&
       (t.x-p.x)*dir>=0&&laneDistance(p,t)<=(spell?.range??0);
   }
 }
 /** Every usable bound destination gets credit, not just the book's first match. */
 options(now:number,p:ActorViewState,ready:(id:string,lead:number)=>{skill:SkillDefinition;wait:number}|undefined,canDodge:boolean,lead:number):readonly FollowOption[]{
   const r=this.last;if(!r||r.until<now+lead)return emptyOptions;
   let remaining=r.until-now;
   if(r.kind==='ward-drive')remaining=Math.min(remaining,p.statuses.wardTime||0);
   if(r.kind==='frost-arc'||r.kind==='ice-conductor')remaining=Math.min(remaining,r.target.statuses.reactionMarkTime||0);
   if(r.kind==='cross-brand')remaining=Math.min(remaining,p.statuses.professionBlessing||0);
   if(remaining<lead)return emptyOptions;
   if(r.kind==='shadow-return')return canDodge&&this.available(r,p,now+lead,p.dir)?
     [{id:'dodge',name:label[r.kind],kind:r.kind,remaining,direction:r.from.x<p.x?'left':'right'}]:emptyOptions;
   const options:FollowOption[]=[];
   for(const id of followArts[r.kind]){const choice=ready(id,lead);if(choice&&r.until>=now+choice.wait&&remaining+1e-10>=choice.wait&&this.available(r,p,now+choice.wait,p.dir,choice.skill))
     options.push({id,name:label[r.kind],kind:r.kind,remaining,direction:forward(r.kind)?(p.dir>0?'right':'left'):'neutral'});}
   return options;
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
     const direction=forward(r.kind)?(p.dir>0?'right':'left'):undefined;
     return {name,remaining,skill:id,direction};
   }
 }
 apply(arena:Arena,now:number,a:Action,c?:FollowChoice){
   const r=c?.receipt;if(!c||!r||r!==this.last||r.until<now)return;
   const p=arena.player,t=r.target,dir=a.direction,kind=r.kind;
   if(!this.available(r,p,now,dir,a.spell))return;
   let point={...r.ground};
   switch(kind){
    case 'hook-lift':point=foot(t);break;
    case 'counter-disc':point=foot(t);break;
    case 'cross-brand':
    case 'shield-mark':a.target={...point};break;
    case 'turn-fan':{
      // A neutral follow turns back only after genuinely passing a victim.
      // Directional throws retain their ordinary aim.
      p.dir=a.direction=t.x<p.x?-1:1;
      point=foot(t);a.target={...point};break;
    }
    case 'frost-arc':{
      // Spend the ordinary step on a shallow diagonal. Freeze the victim's
      // last position here, so a subsequent dodge can escape the arrival.
      const distance=laneDistance(t,p)||1;
      const step=Math.min(a.spell?.distance??185,Math.max(0,distance-58))/distance;
      point={x:p.x+(t.x-p.x)*step,y:p.y+(t.y-p.y)*step,z:p.z};
      break;
    }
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
   arena.emit('action',{...foot(p),actorId:p.uid,targetId:t.uid,moveId:a.motion.id,phase:'class-link',kind,text:label[kind],dir:a.direction,
     targetX:point.x,targetY:point.y,data:{targetZ:point.z}});
 }
}
