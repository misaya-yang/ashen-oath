import {marshalGather,marshalRelease,officerGather,paintedOfficer} from './MarshalArts';
import type Phaser from 'phaser';
import type {ActorViewState as Actor,CombatEvent,CombatSnapshot,ZoneViewState} from '../../shared/types';
import {eruption,ribbonBeam} from './BossWake';
import {nightDebris,nightWeapon} from './NightStrike';
import {captainArm} from './ChronicleArms';
import {GROUND_DEPTH_SCALE} from '../combat/groundGeometry';
import {actorGeometry} from '../animation/ActorView';
import {bossDyes,briar,brush,chain,point,shard,spray,tau,unit,type Dye,type Pen,type Point} from './BossBrush';

export type Accent={boss:string;role:string;officer?:boolean;pose?:string;kind:string;second:boolean;time:number;life:number;
 x:number;y:number;dir:number;tip:Point;land:Point;reach:number};
const jade:Dye={shade:0x123741,body:0x3cc79c,edge:0xd2ffdc};
const inverse:Dye={shade:0x271831,body:0x866fbe,edge:0xd2eaff};

function weapon(scene:Phaser.Scene,b:Actor,d:number){
 const geometry=actorGeometry(scene,b.uid);
 return (geometry?.inkSockets??geometry)?.tip??point(b.x+d*58,b.y-b.z-96);
}

// The same motif is gathered at the hand, released through the arc and
// opened into a mantle on phase change. Keep the silhouette in front of it.
function gather(g:Pen,role:string,p:Dye,x:number,y:number,d:number,u:number,r:number,a:number){
 if(u<=0)return;
 if(p.night){nightWeapon(g,p,x,y,d,u,r,a);return;}
 if(p.seal){captainArm(g,p,x,y,d,u,r,a);return;}
 switch(role){
  case 'rootwarden':{
   // The two boughs clasp a hot core while their outer forks flare out.
   // Their span opens even when the motion has to stop at a nearby body.
   const h=r*(1.25+u*.43);
   g.fillStyle(p.body,a*.13).fillCircle(x,y,r*.79)
    .fillStyle(p.body,a*.24).fillCircle(x,y,r*.46)
    .fillStyle(p.edge,a*.71).fillCircle(x,y,r*.19);
   for(const side of [-1,1]){
    const dx=side*h;
    brush(g,p,a,h*.19,point(x,y+23),point(x+dx*.83,y-h*.31),
     point(x+dx*.09,y-h*.49),point(x+dx*.84,y-h*.85),12);
    briar(g,p,a,x+side*11,y+7,side,h);
    shard(g,p,a,x+dx*.41,y-h*.46,dx*.43,-h*.06,h*.081);
   }
   break;
  }
  case 'frostking':
   for(let j=-2;j<=2;j++){
    const angle=j*.47-.2*d,h=(1.65-.29*Math.abs(j))*r;
    shard(g,p,a,x+Math.sin(angle)*r*.27,y-Math.cos(angle)*r*.27,Math.sin(angle)*h,-Math.cos(angle)*h,r*.135);
   }
   break;
  case 'vault-castellan':
   chain(g,p,a,point(x-r*d*1.9,y+r*.85),point(x,y),r*(1-u));
   shard(g,p,a,x-d*r*.22,y+r*.83,d*r*.39,-r*1.83,r*.20);
   break;
  case 'vault-beast': case 'sunbeast': {
   const beast=role==='vault-beast';
   for(const sign of [-1,1]){
    const dx=r*d*(1+.3*u);
    brush(g,p,a,r*.22,point(x-dx,y+sign*r),point(x-dx*.14,y+sign*r*1.12),
      point(x+dx*.45,y+sign*r*.43),point(x+dx*.62,y+sign*r*(1-u)*.4),7);
    if(beast)shard(g,p,a,x+dx*.17,y+sign*r*.64,dx*.33,-sign*r*.46,r*.12);
   }
   if(!beast)for(let i=0;i<4;i++){
    const f=(u*2+.25*i)%1;
    shard(g,p,a*(1-f),x-25*f*d,y-16*f,-d*r*.36,-r*f,r*.12);
   }
   break;
  }
  case 'ringless':
   for(const sign of [-1,1])shard(g,sign>0?p:inverse,a,x-r*sign*.52,y+r*sign,r*1.04*sign,-2*r*sign,r*.21);
   break;
  case 'bellsaint':
   for(let i=0;i<3;i++){
    const w=r*(1-i*.24),h=y+r*(.47-.52*i);
    brush(g,p,a,r*.13,point(x-w,h-5),point(x-w*.58,h+w*.45),point(x+w*.73,h+w*.45),point(x+w,h-5),7);
   }
   shard(g,p,a,x,y-r*1.12,r*Math.sin(7*u)*.26,r*2,r*.10);
   break;
  default:{
   const singers=role==='vault-choirmaster';
   for(let j=0;j<3;j++){
    const t=u*3*d+tau*j/3,dx=r*Math.cos(t),dy=r*Math.sin(t)*.82;
    brush(g,p,a,r*.19,point(x+dx+dy,y+dy-dx),point(x+dx*1.7,y+dy*1.7),
     point(x-dy*.52,y+dx*.52),point(x+dx*.18,y+dy*.18),8);
    if(singers)shard(g,p,a,x+dx,y+dy,-dx*.32,-dy*.61,r*.12);
   }
  }
 }
}

