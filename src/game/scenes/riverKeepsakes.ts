import type Phaser from 'phaser';
import type {TownDefinition} from '../../data/content';
import type {RiverMemory} from './riverMemory';

type Paint=string|CanvasGradient;
let serial=0;
const ink='#251917',pale='#ffe1a3',rust='#943532',snow='#d0ebee';

// One small premultiplied plate at the foot of the board. No particle loop,
// additional requests or dynamic geometry while the player walks through town.
export function riverKeepsakes(scene:Phaser.Scene,town:TownDefinition,m:RiverMemory,fx:boolean){
  const width=m.forge?172:124,height=102,key='river-work:'+(++serial);
  const sheet=scene.textures.createCanvas(key,width*2,height*2);
  if(!sheet)return;
  const c=sheet.getContext();
  c.scale(2,2);c.translate(60,86);c.lineJoin='round';c.lineCap='round';
  function path(d:string,fill:Paint|null,stroke:Paint=ink,w=1.3){
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(w){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p);}
  }
  const line=(d:string,color:Paint,w=1)=>path(d,null,color,w);
  function oval(x:number,y:number,rx:number,ry:number,tint:Paint,border?:Paint){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fillStyle=tint;c.fill();
    if(border){c.strokeStyle=border;c.lineWidth=1;c.stroke();}
  }
  function metal(x:number,r:number){
    const b=c.createLinearGradient(x-r,0,x+r,0);
    b.addColorStop(0,'#573321');b.addColorStop(.18,'#b37239');b.addColorStop(.35,'#ffe098');
    b.addColorStop(.55,'#b17740');b.addColorStop(.82,'#59362a');b.addColorStop(1,'#d79a4b');
    return b;
  }
  function rope(d:string,color=rust){
    line(d,ink,4.1);line(d,color,2.9);
    c.setLineDash([2,3]);line(d,color===rust?'#ff9777':'#f6d9a1',1.35);c.setLineDash([]);
  }
  function token(x:number,y:number,r=6){
    oval(x,y,r,r*1.1,metal(x,r),ink);
    line(`M${x-r*.72} ${y}q0 ${-r} ${r} ${-r*.77}`,pale,.9);
    oval(x,y,r*.55,r*.6,'#613322','#e6b260');
    line(`M${x} ${y-r*.4}v${r*.8}m-2 -2h4`,'#efb461',1.1);
  }
  function bowl(x:number,y:number,rice:boolean){
    c.save();c.translate(x,y);
    const glaze=c.createLinearGradient(-12,0,13,0);
    glaze.addColorStop(0,'#66818a');glaze.addColorStop(.4,'#f5e6c5');glaze.addColorStop(1,'#425068');
    path('M-15 0Q-13 10 -6 11L-5 13H5L6 11Q13 10 15 0Z',glaze);
    line('M-12 5Q0 10 12 5','#285467',1.9);
    line('M-5 11L5 11',snow);
    oval(0,0,15,4,rice?'#856045':'#ad7936','#efd9ac');
    if(rice){
      path('M-10 0Q-4 -6 0 -5Q7 -5 11 0Q1 4 -10 0Z','#edce92','#f2d495');
      line('M0 -19Q-5 -12 2 -9M-5 -31Q-13 -22 -8 -19Q-4 -15 -7 -10M8 -12Q4 -17 9 -24','#f4edddbd',1.5);
    }else{
      const halo=c.createRadialGradient(0,-7,2,0,-7,19);
      halo.addColorStop(0,'#ffb234ae');halo.addColorStop(1,'#ff9d2000');
      oval(0,-7,19,19,halo);
      path('M0 0Q-7 -3 -4 -10Q-1 -7 1 -18Q9 -6 2 0Z','#ff9e32','#d46328');
      path('M0 0Q-3 -3 2 -10Q4 -4 0 0Z','#fffcce','#ffde6b');
    }
    c.restore();
  }
  function bell(x:number,y:number){
    c.save();c.translate(x,y);
    oval(0,-15,4.5,5,'#2b1a15','#ffcf76');
    path('M-15 8C-6 3 -14 -14 0 -14C14 -14 6 3 15 8L15 11H-15Z',metal(0,15));
    line('M-9 -5Q0 -3 9 -5M-12 5Q0 8 12 5','#613321',2.4);
    line('M-9 -6Q0 -4 9 -6M-12 4Q0 7 12 4',pale,.8);
    oval(0,10,15.5,3,'#2f201e','#e4a358');
    oval(-2,13,3,3,metal(-2,3),ink);
    c.restore();
  }
  // Cut ends and notches are intentionally asymmetric. A thin warm edge
  // catches the ferry lamp, the far edge stays in shadow.
  function timber(x:number,y:number,dx:number,dy:number){
    c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));const w=Math.hypot(dx,dy);
    path(`M0 -3L${w} -4l-4 3 5 1 -3 2L0 3Z`,'#6b422b');
    line(`M1 -2L${w-3} -3`,'#d89f62',1.35);line(`M3 1L${w*.6} 0l6 1`,'#39231e');
    oval(6,-.6,1.3,1.3,'#dfb173',ink);c.restore();
  }

  oval(0,0,52,8,'#18101455');oval(0,-1,42,5,'#120d0f80');
  timber(-30,-2,2,-64);timber(34,-3,-4,-54);
  timber(-34,-48,74,-3);timber(-38,-8,81,1);
  path('M-38 -11L-30 -16L35 -16L43 -10L21 -8L-31 -9Z','#79513a');
  line('M-35 -10L32 -9L37 -10','#dfb878',1.1);
  // Lantern and final return marker. The two banks' joined ropes survive
  // one ending; the other keeps only a snapped rafter and wet sailcloth.
  if(!m.home){
    rope('M-30 -60Q-38 -54 -32 -50L-28 -47');
  }else if(m.home==='answer'){
    rope('M-35 -64Q-20 -79 0 -66T34 -66Q47 -55 31 -50L0 -52Q-27 -47 -35 -64Z','#9c653c');
    rope('M-6 -61Q3 -77 12 -62Q9 -55 1 -64Q-9 -53 -14 -60Q-14 -68 0 -64L0 -54');
  }else{
    timber(-33,-60,45,-15);timber(19,-52,19,-18);
    path('M-29 -58L7 -71L4 -58L-2 -60L-4 -50L-11 -55L-17 -51L-23 -57Z','#aac3bd','#463a34');
    line('M-26 -57L5 -68M-18 -58L-14 -54','#eee3be',1.35);
    rope('M-6 -66Q-12 -62 -11 -55L-14 -45');
  }

  const answer=m.local==='answer';
  if(m.stop===0){
    if(answer){
      rope('M-11 -48Q-2 -40 3 -46Q5 -48 4 -50L3 -43');
      bell(3,-27);
      rope('M12 -48Q22 -34 39 -37Q35 -26 36 -20');
      token(19,-32);token(28,-29);token(37,-20);
    }else{
      timber(-14,-13,47,-26);timber(-8,-10,46,-26);
      rope('M-10 -17L-4 -9M24 -34L30 -27');
      for(const [x,y] of [[-13,-20],[-9,-26],[-4,-19],[7,-15],[-11,-14]]){
        c.save();c.translate(x,y);
        path('M-6 0L-3 -5L4 -4L6 1L1 5L-5 3Z','#272832','#15151c');
        line('M-5 0L-3 -4L2 -3','#9cb9c7');c.restore();
      }
      line('M-14 -7Q1 -4 13 -6M-7 -3L0 -3','#96b8c6');
    }
  }
  if(m.stop===1){
    if(answer){
      bell(16,-28);
      rope('M10 -50L25 -49L22 -44');
      line('M-11 -45L-10 -18M-2 -46L-2 -18','#efc581',1.6);
      for(let n=0;n<4;n++)token(-10+n%2*8,-19-n*6,4.6);
    }else{
      rope('M-11 -48Q6 -25 26 -43L30 -50','#97613d');
      rope('M-11 -12C-28 -34 32 -37 32 -19C31 -6 -2 -10 0 -20Q7 -27 16 -20L29 -13');
      line('M28 -14L38 -15M28 -13L35 -9M30 -13L39 -11','#ffc282',1.5);
      path('M15 -34L35 -32L32 -17L12 -19Z','#dcc99b');
      line('M19 -30L17 -23M23 -30L21 -23M27 -29L25 -22M31 -29L29 -22M16 -25L30 -26','#704236',1.45);
    }
  }
  if(m.stop===2){
    if(answer){
      bowl(5,-25,true);
      line('M15 -19L35 -38M17 -18L37 -34',ink,3);
      line('M15 -19L35 -38M17 -18L37 -34','#e09f58',1.25);
      rope('M33 -48L31 -38');
    }else{
      rope('M-19 -27Q5 -4 35 -27','#9c653c');
      path('M-18 -18Q-2 -13 9 -18T38 -16L36 -9L-16 -10Z','#2c545f','#27373b');
      bowl(8,-26,false);
      line('M-11 -14Q-5 -12 3 -13M14 -12L31 -14M-17 -11L-4 -10','#b9ded6',1.3);
    }
  }
  if(m.stop===3){
    path('M-41 -5Q-31 -15 -16 -8Q-3 -12 5 -5Q19 -12 29 -7Q42 -12 49 -2Q40 3 17 2L-25 3Z','#88a5b0','#3f515f');
    line('M-38 -6Q-33 -11 -16 -7L-7 -8M5 -6Q16 -9 24 -8M29 -6L38 -7',snow,2);
    line('M-26 -52L19 -54Q29 -56 34 -53',snow,3);
    if(answer){
      rope('M-17 -44Q-3 -4 30 -40L36 -47');
      for(const [x,y] of [[-13,-35],[-3,-26],[10,-25],[21,-32],[30,-40]]){
        rope(`M${x} ${y}q6 -7 6 0q-1 5 -6 1l1 7`,'#b4773a');
      }
    }else{
      timber(-13,-8,50,-55);timber(31,-5,-41,-48);
      line('M0 -30L11 -39M2 -25L15 -35M6 -24L18 -30',snow,3);
      rope('M1 -25L16 -34L17 -31L4 -22L9 -13');
    }
  }
  if(m.forge){
    oval(69,1,29,5,'#170f155e');
    timber(45,-5,47,-1);timber(52,-13,37,-1);
    if(m.forge==='answer'){
      path('M52 -13L62 -32L70 -28L61 -10Z',metal(62,12));
      oval(68,-32,8,8,metal(68,8),ink);oval(68,-32,4,4,'#231e21','#efc785');
      rope('M74 -36Q92 -33 85 -15','#9d633f');
    }else{
      path('M51 -11L55 -27L80 -29L86 -13Q70 -7 51 -11Z','#503c33');
      path('M52 -13L56 -27L65 -27L62 -11Z',metal(56,9));
      line('M54 -15Q71 -12 84 -17M58 -24L78 -26','#ba8354',1.3);
      for(const x of [59,75]){
        oval(x,-30,5.4,6,metal(x,5.4),ink);oval(x,-30,2.6,3.1,'#302526','#cb9756');
        rope(`M${x} -30l-7 -7`,'#a07048');
      }
    }
  }
  if(m.home){
    // She has taken the tallies off the cord to count the arrivals in person.
    oval(-6,2,17,3,'#241719bb');
    for(const x of [-15,-11,-6,2]){oval(x,0,6,2.3,metal(x,6),ink);oval(x,-1,5,1.4,'#bc843d','#f8c775');}
    token(-9,-5,5);
  }
  // Tiny irregular flecks of soot and worn varnish, fixed across reloads.
  c.save();c.globalCompositeOperation='source-atop';
  let noise=7919;
  const sample=()=>((noise=(Math.imul(noise,1664525)+1013904223)>>>0)>>>8)/16777216;
  for(let n=0;n<1850;n++){
    c.fillStyle=n%5?'#20141252':'#fff2c136';
    c.fillRect(-44+sample()*(m.forge?142:93),-76+sample()*80,.4+sample()*2.7,.3+sample()*.68);
  }
  c.restore();
  if(fx){
    const glow=c.createRadialGradient(-33,-37,4,-33,-37,28);
    glow.addColorStop(0,'#ffab4a82');glow.addColorStop(1,'#ff9d3b00');
    oval(-33,-37,28,28,glow);
  }
  const lamp=scene.textures.get('prop:vault-votive').getSourceImage();
  c.drawImage(lamp as CanvasImageSource,-46,-58,23,40);
  sheet.refresh();
  const x=town.board.x-149,y=town.board.y+81;
  const image=scene.add.image(x,y,key).setOrigin(60/width,86/height).setScale(.5)
    .setDepth(1295).setName('town-memory:river:'+m.key);
  return {key,image};
}
