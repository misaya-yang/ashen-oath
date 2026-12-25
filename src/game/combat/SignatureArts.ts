import type {ActorViewState,Element,SkillDefinition,Vec3} from '../../shared/types';
import {mageReleaseSocket} from '../animation/mageRig';
import {professionSocket} from '../animation/skillVaultArt';
import {between,body,shotEntry} from './collision';
import type {Effects} from './Effects';
import {direction,foot,type Action,type Arena,type Hit} from './model';
import {castMotion,clamp} from './motions';

export type SignatureLink={point:Vec3;victim?:string};
type Variant='sheath'|'riposte'|'brace'|'ram'|'recall'|'rise'|'plunge'|'pass'|'return'|
 'swing'|'hook'|'smash'|'well'|'swap'|'frost'|'fire'|'lightning';
type Phase='prime'|'catch'|'strike'|'finish';
const movable=(e:ActorViewState)=>!e.dead&&!e.boss&&!e.elite&&!e.statuses.anchor;
const ease=(n:number)=>{const u=clamp(n,0,1);return u*u*(3-2*u);};
const high=(at:Vec3,z=56)=>({x:at.x,y:at.y,z:at.z+z});

export function signatureMotion(skill:SkillDefinition){
 const m=castMotion(skill.id,skill.name,.05,(skill.duration!-.16),.11);
 m.reach=skill.range!;m.power=skill.power!;m.poise=skill.poiseDamage!;
 return m;
}

/** A link remembers a world position, never a second free cast of the
 * original art. Its lifetime and input buffering belong to BodyArtRunner. */
export class SignatureRun {
 private variant:Variant;
 private first:number;
 private beat=0;
 private aim:Vec3;
 private lane:number;
 private carried=new Set<ActorViewState>();
 private previous?:Vec3;
 private turn?:{start:Vec3;at:number};
 private readonly anchor:Vec3;

