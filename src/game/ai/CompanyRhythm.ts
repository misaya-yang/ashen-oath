import type {AIObservation, EnemyAttackSpec, EnemyDefinition, EnemyRole} from '../../shared/types';

/** No prepared move is stored. During one simulation step all legal attackers
 * bid for the next beat. The winner must still be in range, have a clear line
 * and pass the impact spacing check on the next step. Interrupted, screened or
 * otherwise stale bidders simply lose their place. */
export class CompanyRhythm {
  private lastRole = new Map<EnemyRole, number>();
  private lastActor = new Map<string, number>();
  private lastBeat = -10;
  private stamp = -1;
  private offer?: string;
  private best = -Infinity;
  private winner?: string;

  reset(){
    this.lastRole.clear();
    this.lastActor.clear();
    this.stamp = -1;
    this.lastBeat = -10;
    this.offer = this.winner = undefined;
    this.best = -Infinity;
  }

  forget(uid:string){
    this.lastActor.delete(uid);
    if(this.winner===uid)this.winner=undefined;
    if(this.offer===uid){this.offer=undefined;this.best=-Infinity;}
  }

  claim(o:AIObservation,d:EnemyDefinition,move:EnemyAttackSpec,still:boolean){
    const {time,dt,self}=o;
    if(this.stamp!==time){
      this.winner=time-this.stamp<=dt*1.5 ? this.offer : undefined;
      this.offer=undefined;
      this.best=-Infinity;
      this.stamp=time;
    }
    if(this.winner===self.uid){
      this.lastBeat=time;
      this.lastActor.set(self.uid,time);
      this.lastRole.set(d.kind,time);
      this.winner=this.offer=undefined;
      return true;
    }
    // A fresh role breaks repetitive dives. On ties favour the front, an
    // elite's named move, or a caster answering sustained stationary play.
    const roleAt=this.lastRole.get(d.kind)??-Infinity;
    const role=Math.min(3,time-roleAt)-(roleAt===this.lastBeat?2:0);
    const wait=Math.min(5,time-(this.lastActor.get(self.uid)??-Infinity));
    const pressure=still&&move.kind==='slam' ? 1.2 :
      !still&&move.kind==='charge' ? .62 :
      move.kind==='melee'||move.kind==='combo' ? .46 : 0;
    const priority=role+wait*.5+pressure+(self.elite ? 1.28 : 0);
    if(priority>this.best||priority===this.best&&this.offer&&self.uid<this.offer){
      this.offer=self.uid;
      this.best=priority;
    }
    return false;
  }
}

/** Choreographed entrances, old rosters, retreats and boss adds retain
 * their existing attack order. Disband immediately as the group thins. */
export function companyFight(o:AIObservation,d:EnemyDefinition){
  if(!d.individualFootwork||o.difficulty==='explore'||o.self.statuses.temporary||o.allies.length<4)return false;
  let live=0;
  for(const a of o.allies){
    if(a.dead||a.statuses.anchor||a.statuses.temporary||a.statuses.routed>0)continue;
    if(a.boss)return false;
    live++;
  }
  return live>=4;
}
