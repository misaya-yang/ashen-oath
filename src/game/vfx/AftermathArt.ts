import type {GroundEtching,Rake} from './GroundEtching';
import type Phaser from 'phaser';
import type {ActorViewState as Actor,CombatEvent,CombatSnapshot,VisualSettings,ZoneViewState as Zone} from '../../shared/types';
import {actorGeometry} from '../animation/ActorView';
import motion from '../animation/motion-data.json';
import {veilLockLead} from '../ai/aftermathRites';
import {slamWarningAxes} from '../combat/groundGeometry';
import {briar,brush,chain,point,shard,spray,tau,unit,type Dye,type Pen,type Point} from './BossBrush';

const tones={
  aftermath_wick:{shade:0x4c1510,body:0xff5121,edge:0xffe085},
  aftermath_rope:{shade:0x361828,body:0xd17a2d,edge:0xffedae},
  aftermath_raft:{shade:0x112b42,body:0x33afb7,edge:0xd0feff},
  aftermath_beacon:{shade:0x26264e,body:0x6698f3,edge:0xe4faff},
  aftermath_ladle:{shade:0x481614,body:0xe34723,edge:0xffba54},
  aftermath_veil:{shade:0x28132d,body:0x9344ca,edge:0xffd4ff},
} satisfies Record<string,Dye>;
type Chief=keyof typeof tones;
const teal:Dye={shade:0x15322f,body:0x4af7bb,edge:0xf2ffbd};
const chief=(a:Actor):Chief|undefined=>a.boss&&Object.hasOwn(tones,a.definitionId)?a.definitionId as Chief:undefined;
const omens='vault:omens',invocations='vault:invocations',spirits='vault:apparitions',quake='vault:cast-and-quake';
type Paint=(key:string,cel:number,x:number,y:number,w:number,h:number,alpha:number,d?:number,depth?:number)=>void;

// A bronze casting head, with inset cheeks, a haft through the socket and
// heated cutting bevel. The bloom travels down the face to the actual foot.
function maul(g:Pen,p:Dye,x:number,y:number,d:number,a:number,size:number,carried=false){
  const s=size,bar=(dx:number,dy:number,X:number,Y:number,w:number,color:number)=>{
    g.lineStyle(w*s,color,a).lineBetween(x+d*dx*s,y+dy*s,x+d*X*s,y+Y*s);
  };
  if(!carried){
    bar(-65,-87,13,-12,10,p.shade);bar(-65,-90,13,-15,3,p.body);
    for(let i=0;i<3;i++)bar(-53+i*5,-68+i*5,-44+i*5,-78+i*5,2.4,p.edge);
  }
  g.fillStyle(p.body,a*.16).fillCircle(x,y-21*s,42*s);
  bar(-26,-21,26,-21,33,0x291722);bar(-21,-21,21,-21,24,0x924529);
  bar(-19,-24,19,-24,12,0x522029);
  bar(-19,-34,19,-34,2,0xd2a05c);
  for(const k of [-1,1]){
    bar(22*k,-41,24*k,-2,9,p.shade);bar(22*k,-39,24*k,-3,5,p.body);
    bar(23*k,-37,24*k,-4,1.4,p.edge);
    shard(g,p,a,x+d*14*k*s,y-32*s,d*7*k*s,-19*s,s*5);
    bar(17*k,-21,6*k,-29,2,p.edge);bar(17*k,-21,6*k,-13,2,p.edge);
  }
  bar(-27,-3,27,-3,4,p.body);bar(-26,-1,26,-1,1.5,p.edge);
  g.fillStyle(p.body,a).fillCircle(x,y-21*s,7*s).fillStyle(p.edge,a).fillCircle(x,y-21*s,3*s);
}