/** Socket art can briefly cross behind a shoulder on a wind-up. Pull a
 * ribbon from that actual socket to a focal point in front of the silhouette
 * so the weapon and the compressed energy remain separately legible. */
function channel(g:Pen,p:Dye,tip:Point,focus:Point,d:number,u:number,a:number){
 const x=focus.x,y=focus.y;
 for(const side of [-1,1]){
  const lift=side*(13+22*(1-u));
  brush(g,p,a*.85,8+5*u,tip,point(tip.x+d*27,tip.y+lift),point(x-31*d,y+lift),focus,8);
 }
 for(let j=0;j<3;j++){
  const f=(u*1.55+j/3)%1,theta=u*5+j*2.094;
  const dx=63*Math.cos(theta),dy=46*Math.sin(theta);
  brush(g,p,a*(.46+f*.43),4,point(x+dx,y+dy),point(x+dx-dy*.62,y+dy+dx*.62),
    point(x-dy*.6,y+dx*.6),focus,7);
 }
 const r=18+u*11;
 g.fillStyle(p.body,a*.13).fillCircle(x,y,r)
  .fillStyle(p.edge,a*.29).fillCircle(x,y,r*.55)
  .fillStyle(p.edge,a*.82).fillCircle(x,y,r*.21);
}

function prepare(scene:Phaser.Scene,g:Pen,floor:Pen,b:Actor,p:Dye,intensity:number){
 const act=b.action;
 if(!act)return;
 const d=act.dir,tip=weapon(scene,b,d);
 if(act.phase==='startup'){
  const u=unit(act.elapsed/Math.max(.01,act.startup)),q=Math.sqrt(u);
  const r=(b.phase===2?78:65)*(.55+.45*q),alpha=intensity*unit(u*6)*(.68+.32*q);
  const focus=point(b.x+d*(90+14*q),b.y-b.z-(act.kind==='charge'?68:110)-8*Math.sin(5*u));
  if(p.seal||p.night){
   brush(g,p,alpha,6,tip,point(tip.x+d*28,tip.y+14),point(focus.x-31*d,focus.y-12),focus,7);
  }else channel(g,p,tip,focus,d,u,alpha);
  gather(g,b.definitionId,p,focus.x,focus.y,d,q,r,alpha);
  // The final, short spark in enemyBodyTell remains the parry cue.
  for(let n=0;n<(b.phase===2?8:5);n++){
   const f=(u*1.45+n*.26)%1,angle=n*2.4+u*d;
   const dx=Math.cos(angle)*(1-f),dy=Math.sin(angle)*(1-f);
   g.lineStyle(1.8,p.edge,.74*alpha).lineBetween(tip.x+dx*86,tip.y+dy*63,tip.x+dx*61,tip.y+dy*45);
  }
 }else if(act.phase==='active'&&act.kind==='charge'){
  // Trailing dust follows the actual body, even when a charge hits a wall.
  const u=unit((act.elapsed-act.startup)/Math.max(.01,act.active));
  const a=intensity*Math.min(1,(1-u)*5),x=b.x,y=b.y-b.z;
  for(let i=-1;i<=1;i++){
   const h=y-64+28*i;
   brush(g,p,a*.81,6+i,point(x-d*(147-i*29),h+i*14),point(x-d*79,h+11*i),
    point(x-d*42,h+3),point(x-d*10,h),7);
  }
  spray(floor,p,a,x-54*d,b.y,-d,u,100,9);
  const nose=point(x+67*d,y-58);
  // Plough on the leading shoulder, dust on the trailing foot.
  brush(g,p,a,17,point(x-d*29,y-131),point(x+d*119,y-128),
    point(x+d*137,y-13),point(x+d*24,y+6),14);
  gather(g,b.definitionId,p,nose.x,nose.y,d,u,55,a);
  spray(g,p,a,nose.x,y-12,-d,(u*2)%1,79,7);
 }
}

