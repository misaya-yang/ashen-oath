import {foot,pose,type Arena} from '../combat/model';
import {laneDistance} from '../combat/groundGeometry';
import {clamp} from '../combat/motions';
import type {ActorViewState as Actor, AIIntent, EnemyAttackSpec, EnemyDefinition} from '../../shared/types';

interface Screen {
  leader:Actor;
  guard:Actor;
  x:number;
  y:number;
  key:number;
}

function canScreen(a:Actor){
  const s=a.statuses;
  return !a.dead&&!a.action&&!a.boss&&!a.elite&&a.tier==='grunt'&&
    (a.enemyRole==='melee'||a.enemyRole==='shield')&&a.stagger<=0&&a.z<3&&
    !(s.down||s.stand||s.anchor||s.entering||s.frozen||s.routed||s.temporary||
      s.opening||s.calling||s.channeling||s.patrolCalling||s.shellCharge);
}

/** A real soldier covers one side of the captain's committed attack. No new
 * damage or immunity. The drawn link is a second, easier interrupt target. */
export class EliteEscort {
  private link?:Screen;
  private readyAt=0;

  reset(){
    this.unlink();
    this.readyAt=0;
  }

  start(arena:Arena,defs:ReadonlyMap<string,EnemyDefinition>,leader:Actor,m:EnemyAttackSpec,time:number){
    if(!leader.elite||leader.boss||this.link||time<this.readyAt||leader.statuses.temporary||
       !leader.target||m.windup<.42||m.detonation||m.kind==='charge'||m.kind==='summon'||
       m.kind==='ritual'||m.id.startsWith('night-')||arena.enemies.some(a=>a.boss&&!a.dead))return;
    // Use only the announced point. A dash behind the formation beats the screen.
    const target=leader.target;
    const x=clamp(target.x-leader.dir*Math.min(90,Math.abs(target.x-leader.x)*.7),46,arena.width-46);
    let cost=Infinity,guard:Actor|undefined,y=target.y;
    for(const a of arena.enemies){
      if(!canScreen(a)||a.dir!==leader.dir||a.statuses.pack!==leader.statuses.pack)continue;
      const d=defs.get(a.uid);
      if(!d?.individualFootwork||!d.speed||d.watchOrder||d.command||d.reinforcement||
         d.moves.some(v=>v.detonation||v.id.startsWith('night-')))continue;
      const gap=laneDistance(a,leader);
      if(gap>245||gap<38)continue;
      const side=target.y<388?1:target.y>508?-1:a.y>target.y?1:-1;
      const aim=target.y+side*(Math.abs(leader.x-x)<68?42:25);
      const travel=laneDistance(a,{x,y:aim});
      if(travel>m.windup*d.speed+94)continue;
      const score=travel+gap*.2-(d.kind==='shield'?30:0);
      if(score<cost){cost=score;guard=a;y=aim;}
    }
    if(!guard)return;
    this.link={leader,guard,x,y,key:time};
    this.readyAt=time+4;
    arena.emit('message',{...foot(guard),actorId:guard.uid,targetId:leader.uid,kind:'escort-link',
      text:'护锋 · 打退相连的护兵可断招'});
  }

  /** Their native speed, slows and body separation still apply. */
  step(a:Actor):AIIntent|undefined{
    const screen=this.link;
    if(!screen||screen.guard!==a)return;
    if(screen.leader.action?.phase!=='startup'||!canScreen(a)){
      this.unlink();
      return;
    }
    const dx=screen.x-a.x,dy=screen.y-a.y,n=Math.max(24,Math.hypot(dx,dy));
    return {x:dx/n,y:dy/n,face:a.dir,state:'护锋',
      company:{beat:'cover',owner:screen.leader.uid,key:screen.key}};
  }

  release(a:Actor){
    if(this.link?.leader===a)this.unlink();
  }

  private unlink(){
    if(this.link&&this.link.guard.companyCue?.owner===this.link.leader.uid)delete this.link.guard.companyCue;
    this.link=undefined;
  }

  /** Called on a real stop of either body, never on contact with a held
   * shield. Cannot rewind a released projectile or a live swing. */
  interrupted(arena:Arena,a:Actor,interrupt:(other:Actor)=>void){
    const screen=this.link;
    if(!screen||a!==screen.guard&&a!==screen.leader)return;
    this.unlink();
    if(screen.leader.action?.phase!=='startup'||a===screen.leader)return;
    // A scripted recall or a rout also clears the soldier's intent. Only a
    // real hit reaction, freeze or death can turn the link against its owner.
    if(!a.dead&&a.stagger<=0&&!(a.statuses.frozen>0||a.statuses.down>0))return;
    const leader=screen.leader;
    if(leader.dead)return;
    interrupt(leader);
    leader.stagger=Math.max(leader.stagger,.88);
    leader.statuses.opening=Math.max(leader.statuses.opening||0,.88);
    leader.aiState='护锋崩散';
    pose(leader,'hurt');
    arena.emit('message',{...foot(leader),actorId:leader.uid,kind:'escort-break',text:'护锋崩散 · 追打精英'});
  }
}
