import Phaser from 'phaser';

export type ImpactLabel=Phaser.GameObjects.Text|Phaser.GameObjects.BitmapText;
const KEY='impact:numerals-and-calls',FAMILY='Ashen, "Noto Sans SC", "PingFang SC", sans-serif';
// This is the full finite alphabet of the hit readout, not arbitrary item/NPC/UI text.
const glyphs='0123456789! 格挡破势精准隙袭背碎冰烈焚冻僵感电柔化撞墙击✦肃清二段营救成功截锋压轴处决星锁誓',size=44,cellW=64,cellH=68,aw=512,ah=512;

function prepareFont(scene:Phaser.Scene):boolean{
 const cache=scene.cache?.bitmapFont;
 if(scene.game?.renderer?.type!==Phaser.WEBGL||!cache||!scene.add.bitmapText||!scene.textures?.createCanvas)return false;
 if(cache.exists(KEY)&&scene.textures.exists(KEY))return true;
 const skin=scene.textures.createCanvas(KEY,aw,ah);
 if(!skin)return false;
 const ctx=skin.getContext(),chars:Phaser.Types.GameObjects.BitmapText.BitmapFontData['chars']={};
 ctx.font='bold '+size+'px '+FAMILY;ctx.textBaseline='alphabetic';ctx.lineJoin='round';
 ctx.lineWidth=8;ctx.strokeStyle='#090b12';ctx.fillStyle='#ffffff';
 for(let n=0;n<glyphs.length;n++){
  const ch=glyphs[n],x=n%8*cellW,y=Math.floor(n/8)*cellH,space=ch===' ';
  const advance=ctx.measureText(ch).width,width=space?0:Math.min(cellW-2,Math.ceil(advance)+12),height=space?0:58;
  if(!space){ctx.strokeText(ch,x+6,y+43);ctx.fillText(ch,x+6,y+43);}
  const glyph={x,y,width,height,centerX:Math.floor(width/2),centerY:Math.floor(height/2),
   xOffset:-6,yOffset:0,xAdvance:advance,data:{},kerning:{},u0:x/aw,v0:1-y/ah,u1:(x+width)/aw,v1:1-(y+height)/ah};
  chars[ch.charCodeAt(0)]=glyph;
 }
 skin.refresh();skin.setFilter(Phaser.Textures.FilterMode.LINEAR);
 cache.add(KEY,{data:{font:KEY,size,lineHeight:54,retroFont:false,chars},texture:KEY,frame:null,fromAtlas:false});
 return true;
}
/** Prepares the atlas during room setup, not when the first hit lands. A hit changes only
 * glyph quads and tint. Non-bitmap renderers retain the regular text fallback. */
export function impactLabelFactory(scene:Phaser.Scene){
 const atlas=prepareFont(scene);
 return (fontSize:number,color:number):ImpactLabel=>atlas?
  scene.add.bitmapText(0,0,KEY,'',fontSize).setTint(color):
  scene.add.text(0,0,'',{fontFamily:FAMILY,fontSize:fontSize+'px',fontStyle:'bold',
    color:'#'+color.toString(16).padStart(6,'0'),stroke:'#090b12',strokeThickness:5});
}
export function colorImpactLabel(label:ImpactLabel,color:number){
 if('setColor' in label)label.setColor?.('#'+color.toString(16).padStart(6,'0'));else label.setTint?.(color);
}
