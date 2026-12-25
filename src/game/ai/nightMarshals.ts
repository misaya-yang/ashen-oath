import type {NightHunt} from '../../data/nightHunts';
import type {ActorViewState,Difficulty,Direction,EnemyAttackSpec,Vec3,ZoneViewState} from '../../shared/types';
import type {Effects} from '../combat/Effects';
import {foot,type Action,type Arena,type Hit} from '../combat/model';
import {clamp} from '../combat/motions';
import type {BeatShape,GraphBeat,GraphMove} from './BossMoveGraph';

type Point={x:number;y:number};
type Cast={spec:EnemyAttackSpec;dir:Direction;start:Vec3;target:Vec3;active:boolean};
type Art={name:string;hint:string;windup:number;active:number;run:(field:Field)=>void;
  opening?:string;bodyPressure?:number;guard?:(field:Field)=>Shape;follow?:number};
type Field=ReturnType<typeof battlefield>;
type Shape={kind:'line'|'ring'|'circle'|'safe';origin:Point;end?:Point;radius:number;depth:number;parryable?:true};
type Pulse=(touch:boolean)=>void;
interface CounterContact {landed:number;at:Point;from:Point}
interface CounterWindow {cast:Cast;opened:number;contact?:CounterContact}
const counters=new WeakMap<ActorViewState,CounterWindow>();
// Read the physical contact and the action that produced it together. A
// summoned ally, lingering zone or pre-cast projectile can't earn the break.
export function noteMarshalHit(target:ActorViewState,action:Action,p:ActorViewState,time:number){
  const window=counters.get(target);
  if(!window?.cast.active||action.startedAt<=window.opened||action.lastContact!==undefined)return;
  window.contact={landed:time,at:copy(p),from:action.start};
}
const copy=({x,y}:Point):Point=>({x,y});
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,(a.y-b.y)*1.65);
const circle=(origin:Point,radius:number,kind:'circle'|'ring'|'safe'='circle'):Shape=>
  ({kind,origin:copy(origin),radius,depth:radius/1.65});
const line=(from:Point,to:Point,depth:number):Shape=>({kind:'line',origin:copy(from),end:copy(to),
  radius:Math.hypot(to.x-from.x,to.y-from.y),depth});
const wall=(x:number,depth:number)=>line({x,y:332},{x,y:566},depth);
function covers(shape:Shape,p:Point){
  const {origin,end,kind,depth,radius}=shape;
  if(end){
    const dx=end.x-origin.x,dy=(end.y-origin.y)*1.45,x=p.x-origin.x,y=(p.y-origin.y)*1.45;
    const t=clamp((dx*x+dy*y)/(dx*dx+dy*dy||1),0,1);
    return Math.hypot(x-t*dx,y-t*dy)<=depth;
  }
  const d=gap(origin,p);
  return kind==='ring'?Math.abs(d/radius-1)<=.12:d<=radius;
}

// Both contacts have already paid out their ripostes. The commander's
// weapon determines which part of the exchange is unsafe to occupy again.
export function counterseal(arena:Arena,fx:Effects,owner:ActorViewState,damage:number,army?:number,first?:Point){
  const p=arena.player,at=copy(p),dir=owner.dir,move='marshal-counterseal';
  const slant=first&&at.y<first.y?-1:1;
  const rail=(dx:number,dy:number,r:number)=>{
    const ends=(sign:number)=>({x:at.x+sign*dx,y:at.y+sign*dy});
    return line(ends(-1),ends(1),r);
  };
  function command():[Shape,string]{
    switch(army){
      case 0:return [rail(156,0,58),'爪辙 · 纵移或跳起'];
      case 1:return [rail(111,slant*59,57),'斜索 · 反向切线或跳起'];
      case 2:return [wall(at.x,61),'桅杆 · 横移或跳起'];
      case 3:return [line(owner,at,64),'旗枪 · 离开锋线或跳起'];
      case 4:return [circle(at,102),'熔印 · 远离炉心或跳起'];
      case 5:if(first&&gap(first,at)>90)return [line(first,at,55),'连笔 · 离开两次招架连线'];
    }
    return [circle(at,85),'回锋印 · 换线或跳起'];
  }
  const [{origin,end,radius,depth,kind},text]=command();
  arena.emit('message',{...foot(owner),actorId:owner.uid,kind:'ritual-hint',text});
  const cancel=()=>owner.dead||p.dead||owner.statuses.bossCollapse>0||owner.statuses.bossTransition>0;
  const delay=1.1;
  const mark=fx.zone({owner,move,kind:'ritual-'+kind,...origin,radius,depth,
    ...(end?{endX:end.x,endY:end.y,warningLineProjected:true as const}:{}),
    dir,element:'arcane',color:owner.color,warningContact:'danger',delay,duration:delay+.16,cancel,
    pulse:()=>{
      if(cancel()||p.z>=40||!covers({origin,end,radius,depth,kind},p))return;
      const before=p.hp;
      arena.hit(p,{attacker:owner,move,dir,element:'arcane',parryable:false,amount:damage,poise:10,knock:80});
      if(p.hp<before){
        p.statuses.ashSeal=6;
        arena.emit('message',{...foot(owner),actorId:owner.uid,kind:'ash-seal',text:'回锋封烬 · 6 秒禁吸血，军令伤害翻倍'});
      }
    }});
  if(!end)mark.groundContactAxes={x:radius,y:depth};
}

