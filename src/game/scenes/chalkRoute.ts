import type Phaser from 'phaser';
import type {Spot} from '../../data/content';

/** Two cuts in a wedge, like the windows in Ivra's lamp; drawn once on the
 * ground, below feet and shop props. No HUD compass or per-frame allocations. */
export function chalkRoute(scene:Phaser.Scene,from:Spot,to:Spot,stop:string){
 const g=scene.add.graphics().setName('ivra:chalk:'+stop).setDepth(910);
 const direction=Math.sign(to.x-from.x);
 const points=Math.abs(to.x-from.x)>360?[from,{x:from.x+105*direction,y:526},{x:to.x-124*direction,y:526},to]:[from,to];
 for(let section=1;section<points.length;section++){
  const a=points[section-1],b=points[section],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
  if(d<1)continue;
  const ux=dx/d,uy=dy/d,n=Math.max(1,Math.ceil(d/85));
  for(let i=0;i<n;i++){
   const t=(i+.5)/n,x=a.x+t*dx,y=a.y+t*dy;
   const path=()=>g.beginPath().moveTo(x-ux*7-uy*4,y-uy*7+ux*4).lineTo(x+ux*5,y+uy*5).lineTo(x-ux*7+uy*4,y-uy*7-ux*4).strokePath();
   g.lineStyle(5,0x251d22,.9);path();g.lineStyle(2,0xffc87b,.95);path();
  }
 }
 g.lineStyle(4,0x2c2421,.95).strokeEllipse(to.x,to.y+4,48,14);
 g.lineStyle(2,0xf2c47f,1).strokeEllipse(to.x,to.y+4,48,14);
 return g;
}
