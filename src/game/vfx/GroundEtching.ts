import type Phaser from 'phaser';
import type {Pen,Point} from './BossBrush';

const bankKey='vfx:scorched-bank',rimKey='vfx:scorched-rim';

/** A single, world-locked wash of burnt fibres. Both stamps taper to zero
 * before the canvas edge. Only the inboard side of a seam receives pigment. */
function bake(scene:Phaser.Scene,key:string,rim:boolean){
  const textures=scene.textures;
  if(textures?.exists?.(key))return true;
  const w=rim?256:512,h=rim?256:64,tex=textures?.createCanvas?.(key,w,h);
  if(!tex)return false;
  const g=tex.getContext();
  const wash=rim?g.createRadialGradient(128,128,0,128,128,128):g.createLinearGradient(0,h,0,0);
  const add=(v:number,alpha:number)=>wash.addColorStop(v,'rgba(255,255,255,'+alpha+')');
  add(0,0);add(.39,.07);add(.71,.22);
  if(rim){add(.91,.5);add(.972,.74);}
  else{add(.84,.27);add(.965,.13);}
  add(1,0);
  g.fillStyle=wash;g.fillRect(0,0,w,h);
  let seed=713;
  const roll=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
  g.strokeStyle='#fff';g.fillStyle='#fff';g.lineCap='round';
  for(let i=0;i<(rim?205:138);i++){
    const u=roll(),v=roll()**2,x=w*u,y=2+v*24+9*(1+Math.sin(23*u)),length=4+roll()*79,sweep=roll()*31;
    g.globalAlpha=(.12+.64*roll())*(1-v*.45);
    g.lineWidth=.4+roll()*1.9;
    g.beginPath();
    if(rim){
      const angle=u*2*Math.PI;
      g.arc(128,128,124-v*36,angle,angle+length/150);
    }else{
      const reach=1+(y-1)*(.55+.38*Math.sin(22*u));
      g.moveTo(x-length*.33,Math.min(61,y+sweep));
      g.bezierCurveTo(x-length*.16,reach+9,x+length*.14,reach,x+length*.66,reach);
    }
    g.stroke();
    if(i%2===0){
      const t=i*1.907,r=77+roll()*44;
      g.beginPath();
      g.arc(rim?128+Math.cos(t)*r:x,rim?128+Math.sin(t)*r:5+roll()*49,.41+roll()*1.24,0,2*Math.PI);
      g.fill();
    }
  }
  if(!rim){
    const taper=g.createLinearGradient(0,0,w,0);
    taper.addColorStop(0,'transparent');taper.addColorStop(.13,'rgba(255,255,255,.61)');
    taper.addColorStop(.24,'white');taper.addColorStop(.39,'rgba(255,255,255,.37)');
    taper.addColorStop(.57,'white');taper.addColorStop(.74,'rgba(255,255,255,.47)');
    taper.addColorStop(.82,'white');taper.addColorStop(1,'transparent');
    g.globalCompositeOperation='destination-in';g.globalAlpha=1;g.fillStyle=taper;g.fillRect(0,0,w,h);
  }
  tex.refresh();
  return true;
}

/** Scene-local pool, deliberately separate from hit flashes. Combat graphics
 * remain legible when effects are disabled or every wash is in use. */
export class GroundEtching{
  private used=0;
  private images:Phaser.GameObjects.Image[]=[];
  constructor(private scene:Phaser.Scene,private depth:number){}
  clear(){
    while(this.used>0)this.images[--this.used].setVisible(false);
  }
  destroy(){
    for(const image of this.images)image.destroy();
    this.images.length=this.used=0;
  }
  private dab(key:string,x:number,y:number,w:number,h:number,angle:number,color:number,a:number){
    if(this.used>=28||w<4||h<3||a<.01||!this.scene.add?.image||!bake(this.scene,key,key===rimKey))return;
    const index=this.used++;
    const im=this.images[index]??=this.scene.add.image(0,0,key).setDepth(this.depth).setBlendMode('ADD');
    if(im.texture.key!==key)im.setTexture(key);
    im.setOrigin(.5,key===bankKey?0:.5).setPosition(x,y).setRotation(angle).setDisplaySize(w,h)
      .setTint(color).setAlpha(a).setVisible(true);
  }
  rim(x:number,y:number,rx:number,ry:number,color:number,a:number){
    this.dab(rimKey,x,y,rx*2,ry*2,0,color,a);
  }
  burn(x:number,y:number,dx:number,dy:number,width:number,color:number,alpha:number){
    const length=Math.hypot(dx,dy);
    this.dab(bankKey,x+dx*.5,y+dy*.5,length,Math.abs(width),Math.atan2(dy,dx)+(width<0?Math.PI:0),color,alpha);
  }
}

export type Rake=(color:number,light:number,alpha:number)=>void;

/** Bright pigment catches only on fragments of the true edge. Scatter and
 * hairlines turn inwards, not out into the adjacent safe lane. */