/** Each call to mark commits a world shape once. A later echo may read
 * another footstep, but it can never steer a warning already on screen. */
function battlefield(arena:Arena,fx:Effects,owner:ActorViewState,cast:Cast,hit:Hit,birth:number,
    finish:(text:string)=>void,second:boolean,hard:boolean,siege:boolean){
  const {spec,dir,start:from,target:at}=cast,p=arena.player,edge=arena.width-38;
  const canceled=()=>!cast.active||owner.dead||p.dead;
  const tell=(text:string)=>arena.emit('message',{...foot(owner),actorId:owner.uid,moveId:spec.id,kind:'ritual-hint',text});
  const win=(text:string)=>{if(!canceled())finish(text);};
  let lastWound=-Infinity;
  const seal=(before:number,burning:boolean)=>{
    if(p.dead||p.hp>=before)return;
    lastWound=arena.encounterTime??0;
    if(!burning)arena.emit('message',{...foot(p),actorId:owner.uid,kind:'ash-seal',text:hard?'噬火 · 6 秒禁吸血，军令伤害翻倍':'封烬 · 6 秒禁吸血，移开脚下军令'});
    p.statuses.ashSeal=6;
  };
  const hurt=(scale=1,drag=false,parryable=false)=>{
    if(canceled())return;
    const before=p.hp;
    const seals=hard||siege&&second, burning=seals&&p.statuses.ashSeal>0;
    const now=arena.encounterTime??0;
    // A body check and the already lit floor can resolve close together.
    // Require a full new reaction window before charging the next mistake.
    // Only Challenge collects a second debt for an already-sealed player.
    // Standard/Explore retain the same wound, anti-leech and telegraph,
    // but a fresh red footprint never amplifies itself for last round’s miss.
    const multiplier=hard&&burning&&now-lastWound>=.7?2:1;
    // The verdict is a sequence, not a one-shot. Only trim the top of a
    // fresh siege pulse; armor, wards and timing still resolve normally.
    const raw=hit.amount*scale*multiplier;
    arena.hit(p,{...hit,dir:cast.dir,amount:siege?Math.min(raw,p.maxHp*(hard?.65:.62)):raw,parryable});
    if(seals)seal(before,burning);
    if(drag&&!p.dead&&p.hp<before&&p.stagger>0)p.vx=clamp((owner.x-p.x)*2.5,-610,610);
  };
  const rail=(y:number,r:number)=>line({x:38,y},{x:edge,y},r);
  const off=(o:Point,x:number,y:number)=>({x:clamp(o.x+x,38,edge),y:clamp(o.y+y,332,566)});
  const ray=(dx:number,dy:number)=>{
    const t=Math.min(1,((dx>0?edge:38)-at.x)/dx,((dy>0?566:332)-at.y)/dy);
    return off(at,dx*t,dy*t);
  };
  // Push the body along the committed vector during the final third of the
  // tell, leaving the weapon's length between the front foot and the target.
  const lunge=(to:Point,reach:number,limit:number)=>{
    const start=copy(owner),length=gap(start,to);
    const travel=clamp(length-reach,0,limit)/Math.max(1,length);
    if(Math.abs(to.x-start.x)>32)owner.dir=cast.dir=to.x>start.x?1:-1;
    return (progress:number)=>{
      const t=clamp((progress-.58)/.42,0,1),k=t*t*(3-2*t)*travel;
      owner.x=start.x+(to.x-start.x)*k;
      owner.y=start.y+(to.y-start.y)*k;
    };
  };
  const side=at.x<arena.width/2?1:-1;
  const rear=off(from,-dir*115,0);
  const back=gap(rear,from)<83?off(from,0,from.y<449?88:-88):rear;
  const footstep=()=>p.statuses.stealth>0?copy(at):copy(p);
  let exposure:CounterWindow|undefined;
  const crossing=gap(from,at)<185;
  const canStrike=(contact:CounterContact)=>{
    if(!exposure)return false;
    if(!hard)return gap(contact.at,owner)<=144;
    // Coming in from range: beat the closing weapon before the next pulse.
    // Already toe to toe: cross the body to escape its guarded side first.
    const limit=.56+Math.max(0,gap(from,at)-451)/260;
    return contact.landed-exposure.opened<=limit&&gap(contact.at,owner)<=94&&
      Math.abs(contact.at.y-owner.y)<=30&&gap(contact.from,owner)<=130&&
      (crossing?(contact.from.x-owner.x)*dir<-12:gap(contact.from,at)>90);
  };
  const expose=(clear:boolean,text:string)=>{
    if(clear&&second){
      exposure={cast,opened:arena.encounterTime??0};
      counters.set(owner,exposure);
    }
    tell(exposure===undefined?text:text+(hard&&crossing?'，或立即背击':'，或立即近击'));
  };
  function mark(shape:Shape,seconds:number,pulse:Pulse,beat=0,total=1,point=shape.origin,motion?:(u:number)=>void){
    const {kind,origin,end,radius,depth}=shape,safe=kind==='safe';
    let sounded=false;
    // A new zone joins the running field loop on its own birth tick.
    const delay=seconds+birth;
    // Later warnings can depend on player distance. Mark the actual release
    // time instead of estimating it from the total duration of the ritual.
    if(beat===1)owner.marshalBeat={move:spec.id,index:0,due:spec.windup,last:-10};
    const z:ZoneViewState=fx.zone({owner,move:spec.id,kind:'ritual-'+kind,dir:cast.dir,element:'arcane',
      x:origin.x,y:origin.y,endX:end?.x,endY:end?.y,radius,depth,safe,...(kind==='line'?{warningLineProjected:true as const}:{}),warningContact:safe?'none':shape.parryable?'guard':'danger',color:safe?'#84ffd6':shape.parryable?'#ffdf8a':owner.color,
      delay,duration:delay+.17,cancel:canceled,approach:progress=>{
        motion?.(progress);
        if(beat&&owner.marshalBeat&&owner.action)
          owner.marshalBeat.due=owner.action.elapsed+delay*(1-progress);
        const contact=exposure?.contact;
        if(contact&&canStrike(contact)){
          win('截住'+owner.name+' · 近身破招');return;
        }
        if(beat&&!sounded&&delay*(1-progress)<=.15){
          sounded=true;
          arena.emit('sound',{...point,z:0,actorId:owner.uid,moveId:spec.id,kind:'night-pulse',phase:'prepare',
            data:{beat,total}});
        }
      },pulse:()=>{
        if(canceled())return;
        if(beat&&owner.marshalBeat&&owner.action){
          owner.marshalBeat.last=owner.action.elapsed;
          owner.marshalBeat.index=beat;
          owner.marshalBeat.due=owner.action.duration+1;
        }
        pulse(covers(shape,p));
      }});
    if(kind!=='line')z.groundContactAxes={x:radius,y:depth};
  }
  // A short body check only if the player crowded the second phase call.
  // It is a weapon hit: the normal parry ends the cast, while moving out
  // preserves the opportunity to break the whole rite and earn execution.
  const check=(shape:Shape)=>{
    let signaled=false;
    mark({...shape,parryable:true},.59,touch=>{if(touch)hurt(1.37,false,true);},0,1,from,u=>{
      if(!signaled&&u>.74){
        signaled=true;
        arena.emit('sound',{...foot(owner),actorId:owner.uid,moveId:spec.id,kind:'night-reflect',phase:'prepare'});
      }
    });
  };
  // A challenged marshal stamps its banner before the close shoulder check.
  // The shoulder (gold) is parryable. The already planted stamp (red) has its
  // own stationary footprint and clock, like a released projectile. Neither
  // the target, the escape direction nor the damage changes when parried.
  // Breaking the actual rite clears its planted field along with the others.
  const stamp=()=>{
    const ground=circle(at,76),move=spec.id+'-seal';
    const canceledStamp=()=>owner.dead||p.dead||owner.statuses.bossCollapse>0;
    const pulse=(seconds:number,echo=false)=>{
      const z=fx.zone({owner,move,kind:'ritual-circle',x:ground.origin.x,y:ground.origin.y,
        radius:ground.radius,depth:ground.depth,dir,element:'arcane',color:owner.color,warningContact:'danger',
        delay:seconds,duration:seconds+.17,cancel:canceledStamp,pulse:()=>{
          if(canceledStamp()||!covers(ground,p))return;
          const before=p.hp,burning=p.statuses.ashSeal>0;
          const raw=echo?hit.amount*1.55:hit.amount*.25;
          arena.hit(p,{...hit,move,dir,parryable:false,amount:Math.min(raw,p.maxHp*(echo?.50:.09))});
          seal(before,burning);
          if(!echo&&!p.dead&&p.hp<before){
            tell('赤印还响 · 离开原地');
            pulse(1.08,true);
          }
        }});
      z.groundContactAxes={x:ground.radius,y:ground.depth};
    };
    pulse(1.47+birth);
    tell('赤印封烬 · 接金锋后移出印心');
  };
  return {p,owner,at,from,dir,side,back,off,ray,lunge,rail,mark,win,tell,hurt,expose,footstep,hard,check,stamp,crossing,
    first:spec.windup,extra:second?Math.max(0,gap(at,from)-230)/242:0};
}