// Every blade is rooted at the attacker's committed source. Shape and
// direction come from the live graph gesture, not the current target.
function sweep(g:Pen,s:Accent,p:Dye,u:number,a:number){
 const {pose,role,x,y,dir:d}=s,R=s.reach;
 const hard=pose==='overhead',lift=pose==='lift',back=pose==='return';
 const f=1-(1-unit(u*1.56))**3;
 const lash=(offset:number,w:number,ink=p,flip=false)=>{
  const sign=flip?-1:1;
  const ax=x+d*16,ay=y-76+offset;
  if(pose==='lunge'||pose==='brace'){
   brush(g,ink,a,w,point(ax-d*42,ay+8),point(ax+d*27,ay-6),point(ax+d*R*.57,ay),point(x+d*R*(.56+.44*f),ay-8));
  }else if(hard||lift){
   const angle=lift?-1:1;
   brush(g,ink,a,w,point(ax-22*d,ay-angle*108),point(ax+R*d*.58,ay-angle*124),
    point(x+R*d,ay-angle*20),point(x+d*R*(.78+.18*f),ay+angle*(12+61*f)));
  }else{
   const tilt=(back?-1:1)*sign;
   brush(g,ink,a,w,point(ax-d*30,ay-tilt*39),point(ax+d*R*.44,ay-tilt*111),
    point(x+d*R*1.14,ay-tilt*13),point(x+d*R*(1-.56*f),ay+tilt*(20+33*f)),13);
  }
 };
 if(p.night){
  const army=p.night.army;
  lash(0,hard?21:15);
  if(army===0||army===1)for(const j of [-1,1])lash(j*(army?11:16),army?3:6);
  if(army===2||army===5)lash(army===2?8:-11,7,p,true);
  nightDebris(g,p,x+d*R*.71,y-73,d,u,R*.58,a);
 }else if(role==='sunbeast'||role==='vault-beast'){
  for(let j=-1;j<=1;j++)lash(j*20,8-j);
  if(role==='vault-beast')chain(g,p,a*.72,point(x-d*52,y-124),point(x+d*R*.63,y-34),24*(1-f));
 }else{
  lash(0,hard?21:16);
  if(role==='ringless')lash(7,9,inverse,true);
  if(role==='bellsaint')for(const n of [1,2])lash(-n*11,3.5);
  if(role==='vault-castellan')chain(g,p,a,point(x+18*d,y-90),point(x+d*R*(.64+.24*f),y-32),-54*f);
  if(role==='vault-choirmaster'||role==='tidalwidow'){
   const q=x+d*R*.76;
   for(const j of [-1,1])brush(g,p,a*.84,8,point(q,y-47),point(q+d*65,y-70),point(q-d*20,y-142+j*31),point(q-d*8,y-90));
  }
  if(role==='frostking'||role==='rootwarden'){
   for(let j=0;j<3;j++){
    const px=x+d*R*(.4+.2*j),h=(35+j*11)*Math.sin(.54+f*1.72);
    if(role==='rootwarden')briar(g,p,a,px,y,d,h);
    else shard(g,p,a,px,y-28-j*7,d*h,-h*.83,9);
   }
  }
 }
}

