import type {CrossingSlug} from '../../data/crossings';
import type {ActorViewState} from '../../shared/types';
import type {ArenaMechanicsHost} from './ArenaMechanics';
import {laneDistance} from './groundGeometry';
import {clamp} from './motions';

type Foot={x:number;y:number};
export type FloorAnswer=Foot&{radius:number;progress:number};
const free=(e:ActorViewState)=>!e.dead&&!e.boss&&!e.statuses.anchor&&!(e.statuses.entering>0);
const duration=.62;

/** Counterplay tied to the biome's own clock. No independent timers can
 * cause a second pulse, reapply a hit or pay out on a cold checkpoint. */
export class CrossingFloor {
  private answered=false;
  private answer?:Foot&{radius:number;at:number};
  bell?:Foot;
  private landingUntil=0;
  private caught=new Set<ActorViewState>();

  constructor(private host:ArenaMechanicsHost,readonly slug:CrossingSlug){}

  get used(){return this.answered;}

  get signal():FloorAnswer|undefined{
    const a=this.answer;
    if(!a)return;
    const progress=(this.host.time-a.at)/duration;
    if(progress>=0&&progress<1)return {x:a.x,y:a.y,radius:a.radius,progress};
  }
  private respond({x,y}:Foot,radius:number){
    this.answered=true;
    this.answer={x,y,radius,at:this.host.time};
    this.host.emit('action',{x,y,z:0,actorId:this.host.player.uid,kind:'crossing-floor',moveId:this.slug,radius});
  }
  open(){
    this.answered=false;
    this.caught.clear();
    this.landingUntil=0;
  }
  // The pendulum commits to one location on the first warning frame.
  // Neither a retreating archer nor a dead target can move it afterwards.
  hangBell(defaultY:number){
    this.open();
    let target:ActorViewState|undefined,best=Infinity;
    for(const foe of this.host.enemies){
      if(!free(foe))continue;
      const distance=laneDistance(this.host.player,foe);
      if(distance<best){target=foe;best=distance;}
    }
    this.bell=target?{x:target.x,y:target.y}:{x:this.host.width*.5,y:defaultY};
  }
  toll(target:ActorViewState,radius:number){
    const center=this.bell;
    if(!center||this.answered||!free(target)||laneDistance(target,center)>radius)return;
    this.respond(center,radius);
    for(const foe of this.host.enemies){
      if(!free(foe)||laneDistance(foe,center)>radius)continue;
      this.host.foes.interrupt(foe);
      foe.poise=Math.max(0,foe.poise-19);
      foe.stagger=Math.max(foe.stagger,.4);
      foe.statuses.opening=Math.max(foe.statuses.opening||0,1.15);
    }
  }
  scatter(target:ActorViewState){
    if(this.answered||!free(target)||target.z>28)return;
    const radius=202,host=this.host,p=host.player;
    for(const foe of host.enemies){
      if(foe===target||!free(foe)||laneDistance(foe,target)>radius)continue;
      if(!this.answered)this.respond(target,radius);
      foe.poise=Math.max(0,foe.poise-16);
      foe.statuses.burn=Math.max(foe.statuses.burn||0,2.6);
      // Preserve a stronger cast and its next tick, including on the dry bank.
      if(!host.burns.has(foe.uid))host.burns.set(foe.uid,{next:host.time+.38,
        hit:{attacker:p,move:'honey-spark',dir:p.dir,element:'fire',amount:host.book.stats.attack*.21,poise:0,knock:0,secondary:true}});
    }
  }
  // A dry anchor reels only foes that actually touched this wave. Once the
  // player enters the water they lose the anchor until they cross back.
  reel(foe:ActorViewState,wet:boolean,dt:number){
    if(!free(foe)||foe.z>24)return false;
    const p=this.host.player;
    if(wet)this.caught.add(foe);
    if(!this.caught.has(foe))return false;
    const x=clamp(p.x+p.dir*82,38,this.host.width-38);
    if(!this.answered)this.respond({x,y:p.y},84);
    foe.x+=clamp(x-foe.x,-300*dt,300*dt);
    foe.y+=clamp(p.y-foe.y,-94*dt,94*dt);
    return true;
  }
  snowStep(windy:boolean){
    if(this.answered)return;
    const p=this.host.player;
    if(windy&&p.z>12&&p.stagger<=0&&(p.pose==='jump'||p.pose==='air'))this.landingUntil=this.host.time+1.1;
    if(this.landingUntil<=0||this.host.time>this.landingUntil||p.z>0||p.stagger>0||!(p.statuses.land>0))return;
    const radius=206;
    this.respond(p,radius);
    for(const foe of this.host.enemies){
      if(!free(foe)||foe.z>36||laneDistance(foe,p)>radius)continue;
      this.host.foes.interrupt(foe);
      this.host.applyFrost(foe,.55,false);
      foe.statuses.frozen=Math.max(foe.statuses.frozen||0,1.15);
    }
  }
  launch(foe:ActorViewState){
    if(!free(foe)||foe.statuses.launchGuard>0)return;
    if(!this.answered)this.respond(this.host.player,142);
    foe.z=Math.max(foe.z,10);
    foe.vz=Math.max(foe.vz,357);
    foe.stagger=Math.max(foe.stagger,.84);
  }
  // The projected strike must actually cross the mirror's stem, even
  // for an aimed shot arriving from the opposite side of the floor.
  pierces(at:Foot,target:ActorViewState){
    const p=this.host.player;
    if(!free(target)||(p.x-at.x)*(target.x-at.x)>=0)return false;
    const t=(at.x-p.x)/(target.x-p.x);
    return Math.abs(p.y+(target.y-p.y)*t-at.y)<=48;
  }
  gather(at:Foot){
    const radius=350;
    this.respond(at,radius);
    for(const foe of this.host.enemies){
      if(!free(foe)||laneDistance(foe,at)>radius)continue;
      this.host.foes.interrupt(foe);
      foe.stagger=Math.max(foe.stagger,.86);
      // Use normal friction. Converging bodies keep their depth and don't
      // teleport to the exact same point when the glass breaks.
      foe.vx=(at.x-foe.x)*6.2;
      foe.vy=(at.y-foe.y)*6.2;
    }
  }
}
