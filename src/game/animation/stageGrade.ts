// Static separation of the painted world, not a post-process of the entire game.
// Y is the authored 720-high world; the floor starts to turn towards us around Y=370.
export const FIELD_GRADE={colour:[12,18,26] as const,top:-48,bottom:768};
const stops:readonly [number,number][]=[[-48,.204],[260,.204],[323,.186],[393,.104],[494,.092],[600,.105],[768,.135]];
export function paintFieldAtmosphere(c:CanvasRenderingContext2D){
 const {top,bottom,colour}=FIELD_GRADE,h=bottom-top,gradient=c.createLinearGradient(0,0,0,h);
 for(const [y,weight] of stops)gradient.addColorStop((y-top)/h,'rgba('+colour.join(',')+','+weight+')');
 c.fillStyle=gradient;c.fillRect(0,0,4,h);
}
// Reconstruct the broad stone / grass / reflection shapes, but not the bright
// one-pixel grit that reads like a warning in moving scenery. Do not blur props,
// silhouettes, telegraphs or paint a ground layer from some other biome.
export function paintLowBand(c:CanvasRenderingContext2D,source:CanvasImageSource,
 sw:number,sh:number,cut:number,w:number,h:number,feather:number){
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 c.drawImage(source,0,cut,sw,sh-cut,0,0,w,h);
 const fade=c.createLinearGradient(0,0,0,h);
 fade.addColorStop(0,'transparent');fade.addColorStop(Math.min(.95,feather/h),'black');fade.addColorStop(1,'black');
 c.globalCompositeOperation='destination-in';c.fillStyle=fade;c.fillRect(0,0,w,h);
 c.globalCompositeOperation='source-over';
}
export const shadowPlane=740;
export function paintActorContact(c:CanvasRenderingContext2D){
 // A weighted heel/toe ellipse with a readable core inside a broader penumbra.
 // Both remain BELOW the feet and all ground telegraphs; neither rotates when
 // the animation tilts, jumps, or faces the other way.
 const pool=(x:number,y:number,rx:number,ry:number,core:string,shoulder:string)=>{
  c.save();c.translate(x,y);c.scale(rx,ry);
  const f=c.createRadialGradient(0,0,0,0,0,1);
  f.addColorStop(0,core);f.addColorStop(.40,shoulder);f.addColorStop(1,'rgba(9,12,21,0)');
  c.fillStyle=f;c.fillRect(-1,-1,2,2);c.restore();
 };
 pool(48,22,48,12,'rgba(20,23,36,.73)','rgba(17,20,31,.58)');
 pool(55,20,33,8,'rgba(5,7,13,.97)','rgba(7,9,15,.86)');
}

type Projection={setPosition(x:number,y:number):Projection;setScale(x:number,y:number):Projection;setAlpha(a:number):unknown};
type ProjectedActor={boss:boolean;elite:boolean;dead:boolean};
/** Reuse the one atlas quad beneath each body. Height narrows and softens the
 * projection, but never drags it up off the floor with the jumping sprite. */
export function projectActorShade(node:Projection,actor:ProjectedActor,x:number,y:number,z:number,entry:number){
 const height=Math.max(0,z),fall=1-height/440;
 node.setPosition(x,y+3).setScale((actor.boss?2.55:actor.elite?1.32:1.15)*Math.max(.28,fall),
  (actor.boss?1.9:1.18)*Math.max(.45,fall)).setAlpha((actor.dead?.22:.92)*Math.max(.53,1-height/690)*entry);
}