// Curved, cast-bronze segments share a shoulder, flare and lip. The clapper
// swings faster as the last note approaches, then stops with the combat clock.
function bell(g:Pen,x:number,y:number,t:number,q:number,a:number){
  const lip=y-13,bow=y-58,top=y-70,root=x+Math.sin(t*8+q*q*6)*13;
  g.lineStyle(4,0x462522,a).lineBetween(x,y-43,root,y-7);
  g.fillStyle(0xca883c,a).fillCircle(root,y-8,6).fillStyle(0xffe095,a).fillCircle(root-2,y-10,2);
  const alloy=[0x451d1b,0x85432b,0xd89442,0xf4be6e,0xb87537,0x874226,0x733024,0x431d1b,0xa46632];
  for(let i=0;i<alloy.length;i++){
    const u=2*i/alloy.length-1,v=u+2/alloy.length;
    g.fillStyle(alloy[i],a).beginPath().moveTo(x+u*8,top).lineTo(x+u*22,bow)
      .lineTo(x+u*27,lip-11).lineTo(x+u*36,lip).lineTo(x+v*36,lip)
      .lineTo(x+v*27,lip-11).lineTo(x+v*22,bow).lineTo(x+v*8,top).closePath().fillPath();
  }
  g.lineStyle(4,0xb46e37,a).strokeEllipse(x,top-4,14,13);
  for(const [Y,w] of [[bow,22],[bow+5,23],[lip-11,28],[lip,36]]){
    g.lineStyle(5,0x522921,a).lineBetween(x-w,Y,x+w,Y);
    g.lineStyle(1.6,0xffce81,a).lineBetween(x-w,Y-1,x+w,Y-1);
  }
  for(const k of [-1,1])shard(g,tones.aftermath_rope,a,x,lip-39,k*11,17,4);
}

function weapon(g:Pen,p:Dye,id:Chief,H:Point,T:Point,d:number,u:number,a:number){
  const x=T.x,y=T.y,r=16+u*17;
  switch(id){
    case 'aftermath_wick':
      for(let i=-1;i<=1;i++)brush(g,p,a,4+4*u,point(x-d*r,y-i*9),point(x+d*r*.44,y-35+i*22),
        point(x+d*r*2,y+i*14),point(x+d*r*1.41,y+27+i*8),7);
      break;
    case 'aftermath_rope':
      chain(g,p,a,H,point(x,y+18+u*12),19*(1-u));
      for(const k of [-1,1])brush(g,p,a,4,point(x,y+9),point(x+k*r*.82,y+9),
        point(x+k*r*.37,y+28),point(x+k*r*.91,y+39),7);
      g.fillStyle(p.edge,a).fillCircle(x,y+35,3+3*u);
      break;
    case 'aftermath_raft':{
      // The wave climbs the outer bevel, leaving the shield boss visible.
      const base=point(H.x+d*13,H.y+62),crest=point(H.x-d*32,H.y-98);
      brush(g,p,a,4+u*5,base,point(H.x+d*13,H.y+15),point(H.x+d*5,H.y-63),crest,12);
      for(let i=0;i<4;i++){
        const f=(i*.25+u*.91)%1;
        const U=H.x+d*(14-32*f*f),V=base.y-147*f;
        brush(g,p,a*.75,2+3*u,point(U,V),point(U+d*26,V-1),point(U+d*32,V-16),point(U+d*11,V-28),6);
      }
      break;
    }
    case 'aftermath_beacon':
      for(let i=-2;i<=2;i++)shard(g,p,a,x+i*5,y,d*(16+i*r*.63),-r*(2-Math.abs(i)*.34),r*.18);
      break;
    case 'aftermath_ladle':
      maul(g,p,x,y+18,d,a,.76+u*.31,true);
      break;
    case 'aftermath_veil':
      for(const k of [-1,1])brush(g,p,a,5+3*u,H,point(x+27*k,y+15*k),point(x+d*r,y-13*k),
        point(x+d*r*1.81,y-k*r*1.24),8);
      break;
  }
}

