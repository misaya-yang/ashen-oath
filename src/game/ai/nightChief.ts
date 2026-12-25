import {content,type BossDefinition} from '../../data/content';
import {marshalStamina,standardMarshalPressure,type NightHunt} from '../../data/nightHunts';
import type {Expedition} from '../../domain/types';
import type {ActorViewState,Direction,EnemyAttackSpec,Vec3,ZoneViewState} from '../../shared/types';
import type {Effects} from '../combat/Effects';
import {foot,type Arena,type Hit} from '../combat/model';
import {clamp} from '../combat/motions';
import {attackForBeat,type GraphBeat,type GraphMove,type MoveSignal} from './BossMoveGraph';
import {marshalBodyPressure,marshalCounter,marshalMove,marshalRallyLead,prepareMarshalArt,startMarshalArt} from './nightMarshals';
import {officerChief,startOfficerArt} from './nightOfficers';

type Cut='cut'|'lift'|'hook'|'race'|'pass'|'rain'|'burst'|'fork'|'fan'|'ray'|'wave'|'shell';
type Chain=readonly [Cut,Cut,...Cut[]];
type Army={title:string;color:string;pace:number;opening:Chain;advance:Chain};
const armies:Army[]=[
  {title:'燎原',color:'#fa9d64',pace:204,opening:['race','lift'],advance:['pass','burst']},
  {title:'撞钟',color:'#f7c488',pace:154,opening:['wave','hook'],advance:['rain','wave']},
  {title:'回潮',color:'#6de3d9',pace:177,opening:['fork','fan'],advance:['fan','pass']},
  {title:'飞霜',color:'#a1cdff',pace:167,opening:['ray','race'],advance:['fork','ray']},
  {title:'流铜',color:'#ff8459',pace:164,opening:['burst','wave'],advance:['race','rain']},
  {title:'折光',color:'#c6abff',pace:214,opening:['pass','fan'],advance:['ray','pass']},
];

export const nightReflection='night-reflect';
type Style={mechanic:string;name:string;hint:string;windup:number;active:number;stance:Chain;close:Cut};
const styles:Style[]=[
  {mechanic:'night-gate',name:'断辙关',hint:'横穿赤栅，在青印内站稳',windup:1.33,active:.31,stance:['race','hook'],close:'lift'},
  {mechanic:'night-banner',name:'错旗令',hint:'纵向换线，先后站入两面青旗',windup:1.44,active:1.61,stance:['fan','burst'],close:'cut'},
  {mechanic:nightReflection,name:'返照锋',hint:'迎着射线，在闪光时招架',windup:1.17,active:.33,stance:['ray','fork'],close:'hook'},
  {mechanic:'night-lock',name:'缚影扣',hint:'离开脚下的圈，击破侧面的影扣',windup:2.35,active:.34,stance:['burst','pass'],close:'cut'},
  {mechanic:'night-wave',name:'裂岸浪',hint:'原地跳过地浪，回落到青印内',windup:1.16,active:1.24,stance:['wave','race'],close:'lift'},
  {mechanic:'night-still',name:'寂焰炉',hint:'进入青印，停步镇火半秒',windup:1.57,active:.33,stance:['rain','ray'],close:'hook'},
  {mechanic:'night-feint',name:'引刃还',hint:'横移骗出回刀，再折回青印',windup:1.12,active:1.39,stance:['pass','hook'],close:'lift'},
];
export const nightCounter=(rank:number,army?:number)=>rank===7?
  army===undefined?'避开首击，再贴身反打':marshalCounter(army):styles[rank].hint;
type Reply=readonly [MoveSignal,Cut];
const weapons:readonly {name:string;close:Chain;hunt:Chain;late:Chain;reply:Reply}[]=[
  {name:'燎角',close:['lift','hook'],hunt:['race','pass','lift'],late:['pass','burst','race'],reply:['last-hit','burst']},
  {name:'倒钟',close:['hook','wave'],hunt:['wave','ray'],late:['shell','rain','wave'],reply:['near','lift']},
  {name:'抛锚',close:['hook','lift'],hunt:['burst','fork'],late:['fan','race','hook'],reply:['near','hook']},
  {name:'雪翎',close:['cut','pass','cut'],hunt:['ray','fan'],late:['fork','race','lift'],reply:['dodged-twice','rain']},
  {name:'赤砧',close:['lift','burst'],hunt:['rain','wave'],late:['burst','race','wave'],reply:['near','lift']},
  {name:'抹字',close:['cut','hook','lift'],hunt:['pass','ray'],late:['rain','fork','pass'],reply:['heal-near','burst']},
];

