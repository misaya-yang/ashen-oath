import type Phaser from 'phaser';
import {bossPhaseCue,type BossPhaseCue} from '../../data/bossPhaseCues';
import type {ActorViewState,BossPhaseView,VisualSettings} from '../../shared/types';
import {actorGeometry} from '../animation/ActorView';
import {body} from '../combat/collision';
import {FieldCaption,wordAlpha,FIELD_WORD_SECONDS} from './FieldCaption';

type Pen=Phaser.GameObjects.Graphics;
const bound=(n:number,l=0,h=1)=>Math.max(l,Math.min(h,n));
const smooth=(n:number)=>{n=bound(n);return n*n*(3-2*n);};
const TAU=Math.PI*2;

/** Broken pieces of an ellipse, never a solid floor target. All are drawn
 * BEHIND the bodies and in mid-air, unlike a damage footprint. */
function arc(g:Pen,x:number,y:number,rx:number,ry:number,start:number,end:number,steps=10){
 g.beginPath().moveTo(x+rx*Math.cos(start),y+ry*Math.sin(start));
 for(let j=1;j<=steps;j++){
  const t=start+(end-start)*j/steps;
  g.lineTo(x+rx*Math.cos(t),y+ry*Math.sin(t));
 }
 g.strokePath();
}
function slash(g:Pen,a:number,b:number,c:number,d:number,half:number){
 const len=Math.max(1,Math.hypot(c-a,d-b)),nx=(b-d)/len*half,ny=(c-a)/len*half;
 g.fillTriangle(a,b,a+(c-a)*.66+nx,b+(d-b)*.66+ny,c,d);
}
function rays(g:Pen,x:number,y:number,r:number,ry:number,u:number,angle:number,count:number){
 for(let i=0;i<count;i++){
  const t=angle+i*TAU/count,dx=Math.cos(t),dy=Math.sin(t);
  g.lineBetween(x+dx*r,y+dy*ry,x+dx*(r+8+u*15),y+dy*(ry+5+u*9));
 }
}

/** One fixed-time, non-damaging impression for each of the twelve title
 * fights. The colour-independent gesture and silhouette carry the identity:
 * the blind marshal's crosswind does not look like the king's upright flags. */
