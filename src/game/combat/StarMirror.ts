import type {Effects} from './Effects';
import {GROUND_DEPTH_SCALE,laneDistance} from './groundGeometry';
import type {Action,Arena,Hit} from './model';
import {clamp} from './motions';

// The mirror lives in the same list as the other fields. A room change,
// loadout reset or interrupted windup cannot leave a detached familiar.
export function starMirror(arena:Arena,fx:Effects,a:Action,attack:number){
 const p=arena.player,s=a.spell!,dir=a.direction;
 const mirror=fx.zones.find(z=>z.owner===p.uid&&z.mirrorLights!==undefined&&z.life>0);
 if(s.id==='mage_free'){
  if(mirror)delete mirror.mirrorLights;
  const x=clamp(p.x+dir*181,38,arena.width-38),y=p.y;
  const glass=fx.zone({owner:p,x,y,kind:'star-mirror',move:s.id,element:'arcane',dir,originZ:64,
    radius:32,depth:17,delay:0,duration:7,count:0,cancel:()=>glass.mirrorLights===undefined||p.dead});
  glass.mirrorLights=2;
  arena.emit('message',{x,y,actorId:p.uid,moveId:s.id,kind:'star-mirror',text:'星镜 · 普攻借星两次，施法转阵'});
  return;
 }
 if(!mirror)return;
 const {x,y}=mirror,origin={x,y,z:mirror.originZ!};
 if(a.normalStage){
  if(!mirror.mirrorLights)return;
  // The player can turn to fire behind the mirror. No target means the
  // shot stays on the lane where the mirror was planted.
  const target=fx.nearest(p,401,94,origin,dir,e=>(e.x-x)*dir>=0&&e.z<110);
  mirror.mirrorLights--;
  fx.shoot({kind:'bolt',origin,face:dir,speed:780,range:444,radius:11,target,pitchToAim:true,
   hit:{attacker:p,move:'mirror-star',amount:attack*.36,poise:5,knock:0,element:'arcane',dir,secondary:true}});
  return;
 }
 if(s.kind!=='active'||s.ultimate||s.id==='mage_riposte')return;
 // One transmutation per mirror. Secondary contacts cannot themselves
 // write spell marks, refund skill costs or trigger another transmutation.
 delete mirror.mirrorLights;
 const element=s.element==='ice'?'frost':s.element??'arcane';
 const ray=element==='lightning',fire=element==='fire',cold=element==='frost';
 const move=ray?'mirror-ray':fire?'mirror-kiln':cold?'mirror-snow':'mirror-well';
 const base={x,y,owner:p,dir,element,kind:move,move};
 const hit:Hit={attacker:p,move,element,dir,secondary:true,knock:0,poise:7,amount:attack*.4};
 if(ray){
  const endX=clamp(x+dir*468,18,arena.width-18),length=Math.abs(endX-x);
  const endY=clamp(y+clamp(a.start.y-y,-length*.34,length*.34),332,566);
  fx.zone({...base,originZ:origin.z,endX,endY,radius:length,width:length,depth:32,delay:.09,duration:.34,
   pulse:()=>fx.beam(origin,dir,length,32,{...hit,amount:attack*.89,poise:18},0,endY)});
  return;
 }
 const radius=fire?126:cold?163:186;
 const count=fire?2:cold?4:1,interval=fire?.32:.58;
 let previous=0;
 const delay=fire?.14:cold?0:.69;
 fx.zone({...base,radius,depth:radius/GROUND_DEPTH_SCALE,delay,duration:delay+(count-1)*interval+.32,
  count,interval,approach:fire||cold?undefined:progress=>{
   // A short-lived lens drags light bodies into the focus before it
   // collapses. Integrate the pull against the fixed simulation clock.
   const step=progress-previous;
   previous=progress;
   for(const foe of arena.enemies){
    if(foe.dead||foe.boss||foe.statuses.anchor||foe.z>106||laneDistance(foe,base)>radius)continue;
    const pull=1-Math.exp(-step*(foe.elite?.48:1.54));
    foe.x+=(x-foe.x)*pull;foe.y+=(y-foe.y)*pull;
   }
  },
  pulse:()=>fx.radial(x,y,radius,110,{...hit,amount:attack*(fire?.53:cold?.15:.74),
    poise:cold?3:fire?8:16,slow:cold?.42:undefined,crowdControl:cold})});
}
