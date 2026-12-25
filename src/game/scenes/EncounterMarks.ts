import {shortRitualCue} from '../../shared/battlePrompts';
import {cinders,GroundEtching} from '../vfx/GroundEtching';
import {fracture,judgment,portcullis,terrain} from '../vfx/BossTerrain';
import {bossDyes,brush,point} from '../vfx/BossBrush';
import {bank,halo,snare,surf,volatileCore,volley} from '../vfx/FieldInk';
import type Phaser from 'phaser';
import type {CombatSnapshot} from '../../shared/types';
import type {FieldMark} from '../combat/EncounterField';

type Ink=Phaser.GameObjects.Graphics;
const tint:Record<FieldMark['kind'],number>={
  pyre:0xff6544,salvo:0xffba55,pincer:0xf36d5b,judgment:0xff7254,
  order:0xf09c51,reprisal:0xff744d,gate:0xffac62,bells:0xffde88,quake:0xff795b,sunder:0xf4a278,thorns:0xe79a74,resonance:0xf7ce89,tide:0x71f7ee,frost:0xbbebff,star:0xffb45c,rift:0xd5a2ff,
  cinder:0xff7052,shell:0xffb24c,shock:0xff8273,chain:0xcab6ff,
};
const tau=Math.PI*2;
function gem(g:Ink,x:number,y:number,r:number,c:number){
  g.fillStyle(c,1).fillTriangle(x-r*.54,y,x,y-r,x+r*.54,y).fillTriangle(x-r*.54,y,x,y+r,x+r*.54,y);
}
function bars(g:Ink,m:FieldMark,color:number,t:number,detailed:boolean,viewX:number,alpha:number,wash?:GroundEtching){
  const {x,y,rx,ry}=m,heat=alpha*(m.live?1:.61+.37*m.progress);
  if(m.kind==='chain'){snare(g,m,heat,wash);return;}
  if(m.kind==='thorns'){
    for(const d of [-1,1]){
      if(!m.guest&&d!==(x<=rx+1?1:-1))continue;
      const lip=x+d*rx;
      bank(g,y-ry,y+ry,lip,-d*rx,true,color,0xffce85,heat,wash);
      if(!detailed)for(let i=0;i<9;i++){
        const py=y-ry+i*ry*2/9,q=12+6*Math.sin(t*3+i);
        g.fillStyle(color,heat*.72).fillTriangle(lip,py+7,lip-d*q,py+17,lip,py+12);
        g.lineStyle(2,color,heat*.69).lineBetween(lip,py+8,lip-d*q*2,py+18);
      }
    }
    return;
  }
  const left=Math.max(x-rx,viewX-780),right=Math.min(x+rx,viewX+780);
  if(right<=left)return;
  for(const d of [-1,1]){
    if(m.kind==='tide')surf(g,left,right,y+d*ry,-d*ry,t,heat,wash);
    else{
      bank(g,left,right,y+d*ry,-d*ry,false,color,0xdeffff,heat,wash);
      const lip=x+d*rx;
      if(lip>=left&&lip<=right){
        // A frost bank turns inwards at its end rather than joining the
        // two long shores into a solid rectangle.
        const turn=Math.min(27,rx*.31);
        cinders(g,lip,y-ry,0,2*ry,d*turn,color,0xdeffff,heat,wash);
        g.lineStyle(1.8,0xdeffff,heat).lineBetween(lip-d*turn*.33,y+ry*.24,lip,y)
          .lineBetween(lip,y,lip-d*turn*.33,y-ry*.24);
      }
    }
  }
  if(!detailed&&m.kind==='frost')for(let px=Math.ceil((left+8)/35)*35;px<right-18;px+=35){
    const py=y+ry*Math.sin(px*.43)*.38,tilt=14*Math.cos(px*.118);
    const h=(m.live?34:12*m.progress+5)*(1+.39*Math.sin(px*.61));
    g.lineStyle(2.3,color,.86).lineBetween(px,py,px+tilt,py-h);
    g.lineStyle(1.3,0xd4ffff,.72).lineBetween(px+4,py+2,px+tilt*.55,py-h*.57);
  }
}
function seal(g:Ink,l:Ink,m:FieldMark,t:number,soft:boolean,detailed:boolean,viewX:number,wash?:GroundEtching){
  const {x,y,rx,ry,progress:q}=m;
  const c=m.turned?0x95ffcf:m.kind==='order'&&m.element==='arcane'?0xea9aff:m.element==='ice'?0x9ee4ff:tint[m.kind];
  const alpha=soft?.68:1;
  if(detailed)terrain(g,l,m,t,viewX,alpha);
  if(m.kind==='tide'||m.kind==='thorns'||m.kind==='chain'||m.kind==='frost'){
    bars(g,m,c,t,detailed,viewX,alpha,wash);return;
  }
  halo(g,m,c,alpha,wash);
  if(m.kind==='pyre'){
    const color=m.turned?bossDyes.tidalwidow:bossDyes.sunbeast;
    const count=detailed?9:4;
    for(let i=0;i<count;i++){
      const ang=i*tau/count+t*.82,swirl=Math.sin(2.8*i+t*6),size=m.live?.85:.31+.67*(1-q);
      const u=x+rx*Math.cos(ang)*size,v=y+ry*Math.sin(ang)*size;
      const dy=m.live?73+swirl*48:11+q*18+swirl*5,dx=13*swirl;
      brush(m.live?l:g,color,alpha*.84,m.live?10:3,point(u,v),point(u+dx,v-dy*.5),point(u-dx,v-dy*.65),point(u+dx,v-dy),6);
    }
  }else if(m.kind==='order'){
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
  }else if(m.kind==='cinder')volatileCore(l,m,t,alpha);
  if(!soft&&m.live)for(let i=0;i<14;i++){
    const f=(i*37/14+t*1.5)%1,ang=i*tau/14,px=x+rx*.85*Math.cos(ang),py=y+ry*.84*Math.sin(ang);
    l.lineStyle(2,c,.86*(1-f)).lineBetween(px,py-f*42,px+4,py-f*42-9);
  }
}