function impression(g:Pen,c:BossPhaseCue,x:number,y:number,u:number,opacity:number,dir:number){
 const f=1-(1-u)**3,drift=u*u,a=opacity*(1-smooth((u-.52)/.48)),r=19+129*f;
 if(a<.012)return;
 g.lineStyle(2.3,c.edge,a).fillStyle(c.body,a*.84);
 switch(c.motif){
  case 'roots': // Forked roots shoulder the earth apart, low and asymmetric.
   for(const s of [-1,1]){
    for(let j=0;j<3;j++){
     const bx=x+s*(11+j*27)*f,by=y+(j%2)*8,h=(56-j*10)*Math.sin(Math.PI*Math.min(1,.09+u*.94));
     slash(g,bx,by,bx+s*(18+21*f),by-h,6-j);g.lineBetween(bx+s*(10+9*f),by-h*.48,bx+s*(30+j*8),by-h*.37);
    }
   }
   break;
  case 'tongues': // Suspended tongues and three bronze lips recoil above the floor.
   for(let j=0;j<3;j++){
    const rr=r*(1-j*.19),h=y-42-j*16;
    arc(g,x,h,rr,rr*.39,.13,Math.PI-.13);
    g.lineBetween(x+rr*Math.cos(.13),h,x+rr*.89,h-6-j*2);
   }
   slash(g,x,y-127,x+Math.sin(u*6)*16,y-42,5);
   break;
  case 'tide': // Crests curl BACK onto the outside. No inward danger-border grammar.
   for(const s of [-1,1])for(let j=0;j<2;j++){
    const w=37+48*f,h=y-29-j*21,sx=x+s*(47+34*f+j*8);
    g.beginPath().moveTo(x+s*4,h+12).lineTo(sx-s*w*.4,h+10).lineTo(sx+s*w*.15,h-8).strokePath();
    arc(g,sx+s*w*.10,h-26,w*.42,18, s>0?-1.98:.1,s>0?1.44:3.84);
   }
   break;
  case 'standards': // Three poles bend LEANWARD, each bearing its own torn pennant.
   for(let j=-1;j<=1;j++){
    const base=x+j*r*.62,h=78+(j===0?27:0),top=base+dir*(14+13*f),ty=y-14-h*f;
    g.lineBetween(base,y-7,top,ty);g.fillTriangle(top,ty,top+dir*(33+11*f),ty+1,top+dir*5,ty+15);
    g.lineBetween(top+dir*12,ty+11,top+dir*(35+9*f),ty+11+j*3);
    if(j){ // Torn outer standard, not another footprint on the ground.
     const nx=base+j*(11+11*f),ny=y-37*f;
     g.lineBetween(base,y-11,nx,ny).lineBetween(nx,ny,nx+j*(9+12*f),ny-9);
    }
   }
   break;
  case 'eclipse':{
   const rr=19+49*f,ey=y-85;
   // Negative space through the middle keeps the mane and the face recognisable.
   g.lineStyle(5,c.body,a);arc(g,x,ey,rr,rr*.83,2.15,6.69,19);
   g.lineStyle(1.8,c.edge,a);arc(g,x+4,ey-3,rr*.94,rr*.79,3.4,5.82);
   rays(g,x,ey,rr+5,rr*.83+5,u,u*.4,9);break;
  }
  case 'seal': // A broken ring of type: the halves no longer meet at the hinge.
   for(const s of [-1,1]){
    const xx=x+s*(7+22*f),yy=y-74-s*11*f;
    arc(g,xx,yy,r*.45,r*.45,s>0?-1.31:1.83,s>0?1.23:4.3);
    const ix=xx+s*r*.44;
    g.lineBetween(ix-4,yy-7,ix+4,yy+7);g.lineBetween(ix-6,yy+5,ix+2,yy+11);
   }
   break;
  case 'antlers': // Splayed hunting antlers rise in a branching crown.
   for(const s of [-1,1]){
    const hx=x+s*19,hy=y-51,tx=x+s*(46+71*f),ty=hy-39-35*f;
    slash(g,hx,hy,tx,ty,6);
    for(let j=1;j<4;j++){
     const k=j*.23,px=hx+(tx-hx)*k,py=hy+(ty-hy)*k;
     g.lineBetween(px,py,px+s*(3+7*k),py-12-22*f);
    }
   }
   break;
  case 'pall': // Long mourning cloth drawn apart, hem and dangling tassels.
   for(const s of [-1,1]){
    const xx=x+s*(23+52*f),top=y-96-26*f,bottom=y-28+6*drift;
    g.fillTriangle(xx,top,xx+s*24,top+8,xx+s*(12+25*f),bottom);
    g.lineBetween(xx,top,xx+s*(12+25*f),bottom);
    for(let j=0;j<3;j++)g.lineBetween(xx+s*(12+23*f+j*4),bottom-j*4,xx+s*(14+27*f+j*4),bottom+12+3*j);
   }
   break;
  case 'keel':{ // The inverted keel lifts, leaving a V wake underneath it.
   const ky=y-79+6*u;
   g.lineStyle(4,c.body,a).beginPath().moveTo(x-r,ky+31).lineTo(x-19,ky-7).lineTo(x+23,ky-12).lineTo(x+r,ky+11).strokePath();
   g.lineStyle(1.8,c.edge,a);
   for(let j=-2;j<=2;j++){
    const xx=x+j*r*.30,yy=ky-6+Math.abs(j)*7;
    g.lineBetween(xx,yy,xx+dir*(13+j),yy+22+f*8);
   }
   for(const s of [-1,1])g.lineBetween(x+s*18,y-16,x+s*r*.92,y-38);
   break;
  }
  case 'sleet': // Parallel blades of wind and sheared crystals, angled not radial.
   for(let j=0;j<12;j++){
    const xx=x+((j*67)%137-67)*(1+f*.64)-dir*(u-.48)*87,yy=y-141+(j*31)%96+u*18;
    if(j%3===0)slash(g,xx,yy,xx-dir*23,yy+28,4.8);
    else g.lineBetween(xx+dir*9,yy-9,xx-dir*(10+j%5),yy+14+j%4);
   }
   break;
  case 'slag': // Two furnace jaws open; slag grains arc out of their centre.
   for(const s of [-1,1]){
    const xx=x+s*(19+44*f),yy=y-62;
    g.fillTriangle(xx,yy-21,xx+s*(20+18*f),yy-15,xx+s*(20+18*f),yy+17);
    g.lineBetween(xx,yy-21,xx+s*(20+18*f),yy-15);
    const tip=xx+s*(21+18*f); // A broken furnace hinge, dark between its two lips.
    g.lineBetween(tip,yy-16,tip+s*5,yy-25).lineBetween(tip+s*5,yy-25,tip+s*(10+8*f),yy-25);
    g.lineBetween(tip,yy+17,tip+s*(8+13*f),yy+11);
   }
   for(let j=0;j<10;j++){
    const vx=((j*31)%79-39)*3,up=69+(j*13)%49,xx=x+vx*u,yy=y-55-up*u+98*drift;
    g.fillStyle(j%3===0?c.edge:c.body,a).fillRect(xx,yy,4+j%3,2+j%2);
   }
   break;
  case 'erasures': // Three ink rules are literally rubbed away in opposite directions.
   for(let j=0;j<3;j++){
    const s=j===1?-dir:dir,yy=y-103+j*23,slip=s*(10+47*f);
    g.fillTriangle(x-r*.64+slip,yy-2,x+r*.77+slip,yy+1,x-r*.40+slip,yy+6);
    g.lineBetween(x-r*.64+slip,yy-2,x+r*.77+slip,yy+1);
    for(let k=0;k<3;k++)g.lineBetween(x+r*.69+slip+k*4,yy-1+k*2,x+r*.83+slip+k*6,yy-5+k*2);
   }
   break;
 }
}

