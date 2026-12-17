import type Phaser from 'phaser';
import {residentCall} from '../../domain/residentVoice';
import type {Campaign} from '../../domain/Campaign';

type Speaker={interaction:{id:string};label:{x:number;y:number}};
/** One voice on approach, not a wall of text on a loop. A changed commission
 * can still get a reply while the player remains at the same window. */
export class TownSpeech {
  private speaker?:Speaker;
  private revision=-1;
  private since=0;
  private line?:string;
  private plate?:Phaser.GameObjects.Container;

  update(scene:Phaser.Scene,c:Campaign,next:Speaker|undefined,now:number){
    if(next!==this.speaker){
      this.clear();this.speaker=next;this.revision=-1;this.line=undefined;this.since=now;
    }
    if(!next||now-this.since<.15)return;
    if(this.revision!==c.state.revision){
      this.revision=c.state.revision;
      const line=residentCall(c,next.interaction.id);
      if(line!==this.line){
        this.clear();this.line=line;this.since=now-.15;
        if(line)this.plate=this.draw(scene,line);
      }
    }
    if(!this.plate)return;
    const t=Math.max(0,now-this.since-.15);
    if(t>3.5){this.clear();return;}
    const reveal=Math.min(1,t/.14);
    this.plate.setAlpha(Math.min(reveal,(3.5-t)/.25))
      .setPosition(Math.round(next.label.x),Math.round(next.label.y-8+3*(1-reveal)));
  }

  private draw(scene:Phaser.Scene,line:string){
    const text=scene.add.text(0,0,line,{
      fontFamily:'"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif',fontSize:'14px',color:'#fff0ce',
    }).setResolution(2).setOrigin(.5).setY(-17);
    const half=Math.ceil(text.width/2)+15;
    const ink=scene.add.graphics();
    ink.fillStyle(0x080b12,.45).fillRoundedRect(-half-1,-32,half*2+2,34,6);
    ink.fillStyle(0x151b26,.96).fillRoundedRect(-half,-32,half*2,30,5);
    ink.lineStyle(1,0xd5af71,.85).strokeRoundedRect(-half,-32,half*2,30,5);
    ink.fillStyle(0xe1bb77).fillTriangle(-5,-2,5,-2,0,3);
    ink.fillStyle(0x151b26).fillTriangle(-5,-3,5,-3,0,1);
    ink.fillStyle(0xf0cf8b,.85).fillCircle(-half+8,-17,1.5).fillCircle(half-8,-17,1.5);
    return scene.add.container(0,0,[ink,text]).setName('resident:voice').setDepth(2300);
  }
  clear(){this.plate?.destroy();this.plate=undefined;}
}
