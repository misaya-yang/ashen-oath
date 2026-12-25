import {boltGroundClip,boltGroundPolygon,clipBoltPolygon} from './boltWarning';
import {graphGesture} from '../animation/graphGesture';
import type {ActorViewState, ZoneViewState} from '../../shared/types';

type Point={x:number;y:number};
export type PaintedEnemyWeapon=Point&{tipX:number;tipY:number};
export interface EnemyTellViewport {left:number;top:number;right:number;bottom:number}
type Routine='melee'|'combo'|'bolt'|'charge';
const unit=(n:number)=>Math.max(0,Math.min(1,n));
const draggingCleaver=(a:ActorViewState)=>a.definitionId==='ashbone'&&a.action?.id==='ashbone-1';
function routine(a:ActorViewState,kind?:string):kind is Routine {
  // Telegraphed foot placement is still a mechanic for elites, bosses, and
  // the harbor thrower: its actual incoming band competes with a ground ring.
  return !a.boss&&!a.elite&&(kind==='melee'||kind==='combo'||kind==='bolt'&&a.definitionId!=='harpooner'||kind==='charge'&&(a.definitionId==='thornhound'||draggingCleaver(a)));
}
function usable(w:PaintedEnemyWeapon|undefined,view?:EnemyTellViewport):w is PaintedEnemyWeapon {
  if(!w)return false;
  const d=Math.hypot(w.tipX-w.x,w.tipY-w.y);
  if(d<5||!Number.isFinite(d))return false;
  if(!view)return true;
  // Keep a spatial fallback when the short physical accent cannot be seen.
  const inside=(x:number,y:number)=>x>=view.left&&x<=view.right&&y>=view.top&&y<=view.bottom;
  return inside(w.x,w.y)&&inside(w.tipX,w.tipY);
}
const remoteGround=(kind:string)=>kind==='tell-slam'||kind==='tell-ring';
export function enemyGroundCue(z:ZoneViewState,owner:ActorViewState|undefined,assist=false):'none'|'outline'|'world' {
  if(z.team!=='enemy'||!z.kind.startsWith('tell-'))return 'world';
  if(z.kind==='tell-summon')return 'none'; // Actors spawn, no strike lands here.
  if(assist)return 'outline';
  if(z.detonation)return 'world';
  if(!owner||owner.uid!==z.owner||!remoteGround(z.kind)||z.radius<=96)return 'none';
  return Math.hypot(z.x-owner.x,(z.y-owner.y)*1.45)>96?'world':'none';
}
export function showEnemyFloorTell(z:ZoneViewState,owner:ActorViewState|undefined,
                                   _painted?:PaintedEnemyWeapon,_view?:EnemyTellViewport,assist=false):boolean{
  const cue=enemyGroundCue(z,owner,assist);
  return cue==='outline'||cue==='world'&&!z.detonation;
}
export function showEnemyAimReticle(_a:ActorViewState):boolean {return false;}
export interface EnemyBodyTell {points:Point[];color:number;alpha:number;width:number;burst?:Point}
// Held glints help pick a threat from overlapping silhouettes in the Vault.
// The last two frames of the 150 ms cue retain their brighter timing accent.
const vaultPrepare={
  powder:{color:0xfeb066,width:3.1},
  lantern:{color:0xa8e6cb,width:2.5},
  shield:{color:0xffd89f,width:2.7},
  rush:{color:0xf4dac8,width:2.3},
  boss:{color:0xffdcab,width:2.65},
} as const;
/** A restrained contact-edge accent for a readable ordinary action, not a
 * projected damage strip. Painted sockets locate the accent when they are visible. */
