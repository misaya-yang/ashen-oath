import type {ActorViewState,Direction,EnemyAttackSpec,Vec3,ZoneViewState} from '../../shared/types';
import type {Effects} from '../combat/Effects';
import {clamp} from '../combat/motions';
import {foot,pose,type Arena,type Hit} from '../combat/model';
import type {AftermathKey} from './aftermathChief';

type Point=Pick<Vec3,'x'|'y'>;
export const veilLockLead=.83;
type Cast={spec:EnemyAttackSpec;dir:Direction;start:Vec3;target:Vec3;active:boolean};
const outside=(z:ZoneViewState,p:Point)=>Math.hypot((p.x-z.x)/z.radius,(p.y-z.y)/z.depth)>1;

// Judge the ground figures actually being shown. A safe step can avoid a
// hit without earning a collapse. Only the announced counter earns it.
export function startAftermathRite(key:AftermathKey,arena:Arena,fx:Effects,owner:ActorViewState,m:Cast,
    hit:Hit,birthTick:number,challenge:boolean,breakRite:(text:string)=>void,spawnBell:(x:number,y:number)=>ActorViewState){
  // Effects take one step on the cast's birth frame, while the boss's
  // attack clock is still at zero. Keep the mark visible to the last tick.
  const p=arena.player,s=m.spec,dir=m.dir,mark=m.target,from=m.start,delay=s.windup+birthTick;
  const tell=(text:string)=>arena.emit('message',{...foot(owner),text,actorId:owner.uid,moveId:s.id,kind:'ritual-hint'});
  const stamp={owner,move:s.id,dir,element:'arcane',color:owner.color};
  const canceled=()=>!m.active||owner.dead||p.dead;
  const win=(text:string)=>{if(!canceled())breakRite(text);};
  const strike=(ratio=1)=>{if(!canceled())arena.hit(p,{...hit,parryable:false,amount:hit.amount*ratio});};
  const circle=(at:Point,radius:number,when:number,kind:'circle'|'safe'|'anchor',pulse?:(z:ZoneViewState)=>void)=>{
    const safe=kind!=='circle';
    const z:ZoneViewState=fx.zone({...stamp,kind:'ritual-'+kind,safe,warningContact:safe?'none':'danger',x:at.x,y:at.y,radius,depth:radius/1.65,
      delay:when,duration:when+.17,color:safe?'#76edc7':stamp.color,cancel:canceled,
      pulse:()=>{if(!canceled())pulse?.(z);}});
    return z;
  };
  const line=(start:Point,end:Point,depth:number,when:number,pulse:(inside:boolean)=>void)=>{
    const dx=end.x-start.x,dy=end.y-start.y;
    fx.zone({...stamp,kind:'ritual-line',warningContact:'danger',x:start.x,y:start.y,endX:end.x,endY:end.y,
      radius:Math.hypot(dx,dy),depth,delay:when,duration:when+.18,cancel:canceled,pulse:()=>{
        if(canceled())return;
        const px=p.x-start.x,py=p.y-start.y;
        const t=clamp((px*dx+py*dy)/(dx*dx+dy*dy||1),0,1);
        pulse(Math.hypot(px-t*dx,(py-t*dy)*1.45)<=depth);
      }});
  };
  const rightEdge=arena.width-38;
  switch(key){
    case 'wick':{
      tell('火线过脚时跳起，踩断驿獒的冲势');
      line({x:38,y:mark.y},{x:rightEdge,y:mark.y},61,delay,inside=>{
        if(!inside)return;
        if(p.z>=43)win('火线落空 · 烙齿摔倒');
        else strike(1.16);
      });
      return;
    }
    case 'rope':{
      tell('移到侧线，击碎铜钟');
      // Hang the bell outside the threatened strip. Staying on the boss's
      // toes and repeating a straight thrust cannot silence it by accident.
      const x=clamp(mark.x-dir*102,70,arena.width-70);
      const bell=spawnBell(x,mark.y+(mark.y<449?1:-1)*(challenge?96:77));
      circle(bell,67,delay,'anchor');
      line({x:38,y:mark.y},{x:rightEdge,y:mark.y},76,delay,inside=>{
        if(bell.dead){win('铜钟碎裂 · 哑弦失声');return;}
        bell.statuses.expired=1;bell.dead=true;bell.hp=0;pose(bell,'dead');
        if(inside)strike(1.35);
      });
      // A destroyed bell immediately frees the deck. An intact one only
      // lives for this cast, including when a normal poise break cancels it.
      fx.zone({...stamp,kind:'anchor-life',x,y:bell.y,radius:0,depth:0,delay:0,duration:delay+.1,count:0,
        cancel:canceled,every:()=>{if(bell.dead&&!bell.statuses.expired)win('铜钟碎裂 · 哑弦失声');}});
      return;
    }
    case 'raft':{
      const x=clamp(from.x-dir*110,55,arena.width-55);
      const side=Math.abs(x-from.x)<65;
      const goal=side?{x:from.x,y:from.y<445?from.y+92:from.y-92}:{x,y:from.y};
      tell(side?'盾后无路 · 站入侧面的青印':'冲到盾后，踩住青印开闸');
      const gate=circle(goal,67,delay,'safe');
      // Continue the committed bearing through the mark to the first wall,
      // instead of flattening the ray and missing an off-axis receiver.
      const dx=mark.x-from.x,dy=mark.y-from.y;
      const tx=dx===0?Infinity:((dx>0?rightEdge:38)-from.x)/dx;
      const ty=dy===0?Infinity:((dy>0?566:332)-from.y)/dy;
      const t=Math.min(tx,ty);
      const end=Number.isFinite(t)?{x:from.x+dx*t,y:from.y+dy*t}:{x:dir===1?rightEdge:38,y:from.y};
      line(from,end,93,delay,inside=>{
        if(!outside(gate,p)&&p.z<=1)win('潮闸逆转 · 青锈卸盾');
        else if(inside)strike(1.3);
      });
      return;
    }
    case 'beacon':{
      tell('先踩青烽，点亮后立刻离开');
      const fire={x:clamp(mark.x-dir*73,75,arena.width-75),y:clamp(mark.y,361,534)};
      const flame=circle(fire,62,delay,'safe');
      circle(mark,151,delay,'circle',first=>{
        const kindled=!outside(flame,p)&&p.z<=1;
        if(kindled)tell('青烽已亮 · 退出冰圈');
        else if(!outside(first,p)&&outside(flame,p))strike(.82);
        flame.life=0;
        circle(fire,111,.94,'circle',ice=>{
          if(!outside(ice,p))strike(1.12);
          else if(kindled)win('真烽引路 · 寒瞳现形');
        });
      });
      return;
    }
    case 'ladle':{
      tell(challenge?'重锤落地前削去两成架势':'重锤落地前削去一成架势');
      const start=owner.poise;
      const opened=()=>start-owner.poise>=owner.maxPoise*(challenge?.2:.1);
      circle(mark,140,delay,'circle',anvil=>{
        if(opened())win('铜模碎裂 · 铜舌失衡');
        else if(!outside(anvil,p))strike(1.28);
      });
      fx.zone({...stamp,kind:'anchor-life',x:from.x,y:from.y,radius:0,depth:0,delay:0,duration:delay,count:0,cancel:canceled,
        every:()=>{if(opened())win('铜模碎裂 · 铜舌失衡');}});
      circle(from,174,delay+.55,'circle',splash=>{if(!outside(splash,p))strike(.94);});
      return;
    }
    case 'veil':{
      tell('把影印引到无面脚下，等它锁定再撤离');
      let sealed=false;
      const echo:ZoneViewState=fx.zone({...stamp,kind:'ritual-circle',x:mark.x,y:mark.y,radius:133,depth:133/1.65,
        delay,duration:delay+.19,cancel:canceled,approach:u=>{
          if(sealed)return;
          if(!(p.statuses.stealth>0)){echo.x=p.x;echo.y=p.y;}
          if(delay*(1-u)<=veilLockLead){sealed=true;tell('影印已定 · 撤开');}
        },pulse:()=>{
          if(canceled())return;
          if(!outside(echo,p))strike(1.2);
          else if(!outside(echo,owner))win('影印反噬 · 无面失名');
        }});
    }
  }
}
