import type Phaser from 'phaser';
import type {ActorViewState,CombatEvent,CombatSnapshot,VisualSettings} from '../../shared/types';
import {combatBalance} from '../../data/combatBalance';
import {keyboardLabel,type InputController} from '../combat/bindings';
import {executionTarget} from '../combat/execution';
import {SKILL_SPECTACLE,freezeBrush} from './SkillSpectacle';
import {frostClasp} from './elementalInk';

const typeface={fontFamily:'Ashen,"Noto Sans SC","PingFang SC",sans-serif',fontStyle:'bold',stroke:'#0b101a',strokeThickness:3};
const execution=combatBalance.defense.execution;

/** A single execution bubble marks the exact body E would select. No independent countdown. */
export class CombatCues {
  private readonly world:Phaser.GameObjects.Graphics;
  private readonly trim:Phaser.GameObjects.Graphics;
  private readonly banner:Phaser.GameObjects.Text;
  private readonly hint:Phaser.GameObjects.Text;
  private ritualTime=0;
  // One reusable ground pen; never draw through a weapon/body or the M2 warning channel.
  private linkRing?:Phaser.GameObjects.Graphics;
  private armedLink?:{id:string;start:number;end:number};
  private lastColor='';
  // The visual host supplies already-painted coordinates. Isolated combat cues
  // can use their logical anchors without initializing the entire GPU renderer.
  constructor(private scene:Phaser.Scene,private headAt?:(uid:string)=>{x:number;y:number}|undefined){
    this.world=scene.add.graphics().setName('combat:status-auras').setDepth(1812);
    this.hint=scene.add.text(0,0,'',{...typeface,fontSize:'17px',padding:{x:10,y:4}})
      .setOrigin(.5,1).setName('combat:context').setDepth(2240).setVisible(false);
    this.trim=scene.add.graphics().setName('combat:ritual-trim').setScrollFactor(0).setDepth(2250).setVisible(false);
    this.banner=scene.add.text(640,194,'仪式瓦解！',{...typeface,fontSize:'39px',color:'#ffe4a0',stroke:'#351a0d',strokeThickness:5})
      .setOrigin(.5).setScrollFactor(0).setName('combat:ritual-banner').setDepth(2251).setVisible(false);
  }
  consume(events:readonly CombatEvent[]){
    for(const e of events){
      if(e.type==='message'&&e.kind==='ritual-break')this.ritualTime=1.32;
      if(e.type!=='action'||e.actorId!=='player')continue;
      if(e.phase==='class-link-ready'&&e.moveId&&e.duration)this.armedLink={id:e.moveId,start:e.time,end:e.time+e.duration};
      if(e.phase==='class-link')this.armedLink=undefined;
    }
  }
  private drawLinkRing(s:CombatSnapshot,settings:VisualSettings){
    const arm=this.armedLink,p=s.player;
    if(!arm||s.time<arm.start||s.time>=arm.end||!s.activeFollowSkillIds?.includes(arm.id)||p.dead||s.bossTransition||s.awakening||s.complete){
      this.armedLink=undefined;
      if(this.linkRing?.visible)this.linkRing.clear().setVisible(false);
      return;
    }
    const g=this.linkRing??=this.scene.add.graphics().setName('combat:follow-foot-ring');
    const t=(s.time-arm.start)/(arm.end-arm.start);
    const still=settings.reducedFlash||!settings.effects;
    const k=still?1:1-(1-t)**3,w=57+26*k,h=w*.24;
    const opacity=still?.9:Math.min(1,(1-t)*3.4);
    // A fine elliptical gold rim on the floor, not a filled skill circle. Twin flares
    // remain identifiable from the round guard marker without relying on colour alone.
    g.clear().setVisible(true).setDepth(998+p.y);
    g.lineStyle(4,0x4a3514,.82*opacity).strokeEllipse(p.x,p.y,w,h);
    g.lineStyle(2,0xffda75,.97*opacity).strokeEllipse(p.x,p.y,w,h);
    for(const side of [-1,1]){
      const x=p.x+side*(w*.5+2);
      g.fillStyle(0xffecae,opacity).fillTriangle(x+side*5,p.y,x,p.y-2.5,x,p.y+2.5);
    }
    if(!still)g.lineStyle(1,0xffe6a0,.55*opacity).strokeEllipse(p.x,p.y,w+8,h+3);
  }
  private drawBanner(dt:number,reduced:boolean){
    if(this.ritualTime<=0)return;
    this.ritualTime=Math.max(0,this.ritualTime-dt);
    const show=this.ritualTime>0,g=this.trim;
    g.clear().setVisible(show);this.banner.setVisible(show);
    if(!show)return;
    const enter=reduced?1:Math.min(1,(1.32-this.ritualTime)/.15);
    const alpha=Math.min(1, this.ritualTime/.24);
    // Keep the centre dark behind the lettering, taper into the room at
    // the wings. The opening still needs to be visible under the banner.
    g.setAlpha(alpha);
    for(let i=0;i<4;i++)g.fillStyle(0x1b1019,.32).fillEllipse(640,194,316+i*62+128*enter,54+i*6);
    for(const side of [-1,1]){
      const x=640+side*(125+22*enter),tip=x+side*(60+108*enter);
      g.fillStyle(0xffc874,.93).fillTriangle(x-5,194,x,183,x+5,194).fillTriangle(x-5,194,x,205,x+5,194);
      g.fillStyle(0xf3b264,.92).fillTriangle(x+side*10,192,x+side*10,196,tip,194);
      for(const d of [-1,1]){
        g.fillStyle(0xefae68,.8).fillTriangle(x+side*11,194,x+side*22,194,x+side*51,194+9*d);
        g.lineStyle(1,0xe19451,.75).lineBetween(x-side*10,194+d*5,x-side*25,194+d*20)
          .lineBetween(x-side*25,194+d*20,640,194+d*29);
      }
    }
    this.banner.setAlpha(alpha).setScale(1+(1-enter)*.15);
  }
  // Frozen actors share the same frost even when a bridge, a companion
  // or a normal spell caused it. Keep the material behind the silhouette.
  private readonly banks:Phaser.GameObjects.Image[]=[];
  private ice(a:ActorViewState,index:number,settings:VisualSettings){
    const x=a.x,y=a.y-a.z,scale=Math.min(1.6,a.scale||1);
    const prone=a.pose==='knockdown'||a.statuses.down>0;
    const opacity=Math.min(1,a.statuses.frozen*7)*(settings.reducedFlash?.67:1);
    const width=(prone?81:51)*scale,height=(prone?44:99)*scale;
    const turn=a.statuses.frozen+x*.012;
    frostClasp(this.world,x,y,width,height,turn,opacity,settings.effects);
    if(!settings.effects||!this.scene.textures?.exists(SKILL_SPECTACLE))return index;
    let bank=this.banks[index];
    if(!bank){
      bank=this.scene.add.image(0,0,SKILL_SPECTACLE,freezeBrush).setName('combat:frost-bank').setOrigin(.5,.92);
      this.banks.push(bank);
    }
    bank.setVisible(true).setPosition(x,y-1).setDepth(999+a.y).setFlipX(a.dir<0)
      .setDisplaySize(width*2.62,height*.83+16).setRotation(.09*Math.sin(turn)).setAlpha(opacity*.73);
    return index+1;
  }
  update(s:CombatSnapshot,dt:number,settings:VisualSettings,input?:InputController|null){
    const g=this.world,p=s.player,t=s.time;
    if(g.commandBuffer.length)g.clear();
    this.drawBanner(dt,settings.reducedFlash);this.drawLinkRing(s,settings);
    // Flag silhouettes carry meaning even with effects off or in grayscale.
    // One existing batched pen, anchored to each body's current painted head.
    for(const a of s.enemies)if(!a.dead&&(a.routRole==='core'&&!a.statuses.standardLowered||a.statuses.routed>0)){
      const head=this.headAt?.(a.uid);
      const x=Math.round(head?.x??a.x),y=Math.round((head?.y??a.y-a.z-83*(a.scale||1))-14);
      const broken=a.routRole!=='core',ink=0x231f26,cloth=broken?0xdbb3a0:0xf4d581;
      g.lineStyle(4,ink,.98).lineBetween(x-7,y+4,x-7,y-10);
      g.lineStyle(2,cloth,1).lineBetween(x-7,y+4,x-7,y-10);
      if(broken){
        g.fillStyle(ink,1).fillTriangle(x-7,y-12,x+3,y-11,x-7,y);
        g.fillStyle(cloth,1).fillTriangle(x-6,y-10,x+1,y-10,x-6,y-3);
        g.fillStyle(ink,1).fillTriangle(x+4,y-6,x+12,y-4,x+2,y+4);
        g.fillStyle(cloth,1).fillTriangle(x+5,y-4,x+9,y-4,x+4,y+1);
      }else{
        g.fillStyle(ink,1).fillTriangle(x-7,y-12,x+13,y-8,x-7,y+1);
        g.fillStyle(cloth,1).fillTriangle(x-6,y-10,x+8,y-8,x-6,y-2);
      }
    }
    let used=0;
    for(const a of s.enemies)if(!a.dead&&a.statuses.frozen>0)used=this.ice(a,used,settings);
    for(let i=used;i<this.banks.length;i++)this.banks[i].setVisible(false);
    if(p.statuses.rebound>0){
      const pulse=settings.reducedFlash?1:1+.045*Math.sin(9*t);
      g.fillStyle(0x55bfff,.21).fillEllipse(p.x,p.y-33,88*pulse,82*pulse);
      g.lineStyle(2,0x88d9ff,.92).strokeEllipse(p.x,p.y-33,88*pulse,82*pulse);
      g.lineStyle(3,0xffcb75,.96).strokeEllipse(p.x,p.y-4,105*pulse,22);
      g.lineStyle(1,0xf8e5b9,.84).strokeEllipse(p.x,p.y-4,122*pulse,30);
    }
    const down=p.statuses.reboundWindow>0&&!p.dead;
    const target=s.bossTransition?undefined:down?p:executionTarget(p,s.enemies);
    // The HUD keeps the opening timer. Hold the in-world key prompt until
    // the finishing stroke releases control and the target is visible again.
    if(!target||p.statuses.rebound>0||(!down&&s.awakening)||p.action?.id==='boss_execute'){
      if(this.hint.visible)this.hint.setVisible(false);
      const hasWorld=g.commandBuffer.length>0;if(g.visible!==hasWorld)g.setVisible(hasWorld);
      return;
    }
    const finale=!down&&target.statuses.bossCollapse<=execution.finale+1e-7;
    const msg=down?'长按 '+keyboardLabel('dodge',input)+' 受身':'按 '+keyboardLabel('interact',input)+
      (finale?' 压轴处决 +'+Math.round((execution.bonus-1)*100)+'%':' 处决');
    if(this.hint.text!==msg)this.hint.setText(msg);
    const color=down?'#c3ecff':finale?'#ffe390':'#fff0d0';
    if(this.lastColor!==color){this.hint.setColor(color);this.lastColor=color;}
    const pulse=finale&&!settings.reducedFlash?1+.045*Math.sin(t*13):1;
    this.hint.setVisible(true).setScale(pulse);
    const cam=this.scene.cameras.main,half=this.hint.displayWidth/2+7;
    const x=Math.max(cam.worldView.left+half,Math.min(cam.worldView.right-half,target.x));
    const y=target.y-target.z-(down?96:Math.max(105,105*target.scale)),h=this.hint.displayHeight;
    const trim=down?0x95e3ff:finale?0xffad4a:0xf3c681;
    const r=half-11,mid=y-h*.5;
    g.fillStyle(finale?0x651c16:0x13212a,.94).beginPath().moveTo(x-half,mid)
      .lineTo(x-r,y-h+2).lineTo(x,y-h-2).lineTo(x+r,y-h+2).lineTo(x+half,mid)
      .lineTo(x+r,y-2).lineTo(x,y+2).lineTo(x-r,y-2).closePath().fillPath();
    g.lineStyle(finale?1.8:1.2,trim,.93);
    for(const d of [-1,1]){
      g.lineBetween(x,mid+d*(h*.5+2),x+r,mid+d*(h*.5-2));
      g.lineBetween(x,mid+d*(h*.5+2),x-r,mid+d*(h*.5-2));
      g.fillStyle(trim,.92).fillTriangle(x+d*half,mid,x+d*r,mid-5,x+d*r,mid+5);
    }
    g.fillStyle(trim,.98).fillTriangle(x-6,y,x+6,y,x,y+7);
    this.hint.setPosition(x,y);
    if(!g.visible)g.setVisible(true);
  }
  destroy(){this.linkRing?.destroy();for(const bank of this.banks)bank.destroy();this.world.destroy();this.trim.destroy();this.hint.destroy();this.banner.destroy();}
}
