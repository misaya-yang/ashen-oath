import type Phaser from 'phaser';
import type {ActorGeometry} from '../animation/ActorView';
import type {ActorViewState,ProjectileViewState,ZoneViewState} from '../../shared/types';

type Pen=Phaser.GameObjects.Graphics;
const TAU=Math.PI*2;

// The two-beat trial keeps its aim fixed after the tell. Only the safe
// ferry moves. Pin its wake to that moving refuge, never to the player.
function trialMark(g:Pen,id:string,z:ZoneViewState,time:number,alpha:number){
  const {x,y,radius:r,depth:h}=z;
  const lift=z.active?0:Math.min(1,z.delay);
  if(id==='frontier_cross_pendulum'){
    if(z.targetX!==undefined)return false;
    const crown=y-8-112*lift;
    const metal=0xffcb84;
    g.lineStyle(2.2,metal,.93*alpha).strokeEllipse(x,crown-50,14,17);
    for(const side of [-1,1]){
      g.fillStyle(0x7f3f31,.72*alpha).beginPath().moveTo(x,crown-44)
        .lineTo(x+side*16,crown-36).lineTo(x+side*23,crown-12)
        .lineTo(x+side*35,crown).lineTo(x,crown+4).closePath().fillPath();
      g.lineStyle(2.3,metal,alpha).beginPath().moveTo(x,crown-44)
        .lineTo(x+side*16,crown-36).lineTo(x+side*23,crown-12)
        .lineTo(x+side*35,crown).strokePath();
      g.lineStyle(1.5,metal,.65*alpha).lineBetween(x+side*18,crown+10,x+side*18,y);
    }
    g.lineStyle(2,metal,alpha).strokeEllipse(x,crown,69,13);
    g.fillStyle(0xffe2ae,alpha).fillCircle(x,crown+4,6);
    for(let i=0;i<12;i++){
      const t=TAU*i/12,dx=r*Math.cos(t),dy=h*Math.sin(t);
      g.lineStyle(i%3===0?3:1.6,metal,alpha).lineBetween(x+dx*.76,y+dy*.76,x+dx*.88,y+dy*.88);
    }
    return true;
  }
  if(!z.safe)return false;
  if(id==='frontier_cross_keel'){
    const sign=z.dir;
    for(let i=0;i<3;i++){
      const q=(time*1.6+i/3)%1,tip=x+sign*r*(.42-.6*q);
      g.lineStyle(2,0xcffff6,(1-q)*alpha).beginPath().moveTo(tip-sign*17,y-10)
        .lineTo(tip,y).lineTo(tip-sign*17,y+10).strokePath();
    }
  }else if(id==='frontier_cross_comb'){
    const radius=17+3*Math.sin(time*5);
    g.lineStyle(2.5,0xe4ffb0,alpha).beginPath();
    for(let i=0;i<=6;i++){
      const t=TAU*i/6,u=x+radius*Math.cos(t),v=y+.7*radius*Math.sin(t);
      if(i)g.lineTo(u,v);else g.moveTo(u,v);
    }
    g.strokePath();
  }
  return false;
}

