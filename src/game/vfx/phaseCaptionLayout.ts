/** The battle HUD is native DOM, while the speaker and its caption are in the
 * world camera. Solve in physical CSS pixels so a cropped/translated phone
 * canvas, an open blood-moon bar and a zoomed camera all share one frame. */
export interface Box{left:number;top:number;right:number;bottom:number}
interface XY{x:number;y:number}
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(n,b));
const box=(x:number,y:number,w:number,h:number):Box=>({left:x,top:y,right:x+w,bottom:y+h});
const w=(r:Box)=>r.right-r.left,h=(r:Box)=>r.bottom-r.top;
const intersection=(a:Box,b:Box):Box=>({left:Math.max(a.left,b.left),right:Math.min(a.right,b.right),top:Math.max(a.top,b.top),bottom:Math.min(a.bottom,b.bottom)});
const overlaps=(a:Box,b:Box)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
const pad=(r:Box,d:number):Box=>({left:r.left-d,right:r.right+d,top:r.top-d,bottom:r.bottom+d});
const visible=(b:Box)=>w(b)>0&&h(b)>0;
export interface Speaker{head:XY;foot:XY;protectStance?:boolean}
/** Individual opaque groups, not the fullscreen transparent HUD/controls container. */
const solidHud=['.boss-hud','.boss-callout','.blood-moon-hud','.player-hud','.location-hud','.dungeon-minimap','.combo-counter','.game-fullscreen-control button','.toast','.dnf-boss-slab','.hotbar','.portrait-battle','.touch-meter','.v6-actions','.v6-turn-tip','.v6-drawer-toggle','.v6-interact','.v6-stick','.field-controls'].join(',');
export interface CaptionSpace{canvas:Box;aperture:Box;blocked:Box[]}
export function readCaptionSpace(canvas:HTMLCanvasElement|undefined):CaptionSpace|undefined{
 const stage=canvas?.closest?.('#stage');if(!canvas||!stage)return;
 const canvasRect=canvas.getBoundingClientRect(),stageRect=stage.getBoundingClientRect();
 const aperture=intersection(canvasRect,stageRect);if(!visible(aperture))return;
 const blocked:Box[]=[];
 for(const el of canvas.ownerDocument.querySelectorAll(solidHud)){
  const b=intersection(aperture,el.getBoundingClientRect());if(visible(b))blocked.push(b);
 }
 return {canvas:canvasRect,aperture,blocked};
}
/** Returns Phaser world (x centre, y BOTTOM) or no slot if the speaker is
 * off-camera/no caption can fit. Never covers a face to avoid an HUD bar. */
export function phaseCaptionPosition(space:CaptionSpace,view:Box,speaker:Speaker,player:Speaker|undefined,
 width:number,height:number,above:number):XY|undefined{
 const {canvas,aperture}=space,sx=w(canvas)/w(view),sy=h(canvas)/h(view);
 if(!(sx>0&&sy>0&&Number.isFinite(sx)&&Number.isFinite(sy)))return;
 const toScreen=(p:XY)=>({x:canvas.left+(p.x-view.left)*sx,y:canvas.top+(p.y-view.top)*sy});
 const head=toScreen(speaker.head),margin=6,half=width*sx/2,tall=height*sy;
 if(head.x<aperture.left-20*sx||head.x>aperture.right+20*sx||w(aperture)<2*(half+margin)||h(aperture)<tall+2*margin)return;
 const face=(actor:Speaker)=>{const p=toScreen(actor.head),height=Math.max(1,toScreen(actor.foot).y-p.y);
  // At the back of the arena the blood-moon bar can push dialogue down
  // across the cast. Leave the ritual stance and floor markers visible.
  if(actor.protectStance){
   const foot=toScreen(actor.foot),span=Math.max(32*sx,.43*height);
   return box(Math.min(foot.x,p.x)-span,p.y-2,2*span+Math.abs(foot.x-p.x),height+26*sy);
  }
  const r=clamp(height*.17,12,68);return box(p.x-r,p.y-2,r*2,Math.max(16,height*.29));};
 const blocks=space.blocked.concat([face(speaker)],player?[face(player)]:[]).map(b=>pad(b,margin));
 const minX=aperture.left+margin+half,maxX=aperture.right-margin-half,minY=aperture.top+margin+tall,maxY=aperture.bottom-margin;
 const want={x:head.x,y:head.y-above*sy},cx=(x:number)=>clamp(x,minX,maxX),cy=(y:number)=>clamp(y,minY,maxY);
 const px=cx(want.x),py=cy(want.y);
 const ok=(x:number,y:number)=>{const r=box(x-half,y-tall,half*2,tall);return !blocks.some(b=>overlaps(r,b));};
 let X=px,Y=py;
 if(!ok(X,Y)){
  // The unobstructed feasible area has edges along an occupied rect or the
  // aperture edge. Include their corners, not just a fixed "below HUD" slot.
  const xs=new Set([px,minX,maxX]),ys=new Set([py,minY,maxY]);
  for(const b of blocks){xs.add(cx(b.left-half-.01));xs.add(cx(b.right+half+.01));ys.add(cy(b.top-.01));ys.add(cy(b.bottom+tall+.01));}
  let best=Infinity;
  for(const x of xs)for(const y of ys){if(!ok(x,y))continue;
   const score=(x-px)**2+(y-py)**2*1.15;
   if(score<best){best=score;X=x;Y=y;}
  }
  if(!Number.isFinite(best))return;
 }
 return {x:view.left+(X-canvas.left)/sx,y:view.top+(Y-canvas.top)/sy};
}
