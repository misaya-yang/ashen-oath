import type {ActorViewState,ProjectileViewState,CombatSnapshot,VisualSettings,ZoneViewState,CombatEvent} from '../../shared/types';
import {bossDyes,briar,brush,chain,point,shard,spray,unit,type Dye,type Pen,type Point} from './BossBrush';
import type {ActorGeometry} from '../animation/ActorView';
export type LiveStroke='edge'|'talon'|'pike'|'rush'|'fire'|'ice'|'volta'|'chant'|'impact'|'bolt'|'briar'|'brine'|'chain';
const steel={shade:0x302b39,body:0xa98d70,edge:0xffefc8},frost={shade:0x1c485b,body:0x61abc1,edge:0xdfedf1},
 flame={shade:0x6e302b,body:0xe67c34,edge:0xffe4a2},spark={shade:0x4a3e66,body:0x9281bb,edge:0xe9e4ff},
 bone={shade:0x493335,body:0xcc9a77,edge:0xffe5b8},spirit={shade:0x263c4c,body:0x69aaa9,edge:0xe2e3c2};
export function hostileFamily(id:string,kind:string,role:string,element=''):LiveStroke{
 const k=id+' '+element;
 // Physical contact remains a cut/thrust even when specialised gear shares a caster's name.
 const spell=!['melee','combo','charge'].includes(kind);
 if(spell&&/rootwarden|spike_eruption|root_rite|briar|thorn|远根|盘根|根棘|荆棘|根刺|借寿/i.test(k))return 'briar';
 if(spell&&/潮|汐|海涌|tidal|brine|潮涌|tide/i.test(k)&&!(/叉|spear|harpoon/i.test(k)))return 'brine';
 if(/chain|shackle|锁链|铁链|链锤|镣/i.test(k)&&!/spark.chain/i.test(k))return 'chain';
 if(/lightning|thunder|volt|雷/i.test(k))return 'volta';
 if(/frost|ice|snow|rime|winter|寒|冰/i.test(k))return 'ice';
 if(/sunbeast|flame|fire|cinder_martyr|bombard|ember|hearth|火|焚|炎/i.test(k)&&kind!=='melee')return 'fire';
 if(kind==='ritual'||kind==='summon'||kind==='beam')return 'chant';
 if(kind==='charge')return 'rush';
 if(/hound|glider|beast|bite|claw|爪|扑|撕|犬/i.test(k))return 'talon';
 if(/lunge|thrust|spear|harpoon|枪|刺|叉/i.test(k))return 'pike';
 if(kind==='bolt')return 'bolt';
 if(kind==='slam'||kind==='ring'||kind==='nova')return 'impact';
 if(role==='caster')return 'chant';
 return 'edge';
}
const screen=(x:number,y:number,d:number,u:number,v:number):Point=>point(x+d*u,y+v);
const dyeFor=(k:LiveStroke,id:string):Dye=>bossDyes[id]??(k==='ice'?frost:k==='brine'?spirit:k==='briar'?bone:k==='fire'?flame:k==='volta'?spark:k==='chant'?spirit:k==='talon'||k==='rush'?bone:steel);
export function strokeFamily(a:ActorViewState):LiveStroke{
 const m=a.action!;return hostileFamily(a.definitionId+' '+m.id+' '+m.name,m.kind,a.enemyRole??'melee');
}
function plume(g:Pen,x:number,y:number,dx:number,dy:number,size:number,p:Dye,u:number,alpha:number,rich:boolean){
 // Tip-rooted cubic tongues fold and thin on a real release clock; no filled circles or flame boxes.
 const len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len;
 const at=(along:number,side:number)=>point(x+size*(ux*along-uy*side),y+size*(uy*along+ux*side));
 for(let i=0;i<(rich?3:1);i++){
   const s=i===0?0:i===1?-.25:.27,w=Math.sin((u*1.7+i*.41)*6.28)*.17;
   brush(g,p,alpha*(1-i*.16),size*(i===0?.17:.10),at(-.36,s),at(.14,s+.27+w),at(.49,s-.24-w),at(1-i*.21,s+.26+w),rich?8:5);
 }
}
function branch(g:Pen,x:number,y:number,dx:number,dy:number,p:Dye,u:number,a:number,n:number){
 const length=Math.hypot(dx,dy)||1,nx=-dy/length,ny=dx/length;
 let X=x,Y=y;for(let i=1;i<=n;i++){const f=i/n,s=f<1?Math.sin(i*5.7+Math.floor(u*7)*1.2)*length*.13:0,
 xx=x+f*dx+s*nx,yy=y+f*dy+s*ny;
 g.lineStyle(3.1,p.body,a*.69).lineBetween(X,Y,xx,yy).lineStyle(1,p.edge,.93*a).lineBetween(X,Y,xx,yy);
 if(i===2||i===n-2)g.lineStyle(1.5,p.edge,.6*a).lineBetween(xx,yy,xx+dx*.13+nx*length*.19,yy+dy*.13+ny*length*.19);X=xx;Y=yy;}
}
/** A real foe's attack clock and attachment. Never reads/writes simulation HP or invents ground damage. */
export function hostileRelease(g:Pen,floor:Pen,a:ActorViewState,rig:Readonly<ActorGeometry>|undefined,frame:CombatSnapshot,settings:VisualSettings){
 const m=a.action;if(!m||a.dead||a.stagger>0||!rig||m.phase==='startup')return;
 const rich=settings.effects&&!settings.reducedFlash,kind=strokeFamily(a),p=dyeFor(kind,a.definitionId),d=m.dir;
 const active=m.phase==='active',tail=unit((m.elapsed-m.startup-m.active)/.14);
 if(!active&&(m.phase!=='recovery'||tail>=1))return;
 const period=m.repeatInterval??m.active,t=Math.max(0,m.elapsed-m.startup);
 const u=active?unit((m.repeatInterval?t%Math.max(period,.015):t)/Math.max(.017,period)):.89+tail*.11;
 const alpha=(active?.82-.26*u:.39*(1-tail))*(settings.reducedFlash?.68:1);
 const sk=rig.inkSockets??rig, x=sk.tip.x,y=sk.tip.y,h=sk.hand;
 // The source rig is the painted character, not its often much smaller collision
 // hull. Officers get a recognisable silhouette at the ordinary full-screen zoom.
 const size=a.boss?Math.max(1.3,Math.min(2.3,(rig.bodyHeight??115)/66)):Math.min(1.43,Math.max(.68,a.scale)), at=(X:number,Y:number)=>screen(x,y,d,X*size,Y*size);
 if(kind==='briar'){briar(g,p,alpha,x,y,d,(15+18*Math.sin(Math.PI*u))*size);}
 else if(kind==='brine'){
  brush(g,p,alpha,4,at(-16,5),at(-3,-4),at(22,-27),at(9,-22),7);
  if(rich)spray(g,p,alpha*.6,x,y-4,d,u,18,3);
 }else if(kind==='chain'){
  // A short linked span droops from the actual wrist to the painted tip.
  chain(g,p,alpha,h,point(x,y),3+6*Math.sin(Math.PI*u));
  shard(g,p,alpha,x,y,d*8,-4,3);
 }else if(kind==='edge'||kind==='talon'||kind==='pike'){
  // Keep the live end at the painted socket. Alternating cuts peel
  // different ways; a stab stays on the actual haft, not a fixed ray.
  const turn=m.repeatInterval&&Math.floor(t/m.repeatInterval)%2?-1:1;
  const sweep=Math.sin(Math.PI*u);
  if(kind==='pike'){
   const len=Math.max(1,Math.hypot(x-h.x,y-h.y)),reach=(7+sweep*15)*size/len;
   const tip=point(x+(x-h.x)*reach,y+(y-h.y)*reach);
   brush(g,p,alpha,3.8+sweep*2,point(h.x,h.y),at(-20,4),point(x,y),tip,6);
   if(rich&&active)shard(g,p,alpha*.84,x,y,tip.x-x,tip.y-y,3.5);
  }else{
   const count=kind==='talon'?(rich?3:2):1;
   for(let i=0;i<count;i++){
    const rise=turn*(kind==='talon'?27+11*sweep:42+16*sweep),offset=(i-(count-1)*.5)*7;
    const origin=at(-38-18*sweep+i*4,-rise+offset),shoulder=at(-16,-rise*1.12+offset);
    const width=(kind==='talon'?2.5:5.2)*(1+.55*sweep);
    brush(g,p,alpha*(1-.12*i),width,origin,shoulder,at(7,-rise*.42+offset),at(0,offset),rich?9:6);
    if(settings.effects&&kind==='edge'&&active)
     brush(g,p,alpha*.64,2,at(-31,-rise*1.18),shoulder,at(14,-rise*.48),at(4,-rise*.15),6);
   }
  }
 }else if(kind==='fire')plume(g,x,y,d*.5,-1,24*size,p,u,alpha,rich);
 else if(kind==='ice'){
   const melee=m.kind==='melee'||m.kind==='combo'||m.kind==='charge';
   if(melee){const w=Math.min(10,3.5*size),lift=Math.sin(Math.PI*u);
    // A cutting ice blade extends from the actual haft; a faceted hook and
    // two broken slivers follow it, rather than hovering over the knight.
    brush(g,p,alpha,w,h,at(-19,-22-14*lift),at(1,-21+8*u),at(8+u*8,0),rich?8:5);
    shard(g,p,alpha,x,y,d*24*size,-(3+8*lift)*size,w);
   }else for(let i=0;i<(rich?3:2);i++)shard(g,p,alpha,x-d*i*4,y+i*2,d*(16+i*5)*size,(-18+i*15)*size,Math.max(2.5,2.4*size));
 }
 else if(kind==='volta')branch(g,h.x,h.y,x-h.x+d*13,y-h.y-6,p,u,alpha,rich?6:4);
 else if(kind==='rush'){
   const cut=rig.footY;brush(floor,p,alpha*.71,3,screen(a.x,cut,d,-49,3),screen(a.x,cut,d,-28,-6),screen(a.x,cut,d,-10,3),screen(a.x,cut,d,0,0),5);
   if(rich)spray(floor,p,alpha*.61,a.x-d*10,cut,-d,u,27,3);
 }else if(kind==='impact'){
   const z=frame.zones.find(z=>z.owner===a.uid&&z.sourceMove===m.id&&z.active);
   if(z){const w=Math.min(36,z.radius*.3)*(1+u*.5);
    for(const side of [-1,1])brush(floor,p,alpha,3,point(z.x,z.y-1),point(z.x+side*w*.32,z.y-8),point(z.x+side*w*.73,z.y+6),point(z.x+side*w,z.y-1),5);}
 }else if(kind==='chant'){
   const s=15*size;
   for(const side of [-1,1])brush(g,p,alpha,2.5,point(h.x,h.y),at(-s*.5,-side*s),at(side*s*.3,-s),at(side*s*.8,-s*1.45),5);
 }else{ // Bow string springs back between hand and grip, rather than firing an imaginary preview arrow.
   const q=Math.sin(Math.PI*u);g.lineStyle(1.3,p.edge,.78*alpha).lineBetween(h.x,h.y,x-d*q*6,y).lineBetween(x-d*q*6,y,h.x+d*8,h.y+7);
 }
}
export function hostileProjectile(g:Pen,b:ProjectileViewState,owner:ActorViewState|undefined,time:number,settings:VisualSettings){
 if(b.team!=='enemy'||b.life<=0)return false;
 const x=b.x,y=b.y-b.z,v=Math.hypot(b.vx,b.vy-(b.warningVelocityZ??0))||1,
 dx=b.vx/v,dy=(b.vy-(b.warningVelocityZ??0))/v,rich=settings.effects&&!settings.reducedFlash;
 const name=(owner?.definitionId??b.owner)+' '+(b.sourceMove??b.kind),k=hostileFamily(name,'bolt',owner?.enemyRole??'',b.element),p=dyeFor(k,owner?.definitionId??''),
 a=settings.reducedFlash?.77:.94,u=(time*4+(b.id%19)/19)%1;
 // Sprite stays centred on physics. Only the animated wake extends rearward.
 if(k==='brine'){
  const n=rich?2:1;for(let i=0;i<n;i++){const r=(i?-1:1)*3;
   brush(g,p,a,3.2,point(x-dx*21-dy*r,y-dy*21+dx*r),point(x-dx*15+dy*3,y-dy*15-dx*3),point(x-dx*4-dy*5,y-dy*4+dx*5),point(x+dx*4,y+dy*4),5);}
 }else if(k==='briar'){briar(g,p,a,x,y,dx<0?-1:1,9);shard(g,p,a,x-dx*14,y-dy*14,dx*21,dy*21,3);}
 else if(k==='chain'){chain(g,p,a,point(x-dx*22,y-dy*22),point(x,y),3);shard(g,p,a,x,y,dx*8,dy*8,3.1);}
 else if(k==='fire'){plume(g,x,y,-dx,-dy,rich?28:23,p,u,a,rich);shard(g,p,a,x-dx*5,y-dy*5,dx*9,dy*9,4);}
 else if(k==='ice'){shard(g,p,a,x-dx*13,y-dy*13,dx*23,dy*23,4.6);if(rich)shard(g,p,.56,x-dx*9,y-dy*9,-dx*9-dy*4,-dy*9+dx*4,2.6);}
 else if(k==='volta'){branch(g,x-dx*23,y-dy*23,dx*25,dy*25,p,u,a,5);}
 else{
  // Feather and two facets follow actual projected flight (including dives).
  const side=(s:number,n:number)=>point(x+dx*s-dy*n,y+dy*s+dx*n);
  const tail=side(-19,0),nose=side(5,0);g.lineStyle(3.3,p.shade,a).lineBetween(tail.x,tail.y,nose.x,nose.y);
  g.lineStyle(1.45,p.edge,a).lineBetween(tail.x,tail.y,nose.x,nose.y);
  for(const s of [-1,1]){const t=side(-18,3.5*s),j=side(-12,0);g.lineStyle(2,p.body,a).lineBetween(t.x,t.y,j.x,j.y);}
  shard(g,p,a,x-dx*2,y-dy*2,dx*8,dy*8,2.6);
 }
 return true;
}