function rupture(g:Pen,floor:Pen,s:Accent,p:Dye,u:number,a:number){
 const {x,y}=s.land,spread=1-(1-u)**3;
 if(p.night){
  eruption(g,floor,p,x,y,s.reach,u,a);
  return;
 }
 if(s.role==='bellsaint'||s.role==='vault-choirmaster'){
  // The casting form and the distant echo are two distinct endpoints.
  // A falling stroke is vertical at the locked spot, without crossing
  // playable floor between the boss and the impact.
  gather(g,s.role,p,s.x+s.dir*94,s.y-93,s.dir,u,56+u*27,a);
  for(const side of [-1,1]){
   const w=(1-u)*56*side;
   brush(g,p,a,13,point(x+w,y-186),point(x-w*.3,y-119),point(x+w*.87,y-34),point(x,y),12);
   brush(floor,p,a,10,point(x-105*spread,y),point(x-56*spread,y+side*42),
     point(x+55*spread,y+side*42),point(x+105*spread,y));
  }
 }
 for(let i=-2;i<=2;i++){
  const sign=i===0?s.dir:Math.sign(i),h=(109-25*Math.abs(i))*(.28+.72*Math.sin(Math.PI*unit(u*1.4+.13)));
  const px=x+i*s.reach*.37*spread,py=y+5*Math.cos(i*4.3);
  if(s.role==='rootwarden')briar(g,p,a,px,py,sign,h);
  else if(s.role==='tidalwidow'||s.role==='vault-choirmaster')
   brush(g,p,a,11,point(px,py),point(px-sign*14,py-h*.71),point(px+sign*35,py-h),point(px+30*sign,py-h*.57));
  else shard(g,p,a,px,py,sign*h*.37,-h,12);
  brush(floor,p,a,3,point(x,y),point(px-10,py+9),point(px,py-4),point(x+i*s.reach*.45*spread,py+11),5);
 }
 spray(g,p,a,x,y,0,u,132,12);
}

/** The body height and range are the beam's committed line. Secondary
 * cuts peel away from that line rather than drawing extra warning lanes. */
function beam(g:Pen,floor:Pen,s:Accent,p:Dye,u:number,a:number){
 const {reach,dir:d,x,role}=s,y=s.y-72;
 const ice=role==='frostking'||p.night?.army===3,fire=role==='sunbeast'||p.night?.army===4;
 if(!ice&&!fire){
  ribbonBeam(g,floor,p,x,y,d,reach,u,a);
  gather(g,role,p,x+67*d,y,d,u,47-22*u,a);
  return;
 }
 const f=1-(1-u)**3;
 const at=(t:number,h:number)=>point(x+d*t*reach,y+h);
 const h=(fire?36:ice?24:18)*(1-u*.58);
 for(const sign of [-1,1]){
  const tint=sign<0||fire?p:inverse;
  brush(g,tint,a,h*.63,at(.03,0),at(.25,sign*h*1.35),at(.73,-sign*h*1.02),at(1,0),16);
  brush(g,tint,a*.85,7,at(.04,0),at(.21,sign*h*2),at(.44,sign*h*(1-f)),at(.66+f*.31,0),13);
  brush(floor,p,a*.46,12,at(.05,72),at(.3,76+sign*17),at(.65,66+sign*16),at(.99,72));
 }
 brush(g,{shade:p.body,body:p.edge,edge:0xfffced},a,8,at(.04,-1),at(.38,2),at(.62,-2),at(1,0),10);
 for(let i=0;i<11;i++){
  const side=Math.cos(i*17.31)<0?-1:1,atX=.10+i*.072+.041*Math.sin(i*7.94),speed=.03+(i*13%7)*.017;
  const base=x+d*(atX+f*speed)*reach;
  const extent=(.64+.41*Math.sin(i*4))*h;
  if(ice){
   shard(g,p,a,base,y+side*extent*.5,d*extent*(1.54+Math.sin(i*13.2)),side*extent*1.31,extent*.28);
   shard(g,p,a*.88,base+26*d,y+side*extent,-d*11,side*extent*.77,4);
  }else if(fire){
   const py=y+Math.sin(i*3)*8;
   brush(g,p,a,9,point(base-16*d,py),point(base+27*d,py-side*extent*.3),
    point(base+17*d,py+side*extent),point(base+70*d,py+side*extent*1.13),7);
  }
 }
 gather(g,role,p,x+85*d,y,d,u,60-22*u,a);
 spray(g,p,a,x+68*d,y,d,u,132,14);
}

