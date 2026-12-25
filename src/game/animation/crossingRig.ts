import type {CrossingSlug} from '../../data/crossings';
import type {ActionView,ActorViewState} from '../../shared/types';
import type {FrameModel} from './frameModel';
import comb from './cross-comb.json';
import pendulum from './cross-pendulum.json';
import keel from './cross-keel.json';
import whiteout from './cross-whiteout.json';
import sluice from './cross-sluice.json';
import masque from './cross-masque.json';

interface Track {
  slug:CrossingSlug;
  frames:FrameModel[];
  pace:number;
  liftAt:number;
  swing:number;
  settle:number;
  lean:number;
}

// Frame 0 fixes the scale of the whole sheet. Raising a weapon or bending a
// knee changes the silhouette but never the size of the face or the grip.
function track(slug:CrossingSlug,cells:readonly number[][],height:number,pace:number,
               liftAt:number,swing:number,settle:number,lean:number):Track{
  const scale=height/(cells[0][1]-cells[0][2]),key='actor:cross-'+slug;
  const frames=cells.map(([x,y,head,hx,hy,tx,ty],frame):FrameModel=>({
    key,frame,scale,layout:[320,320,x,y,y-head],origin:[x,y],facing:1,
    hand:[hx,hy],tip:[tx,ty],
    // The clock keeper casts from his free palm while the weight hangs low.
    emit:slug==='pendulum'&&frame===8?[264,107]:[tx,ty],
  }));
  return {slug,frames,pace,liftAt,swing,settle,lean};
}
const tracks=[
  // Height, stride distance, point of full windup, strike hold, recovery, recoil.
  track('comb',comb,183,94,.68,.110,.28,.042),
  track('pendulum',pendulum,158,122,.42,.167,.43,.077),
  track('keel',keel,198,130,.57,.156,.48,.056),
  track('whiteout',whiteout,185,110,.55,.125,.32,.045),
  track('sluice',sluice,180,144,.38,.181,.51,.086),
  track('masque',masque,183,99,.72,.099,.31,.058),
];
const records=new Map(tracks.map(t=>[t.frames[0].key,t]));
export const crossingKeys=new Map(tracks.map(t=>['frontier_cross_'+t.slug,t.frames[0].key]));

const unit=(x:number)=>Math.max(0,Math.min(x,1));
function moving(a:ActorViewState){
  return a.pose==='run'||Math.hypot(a.vx,a.vy)>4;
}
function stroke(s:ActionView,slug:CrossingSlug){
  if(s.kind==='ritual')return 10;
  if(s.kind==='charge')return 9;
  if(s.kind==='ring'&&(slug==='masque'||slug==='comb'||slug==='whiteout'))return 8;
  if(s.kind==='bolt'||s.kind==='beam'||s.kind==='summon'||s.graphPose==='root-cast')return 8;
  return 6;
}
function release(a:ActorViewState,m:Track){
  const act=a.action!;
  const cast=stroke(act,m.slug);
  const age=act.elapsed-act.startup;
  if(act.phase==='startup'){
    const q=unit(act.elapsed/Math.max(.001,act.startup));
    if(q<.12)return 1;
    // A counter-sweep starts at the end of the preceding stroke. A charge
    // winds lower, then drives through on the first frame of travel.
    if(cast===9)return q<m.liftAt*.65?5:4;
    if(cast===10&&q<.32)return 8;
    if(act.graphPose==='return')return q<m.liftAt?7:4;
    return q<m.liftAt?4:5;
  }
  if(act.phase==='active'){
    if(cast===10){
      // The second field pulse precedes the common .36 s release tail.
      // A route that removed the second pulse never winds up a phantom hit.
      const next=act.active-.36-age;
      if(age>.24&&next>0)return next<.22?5:8;
      return 10;
    }
    if(cast===9||cast===8)return cast;
    return age<m.swing?6:7;
  }
  const fraction=unit((age-act.active)/Math.max(.001,act.recovery));
  // An uninterrupted double never passes through idle between its two blows.
  if(fraction<m.settle)return cast===10?8:7;
  return act.recovery<.24||fraction<.73?4:1;
}

function cel(a:ActorViewState,track:Track,stride:number){
  if(a.dead||a.statuses.bossCollapse>0||a.pose==='knockdown'||a.pose==='hurt'&&!a.action)return 11;
  if(a.pose==='rise')return 4;
  if(a.statuses.bossTransition>0){
    const q=a.poseTime/Math.max(.001,a.poseTime+a.statuses.bossTransition);
    return q<.18?4:q<.40?5:10;
  }
  if(a.action)return release(a,track);
  if(moving(a)){
    const step=(stride*110/track.pace)%1;
    return step<.34?2:step<.5?1:step<.85?3:0;
  }
  return (a.poseTime*(a.phase===2?1.12:.82))%1<.57?0:1;
}

export function crossingFrame(a:ActorViewState,key:string,stride:number):FrameModel{
  const m=records.get(key)!;
  return m.frames[cel(a,m,stride)];
}

// The sprite pivots around the painted stance foot. World position, impact
// timing, charge distance and hitbox geometry remain owned by combat.
export function crossingWeight(a:ActorViewState,key:string,stride:number){
  const m=records.get(key)!,s=a.action,wing=m.slug==='comb';
  if(a.dead||a.statuses.bossCollapse>0||a.pose==='knockdown'||a.pose==='hurt')return {turn:0,lift:0,press:0};
  if(!s){
    if(moving(a)){
      const step=Math.abs(Math.sin(Math.PI*stride*220/m.pace));
      return {turn:step*.022,lift:wing?3+step*4:0,press:.023*(1-step)};
    }
    const breath=Math.sin(a.poseTime*5);
    return {turn:0,lift:wing?3+breath*2:0,press:.009*breath};
  }
  const t=unit(s.elapsed/Math.max(.001,s.startup)),age=s.elapsed-s.startup;
  const charge=s.kind==='charge';
  const rise=wing?15:m.slug==='whiteout'?12:m.slug==='masque'?17:0;
  const arc=charge?Math.sin(unit(age/Math.max(.001,s.active))*Math.PI)*rise:0;
  if(s.phase==='startup'){
    const brace=Math.sin(t*Math.PI);
    return {turn:(charge?.43:-.69)*m.lean*brace,lift:0,press:(charge?.038:.021)*brace};
  }
  const impulse=Math.sin(Math.PI*unit(age/(m.swing*1.5)));
  return {turn:m.lean*impulse,lift:arc,press:impulse*.035};
}
