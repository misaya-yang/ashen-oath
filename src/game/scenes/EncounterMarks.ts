import {fracture,judgment,portcullis,terrain} from '../vfx/BossTerrain';
import type Phaser from 'phaser';
import type {CombatSnapshot} from '../../shared/types';
import type {FieldMark} from '../combat/EncounterField';

type Ink=Phaser.GameObjects.Graphics;
const tint:Record<FieldMark['kind'],number>={
  salvo:0xffba55,pincer:0xf36d5b,judgment:0xff7254,
  order:0xf09c51,reprisal:0xff744d,gate:0xffac62,bells:0xffde88,quake:0xff795b,sunder:0xf4a278,thorns:0xe79a74,resonance:0xf7ce89,tide:0x71f7ee,frost:0xbbebff,star:0xffb45c,rift:0xd5a2ff,
  cinder:0xff7052,shell:0xffb24c,shock:0xff8273,chain:0xcab6ff,
};
const tau=Math.PI*2;
function gem(g:Ink,x:number,y:number,r:number,c:number){
  g.fillStyle(c,1).fillTriangle(x-r*.54,y,x,y-r,x+r*.54,y).fillTriangle(x-r*.54,y,x,y+r,x+r*.54,y);
}
function bars(g:Ink,m:FieldMark,color:number,t:number,detailed:boolean){
  const {x,y,rx,ry}=m,l=x-rx,r=x+rx;
  g.fillStyle(color,m.live?.17:.08).fillRect(l,y-ry,rx*2,ry*2);
  if(m.kind==='thorns'){
    const side=m.guest?0:x<rx+1?1:-1,lip=x+side*rx;
    g.lineStyle(2,color,.87).lineBetween(lip,y-ry,lip,y+ry);
    if(detailed)return;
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
  if(detailed)return;
  for(let px=l+6;px<r-6;px+=21){
    const v=Math.sin(t*4+px*.073)*3.6;
    if(m.kind==='tide'){
      const py=m.guest?y:y+(y<449?1:-1)*(ry-6);
      g.lineStyle(2,color,.72).lineBetween(px,py+v,px+17,py+Math.sin(t*4+(px+17)*.073)*3.6);
    }else g.lineStyle(1.5,color,.76).lineBetween(px-4,y-14+v,px+13,y+14+v);
  }
}
function seal(g:Ink,l:Ink,m:FieldMark,t:number,soft:boolean,detailed:boolean,viewX:number){
  const {x,y,rx,ry,progress:q}=m;
  const c=m.turned?0x95ffcf:m.kind==='order'&&m.element==='arcane'?0xea9aff:m.element==='ice'?0x9ee4ff:tint[m.kind];
  if(detailed)terrain(g,l,m,t,viewX,soft?.59:1);
  if(m.kind==='tide'||m.kind==='thorns'||m.kind==='chain'||m.kind==='frost'){
    bars(g,m,c,t,detailed);return;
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
  if(m.kind==='order'){
    for(const side of [-1,1]){
      const u=x+side*rx*(1-q),v=y-7;
      g.lineStyle(3,c,.88).lineBetween(u+side*17,v-10,u,v).lineBetween(u,v,u+side*17,v+10);
      if(m.live&&!m.turned)l.fillStyle(c,soft?.4:.78).fillTriangle(x-8,y,x+8,y,x+side*36,y-68);
    }
  }else if(m.kind==='reprisal'){
    for(let i=0;i<6;i++){
      const angle=i*tau/6,dx=Math.cos(angle),dy=Math.sin(angle);
      const u=x+rx*dx*(1-.44*q),v=y+ry*dy*(1-.44*q);
      if(!m.live){
        g.lineStyle(3,c,.9).lineBetween(u+dx*18,v+dy*9,u,v);
        gem(g,u,v,7,0xffe7af);
      }else{
        const h=i%2?49:73;
        l.fillStyle(c,soft?.42:.74).fillTriangle(u-9,v,u+9,v,u+dx*14,v-h);
        l.lineStyle(2,0xffeac0,.88).lineBetween(u,v,u+dx*14,v-h);
      }
    }
  }else if(!detailed&&m.kind==='rift'){
    l.lineStyle(3,c,.7).beginPath().moveTo(x+8,y-111).lineTo(x-11,y-62).lineTo(x+1,y-46).lineTo(x-3,y).strokePath();
    l.fillStyle(0x281a43,.95).fillTriangle(x+5,y-104,x-8,y-32,x+15,y-51);
  }else if(!detailed&&m.kind==='star'&&!m.live){
    const dy=y-21-130*Math.max(0,1-q*3);
    l.fillStyle(c,.24).fillCircle(x,dy,21);gem(l,x,dy,17,c);gem(l,x,dy,10,0xffefc2);
    l.lineStyle(1,c,.84).strokeCircle(x,dy,22);
  }else if(!detailed&&m.kind==='resonance'){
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
    const detailed=this.scene.registry.get('ash:combatEffects')===true;
    this.dirty=true;
    for(const m of field.marks){
      if(m.kind==='salvo'||m.kind==='pincer'||m.kind==='judgment'){
        const across=m.rx<m.ry;
        const source=enemies.find(a=>a.uid===m.owner);
        const c=m.turned?0x93ffda:tint[m.kind],q=m.progress;
        const span=across?m.ry:Math.min(m.rx,760),half=across?m.rx:m.ry;
        const cx=across?m.x:Math.max(span,Math.min(width-span,player.x)),cy=m.y;
        const alpha=soft?.62:1;
        const line=(along:number,offset:number,length:number,delta:number)=>{
          const x=across?cx+offset:cx+along,y=across?cy+along:cy+offset;
          g.lineBetween(x,y,x+(across?delta:length),y+(across?length:delta));
        };
        g.fillStyle(c,(m.live?.36:.08+.11*q)*alpha);
        g.fillRect(across?cx-half:cx-span,across?cy-span:cy-half,across?half*2:span*2,across?span*2:half*2);
        for(const sign of [-1,1]){
          g.lineStyle(5,0x180c12,.86);line(-span,sign*half,2*span,0);
          g.lineStyle(2,c,.96);line(-span,sign*half,2*span,0);
          g.lineStyle(m.live?6:2,0xffeda1,alpha*.87);
          for(let j=-span+12;j<span-12;j+=across?36:62){
            const edge=sign*(half-6)*(1-q);
            line(j,edge,9,sign*5);line(j,edge,-9,sign*5);
          }
        }
        if(source&&!m.live){
          const y=source.y-source.z-(source.boss?166:117);
          gem(l,source.x,y,12,c);gem(l,source.x,y,6,0xfff4c7);
          if(!source.boss)l.lineStyle(1.6,c,.76).lineBetween(source.x,y+13,source.x,y+25);
        }
        if(source?.boss&&detailed&&m.kind==='judgment'){
          judgment(g,l,m,source.definitionId,cx,cy,alpha);
        }else if(m.live&&!m.turned){
          for(let i=-4;i<=4;i++){
            const x=across?cx+i*half/5:cx+i*121,y=across?cy+i*24:cy;
            l.fillStyle(c,.82*alpha).fillTriangle(x-6,y+10,x+6,y-4,x+(across?-41:52),y-112+13*(i%3));
            l.lineStyle(2,0xffefc3,.87*alpha).lineBetween(x,y,x+(across?-41:52),y-112+13*(i%3));
          }
        }
      }else if(m.kind==='sunder'||m.kind==='quake'){
        const {x,y,rx,ry,progress:q,live}=m,c=tint[m.kind],flash=soft?.75:1;
        const left=Math.max(x-rx,player.x-780),right=Math.min(x+rx,player.x+780);
        const visibleWidth=right-left;
        g.fillStyle(c,flash*(live?.24:.08+q*.065)).fillRect(left,y-ry,visibleWidth,ry*2);
        for(const sign of [-1,1]){
          const edge=y+sign*ry;
          g.lineStyle(5,0x28141e,.84).lineBetween(left,edge,right,edge);
          g.lineStyle(1.6,c,.9).lineBetween(left,edge,right,edge);
        }
        if(detailed)fracture(g,l,m,left,right,flash);
        else for(let u=left,prior=y;u<right;u+=27){
          const n=Math.cos(u*.194+(m.beat??1)*2.1),next=y+n*ry*.34;
          g.lineStyle(live?3.2:1.35,c,flash*(live?.94:.62)).lineBetween(u,prior,Math.min(right,u+27),next);prior=next;
          if(live&&Math.round(u/27)%3===0){
            const h=ry*(.50+.42*Math.abs(n));
            l.fillStyle(0x291921,.90).fillTriangle(u-8,y+6,u+n*8,y-h,u+12,y+7);
            l.lineStyle(2,c,flash*.91).lineBetween(u-8,y+6,u+n*8,y-h).lineBetween(u+n*8,y-h,u+12,y+7);
          }
        }
        g.lineStyle(3,live?0xffedd8:c,flash*.88)
          .lineBetween(player.x-82,y+ry+8,player.x-82+164*q,y+ry+8);
      }else if(m.kind==='gate'||m.kind==='bells'){
        seal(g,l,m,t,soft,detailed,player.x);
        const {x,y,rx,ry,progress:q,live}=m,c=tint[m.kind];
        if(m.kind==='gate'){
          // Moving bars indicate the timing, not a wider collision footprint.
          for(const sign of [-1,1]){
            const shutter=x+sign*rx*(.18+.82*(1-q));
            const available=ry*Math.sqrt(Math.max(0,1-((shutter-x)/rx)**2));
            if(detailed)portcullis(l,shutter,y,sign,q,soft?.58:.89);
            else for(let i=0;i<4;i++){
              const py=y+(i-1.5)*available*.50;
              l.lineStyle(6,0x2a1922,.95).lineBetween(shutter,py,shutter,py-83);
              l.lineStyle(2,c,soft?.72:.91).lineBetween(shutter,py,shutter,py-83);
              gem(l,shutter,py-84,6,0xffdcad);
            }
          }
        }else{
          const lamp=enemies.find(a=>!a.dead&&a.visualId==='votive'&&(m.lampId?a.uid===m.lampId:a.x===x&&a.y===y));
          if(lamp){
            const h=86+(live?8:Math.sin(t*6)*4);
            const lx=lamp.x,ly=lamp.y;
            if(m.lampId){
              // Floating notes lead to the circle. Only the circle hits.
              for(let i=0;i<5;i++){
                const f=(q*2+i/5)%1;
                gem(l,lx+(x-lx)*f,ly-h+(y-ly+h)*f-Math.sin(f*Math.PI)*34,3.5,c);
              }
            }
            l.lineStyle(2,c,.85).lineBetween(lx,ly-31,lx,ly-h);
            gem(l,lx,ly-h,9,0xfff1c1);
            g.lineStyle(2,c,.83).strokeEllipse(lx,ly,64,23);
          }
        }
        g.lineStyle(3,c,.94).lineBetween(x-rx*.60,y+ry+8,x+rx*.60*(2*q-1),y+ry+8);
      }else seal(g,l,m,t,soft,detailed,player.x);
    }
    const head=field.marks.find(m=>m.guest&&!m.live||m.kind==='star'&&!m.live);
    if(head){
      const caption=head.guest??'击破星核 · 反噬';
      if(this.legend.text!==caption)this.legend.setText(caption);
      const wide=head.kind==='quake'||head.kind==='sunder'||head.kind==='salvo'||head.kind==='pincer'||head.kind==='judgment';
      const anchored=head.kind==='gate'||head.kind==='bells'||head.kind==='reprisal'||head.kind==='order';
      this.legend.setPosition(Math.max(136,Math.min(width-136,wide?player.x:head.x)),
        wide?player.y-143:head.y-(anchored?119:47)).setVisible(true);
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
