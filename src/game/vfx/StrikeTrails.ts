import type Phaser from 'phaser';
import type {ActorViewState,CombatEvent,CombatSnapshot} from '../../shared/types';
import {actorGeometry} from '../animation/ActorView';
import {lessonSource} from '../../data/lessons';

type Pen=Phaser.GameObjects.Graphics;
type P={x:number;y:number};
const tau=Math.PI*2;
const drives=new Set(['priest_shoulder','guardian_ram','assassin_flurry','paladin_charge']);
const colors:Record<string,number>={
 rootwarden:0xff9951,bellsaint:0xffcb78,tidalwidow:0x56dfdc,frostking:0x91d5ff,
 sunbeast:0xff9143,ringless:0xe795ff,'vault-castellan':0xffaf50,'vault-choirmaster':0x75f4ed,'vault-beast':0xff5e34,
 paladin:0xffc85a,assassin:0xdb86ff,guardian:0xffbc57,priest:0xff7832,elementalist:0xb994ff,
 mage:0x73dcff,swordsman:0xff9253,
};
const clamp=(n:number)=>Math.max(0,Math.min(n,1));
function stroke(g:Pen,x:number,y:number,X:number,Y:number,w:number,c:number,a:number){
 if(a>.01)g.lineStyle(w,c,a).lineBetween(x,y,X,Y);
}
function star(g:Pen,x:number,y:number,r:number,c:number,a:number){
 g.fillStyle(c,a*.2).fillCircle(x,y,r*.58);
 g.fillStyle(c,a).fillTriangle(x-r,y,x+1,y-2,x+r,y).fillTriangle(x-r,y,x-1,y+2,x+r,y);
 g.fillStyle(0xfff6d4,a).fillTriangle(x,y-r,x-2,y+1,x,y+r).fillTriangle(x,y-r,x+2,y-1,x,y+r);
}
// Sweep the leading edge first, then peel away the tail. Both ends taper.
function crescent(g:Pen,x:number,y:number,dir:number,w:number,h:number,u:number,c:number,alpha:number,reverse=false){
 const head=Math.min(1,.19+u*2.4),tail=Math.max(0,(u-.24)/.76),sign=reverse?-1:1;
 let last:P|undefined;
 for(let i=0;i<=18;i++){
  const t=tail+(head-tail)*i/18,angle=(t-.55)*2.97;
  const px=x+dir*w*(Math.cos(angle)-.18),py=y+sign*h*Math.sin(angle);
  if(last){
   const k=Math.sin(Math.PI*(i-.5)/18),weight=1+(1-u)*k*12;
   stroke(g,last.x,last.y,px,py,weight*1.9,c,.16*alpha);
   stroke(g,last.x,last.y,px,py,weight,c,.79*alpha);
   stroke(g,last.x,last.y,px,py,weight*.34,0xfff4d6,alpha);
  }
  last={x:px,y:py};
 }
 if(last&&u<.45)star(g,last.x,last.y,13,c,alpha);
}
function sparks(g:Pen,x:number,y:number,c:number,u:number,size:number,a:number){
 for(let i=0;i<13;i++){
  const v=i*2.4,r=(.32+(i*17%11)*.06)*size,dx=Math.cos(v)*r,dy=Math.sin(v)*r*.75;
  const t=u*(2-u),p=t-.13*(1-u);
  stroke(g,x+dx*p,y+dy*p+u*u*27,x+dx*t,y+dy*t+u*u*27,1+i%3,i%3?c:0xfff7dc,a);
 }
}
function tether(g:Pen,start:P,end:P,c:number,u:number,a:number,metal:boolean){
 const span=Math.hypot(end.x-start.x,end.y-start.y);
 const n=Math.min(24,Math.max(4,Math.round(span/15)));
 let px=start.x,py=start.y;
 for(let i=1;i<=n;i++){
  const t=i/n,dx=end.x-start.x,dy=end.y-start.y;
  const bend=Math.sin(t*Math.PI)*(metal?16*(1-u):Math.sin(i*2.1+u*13)*13);
  const x=start.x+dx*t,y=start.y+dy*t+bend;
  if(metal){
   stroke(g,px,py,x,y,5,0x29191a,a);stroke(g,px,py,x,y,2.1,c,a);
   if(i%2)g.lineStyle(1.8,0xffdf99,a).strokeEllipse((x+px)*.5,(y+py)*.5,15,7);
  }else{
   stroke(g,px,py,x,y,6,c,a*.35);stroke(g,px,py,x,y,1.7,0xf2fbff,a);
  }
  px=x;py=y;
 }
}
function breakGround(g:Pen,x:number,y:number,u:number,c:number,a:number,root:boolean){
 const sweep=1-(1-u)**3;
 for(const side of [-1,1])for(let i=0;i<5;i++){
  const q=clamp((u-i*.043)*2.4),rise=Math.sin(Math.PI*q);
  if(!rise)continue;
  const base=x+side*(14+i*32),top=base+side*rise*(root?39:16),height=rise*(root?92:63)*(1-i*.11);
  const foot=y+(i%2?8:-4),w=8*rise;
  g.fillStyle(root?0x422641:0x392621,a*.89).fillTriangle(base-w,foot,top,foot-height,base+w,foot+2);
  stroke(g,base-side*w,foot,top,foot-height,2.8,c,a);
  if(root)stroke(g,top,foot-height,top+side*10,foot-height-17*rise,1.5,0xffce83,a);
 }
 g.lineStyle(2.7,c,a*.8).strokeEllipse(x,y,sweep*377,sweep*77);
}
type Release={e:CombatEvent;role:string;age:number;life:number;source:P;where:P;dir:number;color:number};
export class StrikeTrails{
 private strokes:Release[]=[];
 clear(){this.strokes.length=0;}
 consume(scene:Phaser.Scene,e:CombatEvent,frame?:CombatSnapshot){
  if(!frame||!e.actorId)return;
  const hero=e.actorId==='player',a=hero?frame.player:frame.enemies.find(v=>v.uid===e.actorId);
  if(!a||!hero&&!a.boss)return;
  const impact=e.type==='hit'&&e.data?.rush;
  const wake=e.kind==='awakening'&&(e.phase==='volley'||e.phase==='finisher');
  const release=e.type==='action'&&e.phase==='strike';
  const broken=e.type==='message'&&e.kind==='ritual-break';
  const step=e.phase==='blink'&&lessonSource(e.moveId??'')==='assassin_backstab';
  if(hero?!wake&&!impact&&!step:!release&&!broken)return;
  if(impact&&this.strokes.some(s=>s.e.time===e.time&&s.e.data?.rush))return;
  const role=hero?a.profession??a.classId!:a.definitionId;
  const geo=actorGeometry(scene,a.uid),socket=geo?.inkSockets??geo;
  const dir=e.dir??a.dir;
  const source=socket?.tip??{x:a.x+dir*39,y:a.y-a.z-72};
  const big=e.phase==='finisher'||e.kind==='ritual'||e.kind==='slam';
  const where={x:e.targetX??e.x??a.x,y:e.targetY??e.y??a.y};
  if(e.kind==='ritual'&&(e.moveId==='vault-quake'||e.moveId==='herl-sunder'))where.x=frame.player.x;
  const color=broken?0x91ffd7:e.element==='fire'&&role==='elementalist'?0xff8430:
    e.element==='frost'&&role==='elementalist'?0x8aeaff:colors[role]??0xffb06b;
  if(this.strokes.length>=14)this.strokes.shift();
  this.strokes.push({e,role,dir,color,source,where,age:0,life:big?.37:impact?.21:.23});
 }
 draw(scene:Phaser.Scene,g:Pen,floor:Pen,frame:CombatSnapshot,dt:number,reduced:boolean){
  const intensity=reduced?.49:1;
  for(const a of frame.enemies)if(a.boss&&!a.dead&&a.action)this.boss(scene,g,floor,a,intensity);
  const p=frame.player,act=p.action;
  if(act){
   const geo=actorGeometry(scene,p.uid),socket=geo?.inkSockets??geo;
   const r=p.profession??p.classId!,c=colors[r],d=p.dir,x=p.x,y=p.y-p.z;
   if(socket&&act.awakeningTick!==undefined&&act.awakeningTick<30){
    const u=act.awakeningTick/30;
    for(let i=0;i<9;i++){
     const theta=i*2.4+u*3,rad=(1-u)*111;
     const dx=Math.cos(theta),dy=Math.sin(theta);
     stroke(g,socket.tip.x+dx*rad,socket.tip.y+dy*rad,socket.tip.x+dx*(rad+19),socket.tip.y+dy*(rad+19),2,c,u*intensity);
    }
    star(g,socket.tip.x,socket.tip.y,23*u,c,intensity);
   }
   const source=lessonSource(act.id);
   if(act.phase==='active'&&drives.has(source)){
    const u=clamp((act.elapsed-act.startup)/act.active);
    for(let i=0;i<5;i++){
     const py=y-23-i*16;
     stroke(g,x-d*13,py,x-d*(65+84*Math.sin(u*3.14)+i%2*23),py+6-i*2,1.4+i%2,c,.63*intensity);
    }
    if(r==='guardian'||r==='priest')crescent(g,x-d*12,y-62,d,82,72,.28+u*.28,c,.82*intensity);
   }
   if(source==='priest_hook'&&socket){
    const chain=frame.projectiles.find(b=>b.owner===p.uid&&b.sourceMove===act.id&&b.kind==='hook');
    if(chain)tether(g,socket.hand,{x:chain.x,y:chain.y-chain.z},c,act.progress,intensity,true);
   }
  }
  for(let i=this.strokes.length-1;i>=0;i--){
   const s=this.strokes[i],u=s.age/s.life;
   if(u>=1){this.strokes.splice(i,1);continue;}
   s.age+=dt;
   const {e,source,where,dir:d,color:c,role}=s;
   const x=where.x,y=where.y,a=intensity*(1-u*u),beat=Number(e.data?.beat??0);
   const end=e.phase==='finisher';
   if(e.kind==='ritual-break'||e.data?.rush){
    sparks(g,x,y-63,c,u,151,a);star(g,x,y-63,30*(1-u),c,a);
    floor.lineStyle(3,c,a).strokeEllipse(x,y,69+u*224,17+u*47);continue;
   }
   if(e.phase==='blink'){
    stroke(g,e.x!,e.y!-70,x,y-64,6,c,.5*a);stroke(g,e.x!,e.y!-70,x,y-64,2,0xffebff,a);
    crescent(g,x,y-68,-d,127,74,u,c,a);continue;
   }
   if(e.kind==='awakening'){
    if(role==='mage'||role==='elementalist'){
     const aim={x,y:y-52};
     tether(g,source,aim,c,u,a,false);
     if(end||beat%2)tether(g,{x:x-76+d*43,y:y-320},aim,c,u,a,false);
     sparks(g,x,y-53,c,u,end?211:103,a);
    }else if(role==='guardian'){
     const xx=source.x+d*82*u;
     for(const n of [-1,1])stroke(g,xx-26*d,y-78+n*68,xx+14*d,y-78,5,c,a);
     sparks(g,source.x,source.y,c,u,109,a);
    }else if(role==='priest'){
     const aim={x:x+d*(1-u)*54,y:y-17-(1-u)**3*107};
     tether(g,source,aim,c,u,a,true);star(g,aim.x,aim.y,22,c,a);
     breakGround(floor,x,y,u,c,a,false);
    }else{
     const xx=role==='assassin'?source.x-d*72:x-d*78;
     crescent(g,xx,y-70,d,end?242:156,end?140:91,u,c,a,!!(beat%2));
     if(role==='assassin'||end)crescent(g,xx,y-48,d,119,88,u,c,a*.78,!(beat%2));
    }
    if(end){sparks(g,x,y-21,c,u,247,a);floor.lineStyle(4,c,a).strokeEllipse(x,y,121+u*506,32+u*107);}
    continue;
   }
   if(e.kind==='melee'||e.kind==='combo'){
    const bx=e.x!,by=e.y!-65;
    crescent(g,bx,by,d,role==='vault-beast'?156:201,104,u,c,a);
    if(role==='vault-beast')for(const n of [-1,1])crescent(g,bx-11*d,by+n*20,d,147,92,u,c,a*.75);
   }else if(e.kind==='slam'||e.moveId==='herl-sunder'||e.moveId==='vault-quake'){
    breakGround(g,x,y,u,c,a,role==='rootwarden');sparks(g,x,y,c,u,154,a);
   }else if(e.moveId==='vault-gate'){
    for(const side of [-1,1])tether(g,{x:x+side*(36+130*u),y:y-55-42*u},{x,y:y-32},c,u,a,true);
    sparks(g,x,y-36,c,u,184,a);
   }else if(e.moveId==='vault-bells'){
    tether(g,{x,y:y-239},{x,y},c,u,a,false);sparks(g,x,y-38,c,u,109,a);
   }else if(e.kind==='ritual'||e.kind==='bolt'||e.kind==='ring'||e.kind==='beam'||e.kind==='summon'){
    sparks(g,source.x,source.y,c,u,134,a);star(g,source.x,source.y,39*(1-u),c,a);
   }
  }
 }
 private boss(scene:Phaser.Scene,g:Pen,floor:Pen,b:ActorViewState,intensity:number){
  const act=b.action!,d=act.dir,c=colors[b.definitionId]??0xff9156;
  const geo=actorGeometry(scene,b.uid),tip=(geo?.inkSockets??geo)?.tip??{x:b.x+d*58,y:b.y-b.z-97};
  if(act.phase==='startup'){
   const u=clamp(act.elapsed/act.startup),a=u*intensity;
   star(g,tip.x,tip.y,5+17*u,c,a);
   if(b.definitionId==='vault-castellan'){
    tether(g,{x:b.x-31*d,y:b.y-84},tip,c,u,a,true);
   }else if(b.definitionId==='vault-choirmaster'||act.kind==='bolt'||act.kind==='ritual'){
    for(let i=0;i<6;i++){
     const ang=tau*(i/6+u*.36),r=19+56*(1-u);
     star(g,tip.x+Math.cos(ang)*r,tip.y+Math.sin(ang)*r,3+u*5,c,a);
    }
   }else if(act.kind==='charge'||b.definitionId==='vault-beast'){
    for(let j=0;j<3;j++)stroke(g,b.x-d*28,b.y-42-j*15,b.x-d*(41+u*85),b.y-57-j*23,2.3,c,a*.88);
   }else stroke(g,geo?.hand.x??b.x,geo?.hand.y??b.y-71,tip.x,tip.y,3.6,c,a*.89);
  }
  if(act.kind==='charge'&&act.phase==='active'){
   const u=clamp((act.elapsed-act.startup)/act.active);
   // Offset each jet through its own lifetime as the charge kicks up embers.
   for(let i=0;i<11;i++){
    const t=(u*2.6+i*.382)%1,dy=(i*17)%37;
    const x=b.x-d*(13+149*t),y=b.y-4-dy*t-33*t*t;
    const w=(1-t)*(i%3+1);
    g.fillStyle(i%3?c:0xffefbd,intensity*(1-t)*.84)
     .fillTriangle(x,y-w,x,y+w,x-d*(19+dy),y-9*t);
   }
   if(b.definitionId==='vault-castellan')tether(g,tip,{x:b.x-d*107,y:b.y-42+12*Math.cos(18*u)},c,u,intensity,true);
   if(b.definitionId==='vault-beast')for(const n of [-1,1])crescent(g,b.x-d*25,b.y-65+n*18,d,97,80,.29+u*.22,c,.75*intensity);
   crescent(g,b.x-17*d,b.y-65,d,99,91,.29+u*.22,c,intensity);
   floor.lineStyle(2.3,c,intensity*.51).strokeEllipse(b.x-38*d,b.y,163,26);
  }
 }
}
