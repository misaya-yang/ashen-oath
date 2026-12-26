import type Phaser from 'phaser';
import {riverTideLow,type RiverProp,type RiverStage} from '../../data/riverRescue';
import type {RiverReply} from '../../domain/riverWatch';
import {BELL_TEXTURE} from './riverBell';

export const RIVER_BANK_ART='river:painted-watergate';
type FieldArt={bank?:HTMLImageElement;bell?:HTMLImageElement;desk?:HTMLImageElement;kiln?:HTMLImageElement;wheel?:HTMLImageElement;votive?:HTMLImageElement};
const fittings:Partial<Record<RiverProp,string>>={
 bell:BELL_TEXTURE,roll:'prop:desk',weight:'prop:wheel',winch:'prop:wheel',pin:'prop:wheel',furnace:'prop:charcoal-kiln',lantern:'prop:vault-votive',
};
export const riverFitting=(role:RiverProp)=>fittings[role];
// Mask a physical fitting directly from the original river painting. The source
// sketch coordinates are 620×349; the shipped illustration is 1536×864.
function cut(c:C,src:HTMLImageElement,x:number,y:number,w:number,h:number,tx:number,ty:number,tw:number,th:number,outline:string){
 c.save();c.translate(tx,ty);c.scale(tw/w,th/h);c.translate(-x,-y);
 c.clip(new Path2D(outline));c.drawImage(src,0,0,620,349);c.restore();
}
const capstan='M1 190L34 177L43 164L107 151L129 132L147 126L163 124L180 130L191 149L204 183L215 188L219 199L210 204L213 234L233 245L241 250L268 259L265 275L212 275L205 300L181 309L119 313L91 322L7 330L1 313Z';
const skiff='M273 180L277 165L282 162L281 157L287 149L293 151L294 158L298 161L301 165L305 155L310 152L315 155L316 162L321 157L326 155L330 158L332 163L337 159L340 161L341 165L352 163L351 176L345 187L335 192L309 194L289 189L279 185Z';

