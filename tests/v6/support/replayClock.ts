// A recorded 60-Hz input tape must not classify a 2-second walk as a tap because
// Vitest happens to execute 120 engine ticks in 3ms. Preserve callers' clocks.
import { InputController } from '../../../src/game/combat/bindings';
export class RecordedInput extends InputController {
 private readonly advance: () => void;
 constructor(...args:ConstructorParameters<typeof InputController>){
  const target=args[0]; let frame=0;
  if(!target.performance) Object.defineProperty(target,'performance',{configurable:true,value:{now:()=>frame*1000/60}});
  super(...args); this.advance=()=>{frame++;};
 }
 override sample(){const f=super.sample(); this.advance(); return f;}
}
