import type Phaser from 'phaser';
import {RIVER_STOPS,riverCount,riverRescueCleared} from '../../domain/riverWatch';
import type {CampaignState} from '../../domain/types';

// On a fork, both paths (381 / 519) pass through the same use ellipse.
// Stay clear of the echo, the escort signal and the automatic room exits.
export function riverBellPoint(dungeon:string,width:number){
 const fork=dungeon==='rootcourt'||dungeon==='belltower'||dungeon==='tidalwell';
 return {x:width-333,y:fork?449:432};
}

export function riverBellStop(state:CampaignState){
 const r=state.run;
 if(!r||r.delve||state.route!=='dungeon')return;
 const index=RIVER_STOPS.findIndex(s=>s.dungeon===r.dungeon&&s.room===r.room);
 if(index>=0&&(riverCount(state)<=index||!riverRescueCleared(state,index)))return index;
}

export const BELL_TEXTURE='prop:river-bell';
type Image=Phaser.GameObjects.Image;
type Disk=Phaser.GameObjects.Ellipse;
const scale=.316;
const pivot={x:245,y:110};

// The crossbar, hand crank and foot are fixed. The cast bell can turn on
// the iron pin at its neck. The four cuts share the same source texture.
export class RiverBell {
 private readonly parts:(Image|Disk|Phaser.GameObjects.Graphics)[]=[];
 private readonly coins:Disk[]=[];
 private readonly shell:Image;
 private readonly glow:Image;
 private readonly ripple:Image;
 private shown=false;
 private answered=-1;
 private struck?:number;
 private pending=false;
 constructor(scene:Phaser.Scene,x:number,y:number){
  const asset=scene.textures.get(BELL_TEXTURE);
  const part=(name:string,l:number,t:number,w:number,h:number)=>{
   const px=name==='cup'?pivot.x:l;
   if(!asset.has(name))asset.add(name,0,l,t,w,h);
   const pic=scene.add.image(x+(px-192)*scale,y+(t-445)*scale,BELL_TEXTURE,name)
    .setOrigin((px-l)/w,0).setScale(scale).setName('river-bell:'+name);
   this.parts.push(pic);
   return pic;
  };
  this.ripple=scene.add.image(x,y,'vfx:soft-ring').setBlendMode('ADD').setTint(0xf9cc81);
  this.parts.push(scene.add.ellipse(x,y,142,22,0x0a0910,.52),this.ripple);
  part('beam',0,0,384,110);
  part('post',0,110,120,230);
  part('foot',0,340,384,108);
  this.shell=part('cup',120,110,264,230);
  const cord=scene.add.graphics();
  this.parts.push(cord);
  cord.lineStyle(1.8,0x59261a).beginPath().moveTo(x-33,y-30);
  for(let i=0;i<6;i++){
   const cx=x-25+i*13,cy=y-30+4*Math.sin((i+1)*Math.PI/7);
   cord.lineTo(cx,cy);
   const coin=scene.add.ellipse(cx,cy+5,9,11,0x392619).setStrokeStyle(1.3,0xb78748);
   this.coins.push(coin);this.parts.push(coin);
  }
  cord.lineTo(x+48,y-30).strokePath();
  this.glow=scene.add.image(x+17,y-45,'vfx:soft-dot').setDisplaySize(86,60).setTint(0xffbc52).setBlendMode('ADD');
  this.parts.push(this.glow);
  this.parts.forEach((part,i)=>part.setVisible(false).setDepth(1280+i));
 }
 strike(){this.pending=true;}
 update(visible:boolean,near:boolean,age:number,count:number,done:boolean,effects:boolean){
  if(this.shown!==visible){
   for(const part of this.parts)part.setVisible(visible);
   this.shown=visible;
  }
  if(!visible)return;
  if(this.answered!==count){
   this.answered=count;
   this.coins.forEach((coin,i)=>coin.setFillStyle(i<count?0xffebae:0x392619));
  }
  if(this.pending){this.struck=age;this.pending=false;}
  const elapsed=this.struck===undefined?10:age-this.struck;
  const echo=Math.exp(-elapsed*1.95),pulse=Math.sin(age*2.6);
  this.shell.setRotation(Math.sin(age*2)*(done?.006:near?.032:.017)+echo*.14*Math.sin(elapsed*12));
  this.glow.setVisible(effects);this.ripple.setVisible(effects);
  if(!effects)return;
  this.glow.setAlpha(Math.min(.85,echo*.65+(done?.08:(near?.58:.29)+.05*pulse)));
  const wave=Math.min(1,elapsed/1.1);
  this.ripple.setAlpha(wave<1?.79*(1-wave*wave):done?0:near?.55:.23)
   .setDisplaySize(wave<1?60+135*wave:132+pulse*9,wave<1?18+37*wave:34+pulse*3);
 }
 destroy(){
  for(const part of this.parts)part.destroy();
  this.parts.length=0;
 }
}
