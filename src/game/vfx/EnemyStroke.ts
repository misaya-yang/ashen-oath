import type {ActorViewState,CombatSnapshot,VisualSettings} from '../../shared/types';
import type {PaintedEnemyWeapon} from './enemyTellPresentation';
import {brush,point,shard,spray,unit,type Dye,type Pen} from './BossBrush';
import {marshalDyes,shimmer,flick} from './MarshalBrush';
import {marshalLanding} from './MarshalRites';
import {ribbonBeam} from './BossWake';

const hot={shade:0x551622,body:0xf95825,edge:0xffefb8};
const silver={shade:0x253055,body:0x62cbff,edge:0xe4fffe};
const bronze={shade:0x53281b,body:0xfea94d,edge:0xffeec6};
const violet={shade:0x34174a,body:0xcf7aff,edge:0xffdbe3};

function drawWeight(g:Pen,dye:Dye,x:number,y:number,d:number,u:number,alpha:number){
  const pull=(1-u)*33;
  for(const sign of [-1,1]){
    const edge=sign*(9+pull);
    brush(g,dye,alpha,1.6+3*u,point(x-d*pull,y+edge),point(x+d*edge,y+edge*.82),
      point(x-d*edge*.42,y+edge*.6),point(x,y),5);
  }
  g.fillStyle(dye.body,.18*alpha).fillCircle(x,y,7+10*u);
  shard(g,dye,alpha,x-d*3,y+5,6*d,-11-u*5,3+2*u);
}

/** A drafted captain retains its old monster id (including on resume).
 * The actual move carries the company and is shared by the two posts. */
export function patrolArmy(id?:string):number|undefined{
  if(!id?.startsWith('night-'))return;
  const match=/^night-(?:lead|check|wing)-([0-5])$/.exec(id);
  return match?Number(match[1]):undefined;
}

function patrolHand(g:Pen,p:Dye,x:number,y:number,d:number,army:number,u:number,beat:number,a:number){
  const sign=beat%2===0?1:-1,span=army===0?31:army===4?43:36;
  const bend=span*(1-u*.65),strike=(v:number,k:number)=>point(x+v*d,y+k*sign);
  if(army===1){
    for(let i=0;i<2;i++){
      const r=12+i*7+u*22;
      shimmer(g,p,x,y,r,r*.65,2.1*i+u*4,4.3,a,4);
    }
  }else if(army===3){
    for(const side of [-1,1])brush(g,p,a,5,strike(-51,side*14),strike(-21,side*11),
      strike(3,side*3),strike(17+u*25,0),8);
  }else{
    const count=army===0?3:army===4?2:1;
    for(let i=0;i<count;i++){
      const w=(i-(count-1)*.5)*(army===4?19:11);
      brush(g,p,a,army===5||army===2?8:5,strike(-bend,w-span),strike(bend*.34,w-.72*span),
        strike(8,w+12),strike(3-bend*.31,w+span*u),9);
    }
  }
  flick(g,x,y,15*d,-8*sign,2.4,p.edge,a);
}

/** Follow the combat timeline directly. There is no delayed effect to
 * fire if a caster is interrupted before release. */
