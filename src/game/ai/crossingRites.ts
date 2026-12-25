import type {ActorViewState,Direction,EnemyAttackSpec,Vec3,ZoneViewState} from '../../shared/types';
import type {Effects} from '../combat/Effects';
import {foot,type Arena,type Hit} from '../combat/model';

type Place=Pick<Vec3,'x'|'y'>;
type Cast={spec:EnemyAttackSpec;dir:Direction;target:Vec3;start:Vec3;active:boolean};
type Circle=Pick<ZoneViewState,'x'|'y'|'radius'|'depth'>;
const inside=(point:Place,z:Circle)=>Math.hypot((point.x-z.x)/z.radius,(point.y-z.y)/z.depth)<=1;

// The two warrant silhouettes use the same measured ellipse for the actual
// hit, the coloured floor and the final warning. The lock can never retarget.
export function returnWarrant(arena:Arena,fx:Effects,owner:ActorViewState,warrant:'first'|'last',
    origin:Place,move:string,power:number,tick=0,retired?:()=>boolean){
  const p=arena.player,along=warrant==='first';
  const at={x:origin.x,y:origin.y,radius:along?188:69,depth:along?44:115};
  if(p.dead||p.statuses.stealth>0||!inside(p,at))return false;
  const delay=.94+tick;
  const cancel=()=>owner.dead||p.dead||owner.statuses.bossCollapse>0||owner.statuses.bossTransition>0||!!retired?.();
  const print=fx.zone({owner,kind:'ritual-circle',move,...at,element:'arcane',dir:owner.dir,color:owner.color,
    warningContact:'danger',delay,duration:delay+.14,cancel,pulse:()=>{
      if(cancel()||p.z>=39||!inside(p,at))return;
      const before=p.hp;
      arena.hit(p,{attacker:owner,move,dir:owner.dir,element:'arcane',amount:Math.round(power),
        parryable:false,knock:61,poise:7});
      if(p.hp<before&&!p.dead){
        p.statuses.ashSeal=Math.max(p.statuses.ashSeal||0,4);
        arena.emit('message',{...foot(p),actorId:p.uid,kind:'ash-seal',text:'余印封烬 · 4 秒禁吸血，仍可饮药'});
      }
    }});
  print.groundContactAxes={x:at.radius,y:at.depth};
  arena.emit('message',{...foot(owner),actorId:owner.uid,moveId:move,kind:'ritual-hint',
    text:along?'先斩追令 · 上下移或起跳':'末斩追令 · 左右移或起跳'});
  return true;
}