export function nightChief(site:NightHunt,run:Pick<Expedition,'events'|'difficulty'|'entryLevel'>):BossDefinition{
  const army=armies[site.army],base=content.enemies[site.elite];
  const marshal=site.rank===7;
  const hard=run.difficulty==='challenge',easy=run.difficulty==='explore';
  const level=site.level+Math.min(13,Math.max(0,run.entryLevel-site.level))*.5;
  const tune=marshal&&!easy&&run.events.musterBalanceV6===true?marshalStamina[hard?'challenge':'standard']:undefined;
  const poise=Math.round((198+level*12)*(tune?.guard??1)),damage=Math.round((24+level*1.42+site.rank*.75)*(tune?.strike??1)*(tune?(hard?marshalBodyPressure(site.army):standardMarshalPressure(site.army)):1));
  const power=(ratio:number)=>Math.round(damage*ratio);
  const attacks:Record<Cut,Partial<GraphBeat>>={
    cut:{windup:.39,range:173,damage:power(.85)},
    lift:{pose:'lift',windup:.47,range:163,footprint:'throw',unparryable:true},
    hook:{pose:'return',windup:.53,range:188,depth:54},
    race:{attack:'charge',pose:'lunge',move:393,range:434,depth:38,windup:.60,active:.42,wallRecovery:1.19},
    pass:{attack:'charge',pose:'lunge',move:266,range:315,depth:32,windup:.47,active:.25,damage:power(.78)},
    rain:{attack:'slam',pose:'root-cast',windup:.85,range:768,radius:86,active:.85,footprint:'tracking-cracks',damage:power(.73)},
    burst:{attack:'slam',pose:'overhead',windup:.74,range:626,radius:106,targeted:true,damage:power(1.21)},
    fork:{attack:'bolt',pose:'brace',windup:.55,range:750,speed:482,spread:.36,projectiles:2,damage:power(.86)},
    fan:{attack:'bolt',pose:'brace',windup:.72,range:819,speed:383,spread:.20,projectiles:5,damage:power(.73)},
    ray:{attack:'beam',pose:'brace',windup:.67,range:851,depth:71,damage:power(1.12)},
    wave:{attack:'ring',pose:'crown',windup:.69,active:.57,range:244,radius:248,damage:power(1.08)},
    shell:{attack:'ring',pose:'crown',windup:.81,active:.69,range:345,radius:345,footprint:'crown-gaps'},
  };
  const moves:GraphMove[]=[];
  const chain=(id:string,name:string,cuts:Chain,cooldown:number,late=false,reply?:Reply)=>{
    const beats=cuts.map((cut,i):GraphBeat=>{
      const next=cuts[i+1];
      return {id:'beat'+i,pose:'sweep',attack:'melee',windup:.52,active:.16,recovery:next?.16:.69,
        color:army.color,range:162,depth:41,damage,...attacks[cut],
        ...(next?{next:[{to:'beat'+(i+1),when:next==='lift'||next==='hook'||next==='cut'?'near':undefined}]}:
          {missRecovery:.93})};
    });
    if(reply){
      // Decide only between beats. A rush that connected, a player who
      // stepped inside a ring and a double dodge invite different responses.
      const [when,cut]=reply;
      beats[0].next=[{when,to:'reply'},...beats[0].next??[]];
      beats.push({id:'reply',pose:'sweep',attack:'melee',windup:.53,active:.16,recovery:.74,
        missRecovery:1.02,color:army.color,range:162,depth:41,damage,...attacks[cut]});
    }
    moves.push({id:site.id+'-'+id,name,phases:late?[2]:[1,2],beats,starts:'beat0',earliest:marshal?.75:0,
      weight:late?3.2:1.65,cooldown,window:[0,beats[0].range]});
  };
  let signature:string;
  if(marshal){
    const weapon=weapons[site.army];
    const rite=marshalMove(site,tune?Math.round(damage*tune.verdict):damage,army.color,run.difficulty,true,!!tune);
    signature=rite.name;
    // The opening edict teaches the commander's special move. In phase
    // two the full counter takes priority over a repeat of the edict.
    moves.push(rite,marshalMove(site,damage,army.color,run.difficulty,false));
    chain('close',weapon.name+' · 迎击',weapon.close,3.6);
    chain('hunt',weapon.name+' · 截阵',weapon.hunt,4.1,false,weapon.reply);
    chain('march',army.title+'合击',army.opening,4.7);
    chain('range',army.title+'逐阵',army.advance,5.2);
    chain('final',signature+' · 追斩',weapon.late,5.8,true);
  }else{
    const style=styles[site.rank];
    signature=army.title+' · '+style.name;
    chain('close','截步 · '+style.name,[style.close,'pass','cut'],3.6);
    chain('march',army.title+'合击',army.opening,4.7);
    chain('hunt',style.name+' · 伏击',style.stance,4.3);
    chain('range',army.title+'逐阵',army.advance,5.2);
    if(moves.every(m=>m.window[1]<540))chain('pursue','破阵夺路',['burst','race'],4.8);
    chain('final',signature+' · 追斩',[style.stance[0],army.advance[1],site.rank%2?'shell':'burst'],5.8,true);
    const rite:GraphBeat={id:'seal',attack:'ritual',pose:'root-cast',range:2400,depth:80,
      damage:power(1.32),windup:style.windup*(easy?1.17:hard?.94:1),active:style.active,
      recovery:.86,mechanic:style.mechanic,color:army.color};
    moves.push({id:site.id+'-rite',name:signature,starts:'seal',beats:[rite],phases:[2],weight:3.6,
      window:[0,rite.range],cooldown:hard?9.5:12});
  }
  const hint=nightCounter(site.rank,site.army);
  const compiled:BossDefinition={...base,id:site.id,name:site.captain,kind:'boss',boss:true,tier:'elite',elite:true,
    damage,poise,hp:Math.round((1630+204*level)*(hard?1.27:easy?.74:1)*(tune?.health??1)),color:army.color,
    altitude:0,speed:army.pace*(hard?1.13:easy?.87:1),scale:1.12,phaseGate:true,reprisal:!easy,
    phaseAt:tune?tune.secondAt+(hard?marshalRallyLead(site.army):0):.59,phaseTwoPoise:Math.round(poise*.91),phaseName:signature,
    signatureName:signature,counter:hint,tell:hint,
    moves:moves.flatMap(m=>m.beats.map(b=>attackForBeat(m,b))),
    graph:{openWithRite:true,...(marshal?{militaryOrders:true as const,...(hard&&tune?{adaptiveOrders:true as const,marshalArmy:site.army}:{})}:{}),transition:.81,executeTime:hard?1.67:2,pursuit:true,phaseTwo:{speed:1.14,damage:1.09},
      liveness:{approach:107,maxBeats:3,afterBeat:hard?.075:.15,afterInterrupt:.31},moves}};
  return marshal?compiled:officerChief(site,run,compiled);
}

