import source from '../../../assets/sprites_v2/hero_sword/manifest.json';
import firstBatchSockets from './sword-sockets.json';
import { supplements } from './supplements';
import {lessonSource} from '../../data/lessons';
import type { ActionView, ActorViewState, Direction } from '../../shared/types';

export type Point = readonly [number, number];
export interface PaintedFrame {
  hand: Point;
  tip: Point;
  emit: Point;
  foot: Point;
  contactStart?:Point;
  contactEnd?:Point;
  motionX: number;
  motionY: number;
  lift: number;
  phase?: string;
  ms?:number;
  beat?:string;
}
type PhaseClip=Partial<Record<ActionView['phase'],readonly number[]>>;
type BeatTracks=Readonly<Record<string,PhaseClip>>;
export interface RigSheet {
  role: string;
  id: string;
  key: string;
  layout: number[];
  facing: Direction;
  frames: PaintedFrame[];
  fps: number;
  loop: boolean;
  contact: number;
  tracks?:BeatTracks;
}
interface SourceFrame {
  hand: number[];
  tip: number[];
  emit?: number[];
  foot?: number[];
  contactStart?:number[];
  contactEnd?:number[];
  motionOffset?: number[];
  bakedElevationPx?: number;
  phase?: string;
  ms?:number;
  beat?:string;
}
export interface Supplement {
  frameWidth: number;
  frameHeight: number;
  pivot: number[];
  bodyHeight: number;
  sourceFacing?: Direction;
  actions: Record<string, {
    frameCount: number; fps: number; loop: boolean; frames: SourceFrame[];
    keyFrames?: number[]; sourceFacing?: Direction;
  }>;
}

export const firstExpedition: Readonly<Record<string,string>> = {
  ashbone:'melee', thornhound:'charger', cinderbow:'ranged', rootguard:'shield', toll_sawyer:'toll_sawyer', rootwarden:'rootwarden', ritual_anchor:'rootnode'
};
export const rigSheets: Record<string, Record<string, RigSheet>> = {};
const point = (p: readonly number[]): Point => [p[0], p[1]];
function register(role: string, id: string, layout: number[], facing: Direction,
                  frames: SourceFrame[], fps: number, loop: boolean, contact?: number): void {
  const [,, px, py] = layout;
  const poses = frames.map((frame): PaintedFrame => ({
    hand: point(frame.hand), tip: point(frame.tip), emit: point(frame.emit ?? frame.tip),
    contactStart:frame.contactStart&&point(frame.contactStart), contactEnd:frame.contactEnd&&point(frame.contactEnd),
    foot: point(frame.foot ?? [px, py]), motionX: frame.motionOffset?.[0] ?? 0, motionY: frame.motionOffset?.[1] ?? 0,
    lift: frame.bakedElevationPx ?? 0, phase: frame.phase, ms:frame.ms,beat:frame.beat
  }));
  const firstActive = poses.findIndex(f => f.phase === 'active');
  const mark = contact ?? (firstActive >= 0 ? firstActive : Math.round((poses.length - 1) * .65));
  const table = rigSheets[role] ??= {};
  table[id] = { role, id, key: 'actor:' + role + ':' + id, layout, facing, frames: poses, fps, loop, contact: mark };
}

// One unit of scale for the entire first batch: the idle crown is at y124, the ground at y448.
// Only the frames that were drawn airborne surrender their baked height to the physical Z axis.
const baseLayout = [source.frameWidth, source.frameHeight, source.pivot.x, source.pivot.y, 324];
const sockets: Record<string, Omit<SourceFrame, 'foot'>[]> = firstBatchSockets;
for (const [name, action] of Object.entries(source.actions)) {
  const frames = action.frames.map((f, i) => ({
    ...sockets[name][i], foot: [source.pivot.x, f.soleY], motionOffset: f.motionOffset, bakedElevationPx: f.bakedElevationPx
  }));
  register('hero_sword', name, baseLayout, 1, frames, action.fps, action.loop, action.keyFrames[0]);
}
for (const [role, pack] of Object.entries(supplements)) {
  const layout = [pack.frameWidth, pack.frameHeight, pack.pivot[0], pack.pivot[1], pack.bodyHeight];
  for (const [id, action] of Object.entries(pack.actions)) {
    register(role, id, layout, action.sourceFacing ?? pack.sourceFacing ?? 1,
      action.frames, action.fps, action.loop, action.keyFrames?.[0]);
  }
}
type PackedMotion={role:'hero_sword'|'rootwarden';action:string;frameWidth:number;frameHeight:number;pivot:[number,number];bodyHeight:number;frames:SourceFrame[];tracks?:BeatTracks};
const curated=import.meta.glob<PackedMotion>('/assets/sprites_v3/packed/*/*.json',{eager:true,import:'default'});
for(const meta of Object.values(curated)){
  register('v3_'+meta.role,meta.action,[meta.frameWidth,meta.frameHeight,...meta.pivot,meta.bodyHeight],1,
    meta.frames,1000*meta.frames.length/meta.frames.reduce((n,f)=>n+(f.ms??50),0),false);
  if(meta.tracks)rigSheets['v3_'+meta.role][meta.action].tracks=meta.tracks;
}
export interface RigPose { sheet: RigSheet; index: number; physicalZ: boolean }
const flurryCuts=['ground_1','ground_2','ground_3','ground_4','ground_5','ground_2','ground_1','ground_4'];
const foldedSteps=['ground_3','sword_lunge','ground_4'];
/** Match each body-driven sword beat to its own painted contact, rather
 * than stretching one ordinary cast over a whole advancing combination. */
