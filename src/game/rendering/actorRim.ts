import Phaser from 'phaser';
import type {ActorViewState,Direction,ProfessionId,ClassId} from '../../shared/types';
import {setChangedDepth} from './actorDepth';

type Sprite=Phaser.GameObjects.Sprite;
type ActorPalette=readonly [key:number,bounce:number];
const heroine:Record<ProfessionId|ClassId,ActorPalette>={
  swordsman:[0xffdf92,0xb97439],mage:[0xffe5b3,0x82c8d3],paladin:[0xffe7a5,0xdfa443],
  assassin:[0xffdfad,0xc3a8e0],guardian:[0xffe1a3,0x9cb3c0],priest:[0xffddb1,0xd59265],elementalist:[0xffedc2,0x83cdd2],
};
const boss:ActorPalette=[0xf18aab,0xa079c9],elite:ActorPalette=[0xcd9aea,0xb16c9b];
const headingTexture='combat:hero-bearing';
/** Outside-only directional dilation. The middle of the painting stays untouched even when a
 * foreground opponent hides the player. Never sample a neighbouring cel on a packed sheet. */
const rimFragment=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uRimSampler;
uniform vec4 uRimBounds, uRimSteps;
uniform vec2 uRimInset;
varying vec2 outTexCoord;
varying vec4 outTint, outTintEffect;
float maskAt(vec2 uv) {
  if(any(lessThan(uv,uRimBounds.xy))||any(greaterThan(uv,uRimBounds.zw))) return 0.;
  return texture2D(uRimSampler, clamp(uv,uRimBounds.xy+uRimInset,uRimBounds.zw-uRimInset)).a;
}
void main() {
  float inside=smoothstep(.16,.82,maskAt(outTexCoord));
  if(inside>=.999) discard;
  vec2 dx=uRimSteps.xy, dy=uRimSteps.zw;
  float sun=smoothstep(.16,.82,max(maskAt(outTexCoord+dx),maskAt(outTexCoord+dy)));
  float bounce=smoothstep(.16,.82,max(maskAt(outTexCoord-dx),maskAt(outTexCoord-dy)));
  float key=max(0.,sun-inside), fill=.68*max(0.,bounce-inside);
  float a=max(key,fill)*outTint.a;
  if(a<.004) discard;
  vec3 ink=mix(outTintEffect.bgr,outTint.bgr,key/max(.001,key+fill));
  gl_FragColor=vec4(ink*a,a);
}`;

type Nodes={batch:Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuadSingle;texturer:Phaser.Renderer.WebGL.RenderNodes.RenderNode};
const materials=new WeakMap<Phaser.Game,Nodes|null>();
function material(scene:Phaser.Scene):Nodes|null{
  const game=scene.game,renderer=game?.renderer as Phaser.Renderer.WebGL.WebGLRenderer|null;
  if(!renderer?.renderNodes||!renderer.gl)return null;
  const existing=materials.get(game);if(existing!==undefined)return existing;
  const manager=renderer.renderNodes;
  // These offsets are tiny on large atlases: the ordinary two-sample sprite fallback is better
  // than a low-precision shader that flattens the sampling offsets to zero.
  if((renderer.gl.getShaderPrecisionFormat(renderer.gl.FRAGMENT_SHADER,renderer.gl.HIGH_FLOAT)?.precision??0)<21){materials.set(game,null);return null;}
  const batch=new Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuadSingle(manager,{name:'AshenRimBatch',shaderName:'ASHEN_DIRECTIONAL_RIM',fragmentSource:rimFragment});
  try{if(!batch.programManager.getCurrentProgramSuite()){materials.set(game,null);return null;}}
  catch{materials.set(game,null);return null;}
  batch.programManager.setUniform('uRimSampler',0);
  class RimTexturer extends Phaser.Renderer.WebGL.RenderNodes.RenderNode{
    frame!:Phaser.Textures.Frame;frameWidth=0;frameHeight=0;
    readonly uvSource={x:0,y:0,u0:0,v0:0,u1:0,v1:0};
    private readonly bounds=[0,0,0,0];private readonly steps=[0,0,0,0];private readonly inset=[0,0];
    run(context:Phaser.Renderer.WebGL.DrawingContext,s:Sprite){
      this.onRunBegin(context);
      const f=this.frame=s.frame,w=f.source.width,h=f.source.height,res=f.source.resolution||1,camera=context.camera;
      // Set the width in viewport pixels, not source texels. Support mirrored and squashed poses
      // (the game camera has no roll); expanding the submitted quad also covers tight atlas crops.
      const px=Math.max(.001,Math.abs(s.scaleX*(camera?.zoomX??1))),py=Math.max(.001,Math.abs(s.scaleY*(camera?.zoomY??1)));
      const radius=1.5,pa=2*res/px,pb=2*res/py,uv=this.uvSource;
      this.frameWidth=(f.cutWidth+2*pa)/res;this.frameHeight=(f.cutHeight+2*pb)/res;
      uv.x=f.x-pa/res;uv.y=f.y-pb/res;uv.u0=f.u0-pa/w;uv.u1=f.u1+pa/w;uv.v0=f.v0+pb/h;uv.v1=f.v1-pb/h;
      this.bounds[0]=f.u0;this.bounds[1]=f.v1;this.bounds[2]=f.u1;this.bounds[3]=f.v0;
      this.inset[0]=.5/w;this.inset[1]=.5/h;
      const cs=Math.cos(s.rotation),sn=Math.sin(s.rotation),ux=radius*res/(px*w)*(s.flipX?-1:1),vy=radius*res/(py*h)*(s.flipY?1:-1);
      this.steps[0]=cs*ux;this.steps[1]=-sn*vy;this.steps[2]=sn*ux;this.steps[3]=cs*vy;
      const pm=batch.programManager;pm.setUniform('uRimBounds',this.bounds);pm.setUniform('uRimInset',this.inset);pm.setUniform('uRimSteps',this.steps);
      this.onRunEnd(context);
    }
  }
  const texturer=new RimTexturer('AshenRimSampler',manager);
  manager.addNode(batch.name,batch);manager.addNode(texturer.name,texturer);
  const pair={batch,texturer};materials.set(game,pair);return pair;
}

// Both persistent role lighting and the transient white contact edge use this same compiled
// outside-only mask. No filter render texture or extra program per enemy/contact.
export function makeExteriorInk(scene:Phaser.Scene,sprite:Sprite,key:number,fill:number):boolean{
  const nodes=material(scene);
  if(!nodes)return false;
  sprite.setTint(key).setTint2(fill).setTintMode(Phaser.TintModes.FILL)
    .setRenderNodeRole('Texturer',nodes.texturer).setRenderNodeRole('BatchHandler',nodes.batch);
  return true;
}

/** A small open crescent and arrow, not a solid target disk. One shared upload, then one
 * ordinary sprite; even above a jump it marks the real ground plane, below harmful tells. */
function makeBearing(scene:Phaser.Scene){
  const tex=scene.textures;if(!tex?.createCanvas||!scene.add.image)return;
  if(!tex.exists(headingTexture)){
    const stamp=tex.createCanvas(headingTexture,192,56);if(!stamp)return;
    const c=stamp.getContext();c.scale(2,2);c.translate(48,14);c.lineCap='round';c.lineJoin='round';
    const crescent=(a:number,b:number)=>{c.beginPath();c.ellipse(0,0,28,7.4,0,a,b);c.stroke();};
    const arrow=()=>{c.beginPath();c.moveTo(26,-3.6);c.lineTo(36,0);c.lineTo(26,3.6);c.lineTo(28.5,0);c.closePath();c.fill();};
    c.strokeStyle='#292321';c.lineWidth=3.1;c.globalAlpha=.86;crescent(.28,2.8);crescent(3.46,6.04);
    c.lineWidth=1.2;c.strokeStyle='#d4b778';c.globalAlpha=.82;crescent(3.46,6.04);
    c.strokeStyle='#ffe4a2';c.globalAlpha=.99;crescent(.28,2.8);
    c.fillStyle='#f6da94';arrow();c.strokeStyle='#4d402e';c.lineWidth=.65;c.stroke();
    stamp.refresh();
  }
  return scene.add.image(0,0,headingTexture).setOrigin(.5).setScale(.5).setName('actor:hero-bearing').setDepth(742).setVisible(false);
}

/** Low-precision WebGL still gets an exterior-only rescue over a foreground foe. Bake at a
 * fixed local display density instead of copying the whole painted cel over the opponent.
 * Only the small active crop is sampled, and no readback is needed. A byte-bounded LRU is
 * local to the player's ActorView, so leaving the room also releases all GPU thumbnails. */
class CoverCache{
  private readonly cache=new Map<Phaser.Textures.Frame,{key:string,w:number,h:number,left:number,top:number,sx:number,sy:number,bytes:number}>();
  private bytes=0;private serial=0;private image?:Phaser.GameObjects.Image;
  constructor(private readonly scene:Phaser.Scene,private readonly prefix:string){}
  hide(){if(this.image?.visible)this.image.setVisible(false);}
  show(s:Sprite,alpha:number){
    const f=s.frame,m=this.scene.textures,source=f?.source?.image as CanvasImageSource|undefined;
    if(!source||!m?.createCanvas||!this.scene.add.image)return false;
    let stamp=this.cache.get(f);
    if(!stamp){
      // Bounded resolution prevents unusually wide weapon sheets from driving a multi-megabyte
      // upload; 1.5–2 antialiased pixels of mask remain even on the low-precision path.
      const sx=Math.min(.85,Math.max(.14,Math.abs(s.scaleX))),sy=Math.min(.85,Math.max(.14,Math.abs(s.scaleY)));
      const k=Math.min(1,300/Math.max(f.cutWidth*sx,f.cutHeight*sy,1)),xs=sx*k,ys=sy*k;
      const w=Math.max(1,Math.round(f.cutWidth*xs)),h=Math.max(1,Math.round(f.cutHeight*ys)),pad=3;
      const dw=w+2*pad,dh=h+2*pad,bytes=dw*dh*4;
      const key=this.prefix+ ++this.serial,tex=m.createCanvas(key,dw,dh);if(!tex)return false;
      const c=tex.getContext(),paint=(dx:number,dy:number)=>c.drawImage(source,f.cutX,f.cutY,f.cutWidth,f.cutHeight,pad+dx,pad+dy,w,h);
      paint(-1.25,-.9);paint(1.25,.9);paint(0,1.45);paint(0,-1.45);
      c.globalCompositeOperation='destination-out';paint(0,0);
      c.globalCompositeOperation='source-in';c.fillStyle='#ffdda1';c.fillRect(0,0,dw,dh);c.globalCompositeOperation='source-over';tex.refresh();
      stamp={key,w:dw,h:dh,left:f.x-pad/(w/f.cutWidth),top:f.y-pad/(h/f.cutHeight),sx:w/f.cutWidth,sy:h/f.cutHeight,bytes};
      this.cache.set(f,stamp);this.bytes+=bytes;
    }else{this.cache.delete(f);this.cache.set(f,stamp);}
    const {key,left,top,sx,sy,w,h}=stamp;
    const im=this.image??=this.scene.add.image(0,0,key).setName('actor:covered-player').setDepth(1710);
    if(im.texture.key!==key)im.setTexture(key);
    while(this.bytes>1024*1024&&this.cache.size>1){
      const oldest=this.cache.entries().next().value!;this.scene.textures.remove(oldest[1].key);this.bytes-=oldest[1].bytes;this.cache.delete(oldest[0]);
    }
    const realOrigin=s.flipX?f.realWidth*(1-s.originX):s.originX*f.realWidth;
    const ox=(realOrigin-left)*sx/w,oy=(s.originY*f.realHeight-top)*sy/h;
    im.setOrigin(s.flipX?1-ox:ox,oy).setFlipX(s.flipX).setScale(s.scaleX/sx,s.scaleY/sy).setRotation(s.rotation)
      .setPosition(s.x,s.y).setAlpha(alpha).setVisible(true);
    return true;
  }
  destroy(){this.image?.destroy();for(const stamp of this.cache.values())this.scene.textures.remove(stamp.key);this.cache.clear();}
}

export class ActorRim{
  private key?:Sprite;private bounce?:Sprite;private bearing?:Phaser.GameObjects.Image;private rescue?:CoverCache;
  private notice?:Phaser.GameObjects.Graphics;private head?:Readonly<{x:number;y:number}>;
  private covered=false;private deep=false;private opacity=0;private enabled=false;private reduced=false;
  private readonly hero:boolean;private readonly name:string;private readonly palette:ActorPalette;
  constructor(private readonly scene:Phaser.Scene,private readonly body:Sprite,state:ActorViewState){
    this.name='actor:rim:'+state.uid;this.hero=state.team==='player';this.palette=this.hero?heroine[state.profession??state.classId??'swordsman']:state.boss?boss:elite;
  }
  private create(){
    const s=this.body,[primary,secondary]=this.palette;
    const make=()=>this.scene.add.sprite(0,0,s.texture.key,s.frame.name).setVisible(false);
    this.key=make().setName(this.name).setTint(primary).setTintMode(Phaser.TintModes.FILL);
    if(!makeExteriorInk(this.scene,this.key,primary,secondary)){this.bounce=make().setName('actor:rim-fill').setTint(secondary).setTintMode(Phaser.TintModes.FILL);
      if(this.hero)this.rescue=new CoverCache(this.scene,'rim-mask:'+this.name+':');}
    if(this.hero)this.bearing=makeBearing(this.scene);
  }
  sync(a:ActorViewState,fighting:boolean,flash:boolean,soft:boolean,x:number,groundY:number,z:number,dir:Direction,head?:Readonly<{x:number;y:number}>){
    this.head=head;this.enabled=fighting&&!a.dead;this.reduced=soft;
    if(this.enabled&&!this.key)this.create();
    if(!this.key)return;
    const strength=a.team==='player'?.79:a.boss?.86:.66;
    const breathe=soft?1:.96+.04*Math.cos(a.poseTime*2.0);
    this.opacity=this.body.alpha*strength*breathe*(flash?.32:1);
    if(this.enabled&&this.bearing){
      this.bearing.setVisible(true).setPosition(x,groundY+1).setFlipX(dir<0)
        .setAlpha((soft?.66:.78)*(.68+.32*Math.max(0,1-z/170)));
    }else if(this.bearing?.visible)this.bearing.setVisible(false);
    this.draw();
  }
  cover(visible:boolean,deep:boolean){
    if(this.covered===visible&&this.deep===deep)return;
    this.covered=visible;this.deep=deep;if(this.key){this.key.setName(visible&&!this.bounce?'actor:covered-player':this.name);this.draw();}
  }
  private copy(to:Sprite,x:number,y:number){
    const s=this.body;
    if(to.texture.key!==s.texture.key||to.frame.name!==s.frame.name)to.setTexture(s.texture.key,s.frame.name);
    to.setOrigin(s.originX,s.originY).setFlipX(s.flipX).setScale(s.scaleX,s.scaleY).setRotation(s.rotation).setPosition(s.x+x,s.y+y);
  }
  private draw(){
    const key=this.key!,body=this.body,show=this.enabled&&(this.opacity>0||this.covered);
    if(!show){this.rescue?.hide();if(this.notice?.visible)this.notice.setVisible(false);if(key.visible)key.setVisible(false);if(this.bounce?.visible)this.bounce.setVisible(false);return;}
    const above=this.covered&&!this.bounce;
    // Only the narrow exterior silhouette is allowed over a foreground enemy. Painting a full
    // player cel here used to erase the opponent's telegraph when the two actors overlapped.
    const depth=above?1710:body.depth-.13;
    const alpha=above?Math.max(this.opacity,(this.reduced?.72:this.deep?.98:.88)*body.alpha):this.opacity;
    const offset=this.bounce?1.06:0;
    this.copy(key,-offset,-offset);setChangedDepth(key,depth).setAlpha(alpha).setVisible(true);
    if(this.bounce){
      this.copy(this.bounce,offset,offset);setChangedDepth(this.bounce,depth-.01).setAlpha(alpha*.68).setVisible(true);
      const rescued=this.covered&&this.rescue?.show(body,(this.reduced?.78:this.deep?.99:.90)*body.alpha);
      if(!rescued)this.rescue?.hide();
      // An allocation failure drops only the optional exterior mask, never the readability cue.
      // This tiny open caret tracks the actual head; the foot bearing stays under every floor tell.
      if(this.covered&&!rescued&&this.head&&this.scene.add.graphics){
        if(!this.notice){
          const g=this.notice=this.scene.add.graphics().setName('actor:covered-crown').setDepth(1709);
          const chevron=()=>g.beginPath().moveTo(-5,-4).lineTo(0,0).lineTo(5,-4).strokePath();
          g.lineStyle(3.5,0x302a22,.95);chevron();g.lineStyle(1.5,0xffdfa1,1);chevron();
        }
        this.notice.setPosition(this.head.x,this.head.y-4).setAlpha(body.alpha).setVisible(true);
      }else if(this.notice?.visible)this.notice.setVisible(false);
    }
  }
  destroy(){this.key?.destroy();this.bounce?.destroy();this.bearing?.destroy();this.rescue?.destroy();this.notice?.destroy();}
}