// Existing transparent paintings are sampled at the caster or committed
// landing, behind both combatants. No second animation clock or delayed tween.
function mantle(paint:Paint,id:Chief,b:Actor,clock:number,a:number,u:number){
  const d=b.dir,x=b.x-d*(41+u*15),y=b.y-b.z;
  const drift=5*Math.sin(clock*3.2),span=1+u*.34;
  switch(id){
    case 'aftermath_wick':paint(invocations,3,x,y-52,202*span,95*span,a*.8,d);break;
    case 'aftermath_rope':paint(omens,3,x-d*51,y-123+drift,79*span,98*span,a,d);break;
    case 'aftermath_raft':paint(omens,5,x,y-31,235*span,94*span,a,d);break;
    case 'aftermath_beacon':paint(invocations,2,x,y-71,160*span,176*span,a*.77,d);break;
    case 'aftermath_ladle':paint(spirits,4,x,y-69,138*span,148*span,a*.74,d);break;
    case 'aftermath_veil':paint(omens,1,x-d*34,y-124+drift,164*span,176*span,a*.85,d);break;
  }
}

// Some old enemy sheets designate the rear arm as their attack point.
// Transform the second registered grip through the same visible stroke;
// a shield charge must start on the plate, never on the trailing fist.
function otherGrip(pose:ReturnType<typeof actorGeometry>){
  if(!pose)return;
  const sheet=pose.texture==='motion:shield'?motion.shield:pose.texture==='motion:flier'?motion.flier:
    pose.texture==='motion:caster'?motion.caster:undefined;
  const grip=sheet?.grips[pose.frame],end=sheet?.tips[pose.frame];
  if(!grip||grip.length<4||!end)return;
  const [x,y,u,v]=grip,d=pose.dir,{hand:H,tip:T}=pose.inkSockets??pose;
  const dx=(end[0]-x)*d,dy=end[1]-y,len=dx*dx+dy*dy;
  if(len<1)return;
  const co=((T.x-H.x)*dx+(T.y-H.y)*dy)/len,si=((T.y-H.y)*dx-(T.x-H.x)*dy)/len;
  return point(H.x+(u-x)*d*co-(v-y)*si,H.y+(u-x)*d*si+(v-y)*co);
}

function body(scene:Phaser.Scene,g:Pen,floor:Pen,id:Chief,b:Actor,frame:CombatSnapshot,paint:Paint,a:number){
  const p=tones[id],act=b.action,d=act?.dir??b.dir;
  const x=b.x,y=b.y-b.z,t=frame.time;
  const geometry=actorGeometry(scene,b.uid),sockets=geometry?.inkSockets??geometry;
  const offhand=otherGrip(geometry);
  const forward=offhand&&(id==='aftermath_raft'||id==='aftermath_veil'&&act?.kind!=='bolt')?offhand:undefined;
  const H=forward??sockets?.hand??point(x+29*d,y-84);
  const T=forward?point(H.x+d*17,H.y-4):sockets?.tip??point(x+66*d,y-105);
  const wind=act?.phase==='startup',live=act?.phase==='active';
  const ritual=act?.kind==='ritual',rise=unit((b.statuses.bossTransition||0)/.95);
  const u=wind?unit(act.elapsed/Math.max(.01,act.startup)):live?1:rise;
  const force=wind?.5+.47*u:live||rise?.95:.46;
  mantle(paint,id,b,t,a*force,u);
  if(id==='aftermath_rope')chain(g,p,a*.67,offhand??H,point(x-d*(92+u*15),y-127+5*Math.sin(t*3.2)),18+12*(1-u));
  if(id==='aftermath_wick')for(const k of [-1,1])briar(floor,p,a*.86,x-d*52,b.y-6,k,39+u*33);
  for(const bolt of frame.projectiles){
    if(bolt.owner!==b.uid||bolt.life<=0)continue;
    const ux=bolt.x,uy=bolt.y-bolt.z,age=Math.min(.135,bolt.duration-bolt.life);
    const dx=age*bolt.vx,dy=age*bolt.vy;
    if(id==='aftermath_beacon')shard(g,p,a,ux-dx,uy-dy,dx,dy,6);
    else if(id==='aftermath_rope')chain(g,p,a,point(ux-dx,uy-dy),point(ux,uy),7);
    else brush(g,p,a,5,point(ux-dx,uy-dy),point(ux-dx*.6,uy-dy*.6-8),
      point(ux-dx*.4,uy-dy*.4+9),point(ux,uy),7);
  }
  if(!act||(!wind&&!live))return;
  if(wind||ritual)weapon(g,p,id,H,T,d,u,a*(.57+.37*u));
  if(wind){
    // Filaments collapse towards the socket; no extra parry flash.
    for(let i=0;i<5;i++){
      const q=(u*1.5+i*.2)%1,h=i*2.4+d*u,r=53*(1-q),dx=Math.cos(h),dy=Math.sin(h);
      g.lineStyle(2,p.edge,a*q).lineBetween(T.x+dx*r,T.y+dy*r,T.x+dx*(r+8),T.y+dy*(r+8));
    }
    return;
  }
  if(ritual)return;
  const q=unit((act.elapsed-act.startup)/Math.max(.01,act.active));
  if(act.kind==='charge'){
    for(let i=0;i<3;i++){
      const h=y-23-i*21;
      brush(g,p,a*.87,6,point(x-d*(90+95*q),h+15),point(x-d*69,h-18),point(x-d*42,h+12),point(x+d*8,h),7);
    }
    paint(quake,1,x-d*86,b.y-19,137,67,.62*a,d);
  }else if(act.kind==='melee'||act.kind==='combo'){
    const near=point(x+d*28,y-114),far=point(T.x+d*16,T.y+37);
    brush(g,p,a,10+14*Math.sin(Math.PI*q),near,point(T.x+d*32,near.y-60),
      point(T.x+d*66,far.y-41),far,14);
    weapon(g,p,id,H,T,d,1-q,a);
  }else if(act.kind==='bolt'||act.kind==='beam'){
    spray(g,p,a,T.x,T.y,d,q,76,9);
  }
}