const hunts:readonly Art[]=[
  {name:'百爪焚径',hint:'穿过交爪，绕背引火或贴身击角',opening:'躲开交爪',windup:1.14,active:1.67,
    guard:f=>line(f.from,f.off(f.from,217*f.dir,0),72),run:f=>{
    const {at,from,back,dir,mark,ray}=f;
    const claws=[-1,1].map(side=>line(ray(dir*121,side*95),ray(-dir*121,-side*95),41));
    mark(claws[1],f.first,()=>{});
    mark(claws[0],f.first,first=>{
      const bitten=first||covers(claws[1],f.p);
      if(bitten)f.hurt();
      f.expose(!bitten,'狼火回巢 · 绕背引火');
      const nest=circle(back,59,'safe'),due=1.33+f.extra;
      const leap=f.hard&&f.crossing?f.off(from,248*dir,0):at;
      if(!bitten)mark(nest,due,()=>{});
      else f.tell('焚径失守 · 纵移躲开扑咬');
      mark(line(leap,from,67),due,caught=>{
        if(!bitten&&covers(nest,f.p)&&f.p.z<=1)f.win('引火烧巢 · 断角');
        else if(caught)f.hurt(f.hard?1.43:1.1);
      },2,2,leap,f.hard?f.lunge(leap,33,205):undefined);
    },1,2,at);
  }},
  {name:'逆奏丧钟',hint:'入钟、出钟、再入钟，或趁首响落空近击',opening:'躲过首响',windup:1.32,active:2.46,
    guard:f=>circle(f.from,137),run:f=>{
    const {at,from,mark,p}=f,d=gap(from,at);
    mark(d<114?circle(at,83):circle(from,d,'ring'),f.first,outer=>{
      const entered=!outer&&gap(p,from)<159;
      if(outer)f.hurt();
      f.expose(!outer,'内钟响 · 离开钟心');
      mark(circle(from,168),1.06+f.extra,inner=>{
        const escaped=entered&&!inner;
        if(inner)f.hurt(.88);
        const toll=f.hard&&!escaped;
        f.tell(toll?'钟心失守 · 退出余震':'尾声 · 返回钟心');
        mark(circle(from,201,toll?'circle':'ring'),1.08,tail=>{
          if(escaped&&gap(p,from)<133&&p.z<=1)f.win('三响倒卷 · 震裂钟心');
          else if(tail)f.hurt(1.15);
        },3,3);
      },2,3);
    },1,3);
  }},
  {name:'断锚牵潮',hint:'避开落锚，闪过回链或近身击舵',opening:'躲过落锚',windup:1.11,active:1.64,
    guard:f=>line(f.off(f.from,87*f.dir,-90),f.off(f.from,87*f.dir,90),81),run:f=>{
    f.mark(circle(f.at,117),f.first,crushed=>{
      if(crushed)f.hurt(1,true);
      f.expose(!crushed,'回链收紧 · 迎链闪避');
      const hook=f.hard&&f.crossing?f.off(f.from,246*f.dir,0):f.at;
      f.mark(line(hook,f.from,65),1.24+f.extra,snared=>{
        if(!snared)return;
        if(!crushed&&f.p.pose==='dodge'&&f.p.invulnerable>0)f.win('锚链崩断 · 船长失衡');
        else f.hurt(1.24,true);
      },2,2,f.from,f.hard?f.lunge(hook,69,190):undefined);
    },1,2);
  }},
  {name:'回旗雪阵',hint:'横移避枪，踩青旗或贴身截断旗杆',opening:'横移避枪',windup:1.06,active:1.83,
    guard:f=>line(f.off(f.from,-115*f.dir,0),f.off(f.from,228*f.dir,0),54),run:f=>{
    f.mark(wall(f.at.x,92),f.first,pinned=>{
      if(pinned)f.hurt();
      f.expose(!pinned,'双翼合围 · 夺回青旗');
      const perch=f.off(f.at,148*f.side,f.at.y<449?82:-82),goal=circle(perch,64,'safe');
      const left=f.rail(f.at.y,48),right=wall(f.at.x-f.side*44,65),due=1.42+f.extra;
      if(!pinned)f.mark(goal,due,()=>{});
      else f.tell('青旗陷落 · 斜移出枪阵');
      f.mark(right,due,()=>{});
      f.mark(left,due,bound=>{
        if(!pinned&&covers(goal,f.p)&&f.p.z<=1)f.win('夺回雪旗 · 双翼坠地');
        else if(bound||covers(right,f.p))f.hurt(1.06);
      },2,2,f.at,f.hard?f.lunge(f.off(f.at,-f.side*44,0),0,258):undefined);
    },1,2,f.at);
  }},
  {name:'倾炉淬心',hint:'避开铁拳，连跳两道火浪或近身打炉心',opening:'避开铁拳',windup:1.18,active:2.86,
    guard:f=>circle(f.off(f.from,62*f.dir,0),161),run:f=>{
    f.mark(circle(f.at,134),f.first,crushed=>{
      if(crushed)f.hurt(1.12);
      f.expose(!crushed,'铁水外溢 · 跳过第一浪');
      const surge=f.footstep();
      const flank=f.hard&&Math.abs(surge.y-f.from.y)>48?f.rail(f.from.y,69):undefined;
      if(flank)f.mark(flank,1.16+f.extra,()=>{});
      f.mark(f.rail(surge.y,80),1.16+f.extra,near=>{
        near=near||!!flank&&covers(flank,f.p);
        const leapt=near&&f.p.z>=43;
        if(near&&!leapt)f.hurt(.85);
        const next=f.footstep();
        const overheated=f.hard&&!leapt;
        f.tell(overheated?'炉膛过热 · 跳起避开重浪':'铁水倒灌 · 再跳一次');
        f.mark(f.rail(next.y,overheated?109:84),1.37,inside=>{
          if(!crushed&&leapt&&inside&&f.p.z>=43)f.win('两浪叠冲 · 熄灭炉心');
          else if(inside&&f.p.z<43)f.hurt(overheated?2.05:1.1);
        },3,3,next,f.hard?f.lunge(f.off(next,f.dir*162,0),0,239):undefined);
      },2,3,surge);
    },1,3);
  }},
  {name:'夺名绝笔',hint:'离开墨印，走出两次回写或近身折笔',opening:'离开墨印',windup:1.07,active:2.38,
    guard:f=>line(f.off(f.from,-42*f.dir,-78),f.off(f.from,176*f.dir,78),79),run:f=>{
    f.mark(circle(f.at,103),f.first,ink=>{
      if(ink)f.hurt();
      const second=f.footstep();
      f.expose(!ink,'回写第一笔 · 离开墨迹');
      f.mark(circle(second,101),1.03+f.extra,smudged=>{
        if(smudged)f.hurt(.83);
        const end=f.footstep();
        f.tell('末笔相连 · 离开墨线');
        const stroke=f.hard&&gap(second,end)<126?f.off(end,f.dir*204,0):end;
        f.mark(line(second,stroke,64),1.04,caught=>{
          if(!ink&&!smudged&&!caught&&f.p.z<=1)f.win('墨迹全空 · 绝笔断名');
          else if(caught)f.hurt(1.16);
        },3,3,stroke,f.hard?f.lunge(stroke,0,264):undefined);
      },2,3);
    },1,3);
  }},
];

