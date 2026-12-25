import type Phaser from 'phaser';
import type {CombatEvent,CombatSnapshot,VisualSettings} from '../../shared/types';
import {BLOOD_ECLIPSE,INVOCATIONS,professionAwakeningStrokes} from './professionAwakening';
import {VAULT_BRUSH,VAULT_ROOM} from '../animation/vaultArt';

interface Brush {
  image:Phaser.GameObjects.Image;
  age:number;
  life:number;
  alpha:number;
  w:number;
  h:number;
}

const slashDepth=1810, contactDepth=1838;
const elementaryTint:Readonly<Record<string,number>>={
  ice:0xcdf6ff, frost:0xcdf6ff, fire:0xff9948, lightning:0xe0b4ff, arcane:0xc8a8ff,
};
const finisherSlashes=[
  [0.16,0.46,0.72,-.17], [0.43,0.38,0.97,.08], [0.75,0.28,0.61,-.12],
  [0.63,0.52,0.83,-.24], [0.40,0.57,0.63,.16], [0.20,0.34,0.45,-.32], [0.83,0.43,0.49,.16],
] as const;

export class PaintedEffects {
  private readonly contacts:Brush[]=[];
  private readonly slashes:Brush[]=[];
  private readonly groups:readonly Brush[][]=[this.contacts,this.slashes];
  private readonly moon:Phaser.GameObjects.Image;
  private readonly invocations:boolean;
  private cursor=0;

  constructor(private readonly scene:Phaser.Scene){
    this.invocations=scene.textures.exists(INVOCATIONS);
    for(let i=0;i<16;i++)this.contacts.push(this.make(contactDepth,'vault:painted-contact'));
    for(let i=0;i<7;i++)this.slashes.push(this.make(slashDepth,'vault:moon-slash'));
    this.moon=scene.add.image(0,0,this.invocations?INVOCATIONS:VAULT_BRUSH,this.invocations?BLOOD_ECLIPSE:2).setName('vault:moon-aura')
      .setDepth(1450).setOrigin(.5).setVisible(false).setDisplaySize(92,96).setBlendMode?.('ADD');
  }

  private make(depth:number,name:string):Brush {
    const image=this.scene.add.image(0,0,VAULT_BRUSH,0).setName(name).setDepth(depth).setOrigin(.5).setVisible(false).setBlendMode?.('ADD');
    return {image,age:0,life:0,alpha:0,w:0,h:0};
  }

  private set(brush:Brush,frame:number,x:number,y:number,w:number,h:number,angle:number,life:number,alpha:number,tint:number,screen=false,invocation=false):void {
    brush.age=0;
    brush.life=life;
    const capAlpha=screen?alpha:invocation?Math.min(alpha,.56):Math.min(alpha,.62);
    brush.alpha=capAlpha;
    brush.w=w;
    brush.h=h;
    // All slots are recycled across contact, screen-space and world-space art; ADD blends them as light instead of opaque stickers.
    brush.image.setTexture(invocation?INVOCATIONS:VAULT_BRUSH,frame)
      .setDepth(invocation?1290:screen?slashDepth:contactDepth).setPosition(x,y).setDisplaySize(w,h).setRotation(angle)
      .setBlendMode?.('ADD').setAlpha(capAlpha).setTint(tint).setFlipX(false).setScrollFactor(screen?0:1).setVisible(true);
  }