// The unscaled projection and clipped end caps are shared with the existing
// ritual outline. This pass only places the material on that committed lane.
function crossing(g:Pen,z:Zone,id:Chief,p:Dye,paint:Paint,frame:CombatSnapshot,a:number,q:number){
  const x=z.x,y=z.y,X=z.targetX??x+z.dir*z.radius,Y=z.targetY??y;
  const dx=X-x,dy=Y-y,w=Math.hypot(dx,dy),n=Math.max(1,Math.min(40,Math.ceil(w/52)));
  const d=dx<0?-1:1;
  if(id==='aftermath_rope'){
    chain(g,p,a,point(x,y-3),point(X,Y-3),14*(1-q));
  }else{
    for(let i=0;i<n;i++){
      const u=(i+.5)/n,U=x+dx*u,V=y+dy*u;
      if(Math.abs(U-frame.player.x)>840)continue;
      const k=Math.sin(i*2.8+q*5),h=(z.active?54:5+10*q)*(1+k*.24);
      if(id==='aftermath_wick'){
        brush(g,p,a,3+.112*h,point(U-15*d,V+3),point(U+d*4,V-h*.45),point(U-d*8,V-h*.57),point(U+d*16,V-h),6);
      }else{
        brush(g,p,a,3+.12*h,point(U-31*d,V+5),point(U+d*6,V-h),point(U+d*7,V-h),point(U+d*29,V-1),6);
      }
      if(z.active&&i%4===0)paint(id==='aftermath_wick'?invocations:omens,id==='aftermath_wick'?3:5,
        U,V-29,216,75,.77*a,d);
    }
  }
  if(id==='aftermath_wick'&&!z.active){
    const u=unit((frame.player.x-x)/(dx||1)),cx=x+dx*u,cy=y+dy*u;
    // Two lifting curls mark the low, jumpable front at the player's lane.
    for(const k of [-1,1])brush(g,p,a,4,point(cx+k*48,cy),point(cx+k*47,cy-21),
      point(cx+k*28,cy-51),point(cx+k*6,cy-57),8);
  }
}

