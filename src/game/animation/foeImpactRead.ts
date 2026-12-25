import type {HitFeel} from '../feel/hitFeel';

type ImpactRead='guard'|'break'|'heavy'|'tap';

export function receivedImpact(feel:HitFeel,kind:unknown,earnedBreak=false):ImpactRead{
  if(earnedBreak)return 'break';
  if(kind==='guard')return 'guard';
  if(kind==='break'||feel.stopFrames>=12)return 'break';
  return feel.stopFrames>=6?'heavy':'tap';
}

/** The art can displace inside hitstop, but never moves the physical target. */
export function foeImpactRead(kind:ImpactRead,age:number,mass:number,dir:number){
  const span=kind==='guard'?.082:kind==='tap'?.122:kind==='heavy'?.158:.180;
  const u=Math.min(1,Math.max(0,age/span));
  const envelope=(1-u)*(1-u);
  const initial=kind==='guard'?2.8:kind==='tap'?7.5:kind==='heavy'?13.0:16.5;
  const squash=(kind==='guard'?.04:kind==='tap'?.105:kind==='heavy'?.155:.182)*mass*envelope;
  return {x:dir*initial*mass*envelope,y:kind==='break'?4*envelope*mass:0,
    scaleX:1+squash*.74,scaleY:1-squash,roll:dir*squash*(kind==='guard'?.29:1.06)};
}
