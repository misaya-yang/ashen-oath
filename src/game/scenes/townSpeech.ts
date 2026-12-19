import type Phaser from 'phaser';
import {residentCall} from '../../domain/residentVoice';
import type {Campaign} from '../../domain/Campaign';

type Speaker={interaction:{id:string};label:{x:number;y:number};line?:string};
/** One voice on approach, not a wall of text on a loop. A changed commission
 * can still get a reply while the player remains at the same window. When the
 * player idles away from every NPC, a nearby resident occasionally speaks. */
export class TownSpeech {
  constructor(private vault=false){}
  private speaker?:Speaker;
  private revision=-1;
  private since=0;
  private idleSince=0;
  private lastAmbient=-9;
  private ambientIndex=0;
  private ambientMode=false;
  private line?:string;
  private plate?:Phaser.GameObjects.Container;
  private halfWidth=80;

  update(scene:Phaser.Scene,c:Campaign,next:Speaker|undefined,now:number,candidates?:readonly Speaker[]){
    if(next){
      this.idleSince=now;
      if(next!==this.speaker||this.ambientMode){
        this.clear();this.speaker=next;this.ambientMode=false;this.revision=-1;this.line=undefined;this.since=now;
      }
    }else if(!this.ambientMode){
      if(this.speaker){this.clear();this.speaker=undefined;this.line=undefined;this.revision=-1;}
      if(candidates?.length&&now-this.idleSince>=6.5&&now-this.lastAmbient>=7.8){
        const cam=scene.cameras?.main;
        const left=cam?cam.worldView.x:0,right=cam?cam.worldView.x+(cam.worldView.width||1280):1280;
        const visible=candidates.filter(s=>s.label.x>left+70&&s.label.x<right-70);
        const pool=visible.length?visible:candidates;
        const pick=pool[this.ambientIndex++%pool.length];
        const line=pick.line??residentCall(c,pick.interaction.id,this.vault);
        this.lastAmbient=now;
        if(line){
          this.speaker=pick;this.ambientMode=true;this.line=line;this.since=now;
          this.plate=this.draw(scene,line);
        }
      }
    }
    if(!this.speaker)return;
    if(!this.ambientMode){
      if(now-this.since<.15)return;
      if(this.revision!==c.state.revision){
        this.revision=c.state.revision;
        const line=this.speaker.line??residentCall(c,this.speaker.interaction.id,this.vault);
        if(line!==this.line){
          this.clear();this.line=line;this.since=now-.15;
          if(line)this.plate=this.draw(scene,line);
        }
      }
    }
    if(!this.plate)return;
    const life=this.ambientMode?3.1:3.5;
    const t=Math.max(0,now-this.since-(this.ambientMode?0:.15));
    if(t>life){
      this.clear();
      if(this.ambientMode){this.speaker=undefined;this.ambientMode=false;this.line=undefined;}
      return;
    }
    const reveal=Math.min(1,t/.14);
    const maxAlpha=this.ambientMode?.86:1;
    let px=this.speaker.label.x;
    const cam=scene.cameras?.main;
    if(cam){
      const left=cam.worldView.x,vw=cam.worldView.width||cam.width/(cam.zoom||1);
      px=Math.max(left+this.halfWidth+14,Math.min(left+vw-this.halfWidth-14,px));
    }
    const py=this.speaker.label.y-30+3*(1-reveal);
    this.plate.setAlpha(Math.min(reveal,(life-t)/.25)*maxAlpha)
      .setPosition(Math.round(px),Math.round(py));
  }

  private draw(scene:Phaser.Scene,line:string){
    const text=scene.add.text(0,0,line,{
      fontFamily:'"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif',fontSize:'14px',color:'#fff0ce',
    }).setResolution(2).setOrigin(.5).setY(-17);
    const half=Math.ceil(text.width/2)+15;
    this.halfWidth=half;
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