function release(g:Pen,floor:Pen,s:Accent,u:number,intensity:number){
 const {x,y,role,kind,dir,tip}=s;
 const p=bossDyes[role],a=intensity*(1-u*u);
 if(p.night&&(p.night.rank===7||s.officer)){marshalRelease(g,floor,s,p.night.army,u,a);return;}
 if(kind==='phase'||kind==='break'){
  const broken=kind==='break',color=broken?jade:p;
  const f=broken?1-(1-u)**3:Math.sin(u*Math.PI);
  if(!broken)for(const side of [-1,1]){
   const h=65+f*109;
   gather(floor,role,p,x+side*92*f,y-h,side,u,70*f,a*f);
   brush(floor,p,a*f,11,point(x,y+8),point(x+side*139,y+24),point(x+side*143,y-h),point(x+side*86*f,y-h-34));
  }
  for(let i=0;i<11;i++){
   const t=i*2.4,dx=Math.cos(t),dy=Math.sin(t);
   const px=x+dx*(42+87*f),py=y-76+dy*(61+42*f)+(broken?u*u*120:0);
   shard(g,color,a*(broken?1:f),px,py,dx*19,dy*23-12,4+i%5);
  }
 }else if(kind==='melee'||kind==='combo')sweep(g,s,p,u,a);
 else if(kind==='slam')rupture(g,floor,s,p,u,a);
 else if(kind==='beam')beam(g,floor,s,p,u,a);
 else if(kind==='vault-bells'||kind==='vault-gate'){
  for(const sign of [-1,1]){
   const high=point(s.land.x+sign*(98-86*u),s.land.y-156);
   if(kind==='vault-gate')chain(g,p,a,high,s.land,17);
   else brush(g,p,a,11,high,point(high.x+31*sign,high.y+145),point(s.land.x-sign*25,s.land.y-55),s.land);
  }
  spray(g,p,a,s.land.x,s.land.y,0,u,108,11);
 }else{
  // An emitted projectile, nova, or ritual owns its own subsequent
  // footprint. Accent the launch, never paint a second destructive front.
  gather(g,role,p,tip.x,tip.y,dir,u,50+39*u,a);
  spray(g,p,a,tip.x,tip.y,dir,u,s.second?104:79,9);
 }
}

function flightAndRites(g:Pen,floor:Pen,b:Actor,p:Dye,frame:CombatSnapshot,a:number){
 for(const shot of frame.projectiles){
  if(shot.owner!==b.uid)continue;
  const angle=shot.rotation??Math.atan2(shot.vy,shot.vx),c=Math.cos(angle),s=Math.sin(angle);
  const x=shot.x,y=shot.y-shot.z,r=Math.min(92,Math.hypot(shot.vx,shot.vy)*(shot.duration-shot.life));
  const offset=(u:number,v:number)=>point(x-c*r*u-s*v,y-s*r*u+c*v);
  if(r>4)brush(g,p,a*.91,7,offset(1,-8),offset(.62,11),offset(.34,-6),offset(0,0),8);
 }
 // Only dress an actually released hazard. Do not put projected art on
 // safe marks, on a bell's quiet interval, or across a crown gap.
 for(const z of frame.zones){
  if(z.owner!==b.uid||z.safe||z.life<=0)continue;
  if(p.night&&z.kind.startsWith('ritual-'))continue;
  if(z.kind==='graph-crack'){
   const base=z.active?1:unit(1-z.delay/.60);
   const amp=z.active?1-unit(z.progress):base*.4;
   const {x,y}=z;
   if(p.night){
    if(z.active)eruption(g,floor,p,x,y,z.radius,unit(z.progress),a*(1-z.progress*z.progress));
    else{
     for(let i=0;i<4;i++){
      const n=Math.sin(i*17.1+x),f=(base*1.47+i*.257)%1;
      const px=x+z.radius*n*.48,py=y-38*f*base;
      g.lineStyle(1.7,p.edge,a*base*(1-f)).lineBetween(px,py,px+n*2,py-6);
     }
    }
    continue;
   }
   // The floor roots converge inward before the spike, then unfurl from
   // the very same mark. The whole crest stays inside its original span.
   for(const side of [-1,1]){
    const dx=side*z.radius;
    brush(floor,p,a*(.44+.49*base),6+8*amp,point(x+dx*.93,y+9),point(x+dx*.48,y+32),
      point(x+dx*.21,y-24),point(x,y),9);
    briar(g,p,a*(.50+.49*base),x+side*21,y,side,14+amp*133);
    if(z.active){
     const h=154*amp;
     brush(g,p,a,23*amp,point(x+side*9,y+8),point(x+dx*.46,y-h*.24),
       point(x-dx*.19,y-h*.65),point(x+dx*.24,y-h),12);
     shard(g,p,a,x+side*8,y-h*.62,dx*.28,-h*.35,10*amp);
    }
   }
   if(z.active)spray(g,p,a,x,y,0,unit(z.progress),116,11);
   continue;
  }
  if(!z.active)continue;
  if(z.kind==='ring'||z.kind==='ritual-ring'){
   const rx=z.radius*(z.kind==='ring'?z.progress:1),ry=z.kind==='ring'?rx/GROUND_DEPTH_SCALE:z.depth;
   if(rx<20)continue;
   for(let i=0;i<12;i++){
    const theta=tau*i/12,dx=Math.cos(theta),dy=Math.sin(theta);
    const x=z.x+dx*rx,y=z.y+dy*ry;
    if(b.definitionId==='rootwarden')briar(floor,p,a*.86,x,y,dx,32);
    else shard(floor,p,a*.78,x,y,dx*12,-13+dy*7,4);
   }
  }else if(z.kind==='ritual-circle'){
   if(z.tideCue==='surge')continue;
   const u=unit(z.progress);
   gather(floor,b.definitionId,p,z.x,z.y-26,z.dir,u,27+19*u,a*(1-u*u));
  }
 }
}

