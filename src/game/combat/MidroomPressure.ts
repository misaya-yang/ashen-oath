import type {MidroomTactic,MidroomSave,MidroomView} from '../../data/midroomTactics';
import type {ActorViewState} from '../../shared/types';
import type {Arena} from './model';

const TELL=1.32,SURGE=.40,EBB=3.7,SEAM=448,TIED=.54,REACH=334,SILENCE=3.1;
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x));
const live=(a:ActorViewState|undefined):a is ActorViewState=>!!a&&!a.dead&&a.hp>0;
type Water=Extract<MidroomView,{kind:'salt-sluice'}>;

/** Owns a fight in the actual fixed-step arena, never world-map or UI state.
 * Same source for the painted floor and its sole contact sample. */
export class MidroomPressure {
 private lead?:ActorViewState;private runner?:ActorViewState;private silence=0;private tying=0;private lossy=0;private linked=false;
 private far=true;private stage:'off'|'tell'|'surge'|'ebb'='off';private left=0;private outcome?:Water['outcome'];
 private complete=false;
 constructor(private kind:MidroomTactic,private arena:Arena){}
 private pair(){return live(this.lead)&&live(this.runner);}
 private inReach(){return this.pair()&&Math.hypot(this.lead!.x-this.runner!.x,(this.lead!.y-this.runner!.y)*1.45)<=REACH;}
 private able(){return this.inReach()&&this.silence<=0&&this.lead!.stagger<=0&&this.lead!.z<19;}
 private disconnect(why:'distance'|'struck'|'stumbled'|'fallen'){
  if(this.linked){this.arena.emit('action',{actorId:this.lead!.uid,targetId:this.runner!.uid,moveId:'snow-cord',phase:'severed',kind:'field-order',data:{cause:why}});this.lossy=.92;}
  this.linked=false;this.tying=0;
 }
 /** Being hit spoils the reader's next knot. A live cable reduces only
  * incoming damage, never a shove, launch, stun or an ordinary stagger. */
 protection(target:ActorViewState){return this.kind==='snow-cord'&&this.linked&&this.able()&&target===this.runner ? .42 : 0;}
 struck(target:ActorViewState){
  if(this.kind!=='snow-cord'||target!==this.lead||!live(this.runner))return;
  this.disconnect('struck');this.silence=SILENCE;
 }
 private waterBox(){
  return {left:284,right:this.arena.width-135,top:this.far?332:SEAM-7,bottom:this.far?SEAM+7:566};
 }
 private sample(){
  const p=this.arena.player,b=this.waterBox();
  if(p.x<b.left||p.x>b.right||p.y<b.top||p.y>b.bottom)this.outcome='dry';
  else if(p.z>=27)this.outcome='air';
  else if(p.statuses.guard>0||p.statuses.ward>0&&p.statuses.wardTime>0)this.outcome='braced';
  else if(p.invulnerable>0)this.outcome='slipped';
  else{this.outcome='swept';p.stamina=Math.max(0,p.stamina-10);p.statuses.staminaDelay=Math.max(.35,p.statuses.staminaDelay||0);}
  this.arena.emit('action',{actorId:'sluice-gate',targetId:p.uid,moveId:'salt-sluice',phase:this.outcome,kind:'field-order',x:p.x,y:p.y,data:{far:this.far,height:Math.round(p.z*10)/10,guard:!!(p.statuses.guard||p.statuses.ward&&p.statuses.wardTime)}});
 }
 tick(dt:number){
  if(this.complete||this.arena.player.dead)return;
  if(this.kind==='snow-cord'){
   this.lead??=this.arena.enemies.find(a=>(a.uid==='trench/mob2'||a.uid==='pursuit/mob2')&&a.definitionId==='frostseer');
   this.runner??=this.arena.enemies.find(a=>(a.uid==='trench/mob1'||a.uid==='pursuit/mob1')&&a.definitionId==='icecharger');
   this.silence=Math.max(0,this.silence-dt);this.lossy=Math.max(0,this.lossy-dt);
   if(!this.able()){this.disconnect(!this.pair()?'fallen':!this.inReach()?'distance':'stumbled');return;}
   if(!this.linked){this.tying+=dt;if(this.tying>=TIED){this.linked=true;this.arena.emit('action',{actorId:this.lead!.uid,targetId:this.runner!.uid,moveId:'snow-cord',phase:'tied',kind:'field-order'});}}
   return;
  }
  const p=this.arena.player;
  if(this.stage==='off'){
   if(p.x<284||!this.arena.enemies.some(live))return;
   this.far=p.y<=SEAM;this.stage='tell';this.left=TELL;
  }
  if(this.stage==='surge'&&this.outcome==='swept'){
   // Finite push, not a teleport. Steering, attacking and evasion still work.
   p.x=clamp(p.x-170*dt,38,this.arena.width-38);
  }
  this.left-=dt;if(this.left>1e-6)return;
  if(this.stage==='tell'){this.stage='surge';this.left=SURGE;this.sample();}
  else if(this.stage==='surge'){this.stage='ebb';this.left=EBB;this.outcome=undefined;}
  else if(this.arena.enemies.some(live)){this.stage='tell';this.left=TELL;this.far=!this.far;}
  else this.left=.18;
 }
 get view():MidroomView|undefined{
  if(this.complete||this.arena.player.dead)return;
  if(this.kind==='snow-cord'){
   if(!this.pair()||!this.linked&&!this.tying&&this.lossy<=0)return;
   return {kind:this.kind,stage:this.linked?'bound':this.tying?'tying':'broken',from:this.lead!.uid,to:this.runner!.uid,progress:Math.min(1,this.tying/TIED)};
  }
  if(this.stage==='tell'||this.stage==='surge')return {kind:this.kind,stage:this.stage,far:this.far,...this.waterBox(),due:this.stage==='tell'?this.left:0,progress:1-this.left/(this.stage==='tell'?TELL:SURGE),outcome:this.outcome};
 }
 stop(){this.complete=true;}
 save():MidroomSave|undefined{
  if(this.kind==='snow-cord')return this.silence>0?{kind:this.kind,silence:this.silence}:undefined;
  return this.stage!=='off'?{kind:this.kind,far:this.far,phase:this.stage,left:this.left}:undefined;
 }
 restore(s?:MidroomSave){
  this.complete=false;this.lead=this.runner=undefined;this.linked=false;this.tying=this.lossy=this.silence=0;this.stage='off';this.outcome=undefined;
  if(!s||s.kind!==this.kind)return;
  if(s.kind==='snow-cord'){this.silence=clamp(s.silence,0,SILENCE);return;}
  this.far=s.far;
  // Never re-hit a saved surge or ambush a player restoring into the last frame of a warning.
  this.stage=s.phase==='surge'?'ebb':s.phase;this.left=s.phase==='surge'?EBB:s.phase==='tell'?clamp(s.left,.84,TELL):clamp(s.left,.1,EBB);
 }
}
