import type {ActorViewState} from '../../shared/types';
import type {Action} from './model';

// Measure only intentional grounded travel. Camera scroll, contact snapping,
// knockback and enemy movement cannot prime a lane entry by themselves.
export class CrossLane {
 private direction=0;
 private distance=0;
 private origin=0;
 private last=-1;
 private armed?:ActorViewState;
 private armedAt=0;
 private spot?:{x:number;y:number};
 private struck=new WeakSet<Action>();
 track(p:ActorViewState,enemies:ActorViewState[],oldY:number,input:number,time:number){
   const dy=p.y-oldY,side=Math.sign(input);
   if(p.dead||p.stagger>0||p.z>0||p.statuses.down>0){this.distance=0;return;}
   if(!side||side*dy<=0||Math.abs(dy)>12||p.action)return;
   if(this.direction!==side||time-this.last>.09){this.distance=0;this.origin=oldY;}
   this.direction=side;this.last=time;this.distance+=Math.abs(dy);
   if(this.distance<28||p.statuses.crossRest>0)return;
   let best=Infinity,mark:ActorViewState|undefined;
   for(const e of enemies){
    if(e.dead||e.invulnerable>0||e.statuses.entering||e.statuses.anchor||e.z>90||Math.abs(e.y-this.origin)<32)continue;
    const dx=Math.abs(e.x-p.x),depth=Math.abs(e.y-p.y);
    if(dx>(p.classId==='mage'?410:186)||depth>14)continue;
    if(dx+depth*2<best){best=dx+depth*2;mark=e;}
   }
   if(!mark)return;
   this.armed=mark;this.armedAt=time;p.statuses.crossReady=.72;this.distance=0;
 }
 /** The short window belongs to one body, even in a crowded pack. */
 target(p:ActorViewState){
   const mark=this.armed;
   if(!mark||mark.dead||mark.invulnerable>0||mark.statuses.routed||p.dead||
      !(p.statuses.crossReady>0)||Math.abs(mark.y-p.y)>36)return;
   return mark.uid;
 }
 confirm(p:ActorViewState,e:ActorViewState,a:Action){
   if(this.struck.has(a)||!p.statuses.crossReady||this.armed!==e||a.startedAt<this.armedAt||
      Math.abs(e.y-p.y)>36||a.spell?.ultimate)return false;
   this.struck.add(a);this.armed=undefined;
   this.spot={x:e.x,y:e.y};
   p.statuses.crossReady=0;p.statuses.crossRest=2.4;p.statuses.crossReply=1.35;
   p.stamina=Math.min(p.maxStamina,p.stamina+8);
   return true;
 }
 answer(p:ActorViewState){
   if(!(p.statuses.crossReply>0)||!this.spot)return;
   p.statuses.crossReply=0;
   return this.spot;
 }
}
