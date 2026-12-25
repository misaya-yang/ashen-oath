import Phaser from 'phaser';
import {lessonSource} from '../../data/lessons';
import type {ActorViewState,ClassId,ProfessionId} from '../../shared/types';

const lifespan=.120,capacity=4;
const ink:Record<ProfessionId|ClassId,number>={
  swordsman:0xef9299,mage:0x9ab9f8,paladin:0xf2ce76,assassin:0xc49be5,
  guardian:0x9bbabb,priest:0xf2a575,elementalist:0x91d8ec,
};
const movingForms=new Set(['oath_wake','falling_sun','dodge','ashen_step','sword_lunge','sky_break','moon_thrust','grave_dive','sword_comet',
  'rime_step','storm_step','mage_blink','ground_4','ground_5','ground_6','cinder_slash','boss_execute','paladin_rise','paladin_flame',
  'paladin_vortex','paladin_charge','paladin_fall','assassin_rise','assassin_lotus','assassin_flurry','assassin_backstab','assassin_cross',
  'guardian_crush','guardian_ram','guardian_drop','priest_quake','priest_shoulder','priest_meteor','priest_spin','elementalist_blink']);
const travelKinds=new Set(['dash','blink','plunge','launch','body-flurry','steerable-chain','hold-release','body-grab','air-plunge-combo']);
const sprint='locomotion:sprint';
function travel(a:ActorViewState):string{
  const m=a.action;
  if(a.team==='enemy')return a.boss&&m?.kind==='charge'?m.id:'';
  if(!m)return a.sprinting&&a.pose==='run'?sprint:'';
  return travelKinds.has(m.kind)||movingForms.has(lessonSource(m.id))||m.id.includes('_adv_')||m.id.includes('_ult2')||
    m.id.endsWith('_awakening')||m.id.endsWith('_recast')||m.id.endsWith('_run_1')?m.id:'';
}
type Sprite=Phaser.GameObjects.Sprite;
class Cel{
  key='';frame:string|number=0;ox=0;oy=0;sx=1;sy=1;flipX=false;rotation=0;x=0;y=0;alpha=1;
  read(s:Sprite){this.key=s.texture.key;this.frame=s.frame.name;this.ox=s.originX;this.oy=s.originY;this.sx=s.scaleX;this.sy=s.scaleY;
    this.flipX=s.flipX;this.rotation=s.rotation;this.x=s.x;this.y=s.y;this.alpha=s.alpha;}
  copy(s:Cel){this.key=s.key;this.frame=s.frame;this.ox=s.ox;this.oy=s.oy;this.sx=s.sx;this.sy=s.sy;this.flipX=s.flipX;
    this.rotation=s.rotation;this.x=s.x;this.y=s.y;this.alpha=s.alpha;}
}

/** Odometer on world motion, not a timer or pose changes. Four ordinary images share the
 * actor's existing atlas. No per-frame tweens, temporary arrays, geometry or texture uploads. */