// These pressure moves have their own shorter punish. In the second phase
// their repeat acquires a new step or a narrower margin for movement.
const edicts:readonly Art[]=[
  {name:'嗅血三扑',bodyPressure:.95,hint:'躲开两扑，把末扑引回狼巢',windup:.82,active:1.79,run:f=>{
    const pounce=(beat:number,at:Point)=>{
      const delay=beat===1?f.first:f.owner.phase===2?.65:.74;
      const path=f.hard&&beat===3?line(f.owner,at,57):undefined;
      if(path){f.tell('末扑贴地掠过 · 纵移出爪痕');f.mark(path,delay,()=>{});}
      if(beat===2){
        // Mark a patch of the den that the second claw cannot already hit.
        const dx=f.from.x-at.x,dy=f.from.y-at.y,d=gap(at,f.from);
        const shift=Math.max(0,(200-d)*.5);
        const goal=f.off(f.from,d>1?dx*shift/d:f.side*shift,d>1?dy*shift/d:0);
        const radius=Math.min(58,111-gap(goal,f.from),gap(goal,at)-89);
        if(radius>14)f.mark(circle(goal,radius,'safe'),delay,()=>{});
      }
      f.mark(circle(at,beat===3?113:87),delay,touch=>{
        const clawed=touch||!!path&&covers(path,f.p);
        if(clawed)f.hurt(beat===3?1.34:.84);
        if(beat<3)pounce(beat+1,f.footstep());
        else if(!clawed&&gap(at,f.from)<=113)f.win('误扑巢穴 · 狼角卡住');
      },beat,3,at,f.lunge(at,62,186));
    };
    pounce(1,f.at);
  }},
  {name:'送丧回音',hint:'离开鸣带，回到起点避开余声',windup:.96,active:1.3,run:f=>{
    f.mark(f.rail(f.at.y,58),f.first,caught=>{
      if(caught)f.hurt();
      const next=f.footstep(),y=next.y,r=f.owner.phase===2?74:56;
      const cross=f.hard?wall(next.x,78):undefined;
      if(cross){f.tell('钟舌垂落 · 斜移回到原带');f.mark(cross,.96,()=>{});}
      f.mark(f.rail(y,r),.96,echo=>{
        if(echo||cross&&covers(cross,f.p))f.hurt();
        else if(!caught&&Math.abs(f.p.y-f.at.y)<23)f.win('回音落空 · 挽钟停摆');
      },2,2,{x:f.at.x,y});
    },1,2,f.at);
  }},
  {name:'掠舷沉钩',hint:'侧身躲钩，越过回收的锚头',windup:.87,active:1.32,run:f=>{
    const anchor=f.off(f.at,f.dir*65,0);
    f.mark(line(f.from,anchor,68),f.first,hooked=>{
      if(hooked)f.hurt(.92,true);
      const to=f.hard||f.owner.phase===2?f.footstep():f.at;
      const drag=f.hard?line(f.from,to,53):undefined;
      if(drag){f.tell('锚链扫地 · 跃起越过锚头');f.mark(drag,.97,()=>{});}
      f.mark(circle(to,111),.97,impact=>{
        if(!hooked&&impact&&f.p.z>=43)f.win('空锚脱手 · 船长露出破绽');
        else if((impact||drag&&covers(drag,f.p))&&f.p.z<43)f.hurt(1.08,true);
      },2,2);
    },1,2,f.at);
  }},
  {name:'三羽钉雪',hint:'横移到两枪的缝里，让开冰羽',windup:1.03,active:.37,follow:.77,run:f=>{
    const r=f.owner.phase===2?62:47;
    const stakes=[-1,0,1].map(n=>wall(f.off(f.at,n*186,0).x,r));
    f.mark(stakes[0],f.first,()=>{});
    f.mark(stakes[2],f.first,()=>{});
    f.mark(stakes[1],f.first,()=>{
      const struck=stakes.some(s=>covers(s,f.p));
      const between=!struck&&Math.abs(f.p.x-f.at.x)<186&&f.p.z<=1;
      if(struck)f.hurt(1.05);
      if(!f.hard){
        if(between)f.win('冰枪互锁 · 羽刃停顿');
        return;
      }
      const target=f.footstep();
      f.tell('雪鸮折返 · 纵移出枪道');
      f.mark(f.rail(target.y,63),.77,touch=>{
        if(touch)f.hurt(1.21);
        else if(between)f.win('冰枪互锁 · 羽刃停顿');
      },2,2,target);
    },1,f.hard?2:1,f.at);
  }},
  {name:'裂砧溅火',hint:'先出锤坑，再回坑避开两侧铁水',windup:1.07,active:1.48,run:f=>{
    f.mark(circle(f.at,109),f.first,caught=>{
      if(caught)f.hurt(1.1);
      const r=f.owner.phase===2?138:114;
      const splashes=[-1,1].map(d=>f.off(f.at,182*d,0)).filter(pos=>Math.abs(pos.x-f.at.x)>r+38)
        .map(pos=>circle(pos,r));
      if(f.hard&&gap(f.footstep(),f.at)>181){
        f.tell('铁屑追落 · 回到锤坑');
        const step=f.footstep();
        splashes.push(circle(f.off(step,clamp(step.x-f.at.x,-134,134),0),132));
      }
      for(const splash of splashes.slice(1))f.mark(splash,1.09,()=>{});
      f.mark(splashes[0],1.09,()=>{
        if(splashes.some(s=>covers(s,f.p)))f.hurt();
        else if(!caught&&gap(f.at,f.p)<58)f.win('炉渣反溅 · 巨臂卡死');
      },2,2,f.at);
    },1,2,f.at,f.lunge(f.at,138,119));
  }},
  {name:'横竖封名',hint:'先躲竖笔，再纵移穿过横画',windup:.86,active:1.19,run:f=>{
    f.mark(wall(f.at.x,69),f.first,first=>{
      if(first)f.hurt();
      const offset=f.p.x-f.at.x;
      const next=f.hard||f.owner.phase===2?f.footstep():f.at;
      f.mark(f.rail(next.y,59),.84,second=>{
        if(second)f.hurt();
        else if(!first&&offset*(f.p.x-f.at.x)<0)f.win('笔势逆转 · 字阵断开');
      },2,2,next);
    },1,2,f.at);
  }},
];

