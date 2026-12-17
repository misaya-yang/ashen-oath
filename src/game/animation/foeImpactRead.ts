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
  const span=kind==='guard'?.075:kind==='tap'?.112:kind==='heavy'?.151:.177;
  const u=Math.min(1,Math.max(0,age/span));
  const envelope=(1-u)*(1-u);
  const initial=kind==='guard'?2.2:kind==='tap'?5.5:kind==='heavy'?10:12.5;
  const squash=(kind==='guard'?.035:kind==='tap'?.093:kind==='heavy'?.142:.172)*mass*envelope;
  return {x:dir*initial*mass*envelope,y:kind==='break'?4*envelope*mass:0,
    scaleX:1+squash*.74,scaleY:1-squash,roll:dir*squash*(kind==='guard'?.29:1.06)};
}
