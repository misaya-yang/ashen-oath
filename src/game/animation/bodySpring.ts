import type {ActorViewState,CombatEvent} from '../../shared/types';

const release=.080;
/** Foot-anchored squash/stretch, additive to the authored pose; never enters simulation or weapon sockets. */
export class BodySpring{
  sx=1;sy=1;
  private age=release;private pushX=0;private pushY=0;private fresh=false;private last=-1;
  sample(a:ActorViewState,events:readonly CombatEvent[]|undefined,dt:number){
    if(a.dead){this.age=release;this.fresh=false;this.sx=this.sy=1;return;}
    if(events)for(let i=0;i<events.length;i++){
      const e=events[i];if(e.actorId!==a.uid||e.id<=this.last)continue;
      if(e.type==='action'&&((e.moveId==='jump'&&(e.phase==='start'||e.phase==='chase'))||
        (e.phase==='chase'&&a.z>0&&a.vz>0))){
        this.pushX=-.12;this.pushY=.14;
      }else if(e.type==='land'&&!e.kind&&a.z<=1){
        // Footsteps, walls and a held landing cel aren't impacts. Ordinary jumps keep
        // their smaller heel settle; a plunge/meteor earns the 1.16 × .86 accent.
        const heavy=!!(e.heavy||e.moveId||a.action?.landsFromAir||a.statuses.bodySlam>0);
        this.pushX=heavy?.16:.052;this.pushY=heavy?-.14:-.045;
      }else continue;
      this.last=e.id;this.age=0;this.fresh=true;
    }
    if(!this.fresh)this.age=Math.min(release,this.age+dt);
    if(dt>0)this.fresh=false;
    if(this.age>=release){this.sx=this.sy=1;return;}
    const u=this.age/release;
    const wave=(1-u)*(1-u)*Math.cos(Math.PI*1.45*u);
    this.sx=1+this.pushX*wave;this.sy=1+this.pushY*wave;
  }
}
