import type Phaser from 'phaser';
import {returnees,requestState,type Returnee} from '../../data/returnees';
import {returneeSpots} from '../../data/returneeSpots';
import type {CampaignState} from '../../domain/types';

type Visit=Pick<CampaignState,'flags'|'clears'|'town'>;
type Work={prop:string;frame?:'wagon'|'bell'|'ferry';height:number;
 calls:[string,string,string,string]};
const places:Record<string,Work>={
 returnee_wick:{prop:'return-light',frame:'wagon',height:82,
  calls:['少了两匹马，车辙倒多了。','数到倒数第二盏，往车棚看。','炭火还热，坐下来歇歇。','赶末班车的，凳子给你留着。']},
 returnee_rope:{prop:'return-light',frame:'bell',height:79,
  calls:['四短一长，船底还有人！','敲刀背。我在岸上听着。','来，听听新换岗的钟声。','今晚我能睡个整觉了。']},
 returnee_raft:{prop:'return-light',frame:'ferry',height:79,
  calls:['空网怎么能压沉半条船？','青锈盾来了，离水边远点。','头一碗粥，给你留的。','筏子要走了。捎封信吗？']},
 returnee_beacon:{prop:'banner',height:107,
  calls:['第二堆火，谁点的？','低头看脚印，别追火光。','上山的路，我给你带。','等哨声到了，再出发。']},
 returnee_ladle:{prop:'grace',height:63,
  calls:['这枚钱上，怎么有我的名字？','拿回铜模，或让机器停下。','新钱打好了，你先看看。','两半铜牌合了，才算结清。']},
 returnee_veil:{prop:'desk',height:42,
  calls:['明天入住的，竟然是我。','替我问问，刻刀是谁送的。','你还认得我吗？','空着那一行，给明天的人。']},
};

export function returneePosts(s:Visit){
 return returnees.filter(person=>person.town===s.town&&requestState(s,person)!=='away')
  .map(person=>({person,...returneeSpots[person.id],...places[person.id]}));
}

type Post=Work&{person:Returnee;x:number;y:number};
export function stallDisplay(s:Visit,post:Post){
 const state=requestState(s,post.person);
 if(state==='waiting')return {line:post.calls[0],badge:'!',color:'#ffcf73',lamps:0,work:false};
 if(state==='sent')return {line:post.calls[1],badge:'',color:'#acdcf1',lamps:1,work:false};
 if(state==='ready')return {line:post.calls[2],badge:'✓',color:'#97f1be',lamps:2,work:false};
 return {line:post.calls[3],badge:'',color:'#f7dfbc',lamps:2,work:state==='done'};
}

/** A single post on arrival, a second light for a completed run. After
 * hand-in the rescued worker actually sets up shop beside the lamps. */
export class ReturneeStall {
 readonly object:Phaser.GameObjects.Image;
 private readonly shadow:Phaser.GameObjects.Ellipse;
 private readonly lamps:Phaser.GameObjects.Image[]=[];
 private readonly light?:Phaser.GameObjects.Image;
 private lit=0;
 constructor(scene:Phaser.Scene,readonly post:Post){
  const {x,y,prop,frame,height,person}=post,depth=1000+y-3;
  const side=y<400?1:-1,peg=x+side*43,base=y-5;
  const key='prop:'+prop;
  if(frame){
   const tex=scene.textures.get(key);
   if(!tex.has(frame))tex.add(frame,0,frame==='bell'?400:0,frame==='wagon'?400:0,400,400);
  }
  const workX=x+side*52;
  this.object=scene.add.image(workX,y+2,key,frame).setOrigin(.5,frame ? .95 : 1)
   .setDepth(depth+1).setName('returnee:work:'+person.id);
  this.object.setScale(height/this.object.height).setVisible(false);
  this.shadow=scene.add.ellipse(workX,y+1,this.object.displayWidth*.88,11,0x080709,.44)
   .setDepth(depth).setVisible(false);
  const beam=scene.add.graphics().setName('returnee:post:'+person.id).setDepth(depth-1);
  beam.fillStyle(0x120f15,.5).fillEllipse(peg,base,35,8);
  beam.lineStyle(6,0x30211c).lineBetween(peg,base,peg,base-83).lineBetween(peg-18,base-76,peg+18,base-76);
  beam.lineStyle(1.5,0xc48d52).lineBetween(peg-1,base-4,peg-1,base-83).lineBetween(peg-20,base-78,peg+20,base-78);
  beam.fillStyle(0xd9ae73).fillCircle(peg,base-84,3);
  for(const sign of [side,-side]){
   const lamp=scene.add.image(peg+sign*10,base-77,'prop:vault-votive').setOrigin(.5,0)
    .setDisplaySize(18,31).setFlipX(sign>0).setDepth(depth).setName('returnee:lamp:'+person.id);
   this.lamps.push(lamp);
  }
  if(scene.textures.exists('vfx:soft-dot')){
   this.light=scene.add.image(peg,base-57,'vfx:soft-dot').setDisplaySize(79,72)
    .setTint(0xffb848).setBlendMode('ADD').setDepth(depth+2).setAlpha(0);
  }
 }
 refresh(s:Visit){
  const display=stallDisplay(s,this.post);
  this.lit=display.lamps;
  this.lamps[0].setTint(this.lit?0xfff3d2:0x645e69);
  this.lamps[1].setVisible(this.lit===2);
  this.object.setVisible(display.work);
  this.shadow.setVisible(display.work);
  return display;
 }
 animate(settings:CampaignState['settings'],age:number){
  if(!this.light)return;
  const flicker=settings.reducedFlash?0:.052*Math.sin(age*4.7+this.post.x);
  this.light.setAlpha(settings.effects&&this.lit ? .17*this.lit+flicker : 0);
 }
}
