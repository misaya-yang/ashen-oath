import type Phaser from 'phaser';
import type {ActorViewState} from '../../shared/types';
import type {ActorGeometry} from '../animation/ActorView';
import {bellReel} from '../combat/bellReel';

type Pen=Phaser.GameObjects.Graphics;
type Point={x:number;y:number};
const cap=(x:number)=>Math.min(1,Math.max(0,x));
function stroke(g:Pen,a:Point,b:Point,width:number,color:number,opacity:number){
  g.lineStyle(width,color,opacity).lineBetween(a.x,a.y,b.x,b.y);
}

/** A narrow, tapered strip sampled backwards from the actual steel. The
 * action clock freezes this with its weapon rather than letting a timer
 * continue across hitstop. It never paints an impact on an empty strike. */
function edge(g:Pen,tip:Point,dx:number,dy:number,bow:number,width:number,shell:number,core:number,alpha:number){
  const len=Math.hypot(dx,dy)||1;
  let last=tip;
  for(let i=1;i<=9;i++){
    const t=i/9,k=1-t,curve=4*t*k*bow/len;
    const before={x:tip.x-dx*t-dy*curve,y:tip.y-dy*t+dx*curve};
    const weight=width*(.11+Math.sin(Math.PI*(t-.035))*.89);
    stroke(g,last,before,weight*1.75,shell,alpha*.23);
    stroke(g,last,before,weight,shell,alpha*.77);
    stroke(g,last,before,weight*.32,core,alpha*(.38+.62*k));
    last=before;
  }
}

export function disciplineSweep(g:Pen,ink:Pen,p:ActorViewState,rig:ActorGeometry,quiet:boolean){
  const a=p.action;
  if(!a||a.awakeningTick!==undefined)return;
  const {hand,tip}=rig.inkSockets??rig,d=a.dir,age=a.elapsed-a.startup;
  const alpha=quiet?.50:.95;
  const u=cap(age/a.active);
  if(a.id==='priest_normal_2'){
    if(age<0||age>a.active)return;
    const head=bellReel(u);
    const end={x:p.x+d*head.x,y:p.y-p.z-head.z};
    // The links turn edge-on as the bell is reeled into the palm.
    const dx=end.x-hand.x,dy=end.y-hand.y,length=Math.hypot(dx,dy)||1;
    const ux=dx/length,uy=dy/length;
    const local=(s:number,v:number)=>({x:hand.x+s*ux-v*uy,y:hand.y+s*uy+v*ux});
    edge(g,end,-d*(38+50*u),-24,11*d,10,0xfc5715,0xffefa5,alpha);
    stroke(ink,hand,end,4,0x401f19,alpha);
    stroke(ink,hand,end,1.5,0xe38a4a,alpha);
    for(let i=8;i<length-9;i+=15){
      const back=local(i-6,0),front=local(i+6,0);
      for(const sign of [-1,1]){
        const side=local(i,3*sign);
        stroke(ink,back,side,2.4,0x6b3619,alpha);
        stroke(ink,side,front,2.4,0x6b3619,alpha);
        stroke(ink,back,side,1.25,0xffda85,alpha);
        stroke(ink,side,front,1.25,0xf9ac55,alpha);
      }
    }
    const rim=length+6;
    stroke(ink,local(length-7,0),local(rim,0),17,0x522018,alpha);
    stroke(ink,local(length-8,-5),local(rim,-7),4,0xf69445,alpha);
    stroke(ink,local(rim,-12),local(rim,12),6,0xaf431a,alpha);
    stroke(ink,local(rim+1,-12),local(rim+1,12),2.8,0xffec93,alpha);
    return;
  }
  if(a.id.startsWith('guardian_normal_')&&a.shieldStroke!=='fist'&&!p.statuses.shieldAway){
    // Leave the gold rim on the plate. Air displaced behind the *tip*
    // stretches sideways on brace, upwards on lift and down on the drop.
    if(age<0||age>a.active)return;
    const lift=a.shieldStroke==='lift',drop=a.shieldStroke==='drop',brace=a.shieldStroke==='brace';
    const reach=(brace?59:drop?47:76)*(.57+.43*Math.sin(Math.PI*u));
    const rise=lift?-74:drop?100:brace?24:5;
    for(const side of [-1,1]){
      const at={x:tip.x-7*d,y:tip.y+side*(lift?11:drop?8:23)};
      edge(g,at,d*reach,rise,side*d*(brace?13:6),brace?6:4,0xf89608,0xffed98,alpha*(1-u*.64));
    }
    return;
  }
  if(p.profession==='assassin'){
    const lotus=a.id==='assassin_lotus',backstab=a.id==='assassin_backstab';
    if(age<0||age>a.active||!lotus&&!backstab&&!a.id.startsWith('assassin_normal_'))return;
    const strike=lotus?Math.min(5,Math.floor(age/.105)):backstab?4:Number(a.id.slice(-1))-1;
    const t=lotus?(age%.105)/.105:u;
    const reverse=strike===2||strike===4,straight=strike===1;
    const side=reverse?-1:1;
    const length=(straight?103:strike===4?91:74)*(.85+.15*Math.sin(Math.PI*t));
    const weight=(strike===4||strike===5?9:6)*(1-t*.43);
    const dy=straight?0:side*(strike===3?19:56);
    const tipEnd={x:tip.x+d*9,y:tip.y};
    edge(g,tipEnd,d*length,dy,d*(straight?0:side*16),weight,0xbc68ff,0xfff2ff,alpha);
    edge(g,{x:tip.x-d*5,y:tip.y+side*11},d*length*.78,dy*.64,d*side*10,3.4,0x439be3,0xaff8ff,alpha*.88);
    if(backstab||strike===4||strike===5){
      edge(g,{x:tip.x+d*18,y:tip.y-dy*.81},d*length*.82,-dy,d*side*9,5.4,0xe453cb,0xffdfef,alpha);
    }
    return;
  }
  if(p.profession!=='priest'||age<0||age>a.active)return;
  if(a.id==='priest_normal_4'||a.id==='priest_quake'){
    if(a.id==='priest_normal_4'&&u<.34)return;
    edge(g,tip,d*64,122,-d*28,19,0xf2560f,0xffef9c,alpha*(1-u*.45));
  }else if(a.id==='priest_normal_3'){
    edge(g,tip,d*60,-79,d*28,13,0xfb610e,0xffed99,alpha);
  }else if(a.id==='priest_normal_1'){
    edge(g,tip,d*103,13,d*32,13,0xf75716,0xffed99,alpha);
  }else if(a.id==='priest_shoulder'){
    // Dust dragged backwards at the heels marks the committed charge.
    for(let i=0;i<3;i++){
      const boot={x:p.x-12*d,y:p.y-i*5};
      edge(g,boot,d*(47+32*i),7+3*i,-d*9,7-i,0xdd692b,0xfecd75,alpha*(1-u));
    }
  }
}
