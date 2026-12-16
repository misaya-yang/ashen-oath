import type Phaser from 'phaser';
import type {CombatSnapshot} from '../../shared/types';
import type {FieldMark} from '../combat/EncounterField';

type Ink=Phaser.GameObjects.Graphics;
const tint:Record<FieldMark['kind'],number>={
  gate:0xffac62,bells:0xffde88,quake:0xff795b,thorns:0xe79a74,resonance:0xf7ce89,tide:0x71f7ee,frost:0xbbebff,star:0xffb45c,rift:0xd5a2ff,
  cinder:0xff7052,shell:0xffb24c,shock:0xff8273,chain:0xcab6ff,
};
const tau=Math.PI*2;
function gem(g:Ink,x:number,y:number,r:number,c:number){
  g.fillStyle(c,1).fillTriangle(x-r*.54,y,x,y-r,x+r*.54,y).fillTriangle(x-r*.54,y,x,y+r,x+r*.54,y);
}
function bars(g:Ink,m:FieldMark,color:number,t:number){
  const {x,y,rx,ry}=m,l=x-rx,r=x+rx;
  g.fillStyle(color,m.live?.17:.08).fillRect(l,y-ry,rx*2,ry*2);
  if(m.kind==='thorns'){
    const side=m.guest?0:x<rx+1?1:-1,lip=x+side*rx;
    g.lineStyle(2,color,.87).lineBetween(lip,y-ry,lip,y+ry);
    for(let i=0;i<11;i++){
      const py=y-ry+i*ry*2/11,q=12+6*Math.sin(t*3+i);
      g.fillStyle(color,m.live?.75:.43).fillTriangle(lip,py+7,lip-(side||1)*q,py+17,lip,py+12);
      g.lineStyle(2,color,.59).lineBetween(lip,py+8,lip-(side||1)*q*2,py+18);
    }
    return;
  }
  g.lineStyle(2,color,.88).strokeRect(l,y-ry,rx*2,ry*2);
  if(m.kind==='chain'){
    const h=m.live?7:4;
    for(let px=l+10;px<r;px+=16){
      g.lineStyle(1.8,color,.98).strokeEllipse(px,y-9,21,h*1.35);
      g.lineStyle(2,0x553868,.8).lineBetween(px+5,y-8,px+11,y-8);
    }
    for(const px of [l,r])gem(g,px,y-9,11,0xffe3ba);
    return;
  }
  for(let px=l+6;px<r-6;px+=21){
    const v=Math.sin(t*4+px*.073)*3.6;
    if(m.kind==='tide'){
      const py=m.guest?y:y+(y<449?1:-1)*(ry-6);
      g.lineStyle(2,color,.72).lineBetween(px,py+v,px+17,py+Math.sin(t*4+(px+17)*.073)*3.6);
    }else g.lineStyle(1.5,color,.76).lineBetween(px-4,y-14+v,px+13,y+14+v);
  }
}
function seal(g:Ink,l:Ink,m:FieldMark,t:number,soft:boolean){
  const {x,y,rx,ry,progress:q}=m;
  const c=m.turned?0x95ffcf:m.element==='ice'?0x9ee4ff:tint[m.kind];
  if(m.kind==='tide'||m.kind==='thorns'||m.kind==='chain'||m.kind==='frost'){
    bars(g,m,c,t);return;
  }
  g.fillStyle(c,m.live?(soft?.16:.32):.08+.04*q).fillEllipse(x,y,rx*2,ry*2);
  g.lineStyle(2,c,.78).strokeEllipse(x,y,rx*2,ry*2);
  g.lineStyle(2,c,.88).strokeEllipse(x,y,rx*2*q,ry*2*q);
  for(let i=0;i<12;i++){
    const theta=i*tau/12+t*.32,dx=Math.cos(theta),dy=Math.sin(theta);
    const px=x+rx*dx,py=y+ry*dy;
    g.lineStyle(i%3?1.5:3,c,.84).lineBetween(px,py,px-dx*11,py-dy*7);
    if(i%3===0)gem(g,px,py,4,0xffedc3);
  }
  if(m.kind==='rift'){
    l.lineStyle(3,c,.7).beginPath().moveTo(x+8,y-111).lineTo(x-11,y-62).lineTo(x+1,y-46).lineTo(x-3,y).strokePath();
    l.fillStyle(0x281a43,.95).fillTriangle(x+5,y-104,x-8,y-32,x+15,y-51);
  }else if(m.kind==='star'&&!m.live){
    const dy=y-21-130*Math.max(0,1-q*3);
    l.fillStyle(c,.24).fillCircle(x,dy,21);gem(l,x,dy,17,c);gem(l,x,dy,10,0xffefc2);
    l.lineStyle(1,c,.84).strokeCircle(x,dy,22);
  }else if(m.kind==='resonance'){
    g.lineStyle(1.8,c,.62).strokeEllipse(x,y,rx*1.35,ry*1.35);
    for(let i=0;i<7;i++){
      const px=x+9*(i-3),dy=7+8*Math.abs(Math.sin(t*4+i));
      l.lineStyle(2,c,.9).lineBetween(px,y-8-dy,px,y-8+dy);
    }
  }else if(m.kind==='cinder')gem(l,x,y-16,8+8*q,c);
  if(!soft&&m.live)for(let i=0;i<14;i++){
    const f=(i*37/14+t*1.5)%1,ang=i*tau/14,px=x+rx*.85*Math.cos(ang),py=y+ry*.84*Math.sin(ang);
    l.lineStyle(2,c,.86*(1-f)).lineBetween(px,py-f*42,px+4,py-f*42-9);
  }
}

