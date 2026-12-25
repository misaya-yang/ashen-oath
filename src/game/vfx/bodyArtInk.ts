import {rimeShell} from './elementalInk';
import {drawDiscipline} from './disciplineInk';
import type Phaser from 'phaser';
import type {CombatSnapshot,VisualSettings} from '../../shared/types';
import {isBodyArt,isSecondAwakening} from '../../data/advancedArts';
import {isSignatureArt} from '../../data/signatureArts';

type Point={x:number;y:number};
type Sockets={hand:Point;tip:Point;emit?:Point};
const tau=Math.PI*2;
export function isBodyInkAction(action:CombatSnapshot['player']['action']):boolean{
  return !!action&&!isSignatureArt(action.id)&&(isBodyArt(action.kind)||isSecondAwakening(action.id)||action.kind==='charge');
}
export function drawBodyArt(g:Phaser.GameObjects.Graphics,frame:CombatSnapshot,settings:VisualSettings,sockets?:Sockets,lock?:Point){
  const p=frame.player,a=p.action;
  if(!a||!isBodyInkAction(a))return;
  const s=p.statuses,d=p.dir,x=p.x,y=p.y-p.z,H=sockets?.hand??{x:x+d*32,y:y-57},tip=sockets?.tip;
  const color=({guardian:0xffd266,paladin:0xffbc69,priest:0xff8055,assassin:0xc193ff,elementalist:0x66f6ff,
    mage:0x98bdff,swordsman:0xff8a7a})[p.profession??p.classId??'swordsman'];
  const alpha=!settings.effects?.57:settings.reducedFlash?.78:1;
  const ray=(u:number,v:number,X:number,Y:number,w:number,c:number,f:number)=>{
    g.lineStyle(w*3,c,f*.16*alpha).lineBetween(u,v,X,Y);
    g.lineStyle(w,c,f*alpha).lineBetween(u,v,X,Y);
  };
  if(a.kind==='charge'){
    if(!settings.effects)return;
    const q=Math.max(0,Math.min(1,p.charge??0)),mage=p.classId==='mage';
    const pulse=q>=.999?Math.sin(a.elapsed*16)*2:0;
    const r=(mage?24:13)+6*q+pulse,bright=mage?0xdcfcff:0xffe6ad;
    const X=H.x,Y=H.y;
    g.fillStyle(color,(.13+.15*q)*alpha).fillCircle(X,Y,r*.65);
    g.fillStyle(color,.70*alpha).fillCircle(X,Y,3+q*6);
    g.fillStyle(bright,alpha).fillCircle(X,Y,2+q*3);
    g.lineStyle(1,color,.56*alpha).strokeCircle(X,Y,r);
    g.lineStyle(2.4,bright,.98*alpha).beginPath().arc(X,Y,r,-tau/4,tau*(q-.25)).strokePath();
    if(mage){
      // Converging points orbit a full circle; a caster never trails a blade.
      for(let i=0;i<6;i++){
        const t=i*tau/6+a.elapsed*1.65,u=Math.cos(t),v=Math.sin(t),U=X+u*r,V=Y+v*r;
        const w=2.2+q*1.2,h=w*1.8;
        g.fillStyle(i%2?bright:color,alpha).beginPath().moveTo(U+u*h,V+v*h)
          .lineTo(U+v*w,V-u*w).lineTo(U-u*h,V-v*h).lineTo(U-v*w,V+u*w).closePath().fillPath();
        const f=(a.elapsed*2+i*.618)%1,R=r*(1-f);
        g.fillStyle(bright,alpha*(1-f)).fillCircle(X+u*R,Y+v*R,1.75);
      }
    }else{
      const edge=10+q*22;
      ray(X-d*edge,Y+edge*.32,X+d*edge,Y-edge*.32,1.1,bright,.86);
    }
    return;
  }
  const victim=a.kind==='body-grab'?frame.enemies.find(e=>!e.dead&&e.statuses.ensnared>0):undefined;
  if(isBodyArt(a.kind)){
    const held=victim?(lock??{x:victim.x,y:victim.y-victim.z-44}):undefined;
    if(drawDiscipline(g,frame,settings,H,tip??{x:H.x+d*48,y:H.y},held,sockets?.emit)){
      if(s.fullFlash>0){
        const t=s.fullFlash/.16;
        ray(H.x-70,H.y,H.x+70,H.y,2.6,0xffefaf,t);
        g.lineStyle(1+3*t,0xfff2c8,alpha*t).strokeCircle(H.x,H.y,24+65*(1-t));
      }
      return;
    }
  }
  if(a.kind==='body-flurry'&&p.classId==='mage'){
    // Each orbit is one pending bolt. Remove it at launch, not on contact.
    const spent=a.elapsed<.05?0:1+(s.swingIndex??0);
    const colors=[0xff9853,0x87eaff,0xc7a0ff];
    if(settings.effects&&a.style==='seeking-stars'&&spent&&s.bodyBeat>0){
      // The first beat fans out, the second folds inward, the piercing third snaps straight.
      const beat=Math.min(1,s.bodyBeat/.075),tint=colors[spent-1];
      const tip=sockets?.emit??H;
      for(let j=-1;j<=1;j++){
        const spread=j*(spent===1?26:spent===2?-19:4);
        const X=tip.x+d*(3-spent)*4,Y=tip.y+(spent===2?j*23:0);
        const length=(spent===3?68:39)*(1.24-.45*beat);
        ray(X,Y,X+d*length,Y+spread,5-Math.abs(j)*1.7,tint,beat);
        ray(X,Y,X+d*length*.88,Y+spread*.86,1.7,0xfff8e0,beat);
      }
    }
    for(let i=spent;i<3;i++){
      const lane=a.style==='element-lanes',u=i*tau/3+a.elapsed*7.5;
      const U=lane?H.x+d*(15+i*9):H.x+Math.cos(u)*34,V=lane?H.y-20+i*15:H.y+Math.sin(u)*28;
      const color=colors[i];
      ray(H.x,H.y,U,V,1,color,.44);
      if(lane){
        g.fillStyle(color,.18*alpha).fillCircle(U,V,8);
        ray(U-d*5,V+4,U+d*8,V,1.6,color,.91);
        ray(U+d*8,V,U-d*5,V-4,1.6,color,.91);
      }else{
        if(settings.effects&&a.style==='seeking-stars'){
          const last=u-.86;
          ray(H.x+Math.cos(last)*34,H.y+Math.sin(last)*28,U,V,2.4,color,.85);
          ray(U-8,V,U+8,V,1.5,0xfff9ef,.95);
          ray(U,V-10,U,V+10,1.5,0xfff9ef,.95);
        }
        g.fillStyle(color,.3*alpha).fillCircle(U,V,9);
        g.fillStyle(color,alpha).fillCircle(U,V,5).fillStyle(0xfff7eb,alpha).fillCircle(U,V,2);
      }
    }
  }
  if(victim&&p.classId==='mage'){
    const X=lock?.x??victim.x,Y=lock?.y??victim.y-victim.z-44;
    const c=0x9aecff,angle=a.elapsed*9;
    ray(H.x,H.y,X,Y,1,color,.67);
    if(a.style==='crystal-lock'){
      rimeShell(g,X,victim.y-victim.z,a.elapsed,alpha,settings.effects);
      return;
    }
    g.lineStyle(2,c,.78*alpha).strokeEllipse(victim.x,victim.y-2,102,24);
    for(let i=0;i<5;i++){
      const u=angle+tau*i/5,px=X+Math.cos(u)*42,py=Y+Math.sin(u)*15;
      const tip=15+Math.sin(u)*9;
      ray(px-6,py,px,py-tip,1.6,c,.9);
      ray(px+6,py,px,py-tip,1.6,c,.9);
      ray(px,py+tip,px-6,py,1.4,color,.8);
      ray(px,py+tip,px+6,py,1.4,color,.8);
    }
    g.lineStyle(1.4,color,.75*alpha).strokeEllipse(X,Y,83,30).strokeEllipse(X,Y-8,90,30);
    return;
  }
  if(a.kind==='hold-release'&&p.charge){
    const q=p.charge,rail=a.style==='rail-sweep';
    if(rail){
      // Three charges march through triangular rails at the hand.
      for(let i=0;i<3;i++){
        const u=(a.elapsed*2.2+i*.333)%1,X=H.x+d*(7+u*28),r=8+u*4;
        ray(X-d*r,H.y-r,X+d*r,H.y,1.5,color,.71+q*.24);
        ray(X+d*r,H.y,X-d*r,H.y+r,1.5,color,.71+q*.24);
      }
    }else if(settings.effects)for(let i=0;i<10;i++){
      const t=(frame.time*2+i*.618)%1,b=i*2.4+frame.time*2,R=(1-t)*(78-q*32)+8;
      const u=Math.cos(b)*d,v=Math.sin(b)*.78;
      ray(H.x+u*R,H.y+v*R,H.x+u*(R+9),H.y+v*(R+9),1.5,color,.32+t*.65);
    }
    g.fillStyle(color,.24*alpha).fillCircle(H.x,H.y,9+q*18).fillStyle(0xffedbe,.92*alpha).fillCircle(H.x,H.y,4+q*6);
    if(settings.effects&&!rail){
      const gr=34+q*38;
      g.lineStyle(2,color,(.28+q*.42)*alpha).strokeEllipse(x,y+2,gr*1.75,gr*.44);
      if(q>=.25){
        for(let i=-1;i<=1;i++){
          const ly=y-54+i*19,span=36+q*56;
          ray(x-d*(18+span),ly,x-d*10,ly+i*3,1.8+q*1.2,i===0?0xfff3c4:color,.42+q*.45);
        }
      }
    }
    if(q>=.85&&settings.effects){
      const pulse=1+.12*Math.sin(frame.time*26);
      g.lineStyle(2.8,0xfde047,.94*alpha).strokeCircle(H.x,H.y,30*pulse);
    }
  }
  if(s.fullFlash>0){
    const t=s.fullFlash/.16,r=24+65*(1-t);
    g.lineStyle(1+3*t,0xfff2c8,alpha*t).strokeCircle(H.x,H.y,r);
    ray(H.x-92,H.y,H.x+92,H.y,2.6,0xffefaf,t);
  }
  if(settings.effects&&isSecondAwakening(a.id)){
    const b=(a.awakeningTick??0)*.07;
    for(let i=0;i<7;i++){
      const u=b+i*tau/7,X=x+Math.cos(u)*116,Y=y-60+Math.sin(u)*47;
      ray(X,Y,X+Math.cos(u)*21,Y+Math.sin(u)*31,2.4,color,.84);
    }
  }
}
