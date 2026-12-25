import {body} from './collision';
import type {Arena,Hit} from './model';
import {clamp} from './motions';
import type {ActorViewState,Direction} from '../../shared/types';

const liveLane=(p:ActorViewState,e:ActorViewState)=>
  !e.dead&&Math.abs(e.y-p.y)<=34+body(e).y&&e.z<=p.z+76;
const fixed=(e:ActorViewState)=>e.boss||e.elite||!!e.statuses.anchor||e.invulnerable>0;
const gapToRim=(e:ActorViewState)=>body(e).x+42;

/** The leading edge first stops against a new body. Only contacts that
 * actually took a hit join the drive. Braced foes and the arena wall stop
 * the entire group; no part of the push teleports past an obstacle. */
export class ShieldDrive {
 private readonly pressed=new Set<string>();
 constructor(private facing:Direction){}

 move(arena:Arena,step:number){
  const p=arena.player,d=this.facing;
  let travel=Math.min(step,d>0?arena.width-42-p.x:p.x-42);
  for(const e of arena.enemies){
   if(!liveLane(p,e))continue;
   const gap=(e.x-p.x)*d;
   if(gap<0)continue;
   const rim=gapToRim(e);
   if(fixed(e)||!this.pressed.has(e.uid)){
    travel=Math.min(travel,gap-rim);
   }else{
    travel=Math.min(travel,(d>0?arena.width-42-p.x:p.x-42)-rim);
   }
  }
  const origin=p.x;
  p.x+=d*Math.max(0,travel);
  for(const e of arena.enemies){
   if(!this.pressed.has(e.uid)||fixed(e)||!liveLane(p,e))continue;
   const gap=(e.x-p.x)*d;
   // A pressed victim was in front before this step. Even at zero gap,
   // carry it through the same step instead of losing it behind the hero.
   if((e.x-origin)*d<0||gap>gapToRim(e)+10)continue;
   if(gap<gapToRim(e))e.x=clamp(e.x+d*Math.min(step+4,gapToRim(e)-gap),42,arena.width-42);
   e.vx=0;
   e.stagger=Math.max(e.stagger,.06);
  }
 }

 gather(arena:Arena,reach:number,pull:number){
  const p=arena.player,d=this.facing;
  for(const e of arena.enemies){
   const gap=(e.x-p.x)*d;
   if(e.dead||fixed(e)||e.z>76||gap<0||gap>reach+pull||Math.abs(e.y-p.y)>78)continue;
   e.vx=-d*clamp((gap-61)*8,0,pull*8);
   e.vy=clamp((p.y-e.y)*9,-440,440);
  }
 }
 eject(arena:Arena){
  for(const e of arena.enemies){
   if(!this.pressed.has(e.uid)||fixed(e)||!this.inside(arena,e))continue;
   e.vx=this.braced(arena,e)?0:this.facing*765;
   e.stagger=Math.max(e.stagger,.22);
  }
 }

 private braced(arena:Arena,e:ActorViewState){
  return fixed(e)||(this.facing>0?arena.width-42-e.x:e.x-42)<=9;
 }
 private inside(arena:Arena,e:ActorViewState){
  const gap=(e.x-arena.player.x)*this.facing;
  return liveLane(arena.player,e)&&gap>=0&&gap<=gapToRim(e)+51;
 }
 supported(arena:Arena){
  return arena.enemies.some(e=>this.inside(arena,e)&&!e.invulnerable&&this.braced(arena,e));
 }

 /** One receipt per target per beat, or per entire uninterrupted rush. */
 contact(arena:Arena,hit:Hit,finish:boolean,rush=false){
  const p=arena.player,d=this.facing;
  for(const e of arena.enemies){
   if(!this.inside(arena,e)||rush&&this.pressed.has(e.uid))continue;
   const supported=finish&&this.braced(arena,e);
   const box=body(e);
   const landed=arena.hit(e,{...hit,dir:d,point:{x:e.x-d*box.x,y:e.y,z:e.z+Math.min(57,box.height*.65)},
     poise:hit.poise*(supported?1.55:1),piercesGuard:hit.piercesGuard||supported});
   if(!landed||e.dead)continue;
   this.pressed.add(e.uid);
   if(supported)p.statuses.guardCatch=.115;
   if(fixed(e))continue;
   if(finish){
    // At the wall pin the victim instead of bouncing it through the
    // bearer. The last beat still opens its ordinary punish window.
    e.vx=supported?0:d*Math.max(e.vx*d,566);
    if(supported)e.stagger=Math.max(e.stagger,.34);
    continue;
   }
   // Only the final shove is allowed to eject the group.
   e.stagger=Math.max(e.stagger,.18);
   e.vx=0;
  }
 }
}