export function enemyBodyTell(a:ActorViewState,painted:PaintedEnemyWeapon|undefined,reducedFlash=false,
                              view?:EnemyTellViewport):EnemyBodyTell|undefined{
  const act=a.action;
  if(a.team!=='enemy'||a.dead||!act||act.kind==='ritual')return;
  const graph=a.boss?graphGesture(act):undefined;
  const preparation=graph?vaultPrepare.boss:a.windupCue?vaultPrepare[act.kind==='summon'?'lantern':a.windupCue]:undefined;
  if(act.kind==='summon'&&!preparation)return;
  const due=act.startup-act.elapsed;
  const close=act.unparryable||!routine(a,act.kind)||(act.kind==='melee'||act.kind==='combo'||act.kind==='charge');
  const burst=act.kind!=='summon'&&act.phase==='startup'&&due<=.15+1e-6&&due>.15-2/60+1e-6;
  const build=preparation&&act.phase==='startup'&&act.elapsed>=act.startup*.26?preparation:undefined;
  if(close&&!burst&&!build)return;
  const active=act.phase==='active';
  if(act.phase!=='startup'&&(!active||act.kind==='bolt'))return;
  const fallback={x:a.x+act.dir*12,y:a.y-a.z-64,tipX:a.x+act.dir*42,tipY:a.y-a.z-79};
  const weapon=usable(painted,view)?painted:(burst||build)&&usable(fallback,view)?fallback:undefined;
  if(!weapon)return;
  const {x,y,tipX,tipY}=weapon,dx=tipX-x,dy=tipY-y,d=Math.hypot(dx,dy);
  const charge=unit(act.elapsed/Math.max(.001,act.startup));
  const follow=unit((act.elapsed-act.startup)/Math.max(.001,act.active));
  // The traveling cleaver has an actual lowered/dragged pose, not the
  // hound's small paw. Keep its glint on that wider strip of painted metal.
  const drag=act.kind==='charge'&&draggingCleaver(a);
  const feather=!drag&&(a.visualId==='flier'||a.visualId==='charger'||act.kind==='charge');
  const l=Math.min(drag?27:act.kind==='bolt'?15:feather?13:25,d*((drag?.38:.27)+.22*charge)),
    reach=graph?.spark??(act.kind==='bolt'?.81:feather?.90:.94);
  const from=Math.max(.23,reach-l/d);
  return {
    points:[{x:x+dx*from,y:y+dy*from},{x:x+dx*reach,y:y+dy*reach}],
    ...(burst?{burst:{x:x+dx*reach,y:y+dy*reach}}:{}),
    color:burst?(act.unparryable?0xff4839:0xffe3ad):build?.color??(drag?0xe4ba85:act.kind==='bolt'?0xdcb981:feather?0xd2ba91:0xe3c397),
    alpha:burst?(reducedFlash?.72:1):(build ? .38+.52*charge : active ? .78-.24*follow : .36+.40*charge)*(reducedFlash?.84:1),
    width:build?.width??(drag?1.95:act.kind==='bolt'?1.35:1.65),
  };
}

/** Opt-in danger outlines follow the committed attack rather than a line
 * to the hero. A diagonal rush, horizontal cut and swept arrow do not
 * share a contact projection, even if their caster picked the same aim. */
export function committedLane(z:ZoneViewState,width:number,hullX:number):Point[]|undefined{
  const {x,y,dir,depth,kind}=z,bounds=boltGroundClip(width);
  if(kind==='tell-melee'||kind==='tell-combo'||kind==='tell-beam'){
    const beam=kind==='tell-beam';
    const start=x-dir*(beam?z.beamRear??hullX:28),end=x+dir*(z.width+(beam?hullX:17));
    const reach=beam?depth*.52:depth;
    return clipBoltPolygon([{x:start,y:y-reach},{x:end,y:y-reach},
      {x:end,y:y+reach},{x:start,y:y+reach}],bounds);
  }
  if(kind!=='tell-charge'&&kind!=='tell-bolt')return;
  const X=z.targetX??x+dir*z.width,Y=z.targetY??y;
  if(kind==='tell-bolt'&&z.boltFootprint){
    const leg=z.boltFootprint.floorLeg;
    if(leg===null)return [];
    const [a,b]=leg??[z,{x:X,y:Y}];
    return clipBoltPolygon(boltGroundPolygon(a,b,z.boltFootprint),bounds);
  }
  const dx=X-x,dy=(Y-y)*1.45,span=Math.hypot(dx,dy);
  if(span<.001)return [];
  const nx=-dy*depth/span,ny=dx*depth/span/1.45;
  return clipBoltPolygon([{x:x+nx,y:y+ny},{x:X+nx,y:Y+ny},
    {x:X-nx,y:Y-ny},{x:x-nx,y:y-ny}],bounds);
}
