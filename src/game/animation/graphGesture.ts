import type {ActionView} from '../../shared/types';
import type {BeatShape} from '../ai/BossMoveGraph';
import {phaseUnit} from './mageRig';

type Gesture={
  /** Painted chapter cel intervals, inclusive. A reversed interval plays a return arc. */
  frames:readonly [number,number,number,number,number,number];
  x:number; y:number; tilt:number; height:number; spark:number;
  /** Lead idle, follow-through extension and return to guard on vault sheets. */
  vault:readonly [number,number,number];
};
const shapes:Record<BeatShape,Gesture>={
  sweep:     {frames:[12,15,17,21,22,24], x:-6,y:0,tilt:-.095,height:.97,spark:.94,vault:[.16,.29,.61]},
  return:    {frames:[24,21,20,17,16,12], x:7,y:1,tilt:.14,height:.94,spark:.63,vault:[.36,.68,.84]},
  lift:      {frames:[24,19,18,16,15,12], x:9,y:0,tilt:.20,height:.88,spark:.81,vault:[.44,.57,.86]},
  overhead:  {frames:[12,17,18,22,23,24], x:-9,y:-3,tilt:-.23,height:1.05,spark:1,vault:[.07,.25,.50]},
  lunge:     {frames:[12,14,18,20,21,24], x:-11,y:0,tilt:.11,height:.86,spark:.87,vault:[.48,.16,.49]},
  brace:     {frames:[25,28,29,31,30,25], x:-3,y:0,tilt:-.13,height:.83,spark:.56,vault:[.06,.42,.7]},
  'root-cast':{frames:[25,30,31,32,33,37], x:1,y:-1,tilt:-.04,height:1.03,spark:.73,vault:[.24,.2,.73]},
  snare:     {frames:[37,34,33,30,29,25], x:6,y:0,tilt:.17,height:.94,spark:.69,vault:[.29,.55,.79]},
  crown:     {frames:[25,32,33,34,35,37], x:0,y:-6,tilt:-.012,height:1.07,spark:.97,vault:[.12,.34,.82]},
};
export function graphGesture(act:ActionView|null){
  const shape=act?.graphPose;
  if(!act||!shape||!Object.hasOwn(shapes,shape))return;
  const spec=shapes[shape as BeatShape],t=phaseUnit(act),phase=act.phase;
  const i=phase==='startup'?0:phase==='active'?2:4;
  const frame=spec.frames[i]+Math.round(t*(spec.frames[i+1]-spec.frames[i]));
  const draw=Math.sin(Math.min(1,t*1.4)*Math.PI/2);
  const hold=phase==='startup'?draw:phase==='active'?1-1.68*Math.sin(t*Math.PI*.5):-.68*(1-t)**2;
  const [prepare,extend,returnAt]=spec.vault;
  const vault=phase==='startup'?(t<prepare?'idle':'windup'):
    phase==='active'?'strike':t<extend?'strike':t<returnAt?'windup':'idle';
  return {shape,frame,vault,spark:spec.spark,x:spec.x*hold*act.dir,y:spec.y*Math.abs(hold),
    tilt:spec.tilt*hold*act.dir,height:1+(spec.height-1)*hold};
}
