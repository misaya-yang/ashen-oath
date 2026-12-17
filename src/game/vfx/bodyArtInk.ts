import type Phaser from 'phaser';
import type {CombatSnapshot} from '../../shared/types';
import {isBodyArt,isSecondAwakening} from '../../data/advancedArts';

type Point={x:number;y:number};
const tau=Math.PI*2;
export function drawBodyArt(g:Phaser.GameObjects.Graphics,frame:CombatSnapshot,soft:boolean,hand?:Point|null,lock?:Point){
  const p=frame.player,a=p.action;
  if(!a||(!isBodyArt(a.kind)&&!isSecondAwakening(a.id)&&a.kind!=='charge'))return;
  const s=p.statuses,d=p.dir,x=p.x,y=p.y-p.z,H=hand??{x:x+d*32,y:y-57};
  const color=({guardian:0xffd266,paladin:0xffbc69,priest:0xff8055,assassin:0xc193ff,elementalist:0x66f6ff,
    mage:0x98bdff,swordsman:0xff8a7a})[p.profession??p.classId??'swordsman'];
  const alpha=soft?.57:1;
  const ray=(u:number,v:number,X:number,Y:number,w:number,c:number,f:number)=>{
    g.lineStyle(w*3,c,f*.16*alpha).lineBetween(u,v,X,Y);
    g.lineStyle(w,c,f*alpha).lineBetween(u,v,X,Y);
  };
  if(a.kind==='charge'){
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
  if(a.kind==='body-flurry'&&p.classId==='mage'){
    // Each orbit is one pending bolt. Remove it at launch, not on contact.
    const spent=a.elapsed<.05?0:1+(s.swingIndex??0);
    const colors=[0xff9853,0x87eaff,0xc7a0ff];
    for(let i=spent;i<3;i++){
      const u=i*tau/3+a.elapsed*7.5;
      const U=H.x+Math.cos(u)*34,V=H.y+Math.sin(u)*28;
      ray(H.x,H.y,U,V,1,colors[i],.44);
      g.fillStyle(colors[i],.3*alpha).fillCircle(U,V,9);
      g.fillStyle(colors[i],alpha).fillCircle(U,V,5).fillStyle(0xfff7eb,alpha).fillCircle(U,V,2);
    }
  }
  if(a.kind==='body-grab'){
    const victim=frame.enemies.find(e=>!e.dead&&e.statuses.ensnared>0);
    if(victim){
      const X=lock?.x??victim.x,Y=lock?.y??victim.y-victim.z-44,n=Math.ceil(Math.hypot(X-H.x,Y-H.y)/11);
      if(p.classId==='mage'){
        const c=0x9aecff,angle=a.elapsed*9;
        ray(H.x,H.y,X,Y,1,color,.67);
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
      const angle=Math.atan2(Y-H.y,X-H.x),nx=Math.sin(angle),ny=-Math.cos(angle);
      for(let i=0;i<n;i++){
        const t=i/n,u=H.x+(X-H.x)*t,v=H.y+(Y-H.y)*t;
        const r=i%2?2:4;
        for(const [w,c] of [[4,0x24141b],[1.6,i%2?color:0xffedb8]]){
          g.lineStyle(w,c,.94).beginPath();
          for(let j=0;j<=10;j++){
            const b=j*tau/10,l=6+7*Math.cos(b),k=r*Math.sin(b);
            const px=u-ny*l+nx*k,py=v+nx*l+ny*k;
            if(j)g.lineTo(px,py);else g.moveTo(px,py);
          }
          g.strokePath();
        }
      }
      g.lineStyle(2,color,.88).strokeEllipse(X,Y,60,17).strokeEllipse(X,Y+7,56,16);
    }
  }
  if(a.kind==='hold-release'&&p.charge){
    const q=p.charge;
    for(let i=0;i<14;i++){
      const t=(frame.time*2+i*.618)%1,b=i*2.4+frame.time*2,R=(1-t)*(88-q*32)+8;
      const u=Math.cos(b)*d,v=Math.sin(b)*.78;
      ray(H.x+u*R,H.y+v*R,H.x+u*(R+12),H.y+v*(R+12),1.6,color,.32+t*.65);
    }
    g.fillStyle(color,.18*alpha).fillCircle(H.x,H.y,7+q*15).fillStyle(0xffedbe,.86*alpha).fillCircle(H.x,H.y,3+q*5);
    if(p.profession==='priest'){
      const b=a.elapsed*19;
      ray(x,y-49,x+Math.cos(b)*111,y-49+Math.sin(b)*39,3,0xffc190,.84);
      g.fillStyle(color,.85).fillCircle(x+Math.cos(b)*111,y-49+Math.sin(b)*39,10);
    }
  }
  if(s.beamRelease>0){
    const q=s.beamRelease/.22,reach=p.profession==='elementalist'?520:540;
    const X=x+d*reach,Y=y-57;
    ray(H.x,H.y,X,Y,10,color,q*.84);
    ray(H.x,H.y,X,Y,3,0xfff9dc,q);
    for(let i=0;i<7;i++){
      const u=(i*.14+1-q)%1,v=Math.sin(i*4.1+q*5)*13;
      ray(H.x+(X-H.x)*u,H.y*(1-u)+Y*u+v,H.x+(X-H.x)*u+40*d,H.y*(1-u)+Y*u+v*.6,1.6,color,q);
    }
  }
  if(s.fullFlash>0){
    const t=s.fullFlash/.16,r=24+65*(1-t);
    g.lineStyle(1+3*t,0xfff2c8,alpha*t).strokeCircle(H.x,H.y,r);
    ray(H.x-92,H.y,H.x+92,H.y,2.6,0xffefaf,t);
  }
  if(a.kind==='stance-counter'&&s.guard>0||s.counterFlash>0){
    const X=x+d*(47+(s.counterFlash>0?33:0));
    for(let j=0;j<2;j++){
      const r=1-j*.18;
      const path=[[-15,-55],[11,-43],[14,13],[0,42],[-16,19],[-15,-55]];
      for(let i=1;i<path.length;i++){
        const [u,v]=path[i-1],[U,V]=path[i];
        ray(X+u*d*r,y-48+v*r,X+U*d*r,y-48+V*r,2,j?color:0xffefb5,.92);
      }
    }
  }
  if(a.kind==='steerable-chain'||a.kind==='air-plunge-combo'&&p.z>1){
    for(let i=0;i<5;i++){
      const h=y-28-i*11;
      ray(x-d*12,h,x-d*(a.kind==='steerable-chain'?80+i*16:20+i*4),h+(a.kind==='steerable-chain'?3:p.vz<0?-78:41),1+i%3,color,.72);
    }
  }
  if(isSecondAwakening(a.id)){
    const b=(a.awakeningTick??0)*.07;
    for(let i=0;i<7;i++){
      const u=b+i*tau/7,X=x+Math.cos(u)*116,Y=y-60+Math.sin(u)*47;
      ray(X,Y,X+Math.cos(u)*21,Y+Math.sin(u)*31,2.4,color,.84);
    }
  }
}
