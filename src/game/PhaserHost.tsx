import {installMenuChimes} from './audio/MenuChimes';
import {memo,useEffect,useRef} from 'react';
import Phaser from 'phaser';
import {Boot,Title,Town,WorldMapScene,Dungeon,Results,Training} from './scenes/Scenes';
import {runtime} from './Runtime';
import {actorGeometry} from './animation/ActorView';
import {swordTrimStatus} from './animation/swordTrim';
import {stabilizeQuadBatch} from './rendering/StableQuadBatch';

// Phaser 4 TileSprite hardware-repeat patch: avoids shader frame-wrap overhead and mipmap border seams.
function enableTileSpriteHardwareRepeat(game:Phaser.Game):void{
 const renderer=game.renderer as unknown as {renderNodes?:{getNode?:(name:string)=>Record<string,unknown>|undefined}};
 const nodes=renderer?.renderNodes;
 const submitter=nodes?.getNode?.('SubmitterTileSprite') as {_renderOptions?:{wrapFrame?:boolean}}|undefined;
 const texturer=nodes?.getNode?.('TexturerTileSprite') as {
  _hwRepeatPatched?:boolean;
  run?:(ctx:unknown,go:{isCropped?:boolean},el:unknown)=>void;
  frame?:{source?:{glTexture?:{wrapS?:number;wrapT?:number}};u0:number;v0:number;u1:number;v1:number};
  uvMatrix?:{quad:number[]};
 }|undefined;
 if(!submitter||!texturer||texturer._hwRepeatPatched||!texturer.run)return;
 texturer._hwRepeatPatched=true;
 const origRun=texturer.run;
 texturer.run=function(ctx:unknown,go:{isCropped?:boolean},el:unknown){
  origRun.call(this,ctx,go,el);
  const f=this.frame,glTex=f?.source?.glTexture;
  const hwRepeat=!!f&&!go.isCropped&&glTex?.wrapS===Phaser.Textures.WrapMode.REPEAT&&
   glTex?.wrapT===Phaser.Textures.WrapMode.REPEAT&&f.u0===0&&f.v0===1&&f.u1===1&&f.v1===0;
  if(submitter._renderOptions)submitter._renderOptions.wrapFrame=!hwRepeat;
  if(hwRepeat&&this.uvMatrix?.quad){
   const q=this.uvMatrix.quad;q[1]=1-q[1];q[3]=1-q[3];q[5]=1-q[5];q[7]=1-q[7];
  }
 };
}

function hasWebGL(){
 try{
  const probe=document.createElement('canvas');
  const gl=probe.getContext('webgl')??probe.getContext('experimental-webgl') as WebGLRenderingContext|null;
  if(!gl||gl.isContextLost())return false;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return true;
 }catch{return false;}
}

