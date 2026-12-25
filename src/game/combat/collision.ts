import {bellReel,reelTurn} from './bellReel';
import {PROFESSION_RULES} from '../../data/professions';
import {guardReaction} from '../animation/guardReaction';
import type {ActorViewState,BladeContactSweep,Vec3,Direction,ShieldStroke} from '../../shared/types';
import {bladeKeys,bladeSample} from '../animation/weaponGeometry';
import {disciplineFollowFrame,priestHammerDropContact,professionContactFrames} from '../animation/skillVaultArt';
import type {BladeShape,Motion} from './motions';

type Blade=ReturnType<typeof bladeSample>;
// The first authored sample holds the overhead load; the next key cuts.
// Sharing a rig (e.g. riposte) does not make another move use this gate.
const neutralHeavyCut=bladeKeys('sword_heavy')[1];
export const downstrokeCommit=(id:string)=>id==='sword_heavy'?neutralHeavyCut:id==='priest_normal_4'?priestHammerDropContact:0;
const legacyMoves:Record<BladeShape,string>={cut:'ground_1',back:'ground_2',thrust:'ground_3',rise:'ground_4',wheel:'ground_5',heavy:'sword_heavy',fall:'air_3'};
/** Legacy preview entry point. Live combat asks for the move's painted pose by id. */
export function bladeTrace(shape:BladeShape,_reach:number,t:number){return bladeSample(legacyMoves[shape],t);}

function entry(from:number[],to:number[],lo:number[],hi:number[]):number{
  let near=0,far=1;
  for(let i=0;i<from.length;i++){
    const speed=to[i]-from[i];
    if(Math.abs(speed)<.00001){if(from[i]<lo[i]||from[i]>hi[i])return Infinity;continue;}
    const a=(lo[i]-from[i])/speed,b=(hi[i]-from[i])/speed;
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));if(near>far)return Infinity;
  }
  return near;
}
export function body(e:ActorViewState){
  if(e.boss)return {x:48,y:25,height:173};
  const role=e.enemyRole??e.visualId;
  if(role==='charger')return {x:29,y:15,height:76};
  if(role==='flier')return {x:24,y:14,height:74};
  if(role==='shield'){
    const guard=guardReaction(e.statuses.frontalBreak||0);
    return {x:guard?.phase==='floor'?35:26,y:18,height:guard?.height??113};
  }
  return {x:19,y:14,height:99};
}
export {laneDistance} from './groundGeometry';
const shotLanePadding=(radius:number)=>radius*.55;
export function shotGroundExtents(e:ActorViewState,r:number){
  const h=body(e);return {x:h.x+r,y:h.y+shotLanePadding(r)};
}
/** The XY section of a straight flight that can overlap a standing
 * player's z slab (their foot is grounded at z=0). */