// These are embellishments inside the signed danger edge. All real hit and
// safe contours still pass through the common telegraph and last-frame pass.
export function crossingMark(g:Pen,id:string,z:ZoneViewState,time:number,soft:boolean){
  if(z.delay>1.65)return;
  const {x,y,radius:r,depth:h}=z;
  const q=z.active?1:1-z.delay/Math.min(1.65,z.duration);
  const a=(soft?.7:1)*(z.active?1-z.progress*.65:.56+.32*q);
  const mint=0xbaffdd;
  if(z.sourceMove?.includes('-blaze-')&&trialMark(g,id,z,time,a))return;
  switch(id){
    case 'frontier_cross_comb':{
      // A changing trail of wing pairs stays on the living hive.
      if(!z.safe){
        for(let i=0;i<9;i++){
          const theta=TAU*i/9+time*.84;
          const u=x+Math.cos(theta)*r*.90,v=y+Math.sin(theta)*h*.90;
          const wing=4+2*Math.sin(time*17+i);
          g.fillStyle(0xffcf62,.88*a).fillEllipse(u,v,6,4);
          g.lineStyle(1.6,0xffecae,.85*a).lineBetween(u-1,v,u-6,v-wing).lineBetween(u+1,v,u+6,v-wing);
        }
      }else{
        for(let i=0;i<6;i++){
          const t=TAU*i/6;
          const u=x+Math.cos(t)*r*.63,v=y+Math.sin(t)*h*.63;
          g.fillStyle(mint,.42*a).fillEllipse(u,v,12,7);
        }
      }
      break;
    }
    case 'frontier_cross_pendulum':{
      // Shrinking chain and its counterweight meet exactly at the pulse.
      if(z.targetX===undefined)break;
      const span=z.targetX-x;
      const weight=x+span*(.5-.44*Math.cos(Math.PI*q));
      const line=y-5-Math.sin(Math.PI*q)*25;
      for(let i=1;i<38;i++){
        const u=x+i*span/38,v=line+Math.sin(i*.48-time*5)*(1-q)*6;
        g.lineStyle(1.8,i%2?0xffd9ab:0xd6aed7,a*.83).strokeEllipse(u,v,i%2?29:21,i%2?6:10);
      }
      g.fillStyle(0x542c4a,a).fillCircle(weight,line,14).lineStyle(2.3,0xffd694,a).strokeCircle(weight,line,14);
      g.fillStyle(0xffecc5,a).fillTriangle(weight-7,line,weight,line-8,weight+7,line);
      break;
    }
    case 'frontier_cross_keel':{
      if(z.safe){
        for(const sign of [-1,1]){
          const d=sign*h*.56;
          g.lineStyle(2,mint,a).beginPath().moveTo(x-r*.88,y).lineTo(x-r*.39,y+d)
            .lineTo(x+r*.43,y+d*.95).lineTo(x+r*.90,y).strokePath();
        }
      }else{
        for(let i=0;i<7;i++){
          const offset=i*TAU/7+time*.26;
          g.lineStyle(2.1,0x87e2e0,a*.67).beginPath();
          for(let j=0;j<=7;j++){
            const t=offset+j*.081,w=.79+.038*Math.cos(time*7+t*9);
            const u=x+r*w*Math.cos(t),v=y+h*w*Math.sin(t);
            if(j)g.lineTo(u,v);else g.moveTo(u,v);
          }
          g.strokePath();
        }
      }
      break;
    }
    case 'frontier_cross_whiteout':{
      if(z.safe){
        const mast=x-r*.48;
        g.lineStyle(2.4,mint,a).lineBetween(mast,y+2,mast,y-49);
        g.fillStyle(0x68f3ba,.87*a).fillTriangle(mast,y-49,mast,y-28,mast+32,y-40+Math.sin(time*6)*4);
      }else for(let i=0;i<14;i++){
        const t=TAU*i/14;
        const u=x+Math.cos(t)*r*.87,v=y+Math.sin(t)*h*.87;
        const lift=8+((i*19)%27+35)*(1-q);
        g.lineStyle(1.3,0xe8f6ff,a).lineBetween(u+19,v-lift-27,u,v-lift);
        g.fillStyle(0x8ccafc,a).fillTriangle(u,v-lift,u+4,v-lift-12,u+10,v-lift-8);
      }
      break;
    }
    case 'frontier_cross_sluice':{
      for(let i=0;i<10;i++){
        const t=i*TAU/10+time*.58;
        const u=x+r*.83*Math.cos(t),v=y+h*.83*Math.sin(t)-14*(1-q);
        g.fillStyle(0xa7401b,.84*a).fillEllipse(u,v,18,12);
        g.lineStyle(1.5,0xffc971,.93*a).strokeEllipse(u,v,18,12);
        g.fillStyle(0xffdfa1,a).fillEllipse(u-2,v-1,6,3);
      }
      break;
    }
    case 'frontier_cross_masque':{
      if(z.safe){
        g.lineStyle(2.4,mint,a).strokeEllipse(x,y-11,r*1.37,h*1.4);
        for(const d of [0,11])g.lineBetween(x-19+d,y-4,x+2+d,y-23);
      }else for(const d of [-1,1]){
        const u=x+d*r*.46,v=y-6-17*(1-q);
        g.fillStyle(0x61296a,.68*a).fillEllipse(u,v,37,43);
        g.lineStyle(1.7,0xe8b7f6,a).beginPath().moveTo(u-d*18,v-11).lineTo(u-d*13,v+10)
          .lineTo(u,v+22).lineTo(u+d*14,v+10).lineTo(u+d*18,v-12).strokePath();
        for(const side of [-1,1])g.lineBetween(u+side*12,v-6,u+side*4,v-2);
      }
      break;
    }
  }
}