export function enemyStroke(g:Pen,floor:Pen,a:ActorViewState,hand:PaintedEnemyWeapon|undefined,
                            frame:CombatSnapshot,settings:VisualSettings){
  const act=a.action;
  if(!act||a.boss||a.dead||act.phase==='recovery')return;
  const {kind,dir:d}=act;
  if(!settings.effects&&kind!=='beam')return;
  const army=patrolArmy(act.id);
  const dye=army!==undefined?marshalDyes[army]:a.windupCue==='powder'?hot:a.windupCue==='lantern'?silver:
    a.enemyRole==='caster'||kind==='beam'?violet:bronze;
  const elite=a.elite||a.tier==='elite';
  const alpha=(settings.reducedFlash?.77:1)*(elite?1:.88);
  const x=hand?.tipX??a.x+d*43,y=hand?.tipY??a.y-a.z-68;
  if(act.phase==='startup'){
    if(!settings.effects)return;
    const u=unit(act.elapsed/Math.max(.01,act.startup)),ink=alpha*unit(u*5);
    if(kind==='beam'||kind==='slam'||kind==='ring'){
      drawWeight(g,dye,x,y,d,u,ink);
    }else if(kind==='charge'||elite){
      // A low scrape at the launching foot. No phantom trail into the lane.
      const tx=a.x-d*17,ty=a.y-a.z-4;
      for(let i=0;i<3;i++){
        const f=(u*2+i/3)%1;
        shard(floor,dye,ink*(1-f),tx-d*40*f,ty-18*f*i,-d*(14+8*u),-3-i*5,2.5);
      }
    }
    return;
  }
  if(act.phase!=='active')return;
  const u=unit((act.elapsed-act.startup)/Math.max(.01,act.active));
  const ink=alpha*(1-u*u);
  if(army!==undefined&&(kind==='melee'||kind==='combo'||kind==='charge'||kind==='ring')){
    const elapsed=act.elapsed-act.startup;
    const interval=Math.max(.01,act.repeatInterval??act.active);
    const beat=Math.floor(elapsed/interval);
    const k=unit((elapsed-beat*interval)/Math.min(.21,interval));
    if(k<1)patrolHand(g,dye,x,y,d,army,k,beat,alpha*(1-k*k));
  }
  if(kind==='charge'){
    const at=a.y-a.z-32;
    for(const side of [-1,1]){
      brush(g,dye,ink,elite?6:4,point(a.x-d*83,at+side*27),point(a.x-d*21,at+side*34),
        point(a.x+d*15,at+side*21),point(a.x+d*45,at+side*6),7);
    }
    spray(floor,dye,ink,a.x-d*15,a.y-a.z,-d,(u*2)%1,42,5);
  }else if(kind==='slam'||kind==='beam'){
    const mark=frame.zones.find(z=>z.owner===a.uid&&z.sourceMove===act.id&&z.kind==='tell-'+kind);
    if(!mark||mark.detonation)return;
    const {x:X,y:Y}=mark;
    if(army!==undefined&&settings.effects){
      if(kind==='slam')marshalLanding(floor,g,army,X,Y,mark.radius,d,u,ink);
      else ribbonBeam(g,floor,dye,X,Y-72,d,mark.width,u,ink);
      return;
    }
    if(kind==='slam'){
      const spread=1-(1-u)**3;
      // Debris follows the impact, with a different lift, projection and
      // pitch per piece. The central shock folds into the ground.
      for(let i=0;i<(elite?8:5);i++){
        const theta=i*2.4+mark.id*.57,n=Math.sin(theta),side=Math.cos(theta);
        const height=(51+n*23)*Math.sin(Math.PI*(.18+u*.82));
        const x=X+side*mark.radius*.69*spread,y=Y+n*mark.depth*.41*spread;
        shard(g,dye,ink,x,y,side*height*.55,-height,5+3*Math.abs(n));
        if(i%2===0)brush(floor,dye,ink,4,point(X,Y),point(x-14,y+9),point(x+5,y-9),point(x,y),5);
      }
      spray(g,dye,ink,X,Y,0,u,77,7);
    }else{
      const end=X+mark.width*d,at=Y-72;
      // A narrow live spine from source to endpoint. Filaments furl
      // around it and dissipate at the tip instead of ending in a block.
      g.lineStyle(2.7,dye.edge,ink).lineBetween(X,at,end,at);
      brush(g,dye,ink*.78,6+3*(1-u),point(X,at),point(X+mark.width*d*.4,at+2),
        point(end-mark.width*d*.4,at-2),point(end,at),8);
      if(settings.effects)for(const sign of [-1,1]){
        const h=(17+Math.sin(u*6+sign)*12)*sign;
        brush(g,dye,ink*.81,3.2,point(X,at),point(X+mark.width*d*.24,at+h),
          point(end-mark.width*d*.3,at-h),point(end,at),10);
      }
    }
  }
}
