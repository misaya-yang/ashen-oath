import {chainHammerPath} from '../combat/chainHammer';
import type Phaser from 'phaser';
import type {CombatSnapshot,VisualSettings} from '../../shared/types';
import {isBodyArt,isSecondAwakening} from '../../data/advancedArts';

type Point={x:number;y:number};
type Sockets={hand:Point;tip:Point};
const tau=Math.PI*2;
export function isBodyInkAction(action:CombatSnapshot['player']['action']):boolean{
  return !!action&&(isBodyArt(action.kind)||isSecondAwakening(action.id)||action.kind==='charge');
}
export function drawBodyArt(g:Phaser.GameObjects.Graphics,frame:CombatSnapshot,settings:VisualSettings,sockets?:Sockets,lock?:Point){
  const p=frame.player,a=p.action;
  if(!a||!isBodyInkAction(a))return;
  const s=p.statuses,d=p.dir,x=p.x,y=p.y-p.z,H=sockets?.hand??{x:x+d*32,y:y-57},tip=sockets?.tip;
  const soft=settings.reducedFlash||!settings.effects;
  const color=({guardian:0xffd266,paladin:0xffbc69,priest:0xff8055,assassin:0xc193ff,elementalist:0x66f6ff,
    mage:0x98bdff,swordsman:0xff8a7a})[p.profession??p.classId??'swordsman'];
  const alpha=soft?.57:1;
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
  if(a.style==='spin-move'){
    const release=s.bodySlam>0,window=release?.12:.10,life=release?s.bodySlam:s.bodyBeat;
    if(!life)return;
    const side=release||(s.swingIndex??0)%2===0?d:d===1?-1:1;
    const points=chainHammerPath(p,side,195,release);
    const u=Math.max(0,Math.min(2.999,(1-life/window)*3)),i=Math.floor(u),f=u-i;
    const A=points[i],B=points[i+1];
    const X=A.x+(B.x-A.x)*f,Y=A.y-A.z+(B.y-B.z-A.y+A.z)*f;
    ray(H.x,H.y,X,Y,1.25,0xe1a672,.54);
    for(let j=1;j<=4;j++){
      const t=j/5;
      g.lineStyle(1.3,0xe1a672,.57*alpha).strokeCircle(H.x+(X-H.x)*t,H.y+(Y-H.y)*t,2);
    }
    g.fillStyle(0x532e25,.93*alpha).fillRect(X-7,Y-5,14,10);
    ray(X-7,Y-5,X+7,Y-5,2,0xffd7a0,.93);
    return;
  }
  if(a.kind==='body-flurry'&&p.classId==='mage'){
    // Each orbit is one pending bolt. Remove it at launch, not on contact.
    const spent=a.elapsed<.05?0:1+(s.swingIndex??0);
    const colors=[0xff9853,0x87eaff,0xc7a0ff];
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
        g.fillStyle(color,.3*alpha).fillCircle(U,V,9);
        g.fillStyle(color,alpha).fillCircle(U,V,5).fillStyle(0xfff7eb,alpha).fillCircle(U,V,2);
      }
    }
  }else if(a.kind==='body-flurry'&&tip&&s.bodyBeat>0){
    const q=Math.min(1,s.bodyBeat/.075),dx=tip.x-H.x,dy=tip.y-H.y,L=Math.hypot(dx,dy),role=p.profession;
    if(L>3){
      const nx=-dy/L,ny=dx/L;
      // The bright sliver lives on the current painted weapon, not on a
      // fixed 200 px decal in front of any profession's body.
      const S={x:H.x+dx*.48,y:H.y+dy*.48},w=role==='guardian'?22:role==='priest'?18:role==='assassin'?9:13;
      if(role==='guardian'||role==='priest'){
        const U=tip.x+nx*w,V=tip.y+ny*w,W=tip.x-nx*w,Z=tip.y-ny*w;
        ray(U,V,W,Z,role==='guardian'?3.8:4.4,color,q*.96);
        ray(S.x,S.y,tip.x,tip.y,2.4,0xffe8b8,q*.9);
      }else{
        ray(S.x+nx*w,S.y+ny*w,tip.x,tip.y,2.4,0xffecbd,q);
        ray(S.x,S.y,tip.x+dx*.32,tip.y+dy*.32,role==='assassin'?2.0:2.8,color,q*.9);
        if(role==='assassin')ray(S.x-6*nx,S.y-6*ny,tip.x-7*nx,tip.y-7*ny,1.9,0xffdffe,q*.92);
      }
    }
  }
  if(a.kind==='body-grab'){
    const victim=frame.enemies.find(e=>!e.dead&&e.statuses.ensnared>0);
    if(victim){
      const X=lock?.x??victim.x,Y=lock?.y??victim.y-victim.z-44,n=Math.ceil(Math.hypot(X-H.x,Y-H.y)/11);
      if(p.classId==='mage'){
        const c=0x9aecff,angle=a.elapsed*9;
        ray(H.x,H.y,X,Y,1,color,.67);
        if(a.style==='crystal-lock'){
          // Grounded, enclosing facets follow the actual trapped body. The
          // only emission past the prison comes from its shatter receipt.
          const feet=victim.y-victim.z,top=Y-54,scale=Math.max(0,Math.min(1,(a.elapsed-.06)*11)),w=28+scale*25;
          const corners=[{x:X-w,y:Y+13},{x:X-w*.66,y:top+7},{x:X+w*.53,y:top},
            {x:X+w,y:Y+9},{x:X+w*.50,y:feet+4},{x:X-w*.66,y:feet+2}];
          g.fillStyle(0x326883,.18*alpha).beginPath().moveTo(corners[0].x,corners[0].y);
          for(let i=1;i<corners.length;i++)g.lineTo(corners[i].x,corners[i].y);
          g.closePath().fillPath();
          for(let i=0;i<corners.length;i++){
            const A=corners[i],B=corners[(i+1)%corners.length];
            ray(A.x,A.y,B.x,B.y,1.65,i%2?0xc8fdff:0x7cddff,.87);
          }
          ray(X-w*.6,top+8,X+w*.56,feet+1,1.0,c,.53);
          ray(X+w*.44,top,X-w*.64,feet,1.0,c,.53);
          g.lineStyle(2,c,.72*alpha).strokeEllipse(victim.x,victim.y-2,w*2.3,22);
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
    if(p.profession==='priest'){
      const b=a.elapsed*19;
      ray(x,y-49,x+Math.cos(b)*111,y-49+Math.sin(b)*39,3,0xffc190,.84);
      g.fillStyle(color,.85).fillCircle(x+Math.cos(b)*111,y-49+Math.sin(b)*39,10);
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
    const chain=a.kind==='steerable-chain',dx=p.x-p.previous.x,dy=p.y-p.z-(p.previous.y-p.previous.z);
    // A vertical redirect draws behind the travelled path; not behind the
    // character's last horizontal facing. No wake after stopping.
    const len=Math.hypot(dx,dy);
    if(len>1&&settings.effects){
      const u=dx/len,v=dy/len;
      for(let i=0;i<3;i++){
        const h=y-37-i*13,X=x-u*12-v*i*5,Y=h-v*12+u*i*5;
        ray(X,Y,X-u*(15+i*10)-v*i*3,Y-v*(15+i*10)+u*i*3,1+i*.5,color,.79);
      }
    }
    if(chain&&frame.chainWindow?.skillId===a.id&&frame.chainWindow.segmentsLeft>0){
      const t=frame.chainWindow.remaining/.48;
      g.lineStyle(1.8,color,alpha*.82).beginPath().arc(x,p.y+2,21,-tau/4,tau*(t-.25)).strokePath();
    }
  }
  if(settings.effects&&isSecondAwakening(a.id)){
    const b=(a.awakeningTick??0)*.07;
    for(let i=0;i<7;i++){
      const u=b+i*tau/7,X=x+Math.cos(u)*116,Y=y-60+Math.sin(u)*47;
      ray(X,Y,X+Math.cos(u)*21,Y+Math.sin(u)*31,2.4,color,.84);
    }
  }
}