/** One floor layer and one ink layer per combat scene. No scene-per-projectile
 * tweens, browser clocks, randomised warning footprints or background mutations. */
export class EncounterMarks {
  private floor:Ink;
  private line:Ink;
  private legend:Phaser.GameObjects.Text;
  private dirty=false;
  constructor(private scene:Phaser.Scene){
    this.floor=scene.add.graphics().setDepth(859).setName('field:ground');
    this.line=scene.add.graphics().setDepth(1801).setName('field:ink');
    this.legend=scene.add.text(0,0,'',{fontFamily:'"Noto Sans SC","Microsoft YaHei",sans-serif',fontSize:'15px',
      fontStyle:'bold',color:'#fae5c5',stroke:'#160f21',strokeThickness:4}).setOrigin(.5,1).setDepth(1818).setVisible(false);
  }
  update({field,enemies,time:t,width,player}:CombatSnapshot){
    if(!field||(!field.marks.length&&!field.dew.length&&!field.bonds.length)){
      if(this.dirty){this.line.clear();this.floor.clear();this.legend.setVisible(false);this.dirty=false;}
      return;
    }
    const g=this.floor.clear(),l=this.line.clear(),soft=!!this.scene.registry.get('ash:reducedFlash');
    this.dirty=true;
    for(const m of field.marks){
      if(m.kind==='gate'||m.kind==='bells'||m.kind==='quake'){
        const x=player.x,y=player.y,q=m.progress,c=tint[m.kind];
        if(m.kind==='gate'){
          for(const sign of [-1,1]){
            const X=x+sign*(38+172*(1-q));
            for(let i=0;i<4;i++){
              const u=X+sign*i*12;
              l.lineStyle(5,0x211b22,.72).lineBetween(u,y+9,u,y-106);
              l.lineStyle(1.8,c,.85).lineBetween(u,y+9,u,y-106);gem(l,u,y-109,9,c);
            }
          }
        }else if(m.kind==='bells'){
          for(const a of enemies)if(!a.dead&&a.visualId==='votive'){
            g.lineStyle(2,c,.78).strokeEllipse(a.x,a.y,64,23);
            gem(l,a.x,a.y-82+Math.sin(t*7)*4,9,c);
          }
        }else{
          for(const sign of [-1,1]){
            const Y=y+sign*(1-q)*120;
            for(let u=x-680;u<x+680;u+=24)g.lineStyle(1+q*3,c,.76).lineBetween(u,Y,u+19,Y+Math.sin(u+t*7)*4);
          }
        }
        g.lineStyle(3,c,.94).lineBetween(x-96,y+26,x-96+192*q,y+26);
      }else seal(g,l,m,t,soft);
    }
    const head=field.marks.find(m=>m.guest||m.kind==='star'&&!m.live);
    if(head){
      const caption=head.guest??'击破星核 · 反噬';
      if(this.legend.text!==caption)this.legend.setText(caption);
      const rite=['gate','bells','quake'].includes(head.kind);
      this.legend.setPosition(Math.max(136,Math.min(width-136,rite?player.x:head.x)),rite?player.y-143:head.y-47).setVisible(true);
    }else this.legend.setVisible(false);
    if(field.terrain==='frost'){
      const left=player.x-680;
      for(let i=0;i<(soft?25:63);i++){
        const x=left+(i*97+130*t)%1360,y=170+(i*63+91*t)%425;
        l.lineStyle(1.4,0xe2faff,.24+i%4*.12).lineBetween(x,y,x+5,y+3);
      }
    }
    for(const b of field.bonds){
      const from=enemies.find(e=>e.uid===b.owner),to=enemies.find(e=>e.uid===b.to);
      if(!from||!to||from.dead||to.dead)continue;
      const twin=b.kind==='tether_twin',color=twin?0xe2a2fc:0x82e3fa,y1=from.y-from.z-58,y2=to.y-to.z-46;
      if(!twin&&!(to.statuses.aegis>0))continue;
      if(!twin){
        l.fillStyle(color,.055).fillEllipse(to.x,y2,74,94);
        l.lineStyle(2,color,.87).strokeEllipse(to.x,y2,74,94);
        l.lineStyle(1,0xbdebfc,.45).strokeEllipse(to.x,y2,82,98);
      }
      l.lineStyle(twin?2:1,color,twin?.8:.47).lineBetween(from.x,y1,to.x,y2);
      for(let i=0;i<3;i++){
        const q=(t*.73+i/3)%1;
        gem(l,from.x+q*(to.x-from.x),y1+q*(y2-y1),twin?5:3,color);
      }
    }
    for(const orb of field.dew){
      const {x,y}=orb,dy=y-28-4*Math.sin(t*5)-25*Math.sin(Math.min(1,(t-orb.born)/.4)*Math.PI);
      g.fillStyle(0x94fbd3,.24).fillEllipse(x,y,45,13);
      l.fillStyle(0x60e6bd,.22).fillCircle(x,dy,17);
      l.lineStyle(1.2,0xbcffde,.86).strokeCircle(x,dy,11);
      l.fillStyle(0x76facc,1).fillCircle(x,dy,7);gem(l,x,dy-4,9,0xe3fff2);
    }
  }
  destroy(){this.floor.destroy();this.line.destroy();this.legend.destroy();}
}