// Only the edge of the weapon carries light. Tracking the final rendered
// sockets keeps it attached through reversals, body recoil and hit stop.
function heldLight(g:Pen,b:ActorViewState,rig:ActorGeometry,soft:boolean){
  const act=b.action;
  if(!act||act.phase==='recovery'||!rig.inkSockets||b.stagger>0)return;
  const {tip,hand}=rig.inkSockets;
  const dx=tip.x-hand.x,dy=tip.y-hand.y,len=Math.hypot(dx,dy);
  if(len<6||rig.head&&Math.hypot(tip.x-rig.head.x,tip.y-rig.head.y)<28)return;
  const u=dx/len,v=dy/len,age=act.elapsed-act.startup;
  const wind=act.phase==='startup',cast=act.kind==='ritual',rush=act.kind==='charge';
  const power=wind?Math.min(1,act.elapsed/Math.max(.001,act.startup))**2:
    Math.max(0,1-age/(rush?act.active:cast?.32:.15));
  if(power<.02)return;
  const color=parseInt(b.color.slice(1),16),a=power*(soft?.62:.94);
  const x=tip.x,y=tip.y;
  const reach=Math.min(len*.56,wind?9+power*17:46);
  g.lineStyle(5,color,.46*a).lineBetween(x-u*reach,y-v*reach,x,y);
  g.lineStyle(1.5,0xfff1d3,.86*a).lineBetween(x-u*reach,y-v*reach,x,y);
  if(!wind&&rush){
    for(const sign of [-1,1]){
      g.lineStyle(2,color,a*.8).lineBetween(x,y,x-rig.dir*53,y+sign*8);
    }
    return;
  }
  const rays=cast?6:3;
  for(let i=0;i<rays;i++){
    const t=act.elapsed*5+i*TAU/rays;
    const outer=(cast?22:13)*(wind?1.15-.74*power:1.45-.69*power);
    const inner=outer*(wind?.54:.69),cx=Math.cos(t),cy=Math.sin(t);
    g.lineStyle(1.6,color,a).lineBetween(x+cx*inner,y+cy*inner,x+cx*outer,y+cy*outer);
  }
  g.fillStyle(0xfff4da,a).fillCircle(x,y,wind?2.4:3.5);
}

// Only bridge the short gap to a shot which already exists. The committed
// lane, projectile centre and damage window stay where the player saw them.
function releaseThread(ink:Pen,rig:ActorGeometry,b:ActorViewState,shots:readonly ProjectileViewState[],soft:boolean){
  const act=b.action,at=rig.inkSockets?.emit;
  if(!at||act?.kind!=='bolt'||act.phase!=='active')return;
  let head:ProjectileViewState|undefined,nearest=108;
  for(const shot of shots){
    if(shot.owner!==b.uid||shot.sourceMove!==act.id||shot.life<=0||shot.duration-shot.life>=.13)continue;
    const d=Math.hypot(shot.x-at.x,shot.y-shot.z-at.y);
    if(d<nearest){nearest=d;head=shot;}
  }
  if(!head||nearest<8)return;
  const a=(1-(head.duration-head.life)/.13)*(soft?.68:.94);
  const x=head.x,y=head.y-head.z;
  const colour=parseInt(b.color.slice(1),16);
  ink.lineStyle(4.6,colour,a*.43).lineBetween(at.x,at.y,x,y);
  ink.lineStyle(1.45,0xffefdf,a).lineBetween(at.x,at.y,x,y);
  ink.fillStyle(colour,a).fillCircle(at.x,at.y,5);
}