export class TravelEcho{
  private readonly marks:{img:Phaser.GameObjects.Image;age:number;alpha:number}[]=[];
  private previous=new Cel();private current=new Cel();private anchor=new Cel();
  private x=0;private y=0;private z=0;private primed=false;private token='';
  private elapsed=0;private remainder=0;private spacing=20;private written=0;private cursor=0;
  constructor(scene:Phaser.Scene,actor:ActorViewState,s:Sprite){
    const color=actor.team==='player'?ink[actor.profession??actor.classId??'swordsman']:(Number.parseInt(actor.color.slice(1),16)||0xc29bb7);
    for(let i=0;i<capacity;i++){
      const img=scene.add.image(s.x,s.y,s.texture.key,s.frame.name).setOrigin(s.originX,s.originY)
        .setName('impact:afterimage:'+actor.uid+':'+i).setDepth(741).setTint(color).setTintMode(Phaser.TintModes.FILL).setVisible(false);
      this.marks.push({img,age:lifespan,alpha:0});
    }
  }
  /** Drop old world anchors at pause / despawn. An interrupted move keeps its
   * own mark budget when resumed; nothing can connect across the discontinuity. */
  suspend(){
    this.primed=false;this.remainder=0;
    for(let i=0;i<capacity;i++){const m=this.marks[i];if(m.age<lifespan){m.age=lifespan;m.img.setVisible(false);}}
  }
  sample(a:ActorViewState,s:Sprite,dt:number,x:number,y:number,z:number,on:boolean,soft:boolean){
    if(!on||a.dead||a.statuses.entering>0){
      if(this.primed)this.suspend();
      this.token='';return;
    }
    if(!this.primed){this.primed=true;this.previous.read(s);this.anchor.copy(this.previous);this.x=x;this.y=y;this.z=z;}
    // A middle-of-step socket refresh can fall ahead of the interpolated screen pose.
    // It is never an extra trail sample, even when the sim ran several steps in one paint.
    if(dt<=0)return;
    this.current.read(s);
    for(let i=0;i<capacity;i++){
      const mark=this.marks[i];
      if(mark.age>=lifespan)continue;
      mark.age=soft&&i>=2?lifespan:Math.min(lifespan,mark.age+dt);
      if(mark.age>=lifespan)mark.img.setVisible(false);
      else mark.img.setAlpha(mark.alpha*(1-mark.age/lifespan));
    }
    const token=travel(a);
    const dx=x-this.x,dy=y-this.y,dz=z-this.z,distance=Math.hypot(dx,dy,dz);
    const elapsed=a.action?.elapsed??0;
    if(!token){this.token='';}
    else{
      if(token!==this.token||elapsed+1e-6<this.elapsed){
        this.token=token;this.remainder=0;this.written=0;this.anchor.copy(this.previous);
        this.spacing=token===sprint?16:a.boss&&a.target?
          Math.max(27,Math.min(66,Math.hypot(a.target.x-this.x,a.target.y-this.y)/5)):a.boss?34:23;
      }
      // An instantaneous blink may cross an entire room in one tick. Space the same
      // bounded set along its actual path instead of painting four copies at departure.
      const limit=soft?2:capacity,step=Math.max(this.spacing,distance/limit);
      if(step>this.spacing)this.remainder=0; // a discontinuous blink is a fresh straight segment
      if(distance>0&&(token===sprint||this.written<limit)){
        for(let at=step-this.remainder;at<=distance+1e-6&&(token===sprint||this.written<limit);at+=step){
          const u=Math.min(1,at/distance),p=this.anchor,index=this.cursor%limit,mark=this.marks[index],img=mark.img;
          this.cursor=(index+1)%limit;if(token!==sprint)this.written++;
          if(img.texture.key!==p.key||img.frame.name!==p.frame)img.setTexture(p.key,p.frame);
          // All ghosts stay under live danger etching and the planted direction ring.
          mark.age=dt*(1-u);mark.alpha=(soft?.23:.40)*p.alpha;
          img.setOrigin(p.ox,p.oy).setFlipX(p.flipX).setScale(p.sx,p.sy).setRotation(p.rotation)
            .setPosition(p.x,p.y).setVisible(mark.age<lifespan).setAlpha(mark.alpha*Math.max(0,1-mark.age/lifespan));
          this.anchor.copy(u<.5?this.previous:this.current);
          this.anchor.x=this.previous.x+(this.current.x-this.previous.x)*u;
          this.anchor.y=this.previous.y+(this.current.y-this.previous.y)*u;
        }
        const rest=(this.remainder+distance)%step;
        this.remainder=rest<1e-6||step-rest<1e-6?0:rest;
      }
    }
    this.elapsed=elapsed;this.x=x;this.y=y;this.z=z;
    const swap=this.previous;this.previous=this.current;this.current=swap;
  }
  destroy(){for(let i=0;i<capacity;i++)this.marks[i].img.destroy();}
}
