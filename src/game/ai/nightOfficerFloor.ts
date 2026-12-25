import type {ActorViewState,Direction,EnemyAttackSpec,Vec3,ZoneViewState} from '../../shared/types';
import type {Effects} from '../combat/Effects';
import {foot,pose,type Arena,type Hit} from '../combat/model';
import {clamp} from '../combat/motions';
import {laneDistance} from '../combat/groundGeometry';

type Point=Pick<Vec3,'x'|'y'>;
type Cast={spec:EnemyAttackSpec;dir:Direction;start:Vec3;target:Vec3;active:boolean};
export type OfficerCast=[arena:Arena,fx:Effects,boss:ActorViewState,cast:Cast,hit:Hit,birth:number,
  offerOpening:(text:string)=>void,spawnLock:(point:Point,name?:string)=>ActorViewState];
type Pulse=(inside:boolean)=>void;
type Track=(z:ZoneViewState,t:number)=>void;

// A counter and an escape are different outcomes. A missed attack deals
// nothing even when the player ignores the green route to the opening.
export function playOfficerArt(code:number,hint:string,arena:Arena,fx:Effects,boss:ActorViewState,
    cast:Cast,hit:Hit,birth:number,offerOpening:OfficerCast[6],spawnLock:OfficerCast[7]){
  const {spec:s,dir,start,target:o}=cast,p=arena.player,d=s.windup;
  const stamp={owner:boss,move:s.id,dir,element:'arcane',color:boss.color};
  const left=38,right=arena.width-38,xSign=o.x<arena.width/2?1:-1,ySign=o.y<449?1:-1;
  // Positive offsets point into the room. No puzzle can require an exit
  // beyond a wall or a step below the playable depth slab.
  const at=(x:number,y=0)=>({x:clamp(o.x+xSign*x,left,right),y:clamp(o.y+ySign*y,332,566)});
  const live=()=>cast.active&&!boss.dead&&!p.dead;
  const tell=(text:string)=>arena.emit('message',{...foot(boss),actorId:boss.uid,moveId:s.id,kind:'ritual-hint',text});
  const win=(text:string)=>{if(live())offerOpening(text+' · 追击');};
  const hurt=(scale=1)=>{if(live())arena.hit(p,{...hit,amount:hit.amount*scale,parryable:false});};
  const ground=(q:Point,r:number)=>p.z<=1&&laneDistance(p,q)<=r;
  const rolled=()=>p.invulnerable>0&&(p.action?.id==='dodge'||p.action?.id==='mage_blink');
  let warned=false;
  const reflect=(z:ZoneViewState)=>{
    z.warningContact='guard';z.color='#ffdf8a';
    if(warned||z.delay>.15)return;
    warned=true;
    arena.emit('sound',{...foot(boss),actorId:boss.uid,moveId:s.id,kind:'night-reflect',phase:'prepare'});
  };
  const catchBlade=(text:string,earned=true)=>{
    if(!live())return;
    const ready=p.statuses.guard>0&&p.invulnerable<=0;
    const connected=arena.hit(p,{...hit,parryable:true});
    // A genuine guard already interrupted the cast in CombatSystem.hit.
    if(earned&&ready&&connected&&!cast.active&&!boss.dead&&!p.dead&&p.statuses.riposte>0)offerOpening(text+' · 追击');
  };
  const lunge=(end:Point,t:number)=>{
    const u=clamp((t-.68)/.32,0,1),k=u*u*(3-2*u);
    boss.x=clamp(start.x+(end.x-start.x)*k,left,right);
    boss.y=clamp(start.y+(end.y-start.y)*k,332,566);
  };
  function seal(q:Point,r:number,time:number,kind:'circle'|'safe'|'ring'|'anchor',pulse?:Pulse,track?:Track){
    const safe=kind==='safe'||kind==='anchor',depth=r/1.65,delay=time+birth;
    const z:ZoneViewState=fx.zone({...stamp,kind:'ritual-'+kind,safe,warningContact:safe?'none':'danger',x:q.x,y:q.y,depth,radius:r,
      color:safe?'#84ffd6':stamp.color,delay,duration:delay+.16,cancel:()=>!live(),
      approach:track?t=>track(z,t):undefined,pulse:()=>{
        if(!live())return;
        const distance=laneDistance(p,z);
        pulse?.(kind==='ring'?Math.abs(distance/r-1)<=.12:distance<=r);
      }});
    z.groundContactAxes={x:r,y:depth};
    return z;
  }
  const disk=(q:Point,r:number,time:number,pulse:Pulse,track?:Track)=>seal(q,r,time,'circle',pulse,track);
  const plate=(q:Point,r:number,time:number,track?:Track)=>seal(q,r,time,'safe',undefined,track);
  function line(a:Point,b:Point,r:number,time:number,pulse:Pulse,track?:Track){
    const delay=time+birth;
    const z:ZoneViewState=fx.zone({...stamp,kind:'ritual-line',warningContact:'danger',x:a.x,y:a.y,endX:b.x,endY:b.y,
      radius:Math.hypot(b.x-a.x,b.y-a.y),depth:r,delay,duration:delay+.16,cancel:()=>!live(),
      approach:track?t=>track(z,t):undefined,pulse:()=>{
        if(!live())return;
        const x=p.x-z.x,y=p.y-z.y,dx=z.targetX!-z.x,dy=z.targetY!-z.y;
        const k=clamp((x*dx+y*dy)/(dx*dx+dy*dy||1),0,1);
        pulse(Math.hypot(x-k*dx,(y-k*dy)*1.45)<=r);
      }});
    return z;
  }
  const row=(y:number,r:number,time:number,pulse:Pulse,track?:Track)=>line({x:left,y},{x:right,y},r,time,pulse,track);
  const wall=(x:number,r:number,time:number,pulse:Pulse,track?:Track)=>line({x,y:332},{x,y:566},r,time,pulse,track);
  function post(q:Point,name:string,time:number,onBreak?:()=>void){
    const target=spawnLock(q,name);
    seal(q,51,time,'anchor',()=>{
      if(!target.dead){target.statuses.expired=1;target.hp=0;target.dead=true;pose(target,'dead');}
    },z=>{
      if(target.dead&&!target.statuses.expired){
        z.life=0;
        onBreak?.();
      }
    });
    return {broken:()=>target.dead&&!target.statuses.expired};
  }
  const punish=(inside:boolean)=>{if(inside)hurt(.86);};
  const shift=(z:ZoneViewState,x:number,y:number)=>{z.x=clamp(x,left,right);z.y=clamp(y,332,566);};
  tell(hint);
  switch(code){
    // 逐火牙军 — planted teeth, stolen shadows and pursuit.
    case 0:{
      const corner=plate(at(121,76),57,d);
      row(o.y,48,d,punish);
      wall(o.x,62,d,inPath=>{
        if(ground(corner,corner.radius))win('猎坑失足');
        else if(inPath)hurt();
      });
      break;
    }
    case 1:{
      const straw=at(106,56);
      post(straw,'替身草偶',d,()=>win('草身拆散'));
      disk(o,168,d,inFire=>{
        if(inFire)hurt(.83);
        disk(straw,130,.62,punish);
      });
      break;
    }
    case 2:{
      const lamp=plate(at(0,83),49,d);
      let caught=false;
      row(o.y,35,d,inPath=>{
        if(inPath)hurt();
        else if(caught)win('烟弩自熄');
      },(z,t)=>{
        if(t>1-.65/d)return;
        if(!(p.statuses.stealth>0))z.y=z.targetY=p.y;
        caught=Math.abs(z.y-lamp.y)<=lamp.depth;
      });
      break;
    }
    case 3:{
      const end=at(178);
      line(o,end,56,d,inPath=>{
        if(!inPath)return;
        if(rolled()&&(p.x-o.x)*xSign>=19)win('犬剪失尾');
        else hurt();
      },(_,t)=>lunge(end,t));
      break;
    }
    case 4:{
      row(o.y,61,d,first=>{
        const over=first&&p.z>=43;
        if(first&&!over)hurt(.86);
        const turnout=plate(at(0,89),57,.94);
        row(o.y,76,.94,second=>{
          if(over&&ground(turnout,turnout.radius))win('双辙脱轨');
          else if(second)hurt(1.08);
        });
      });
      break;
    }
    case 5:{
      const badge=plate(at(134),49,d);
      disk(o,195,d,inside=>{
        if(ground(badge,badge.radius)){win('薪牌夺回');return;}
        if(inside)hurt();
        const amount=Math.min(boss.maxHp-boss.hp,Math.round(boss.maxHp*.034));
        if(amount>0){
          boss.hp+=amount;
          arena.emit('heal',{...foot(boss),actorId:boss.uid,moveId:s.id,amount,text:'薪火入炉'});
        }
      });
      break;
    }
    case 6:{
      disk(o,97,d,first=>{
        if(first)hurt(.78);
        const paw=foot(p),home=plate(o,61,.91);
        disk(paw,96,.91,second=>{
          if(second)hurt();
          else if(!first&&ground(home,home.radius))win('扑空旧迹');
        },(_,t)=>lunge(paw,t));
      });
      break;
    }
    // 缄声仪仗 — the second note is often the meaningful one.
    case 10:{
      const door=plate(at(193),49,d);
      for(const sign of [-1,1]){
        const x=clamp(o.x+sign*132,left,right);
        wall(x,49,d,inside=>{
          if(inside)hurt(.9);
          else if(sign>0&&ground(door,door.radius))win('棺门反锁');
        },(z,t)=>{z.x=z.targetX=x+(o.x-x)*t;});
      }
      break;
    }
    case 11:{
      const first=plate(at(143),57,d);
      wall(o.x,72,d,inside=>{
        if(inside)hurt(.79);
        const passed=ground(first,first.radius);
        const home=plate(o,58,1.13);
        wall(first.x,78,1.13,second=>{
          if(passed&&ground(home,home.radius))win('双令相逆');
          else if(second)hurt();
        });
      });
      break;
    }
    case 12:{
      let overlap=false;
      const y=at(0,78);
      seal(y,129,d,'ring',inside=>{overlap=inside;if(inside&&p.z<43)hurt();});
      seal(at(129),129,d,'ring',inside=>{
        if(inside&&overlap&&p.z>=43)win('双钹相撞');
        else if(inside&&p.z<43)hurt();
      });
      break;
    }
    case 13:{
      const mourner=at(120,45),behind=plate(at(215,62),53,d);
      post(mourner,'倒吊纸人',d);
      line(o,mourner,52,d,inside=>{
        if(ground(behind,behind.radius))win('哭线绕断');
        else if(inside)hurt(1.18);
      });
      break;
    }
    case 14:{
      let cleared=0;
      for(let i=0;i<3;i++)disk(o,146,d+i*.18,inside=>{
        if(!inside)return;
        if(p.z<40)hurt(.67);
        else if(++cleared===3)win('三锣失拍');
      });
      break;
    }
    case 15:{
      let quiet=0;
      const hush=plate(at(93,56),57,d,(z,t)=>{
        if(!ground(z,z.radius)||p.action||laneDistance(p,p.previous)>.75)quiet=t;
      });
      disk(o,244,d,inside=>{
        const silent=ground(hush,hush.radius)&&(1-quiet)*d>=.37;
        if(!silent&&inside)hurt(.76);
        if(silent)plate(hush,hush.radius,.41);
        disk(hush,94,.41,here=>{
          if(silent&&ground(hush,hush.radius)&&!p.action)win('尾音散尽');
          else if(here)hurt();
        });
      });
      break;
    }
    case 16:{
      disk(o,91,d,first=>{
        if(first)hurt(.8);
        tell('回音将至 · 迎面招架');
        const q=foot(p);
        line(start,q,66,1.03,inside=>{if(inside)catchBlade('折钟倒鸣',!first);},reflect);
      });
      break;
    }
    // 逆帆众 — anchoring, undertow, shifting water and reflected bearings.
    case 20:{
      const head=at(87,91);
      const anchor=post(head,'绞索锚头',d);
      line(o,head,39,d,inside=>{
        if(anchor.broken()&&!inside)win('断索离锚');
        else if(inside)hurt(1.24);
      });
      break;
    }
    case 21:{
      const buoy=plate(at(0,88),61,d);
      row(o.y,63,d,first=>{
        const sailed=ground(buoy,buoy.radius);
        if(first)hurt(.77);
        const shoal=plate(o,53,.96);
        disk(buoy,157,.96,second=>{
          if(sailed&&ground(shoal,shoal.radius))win('水标归正');
          else if(second)hurt();
        });
      });
      break;
    }
    case 22:{
      const shore=plate(at(152),47,d);
      const ghost=disk(o,143,d,inside=>{
        if(inside)hurt(1.16);
        else if(ground(shore,shore.radius)&&laneDistance(p,ghost)>143)win('镜礁分影');
      },(z,t)=>{
        if(t<.78)shift(z,2*o.x-p.x,2*o.y-p.y);
      });
      break;
    }
    case 23:{
      // Resistance is a bounded pull, not a forced teleport. Once the
      // fighter leaves the mesh no further drag is applied.
      const mesh=disk(o,127,d,inside=>{
        if(inside)hurt(1.22);
        else if(laneDistance(p,mesh)>163&&p.z<=1)win('鳞网脱手');
      },(z,t)=>{
        const dist=laneDistance(p,z);
        if(dist>z.radius||dist<=1||p.z>39||p.invulnerable>0||t>.87)return;
        const pull=Math.min(1,1.45/dist);
        p.x+=(z.x-p.x)*pull;p.y+=(z.y-p.y)*pull;
      });
      break;
    }
    case 24:{
      const bow=plate(at(157,33),60,d);
      wall(o.x,89,d,first=>{
        const boarded=ground(bow,bow.radius);
        if(first)hurt(.8);
        row(bow.y,62,.89,inside=>{
          if(!inside)return;
          if(p.z<43)hurt(1.09);
          else if(boarded)win('横桨扑空');
        });
      });
      break;
    }
    case 25:{
      disk(o,113,d,first=>{
        if(first)hurt(.8);
        const atDoor=at(48,86);
        tell('门闩露出 · 趁现在击碎');
        post(atDoor,'盐门闩',1.83,()=>{if(!first)win('盐门洞开');});
        disk(atDoor,155,1.83,punish);
      });
      break;
    }
    case 26:{
      row(o.y,67,d,first=>{
        if(first)hurt(.8);
        const mark=foot(p);
        line(start,mark,72,.94,second=>{
          if(!second)return;
          if(!first&&rolled()&&(p.x-mark.x)*(start.x-mark.x)>0)win('逆势穿潮');
          else hurt();
        },(_,t)=>lunge(mark,t));
      });
      break;
    }
    // 白脊哨队 — the terrain itself is an unreliable guide.
    case 30:{
      const stump=plate(at(157),61,d+.88);
      disk(o,149,d,first=>{
        const high=first&&p.z>=43;
        if(first&&!high)hurt(.91);
        wall(o.x,103,.88,inside=>{
          if(high&&ground(stump,stump.radius))win('残桩压稳');
          else if(inside)hurt();
        });
      });
      break;
    }
    case 31:{
      const gap=plate(at(16,80),43,d);
      line(at(-209,-29),at(195,28),44,d,punish);
      line(at(-152,29),at(201,-46),41,d,inside=>{
        if(ground(gap,gap.radius))win('岔路破伏');
        else if(inside)hurt();
      });
      break;
    }
    case 32:{
      const moon=at(145);
      seal(moon,145,d,'ring',punish);
      disk(moon,93,d,inside=>{if(inside)catchBlade('击碎月心');},reflect);
      break;
    }
    case 33:{
      const flag=plate(at(0,81),54,d);
      let buried=false;
      disk(o,121,d,inside=>{
        if(inside)hurt();
        else if(buried&&ground(flag,flag.radius))win('雪迹倒埋');
      },(z,t)=>{
        if(t>.74)return;
        shift(z,p.x,2*o.y-p.y);
        buried=laneDistance(p,flag)<flag.radius;
      });
      break;
    }
    case 34:{
      row(o.y,43,d,first=>{
        if(first)hurt(.76);
        const upper=foot(p);
        row(upper.y,40,.77,second=>{
          if(second)hurt(.8);
          const ledge=plate(at(134,78),64,.87);
          wall(o.x,65,.87,third=>{
            if(!first&&!second&&ground(ledge,ledge.radius))win('横渡雪崩');
            else if(third)hurt();
          });
        });
      });
      break;
    }
    case 35:{
      const blanket=at(111,51),frost=post(blanket,'冻毡',d);
      disk(o,124,d,inside=>{
        if(!frost.broken()){if(inside)hurt(1.14);return;}
        const heat=plate(blanket,62,.74);
        disk(blanket,221,.74,cold=>{
          if(ground(heat,heat.radius))win('余温归营');
          else if(cold)hurt();
        });
      });
      break;
    }
    case 36:{
      const end=at(81);
      line(start,o,49,d,first=>{
        if(first)hurt(.82);
        const health=boss.hp;
        tell('狼影已定 · 回身出刀');
        disk(end,155,.92,punish,()=>{
          if(!first&&boss.hp<health&&laneDistance(p,boss)<=182)win('哨令中断');
        });
      },(_,t)=>lunge(end,t));
      break;
    }
    // 铸日囚军 — hand presses, hot moulds, and a furnace that eats motion.
    case 40:{
      const water=plate(at(0,92),49,d);
      let stamped=false;
      disk(o,95,d,inside=>{
        if(inside)hurt(1.21);
        else if(stamped&&ground(water,water.radius))win('热印骤冷');
      },(z,t)=>{
        if(t>1-.75/d)return;
        shift(z,p.x,p.y);
        stamped=laneDistance(z,water)>104;
      });
      break;
    }
    case 41:{
      const jaw=plate(at(138,87),46,d);
      for(const sign of [-1,1]){
        const a=at(sign*173,-99),b=at(sign*173,111);
        line(a,b,56,d,inside=>{
          if(inside)hurt();
          else if(sign===1&&ground(jaw,jaw.radius))win('钳口咬空');
        },(z,t)=>{
          const slide=(point:number)=>clamp(point+(o.x-point)*t,left,right);
          z.x=slide(a.x);z.targetX=slide(b.x);
          z.y=clamp(a.y+sign*29*t,332,566);
        });
      }
      break;
    }
    case 42:{
      let still=0;
      const eye=disk(o,91,d,inside=>{
        if(inside)hurt(1.17);
        else if((1-still)*d>=.53&&laneDistance(p,eye)>109)win('长昼失焦');
      },(z,t)=>{
        if(laneDistance(p,p.previous)<1)still=t;
        if(t<1-.58/d)shift(z,p.x,p.y);
      });
      break;
    }
    case 43:{
      const nail=post(at(89),'锁影钉',d);
      disk(o,144,d,inside=>{
        if(inside)hurt(1.34);
        else if(nail.broken())win('脱钉出模');
      });
      break;
    }
    case 44:{
      disk(o,172,d,first=>{
        const jumped=first&&p.z>=43;
        if(first&&!jumped)hurt(.86);
        tell('第二锤 · 招架');
        disk(o,181,1.05,second=>{if(second)catchBlade('铁锤反震',jumped);},reflect);
      });
      break;
    }
    case 45:{
      const fuse=plate(at(119,41),62,d);
      disk(o,104,d,first=>{
        if(first)hurt(.73);
        const lit=ground(fuse,fuse.radius);
        if(lit)tell('灯芯点燃 · 离开火池');
        const ember=foot(p);
        disk(ember,129,.89,second=>{
          if(second)hurt(1.1);
          else if(lit)win('火芯回燃');
        });
      });
      break;
    }
    case 46:{
      line(start,o,58,d,first=>{
        if(first)hurt(.82);
        const eye=plate(o,72,.95);
        seal(o,137,.95,'ring',second=>{
          if(!first&&ground(eye,eye.radius))win('折铁回身');
          else if(second)hurt();
        });
      },(_,t)=>lunge(o,t));
      break;
    }
    // 无字近卫 — calls for a witness, a split name or a refused order.
    case 50:{
      row(o.y,61,d,first=>{
        if(first)hurt(.8);
        const notch=plate(at(149,72),52,.98);
        wall(o.x,92,.98,second=>{
          if(!first&&ground(notch,notch.radius))win('朱笔脱手');
          else if(second)hurt(1.12);
        });
      });
      break;
    }
    case 51:{
      const book=post(at(126),'共名碑',d);
      disk(o,183,d,inside=>{
        if(!book.broken()){if(inside)hurt();return;}
        const name=plate(at(34,71),60,1.08);
        disk(at(126),221,1.08,second=>{
          if(ground(name,name.radius))win('双名分立');
          else if(second)hurt();
        });
      });
      break;
    }
    case 52:{
      disk(o,93,d,first=>{
        if(first)hurt(.76);
        const trace=foot(p);
        disk(trace,89,.8,second=>{
          if(second)hurt(.73);
          tell('末星压地 · 跃起');
          disk(foot(p),112,.89,inside=>{
            if(!inside)return;
            if(p.z<43)hurt();
            else if(!first&&!second)win('倒星脱轨');
          });
        });
      });
      break;
    }
    case 53:{
      const from=at(89,67);
      wall(o.x,56,d,inside=>{
        if(inside)hurt(.76);
        const page=post(from,'空白字牌',1.72,()=>{if(!inside)win('无字可剜');});
        line(from,o,62,1.72,cut=>{if(cut&&!page.broken())hurt();});
      },(_,t)=>lunge(at(-73),t));
      break;
    }
    case 54:{
      const step=plate(at(96,71),56,d);
      disk(o,124,d,first=>{
        const climbed=ground(step,step.radius);
        if(first&&!climbed)hurt(.83);
        const top=plate(at(226,6),61,1.05);
        disk(step,125,1.05,inside=>{
          if(climbed&&ground(top,top.radius))win('登阶入殿');
          else if(inside)hurt();
        });
      });
      break;
    }
    case 55:{
      const witness=plate(at(121),64,d);
      let testified=false;
      disk(o,224,d,inside=>{
        if(testified&&ground(witness,witness.radius))win('立誓作证');
        else if(inside&&!ground(witness,witness.radius))hurt(1.1);
      },()=>{
        if(ground(witness,witness.radius)&&p.action?.phase==='active'&&
          (p.pose==='attack'||p.pose==='heavy'||p.pose==='cast'&&p.action.kind!=='drink'))testified=true;
      });
      break;
    }
    case 56:{
      line(start,o,64,d,inside=>{if(inside)catchBlade('退书截断');},(z,t)=>{reflect(z);lunge(o,t);});
      break;
    }
  }
}