// The insignia hang from the moving back shoulder, on the layer behind the
// fighters. They fold when hurt and vanish during the full-screen phase cue.
export function crossingMantle(g:Pen,b:ActorViewState,rig:ActorGeometry|undefined,t:number,soft:boolean,ink?:Pen,shots?:readonly ProjectileViewState[]){
  if(!rig?.head||b.dead||b.statuses.bossCollapse>0||b.statuses.bossTransition>0)return;
  if(ink&&rig.texture.startsWith('actor:cross-')){
    heldLight(ink,b,rig,soft);
    if(shots?.length)releaseThread(ink,rig,b,shots,soft);
  }
  const d=rig.dir,h=Math.max(42,rig.footY-rig.head.y);
  const x=rig.footX*.36+rig.head.x*.64-d*h*.09,y=rig.footY-.66*h;
  const act=b.action;
  const rise=b.stagger>0?0:act?.phase==='startup'?Math.min(1,act.elapsed/act.startup):
    act?.phase==='active'?1:.28+.09*Math.sin(t*3);
  const a=(soft?.82:1)*(b.phase===2?.93:.74)*(.67+.33*rise);
  const length=h*(.28+.21*rise);
  // Short arcs taper into motes as they leave the silhouette, so these
  // cannot be mistaken for a committed attack line or another safe pad.
  function arc(x0:number,y0:number,cx:number,cy:number,x1:number,y1:number,width:number,colour:number,opacity:number){
    let u=x0,v=y0;
    for(let i=1;i<=9;i++){
      const s=i/9,w=1-s;
      const k=x0*w*w+2*w*s*cx+x1*s*s,l=y0*w*w+2*w*s*cy+y1*s*s;
      g.lineStyle(.72+width*Math.sin(Math.PI*s),colour,opacity*(1-s*.54)).lineBetween(u,v,k,l);
      u=k;v=l;
    }
  }
  switch(b.definitionId){
    case 'frontier_cross_comb':
      for(let i=0;i<3;i++){
        const u=x-d*length*(1.19-i*.065),v=y-length*(.96-i*.55)+Math.sin(t*9+i)*6;
        const bow=i===2?7:14;
        arc(x,y,x-d*length*.85,v-bow,u,v,6.8,0xd79237,a*.43);
        arc(x,y,x-d*length*.85,v-bow-5,u,v,1.3,0xffecac,a);
        arc(x,y,x-d*length*.81,v+22,u,v,1.8,0xffc458,a);
        g.fillStyle(0xffe69a,a).fillEllipse(u-d*4,v-4,3,5);
      }
      break;
    case 'frontier_cross_pendulum':{
      const theta=.49+Math.sin(t*3.8)*(.22+.20*rise);
      const u=x-d*(h*.23+length*Math.sin(theta)),v=y+length*Math.cos(theta);
      arc(x-d*h*.22,y-10,u+d*10,y+10,u,v,2.1,0xeac47f,a);
      g.fillStyle(0x61415d,a).fillCircle(u,v,11).lineStyle(2,0xffd694,a).strokeCircle(u,v,11);
      g.lineBetween(u,v,u-6*Math.cos(t),v-6*Math.sin(t)).lineBetween(u,v,u,v-8);
      break;
    }
    case 'frontier_cross_keel':
      for(let i=0;i<3;i++){
        const u=x-d*length*(.82+.28*i),v=rig.footY-9-9*i;
        const crest=v-length*(.43-i*.08)+5*Math.sin(t*6+i);
        arc(x,rig.footY-8,u+d*14,v+4,u,crest,7,0x247c84,a*.70);
        arc(x,rig.footY-10,u+d*20,v-4,u,crest,2.2,0x9ff7ee,a);
        g.fillStyle(0xabebf7,a).fillEllipse(u-d*3,crest-6,3,6);
      }
      break;
    case 'frontier_cross_whiteout':{
      for(let i=0;i<3;i++){
        const level=y+h*(i*.15-.21);
        const end=x-d*length*(1.4-i*.13),v=level+Math.sin(t*4+i)*9;
        arc(x,level,x-d*length*.73,v+26,end,v,3,0xe1f8ff,a*.75);
        for(let j=0;j<3;j++){
          const age=(t*.8+j/3+i/6)%1;
          g.fillStyle(0xe7f8ff,a*(1-age)).fillCircle(end+d*(32-age*49),v+age*32,2.45-j*.5);
        }
      }
      break;
    }
    case 'frontier_cross_sluice':
      for(let i=0;i<5;i++){
        const c=(i-2)*.51+.12*Math.sin(t*4);
        const u=x-d*(13+length*Math.cos(c)),v=y+length*Math.sin(c);
        g.lineStyle(2.3,0xff985e,a).strokeCircle(u,v,7);
        g.fillStyle(0xffeda6,a).fillCircle(u-1,v-1,2.5);
      }
      break;
    case 'frontier_cross_masque':
      for(const k of [-1,1]){
        const u=x-d*(length+23),v=y+k*26+Math.sin(t*4+k)*8;
        arc(x,y-6,u+d*28,v+9,u,v-13,1.28,0xd997e5,a*.74);
        g.fillStyle(0x713766,a*.89).fillEllipse(u,v,24,33);
        for(const side of [-1,1]){
          arc(u+side*11,v-7,u+side*11,v+8,u,v+15,1.28,0xffcaed,a);
          g.lineStyle(1.5,0xffcaed,a).lineBetween(u+side*8,v-5,u+side*2,v-2);
        }
      }
      break;
  }
}
