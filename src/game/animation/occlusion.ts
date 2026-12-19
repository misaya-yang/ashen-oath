import type Phaser from 'phaser';
import coverage from './visibility-data.json';

const {columns,rows}=coverage,bytesPerRow=columns/8,frameBytes=rows*bytesPerRow;
const original:Record<string,string>=coverage.sheets;
const decoded=new Map<string,Uint8Array[]>();
// Frames belong to their TextureManager. Evicting a room's sheets also releases its alpha cache.
const paintedMasks=new WeakMap<Phaser.Textures.Frame,Uint8Array>();
let reader:CanvasRenderingContext2D|null;
export interface BodySample {
  atlas:string;frame:number;layout:number[];originX:number;originY:number;
  scale:number;x:number;y:number;dir:number;depth?:number;textureFrame?:Phaser.Textures.Frame;
}
function mask(body:BodySample):Uint8Array{
  if(original[body.atlas]){
    let all=decoded.get(body.atlas);
    if(!all){
      const bits=Uint8Array.from(atob(original[body.atlas]),c=>c.charCodeAt(0));
      all=Array.from({length:bits.length/frameBytes},(_,i)=>bits.subarray(i*frameBytes,(i+1)*frameBytes));
      decoded.set(body.atlas,all);
    }
    return all[body.frame];
  }
  const frame=body.textureFrame!;
  let bits=paintedMasks.get(frame);if(bits)return bits;
  if(!reader){
    const canvas=document.createElement('canvas');canvas.width=columns;canvas.height=rows;
    reader=canvas.getContext('2d',{willReadFrequently:true})!;
    reader.imageSmoothingEnabled=true;reader.imageSmoothingQuality='high';
  }
  reader.clearRect(0,0,columns,rows);
  const scaleX=columns/frame.realWidth,scaleY=rows/frame.realHeight;
  reader.drawImage(frame.source.image as CanvasImageSource,frame.cutX,frame.cutY,frame.cutWidth,frame.cutHeight,
    frame.x*scaleX,frame.y*scaleY,frame.cutWidth*scaleX,frame.cutHeight*scaleY);
  const rgba=reader.getImageData(0,0,columns,rows).data;
  bits=new Uint8Array(frameBytes);
  for(let i=0;i<rows*columns;i++)if(rgba[i*4+3]>99)bits[i>>3]|=1<<(i&7);
  paintedMasks.set(frame,bits);return bits;
}
function opaque(bits:Uint8Array,col:number,row:number){return !!(bits[row*bytesPerRow+(col>>3)]&(1<<(col&7)));}
/** Read a point in the immutable, already decoded authored coverage mask.
 * Missing art returns undefined; callers can keep a conservative fallback. */
export function paintedFrameCovers(body:BodySample,x:number,y:number):boolean|undefined {
  if(!original[body.atlas])return undefined;
  const [w,h]=body.layout;
  const c=Math.floor(((x-body.x)*body.dir/body.scale+body.originX)*columns/w);
  const r=Math.floor(((y-body.y)/body.scale+body.originY)*rows/h);
  return c>=0&&r>=0&&c<columns&&r<rows&&opaque(mask(body),c,r);
}

interface Torso {
  w:number;h:number;height:number;ox:number;oy:number;
  rows:{ly:number;xs:number[]}[];cells:number;
}
// Position, facing and scale move every frame; the occupied *local* torso
// samples do not. Use the decoded mask as a weak key so evicting room art
// also releases this data. One entry per mask even if its registration changes.
const torsos=new WeakMap<Uint8Array,Torso>();
function torso(body:BodySample):Torso {
  const bits=mask(body),[w,h,,,height]=body.layout,ox=body.originX,oy=body.originY;
  const prior=torsos.get(bits);
  if(prior&&prior.w===w&&prior.h===h&&prior.height===height&&prior.ox===ox&&prior.oy===oy)return prior;
  const shape:Torso={w,h,height,ox,oy,rows:[],cells:0};
  for(let r=0;r<rows;r++){
    const ly=(r+.5)*h/rows-oy;
    if(ly < -height*1.08||ly > -height*.20)continue;
    const xs:number[]=[];
    for(let c=0;c<columns;c++){
      const lx=(c+.5)*w/columns-ox;
      if(Math.abs(lx)<=height*.47&&opaque(bits,c,r))xs.push(lx);
    }
    if(xs.length){shape.rows.push({ly,xs});shape.cells+=xs.length;}
  }
  torsos.set(bits,shape);return shape;
}

/** Project the same opaque cell centers in row order. Once the requested
 * share is met further overlaps cannot change the answer. */
export function coversPlayer(player:BodySample,front:BodySample,minShare=0):boolean{
  const height=player.layout[4],[fw,fh]=front.layout,fx=front.originX,fy=front.originY;
  if(Math.abs(front.x-player.x)>height*player.scale*.47+Math.max(fx,fw-fx)*front.scale)return false;
  if(front.y+(fh-fy)*front.scale<player.y-height*player.scale*1.08||front.y-fy*front.scale>player.y-height*player.scale*.20)return false;
  const subject=torso(player),frontBits=mask(front);
  const need=minShare?Math.max(3,subject.cells*minShare):3;
  let overlaps=0;
  for(let i=0;i<subject.rows.length;i++){
    const {ly,xs}=subject.rows[i];
    const ey=Math.floor(((player.y+ly*player.scale-front.y)/front.scale+fy)*rows/fh);
    if(ey<0||ey>=rows)continue;
    for(let c=0;c<xs.length;c++){
      const worldX=player.x+player.dir*xs[c]*player.scale;
      const ex=Math.floor(((worldX-front.x)*front.dir/front.scale+fx)*columns/fw);
      if(ex>=0&&ex<columns&&opaque(frontBits,ex,ey)&&++overlaps>=need)return true;
    }
  }
  return false;
}
