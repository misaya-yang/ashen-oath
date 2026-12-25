import {describe,expect,it} from 'vitest';
import type Phaser from 'phaser';
import type {CombatEvent,VisualSettings} from '../../src/shared/types';
import {SkillSpectacle,SKILL_SPECTACLE} from '../../src/game/vfx/SkillSpectacle';

const full:VisualSettings={reducedShake:false,reducedFlash:false,effects:true,muted:true};
class Raster {
  key='';frame=-1;alpha=0;visible=false;width=0;height=0;x=0;y=0;
  setName(){return this;} setDepth(){return this;} setFlipX(){return this;} setRotation(){return this;}
  setVisible(v:boolean){this.visible=v;return this;}
  setTexture(k:string,f:number){this.key=k;this.frame=f;return this;}
  setPosition(x:number,y:number){this.x=x;this.y=y;return this;}
  setDisplaySize(w:number,h:number){this.width=w;this.height=h;return this;}
  setAlpha(v:number){this.alpha=v;return this;} destroy(){}
}
const world=(allowed:string[])=>{
  const images:Raster[]=[];
  const scene={textures:{exists:(key:string)=>key===SKILL_SPECTACLE||allowed.includes(key)},add:{
    image(){const image=new Raster();images.push(image);return image;}}};
  return {images,fx:new SkillSpectacle(scene as unknown as Phaser.Scene)};
};
const event=(moveId:string,kind:string,phase:string):CombatEvent=>({
  type:'action',actorId:'player',moveId,kind,phase,x:201,y:450,dir:1,id:4,time:1,
});
describe('hand-painted profession cues',()=>{
  it('the new guard dome is attached to the shielding cast, without occupying extra pooled objects',()=>{
    const {fx,images}=world(['role-ink:guardian']);
    expect(fx.consume(event('guardian_wall','ward','strike'),1280,full)).toBe(true);
    fx.update(.04,full);
    const visible=images.filter(i=>i.visible),dome=visible.find(i=>i.key==='role-ink:guardian');
    expect(images).toHaveLength(40);
    expect(dome?.frame).toBe(1);expect(dome?.x).toBe(201);
    expect(dome?.y).toBeLessThan(450);expect(visible).toHaveLength(1); // later contact edge is delayed
    expect(dome!.width/dome!.height).toBeCloseTo(420/366);
    fx.update(2,full);expect(images.every(i=>!i.visible)).toBe(true);
  });
  it('the element strike follows the actual volley element, not a cosmetic beat cycle',()=>{
    const {fx,images}=world(['role-ink:elementalist']);
    for(const [element,index] of [['frost',1],['lightning',2],['fire',0],['arcane',3]] as const){
      fx.consume({...event('elementalist_awakening','awakening','volley'),element,data:{beat:3}},1280,full);
      fx.update(.07,full);
      const stamp=images.find(i=>i.visible&&i.key==='role-ink:elementalist');
      expect(stamp?.frame).toBe(index);
      expect(stamp?.x).toBe(201);
      fx.clear();
    }
  });
  it('does not show a missing texture; reduced flash dims the same frame, effects-off paints nothing',()=>{
    const cue=event('guardian_wall','ward','strike'),old=world([]),on=world(['role-ink:guardian']),soft=world(['role-ink:guardian']);
    for(const [ctx,settings] of [[old,full],[on,full],[soft,{...full,reducedFlash:true}]] as const){
      ctx.fx.consume(cue,1280,settings);ctx.fx.update(.08,settings);
    }
    expect(old.images.some(i=>i.visible&&i.key===SKILL_SPECTACLE)).toBe(true);
    const native=(xs:Raster[])=>xs.find(i=>i.visible&&i.key==='role-ink:guardian')!;
    expect(native(on.images).frame).toBe(native(soft.images).frame);
    expect(native(soft.images).alpha).toBeLessThan(native(on.images).alpha*.50);
    on.fx.update(.016,{...full,effects:false});
    expect(on.images.some(i=>i.visible)).toBe(false);
    on.fx.clear();expect(on.fx.consume(cue,1280,{...full,effects:false})).toBe(false);
  });
});