/** Each signature's reach follows the boss's actual painted height; an authored
 * 90px-wide mark at the feet of a 325px giant disappears behind its body. Air
 * strokes may clear the silhouette, never its body or a true ground warning. */
export function drawPhaseImpression(g:Pen,cue:BossPhaseCue,foot:{x:number;y:number},headY:number,u:number,alpha:number,dir:number){
 const size=bound((foot.y-headY)/143,1,2.36);
 g.save().translateCanvas(foot.x,foot.y).scaleCanvas(size,size);
 impression(g,cue,0,0,u,alpha,dir);
 g.restore();
}

/**
 * All ages come from the fixed combat transition. No particle timers, DOM
 * timeouts or delayed sounds can replay it after pause, death, load or exit.
 * The twelve motifs do not change combat, nor does disabling friendly FX.
 */
export class BossPhaseArt{
 private wash?:Phaser.GameObjects.Rectangle;
 private ink?:Pen;
 private voice:FieldCaption;
 private wordActor='';private wordAge=Infinity;
 constructor(private readonly scene:Phaser.Scene){this.voice=new FieldCaption(scene,'oath:phase-voice');}
 get phasePlate(){return this.voice.painted;}
 draw(phase:BossPhaseView|undefined,boss:ActorViewState|undefined,settings:VisualSettings,dt=0){
  const cue=boss?.boss&&!boss.dead&&boss.phase===2?bossPhaseCue(boss.definitionId):undefined;
  if(!boss||!cue){
   this.wash?.setVisible(false);this.ink?.setVisible(false);this.voice.hide();this.wordActor='';this.wordAge=Infinity;return;
  }
  const active=phase?.bossId===boss.definitionId&&phase?.actorId===boss.uid?phase:undefined;
  const e=active?.elapsed??1.5,breakIn=smooth((e-.35)/.19),returnOut=smooth((e-1.1)/.4);
  const dim=settings.reducedFlash?.55:1;
  // Stage only: below contact shadows (740) and below all hazard signals.
  const wash=this.wash??=this.scene.add.rectangle(-128,-128,1536,976,cue.colour,1)
   .setOrigin(0).setScrollFactor(0).setName('oath:phase-atmosphere').setDepth(-683);
  wash.setFillStyle(cue.colour).setVisible(breakIn>0).setAlpha(breakIn*(.16+.14*(1-returnOut))*dim);
  const geo=actorGeometry(this.scene,boss.uid),x=geo?.footX??boss.x,y=geo?.footY??boss.y-boss.z;
  if(active&&e>=.35){this.wordActor=boss.uid;this.wordAge=e-.35;}
  else if(!active&&this.wordActor===boss.uid)this.wordAge+=Math.max(0,dt);
  else{this.wordAge=Infinity;this.wordActor='';}
  if(this.wordAge>=0&&this.wordAge<FIELD_WORD_SECONDS){
   const h=actorGeometry(this.scene,'player');
   const protectStance=boss.definitionId.startsWith('frontier_cross_');
   this.voice.paint(cue.line,{head:geo?.head??{x,y:y-body(boss).height},foot:{x,y},protectStance},
    h?.head?{head:h.head,foot:{x:h.footX,y:h.footY},protectStance}:undefined,wordAlpha(this.wordAge));
  }else this.voice.hide();
  if(!active||e<.35||e>=1.50){this.ink?.setVisible(false);return;}
  const u=bound((e-.35)/.82),appear=smooth((e-.35)/.075);
  if(settings.effects&&u<1){
   const ink=this.ink??=this.scene.add.graphics().setName('oath:phase-impression').setDepth(978);
   ink.clear().setVisible(true);
   drawPhaseImpression(ink,cue,{x,y},geo?.head?.y??y-body(boss).height,u,appear*dim,boss.dir);
  }else this.ink?.setVisible(false);

 }
 destroy(){this.wash?.destroy();this.ink?.destroy();this.voice.destroy();}
}
