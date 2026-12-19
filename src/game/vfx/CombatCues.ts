import type Phaser from 'phaser';
import type {ActorViewState,CombatEvent,CombatSnapshot,VisualSettings} from '../../shared/types';
import {combatBalance} from '../../data/combatBalance';
import {keyboardLabel,type InputController} from '../combat/bindings';
import {executionTarget} from '../combat/execution';

const typeface={fontFamily:'Ashen,"Noto Sans SC","PingFang SC",sans-serif',fontStyle:'bold',stroke:'#0b101a',strokeThickness:3};
const execution=combatBalance.defense.execution;

/** A single execution bubble marks the exact body E would select. No independent countdown. */
export class CombatCues {
  private readonly world:Phaser.GameObjects.Graphics;
  private readonly trim:Phaser.GameObjects.Graphics;
  private readonly banner:Phaser.GameObjects.Text;
  private readonly hint:Phaser.GameObjects.Text;
  private ritualTime=0;
  private lastColor='';
  constructor(private scene:Phaser.Scene){
    this.world=scene.add.graphics().setName('combat:status-auras').setDepth(1812);
    this.hint=scene.add.text(0,0,'',{...typeface,fontSize:'17px',padding:{x:10,y:4}})
      .setOrigin(.5,1).setName('combat:context').setDepth(2240).setVisible(false);
    this.trim=scene.add.graphics().setName('combat:ritual-trim').setScrollFactor(0).setDepth(2250).setVisible(false);
    this.banner=scene.add.text(640,194,'仪式瓦解！',{...typeface,fontSize:'39px',color:'#ffe4a0',stroke:'#351a0d',strokeThickness:5})
      .setOrigin(.5).setScrollFactor(0).setName('combat:ritual-banner').setDepth(2251).setVisible(false);
  }
  consume(events:readonly CombatEvent[]){
    if(events.some(e=>e.type==='message'&&e.kind==='ritual-break'))this.ritualTime=1.32;
  }
  private drawBanner(dt:number,reduced:boolean){
    if(this.ritualTime<=0)return;
    this.ritualTime=Math.max(0,this.ritualTime-dt);
    const show=this.ritualTime>0,g=this.trim;
    g.clear().setVisible(show);this.banner.setVisible(show);
    if(!show)return;
    const enter=reduced?1:Math.min(1,(1.32-this.ritualTime)/.15);
    const alpha=Math.min(1, this.ritualTime/.24);
    g.setAlpha(alpha).fillStyle(0x211318,.84).fillRect(0,165,1280,58);
    g.lineStyle(1,0xd67936,.76);
    for(const y of [165,223])g.lineBetween(640-640*enter,y,640+640*enter,y);
    g.fillStyle(0xffc874,.98);
    for(const side of [-1,1]){
      const x=640+side*(132+24*enter);
      g.fillTriangle(x-6,194,x,185,x+6,194).fillTriangle(x-6,194,x,203,x+6,194);
      g.lineBetween(x+side*8,194,x+side*175,194);
    }
    this.banner.setAlpha(alpha).setScale(1+(1-enter)*.15);
  }
  private ice(a:ActorViewState){
    const g=this.world,x=a.x,y=a.y-a.z,k=Math.min(1.6,a.scale||1);
    g.fillStyle(0x50bdff,.24).fillEllipse(x,y-48*k,k*70,k*104);
    for(let i=-1;i<=1;i++){
      const ox=x+i*21*k,tip=ox+i*8*k,top=y-(i===0?115:84)*k;
      g.fillStyle(0x9ce7ff,.34).fillTriangle(ox-12*k,y-8,tip,top,ox+15*k,y-13);
      g.lineStyle(2,0xc9f6ff,.88).lineBetween(ox-12*k,y-8,tip,top);
      g.lineStyle(1,0x7fcfff,.79).lineBetween(tip,top,ox+15*k,y-13);
    }
  }
  update(s:CombatSnapshot,dt:number,settings:VisualSettings,input?:InputController|null){
    const g=this.world,p=s.player,t=s.time;
    if(g.commandBuffer.length)g.clear();
    this.drawBanner(dt,settings.reducedFlash);
    for(const a of s.enemies)if(!a.dead&&a.statuses.frozen>0)this.ice(a);
    if(p.statuses.rebound>0){
      const pulse=settings.reducedFlash?1:1+.045*Math.sin(9*t);
      g.fillStyle(0x55bfff,.21).fillEllipse(p.x,p.y-33,88*pulse,82*pulse);
      g.lineStyle(2,0x88d9ff,.92).strokeEllipse(p.x,p.y-33,88*pulse,82*pulse);
      g.lineStyle(3,0xffcb75,.96).strokeEllipse(p.x,p.y-4,105*pulse,22);
      g.lineStyle(1,0xf8e5b9,.84).strokeEllipse(p.x,p.y-4,122*pulse,30);
    }
    const down=p.statuses.reboundWindow>0&&!p.dead;
    const target=down?p:executionTarget(p,s.enemies);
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
    g.fillStyle(finale?0x872119:0x15202c,.96).fillRoundedRect(x-half,y-h,2*half,h,5);
    g.lineStyle(finale?2:1,trim,.98).strokeRoundedRect(x-half,y-h,2*half,h,5);
    g.fillStyle(trim,.98).fillTriangle(x-6,y,x+6,y,x,y+6);
    this.hint.setPosition(x,y);
    if(!g.visible)g.setVisible(true);
  }
  destroy(){this.world.destroy();this.trim.destroy();this.hint.destroy();this.banner.destroy();}
}
