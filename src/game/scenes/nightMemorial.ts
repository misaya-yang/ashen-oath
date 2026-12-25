import type Phaser from 'phaser';
import {armies} from '../../data/nightHunts';
import {legends,legionPosts} from '../../data/nightLegends';
import type {CampaignState} from '../../domain/types';

// Cast brass charms hang from opposite ends of the existing guild lintel.
// A pair can share one board in the sanctuary and at the mountain frontier.
export function hangMemorials(scene:Phaser.Scene,state:CampaignState,board:{x:number;y:number}){
 const local=legionPosts.filter(posts=>posts[7].town===state.town);
 local.forEach((posts,i)=>{
  const lord=posts[7];
  if(!state.clears[lord.id])return;
  const tint=Number.parseInt(armies[lord.army].ink.slice(1),16),side=i?1:-1;
  const x=board.x+side*57,y=board.y-62;
  const g=scene.add.graphics().setDepth(907+board.y).setName('memorial:'+legends[lord.army].relic).setPosition(x,y);
  const line=(x1:number,y1:number,x2:number,y2:number)=>g.lineBetween(x1,y1,x2,y2);
  g.lineStyle(4,0x281716,1);
  line(-side*33,-17,0,-18);line(0,-18,0,0);
  g.lineStyle(1,0xe8b773,1);
  line(-side*33,-18,0,-19);line(0,-19,0,0);
  g.fillStyle(0x291919,.95).fillCircle(0,0,4).lineStyle(1,0xe5b987,1).strokeCircle(0,0,4);
  if(state.settings.effects&&scene.textures.exists('vfx:soft-dot')){
   const glow=scene.add.image(x,y+18,'vfx:soft-dot').setTint(tint).setDisplaySize(57,57).setDepth(g.depth-1)
    .setAlpha(.32).setBlendMode('ADD');
   scene.tweens.add({targets:glow,alpha:.63,duration:1450,repeat:-1,yoyo:true,ease:'Sine.inOut'});
  }
  g.fillStyle(0x37201b).lineStyle(2,tint,1);
  switch(lord.army){
   case 0: // Firefly lantern
    scene.add.image(x,y+18,'prop:vault-votive').setDisplaySize(23,38).setDepth(g.depth+1);
    g.lineStyle(1,0xd5a664,1).strokeCircle(0,38,3);line(0,41,0,46);break;
   case 1: // Bell, split through its rim
    g.fillCircle(0,15,11).fillTriangle(-16,27,0,4,16,27).fillStyle(tint).fillCircle(0,30,3);
    g.beginPath().moveTo(-15,27).lineTo(-10,12).lineTo(0,4).lineTo(10,12).lineTo(15,27).closePath().strokePath();
    line(3,26,-2,22);line(-2,22,1,15);break;
   case 2: // The returned anchor
    g.strokeCircle(0,8,4);line(0,12,0,33);line(-10,16,10,16);
    line(0,33,-14,24);line(0,33,14,24);
    g.fillStyle(tint).fillTriangle(-16,19,-14,29,-7,23).fillTriangle(16,19,14,29,7,23);break;
   case 3: // Shortened standard
    g.fillStyle(0x183952).fillTriangle(-9,6,15,11,-9,27).strokeTriangle(-9,6,15,11,-9,27);
    line(-9,4,-9,36);line(-6,12,5,13);break;
   case 4: // Emergency tongs
    g.strokeCircle(0,8,4);line(-10,9,0,17);line(10,9,0,17);line(0,17,-8,35);line(0,17,8,35);
    g.fillStyle(0xffefae).fillCircle(0,17,3);break;
   case 5: // A pen and a drop of ink
    g.fillStyle(0x412750).fillTriangle(0,32,-9,12,9,12).strokeTriangle(0,32,-9,12,9,12);
    line(0,5,0,12);line(0,21,0,32);g.fillStyle(tint).fillCircle(0,19,2).fillEllipse(0,38,4,6);
  }
 });
}