export class BossArts{
 private readonly accents:Accent[]=[];
 clear(){this.accents.length=0;}
 consume(scene:Phaser.Scene,e:CombatEvent,b:Actor,frame:CombatSnapshot){
  const role=b.definitionId;
  if(!bossDyes[role]||b.dead)return;
  const breaking=e.type==='action'&&e.phase==='opening'&&e.kind==='ritual';
  if(e.type!=='phase'&&!breaking&&!(e.type==='action'&&e.phase==='strike'))return;
  if(e.moveId==='watch-line'||e.moveId==='vault-quake'||e.moveId==='herl-sunder'){
   if(!breaking)return; // already carried by the committed floor mark
  }
  const tracking=e.kind==='slam'&&frame.zones.some(z=>z.owner===b.uid&&z.kind==='graph-crack'&&z.sourceMove===e.moveId);
  // Tracked cracks have their own committed centres and hit clocks.
  // A slam at the player position here would preview a fictitious hit.
  const kind=breaking?'break':e.type==='phase'?'phase':e.kind==='ritual'||tracking?e.moveId!:e.kind!;
  if(kind==='phase'||breaking)for(let i=this.accents.length-1;i>=0;i--){
   if(this.accents[i].boss===b.uid)this.accents.splice(i,1);
  }
  const act=b.action,dir=e.dir??act?.dir??b.dir;
  const zone:ZoneViewState|undefined=frame.zones.find(z=>z.owner===b.uid&&z.sourceMove===e.moveId&&z.kind==='tell-'+e.kind);
  const fixed=kind==='beam'||kind==='ring';
  const x=fixed&&zone?zone.x:e.x??b.x,y=fixed&&zone?zone.y:e.y??b.y;
  const rig=actorGeometry(scene,b.uid),officer=paintedOfficer(rig);
  const grip=rig?.inkSockets??rig;
  const anchor=(officer&&(e.kind==='ritual'||e.kind==='beam'||e.kind==='bolt')?grip?.emit:grip?.tip)
    ??point(b.x+dir*58,b.y-b.z-96);
  const tip=officer||bossDyes[role].night?.rank===7?anchor:point(x+dir*Math.max(72,(anchor.x-x)*dir),anchor.y);
  const reach=kind==='slam'?zone?.radius:zone?.width;
  if(this.accents.length>=8)this.accents.shift();
  this.accents.push({boss:b.uid,role,kind,officer,dir,x,y,pose:act?.graphPose,second:b.phase===2,time:frame.time,
   life:kind==='phase'?Math.min(1.2,e.duration??.94):breaking?.43:kind==='slam'?.36:.24,
   tip:point(tip.x,tip.y),land:point(e.targetX??x,e.targetY??y),reach:reach??Math.max(62,Math.abs((e.targetX??x)-x))});
 }
 draw(scene:Phaser.Scene,g:Pen,floor:Pen,frame:CombatSnapshot,intensity:number){
  for(const b of frame.enemies){
   const p=b.boss&&!b.dead&&bossDyes[b.definitionId];
   if(!p)continue;
   const rig=p.night&&actorGeometry(scene,b.uid);
   if(p.night?.rank===7){
    marshalGather(g,floor,p.night.army,b,rig,frame,intensity);
    continue;
   }
   if(p.night&&rig&&paintedOfficer(rig))officerGather(g,floor,b,rig,p.night.army,p.night.rank,intensity);
   else prepare(scene,g,floor,b,p,intensity);
   flightAndRites(g,floor,b,p,frame,intensity);
  }
  for(let i=this.accents.length-1;i>=0;i--){
   const s=this.accents[i],u=(frame.time-s.time)/s.life;
   if(u<0||u>=1||!frame.enemies.some(b=>b.uid===s.boss&&!b.dead)){this.accents.splice(i,1);continue;}
   release(g,floor,s,u,intensity);
  }
 }
}
