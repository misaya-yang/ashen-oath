import Phaser from 'phaser';
import measured from './actor-crops.json';

interface Page {hash:string;w:number;h:number;cells:number[][]}
const pages:Record<string,Page>=measured;
type Grid={frameWidth:number;frameHeight:number;endFrame:number};

/** Upload only the painted part of each decoded frame. Phaser's trim offsets
 * retain the logical frame, so origins, collision, timing and socket maths all
 * keep using the original coordinates. No synchronous pixel reads at boot. */
function compact(scene:Phaser.Scene,key:string,image:HTMLImageElement,grid:Grid,page:Page){
  const w=grid.frameWidth,h=grid.frameHeight,columns=Math.floor(image.naturalWidth/w);
  if(!columns||columns*Math.floor(image.naturalHeight/h)<page.cells.length)return false;
  const canvas=document.createElement('canvas');
  canvas.width=page.w;canvas.height=page.h;
  const ctx=canvas.getContext('2d');
  if(!ctx)return false;
  const frames=page.cells.map(([left,top,width,height,x,y],i)=>{
    ctx.drawImage(image,(i%columns)*w+left,Math.floor(i/columns)*h+top,width,height,x,y,width,height);
    return {filename:String(i),frame:{x,y,w:width,h:height},trimmed:true,rotated:false,
      sourceSize:{w,h},spriteSourceSize:{x:left,y:top,w:width,h:height}};
  });
  const texture=scene.textures.create(key,canvas);
  return !!texture&&!!scene.textures.addAtlas(key,texture,{frames});
}

/** Cached and in-flight sheets go through the same registration. Keep the
 * loader's own progress, retries and failure handling on the cold path. */
export function queueCompact(scene:Phaser.Scene,key:string,path:string,hash:string|undefined,grid:Grid,image?:HTMLImageElement){
  const page=pages[key];
  if(!page||!hash?.startsWith(page.hash)||page.cells.length!==grid.endFrame+1||
     !scene.textures.create||!scene.load.addFile||scene.game.renderer?.type!==Phaser.WEBGL)return false;
  const renderer=scene.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  if(renderer.getMaxTextureSize()<Math.max(page.w,page.h))return false;
  if(image)return compact(scene,key,image,grid,page);
  class ActorFile extends Phaser.Loader.FileTypes.SpriteSheetFile {
    override addToCache(){
      if(!compact(scene,key,this.data,grid,page))super.addToCache();
    }
  }
  scene.load.addFile(new ActorFile(scene.load,key,path,grid));
  return true;
}