 constructor(arena:Arena,private action:Action,private skill:SkillDefinition,y:number,link?:SignatureLink){
  const p=arena.player,start=action.start,d=action.direction;
  const job=p.profession??p.classId!;
  this.anchor={...start};
  this.lane=Math.sign(y);
  this.aim=this.point(arena,start.x+d*skill.range!,start.y);
  p.statuses.signatureStep=link?1:0;
  switch(job){
   case 'swordsman':this.variant='sheath';this.first=.31;break;
   case 'guardian':
    this.variant=p.statuses.shieldAway>0?'recall':'brace';this.first=.35;
    this.aim.y=clamp(start.y+this.lane*69,332,566);
    if(this.variant==='recall')p.statuses.signatureStep=1;
    break;
   case 'paladin':{
    this.variant=link?'plunge':'rise';this.first=link?.38:.12;
    if(link){
     action.motion.active=.40;
     const foe=arena.enemies.find(e=>e.uid===link.victim&&!e.dead);
     const spot=foe??link.point;
     this.aim=this.point(arena,start.x+clamp(spot.x-start.x,-276,276),
      start.y+clamp(spot.y-start.y+this.lane*38,-102,102));
     this.face(arena,this.aim.x);
    }
    break;
   }
   case 'assassin':
    this.variant=link?'return':'pass';this.first=.15;
    this.aim=link?this.point(arena,link.point.x,link.point.y):
     this.point(arena,start.x+d*skill.range!,start.y+this.lane*77);
    this.face(arena,this.aim.x);
    break;
   case 'priest':
    this.variant='swing';this.first=.13;
    this.lane||=-1;
    this.aim.y=clamp(start.y+this.lane*67,332,566);
    break;
   case 'mage':
    this.variant=link?'swap':'well';this.first=link?.21:.15;
    this.aim=link?this.point(arena,link.point.x,link.point.y):
     this.point(arena,start.x+d*skill.range!,start.y+this.lane*93);
    this.face(arena,this.aim.x);
    break;
   case 'elementalist':
    this.variant=y<0?'frost':y>0?'fire':'lightning';this.first=.21;
    p.statuses.signatureStep=y<0?2:y>0?3:0;
    if(y<0)this.aim=this.point(arena,start.x+d*259,start.y);
    if(y>0)this.aim=foot(p);
    break;
  }
  this.emit(arena,'prime',high(p),high(p),0,this.first);
 }
 private point(arena:Arena,x:number,y:number,z=0){
  return {x:clamp(x,38,arena.width-38),y:clamp(y,332,566),z};
 }
 private face(arena:Arena,x:number){
  const p=arena.player;
  p.dir=this.action.direction=direction(x-p.x,this.action.direction);
  if(p.action)p.action.dir=p.dir;
 }
 private get element():Element{
  const v=this.variant;
  return v==='frost'||v==='fire'||v==='lightning'?v:this.skill.element!;
 }
 private emit(arena:Arena,phase:Phase,from:Vec3,point:Vec3,radius:number,duration=.22,width=radius*.55){
  const p=arena.player,dir=this.action.direction,moveId=this.skill.id;
  const target=phase==='prime'?this.aim:point;
  arena.emit('action',{...point,moveId,actorId:p.uid,kind:'signature',phase,dir,element:this.element,
   targetX:target.x,targetY:target.y,radius,width,duration,color:this.skill.color,heavy:phase==='finish',
   data:{variant:this.variant,beat:this.beat,fromX:from.x,fromY:from.y,fromZ:from.z,
     actorX:p.x,actorY:p.y,actorZ:p.z,targetZ:target.z}});
  if(phase==='prime'||phase==='catch')return;
  p.statuses.swingIndex=this.beat++;p.statuses.bodyBeat=.096;
  if(p.classId!=='mage')arena.emit('sound',{...foot(p),actorId:p.uid,moveId,
   kind:p.profession==='priest'?'chain-hammer':'flurry-beat',data:{beat:this.beat-1,final:phase==='finish'}});
 }
 catchBlow(arena:Arena,h:Hit){
  const p=arena.player,v=this.variant,a=this.action;
  if((v!=='sheath'&&v!=='brace')||a.age>.24||h.secondary||h.parryable===false||h.attacker.team!=='enemy'||h.amount<=0)return false;
  if(v==='brace'&&(h.attacker.x-p.x)*a.direction<0)return false;
  this.variant=v==='sheath'?'riposte':'ram';
  this.turn={start:foot(p),at:a.age};
  if(h.enemyBolt!==undefined)p.statuses.signatureBolt=h.enemyBolt;
  this.face(arena,h.attacker.x);
  this.aim=this.point(arena,p.x+a.direction*(v==='sheath'?220:134),p.y+clamp(h.attacker.y-p.y,-62,62));
  p.statuses.signatureStep=1;p.statuses.guardCatch=.14;
  p.invulnerable=Math.max(p.invulnerable,this.first-a.age+.04);
  arena.emit('parry',{...foot(p),actorId:p.uid,targetId:h.attacker.uid,moveId:this.skill.id,dir:a.direction});
  this.emit(arena,'catch',high(p),h.point??high(p),39,.13);
  return true;
 }
 private travel(arena:Arena,to:Vec3,t:number,stop=false,start=this.anchor){
  const p=arena.player,d=this.action.direction;
  const next=between(start,to,ease(t));
  p.y=next.y;
  if(stop)for(const e of arena.enemies){
   if(e.dead||e.z>85||Math.abs(e.y-p.y)>42||(e.x-p.x)*d<0)continue;
   const free=Math.max(0,(e.x-p.x)*d-(e.boss?66:44));
   next.x=p.x+Math.min(free,(next.x-p.x)*d)*d;
  }
  p.x=next.x;
 }
 private sweep(arena:Arena,h:Hit,from:Vec3,to:Vec3,radius:number,part:number,opts:Partial<Hit>={}){
  const struck:ActorViewState[]=[];
  for(const e of arena.enemies){
   if(e.dead)continue;
   const u=shotEntry(from,to,e,radius);
   if(!Number.isFinite(u))continue;
   if(arena.hit(e,{...h,...opts,element:this.element,amount:h.amount*part,poise:h.poise*part,
     point:between(from,to,u),dir:opts.dir??this.action.direction}))struck.push(e);
  }
  return struck;
 }
 private gather(spot:Vec3){
  for(const e of this.carried){
   if(!movable(e))continue;
   e.vx=clamp((spot.x-e.x)*13,-970,970);
   e.vy=clamp((spot.y-e.y)*11,-495,495);
  }
 }
 update(arena:Arena,fx:Effects,h:Hit,t:number,dt:number,moveY:number):SignatureLink|undefined{
  const p=arena.player,a=this.action,d=a.direction,start=this.anchor;
  const at=(x:number,y=0,z=0)=>this.point(arena,start.x+x*d,start.y+y,z);
  const weapon=(x:number,z=53)=>this.point(arena,p.x+x*d,p.y,p.z+z);
  const ready=t+1e-6>=this.first;
  const beats=p.profession==='priest'?3:this.variant==='recall'?2:1;
  if(this.beat>=beats)return;
  switch(this.variant){
   case 'sheath':
   case 'riposte':{
    const turn=this.turn;
    if(turn)this.travel(arena,this.aim,(t-turn.at)/(this.first-turn.at),false,turn.start);
    else this.travel(arena,t<.20?at(-46):at(46),t<.20?t/.20:(t-.20)/.11,false,t<.20?start:at(-46));
    if(!ready)return;
    const from=high(turn?.start??start),end=weapon(turn?49:148,68);
    this.sweep(arena,h,from,end,44,turn?1:.76,{heavy:true,piercesGuard:!!turn,riposte:!!turn});
    this.emit(arena,'finish',from,end,44);
    if(turn)this.face(arena,turn.start.x);
    return;
   }
   case 'brace':
   case 'ram':
   case 'recall':{
    if(this.variant==='recall'&&!this.previous){
     const shield=fx.recallShield(p,e=>this.carried.add(e));
     if(shield){
      this.previous=shield;
      this.emit(arena,'strike',shield,weapon(36),32);
     }else this.variant='brace';
    }
    const turn=this.turn;
    if(turn)this.travel(arena,this.aim,(t-turn.at)/(this.first-turn.at),true,turn.start);
    else this.travel(arena,at(this.previous?30:86,this.lane*69),t/.30,true);
    this.gather(weapon(56));
    if(!ready||p.statuses.shieldAway>0)return;
    const from=weapon(0,43),end=weapon(96,72);
    this.sweep(arena,h,from,end,55,this.variant==='brace'?.81:1,
     {heavy:true,piercesGuard:true,launch:turn?345:undefined,riposte:!!turn});
    p.statuses.bodySlam=.14;
    this.emit(arena,'finish',from,end,55);
    return;
   }
   case 'rise':{
    this.travel(arena,at(54,this.lane*35),t/.12,true);
    if(!ready)return;
    const from=weapon(0,25),end=weapon(106,90);
    const struck=this.sweep(arena,h,from,end,49,.41,{launch:540});
    this.emit(arena,struck.length?'strike':'finish',from,end,49);
    const target=struck.find(e=>!e.dead)??struck[0];
    if(target)return {point:foot(target),victim:target.uid};
    return;
   }
   case 'plunge':{
    this.travel(arena,{...this.aim,x:clamp(this.aim.x-46*d,38,arena.width-38)},t/.33);
    p.z=clamp(start.z*(1-t/.38)+144*Math.sin(Math.PI*clamp(t/.38,0,1)),0,260);
    p.vz=0;
    if(!ready)return;
    p.z=0;p.statuses.bodySlam=.18;
    const end=weapon(66,15),from={...end,z:205};
    this.sweep(arena,h,from,end,96,.59,{heavy:true,slam:true,piercesGuard:true});
    this.emit(arena,'finish',from,end,96);
    return;
   }
   case 'pass':
   case 'return':{
    this.travel(arena,this.aim,t/.15);
    if(t>.026&&t<.109)p.invulnerable=Math.max(p.invulnerable,dt*1.6);
    if(!ready)return;
    const from=high(start),end=high(p);
    const back=this.variant==='return';
    this.sweep(arena,h,from,end,41,back?.54:.46,{heavy:back,piercesGuard:back});
    this.emit(arena,back?'finish':'strike',from,end,41);
    this.face(arena,start.x);
    if(!back)return {point:start};
    return;
   }
   case 'swing':
   case 'hook':
   case 'smash':{
    this.travel(arena,at(39),t/.47,true);
    if(this.beat<2&&moveY)this.lane=Math.sign(moveY);
    if(this.beat)this.gather(weapon(82));
    if(t+1e-6<[.13,.33,.51][this.beat])return;
    const idx=this.beat,last=idx===2;
    this.variant=last?'smash':idx===1?'hook':'swing';
    const from=last?weapon(71,154):this.previous??weapon(8,79);
    const end=last?weapon(83,16):idx===0?at(235,this.lane*67,50):at(88,-this.lane*51,41);
    const radius=last?93:idx?71:54;
    const struck=this.sweep(arena,h,from,end,radius,[.23,.29,.48][idx],{heavy:last,slam:last});
    if(last)p.statuses.bodySlam=.15;
    else for(const foe of struck)if(movable(foe))this.carried.add(foe);
    this.previous=end;
    this.emit(arena,last?'finish':'strike',from,end,radius);
    return;
   }
   case 'well':
   case 'swap':{
    const back=this.variant==='swap';
    if(back)this.travel(arena,this.aim,t/.21);
    else this.travel(arena,at(-32),t/.15);
    if(!ready)return;
    const palm=mageReleaseSocket(this.skill.id,'compact');
    const from=back?high(start):weapon(palm.x,palm.z);
    const end=high(this.aim,47),radius=back?68:126;
    const struck=this.sweep(arena,h,back?from:end,end,radius,back?.58:.42,{heavy:back});
    for(const e of struck)if(movable(e))this.carried.add(e);
    this.gather(back?start:end);
    this.emit(arena,back?'finish':'strike',from,end,radius);
    if(!back)return {point:this.aim};
    return;
   }
   case 'lightning':
   case 'frost':
   case 'fire':{
    if(!ready)return;
    const socket=professionSocket(this.skill.id,p.statuses.signatureStep)!;
    const from=weapon(socket.x,socket.z),fire=this.variant==='fire',frost=this.variant==='frost';
    const end=high(this.aim,fire?21:56);
    const radius=fire?154:frost?259:23,depth=fire?96:frost?122:23;
    this.emit(arena,'finish',from,end,radius,.22,depth);
    for(const e of arena.enemies){
     const dx=(e.x-p.x)*d,dy=Math.abs(e.y-p.y),box=body(e);
     if(e.dead||e.z>116)continue;
     const width=frost?29+93*clamp(dx/259,0,1):depth;
     if(fire?(dx/(radius+box.x))**2+(dy/(depth+box.y))**2>1:
      dx< -box.x||dx>Math.abs(end.x-p.x)+box.x||dy>width+box.y)continue;
     if(!arena.hit(e,{...h,dir:direction(e.x-p.x,d),element:this.element,heavy:fire,
      amount:h.amount*(frost?.78:fire?.88:1),piercesGuard:!fire&&!frost}))continue;
     if(!movable(e))continue;
     if(frost){e.statuses.frozen=Math.max(e.statuses.frozen||0,.63);e.vx=e.vy=0;}
     else if(fire){e.vx=direction(e.x-p.x,d)*615;e.vy=clamp((e.y-p.y)*5,-306,306);}
    }
   }
  }
 }
}
