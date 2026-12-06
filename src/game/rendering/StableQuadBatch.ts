import type Phaser from 'phaser';

/** Phaser normally specializes the quad fragment shader for every exact texture
 * count in a sub-batch. On a cold Metal driver, linking the 11/12-texture
 * variants can take hundreds of milliseconds in the middle of a wave. Keep one
 * multi-texture program at the configured capacity; extra textures split the
 * batch without changing any submitted sprite, tint, frame, or blend mode. */
export function stabilizeQuadTextureCount(node:Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad):void{
 const finalize=node.finalizeTextureCount;
 node.finalizeTextureCount=function(count:number){
  finalize.call(this,this.renderOptions.multiTexturing?this.maxTexturesPerBatch:count);
 };
}
export function stabilizeQuadBatch(game:Phaser.Game):void{
 const renderer=game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
 if(!renderer?.renderNodes)return;
 const node=renderer.renderNodes.getNode('BatchHandlerQuad') as Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad|null;
 if(node)stabilizeQuadTextureCount(node);
}