export function cinders(g:Pen,x:number,y:number,dx:number,dy:number,inset:number,
                        color:number,light:number,alpha:number,paint?:GroundEtching){
  const length=Math.hypot(dx,dy);
  if(length<12)return;
  const tx=dx/length,ty=dy/length,nx=-ty*inset,ny=tx*inset;
  paint?.burn(x,y,dx,dy,inset,color,.93*alpha);
  const n=Math.min(16,Math.max(1,Math.round(length/(Math.abs(ty)>.8?65:117))));
  const step=length/n;
  for(let i=0;i<n;i++){
    const phase=tx*2.9+ty*4.6+inset*.036;
    const noise=Math.cos(i*27.91+phase),split=Math.sin(i*16.89+phase);
    const seam=step*(i+.09+.072*noise),span=step*(.71+.12*split);
    const px=x+tx*seam,py=y+ty*seam,k=.59+.27*noise;
    const weight=alpha*(.78+.21*split);
    // A strand curls out from the hot side, runs tangent at its brightest
    // point and folds back into the lane. Long rails never meet at a corner.
    let X=px+nx*k,Y=py+ny*k;
    for(let j=1;j<=6;j++){
      const t=j/6,tail=1-t,v=k*(tail*tail*tail+.1*t*t*(1+split));
      const run=span*t*(.54+.46*t);
      const u=px+tx*run+nx*v,w=py+ty*run+ny*v;
      const f=Math.sin(Math.PI*t*.93),a=weight*f;
      g.lineStyle(1.2+4.5*f,color,a*.46).lineBetween(X,Y,u,w);
      g.lineStyle(.6+1.15*f,light,a).lineBetween(X,Y,u,w);
      if(j===4){
        g.fillStyle(light,weight).fillCircle(u,w,1.13+.58*split);
        g.fillStyle(color,weight*.87).fillCircle(u+nx*.21-tx*6,w+ny*.21-ty*6,1.5);
      }
      X=u;Y=w;
    }
  }
}

type Bounds={left:number;right:number;top:number;bottom:number};
const atWall=(a:Point,b:Point,box:Bounds)=>
 (Math.abs(a.x-b.x)<1e-5&&(Math.abs(a.x-box.left)<1e-5||Math.abs(a.x-box.right)<1e-5))||
 (Math.abs(a.y-b.y)<1e-5&&(Math.abs(a.y-box.top)<1e-5||Math.abs(a.y-box.bottom)<1e-5));

/** Walk only the exposed contact edges. Polygon clipping also inserts
 * synthetic segments along the arena walls. Inking these would close two
 * parallel tracks into a false, screen-aligned red box. */
export function rakeContour(g:Pen,vertices:Point[],color:number,light:number,alpha:number,
                            width:number,paint?:GroundEtching,box?:Bounds,broken=false){
  if(vertices.length<3)return;
  let x=0,y=0;
  for(const p of vertices){x+=p.x;y+=p.y;}
  x/=vertices.length;y/=vertices.length;
  let tracing=false;
  for(let i=0;i<vertices.length;i++){
    const a=vertices[i],b=vertices[(i+1)%vertices.length],dx=b.x-a.x,dy=b.y-a.y;
    const len=Math.hypot(dx,dy);
    if(len<.001)continue;
    if(box&&atWall(a,b,box)){
      if(tracing){g.strokePath();tracing=false;}
      continue;
    }
    // An assisted sword, charge or arrow can have four equally long sides.
    // Use brief dashes at the actual sweep limits so a narrow sidestep
    // can still be judged exactly, without connecting them into rails.
    if(broken){
      const reach=Math.min(.24,18/len);
      g.lineStyle(1.05,color,alpha*.84).beginPath().moveTo(a.x,a.y)
        .lineTo(a.x+dx*reach,a.y+dy*reach).moveTo(b.x-dx*reach,b.y-dy*reach).lineTo(b.x,b.y).strokePath();
      const inside=((y-a.y)*dx-(x-a.x)*dy)/len;
      const inset=Math.sign(inside)*Math.min(width,Math.abs(inside)*.76);
      cinders(g,a.x,a.y,dx,dy,inset,color,light,alpha,paint);
      continue;
    }
    if(!tracing)g.lineStyle(1.05,color,alpha*(len<31?.78:.36)).beginPath().moveTo(a.x,a.y);
    g.lineTo(b.x,b.y);tracing=true;
    if(len<31)continue;
    g.strokePath();tracing=false;
    const inside=((y-a.y)*dx-(x-a.x)*dy)/len;
    const inset=Math.sign(inside)*Math.min(width,Math.abs(inside)*1.2,64);
    cinders(g,a.x,a.y,dx,dy,inset,color,light,alpha,paint);
  }
  if(tracing)g.strokePath();
}

// Always-readable structural ink, independent of the optional material wash above.
export {paintForecasts} from './forecastInk';