export class AftermathArt{
  private readonly images:Phaser.GameObjects.Image[]=[];
  private used=0;
  private scene?:Phaser.Scene;
  private opening?:{owner:string;at:number};
  private paint:Paint=(key,cel,x,y,w,h,alpha,d=1,depth=931)=>{
    const scene=this.scene;
    if(!scene||alpha<.03||this.used>=16||!scene.textures?.exists?.(key))return;
    let im=this.images[this.used++];
    if(!im){im=scene.add.image(0,0,key,cel).setName('aftermath:material');this.images.push(im);}
    if(im.texture.key!==key||String(im.frame.name)!==String(cel))im.setTexture(key,cel);
    // Symmetric gutter for the lantern at either facing. The adjoining
    // slash bleeds ten pixels into the right edge of this atlas cell.
    if(key===omens&&cel===3)im.setCrop?.(16,0,352,384);
    else if(im.isCropped)im.setCrop();
    im.setPosition(x,y).setDisplaySize(w,h).setDepth(depth).setAlpha(alpha).setFlipX(d<0).setVisible(true);
  };
  clear(){
    for(let i=0;i<this.used;i++)this.images[i].setVisible(false);
    this.used=0;
  }
  destroy(){
    for(const im of this.images)im.destroy();
    this.images.length=this.used=0;this.opening=undefined;this.scene=undefined;
  }
  consume(e:CombatEvent){
    if(e.type==='action'&&e.phase==='opening'&&e.kind==='ritual'&&e.moveId?.startsWith('aftermath-')&&e.actorId)
      this.opening={owner:e.actorId,at:e.time};
  }
  draw(scene:Phaser.Scene,floor:Pen,g:Pen,frame:CombatSnapshot,settings:VisualSettings){
    this.clear();
    this.scene=settings.effects?scene:undefined;
    const alpha=settings.reducedFlash?.61:1;
    const opened=this.opening;
    if(opened&&frame.time-opened.at>.51)this.opening=undefined;
    for(const b of frame.enemies){
      if(!b.boss||b.dead)continue;
      const id=chief(b);if(!id)continue;
      if(this.opening?.owner===b.uid){
        const u=unit((frame.time-this.opening.at)/.51),q=Math.sqrt(u),x=b.x,y=b.y-b.z-80;
        const a=alpha*(1-u*u);
        // Split the seal outwards. The two halves of the old weapon fall
        // while the green stroke opens a path to the exposed fighter.
        for(const side of [-1,1]){
          const X=x+side*(21+72*q);
          shard(g,tones[id],a,X,y+74*u*u,side*(24+u*15),-52+u*42,9);
          brush(g,teal,a,10,point(x,y+13),point(x+side*41,y-38),point(X,y-84),point(X+side*41*q,y-92),9);
        }
        spray(g,teal,a,x,y,0,q,153,16);
        continue;
      }
      if(settings.effects&&!(b.statuses.opening>0))body(scene,g,floor,id,b,frame,this.paint,alpha);
    }
  }
  mark(g:Pen,floor:Pen,ink:Pen,z:Zone,actor:Actor|undefined,frame:CombatSnapshot,settings:VisualSettings,outline:Rake,wash?:GroundEtching){
    if(!actor)return false;
    const id=chief(actor);if(!id)return false;
    const impact=z.kind==='tell-slam'||z.kind==='graph-crack';
    if(!impact&&!z.kind.startsWith('ritual-'))return false;
    if(actor.dead||z.life<=0||this.opening?.owner===actor.uid)return true;
    // A destructible anchor sets safe to suppress damage; it is never an
    // invitation to stand still in the lane while the bell is intact.
    const anchor=z.kind==='ritual-anchor',safe=z.kind==='ritual-safe';
    const radii=impact?slamWarningAxes(z.radius):z.groundContactAxes;
    const x=z.x,y=z.y,r=radii?.x??z.radius,h=radii?.y??z.depth;
    const wind=z.duration-z.life+z.delay;
    const q=z.active?1:unit(1-z.delay/Math.max(.1,wind));
    const p=safe?teal:tones[id],a=(settings.reducedFlash?.74:1)*(z.active?.95:.59+.41*q);
    const edge=safe?teal.body:anchor?0xffd27b:0xff8663;
    if(z.kind==='ritual-line'){
      outline(edge,p.edge,a);
      if(settings.effects)crossing(ink,z,id,p,this.paint,frame,a,q);
      return true;
    }
    if(!impact&&z.kind!=='ritual-circle'&&!safe&&!anchor)return false;
    // The two beacon steps and the back of the shield are actual ellipses,
    // including the missing corners. Keep their exact footprint at low FX.
    wash?.rim(x,y,r,h,edge,.87*a);
    floor.fillStyle(edge,a*(safe?.14:z.active?.15:.07)).fillEllipse(x,y,r*2,h*2);
    g.lineStyle(2.7,0x1a1925,a*.56).strokeEllipse(x,y,r*2,h*2)
      .lineStyle(1.4,edge,a*.88).strokeEllipse(x,y,r*2,h*2);
    if(id==='aftermath_veil'&&!impact&&!z.active){
      const locked=z.delay<=veilLockLead;
      // A silver tether follows the live print. At lock the tether parts,
      // leaving four barbs embedded in the fixed, still harmful footprint.
      if(!locked){
        const px=actor.x,py=actor.y,mid=(x+px)/2;
        brush(floor,p,a,4,point(px,py),point(mid,py-31),point(mid,y+17),point(x,y),10);
      }else for(const k of [-1,1])for(const j of [-1,1]){
        const X=x+k*r*.71,Y=y+j*h*.71;
        shard(g,p,a,X+k*9,Y+j*9,-17*k,-18*j,5);
      }
    }
    if(safe){
      g.lineStyle(2.4,teal.edge,a).lineBetween(x-9,y,x-2,y+6).lineBetween(x-2,y+6,x+11,y-8);
      if(id==='aftermath_beacon')this.paint(omens,0,x,y-30,64,70,a*.85);
      else this.paint(omens,5,x,y-12,r*1.9,h*1.56,a*.69,z.dir);
    }else if(anchor){
      const pose=this.scene&&actorGeometry(this.scene,actor.uid);
      const grip=(pose?.inkSockets??pose)?.hand??point(actor.x,actor.y-81);
      chain(ink,p,a,grip,point(x,y-77),27);
      bell(ink,x,y,frame.time,q,a);
    }else{
      for(let i=0;i<8;i++){
        const angle=i*tau/8,dx=Math.cos(angle)*r,dy=Math.sin(angle)*h;
        const u=.89-.39*q;
        g.lineStyle(2,p.edge,a).lineBetween(x+dx*u,y+dy*u,x+dx*(u+.10),y+dy*(u+.10));
      }
      if(!settings.effects)return true;
      if(id==='aftermath_ladle'){
        const lift=158*(1-q*q);
        if(!z.active)maul(ink,p,x,y-lift,z.dir,a,.68+q*.32);
        else this.paint(spirits,4,x,y-56,1.97*r,150,a);
      }else if(id==='aftermath_beacon'){
        if(z.active)this.paint(spirits,2,x,y-63,1.98*r,150,a);
        else for(let i=-2;i<=2;i++)shard(floor,p,a,x+i*r*.29,y-5,i*6,-8-q*28,4+q*3);
      }else if(id==='aftermath_veil'){
        this.paint(omens,1,x,y-43,Math.min(165,2*r),124+29*q,a*(z.active?.94:.55),-z.dir);
        if(z.active)this.paint(invocations,1,x,y-64,203,149,a,z.dir);
      }else if(id==='aftermath_rope'){
        for(const side of [-1,1]){
          const v=r*(.26+q*.5);
          brush(floor,p,a,5,point(x+side*v,y-h*.52),point(x+side*v*.36,y-h*.27),
            point(x+side*v*.36,y+h*.36),point(x+side*v,y+h*.52),8);
        }
        if(z.active)this.paint(omens,2,x,y-31,r*1.7,104,a,z.dir);
      }else if(id==='aftermath_raft'){
        this.paint(omens,5,x,y-12-q*8,r*1.8,z.active?86:46,a,z.dir);
      }else if(id==='aftermath_wick'){
        for(const side of [-1,1])briar(floor,p,a,x+side*r*.19,y+6,side,18+48*q);
        if(z.active)this.paint(invocations,3,x,y-35,r*1.95,92,a,z.dir);
      }
      if(z.active)spray(ink,p,a,x,y,0,z.progress,86,9);
    }
    return true;
  }
}