export function shotGroundLeg(origin:Vec3,velocity:Vec3,seconds:number,e:ActorViewState,r:number){
  const lo=-r,hi=body(e).height+r;
  let from=0,to=seconds;
  if(Math.abs(velocity.z)<.00001){if(origin.z<lo||origin.z>hi)return null;}
  else{
    const a=(lo-origin.z)/velocity.z,b=(hi-origin.z)/velocity.z;
    from=Math.max(0,Math.min(a,b));to=Math.min(seconds,Math.max(a,b));
    if(from>to)return null;
  }
  const point=(t:number)=>({x:origin.x+velocity.x*t,y:origin.y+velocity.y*t});
  return [point(from),point(to)] as [ReturnType<typeof point>,ReturnType<typeof point>];
}
export function shotEntry(a:Vec3,b:Vec3,e:ActorViewState,r:number){
  const h=body(e),side=shotLanePadding(r);
  return entry([a.x,a.y,a.z],[b.x,b.y,b.z],[e.x-h.x-r,e.y-h.y-side,e.z-r],
    [e.x+h.x+r,e.y+h.y+side,e.z+h.height+r]);
}
export function between(a:Vec3,b:Vec3,t:number):Vec3{
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t};
}
function sweptBlade(a:Blade,b:Blade,rootA:Vec3,rootB:Vec3,face:Direction,e:ActorViewState,lane:number,witness?:(s:BladeContactSweep)=>void,preferLatestMoving=false):Vec3|null{
  const h=body(e),world=(v:Blade,r:Vec3)=>[r.x+face*v.handX,r.z+v.handZ,r.x+face*v.tipX,r.z+v.tipZ];
  const p=world(a,rootA),q=world(b,rootB);
  const radius=3,lo=[e.x-h.x-radius,e.z-radius],hi=[e.x+h.x+radius,e.z+h.height+radius];
  if(Math.max(p[0],q[0],p[2],q[2])<lo[0]||Math.min(p[0],q[0],p[2],q[2])>hi[0])return null;
  // Interpolate both endpoints, including translation. A thin target can lie
  // between two drawn poses even if neither end segment intersects its body.
  const travel=Math.max(Math.hypot(q[0]-p[0],q[1]-p[1]),Math.hypot(q[2]-p[2],q[3]-p[3]),Math.abs(rootB.y-rootA.y));
  const steps=Math.max(1,Math.ceil(travel/4));
  for(let i=0;i<=steps-(preferLatestMoving?1:0);i++){
    const f=(preferLatestMoving?steps-i:i)/steps,y=rootA.y+(rootB.y-rootA.y)*f;
    if(Math.abs(e.y-y)>lane)continue;
    const point=(k:number)=>p[k]+(q[k]-p[k])*f,hx=point(0),hz=point(1),tx=point(2),tz=point(3);
    const t=entry([hx,hz],[tx,tz],lo,hi);
    if(Number.isFinite(t)){
      if(witness){
        const segment=(v:number[],y:number)=>({hand:{x:v[0],y,z:v[1]},tip:{x:v[2],y,z:v[3]}});
        witness({from:segment(p,rootA.y),contact:segment([hx,hz,tx,tz],y),to:segment(q,rootB.y)});
      }
      return {x:hx+(tx-hx)*t,y,z:hz+(tz-hz)*t};
    }
  }
  return null;
}
// The leading shield face, not a sword segment. Distances are fractions of
// authored reach; depth is actual plate half-width in the arena coordinate.
const shieldFaces:Record<ShieldStroke,{
  x0:number;x1:number;z0:number;z1:number;thickness:number;depth:number;halfHeight:number;
}>={
  drive:{x0:.39,x1:.95,z0:55,z1:58,thickness:12,depth:12,halfHeight:22},
  brace:{x0:.50,x1:.87,z0:69,z1:70,thickness:10,depth:19,halfHeight:23},
  lift: {x0:.62,x1:.95,z0:65,z1:122,thickness:11,depth:11,halfHeight:17},
  drop: {x0:.23,x1:.92,z0:112,z1:24,thickness:14,depth:17,halfHeight:18},
  fist: {x0:.49,x1:.95,z0:63,z1:67,thickness:7,depth:6,halfHeight:9},
};
export function shieldLane(stroke:ShieldStroke,e:ActorViewState){
  return body(e).y+shieldFaces[stroke].depth;
}
interface TargetSlice {start:number;end:number}
function shieldSweep(stroke:ShieldStroke,m:Motion,face:Direction,e:ActorViewState,from:Vec3,to:Vec3,lo:number,hi:number,slice?:TargetSlice):Vec3|null{
  const h=body(e),q=shieldFaces[stroke];
  const w=h.x+q.thickness,d=h.y+q.depth;
  const prev=slice?between(e.previous,e,slice.start):e,next=slice?between(e.previous,e,slice.end):e;
  if(Math.min(prev.y,next.y)>Math.max(from.y,to.y)+d||Math.max(prev.y,next.y)<Math.min(from.y,to.y)-d)return null;
  const point=(r:Vec3,u:number)=>({
    x:r.x+face*m.reach*(q.x0+(q.x1-q.x0)*u),
    y:r.y,z:r.z+q.z0+(q.z1-q.z0)*u,
  });
  const a=point(from,lo),b=point(to,hi);
  // The plate unfolds from the forearm. Sampling only its leading point
  // missed a body already inside that arc (the lift started 87px out).
  // Sweep the inner and outer faces independently in the foe's frame.
  // The inside edge starts at the bearer, never in the blind rear lane.
  const inner=(u:number)=>Math.max(0,m.reach*q.x1-w)*(stroke==='drop'?Math.max(0,(u-.26)/.74):u);
  const bounds=(root:Vec3,rim:Vec3,target:Vec3,u:number)=>[
    (target.x-root.x)*face-inner(u),(rim.x-target.x)*face,rim.y-target.y,rim.z-target.z,
  ];
  const f=entry(bounds(from,a,prev,lo),bounds(to,b,next,hi),
    [0,-w,-d,-q.halfHeight],[Infinity,Infinity,d,h.height+q.halfHeight]);
  if(!Number.isFinite(f))return null;
  const center=between(a,b,f);
  // The spark attaches to the impacted body (not to the floor or the hilt).
  return {x:Math.max(e.x-h.x,Math.min(e.x+h.x,center.x+face*q.thickness)),
    y:Math.max(e.y-h.y,Math.min(e.y+h.y,center.y)),
    z:Math.max(e.z,Math.min(e.z+h.height,center.z))};
}
export function meleeContact(m:Motion,face:Direction,e:ActorViewState,from:Vec3,to:Vec3,start:number,end:number,witness?:(s:BladeContactSweep)=>void,targetSlice?:TargetSlice):Vec3|null{
  if(m.shieldStroke)return shieldSweep(m.shieldStroke,m,face,e,from,to,start,end,targetSlice);
  if(!m.blade&&m.id!=='ashen_step')return null;
  const lane=m.lane+(e.boss?12:0);
  if(e.y<Math.min(from.y,to.y)-lane||e.y>Math.max(from.y,to.y)+lane)return null;
  if(m.waveHeight){
    // The rising front travels with the active frames. A fighter can still
    // step off its lane before it arrives. Keep one contact per action.
    const hull=body(e);
    const a=from.x+face*m.reach*start,b=to.x+face*m.reach*end;
    const t=entry([a,from.y,from.z],[b,to.y,to.z],
      [e.x-hull.x,e.y-lane,e.z-m.waveHeight],[e.x+hull.x,e.y+lane,e.z+hull.height]);
    if(!Number.isFinite(t))return null;
    const base=from.z+(to.z-from.z)*t;
    return {x:a+(b-a)*t,y:e.y,z:Math.max(base,Math.min(e.z+hull.height*.52,base+m.waveHeight))};
  }
  const local=professionContactFrames(m.id);
  if(local&&m.contact==='hammer'){
    // The head and the near side of the hanging chain are separate from a
    // sword. In a downstroke, begin at the hovering iron and sweep to the floor.
    const down=m.blade==='heavy',drop=m.id==='priest_normal_4',reel=m.id==='priest_normal_2';
    const hinge=reel?reelTurn:drop?priestHammerDropContact:.46;
    const sample=(u:number)=>{
      if(reel)return bellReel(u);
      const a=down?(u<hinge?local.lead:local.head):local.head;
      const b=down?(u<hinge?local.head:local.follow):local.follow;
      const t=down?(u<hinge?u/hinge:(u-hinge)/(1-hinge)):Math.max(0,(u-disciplineFollowFrame)/(1-disciplineFollowFrame));
      return {x:a.tipX+(b.tipX-a.tipX)*t,z:a.tipZ+(b.tipZ-a.tipZ)*t};
    };
    const p=(u:number,r:Vec3)=>{const s=sample(u);return {x:r.x+face*s.x,y:r.y,z:r.z+s.z};};
    const bounds=body(e),r=m.heavyContact?16:m.blade==='wheel'?18:13;
    // Always include the turning point, even at high attack speed.
    const steps=(down||reel)&&start<hinge&&end>hinge?[start,hinge,end]:[start,end];
    for(let i=1;i<steps.length;i++){
      const root=(u:number)=>end>start?between(from,to,(u-start)/(end-start)):to;
      const a=p(steps[i-1],root(steps[i-1])),b=p(steps[i],root(steps[i]));
      const f=entry([a.x,a.y,a.z],[b.x,b.y,b.z],
        [e.x-bounds.x-r,e.y-lane,e.z-r],[e.x+bounds.x+r,e.y+lane,e.z+bounds.height+r]);
      if(Number.isFinite(f)){
        const q=between(a,b,f);
        return {x:Math.max(e.x-bounds.x,Math.min(e.x+bounds.x,q.x)),y:q.y,z:Math.max(e.z,Math.min(e.z+bounds.height,q.z))};
      }
    }
    return null;
  }
  if(local){
    // Knives and holy steel land at their own hip/shoulder angles. Never fall
    // back to the Swordsman's generic blade sampler for a promoted normal.
    const hinge=disciplineFollowFrame;
    if(end<hinge)return sweptBlade(local.head,local.head,from,to,face,e,lane,witness);
    if(start>=hinge)return sweptBlade(start===hinge?local.head:local.follow,local.follow,from,to,face,e,lane,witness);
    const split=between(from,to,(hinge-start)/(end-start));
    return sweptBlade(local.head,local.head,from,split,face,e,lane,witness)
      ??sweptBlade(local.head,local.follow,split,split,face,e,lane,witness)
      ??sweptBlade(local.follow,local.follow,split,to,face,e,lane,witness);
  }
  if(m.contact){
    const profile=PROFESSION_RULES.contact[m.contact];
    const point=(root:Vec3,p:number)=>{
      const extension=profile.hand+(profile.tip-profile.hand)*p;
      const height=profile.height+(profile.endHeight-profile.height)*p;
      return {x:root.x+face*m.reach*extension,y:root.y,z:root.z+height};
    };
    const a=point(from,start),b=point(to,end);
    // Shield and hammer are melee sweeps. A projectile's narrow depth
    // hull must not silently override the authored melee lane.
    const h=body(e),r=profile.padding;
    const fraction=entry([a.x,a.y,a.z],[b.x,b.y,b.z],
      [e.x-h.x-r,e.y-lane,e.z-r],[e.x+h.x+r,e.y+lane,e.z+h.height+r]);
    return Number.isFinite(fraction)?between(a,b,fraction):null;
  }
  const downstroke=downstrokeCommit(m.id);
  let t=start,previous=bladeSample(m.id,start),root=from;
  const rootAt=(v:number)=>end>start?between(from,to,(v-start)/(end-start)):to;
  for(const key of bladeKeys(m.id)){
    if(key<=t||key>end)continue;
    const at=rootAt(key),next=bladeSample(m.id,key);
    // Hold the current painted blade up to the next key. Then sweep across the
    // discrete pose change exactly once, without advancing the contact clock.
    const crossingDownstroke=downstroke>0&&key===downstroke;
    // Preserve the genuine moving arc, but don't hit on a parked hilt.
    // Where the downward painted segment itself hits, report that point.
    const contact=crossingDownstroke?sweptBlade(previous,next,at,at,face,e,lane,witness,true)
      :sweptBlade(previous,previous,root,at,face,e,lane,witness)??sweptBlade(previous,next,at,at,face,e,lane,witness);
    if(contact)return contact;
    previous=next;root=at;t=key;
  }
  return sweptBlade(previous,bladeSample(m.id,end),root,to,face,e,lane,witness);
}