export function advancedSwordPose(a:ActorViewState):RigPose|undefined {
  if(!a.action?.id.startsWith('swordsman_adv_')||a.profession||a.dead||a.stagger>0||a.pose==='hurt'||a.pose==='knockdown')return;
  const {id,elapsed:t}=a.action,beat=a.statuses.swingIndex||0;
  const pick=(key:string,frame:number)=>{
    const sheet=rigSheets.v3_hero_sword[key];
    return {sheet,index:Math.min(frame,sheet.frames.length-1),physicalZ:a.z>0};
  };
  switch(id){
    case 'swordsman_adv_1':
      if(a.pose==='charge')return pick('sword_charge',Math.min(3,Math.floor((a.charge??0)*4)));
      return pick('ground_5',a.poseTime<.052?3:a.poseTime<.103?4:a.poseTime<.163?5:6);
    case 'swordsman_adv_2':{
      if(t<.05&&!a.statuses.bodyBeat)return pick('ground_1',1);
      if(a.pose==='heavy')return pick('ground_6',a.statuses.bodyBeat>.037?3:a.statuses.bodyBeat>0?4:5);
      const key=flurryCuts[beat%flurryCuts.length],index=rigSheets.v3_hero_sword[key].contact;
      return pick(key,index+(a.statuses.bodyBeat>.031?0:1));
    }
    case 'swordsman_adv_3':{
      const key=foldedSteps[Math.min(beat,2)];
      return pick(key,t<.036?1:t<.116?2:t<.175?3:4);
    }
    case 'swordsman_adv_4':
      if(a.statuses.bodySlam>0)return pick('ground_6',a.statuses.bodySlam>.107?3:a.statuses.bodySlam>.05?4:6);
      return t<.095?pick('ground_3',t<.05?1:2):t<.272?pick('sword_lunge',2):pick('ground_6',t<.34?2:6);
  }
}
/** Painted phase clocks are proportional to the unchanged live time budget. */
export function curatedProgressPose(role:'hero_sword'|'rootwarden',id:string,progress:number,physicalZ=false):RigPose|undefined{
  const sheet=rigSheets['v3_'+role]?.[id];
  if(!sheet||!sheet.frames.length)return;
  let t=Math.max(0,Math.min(.99999,progress))*sheet.frames.reduce((sum,f)=>sum+(f.ms??50),0);
  const index=sheet.frames.findIndex(f=>(t-=(f.ms??50))<0);
  return {sheet,index:index<0?sheet.frames.length-1:index,physicalZ};
}
// The backhand lands on the angled cel. Its earlier, horizontal cel reads
// as the same level cut as the first J when it is frozen on contact.
const swordPoseTracks:Readonly<Partial<Record<string,PhaseClip>>>={
  ground_2:{active:[4,5],recovery:[5,6,7]},
};
export function curatedPose(role:'hero_sword'|'rootwarden',action:ActionView,physicalZ=false):RigPose|undefined{
  const [id,beat]=lessonSource(action.id).split(':'),sheet=rigSheets['v3_'+role]?.[id];
  if(!sheet)return;
  const frames=sheet.frames.map((frame,index)=>({frame,index}));
  const marked=frames.some(({frame})=>frame.beat);
  const overrides=role==='hero_sword'?swordPoseTracks[id]:undefined;
  const tracks=overrides?.[action.phase]??sheet.tracks?.[beat??'entry']?.[action.phase];
  if(sheet.tracks&&!tracks)return;
  const phase=tracks?tracks.map(i=>frames[i]).filter(Boolean):
    frames.filter(({frame})=>frame.phase===action.phase&&(!marked||frame.beat===(beat??'entry')));
  if(!phase.length)return;
  let t=action.phase==='startup'?action.elapsed/action.startup:
    action.phase==='active'?(action.elapsed-action.startup)/action.active:
      (action.elapsed-action.startup-action.active)/action.recovery;
  if(role==='hero_sword'&&action.kind==='light'&&!physicalZ&&action.phase==='startup'&&phase.length>1){
    const leadIn=action.startup-3/60;
    if(action.elapsed>=leadIn)return {sheet,index:phase.at(-1)!.index,physicalZ};
    // A backhand only gets one tick before its three-tick hold. The previous
    // cut already ends in low guard. Spend the last available preparation
    // tick on the raised wrist, and keep every held tick on the loaded grip.
    if(phase.length===3&&leadIn<2/60&&action.elapsed+1/60>=leadIn)
      return {sheet,index:phase[1].index,physicalZ};
    // A long windup can still pass through the earlier preparation cels.
    t=action.elapsed/leadIn;
  }
  let elapsed=Math.max(0,Math.min(.99999,t))*phase.reduce((sum,{frame})=>sum+(frame.ms??50),0);
  const pick=phase.find(({frame})=>(elapsed-=(frame.ms??50))<0)??phase.at(-1)!;
  return {sheet,index:pick.index,physicalZ};
}

export function poseOrigin(pose: RigPose): Point {
  const {sheet, index, physicalZ} = pose, f = sheet.frames[index];
  return [sheet.layout[2] + f.motionX, sheet.layout[3] + f.motionY - (physicalZ ? f.lift : 0)];
}
export function localSocket(pose: RigPose, key: 'hand' | 'tip' | 'emit' | 'contactStart' | 'contactEnd', worldHeight: number): {x:number;z:number} {
  const s = pose.sheet, p = s.frames[pose.index][key]??s.frames[pose.index].hand, origin = poseOrigin(pose), scale = worldHeight / s.layout[4];
  return {x: (p[0] - origin[0]) * scale * s.facing, z: (origin[1] - p[1]) * scale};
}
