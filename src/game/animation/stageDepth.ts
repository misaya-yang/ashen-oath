// Painterly receiving light, a rear verge and foreground fragments. All use the
// existing room palette; none of these mark a pickup, an exit or an attack.
type Ctx=CanvasRenderingContext2D;
export type StageFamily='stone'|'roots'|'water'|'ice'|'forge';
export const stageFamily=(id:string):StageFamily=>id==='ashwood'?'roots':id==='drowned'||id==='greyharbor'||id==='moonquay'?'water':id==='frostpeak'||id==='frostwatch'?'ice':id==='sunforge'?'forge':'stone';
function bean(c:Ctx,x:number,y:number,w:number,h:number,centre:string,rim:string){
 c.save();c.translate(x,y);c.scale(w,h);const f=c.createRadialGradient(0,0,0,0,0,1);
 f.addColorStop(0,centre);f.addColorStop(1,rim);c.fillStyle=f;c.fillRect(-1,-1,2,2);c.restore();
}
/** Off-axis, elongated penumbra + compact core under weight. The origin of the
 * image is the foot, not its visual centre; unlike a radial halo this has a light direction. */
export function paintFootShade(c:Ctx){
 c.save();c.translate(88,12);c.transform(1,-.17,0,1,0,0);
 bean(c,-24,1,55,8,'rgba(23,21,31,.65)','rgba(23,21,31,0)');
 bean(c,-8,.4,35,6,'rgba(11,12,19,.72)','rgba(11,12,19,0)');
 c.restore();bean(c,88,12,28,5,'rgba(6,9,15,.94)','rgba(6,9,15,0)');
}
function noise(seed:number){let n=seed;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
/** A half-resolution receiver; projected rays/patterns start at the far verge, then
 * spread and soften toward the viewer. Paint once at entry, not on every render. */
export function paintStageLight(c:Ctx,kind:StageFamily,seed:number){
 const rnd=noise(seed),warm=kind==='stone'||kind==='forge',wet=kind==='water'||kind==='ice';
 const highlight=warm?'242,197,133':wet?'177,208,220':'181,136,119';
 const shadow=warm?'21,23,37':wet?'21,36,52':'23,22,31';
 const h=212,w=840;
 // Uneven sunlight falls between columns/branches; no uniform screen-space darkening.
 for(let i=0;i<6;i++){
   const x=60+i*147+(rnd()-.5)*55,y=74+rnd()*50;
   c.save();c.translate(x,y);c.transform(1,-.26,-.70,1,0,0);
   bean(c,0,0,82+rnd()*48,22+rnd()*16,'rgba('+highlight+',.22)','rgba('+highlight+',0)');
   c.restore();
 }
 // The intercept grows with depth. Irregular leaf/branch gaps in woodland,
 // squared window mullions in stone. Both lie on the actual moving floor.
 c.save();c.globalCompositeOperation='multiply';
 for(let i=0;i<5;i++){
   const xx=106+i*187+(rnd()-.5)*28,thick=6+rnd()*8;
   c.save();c.translate(xx,0);c.transform(1,0,-.83,1,0,0);
   const sh=c.createLinearGradient(0,0,0,h);sh.addColorStop(0,'rgba('+shadow+',0)');sh.addColorStop(.28,'rgba('+shadow+',.09)');sh.addColorStop(.63,'rgba('+shadow+',.19)');sh.addColorStop(1,'rgba('+shadow+',.02)');
   // Two-pass feathered shaft avoids ~100 per-room CPU canvas Gaussian blur calls.
   c.fillStyle=sh;
   c.beginPath();c.moveTo(-thick*.65,2);c.lineTo(thick*.70,2);c.lineTo(thick*2.15,h);c.lineTo(-thick*1.45,h);c.fill();
   c.beginPath();c.moveTo(-thick*.38,2);c.lineTo(thick*.44,2);c.lineTo(thick*1.68,h);c.lineTo(-thick*.98,h);c.fill();
   if(kind==='roots'){
    for(let b=0;b<4;b++){const by=53+b*33,dx=(b%2?1:-1)*(19+21*rnd());
      c.beginPath();c.moveTo(0,by+8);c.quadraticCurveTo(dx*.5,by-9,dx,by-26);c.quadraticCurveTo(dx*.56,by-1,1,by+13);c.fill();
      for(let k=0;k<4;k++)bean(c,dx+(rnd()-.5)*22,by-20+(rnd()-.5)*9,6+rnd()*10,2.4+rnd()*2.4,'rgba('+shadow+',.22)','rgba('+shadow+',0)');
    }
   }else if(warm){
    c.fillRect(-28,132,56,6);c.fillRect(-25,143,50,4.5);
   }
   c.restore();
 }
 c.restore();
 // Sun flecks only on wet/thawed stone. Rough, short and rare, never a fake loot glint.
 if(wet)for(let i=0;i<53;i++){const x=rnd()*w,y=48+rnd()*140;bean(c,x,y,2+rnd()*6,.4+rnd()*.5,'rgba('+highlight+',.3)','rgba('+highlight+',0)');}
}
export interface ApronPiece{prop:string;x:number;y:number;width:number;tint:number;travel:number;flip?:boolean}
export function apronPieces(f:StageFamily,width:number):ApronPiece[]{
 const root=f==='roots',ice=f==='ice',wet=f==='water',ref=width>=1450?width*.69:width*.86;
 // Physically below the near edge (last controllable foot y=566); just the rim frames
 // the view. No repeated row of billboards and no arch-shaped non-interactive fake exits.
 return [
  {prop:root?'root':wet?'waterside':'column',x:-26,y:681,width:root?298:wet?278:244,tint:root?0xaaa0a3:ice?0xd2dceb:0xb7b5bb,travel:1.09},
  {prop:root?'root':wet||ice?'waterside':'column',x:ref+124,y:730,width:root?332:wet?248:213,tint:root?0x97939b:ice?0xc5d4dd:0xaba7a3,travel:1.12,flip:true}
 ];
}
/** Feather an authored *native city paving* strip only, keeping walls on the far
 * projection. Previously the reflected pavement translated with the skyline. */
export function cityDeck(c:Ctx,source:CanvasImageSource,sw:number,sh:number,h:number){
 c.drawImage(source,0,sh*(1-h/744),sw,sh*h/744,0,0,sw,h);
 const fade=c.createLinearGradient(0,0,0,h);
 fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(.12,'rgba(0,0,0,.15)');
 fade.addColorStop(.27,'rgba(0,0,0,.94)');fade.addColorStop(.36,'black');fade.addColorStop(1,'black');
 c.globalCompositeOperation='destination-in';c.fillStyle=fade;c.fillRect(0,0,sw,h);c.globalCompositeOperation='source-over';
}

export type LivingPatchKind='fire'|'cloth'|'sway'|'water'|'flutter'|'pulse'|'shimmer';
export interface LivingPatch{x:number;y:number;w:number;h:number;frames:number;period:number;kind:LivingPatchKind}
export const livingScenery:Readonly<Record<string,LivingPatch>>={
 sanctuary:{x:436,y:252,w:83,h:78,frames:16,period:1180,kind:'fire'},
 ashwood:{x:198,y:85,w:122,h:188,frames:20,period:3140,kind:'cloth'},
 bellcrypt:{x:92,y:118,w:172,h:168,frames:16,period:3600,kind:'sway'},
 drowned:{x:452,y:278,w:156,h:74,frames:16,period:2600,kind:'water'},
 frostpeak:{x:416,y:154,w:144,h:92,frames:16,period:2200,kind:'flutter'},
 sunforge:{x:590,y:218,w:92,h:112,frames:16,period:1680,kind:'pulse'},
 throne:{x:496,y:146,w:112,h:114,frames:16,period:3200,kind:'shimmer'},
};
/** Render a small animation atlas from the *actual painted object*, instead of laying a
 * particle sticker over it. The ambient picture, pole and burning brazier do not move.
 * Every edge of the patch has zero displacement; neighbouring paint remains continuous. */
export function paintLivingPatch(c:Ctx,source:CanvasImageSource,p:LivingPatch){
 const {x,y,w,h,frames,kind}=p,cloth=kind==='cloth',fire=kind==='fire',cols=4,aw=w*cols;
 // One source read and one GPU upload per room, never a readback during play.
 c.drawImage(source,x,y,w,h,0,0,w,h);
 const src=c.getImageData(0,0,w,h).data,dst=c.createImageData(aw,h*Math.ceil(frames/cols)),data=dst.data;
 for(let f=0;f<frames;f++){
  const phi=f/frames*Math.PI*2,ox=f%cols*w,oy=Math.floor(f/cols)*h;
  for(let iy=0;iy<h;iy++){
   const v=iy/(h-1);
   const vEdge=Math.min(1,v*15,(1-v)*15);
   if(fire||cloth){
    const base=cloth?Math.max(0,(v-.075)/.925):Math.sin(Math.PI*v)*(1-v*.62);
    // Follow the taper of the split hem. The beam, masonry and outside scenery remain still.
    const left=cloth?Math.max(3,57-58*v):13,right=cloth?Math.max(left+28,109-34*v):64;
    const wave=cloth?base*(6.4*Math.sin(phi-v*1.9)+2.2*Math.sin(phi*2-v*4.8)):
     base*(3.9*Math.sin(phi+v*6)+1.7*Math.sin(2*phi-v*3));
    const lift=base*(cloth?1.8*Math.sin(phi-v*3):3.1*Math.sin(phi*2+v*3));
    for(let ix=0;ix<w;ix++){
     const fade=Math.max(0,Math.min(1,(ix-left+6)/11,(right+5-ix)/10))*vEdge;
     const px=Math.max(0,Math.min(w-1,ix-wave*fade)),py=Math.max(0,Math.min(h-1,iy-lift*fade));
     const lx=Math.floor(px),ly=Math.floor(py),a=(ly*w+lx)*4,b=a+(lx<w-1?4:0),offset=ly<h-1?w*4:0,j=((iy+oy)*aw+ix+ox)*4;
     const fx=px-lx,fy=py-ly,aa=(1-fx)*(1-fy),bb=fx*(1-fy),cc=(1-fx)*fy,dd=fx*fy;
     for(let ch=0;ch<3;ch++)data[j+ch]=aa*src[a+ch]+bb*src[b+ch]+cc*src[a+offset+ch]+dd*src[b+offset+ch];
     data[j+3]=255;
    }
    continue;
   }
   const softEdgeY=Math.min(1,v*8,(1-v)*8);
   for(let ix=0;ix<w;ix++){
    const u=ix/(w-1),fade=Math.min(1,u*8,(1-u)*8)*softEdgeY;
    let wave=0,lift=0,gain=1;
    if(kind==='sway'){
     const hang=Math.max(0,(v-.08)/.92);
     wave=hang*4.2*Math.sin(phi);
     lift=hang*.85*(1-Math.cos(phi));
    }else if(kind==='water'){
     wave=3.2*Math.sin(phi+v*12.5)+1.2*Math.sin(phi*2-v*19);
     lift=.9*Math.sin(phi+u*8);
     gain=1+.08*fade*Math.sin(phi+v*10);
    }else if(kind==='flutter'){
     wave=3.6*Math.sin(phi-u*4.5+v*2.4)+1.3*Math.sin(phi*2-u*8);
     lift=1.5*Math.sin(phi-u*3.2);
    }else if(kind==='pulse'){
     wave=2.5*Math.sin(phi+v*9);
     lift=2.6*Math.sin(phi*2+v*5);
     gain=1+.14*fade*Math.sin(phi);
    }else{
     wave=1.8*Math.sin(phi+v*5.2);
     lift=2.1*Math.sin(phi+u*4.1);
     gain=1+.12*fade*(.5+.5*Math.sin(phi));
    }
    const px=Math.max(0,Math.min(w-1,ix-wave*fade)),py=Math.max(0,Math.min(h-1,iy-lift*fade));
    const lx=Math.floor(px),ly=Math.floor(py),a=(ly*w+lx)*4,b=a+(lx<w-1?4:0),offset=ly<h-1?w*4:0,j=((iy+oy)*aw+ix+ox)*4;
    const fx=px-lx,fy=py-ly,aa=(1-fx)*(1-fy),bb=fx*(1-fy),cc=(1-fx)*fy,dd=fx*fy;
    for(let ch=0;ch<3;ch++){
     const sample=aa*src[a+ch]+bb*src[b+ch]+cc*src[a+offset+ch]+dd*src[b+offset+ch];
     data[j+ch]=gain===1?sample:Math.max(0,Math.min(255,sample*gain));
    }
    data[j+3]=255;
   }
  }
 }
 c.putImageData(dst,0,0);
}