export function startCrossingRite(arena:Arena,fx:Effects,owner:ActorViewState,m:Cast,
    hit:Hit,tick:number,win:(message:string)=>void,warrant?:'first'|'last'){
  const p=arena.player,{target,dir,spec:s}=m;
  const broken=s.mechanic!.endsWith('-broken');
  const kind=s.mechanic!.slice(6).replace(/-broken$/,'');
  // A new field is stepped on its birth tick even when a pulse created it.
  const first=s.windup+tick,next=(s.interval??0)+tick;
  const toward=target.x<arena.width/2?1:-1,across=target.y<448?1:-1;
  const cancel=()=>!m.active||owner.dead||p.dead;
  const stamp={owner,dir,color:s.color,move:s.id,element:'arcane',cancel};
  const tell=(text:string)=>arena.emit('message',{...foot(owner),text,actorId:owner.uid,moveId:s.id,kind:'ritual-hint'});
  const strike=(power=1)=>arena.hit(p,{...hit,amount:hit.amount*power,parryable:false});
  const circle=(at:Place,radius:number,delay:number,safe:boolean,
    onPulse?:(z:ZoneViewState)=>void,approach?:(u:number)=>void,retired?:()=>boolean)=>{
    const depth=radius/1.65;
    const z:ZoneViewState=fx.zone({...stamp,kind:safe?'ritual-safe':'ritual-circle',safe,
      warningContact:safe?'none':'danger',color:safe?'#78f4cf':s.color,
      x:at.x,y:at.y,radius,depth,delay,duration:delay+.13,approach,
      cancel:retired?()=>cancel()||retired():cancel,
      pulse:()=>{if(!cancel()&&!retired?.())onPulse?.(z);}});
    // Both contact and rendering must use the same ellipse, including safe pads.
    z.groundContactAxes={x:radius,y:depth};
    return z;
  };
  // The emergency overlay samples this at contact, so a moving refuge has
  // to carry its hole with it instead of opening a hole at its old location.
  const shelter=(zone:ZoneViewState,pad:ZoneViewState)=>{
    zone.warningRefuges=[{x:pad.x,y:pad.y,radius:pad.radius,depth:pad.depth,rect:false}];
    return zone.warningRefuges[0];
  };
  const arrive=(z:ZoneViewState)=>p.z<=1&&inside(p,z);
  // An unsolved rematch leaves one last imprint DURING recovery. It locks
  // once, can be jumped or sidestepped, and is extinguished on poise break.
  // Finishing the puzzle keeps its full normal reward and clears this risk.
  const finish=(solved:boolean,message:string)=>{
    if(solved){win(message);return;}
    if(warrant&&!cancel())returnWarrant(arena,fx,owner,warrant,p,s.id+'-warrant',hit.amount*.77,tick,cancel);
  };
  switch(kind){
    case 'comb':{
      // The second seal changes lanes. A missed first step is not recoverable.
      const gather=(last:boolean,delay:number,kept:boolean)=>{
        const spot=last?{x:target.x+114*toward,y:target.y}:{x:target.x,y:target.y+across*76};
        const wax=circle(spot,57,delay,true);
        const hive=circle(target,197,delay,false,hive=>{
          const lit=arrive(wax);
          if(!inside(p,wax)&&inside(p,hive))strike(.78);
          if(last){
            finish(lit&&kept,'蜜蜡封针 · 金琥折翅');
          }else{
            tell(lit?'头印已收 · 转入第二枚蜜印':'蜂群未散 · 避开第二蜇');
            gather(true,next,lit);
          }
        });
        shelter(hive,wax);
      };
      tell(broken?'毒巢已焚 · 踏进蜜印':'依次踏进两枚蜜印');
      gather(broken,first,true);
      return;
    }
    case 'pendulum':{
      const swing=(back:boolean,delay:number,kept:boolean)=>{
        const left=38,right=arena.width-38,depth=77;
        fx.zone({...stamp,kind:'ritual-line',x:back?right:left,y:target.y,
          endX:back?left:right,endY:target.y,radius:right-left,depth,warningContact:'danger',
          dir:back?-1:1,delay,duration:delay+.15,pulse:()=>{
            if(cancel())return;
            // Sidestepping is safe. Only clearing the chain itself earns the pin.
            const inLane=Math.abs(target.y-p.y)*1.45<=depth;
            const jumped=inLane&&p.z>=39;
            if(inLane&&!jumped)strike(.86);
            if(!broken&&!back){
              tell('钟摆折回 · 再跳一次');
              swing(true,next,jumped);
            }else finish(kept&&jumped,'铜索反绞 · 迟枢停摆');
          }});
      };
      tell(broken?'配重已拆 · 跳过铜索':'留在索上 · 起跳避开往返钟摆');
      swing(false,first,true);
      return;
    }
    case 'keel':{
      // The second retreat carries the pocket a further 153 units.
      const prow={x:target.x+toward*108,y:target.y};
      const hull=circle(prow,66,first,true);
      const tide=circle(target,210,first,false,tide=>{
        const aboard=arrive(hull);
        if(!inside(p,hull)&&inside(p,tide))strike(.8);
        if(broken){
          finish(aboard,'船底触礁 · 锈桅失足');
          return;
        }
        tell('退潮 · 紧跟船心');
        const raft=circle(prow,63,next,true,undefined,u=>{
          hole.x=raft.x=prow.x+toward*153*Math.sin(u*Math.PI/2);
        });
        const surf=circle(prow,228,next,false,surf=>{
          if(!inside(p,raft)&&inside(p,surf))strike(.89);
          finish(aboard&&arrive(raft),'退潮搁浅 · 锈桅失足');
        });
        const hole=shelter(surf,raft);
      });
      shelter(tide,hull);
      tell(broken?'舱水已放 · 一次入船心':'踏进青色船心 · 跟着它退潮');
      return;
    }
    case 'whiteout':{
      const flag={x:target.x,y:target.y+across*87};
      let banner:ZoneViewState|undefined,enteredAt=Infinity,deadline=0;
      const plant=(delay:number)=>{
        deadline=delay;
        const pad:ZoneViewState=circle(flag,65,delay,true,undefined,u=>{
          // Observe the final position on the pulse itself, even when the
          // banner joined the field array after the snow.
          const elapsed=u*delay;
          if(!arrive(pad))enteredAt=Infinity;
          else enteredAt=Math.min(enteredAt,elapsed);
        });
        banner=pad;
        shelter(blizzard,pad);
      };
      const reveal=.48;
      const blizzard=circle(target,229,first,false,snow=>{
        if((!banner||!inside(p,banner))&&inside(p,snow))strike();
        const held=deadline-enteredAt;
        finish(!!banner&&inside(p,banner)&&held>=.34&&p.z<=1,'真旗不倒 · 飞矢反指寒翎');
      },u=>{
        if(!banner&&u*first>=reveal){
          tell('真旗已现 · 站稳一瞬');
          plant(first*(1-u)+tick);
        }
      });
      if(broken)plant(first);
      tell(broken?'守住青旗 · 站稳一瞬':'暴雪乱旗 · 认准青旗站稳');
      return;
    }
    case 'sluice':{
      const before=owner.poise;
      const opened=()=>before-owner.poise>=owner.maxPoise*(broken?.035:.1);
      let cracked=false;
      tell(broken?'冷模易碎 · 抢攻再退开':'浇铸前削去一成架势');
      // The first danger retires as soon as the mould cracks. The spill
      // still lands at its advertised time, regardless of when that happened.
      const pour=(delay:number)=>circle(m.start,186,delay,false,spill=>{
        if(inside(p,spill))strike();
        finish(!inside(p,spill)&&cracked,'铜钱反噬 · 烫印脱手');
      });
      circle(target,104,first,false,mould=>{
        if(inside(p,mould))strike(.85);
        tell('浇铸成形 · 撤出炉圈');
        pour(next);
      },u=>{
        if(cracked||!opened())return;
        cracked=true;
        tell('已裂模 · 退离铸炉');
        pour(first*(1-u)+next);
      },()=>cracked);
      return;
    }
    case 'masque':{
      // The shadow tracks only until the audible lock. Stealth can shed it.
      let caught=broken,locked=broken;
      const latch=first-.84;
      const mirror=broken?undefined:circle({x:target.x+126*toward,y:target.y},65,latch,true,undefined,undefined,()=>locked);
      const shadow=circle(target,122,first,false,echo=>{
        if(inside(p,echo))strike(1.04);
        finish(!inside(p,echo)&&caught,'人影离台 · 迟幕失声');
      },u=>{
        if(locked)return;
        if(!(p.statuses.stealth>0)){shadow.x=p.x;shadow.y=p.y;}
        if(u*first>=latch){
          locked=true;
          caught=!!mirror&&inside(shadow,mirror);
          tell(caught?'已定影 · 立即离开':'镜中无人 · 避开影爆');
        }
      });
      tell(broken?'镜台已拆 · 退出影圈':'将脚下影圈引入青镜，定影再撤');
    }
  }
}