const arts=new Map<string,{art:Art;second:boolean;siege?:boolean}>();
for(const [army,art] of hunts.entries()){
  arts.set('night-throne-'+army,{art,second:true});
  arts.set('night-throne-siege-'+army,{art,second:true,siege:true});
  arts.set('night-edict-'+army,{art:edicts[army],second:false});
}
export const marshalCounter=(army:number)=>hunts[army].hint;
// The three-beat bell and furnace rituals occupy more than 2.4s after
// windup. Reserve the extra stance time without shortening any tell.
export const marshalRallyLead=(army:number)=>{
  const over=hunts[army].active-2.4;
  return over>0?.06+over*.15:0;
};
// One advancing claw closes the gap each beat; its base jab is lighter than a planted halberd.
export const marshalBodyPressure=(army:number)=>edicts[army].bodyPressure??1;
export const isMarshalRally=(move:GraphMove)=>move.beats.some(b=>b.id===move.starts&&arts.get(b.mechanic??'')?.second);
export function marshalEdict(army:number){
  const {name,hint}=edicts[army];
  return {name,hint};
}

// A correctly answered order interrupts the whole move graph before the
// next beat. Otherwise the marshal reads range once on the recovery frame.
// Both finishes use ordinary weapon hitboxes, telegraphs and parry rules.
type Retort={pose:BeatShape;windup:number;reach:number;stride:number;double?:true};
const retorts:readonly Retort[]=[
  {pose:'sweep',windup:.43,reach:157,stride:361,double:true},
  {pose:'return',windup:.68,reach:212,stride:258},
  {pose:'lift',windup:.58,reach:194,stride:311},
  {pose:'brace',windup:.48,reach:233,stride:416},
  {pose:'overhead',windup:.72,reach:171,stride:279},
  {pose:'return',windup:.52,reach:167,stride:323,double:true},
];
export function marshalMove(site:NightHunt,damage:number,color:string,difficulty:Difficulty,second:boolean,lateRetort=false):GraphMove{
  const mechanic=(second?lateRetort?'night-throne-siege-':'night-throne-':'night-edict-')+site.army;
  const {art}=arts.get(mechanic)!;
  const hard=difficulty==='challenge',easy=difficulty==='explore';
  const call:GraphBeat={id:'summons',attack:'ritual',pose:second?'crown':'root-cast',range:2400,depth:70,
    windup:art.windup*(easy?1.16:hard?.94:1),active:art.active+(hard?(art.follow??0):0),recovery:hard?.17:second?.86:.55,
    damage:Math.round(damage*(second?1.34:1)),mechanic,color};
  const beats=[call];
  // On fresh standard sieges, the first stance still teaches the order by
  // itself. Failing the full second-stance rite now buys one visible retaliatory
  // swing (or closing charge at range). Breaking the rite cancels the whole
  // queue; the old challenge chain still requires a real hit to follow up.
  if(hard||lateRetort&&second){
    const {pose,windup,reach,stride,double}=retorts[site.army];
    call.next=[{when:'near',to:'retort'},{to:'chase'}];
    const follow:GraphBeat['next']=hard?[{when:'last-hit',to:'drive'}]:undefined;
    beats.push({id:'retort',attack:double?'combo':'melee',pose,range:reach,depth:48,color,
      windup,active:double?.42:.16,...(double?{hits:2,interval:.29}:{}),
      damage:Math.round(damage*(double?1.13:1.61)),recovery:.22,missRecovery:1.08,next:follow},
    {id:'chase',attack:'charge',pose:'lunge',move:stride,range:stride+56,depth:41,color,
      windup:.54,active:stride/986,damage:Math.round(damage*1.32),
      recovery:.23,missRecovery:.92,wallRecovery:1.27,next:follow});
    if(hard)beats.push({id:'drive',attack:'charge',pose:'lunge',move:reach+84,range:reach+140,depth:49,color,
      windup:.58,active:.32,damage:Math.round(damage*1.84),recovery:.72,missRecovery:1.17,wallRecovery:1.36});
  }
  return {id:site.id+(second?'-rite':'-edict'),name:art.name,starts:'summons',phases:second?[2]:[1,2],
    window:[0,2400],weight:second?4:2.8,cooldown:second?(hard?9.6:12.5):(hard?6.4:8.1),beats};
}

export function prepareMarshalArt(spec:EnemyAttackSpec,distance:number){
  if(spec.mechanic&&arts.get(spec.mechanic)?.second)spec.active+=Math.max(0,distance-230)/242;
}

export function startMarshalArt(arena:Arena,fx:Effects,owner:ActorViewState,cast:Cast,hit:Hit,birth:number,
    breakRite:(text:string)=>void,opening:(text:string)=>void,hard=false){
  const action=arts.get(cast.spec.mechanic??'');
  if(!action)return false;
  const field=battlefield(arena,fx,owner,cast,hit,birth,action.second?breakRite:opening,action.second,hard,action.siege===true);
  const {art}=action;
  if(hard&&art.guard&&field.crossing){
    field.tell('金光可招架 · '+art.opening+'再背击');
    field.check(art.guard(field));
    if(action.siege)field.stamp();
  }else field.tell(hard&&art.opening?art.opening+' · 等首击落空再贴身出手':art.hint);
  art.run(field);
  return true;
}