type Point={x:number;y:number};
type Cast={spec:EnemyAttackSpec;dir:Direction;start:Vec3;target:Vec3;active:boolean};
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,(a.y-b.y)*1.65);

export const nightApproach=prepareMarshalArt;

/** The green mark is a counter opportunity, never a requirement to survive.
 * Every damaging test uses the exact geometry of its emitted warning. */
export function nightRite(arena:Arena,fx:Effects,owner:ActorViewState,cast:Cast,hit:Hit,birth:number,
    breakRite:(text:string)=>void,spawnLock:(at:Point,name?:string)=>ActorViewState,opening:(text:string)=>void,hard=false){
  if(cast.spec.mechanic==='night-officer'){
    startOfficerArt(arena,fx,owner,cast,hit,birth,opening,spawnLock);
    return;
  }
  if(startMarshalArt(arena,fx,owner,cast,hit,birth,breakRite,opening,hard))return;
  const {spec,dir,start:from,target:mark}=cast,p=arena.player;
  const stamp={owner,move:spec.id,dir,element:'arcane',color:owner.color};
  const delay=spec.windup+birth,edge=arena.width-38;
  const canceled=()=>!cast.active||owner.dead||p.dead;
  const hint=(text:string)=>arena.emit('message',{...foot(owner),actorId:owner.uid,moveId:spec.id,kind:'ritual-hint',text});
  const win=(text:string)=>{if(!canceled())breakRite(text+' · 追击');};
  const damage=(ratio=1)=>{if(!canceled())arena.hit(p,{...hit,amount:hit.amount*ratio,parryable:false});};
  function seal(at:Point,r:number,when:number,kind:'safe'|'anchor'|'circle'|'ring',
      pulse?:(inside:boolean)=>void,approach?:(progress:number)=>void){
    const safe=kind==='safe'||kind==='anchor',depth=r/1.65;
    const z:ZoneViewState=fx.zone({...stamp,x:at.x,y:at.y,kind:'ritual-'+kind,radius:r,depth,safe,warningContact:safe?'none':'danger',
      color:safe?'#84ffd6':owner.color,delay:when,duration:when+.17,cancel:canceled,approach,pulse:()=>{
        const d=distance(p,z);
        if(!canceled())pulse?.(kind==='ring'?Math.abs(d/r-1)<=.12:d<=r);
      }});
    z.groundContactAxes={x:r,y:depth};
    return z;
  }
  function line(start:Point,end:Point,r:number,when:number,pulse:(inside:boolean)=>void,warningContact:'guard'|'danger'='danger'){
    const dx=end.x-start.x,dy=end.y-start.y;
    fx.zone({...stamp,x:start.x,y:start.y,kind:'ritual-line',endX:end.x,endY:end.y,warningContact,
      radius:Math.hypot(dx,dy),depth:r,delay:when,duration:when+.16,cancel:canceled,pulse:()=>{
        const x=p.x-start.x,y=p.y-start.y,t=clamp((x*dx+y*dy)/(dx*dx+dy*dy||1),0,1);
        if(!canceled())pulse(Math.hypot(x-t*dx,(y-t*dy)*1.45)<=r);
      }});
  }
  const standing=(z:ZoneViewState)=>p.z<=1&&distance(p,z)<=z.radius;
  const side=mark.x<arena.width/2?1:-1;
  const wall=(x:number,r:number,when:number,pulse:(inside:boolean)=>void)=>
    line({x,y:332},{x,y:566},r,when,pulse);
  const across=(y:number,r:number,when:number,pulse:(inside:boolean)=>void)=>
    line({x:38,y},{x:edge,y},r,when,pulse);
  const style=styles.find(s=>s.mechanic===spec.mechanic);
  if(style)hint(style.hint);
  switch(spec.mechanic){
    case 'night-gate':{
      const plate=seal({x:mark.x+side*169,y:mark.y},53,delay,'safe');
      wall(mark.x+side*42,72,delay,inside=>{
        if(standing(plate))win('闸索斩断');
        else if(inside)damage();
      });
      break;
    }
    case 'night-banner':{
      const first={x:mark.x,y:mark.y<449?526:372};
      const second={x:first.x,y:898-first.y};
      const banner=seal(first,57,delay,'safe');
      across(mark.y,55,delay,inside=>{
        const claimed=standing(banner);
        if(claimed)hint('已夺一旗 · 转向另一侧');
        else if(inside)damage(.83);
        const next=seal(second,57,1.19,'safe');
        across(first.y,65,1.19,blocked=>{
          if(claimed&&standing(next))win('双旗倒卷');
          else if(blocked)damage();
        });
      });
      break;
    }
    case nightReflection:{
      const dx=mark.x-from.x,dy=mark.y-from.y;
      const factor=Math.min(dx?((dx>0?edge:38)-from.x)/dx:Infinity,dy?((dy>0?566:332)-from.y)/dy:Infinity);
      const end=Number.isFinite(factor)?{x:from.x+dx*factor,y:from.y+dy*factor}:{x:dir>0?edge:38,y:from.y};
      line(from,end,57,delay,inside=>{
        if(!inside)return;
        // Use the actual parry resolver, including its facing, stamina,
        // interruption and hitstop. An ordinary dodge only evades the ray.
        const guarding=p.statuses.guard>0&&p.invulnerable<=0;
        const caught=arena.hit(p,{...hit,parryable:true});
        if(guarding&&caught&&!cast.active&&!owner.dead&&!p.dead&&p.statuses.riposte>0)breakRite('反光击碎镜锋 · 追击');
      },'guard');
      break;
    }
    case 'night-lock':{
      const lock=spawnLock({x:mark.x+side*91,y:mark.y+(mark.y<449?73:-73)});
      const at=seal(lock,56,delay,'anchor',undefined,()=>{
        if(lock.dead&&!lock.statuses.expired)win('影扣已断');
      });
      seal(mark,119,delay,'circle',inside=>{
        if(!lock.dead){lock.statuses.expired=1;lock.hp=0;lock.dead=true;at.life=0;}
        if(inside)damage(1.17);
      });
      break;
    }
    case 'night-wave':{
      across(mark.y,69,delay,inside=>{
        const crossed=inside&&p.z>=43;
        if(inside&&!crossed)damage();
        if(crossed)hint('地浪已过 · 落回浪眼');
        seal(mark,77,.97,'safe',landed=>{
          if(crossed&&landed&&p.z<=1)win('浪眼倒灌');
        });
        seal(mark,133,.97,'ring',caught=>{if(caught)damage(.86);});
      });
      break;
    }
    case 'night-still':{
      let held=0,previous=0;
      const plate=seal({x:mark.x+side*102,y:mark.y},48,delay,'safe',undefined,progress=>{
        const still=standing(plate)&&distance(p,p.previous)<.25;
        held=still?held+(progress-previous)*delay:0;
        plate.progress=Math.min(1,held/.5);
        previous=progress;
      });
      seal(mark,171,delay,'circle',inside=>{
        if(held>=.5)win('炉火已息');
        else if(inside&&!standing(plate))damage(1.12);
      });
      break;
    }
    case 'night-feint':{
      wall(mark.x,88,delay,inside=>{
        if(inside)damage(.85);
        const bait=!inside&&p.z<=1;
        const old=seal(mark,61,1.09,'safe');
        hint('回刀已定 · 折返青印');
        wall(p.x,87,1.09,caught=>{
          if(bait&&standing(old))win('刃口反噬');
          else if(caught&&!standing(old))damage(1.14);
        });
      });
      break;
    }
  }
}