export interface HostileContact {x:number;y:number;dir:number;time:number;family:LiveStroke;dye:Dye;blocked:boolean}
/** The discharge and the contact are independent. A dodge or an empty swing never fabricates a hit. */
export function hostileContact(e:CombatEvent,frame:CombatSnapshot|undefined):HostileContact|undefined{
 if(!frame||!e.actorId||e.actorId==='player'||e.targetId!=='player'||e.type!=='hit'||!Number.isFinite(e.x)||!Number.isFinite(e.y))return;
 const foe=frame.enemies.find(v=>v.uid===e.actorId);
 if(!foe)return;
 const m=foe.action,matching=m&&e.moveId===m.id,kind=hostileFamily(foe.definitionId+' '+(e.moveId??'')+(matching?' '+m.name:''),matching?m.kind:e.kind??'',foe.enemyRole??'melee',e.element);
 const blocked=e.data?.blocked===true||e.data?.impact==='guard';
 if(!blocked&&!(e.amount&&e.amount>0))return;
 return {x:e.x!,y:e.y!-(e.z??0),dir:e.dir??foe.dir,time:e.time,family:kind,dye:blocked?steel:dyeFor(kind,foe.definitionId),blocked};
}
export function drawHostileContact(ink:Pen,m:HostileContact,now:number,settings:VisualSettings){
 const age=now-m.time,life=m.blocked?.115:.17;
 if(age<-.0001||age>=life)return false;
 const u=unit(age/life),fade=(1-u)*(settings.reducedFlash?.58:.87),n=settings.effects&&!settings.reducedFlash?4:2,p=m.dye,d=m.dir,x=m.x,y=m.y;
 if(m.blocked){spray(ink,p,fade,x,y,-d,u,19,n);return true;}
 if(m.family==='fire')plume(ink,x,y,d*.24,-1,15*(.75+.5*u),p,u,fade,n>2);
 else if(m.family==='volta')branch(ink,x-d*6,y+1,d*(16+9*u),-7,p,u,fade,n);
 else if(m.family==='ice'){for(let i=0;i<n;i++){const k=(i+.5)/n;shard(ink,p,fade,x+d*k*8*u,y-k*13*u,d*(11-6*k),-5-10*k,1.8);}}
 else if(m.family==='brine'||m.family==='briar'||m.family==='impact'||m.family==='rush')spray(ink,p,fade,x,y,d,u,23,n);
 else {const a=(X:number,Y:number)=>point(x+d*X,y+Y);brush(ink,p,fade,2.6,a(-4,3),a(0,-2),a(9+u*4,-5),a(17+9*u,-11),5);if(n>2)spray(ink,p,fade*.72,x,y,d,u,16,3);}
 return true;
}

