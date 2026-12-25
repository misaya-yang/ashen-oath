import type {Vec3} from '../../shared/types';
import type {Effects} from './Effects';
import {direction,type Arena,type Hit} from './model';
import {clamp} from './motions';
import {GROUND_DEPTH_SCALE,laneDistance} from './groundGeometry';

// The moving edge and the painted seam share one clock. Contact is swept
// between ticks so a quick front cannot skip a small body.
export function lineFront(kind:string,progress:number){
 const t=Math.min(1,progress*(kind==='frost-gate'?6:2.45));
 return kind==='ice-ridge'?1-t:kind==='sky-split'?1:t;
}

type LineKind='fire-seam'|'ice-ridge'|'sky-split'|'frost-gate'|'mirror-thread'|'cinder-trace'|'star-trace';
export function spellLine(arena:Arena,fx:Effects,hit:Hit,kind:LineKind,from:Vec3,to:Vec3,radius:number,duration:number,delay=0){
 const {attacker:owner,sourceAction:action,dir,element,move}=hit;
 const dx=to.x-from.x,dy=(to.y-from.y)*GROUND_DEPTH_SCALE;
 const lengthSq=dx*dx+dy*dy||1;
 const touched=new Set<string>();
 const split=kind==='sky-split',ridge=kind==='ice-ridge',gate=kind==='frost-gate';
 const resonance=move==='elementalist_adv_1';
 const limit=resonance?Number(action?.spell?.pierce??3):Infinity;
 let prev=ridge?1:0;
 fx.zone({owner,dir,element,move,kind,x:from.x,y:from.y,originZ:from.z,endX:to.x,endY:to.y,
  radius,depth:radius/GROUND_DEPTH_SCALE,delay,duration:delay+duration,every:(_dt,progress)=>{
   if(touched.size>=limit||(!gate&&progress>.52))return;
   const edge=lineFront(kind,progress);
   if(!gate&&edge===prev)return;
   const min=gate?0:Math.min(prev,edge),max=Math.max(prev,edge);
   prev=edge;
   for(const e of arena.enemies){
    if(e.dead||touched.has(e.uid)||e.z>(split?194:ridge?115:69))continue;
    const u=clamp(((e.x-from.x)*dx+(e.y-from.y)*GROUND_DEPTH_SCALE*dy)/lengthSq,min,max);
    const x=from.x+u*dx,y=from.y+u*(to.y-from.y);
    if(Math.hypot(e.x-x,(e.y-y)*GROUND_DEPTH_SCALE)>radius+(e.boss?26:8))continue;
    const point={x:e.x,y:e.y,z:e.z+(split?64:ridge?41:22)};
    const charged=split&&action?.hitIds.has('ice:'+e.uid);
    const landed=arena.hit(e,{...hit,point,heavy:split||hit.heavy,slam:split,
     piercesGuard:charged||hit.piercesGuard,poise:hit.poise*(charged?1.45:1)});
    if(!landed)continue;
    touched.add(e.uid);
    if(kind==='fire-seam')action?.hitIds.add('fire:'+e.uid);
    if(ridge&&action?.hitIds.has('fire:'+e.uid))action.hitIds.add('ice:'+e.uid);
    if(kind==='mirror-thread'&&!e.dead&&!e.boss&&!e.elite&&!e.statuses.anchor&&e.stagger>0){
     e.vx=clamp((to.x-e.x)*6,-530,530);
     e.vy=clamp((to.y-e.y)*6,-370,370);
    }
    if(gate&&!e.dead&&!e.boss&&!e.elite&&!e.statuses.anchor)e.statuses.frozen=Math.max(.52,e.statuses.frozen||0);
    const splash=action?.spell?.splash;
    if(resonance&&splash){
     arena.emit('zone',{...point,actorId:owner.uid,moveId:move,dir,phase:'burst',kind:'burst',radius:splash,element});
     fx.radial(e.x,e.y,splash,e.z+125,{...hit,amount:hit.amount*.67,secondary:true,onHit:undefined},e);
    }
    if(touched.size>=limit)break;
   }
  }});
}

export function resonanceBeat(arena:Arena,fx:Effects,hit:Hit,beat:number,origin:Vec3){
 const a=hit.sourceAction!,reach=a.spell!.range!,{dir}=hit;
 const from={...a.start,x:a.start.x+dir*14,z:0};
 const x=clamp(a.start.x+dir*reach,24,arena.width-24);
 const to={x,y:clamp(from.y+a.chargeY*Math.abs(x-from.x)*.24,332,566),z:0};
 const kind=beat===0?'fire-seam':beat===1?'ice-ridge':'sky-split';
 // The staff drives three keys into the ground, lighting the near end,
 // the far end, then the middle. The keys pass over bodies. Only the
 // line rising from the floor can hit, and only once per beat.
 const k=beat===0?0:beat===1?1:.48;
 const aim={x:from.x+k*(to.x-from.x),y:from.y+k*(to.y-from.y),z:0};
 const range=Math.hypot(aim.x-origin.x,aim.y-origin.y,origin.z);
 fx.shoot({kind:'ground-key',origin,aim,pitchToAim:true,face:direction(aim.x-origin.x,dir),
  range,speed:range/[.107,.242,.218][beat],radius:12,pierce:0,hit,
  land:at=>{
   spellLine(arena,fx,{...hit,launch:beat===1?257:undefined,knock:beat===2?105:10},
    kind,beat===0?at:from,beat===1?at:to,beat===0?37:beat===1?42:53,[.66,.29,.32][beat],beat===2?.08:0);
  }});
}

// Orbit belongs to one cast and one foe. Piercing a second fighter on the
// closing shot does not let that fighter inherit someone else's first star.
export function bindOrbit(arena:Arena,fx:Effects,hit:Hit){
 const {attacker:owner,sourceAction:action,element,dir,move,onHit}=hit;
 if(!action)return;
 const hits=action.hitIds;
 hit.onHit=(foe,point)=>{
  onHit?.(foe,point);
  const sun='sun:'+foe.uid,moon='moon:'+foe.uid,closed='fold:'+foe.uid;
  if(element==='fire'){
   hits.add(sun);
   const mark=fx.zone({owner,dir,element,move,kind:'star-seal',x:foe.x,y:foe.y,originZ:foe.z,radius:56,depth:23,
    delay:0,duration:1.08,count:0,cancel:()=>foe.dead||hits.has(closed),every:()=>{
     mark.x=foe.x;mark.y=foe.y;mark.originZ=foe.z;
     if(hits.has(moon))mark.element='frost';
    }});
  }else if(element==='frost'&&hits.has(sun))hits.add(moon);
  else if(element==='lightning'&&hits.has(moon)){
   hits.add(closed);
   const center={x:foe.x,y:foe.y};
   fx.zone({owner,dir,element,move,kind:'star-fold',...center,radius:189,depth:189/GROUND_DEPTH_SCALE,
    delay:0,duration:.32,every:(dt,t)=>{
     if(t>.72)return;
     for(const other of arena.enemies){
      if(other===foe||other.dead||other.elite||other.boss||other.invulnerable>0||other.statuses.anchor||
         other.z>85||laneDistance(other,center)>189)continue;
      const step=1-Math.exp(-dt*7);
      other.x+=(center.x-other.x)*step;
      other.y+=(center.y-other.y)*step;
     }
    }});
  }
 };
}