export const PhaserHost=memo(function PhaserHost(){const host=useRef<HTMLDivElement>(null);useEffect(()=>{
 // Phaser's forced WebGL renderer would otherwise throw asynchronously and
 // leave the opening screen stuck at zero with no recovery instructions.
 if(!hasWebGL()){
  runtime.fail('浏览器无法使用 WebGL。请开启浏览器硬件加速，或用支持 WebGL 的浏览器打开后重试。');
  return;
 }
 runtime.initialize();const game=new Phaser.Game({type:Phaser.WEBGL,parent:host.current!,width:1280,height:720,backgroundColor:'#080e16',transparent:false,
  // Keep linear sprite sampling. Full-frame MSAA is costly on software/low-power WebGL
  // while this sprite-based scene only needs it on the edges of procedural shapes.
  render:{antialias:true,antialiasGL:false,pixelArt:false,roundPixels:false,mipmapFilter:'LINEAR_MIPMAP_LINEAR',powerPreference:'high-performance',maxTextures:4},scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH,width:1280,height:720},
  fps:{target:60,smoothStep:false},audio:{disableWebAudio:false},scene:[Boot,Title,Town,WorldMapScene,Dungeon,Results,Training],
  callbacks:{postBoot(game){stabilizeQuadBatch(game);enableTileSpriteHardwareRepeat(game);game.canvas?.addEventListener('webglcontextlost',e=>e.preventDefault());}}});
 const chimes=installMenuChimes(()=>{
  const manager=game.sound as Phaser.Sound.WebAudioSoundManager;
  return {ctx:manager?.context,out:manager?.destination,settings:runtime.campaign?.state.settings};
 });
 runtime.resultChime=chimes.reward;
 const unlock=()=>{const context=(game.sound as Phaser.Sound.WebAudioSoundManager)?.context;if(context?.state==='suspended')void context.resume();};
 window.addEventListener('pointerdown',unlock);window.addEventListener('keydown',unlock);
 const quantile=(v:number[],q:number)=>{if(!v.length)return 0;const sorted=[...v].sort((a,b)=>a-b);return Math.round(sorted[Math.floor((sorted.length-1)*q)]*100)/100;};
 // Read-only copies for reproducing observed failures; this surface has no game commands.
 const diagnostic={snapshot:()=>structuredClone({screen:runtime.getSnapshot().screen,scene:runtime.sceneName,panels:runtime.getSnapshot().panels,paused:runtime.paused,pauseReasons:runtime.pause.keys,training:runtime.training,campaign:runtime.campaign?.state,combat:runtime.combat?.snapshot,interaction:runtime.getSnapshot().interaction}),
  framing:()=>game.scene.getScenes(true).map(scene=>{const c=scene.cameras.main;
    const planes=scene.children.list.filter(n=>n.name?.startsWith('stage:')&&!n.name.endsWith('footing')).map(n=>{
      const i=n as Phaser.GameObjects.Image;
      return {name:i.name,frame:i.frame.name,x:i.x,y:i.y,width:i.displayWidth,height:i.displayHeight,
        screenX:640+(i.x-c.scrollX*i.scrollFactorX-640)*c.zoom,screenY:360+(i.y-c.scrollY*i.scrollFactorY-360)*c.zoom,travel:i.scrollFactorX};});
    return {scene:scene.sys.settings.key,zoom:c.zoom,left:c.worldView.x,top:c.worldView.y,width:c.worldView.width,height:c.worldView.height,planes};}),
  renderer:()=>{const renderer=game.renderer as Phaser.Renderer.WebGL.WebGLRenderer,gl=renderer?.gl,ext=gl?.getExtension('WEBGL_debug_renderer_info');return {phaser:Phaser.VERSION,type:game.config.renderType,webgl:!!gl,maxTextureSize:renderer?.getMaxTextureSize?.()??null,maxTextures:renderer?.maxTextures??null,renderer:gl&&ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null};},
  performance:()=>({frameP50:quantile(runtime.timings.frame,.5),frameP95:quantile(runtime.timings.frame,.95),updateP50:quantile(runtime.timings.update,.5),updateP95:quantile(runtime.timings.update,.95),objects:runtime.timings.objects,peakObjects:runtime.timings.peakObjects,transitions:runtime.timings.transitions,samples:runtime.timings.frame.length}),
  art:()=>game.scene.getScenes(true).flatMap(scene=>{
    const snapshot=runtime.combat?.snapshot;if(!snapshot)return [];
    return [snapshot.player,...snapshot.enemies].flatMap(actor=>{
      const geometry=actorGeometry(scene,actor.uid);if(!geometry)return [];
      const sprite=scene.children.getByName('actor:'+actor.uid) as Phaser.GameObjects.Sprite|null;
      return [{uid:actor.uid,pose:actor.pose,action:actor.action&&{...actor.action},geometry:structuredClone(geometry),
        sprite:sprite?{texture:sprite.texture.key,frame:sprite.frame.name,x:sprite.x,y:sprite.y,originX:sprite.originX,originY:sprite.originY,scaleX:sprite.scaleX,scaleY:sprite.scaleY,flipX:sprite.flipX,visible:sprite.visible}:null}];
    });
  }),
  nameplates:()=>game.scene.getScenes(true).flatMap(scene=>scene.children.list.flatMap(node=>{
    const label=node as Phaser.GameObjects.Text;
    if(!label.name?.startsWith('npc-label:'))return [];
    return [{id:label.name.slice(10),text:label.text,x:label.x,y:label.y,width:label.width,height:label.height,
      originY:label.originY,alpha:label.alpha}];
  })),
  textures:()=>{
    const renderer=game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
    const resident=renderer.glTextureWrappers.filter(t=>!!t.webGLTexture);
    const images=game.textures.getTextureKeys().map(key=>{const texture=game.textures.get(key);return {key,sources:texture.source.map(s=>({width:s.width,height:s.height})),frames:texture.frameTotal};});
    return {gpuTextureCount:resident.length,swordTrim:swordTrimStatus(game),rgba8BaseLevelEquivalentBytes:resident.reduce((sum,t)=>sum+t.width*t.height*4,0),
      measurement:'Resident WebGL texture dimensions × 4; excludes mipmaps, driver overhead, buffers and browser image copies.',images};
  },
  audio:()=>{const ctx=(game.sound as Phaser.Sound.WebAudioSoundManager).context;return {state:ctx?.state,sampleRate:ctx?.sampleRate,currentTime:ctx?.currentTime};},
  events:()=>structuredClone(runtime.combatLog),scenes:()=>game.scene.getScenes(true).map(s=>({key:s.sys.settings.key,children:s.children.length,listeners:s.events.eventNames().length}))};
 Object.defineProperty(window,'__ASHEN__',{value:Object.freeze(diagnostic),configurable:true,writable:false});
 return ()=>{chimes.dispose();window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock);game.destroy(true);runtime.dispose();delete(window as unknown as Record<string,unknown>).__ASHEN__;};
 },[]);return <div ref={host} id="phaser-game" aria-label="烬誓游戏画面"/>;});