// Original field illustrations. Rasterize on room entry, not every frame. The
// machinery lives in world space and really changes pose when its action sticks.
type C=CanvasRenderingContext2D;
type Paint=string|CanvasGradient;
const ink='#261e23',brass='#e0b579',rim='#f1d4a2',rope='#a84c39';
const accents=['#d7aa74','#cfa77c','#89baba','#a9bdd3','#e79560','#a9c0c8'];
let serial=0;
function path(c:C,d:string,fill?:Paint,stroke?:Paint,width=1.5){
 const p=new Path2D(d);if(fill){c.fillStyle=fill;c.fill(p);}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p);}
}
function line(c:C,d:string,col:Paint,w=2){path(c,d,undefined,col,w);}
function oval(c:C,x:number,y:number,rx:number,ry:number,col:Paint,stroke?:Paint){
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fillStyle=col;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.2;c.stroke();}
}
function grad(c:C,x:number,y:number,xx:number,yy:number,...colors:string[]){
 const g=c.createLinearGradient(x,y,xx,yy);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
}
function cord(c:C,d:string,col=rope){
 line(c,d,ink,4.1);line(c,d,col,2.9);c.setLineDash([2,4]);line(c,d,'#efc895',.95);c.setLineDash([]);
}
function lamp(c:C,x:number,y:number,lit:boolean){
 c.save();c.translate(x,y);if(lit){const halo=c.createRadialGradient(0,-3,2,0,-3,32);
 halo.addColorStop(0,'#ffaf4c8f');halo.addColorStop(1,'#ffa73900');oval(c,0,-3,32,32,halo);}
 path(c,'M-8 -12L-6 -18L4 -17L8 -13L5 3L-4 4Z',lit?'#ecae56':'#60716c',ink);
 line(c,'M-8 -12L8 -13M-5 1L5 1M0 -18q-6 -9 1 -10q6 0 2 8',brass,2);
 if(lit)path(c,'M-3 -2q-2 -6 2 -11q1 5 3 6l-2 7Z','#fff3b8');
 c.restore();
}
function post(c:C,x:number,y:number,h:number){
 path(c,`M${x-5} ${y}l1 -${h}l9 -2l-2 ${h+2}Z`,grad(c,x-5,0,x+5,0,'#3c2c2a','#8d6954','#4a3634'),ink);
 line(c,`M${x-2} ${y-h+5}l-1 ${h-11}`,'#a98b70',1);
 line(c,`M${x-6} ${y-h+9}l11 -2m-11 5l11 -2`,'#c2935d',2.5);
}
function wheel(c:C,x:number,y:number,r:number,angle:number){
 c.save();c.translate(x,y);c.rotate(angle);oval(c,0,0,r,r,'#26272a','#c49c6c');
 oval(c,0,0,r-3,r-3,'#7f6449','#322b25');oval(c,0,0,r-7,r-7,'#373334','#b49169');
 for(let i=0;i<6;i++){c.save();c.rotate(i*Math.PI/3);line(c,'M0 -3v-'+(r-8),brass,3.5);c.restore();}
 oval(c,0,0,6,6,'#ae8757','#372820');oval(c,-1,-1,2,2,rim);c.restore();
}
function ferry(c:C,x:number,y:number,size:number,landed:boolean){
 c.save();c.translate(x,y);c.scale(size,size);
 const side=grad(c,0,-14,0,12,'#a28a67','#614d3f','#322f34');
 path(c,'M-56 -19Q-32 -6 -9 -8Q20 -8 52 -24L47 -5Q22 13 -19 10Q-43 6 -56 -19Z',side,ink,2.3);
 path(c,'M-50 -17Q-6 1 47 -22Q35 -10 -3 -5Q-31 -2 -50 -17Z','#343a3a','#ceac7d',1.4);
 line(c,'M-40 -5Q1 9 44 -11M-33 1Q4 13 38 -5','#bb9970',1.3);
 path(c,'M-13 -30Q3 -54 23 -31L28 -13Q4 -8 -17 -11Z',grad(c,-12,-29,24,-12,'#655d50','#837865','#4e4a43'),ink);
 line(c,'M-15 -15Q2 -46 14 -39M22 -31L27 -14','#c5b38f',1.8);
 post(c,-39,-12,25);cord(c,landed?'M-39 -29Q-58 -29 -69 -12':'M-39 -29Q-29 -13 -16 -14','#7c6656');
 c.restore();
}
function station(c:C,role:RiverProp,done:boolean,accent:string,art:FieldArt={}){
 c.translate(75,117);const wood=grad(c,-28,-62,32,0,'#a48767','#5e4641','#402e2c');
 const metal=grad(c,-25,-62,25,-28,'#62534c','#efc080','#967855','#4a4b4b');
 oval(c,0,0,46,8,'#100e1459');
 switch(role){
 case 'bell':
  if(art.bell){
   c.drawImage(art.bell,-46,-107,92,107);
   cord(c,done?'M6 -49q20 0 32 -19':'M6 -49q2 16 -5 27','#94523b');
   break;
  }
  post(c,-24,-1,81);path(c,'M-30 -82L28 -83L31 -77L-27 -75Z',wood,ink);cord(c,'M9 -77q-4 9 -1 16');
  c.save();c.translate(8,-57);c.rotate(done?.25:-.1);
  path(c,'M-14 3Q-8 -2 -9 -13Q-6 -22 0 -21Q9 -21 11 -12Q12 -2 16 2L17 6L-16 7Z',metal,ink,2);
  oval(c,0,6,16,4,'#3b3531','#d1aa76');oval(c,0,10,3.8,4.8,brass,ink);
  line(c,'M-10 -9Q0 -6 10 -10M-12 -1Q1 2 14 -2',rim,1);
  cord(c,'M1 14Q-4 24 3 31');c.restore();break;
 case 'rope':
  post(c,-27,-1,52);post(c,28,-4,45);cord(c,done?'M-26 -42Q0 -39 28 -41':'M-27 -42Q-2 -1 28 -38','#9e7c53');
  for(let i=0;i<4;i++)oval(c,-15+i*10,done?-39:-23+i%2*2,2.5,3,'#e9bb72',ink);
  cord(c,'M-25 -39q13 5 5 13q-10 9 -16 -1q-5 -7 9 -12');break;
 case 'plank':
  for(let i=0;i<4;i++){c.save();c.translate(-23+i*13,-9+i*2);c.rotate(done?-1.22:.3+i*.04);
   path(c,'M-5 4L-6 -49L4 -55L7 -44L6 4Z',wood,ink);line(c,'M-2 0l-1 -25l4 -8m-3 -5l1 -10','#ccab7e',1.2);
   oval(c,1,-41,1.5,1.5,'#323434');c.restore();}
  break;
 case 'lantern':
  if(art.votive){
   c.drawImage(art.votive,-24,-78,47,80);
   if(done)lamp(c,10,-44,true);
   break;
  }
  post(c,-19,0,72);line(c,'M-21 -70q25 -12 34 1',wood,7);cord(c,'M9 -70q1 13 0 19','#877158');lamp(c,9,-26,done);
  break;
 case 'bowl':
  path(c,'M-33 -17L27 -20L37 -10L-26 -5Z',wood,ink);post(c,-22,0,10);post(c,25,1,12);
  path(c,'M-21 -23Q-18 -3 1 -6Q20 -8 23 -26Z',grad(c,-22,0,21,0,'#456872','#d9d2ae','#718f90'),ink,2);
  oval(c,1,-24,22,5,done?'#e0b87c':'#605045','#d9cfae');line(c,'M-16 -15Q0 -9 17 -18','#376b79',1.5);
  if(done){line(c,'M-1 -29q-8 -8 1 -16t-1 -15M8 -30q6 -8 0 -15','#eee6d1b3',1.6);}
  break;
 case 'winch':
  if(art.wheel){
   c.drawImage(art.wheel,-33,-89,72,89);
   cord(c,done?'M22 -57L68 -45':'M22 -57Q54 -6 69 -15','#9e7c5a');
   break;
  }
  if(art.bank){
   cut(c,art.bank,0,122,270,212,-54,-78,105,82,capstan);
   cord(c,done?'M31 -29L68 -39':'M31 -29Q48 -2 66 -12','#87705a');break;
  }
  post(c,-24,-1,36);post(c,21,-3,39);line(c,'M-26 -30l54 -6',wood,9);wheel(c,4,-40,23,done?.75:0);cord(c,'M23 -48q11 10 10 37','#88725b');
  break;
 case 'furnace':
  if(art.kiln){
   c.drawImage(art.kiln,-74,-86,148,87);
   const fire=c.createRadialGradient(-14,-21,1,-14,-21,done?45:24);
   fire.addColorStop(0,done?'#fff496':'#ffae5a');fire.addColorStop(.36,'#fc6321aa');fire.addColorStop(1,'#e1450e00');
   c.save();c.globalCompositeOperation='lighter';oval(c,-14,-21,47,44,fire);c.restore();break;
  }
  path(c,'M-34 0L-31 -32L-17 -44L3 -43L11 -76L29 -75L24 -29L29 -1Z',grad(c,-24,-44,24,0,'#946345','#4d4141','#302e31'),ink,2);
  path(c,'M-26 -9Q-25 -34 -11 -34Q5 -34 6 -10Z',done?'#fa9b4e':'#824a37',ink,3);
  path(c,'M-22 -11q2 -9 6 -10q-1 -10 5 -15q3 11 9 16l-1 8Z',done?'#ffdb8a':'#cc744b');
  line(c,'M-28 -4l37 -3M9 -62l19 1m-21 9l19 2','#ac8a62',2);
  break;
 case 'pin':
  if(art.wheel)c.drawImage(art.wheel,-48,-66,54,66);
  path(c,'M-36 -9L-26 -23L13 -25L33 -15L19 -9L18 -1L-22 2L-23 -7Z',metal,ink,2);
  c.save();c.rotate(done?-.67:.18);path(c,'M-2 -23v-35h-7v-6h22v6H6v35Z',metal,ink);oval(c,2,-64,11,4,metal,ink);c.restore();break;
 case 'weight':
  if(art.wheel)c.drawImage(art.wheel,-30,-75,61,75);
  post(c,-33,-1,71);post(c,28,-3,74);line(c,'M-36 -72L31 -76',wood,8);
  wheel(c,-4,-68,10,done?.5:0);for(const [x,h] of [[-15,done?36:27],[10,done?36:46]]){
   cord(c,`M${x} -68V-${h+9}`,'#81725e');path(c,`M${x-5} -${h+9}l-6 16l3 10h18l4 -9l-7 -17Z`,metal,ink);}
  break;
 case 'ferry':
  if(art.bank){
   // Moor the skiff behind the bank. The near post is the actual use point.
   cut(c,art.bank,271,146,83,50,-58,done?-103:-95,115,70,skiff);
   post(c,-44,0,42);cord(c,done?'M-44 -30L-19 -46':'M-44 -30q18 16 27 -6','#ae8e68');
   if(done)lamp(c,-44,-31,true);break;
  }
  ferry(c,3,-7,.88,done);if(done){lamp(c,-32,-34,true);}break;
 case 'roll':
  if(art.desk){
   c.drawImage(art.desk,-65,-57,130,58);
   for(let i=0;i<(done?6:3);i++)oval(c,-18+i*6,-41,2.6,2,brass,ink);
   break;
  }
  path(c,'M-30 -25l48 -2l13 10l-49 4Z',wood,ink);post(c,-19,0,15);post(c,21,0,18);
  path(c,'M-22 -26q4 -6 9 -1l27 -2l9 8l-31 4l-8 -8Z',grad(c,0,-32,0,-15,'#e7d4a8','#b9a17d'),ink);
  line(c,'M-6 -25l16 -1m-12 4l17 -1','#675541',1);
  for(let i=0;i<(done?6:3);i++)oval(c,-23+i*4,-19+i%2,2.2,2.5,brass,ink);break;
 }
 // The cloth tie is on the machine, not a floating quest icon. Untied = usable;
 // a double knot in the colour of the far bank remains after the mechanism works.
 cord(c,done?'M-17 -9q-10 -6 -5 -10q8 -3 11 9q7 -12 12 -8q4 6 -12 11':'M-20 -12q7 3 12 -4l4 13',done?accent:rope);
}
function landing(c:C,index:number,stage:RiverStage,reply:RiverReply,paintedGate=false){
 const a=accents[index],length=1340,west=stage==='approach';
 // A low strip of running water is deliberately *behind* the combat plane.
 const water=c.createLinearGradient(0,94,0,145);water.addColorStop(0,'#20303800');water.addColorStop(.42,'#25394166');water.addColorStop(.75,'#38535b59');water.addColorStop(1,'#38535b00');
 c.fillStyle=water;c.fillRect(0,94,length,51);
 for(let i=0;i<66;i++){
  const x=(i*103)%length,y=111+(i*17)%25;
  line(c,`M${x} ${y}q10 -2 ${11+i%19} -1`,i%4?'#abb7a537':a+'62',i%4?.8:1.6);
 }
 // Tall props mark the objective lane without obscuring combat silhouettes.
 const x=west?394:842;
 c.save();c.translate(x,118);
 if(!paintedGate){
  oval(c,17,8,147,12,'#27232944');
  path(c,'M-113 7Q-40 3 20 1L114 -2L153 4L146 8L23 13L-98 16L-125 12Z',grad(c,0,2,0,16,'#6c6255','#4a4943','#383b3b'));
 }
 if(index===0){
  lamp(c,-12,-9,true);
  for(let i=0;i<5;i++){
   const xx=i*40-7;post(c,xx+9,14,23+i%2*5);
   if(reply==='answer'||i!==2){
    path(c,`M${xx-11} 1l43 -5l10 6l-46 5Z`,'#896d54','#443e35');}
  }
  post(c,48,3,50);post(c,141,0,68);cord(c,'M48 -40Q90 -34 141 -58','#91674d');
 }else if(index===1){
  for(const [xx,h] of [[-66,61],[25,90],[105,63]]){post(c,xx,5,h);}
  path(c,'M-68 -62Q-17 -60 24 -90Q66 -72 106 -65L99 -53Q59 -60 25 -72Q-19 -50 -68 -50Z',grad(c,0,-80,0,-48,'#86666b','#54494c'),ink);
  for(let i=0;i<6;i++){const xx=i*22-46;line(c,`M${xx} -52v${20-i%3*5}`,'#b6a78e',1.2);oval(c,xx,-32-i%3*5,3,4,brass,ink);}
  if(reply==='answer')lamp(c,24,-39,true);else cord(c,'M-66 -36Q13 -21 101 -34','#aa9875');
 }else if(index===2){
  for(let i=0;i<3;i++){const xx=i*54-48;post(c,xx,6,75);path(c,`M${xx+4} -48l38 -3l-1 41l-36 9Z`,grad(c,xx,0,xx+39,0,'#685b4d','#3c4b4a','#715744'),ink);line(c,`M${xx+6} -29l32 -3`,'#978565');}
  line(c,'M-56 -65l165 -2','#5e4e43',9);wheel(c,113,-48,19,.2);
  if(reply==='divert'){lamp(c,-89,2,true);lamp(c,147,7,true);}else lamp(c,-70,-26,true);
 }else if(index===3){
  path(c,'M-104 0l45 -55q29 8 53 -3L31 4Z',grad(c,0,-55,0,4,'#aeaba0','#56646e','#414b52'),ink);
  path(c,'M-62 0q9 -17 3 -42l28 45Z','#27333d');
  line(c,'M-58 -55L-112 7M-4 -58L43 11','#bda688',1.4);post(c,75,6,55);wheel(c,87,-33,21,.4);
  if(reply==='divert')path(c,'M45 0l67 -52l5 5l-65 54Z','#927962',ink);
 }else if(index===4){
  path(c,'M-107 4l8 -50l28 -16l10 -36l17 -1l1 50l24 30l-2 23Z',grad(c,-80,-87,-60,0,'#786455','#5b4940','#352f34'),ink);
  path(c,'M-88 -12q0 -30 22 -35q19 11 19 34Z','#683b30',ink,3);path(c,'M-81 -14q6 -8 8 -20q3 10 8 6l9 13Z','#ecad63');
  post(c,42,0,78);post(c,124,4,78);line(c,'M37 -75l90 -2','#7e6650',8);wheel(c,81,-70,12,0);cord(c,'M70 -70v41L39 -21','#8e7764');
  if(reply==='divert')wheel(c,117,-33,15,.68);
 }else if(!paintedGate){
  post(c,-90,2,101);post(c,60,3,94);line(c,'M-95 -97L64 -94','#ac8d63',9);
  path(c,'M-77 -68l127 3v36l-127 4Z',grad(c,0,-69,0,-19,'#8d7560','#554c46','#3e4546'),ink);
  for(let i=0;i<7;i++){post(c,-71+17*i,-26,39);}
  cord(c,'M-88 -88Q-22 -54 60 -83','#897662');wheel(c,88,-49,28,.2);ferry(c,185,2,.64,reply==='divert');
 }
 c.restore();
 // The red linen strip recurs from the first landing to the last, independent
 // of the regional backdrop and legible with particle effects turned off.
 post(c,194,132,49);post(c,260,130,54);cord(c,'M194 92Q219 103 260 87','#907557');
 path(c,'M219 97q7 1 13 -2l-4 22l-6 -5l-5 3Z','#a94c40','#633d34');
}
type Plate={picture:Phaser.GameObjects.Image;fresh:string;used:string;done:boolean};
export function riverEscortBody(id:string){
 const bodies:Record<string,{key:string;h:number}>={
  'river-child':{key:'npc:xiaohe',h:90},'river-family':{key:'npc:merchant',h:102},
  'river-witness':{key:'npc:scribe',h:108},'river-porter':{key:'npc:smith',h:117},
  'river-cook':{key:'npc:merchant',h:109},'river-injured':{key:'npc:knight',h:108},
  'river-sangjiu':{key:'npc:sangjiu',h:132},
 };
 return bodies[id];
}
export class RiverWorksite{
 private seq=++serial;private textures:string[]=[];private plates=new Map<string,Plate>();
 private banks:Phaser.GameObjects.Image;private skyline?:Phaser.GameObjects.Image;private art:FieldArt;
 private focus:Phaser.GameObjects.Image;
 private wake?:Phaser.GameObjects.Image;
 private ripple?:Phaser.GameObjects.Image;
 private mooring=0;
 private sparks?:Phaser.GameObjects.Graphics;
 private strike?:{x:number;y:number;since:number;fire:boolean;dir:number};
 private witness?:Phaser.GameObjects.Image;private landingTilt=0;
 private foot?:Phaser.GameObjects.Ellipse;
 constructor(private scene:Phaser.Scene,readonly index:number,stage:RiverStage,reply:RiverReply,width:number){
  const source=(key:string)=>scene.textures.exists(key)?scene.textures.get(key).getSourceImage() as HTMLImageElement:undefined;
  this.art={bank:source(RIVER_BANK_ART),bell:source(BELL_TEXTURE),wheel:source('prop:wheel'),
   desk:source('prop:desk'),kiln:source('prop:charcoal-kiln'),votive:source('prop:vault-votive')};
  const showGate=index===5&&!!this.art.bank;
  // At the ultimate gate one should actually see the broken bridge, crowded
  // ferries and capstan seen in Sangjiu’s testimony, not the royal palace.
  if(showGate){
   const painted=this.canvas('river-grounds',1340,436,c=>{
    const src=this.art.bank!;
    // Crop the foreground of the deep painting. The lower bank fades onto
    // the original playable ground plane; UI/actors keep the usual depth.
    c.drawImage(src,0,0,1536,760,0,0,1340,436);
    c.globalCompositeOperation='destination-in';
    c.fillStyle=grad(c,0,305,0,435,'#000','#000000f0','#00000000');
    c.fillRect(0,0,1340,436);c.globalCompositeOperation='source-over';
   },1);
   this.skyline=scene.add.image(0,0,painted).setOrigin(0).setDisplaySize(width,436).setDepth(-647).setName('river:broken-bridge');
  }
  // On the feeder routes, keep each district's skyline and playable ground.
  // A feathered waterline carries the same skiff closer as the two rooms turn.
  if(!showGate&&this.art.bank&&index!==4){
   const near=stage==='landing';
   const water=this.canvas('inlet',width,232,c=>{
    const src=this.art.bank!;
    c.drawImage(src,near?490:418,near?248:196,near?956:1104,near?354:396,0,0,width,232);
    c.globalCompositeOperation='source-atop';
    c.fillStyle=['#9b533037','#77718b29','#087e8644','#7890a654'][index];c.fillRect(0,0,width,232);
    c.globalCompositeOperation='destination-in';
    c.fillStyle=grad(c,0,0,0,232,'#0000','#0002','#0009','#000e','#000d','#0000');c.fillRect(0,0,width,232);
   },1);
   this.skyline=scene.add.image(0,176,water).setOrigin(0).setDepth(-647).setName('river:inlet');
  }
  const k=this.canvas('bank',1340,148,c=>landing(c,index,stage,reply,showGate),1);
  this.banks=scene.add.image(0,252,k).setOrigin(0).setDisplaySize(width,148).setDepth(-646).setName('river:far-bank');
  const mark=this.canvas('guide',124,42,c=>{
   // Narrow open arcs stay distinct from a closed hostile danger radius.
   for(const d of ['M9 17Q25 3 53 5M71 5Q99 3 115 17','M9 21Q25 34 53 32M71 32Q99 34 115 21']){
    line(c,d,'#d7963159',5);line(c,d,'#ffe5a7',1.5);
   }
   path(c,'M54 30L62 34L70 30L62 40Z','#ffe09b');
   for(const x of [7,117])path(c,`M${x} 14l5 5 -5 5 -5 -5Z`,'#fff2bd');
  });
  this.focus=scene.add.image(0,0,mark).setDisplaySize(124,42).setVisible(false).setDepth(903).setName('river:next-step');
  if(index===4&&stage==='landing'){
   const foam=this.canvas('foam',242,39,c=>{
    for(let i=0;i<4;i++)line(c,`M${4+i*9} ${13+i*4}q40 -9 78 -2t78 -1t${74-i*11} 0`,i?'#c6e9e999':'#fffce1',i?1:2);
   });
   this.ripple=scene.add.image(1035,490,foam).setDisplaySize(242,39).setDepth(902);
  }
 }
 private canvas(tag:string,w:number,h:number,paint:(c:C)=>void,scale=1.5){
  const key='ash:river:'+this.seq+':'+tag,texture=this.scene.textures.createCanvas(key,Math.ceil(w*scale),Math.ceil(h*scale));
  if(!texture)return '__WHITE';
  const c=texture.getContext();c.save();c.scale(scale,scale);c.lineJoin='round';c.lineCap='round';paint(c);c.restore();texture.refresh();this.textures.push(key);return key;
 }
 station(id:string,role:RiverProp,x:number,y:number){
  const a=accents[this.index];
  const fresh=this.canvas(id+'-out',150,125,c=>station(c,role,false,a,this.art)),used=this.canvas(id+'-in',150,125,c=>station(c,role,true,a,this.art));
  const picture=this.scene.add.image(x,y,fresh).setOrigin(.5,117/125).setDisplaySize(150,125).setDepth(1000+y).setName('river:station:'+id);
  if(role==='ferry'){
   picture.setDepth(942);this.mooring=x;
   this.wake=this.scene.add.image(x,y-39,'vfx:soft-ring').setDepth(901).setDisplaySize(128,29).setAlpha(.4).setTint(0xb2e3e6);
  }
  this.plates.set(id,{picture,fresh,used,done:false});return picture;
 }
 carried(body:string){
  if(body!=='window-lamp')this.foot=this.scene.add.ellipse(0,0,54,12,0x0b0c11,.42).setDepth(906);
  const role:RiverProp|undefined=body==='river-cook'?'bowl':body==='river-witness'?'roll':body==='river-injured'?'plank':undefined;
  if(!role)return;
  const key=this.canvas('bundle',150,125,c=>station(c,role,false,accents[this.index]));
  this.witness=this.scene.add.image(0,0,key).setOrigin(.5,.85).setDisplaySize(36,30).setName('river:carried');
 }
 updateEscort(actor:Phaser.GameObjects.Image,xBefore:number){
  const {x,y}=actor;
  this.foot?.setPosition(x,y-2);
  if(actor.texture.key==='npc:sangjiu'){
   // Phase follows travelled distance. Feet stay planted on a stop or reload.
   const stride=Math.floor(x/17)%4;
   const frame=x-xBefore>.01?[1,2,3,2][stride]:0;
   if(Number(actor.frame.name)!==frame)actor.setFrame(frame);
  }
  if(!this.witness)return;
  if(Math.abs(x-xBefore)>.01)this.landingTilt=Math.sign(x-xBefore);
  this.witness.setPosition(x-14*this.landingTilt,y-43).setDepth(1001+y);
 }
 // One short arc of grit per real impact, no per-particle game objects.
 impact(x:number,y:number,age:number,dir:number,fire:boolean){
  if(this.strike&&age-this.strike.since<.095)return;
  this.strike={x,y,since:age,dir,fire};
  this.sparks??=this.scene.add.graphics().setDepth(1790);
 }
 guide(target:string|undefined,seconds:number,age:number,settings:{effects:boolean;reducedFlash:boolean}){
  const station=target&&this.plates.get(target);
  const live=settings.effects&&!settings.reducedFlash;
  this.focus.setVisible(!!station);
  if(station)this.focus.setPosition(station.picture.x,station.picture.y+2).setAlpha(live?.84+.15*Math.sin(age*4):1);
  if(this.ripple){
   const low=riverTideLow(seconds);
   this.ripple.setVisible(!this.plates.get('river-5-landing-2')?.done).setAlpha(low?.93:.41).setY(491+(low?4:-21)+(live?2*Math.sin(age*4):0));
  }
  if(this.wake)this.wake.setVisible(settings.effects).setX(this.mooring+(live?7*Math.sin(age*1.8):0));
  if(this.sparks&&this.strike){
   const {x,y,since,dir,fire}=this.strike,t=(age-since)/.26;
   const g=this.sparks.clear();
   if(!live||t>=1){this.strike=undefined;return;}
   for(let i=0;i<9;i++){
    const dx=dir*(23+(i*19)%57)*(i%4?1:-.64),dy=-7-(i*37)%58;
    const tx=x+dx*t,ty=y+dy*t+38*t*t;
    g.lineStyle(1.8-t,fire?(i%2?0xffac4d:0xffe7a4):(i%2?0xaff7ef:0xffe2aa),1-t);
    g.lineBetween(tx,ty,tx-dx*.13,ty-(dy+76*t)*.13);
   }
  }
 }
 setDone(id:string,done:boolean){
  const p=this.plates.get(id);if(!p||p.done===done)return;
  p.done=done;p.picture.setTexture(done?p.used:p.fresh);
 }
 destroy(){
  this.skyline?.destroy();this.banks.destroy();this.focus.destroy();this.ripple?.destroy();this.sparks?.destroy();
  this.foot?.destroy();this.wake?.destroy();this.witness?.destroy();for(const p of this.plates.values())p.picture.destroy();
  this.plates.clear();for(const key of this.textures)this.scene.textures.remove(key);this.textures.length=0;
 }
}
