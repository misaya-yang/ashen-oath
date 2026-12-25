import type Phaser from 'phaser';
import {phaseCaptionPosition,readCaptionSpace,type Speaker} from './phaseCaptionLayout';

export const FIELD_WORD_SECONDS=3;
export function wordAlpha(age:number){
 return age<0||age>=FIELD_WORD_SECONDS?0:Math.min(1,age/.075,(FIELD_WORD_SECONDS-age)/.35);
}

/** One reusable text object per speaker channel. Collision is solved in the actual CSS
 * aperture; a hidden speaker or a screen full of solid HUD cannot create floating UI. */
export class FieldCaption{
 private ink?:Phaser.GameObjects.Text;
 private line='';
 constructor(private scene:Phaser.Scene,private name:string,private colour='#fff0d6'){}
 paint(line:string,speaker:Speaker,hero:Speaker|undefined,alpha:number,avoid?:Phaser.GameObjects.Text){
  if(alpha<=0){this.hide();return;}
  const view=this.scene.cameras.main.worldView;
  if(speaker.head.x<view.left-20||speaker.head.x>view.right+20){this.hide();return;}
  const ink=this.ink??=this.scene.add.text(0,0,'',{fontFamily:'"PingFang SC","Microsoft YaHei",sans-serif',
    fontSize:'20px',fontStyle:'bold',color:this.colour,backgroundColor:'#191620eb',padding:{x:9,y:4},stroke:'#211722',strokeThickness:2,
    wordWrap:{width:300,useAdvancedWrap:true}}).setName(this.name).setOrigin(.5,1).setDepth(2400);
  if(line!==this.line){ink.setText(line);this.line=line;}
  const space=readCaptionSpace(this.scene.game.canvas);
  if(space){
   if(avoid?.visible&&avoid.alpha>.03){
    const sx=(space.canvas.right-space.canvas.left)/(view.right-view.left),sy=(space.canvas.bottom-space.canvas.top)/(view.bottom-view.top);
    const x=space.canvas.left+(avoid.x-view.left)*sx,y=space.canvas.top+(avoid.y-view.top)*sy;
    space.blocked.push({left:x-avoid.width*sx/2,right:x+avoid.width*sx/2,top:y-avoid.height*sy,bottom:y});
   }
   const pt=phaseCaptionPosition(space,view,speaker,hero,ink.width,ink.height,14);
   if(!pt){this.hide();return;}ink.setPosition(pt.x,pt.y);
  }else{
   const half=ink.width/2+4,x=Math.max(view.left+half,Math.min(view.right-half,speaker.head.x));
   ink.setPosition(x,Math.max(view.top+ink.height+18,speaker.head.y-14));
  }
  ink.setVisible(true).setAlpha(alpha);
 }
 get painted(){return this.ink?.visible?this.ink:undefined;}
 hide(){this.ink?.setVisible(false);}
 destroy(){this.ink?.destroy();this.ink=undefined;}
}