/** Non-warning ornament only on a real, currently live damaging footprint. The warning pass still
 * owns the exact collision contour / refuge holes. Nothing is painted outside the playable band. */
export function hostileGround(ink:Pen,floor:Pen,z:ZoneViewState,foe:ActorViewState|undefined,settings:VisualSettings){
 if(!foe||z.team!=='enemy'||z.safe||!z.active||z.life<=0||z.warningContact==='none')return;
 const raw=z.kind,source=z.sourceMove??'',travel=raw==='ring';
 if(!travel&&!['tell-slam','ritual-pulse','graph-crack','slam','eruption','burst'].includes(raw)&&!z.detonation)return;
 const kind=hostileFamily(foe.definitionId+' '+source,travel?'ring':'slam',foe.enemyRole??'melee',z.element),p=dyeFor(kind,foe.definitionId),u=unit(z.progress),rich=settings.effects&&!settings.reducedFlash;
 const rx=travel?z.radius*u:(z.groundContactAxes?.x??z.radius)*.56,ry=travel?rx*.51:(z.groundContactAxes?.y??z.depth)*.50;
 if(rx<3||ry<2)return;
 const n=rich?5:3,alpha=(settings.reducedFlash?.58:.88)*(1-.52*u),seed=(z.id%13)*.47;
 // The centre of each live crack is a real combat source. Change its silhouette:
 // anchored bark with a split live core in front, chipped stone on the far bank.
 // No ring outline, and do not fill safe zones or redraw dormant warning cracks.
 if(foe.boss&&raw==='graph-crack'&&kind==='briar'){
  const scale=Math.max(.72,Math.min(1.38,rx/17)),growth=Math.sin(Math.PI*(.16+.83*u));
  const high=(26+29*growth)*scale,side=(z.id%2)?1:-1,x=z.x,y=z.y;
  brush(floor,p,alpha*.84,3.8,point(x-rx*.83,y+1),point(x-rx*.29,y-4),point(x+rx*.23,y+4),point(x+rx*.9,y-2),6);
  briar(ink,p,alpha,x-3*side,y,side,high);briar(ink,p,alpha*.83,x+rx*.49*side,y+1,-side,high*.57);
  // Unequal chips tumble away in the same terrain plane.
  if(rich)spray(floor,p,.61*alpha,x,y,side,u,rx+9,3);
  return;
 }
 for(let j=0;j<n;j++){
  const t=seed+j*2*Math.PI/n,cs=Math.cos(t),sn=Math.sin(t),x=z.x+rx*cs,y=z.y+ry*sn,d=cs<0?-1:1;
  const h=(foe.boss?(rich?33:25):(rich?15:11))*(.65+.35*Math.abs(Math.sin(t+u*2)));
  if(kind==='briar'){briar(ink,p,alpha,x,y,d,h);}
  else if(kind==='fire')plume(ink,x,y,d*.16,-1,h*1.25,p,u+j*.08,alpha,rich&&j===0);
  else if(kind==='ice')shard(ink,p,alpha,x,y,d*h*.45,-h*1.15,2.7);
  else if(kind==='volta')branch(ink,x,y,d*h,-h*.67,p,u,alpha,4);
  else if(kind==='brine'){brush(ink,p,alpha,2.4,point(x-d*9,y+1),point(x-d*4,y),point(x+d*6,y-h),point(x+d*3,y-h*.65),5);}
  else{shard(floor,p,alpha,x-d*3,y+1,d*h*.55,-h*.37,2.5);if(rich&&j%2===0)spray(floor,p,.5*alpha,x,y,d,u,13,2);}
 }
}