/** One floor layer and one ink layer per combat scene. No scene-per-projectile
 * tweens, browser clocks, randomised warning footprints or background mutations. */
export class EncounterMarks {
  private etching:GroundEtching;
  private floor:Ink;
  private line:Ink;
  private legend:Phaser.GameObjects.Text;
  private dirty=false;
  constructor(private scene:Phaser.Scene){
    this.etching=new GroundEtching(scene,855);
    this.floor=scene.add.graphics().setDepth(859).setName('field:ground');
    this.line=scene.add.graphics().setDepth(1801).setName('field:ink');
    this.legend=scene.add.text(0,0,'',{fontFamily:'"Noto Sans SC","Microsoft YaHei",sans-serif',fontSize:'15px',
      fontStyle:'bold',color:'#fae5c5',stroke:'#160f21',strokeThickness:4}).setOrigin(.5,1).setDepth(1818).setVisible(false);
  }
  update({field,enemies,time:t,width,player}:CombatSnapshot){
    this.etching.clear();
    if(!field||(!field.marks.length&&!field.dew.length&&!field.bonds.length)){
      if(this.dirty){this.line.clear();this.floor.clear();this.legend.setVisible(false);this.dirty=false;}
      return;
    }
    const g=this.floor.clear(),l=this.line.clear(),soft=!!this.scene.registry.get('ash:reducedFlash');
    const detailed=this.scene.registry.get('ash:combatEffects')===true;
    const wash=detailed?this.etching:undefined;
    const camera=this.scene.cameras.main,viewX=camera.scrollX+camera.width*.5;
    this.dirty=true;
    for(const m of field.marks){
      if(m.kind==='salvo'||m.kind==='pincer'||m.kind==='judgment'){
        const source=enemies.find(a=>a.uid===m.owner);
        const c=m.turned?0x93ffda:tint[m.kind],alpha=soft?.74:1;
        const custom=source?.boss&&detailed&&m.kind==='judgment'&&bossDyes[source.definitionId];
        volley(g,l,m,Math.max(m.x-m.rx,viewX-780),Math.min(m.x+m.rx,viewX+780),c,alpha,!!custom,wash);
        if(source&&!m.live){
          const y=source.y-source.z-(source.boss?166:117);
          gem(l,source.x,y,12,c);gem(l,source.x,y,6,0xfff4c7);
          if(!source.boss)l.lineStyle(1.6,c,.76).lineBetween(source.x,y+13,source.x,y+25);
        }
        if(custom){
          judgment(g,l,m,source.definitionId,alpha);
        }
      }else if(m.kind==='sunder'||m.kind==='quake'){
        const {x,y,rx,ry,progress:q,live}=m,c=tint[m.kind],flash=soft?.75:1;
        const left=Math.max(x-rx,viewX-780),right=Math.min(x+rx,viewX+780);
        if(right<=left)continue;
        for(const d of [-1,1])bank(g,left,right,y+d*ry,-d*ry,false,c,0xffc68d,flash*(live?1:.62+.37*q),wash);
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
        if(!live)for(const d of [-1,1]){
          const seam=y+d*ry*(1-q);
          for(let i=Math.ceil(left/103);i*103<right-21;i++){
            const spin=Math.sin(i*2.8+d*3+q*5),px=i*103+19*spin;
            const y=seam+d*ry*(q*.13)*spin;
            g.lineStyle(1.74,0xffd298,flash*(.61+.19*spin)).lineBetween(px-8*spin,y+d*5,px,y).fillStyle(0xffe3bd,.86*flash).fillCircle(px,y,1.5);
          }
        }
      }else if(m.kind==='gate'||m.kind==='bells'){
        seal(g,l,m,t,soft,detailed,viewX,wash);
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
      }else seal(g,l,m,t,soft,detailed,viewX,wash);
    }
    const head=field.marks.find(m=>m.guest&&!m.live||m.kind==='star'&&!m.live);
    if(head){
      const caption=head.guest?shortRitualCue(head.guest):'击破星核';
      if(this.legend.text!==caption)this.legend.setText(caption);
      const wide=head.kind==='quake'||head.kind==='sunder'||head.kind==='salvo'||head.kind==='pincer'||head.kind==='judgment';
      const anchored=head.kind==='pyre'||head.kind==='gate'||head.kind==='bells'||head.kind==='reprisal'||head.kind==='order';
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
        g.lineStyle(1.4,color,.52).strokeEllipse(to.x,to.y,56,17);
        l.fillStyle(color,.03).fillEllipse(to.x,y2,64,82);
        l.lineStyle(1.4,color,.50).strokeEllipse(to.x,y2,64,82);
      }
      l.lineStyle(twin?2:1,color,twin?.8:.30).lineBetween(from.x,y1,to.x,y2);
      const count=twin?3:2;
      for(let i=0;i<count;i++){
        const q=(t*.73+i/count)%1;
        gem(l,from.x+q*(to.x-from.x),y1+q*(y2-y1),twin?5:2.6,color);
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
  destroy(){this.etching.destroy();this.floor.destroy();this.line.destroy();this.legend.destroy();}
}
