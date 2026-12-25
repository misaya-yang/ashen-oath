import {biomeInk} from '../vfx/BiomeTellInk';
import {GroundEtching} from '../vfx/GroundEtching';
import {EncounterMarks} from './EncounterMarks';
import {surf} from '../vfx/FieldInk';
import Phaser from 'phaser';
import type {CombatSnapshot} from '../../shared/types';

/** World-space signals, kept out of the HUD and out of combat logic.
 * Both halves of the pulse and both tether endpoints come from the live sim. */
export class FieldMarks {
 private ground:Phaser.GameObjects.Graphics;private cord:Phaser.GameObjects.Graphics;private label:Phaser.GameObjects.Text;private dirty=false;
 private encounter:EncounterMarks;
 private etching:GroundEtching;
 constructor(private s:Phaser.Scene){
  this.encounter=new EncounterMarks(s);
  this.etching=new GroundEtching(s,857);
  this.ground=s.add.graphics().setName('room-order:floor').setDepth(860);
  this.cord=s.add.graphics().setName('room-order:seam').setDepth(1802);
  this.label=s.add.text(0,0,'',{fontFamily:'"Noto Sans SC","Microsoft YaHei",sans-serif',fontSize:'15px',fontStyle:'bold',color:'#e0f8f1',stroke:'#13272c',strokeThickness:4,padding:{x:5,y:2}})
    .setOrigin(.5,1).setDepth(1820).setName('room-order:live').setVisible(false);
 }
 private title(s:string,x:number,y:number){
  if(this.label.text!==s)this.label.setText(s);this.label.setVisible(true).setPosition(x,y);
 }
 update(s:CombatSnapshot){
  this.encounter.update(s);this.etching.clear();
  const q=s.roomPressure;if(!q&&!s.biomeTell){if(this.dirty){this.ground.clear();this.cord.clear();this.label.setVisible(false);this.dirty=false;}return;}
  this.dirty=true;const g=this.ground.clear(),l=this.cord.clear();
  if(s.biomeTell){
   const {scrollX,width}=this.s.cameras.main;
   const soft=!!this.s.registry.get('ash:reducedFlash'),detailed=!!this.s.registry.get('ash:combatEffects');
   const hint=biomeInk(g,s.biomeTell,s.time,scrollX+width*.5,soft,detailed?this.etching:undefined);
   if(hint&&!q){
    const mid=scrollX+width*.5,x=s.player.x+(s.player.x<mid?156:-156);
    this.title(hint,Math.max(scrollX+130,Math.min(scrollX+width-130,x)),308);
   }else if(!q)this.label.setVisible(false);
  }
  if(!q)return;
  if(q.kind==='salt-sluice'){
   const active=q.stage==='surge',seam=q.far?q.bottom:q.top,loc=Math.max(q.left+132,Math.min(q.right-140,s.player.x+80)),width=q.right-q.left,h=q.bottom-q.top;
   const {left,right}=q;
   const toward=q.far?-1:1;
   surf(g,left,right,seam,h*toward,s.time,active?1:.64+.34*q.progress,this.etching);
   surf(g,left,right,seam+h*toward,-h*toward*.62,s.time,.56,this.etching);
   const moving=q.right-q.progress*width,rail=q.top+h*.52;
   if(active){
    for(let i=0;i<15;i++){
     const x=moving+Math.sin(i*17.02)*88,y=rail+Math.cos(i*23.43)*h*.4;
     if(x>q.left&&x<q.right)g.lineStyle(1.7,0xccffff,.66).lineBetween(x+9,y+toward*6,x,y).fillStyle(0xddffff,.79).fillCircle(x,y,1.7);
    }
   }else for(let i=Math.ceil(left/118);i*118<right;i++){
    const ripple=Math.cos(s.time*4+i*2.4),x=i*118-42*q.progress,y=rail+ripple*h*.13;
    g.lineStyle(1.4,0xb8f8f6,.66).lineBetween(x+24,y-3*ripple,x,y).fillStyle(0xd6fefd,.72).fillCircle(x,y,1.75);
   }
   const side=q.far?'后道':'前道',dry=q.far?'前道':'后道';
   const hit={air:'跃过闸潮',slipped:'避开水头',braced:'挡住水势',dry:'干道避潮',swept:'潮水推退'};
   const word=active?(q.outcome?hit[q.outcome]:'闸潮已至'):side+'进水 · 换'+dry+'、跳或挡';
   this.title(word,loc,seam+(q.far?1:-1)*24);return;
  }
  const a=s.enemies.find(e=>e.uid===q.from),b=s.enemies.find(e=>e.uid===q.to);
  if(!a||!b||a.dead||b.dead){this.label.setVisible(false);return;}
  const x1=a.x,y1=a.y-a.z-64,x2=b.x,y2=b.y-b.z-51,dy=y2-y1;
  const at=(t:number)=>({x:x1+(x2-x1)*t,y:y1+dy*t+Math.sin(t*Math.PI)*18});
  if(q.stage!=='broken'){
   const tmax=q.stage==='bound'?1:Math.max(.02,q.progress);
   const line=(n:number,col:number,alpha:number)=>{l.lineStyle(n,col,alpha).beginPath().moveTo(x1,y1);
    for(let i=1;i<=12;i++){const p=at(tmax*i/12);l.lineTo(p.x,p.y);}l.strokePath();};
   line(5,0x223e56,.86);line(2.4,0xbfe9fd,.94);
   for(let i=0;i<3;i++){const t=(s.time*.58+i/3)%1;if(t>tmax)continue;const p=at(t);
    l.fillStyle(0xf4dfa6,.98).fillTriangle(p.x-3,p.y,p.x,p.y-3,p.x+3,p.y).fillTriangle(p.x-3,p.y,p.x,p.y+3,p.x+3,p.y);}
   l.lineStyle(2,0xc8effc,.8).strokeEllipse(x2,y2,22,33);
  }
  // A short reminder only while it can change the player's next target.
  this.title(q.stage==='broken'?'护线断开':q.stage==='bound'?'打祭者，或拉开冲锋手':'祭者正在系护线',Math.max(140,Math.min(s.width-140,(x1+x2)/2)),Math.min(y1,y2)-30);
 }
 destroy(){this.etching.destroy();this.encounter.destroy();this.label.destroy();this.cord.destroy();this.ground.destroy();}
}
