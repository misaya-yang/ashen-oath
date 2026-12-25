import type {ProfessionId} from '../../shared/types';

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
  [draw,drive,press]:readonly [number,number,number],heavyDrop=false){
  const impact=startup+(heavyDrop?active*.34:0);
  const start=impact*.57,through=impact+active*.32;
  const shift=smooth((elapsed-start)/Math.max(.001,through-start));
  const wind=smooth(elapsed/Math.max(.001,start))*(1-shift);
  const settle=smooth((elapsed-through)/Math.max(.001,startup+active+recovery-through));
  const arc=shift*(1-settle);
  return {turn:draw*wind+drive*arc,press:press*(.32*wind+arc),reach:arc-.32*wind};
}
