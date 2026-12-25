import type {ActorViewState,Direction,ProfessionId} from '../../shared/types';

// Keep the root on the interpolated path. Swing and compression at the
// planted ankle replace the old horizontal correction, whose derivative
// cancelled almost 100% of the walking speed on alternate steps.
const steps:Record<ProfessionId,readonly [lift:number,lean:number,roll:number,load:number]>={
  assassin:[3.25,.049,.024,.034],priest:[1.55,.026,.014,.026],
  guardian:[1.32,.033,.013,.032],paladin:[2.5,.033,.019,.027],
  elementalist:[2.05,.016,.009,.013]
};
export function strideWeight(job:ProfessionId,phase:number,blend:number){
  const [lift,lean,roll,load]=steps[job],angle=(phase-.125)*Math.PI*2;
  // Reach and flight are half a cycle apart. The ankle never sinks below ground.
  const swing=(1+Math.cos(2*angle))*.5;
  return {rise:blend*lift*swing*swing,lean:blend*(lean+roll*Math.sin(angle)),
    compression:blend*load*(1-swing)};
}

const unit=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(n:number)=>{const t=unit(n);return t*t*(3-2*t);};

// Drive through contact, carry the weight past it and unwind. The pose
// stays on the action clock through hitstop and doesn't jump at phase edges.
export function transferWeight(elapsed:number,startup:number,active:number,recovery:number,
  [draw,drive,press]:readonly [number,number,number],heavyDrop=false,sword=false){
  const impact=startup+(heavyDrop?active*.34:0);
  // Keep turning through the middle of a blade pass. The hand on a
  // rising cut has to keep moving while the leading boot travels forward.
  const start=impact*(sword?.76:.57),through=impact+active*(sword?.52:.32);
  const shift=smooth((elapsed-start)/Math.max(.001,through-start));
  const wind=smooth(elapsed/Math.max(.001,start))*(1-shift);
  const settle=smooth((elapsed-through)/Math.max(.001,startup+active+recovery-through));
  const arc=shift*(1-settle);
  return {turn:draw*wind+drive*arc,press:press*(.32*wind+arc),reach:arc-.32*wind};
}

/**
 * A/D can already move the player through recovery. Give that distance a
 * planted heel and a push-off instead of sliding the last contact cel.
 * Recovery may change sides, but a live strike never borrows that facing.
 * This samples simulation positions, not the renderer's interpolated dx:
 * zero-dt socket passes and duplicate display frames produce the same pose.
 */
export class GroundFootwork {
  private facing:Direction;
  private move='';
  private age=-1;
  private reverse=false;
  private plant=-1;
  private plantSide:Direction=1;
  constructor(facing:Direction){this.facing=facing;}

  sample(a:ActorViewState,stroke:boolean){
    const act=a.action;
    if(!act||!stroke||a.z>.5||a.dead||a.stagger>0||a.statuses.shieldAway>0){
      this.move='';this.facing=a.dir;
      return;
    }
    if(act.id!==this.move||act.elapsed<this.age){
      this.reverse=this.facing!==act.dir;
      this.move=act.id;
      this.plant=-1;
    }
    this.age=act.elapsed;
    this.facing=act.dir;
    if(this.reverse&&act.phase==='startup'&&act.elapsed<Math.min(.044,act.startup*.46)){
      return {step:'brace' as const,dir:act.dir,t:act.elapsed/act.startup};
    }
    if(act.phase!=='recovery')return;
    const since=act.elapsed-act.startup-act.active;
    const back=a.dir!==act.dir;
    // Finish the outward pass. A committed reverse can plant earlier
    // than a trailing step behind a heavy follow-through.
    const release=back?.032:Math.min(.115,act.recovery*.53);
    if(this.plant<0&&since>=release){
      const dx=a.x-a.previous.x,dy=a.y-a.previous.y;
      if(Math.abs(dx)+Math.abs(dy)<.1||dx*a.dir<0)return;
      this.plant=act.elapsed;
      this.plantSide=a.dir;
    }
    if(this.plant<0)return;
    this.facing=this.plantSide;
    const t=(act.elapsed-this.plant)/Math.min(.105,act.recovery*.72);
    return {step:t<.48&&this.facing!==act.dir?'brace' as const:'step' as const,dir:this.facing,t:unit(t)};
  }
}
