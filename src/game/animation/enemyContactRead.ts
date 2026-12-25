import Phaser from 'phaser';
import type {CombatEvent,Direction} from '../../shared/types';
import {makeExteriorInk} from '../rendering/actorRim';
import {setChangedDepth} from '../rendering/actorDepth';

const WHITE_TIME=2/60,RECOIL_TIME=.105,ANGLE=Math.PI/30;
type Sprite=Phaser.GameObjects.Sprite;

/** Use the landed damage receipt rather than the animation, camera shake or reward label.
 * An intact shield gets its authored guard response, not a flesh impact. */
export function isEnemyBodyContact(e:CombatEvent){
  return e.type==='hit'&&(e.amount??0)>0&&(!e.data?.blocked||e.data.earnedBreak===true);
}
/** These are emitted only on the one step that actually empties the poise bar. A critical
 * hit, a swing against an already downed foe and the word "break" in its styling do not qualify. */
export function isPoiseFracture(e:CombatEvent){
  return e.type==='message'&&!!e.targetId&&(e.kind==='poise-break'||e.kind==='stagger');
}

/** A clock in real DISPLAY seconds, not slowed simulation/paused hitstop seconds.
 * Zero-delta socket refreshes reuse one state; the two 60Hz frames also last four at 120Hz. */
export class EnemyContactRead{
  private elapsed=Infinity;
  private sequence=-1;
  private dir:Direction=1;
  private ink?:Sprite;
  private counter?:Sprite;
  private opacity=-1;
  /** Caller has matched targetId before dispatch. */
  strike(e:CombatEvent){
    if(e.id<=this.sequence||!isEnemyBodyContact(e))return;
    this.sequence=e.id;this.elapsed=0;this.dir=e.dir??1;
  }
  get pulse(){return this.elapsed<WHITE_TIME-1e-7;}
  get lean(){
    if(this.elapsed>=RECOIL_TIME)return 0;
    const u=Math.max(0,(this.elapsed-WHITE_TIME)/(RECOIL_TIME-WHITE_TIME));
    // Six degrees at first contact, a short hold through its white edge, then recover on ease-out.
    return this.dir*ANGLE*(1-u)*(1-u);
  }
  advance(dt:number){if(this.elapsed<RECOIL_TIME)this.elapsed+=Math.max(0,dt);}
  paint(scene:Phaser.Scene,body:Sprite,reduced:boolean){
    const visible=this.pulse&&body.alpha>.005;
    if(!visible){
      if(this.ink?.visible)this.ink.setVisible(false);
      if(this.counter?.visible)this.counter.setVisible(false);
      return;
    }
    if(!this.ink){
      const create=()=>scene.add.sprite(0,0,body.texture.key,body.frame.name).setName('impact:white-edge').setVisible(false);
      this.ink=create();
      if(!makeExteriorInk(scene,this.ink,0xffffff,0xffffff))this.counter=create().setName('impact:white-edge-fill');
      if(this.counter){
        this.ink.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);this.counter.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      }
    }
    // Behind the opaque painting, above the M2 role outline. The 1.5px GPU mask can never
    // bleach the torso or the nearby player; the low-FX route only lowers opacity.
    const d=this.counter?1.06:0,depth=body.depth-.04,alpha=(reduced?.36:1)*body.alpha;
    this.sample(this.ink,body,-d,-d,depth);
    if(this.counter)this.sample(this.counter,body,d,d,depth-.01);
    if(this.opacity!==alpha){this.ink.setAlpha(alpha);this.counter?.setAlpha(alpha);this.opacity=alpha;}
  }
  private sample(copy:Sprite,body:Sprite,x:number,y:number,depth:number){
    if(copy.texture.key!==body.texture.key||copy.frame.name!==body.frame.name)copy.setTexture(body.texture.key,body.frame.name);
    copy.setOrigin(body.originX,body.originY).setFlipX(body.flipX).setScale(body.scaleX,body.scaleY)
      .setRotation(body.rotation).setPosition(body.x+x,body.y+y).setVisible(true);
    setChangedDepth(copy,depth);
  }
  destroy(){this.ink?.destroy();this.counter?.destroy();}
}
