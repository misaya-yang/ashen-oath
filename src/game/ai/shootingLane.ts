import type {AIObservation,Direction} from '../../shared/types';

type Point={x:number;y:number};
type Blocker=AIObservation['allies'][number];
const buffer=21;
const yMin=338,yMax=560;

// Project a companion's shoulders back onto the depth axis at the archer.
// A shooter at y has a clear line iff y lies outside every projected band.
// The gap grows for an ally closer to the target. Beams instead fire level.
function shadow(self:Point,target:Point,ally:Blocker,level:boolean){
  const dx=target.x-self.x,advance=Math.sign(dx)*(ally.x-self.x);
  if(ally===self||ally.dead||ally.statuses?.anchor||advance<=8||advance>=Math.min(Math.abs(dx),165))return;
  return level?0:advance/Math.abs(dx);
}

export function screenedLine(o:AIObservation,target:Point,level:boolean){
  const {self}=o;
  return o.allies.some(a=>{
    const u=shadow(self,target,a,level);
    return u!==undefined&&Math.abs(a.y-(self.y+(target.y-self.y)*u))<buffer;
  });
}

/** Only plan on obstruction, not every simulation tick. Pick a reachable edge
 * of the union of shadows, rather than blindly stepping farther behind a shield.
 * If there is no edge, advance past the nearest screen instead of oscillating. */
export function seekGap(o:AIObservation,target:Point,lane:Direction,level:boolean){
  const {self}=o;
  const shadows:{lo:number;hi:number}[]=[];
  for(const a of o.allies){
    const u=shadow(self,target,a,level);
    if(u===undefined)continue;
    const center=(a.y-target.y*u)/(1-u),padding=(buffer+7)/(1-u);
    shadows.push({lo:center-padding,hi:center+padding});
  }
  let low=self.y,high=self.y;
  shadows.sort((a,b)=>a.lo-b.lo);
  for(const {lo,hi} of shadows)if(high>=lo&&high<hi)high=hi;
  for(let i=shadows.length-1;i>=0;i--){
    const {lo,hi}=shadows[i];
    if(low>lo&&low<=hi)low=lo;
  }
  if(low<yMin&&high>yMax)return null;
  if(low<yMin)return high;
  if(high>yMax)return low;
  return high-self.y-(self.y-low)<lane*6?high:low;
}