  consume(event:CombatEvent,frame:CombatSnapshot|undefined,settings:VisualSettings):boolean {
    if(!settings.effects)return false;
    const alpha=settings.reducedFlash?.45:1;
    const moon=event.type==='action'&&event.kind==='blood-moon';
    const caster=(event.actorClass==='mage'||event.actorClass==='elementalist');
    if(moon&&event.phase==='finisher'){
      const {width,height}=this.scene.cameras.main;
      if(this.invocations)this.set(this.contacts[this.cursor++%this.contacts.length],BLOOD_ECLIPSE,
        width*.52,height*.43,height*.75,height*.75,-.2,.55,.84*alpha,0xffffff,true,true);
      if(caster){
        // A ring of stars contracts around the eclipse instead of seven crossing cuts.
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3-.23;
          this.set(this.slashes[i],this.invocations?4:3,width*(.52+Math.cos(a)*.245),
            height*(.43+Math.sin(a)*.24),height*.29,height*.24,a,.27+i*.028,.55*alpha,
            i%2?0xafcaff:0xffc9ee,true,this.invocations);
        }
        return true;
      }
      for(let i=0;i<finisherSlashes.length;i++){
        const [x,y,w,angle]=finisherSlashes[i];
        this.set(this.slashes[i],2,width*x,height*y,width*w,height*.18,angle,.29+i*.025,.85*alpha,0xffffff,true);
      }
      return true;
    }
    const awakening=event.type==='action'&&event.kind==='awakening'&&!!frame?.player.profession&&
      (event.phase==='volley'||event.phase==='finisher');
    if(!moon&&!awakening&&event.type!=='hit')return false;
    if(event.data?.secondary===true||event.data?.sharedImpact===true)return false;
    if(!moon&&!frame?.player.profession&&this.scene.registry.get('ash:paintedRoom')!==VAULT_ROOM)return false;
    if(event.x===undefined||event.y===undefined)return false;
    const x=event.x,y=event.y-(event.z??0),large=moon||event.heavy===true;
    const brush=this.contacts[this.cursor++%this.contacts.length];
    const paintedElement=elementaryTint[event.element??''];
    const tint=paintedElement??0xffffff;
    if(moon){
      if(caster)this.set(brush,this.invocations?4:3,x,y-58,170,144,-.28,.42,.85*alpha,0xfacaff,false,this.invocations);
      else this.set(brush,2,x,y-58,166,140,-.22,.42,.85*alpha,0xffffff);
      return true;
    }
    const dir=event.dir??1;
    if(awakening){
      const radius=event.radius??220;
      const final=event.phase==='finisher',beat=Number(event.data?.beat??0);
      const emphasis=final?1:.72;
      const w=radius*1.93*emphasis;
      const colored=paintedElement?1:0;
      const titleTint=event.color&&/^#[0-9a-f]{6}$/i.test(event.color)?parseInt(event.color.slice(1),16):tint;
      const strokes=this.invocations&&professionAwakeningStrokes(event);
      if(strokes){
        strokes.forEach((stroke,i)=>{
          const layer=i===0?brush:this.contacts[this.cursor++%this.contacts.length];
          this.set(layer,stroke.frame,stroke.x,stroke.y,stroke.w,stroke.h,stroke.angle,stroke.life,stroke.alpha*alpha,
            0xffffff,false,true);
          layer.image.setFlipX(dir<0);
        });
        return true;
      }
      this.set(brush,caster?3:colored,x,y-75,caster?w*.5:w,final?142:97,dir*(beat%2?.14:-.28),final?.37:.25,alpha*.84,
        paintedElement??titleTint);
      brush.image.setFlipX(dir<0);
      if(final)this.set(this.contacts[this.cursor++%this.contacts.length],3,x,y-71,225,170,0,.22,.54*alpha,tint);
      return true;
    }
    const sweep=event.actorId==='player'&&!caster&&event.data?.blocked!==true;
    const frameIndex=sweep?(paintedElement?1:0):3;
    const size=large?152:92;
    this.set(brush,frameIndex,x,y,size,sweep?size*.60:size*.78,dir*(sweep?-.26:.12),large?.19:.13,
      alpha*(sweep?.9:.63),tint);
    brush.image.setFlipX(dir<0);
    if(sweep&&large)this.set(this.contacts[this.cursor++%this.contacts.length],3,x,y,85,80,0,.12,.65*alpha,tint);
    return true;
  }

  update(frame:CombatSnapshot,dt:number,settings:VisualSettings):void {
    for(const group of this.groups){
      for(const brush of group){
        if(!brush.image.visible)continue;
        brush.age+=dt;
        const left=1-brush.age/brush.life;
        if(left<=0){brush.image.setVisible(false);continue;}
        const growth=1+(1-left)*.24;
        brush.image.setAlpha(brush.alpha*left).setDisplaySize(brush.w*growth,brush.h*growth);
      }
    }
    this.moon.setVisible(settings.effects&&!!frame.bloodMoon);
    if(this.moon.visible){
      const {x,y,z,dir}=frame.player;
      this.moon.setPosition(x-dir*17,y-z-62).setFlipX(dir===-1)
        .setAlpha(settings.reducedFlash?.23:.38+Math.sin(frame.time*5)*.065);
    }
  }

  clear():void {
    for(const brush of this.contacts)brush.image.setVisible(false);
    for(const brush of this.slashes)brush.image.setVisible(false);
    this.moon.setVisible(false);
  }

  destroy():void {
    for(const brush of this.contacts)brush.image.destroy();
    for(const brush of this.slashes)brush.image.destroy();
    this.moon.destroy();
  }
}
