import Phaser from 'phaser';
import {content} from '../../data/content';
import {crewPosition,fieldKey,homeKey,sentKey,signalPosition,witnessed,type Passage} from '../../domain/homecoming';
import type {CampaignState} from '../../domain/types';

const key='prop:return-light';
const frames={ferry:[0,0,400,400],bell:[400,0,400,400],wagon:[0,400,400,400],gate:[400,400,400,400]} as const;
const lamps={ferry:[.56,-.56],bell:[.50,-.30],wagon:[.16,-.51],gate:[.16,-.56]} as const;

// Each station is anchored to its feet. The glass, its spill and its shadow
// are separate so the light can change without scaling the painted building.
export class HomecomingScene {
 private readonly lamp?:Phaser.GameObjects.Image;
 private readonly structure:Phaser.GameObjects.Image;
 private readonly votives:Phaser.GameObjects.Image[]=[];
 private pulse?:{at:number;ink:Phaser.GameObjects.Graphics;feet:{x:number;y:number;z:number}[]};
 private revision=-1;
 private lit=false;
 private count=0;
 private litAt=-10;
 constructor(private scene:Phaser.Scene,readonly passage:Passage,private field:boolean){
  const {station}=passage;
  const texture=scene.textures.get(key);
  if(!texture.has(station)){
   const [x,y,w,h]=frames[station];texture.add(station,0,x,y,w,h);
  }
  const x=field?signalPosition.x:864,y=field?signalPosition.y:435;
  const size=field?102:station==='gate'?204:station==='bell'?162:184;
  scene.add.ellipse(x,y+1,size*.84,size*.125,0x0c080b,.38).setDepth(903+y);
  const base=station==='ferry'?.927:station==='bell'?.948:station==='wagon'?.969:.95;
  this.structure=scene.add.image(x,y,key,station).setOrigin(.5,base).setDisplaySize(size,size)
    .setDepth(959+y).setName('passage:'+station);
  const [lx,ly]=lamps[station];
  if(scene.textures.exists('vfx:soft-dot')){
   this.lamp=scene.add.image(x+(lx-.5)*size,y+ly*size,'vfx:soft-dot').setDisplaySize(size*.56,size*.56)
      .setBlendMode(Phaser.BlendModes.ADD).setTint(0xffbf65).setDepth(960+y);
  }
 }
 signal(age:number,feet:{x:number;y:number;z:number}[]){
  this.pulse={at:age,ink:this.scene.add.graphics().setDepth(1548),feet};
 }
 private paintSignal(age:number,soft:boolean){
  const pulse=this.pulse;if(!pulse)return;
  const t=(age-pulse.at)/.55,aid=this.passage.aid;
  const {ink,feet}=pulse;
  if(t>=1){ink.destroy();this.pulse=undefined;return;}
  const {x,y}=signalPosition,a=(1-t)*(soft?.53:.89),wave=1-(1-t)**3;
  const color=aid==='triage'?0x87efbd:aid==='vent'?0xffab69:aid==='rally'?0x95dffd:0xffd886;
  ink.clear();
  if(aid==='haul'){
   for(const end of feet){
    const u=end.x,v=end.y-end.z-45;
    ink.lineStyle(4,0x3a2012,a).lineBetween(x,y-36,u,v);
    ink.lineStyle(1.6,color,a).lineBetween(x,y-36,u,v);
    for(let i=1;i<7;i++){
      const q=(i-wave)/7;
      ink.fillStyle(0xffe7b4,a).fillCircle(x+(u-x)*q,y-36+(v-y+36)*q,2);
    }
   }
  }else if(aid==='vent'){
   for(let i=0;i<(soft?5:12);i++){
    const u=x+(i-3)*27*wave,v=y-(50+83*Math.sin(i*3.81)**2)*wave;
    ink.lineStyle(3,color,a*.76).lineBetween(u,y-15,u+11,v);
    ink.fillStyle(0xffedde,a*.27).fillCircle(u+11,v,7+wave*18);
   }
  }else if(aid==='triage'||aid==='rally'){
   const hero=feet[0];
   for(let i=0;i<9;i++){
    const u=hero.x+46*Math.sin(i*2.4),v=hero.y-12-(78+i*6)*wave;
    ink.lineStyle(2,color,a).lineBetween(u,v,u,v+14);
    if(aid==='triage')ink.lineBetween(u-5,v+6,u+5,v+6);
   }
  }
  const r=45+wave*(aid==='light'||aid==='peal'?304:77);
  ink.lineStyle(2.6,color,a).strokeEllipse(x,y-4,r*2,r);
  ink.lineStyle(1,0xffefd5,a*.7).strokeEllipse(x,y-5,r*1.69,r*.85);
 }
 update(s:CampaignState,age:number,heroX:number){
  if(this.pulse)this.paintSignal(age,s.settings.reducedFlash);
  const p=this.passage;
  if(s.revision!==this.revision){
   const lit=this.field?!!s.run?.events[fieldKey(p)]:!!s.flags[sentKey(p)]||!!s.ending;
   if(lit&&!this.lit)this.litAt=age;
   this.lit=lit;
   this.structure.setTint(lit?0xfff3da:0xb1b9c7);
   if(!this.field){
    // One actual flame for each safe return. A rescued side route leaves a
    // second trace even after the local guild has paid its commission.
    const sides=Object.keys(s.quests).filter(id=>s.quests[id]==='complete'&&
     content.quests[id]?.side&&content.quests[id].town===s.town).length;
    this.count=p.id==='q6'?witnessed(s).length:sides+(s.flags[homeKey(p)]?2:lit?1:0);
    while(this.votives.length<this.count){
      const n=this.votives.length;
      this.votives.push(this.scene.add.image(crewPosition.x+58+n*18,crewPosition.y-15,'prop:vault-votive')
        .setOrigin(.5,1).setDisplaySize(16,29).setDepth(1470).setName('passage:lamp-'+n));
    }
   }
   this.revision=s.revision;
  }
  const bright=s.settings.effects&&!s.settings.reducedFlash;
  const alpha=this.field&&Math.abs(heroX-signalPosition.x)<75?.36:1;
  if(this.structure.alpha!==alpha)this.structure.setAlpha(alpha);
  const shimmer=bright?Math.sin(age*3.4)*.07:0;
  const spark=bright?Math.max(0,1-(age-this.litAt)*.84):0;
  this.lamp?.setAlpha(s.settings.effects?alpha*((this.lit?.52:.21)+shimmer+spark*.29):0);
 }
}
