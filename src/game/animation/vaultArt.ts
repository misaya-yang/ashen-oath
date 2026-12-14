import {graphGesture} from './graphGesture';
import {regionalFrame} from './regionalFrames';
import type {ActorViewState,ProfessionId} from '../../shared/types';
import type {FrameModel} from './frameModel';
import type {Point} from './rigSheets';

export const VAULT_ACTORS = 'vault:actors';
export const VAULT_BOSS_POSES = 'vault:boss-poses';
export const VAULT_ENEMY_ROLES = 'vault:enemy-roles';
export const VAULT_MOVEMENT = 'vault:movement';
export const VAULT_BRUSH = 'vault:brush';
export const VAULT_NAVE = 'vault:nave';
export const VAULT_ROOM = 'gloam-vault';

const heroes = {paladin:0, assassin:1, guardian:2, priest:3, elementalist:4} as const;
const foes = new Map<string, number>([
  ['vault-marauder',10], ['vault-sentinel',11], ['vault-marksman',12], ['vault-acolyte',13], ['vault-hound',14],
  ['vault-castellan',15], ['vault-choirmaster',16], ['vault-beast',17],
  ['vault-summoner',13], ['vault-bombardier',14],
]);

const specialistRows=new Map([['vault-summoner',0],['vault-bombardier',1]]);
// Separate attack silhouettes from the vulnerable kneel. The foot anchor
// includes the short suspension under the leaping beast's paws.
const bossFrames=[
  [223,365,281,161,291,181,353,172], [171,367,312,170,302,127,368,112], [192,383,225,127,292,282,363,285],
  [220,364,246,129,312,199,351,325], [191,362,213,122,225,332,246,355], [190,366,197,91,299,337,351,343],
].map(([x,y,h,display,hx,hy,tx,ty],frame):FrameModel=>({
  key:VAULT_BOSS_POSES,frame,layout:[384,384,x,y,h],origin:[x,y],scale:display/h,
  facing:1,hand:[hx,hy],tip:[tx,ty],emit:[tx,ty],
}));

const poses = {
  heroHit:5, heroRunFlight:18, heroRunPlant:23, heroReady:28,
  foeHit:33, bossWindup:38, bossCollapse:41,
} as const;

export const professionPoseMotion:Readonly<Record<ProfessionId, {draw:number;strike:number;height:number;cyclePx:number}>>={
  paladin:{draw:.15,strike:.18,height:.981,cyclePx:98},
  assassin:{draw:.07,strike:.16,height:.977,cyclePx:91},
  guardian:{draw:.11,strike:.15,height:.973,cyclePx:105},
  priest:{draw:.21,strike:.24,height:.968,cyclePx:103},
  elementalist:{draw:.06,strike:.10,height:.984,cyclePx:100},
};

interface PaintedFrame {
  height: number;
  hand: Point;
  tip: Point;
}
const frames: readonly PaintedFrame[] = [
  {height:121, hand:[90,146], tip:[170,191]},
  {height:116, hand:[104,163], tip:[172,154]},
  {height:132, hand:[172,144], tip:[193,100]},
  {height:125, hand:[104,122], tip:[224,156]},
  {height:124, hand:[163,116], tip:[222,47]},
  {height:121, hand:[179,148], tip:[247,145]},
  {height:116, hand:[203,142], tip:[242,141]},
  {height:132, hand:[184,133], tip:[220,101]},
  {height:125, hand:[194,143], tip:[232,154]},
  {height:124, hand:[178,114], tip:[234,79]},
  {height:108, hand:[105,145], tip:[135,183]},
  {height:119, hand:[160,109], tip:[213,94]},
  {height:103, hand:[149,102], tip:[244,105]},
  {height:108, hand:[170,122], tip:[207,142]},
  {height:66, hand:[198,146], tip:[229,166]},
  {height:173, hand:[91,141], tip:[45,217]},
  {height:188, hand:[183,109], tip:[223,125]},
  {height:139, hand:[176,166], tip:[234,157]},
  {height:117, hand:[133,131], tip:[186,101]},
  {height:112, hand:[145,117], tip:[91,150]},
  {height:127, hand:[139,127], tip:[172,99]},
  {height:120, hand:[156,113], tip:[204,145]},
  {height:120, hand:[168,111], tip:[207,49]},
  {height:121, hand:[133,123], tip:[177,109]},
  {height:116, hand:[144,131], tip:[91,147]},
  {height:132, hand:[153,136], tip:[175,99]},
  {height:125, hand:[132,134], tip:[194,148]},
  {height:124, hand:[173,111], tip:[204,53]},
  {height:128, hand:[106,94], tip:[145,26]},
  {height:96, hand:[94,141], tip:[48,155]},
  {height:124, hand:[165,155], tip:[194,47]},
  {height:137, hand:[121,61], tip:[64,71]},
  {height:136, hand:[111,104], tip:[106,28]},
  {height:91, hand:[175,157], tip:[220,180]},
  {height:113, hand:[173,122], tip:[207,83]},
  {height:82, hand:[171,134], tip:[229,125]},
  {height:107, hand:[191,66], tip:[235,93]},
  {height:59, hand:[199,176], tip:[243,166]},
  {height:185, hand:[87,84], tip:[77,45]},
  {height:190, hand:[185,58], tip:[221,70]},
  {height:146, hand:[201,133], tip:[236,142]},
  {height:125, hand:[173,174], tip:[220,203]},
  {height:138, hand:[187,173], tip:[230,207]},
  {height:111, hand:[206,192], tip:[241,209]},
];
const contentHeights = [
  212,212,212,212,212, 176,196,196,183,196,
  212,217,209,213,157, 211,209,188,
  205,205,205,205,205, 210,210,210,210,210,
  214,177,195,219,216, 186,204,145,193,116, 215,207,184, 159,161,148,
];
const origin: Point = [126,240];

const paintedFrames = frames.map(({height, hand, tip}, frame): FrameModel => ({
  key: VAULT_ACTORS, frame, layout: [256,256,origin[0],origin[1],contentHeights[frame]],
  origin, scale: height / contentHeights[frame], facing: 1, hand, tip, emit: tip,
}));

const movementRows = {
  jump:0, land:1, dodge:2, guard:3, support:4, reach:5, hurt:6, down:7,
} as const;
const movementSizes:readonly (readonly [content:number,displayed:number,anchorY:number])[] = [
  [171,97,248], [167,95,248], [192,109,248], [174,99,248], [180,102,248],
  [172,98,240], [160,91,240], [173,103,240], [165,94,240], [174,99,240],
  [146,83,240], [144,82,240], [145,88,240], [148,84,240], [154,88,240],
  [197,112,240], [187,106,240], [218,125,240], [209,119,240], [208,118,240],
  [206,117,240], [197,112,240], [217,128,240], [213,121,240], [211,120,240],
  [202,115,240], [192,109,240], [216,123,240], [207,119,240], [208,118,240],
  [204,116,240], [195,111,240], [218,124,240], [204,116,240], [209,119,240],
  [144,82,240], [137,78,240], [158,90,240], [155,88,240], [162,92,240],
];
const movementFrames=movementSizes.map(([content,displayed,anchorY],frame):FrameModel=>{
  const pivot:Point=[126,anchorY];
  // The held arm is near the chest on locomotion and recoil cels. Combat
  // release and hit positions come from the unmodified simulation receipt.
  const hand:Point=[158,anchorY-.54*content];
  const tip:Point=[200,anchorY-.45*content];
  return {key:VAULT_MOVEMENT,frame,layout:[256,256,...pivot,content],origin:pivot,scale:displayed/content,
    facing:1,hand,tip,emit:tip};
});
const movementFrame=(row:number,hero:number)=>movementFrames[row*5+hero];

export const vaultRunCell=(phase:number)=>Math.floor((phase%1)*4);
export function vaultRunSupport(phase:number,cyclePx:number):number {
  // Each reaching boot lands ahead of the pelvis. As that knee loads, draw
  // the pelvis back relative to the moving root. The following swing
  // restores the offset continuously for the next contact.
  return Math.sin((.375-phase)*Math.PI*4)*cyclePx*.079;
}

const specialistFrames:readonly {content:number;display:number;hand:Point;tip:Point}[]=[
  {content:270, display:135, hand:[222,195], tip:[225,52]},
  {content:270, display:111, hand:[205,204], tip:[230,208]},
  {content:218, display:129, hand:[260,198], tip:[374,184]},
  {content:270, display:100, hand:[247,215], tip:[284,217]},
];
const specialistEnemies=specialistFrames.map(({content,display,hand,tip},frame):FrameModel=>({
  key:VAULT_ENEMY_ROLES,frame,layout:[384,384,180,357,content],origin:[180,357],
  scale:display/content,facing:1,hand,tip,emit:tip,
}));

export const EMPTY_GUARDIAN = 'vault:guardian-empty';
export const EMPTY_GUARDIAN_MOVEMENT = 'vault:guardian-empty-movement';
const emptyGuardianPose=(key:string,frame:number,content:number,display:number,hand:Point,tip:Point):FrameModel=>({
  key,frame,layout:[256,256,126,240,content],origin:[126,240],scale:display/content,facing:1,hand,tip,emit:tip,
});
const emptyGuardianIdle=emptyGuardianPose(EMPTY_GUARDIAN,0,212,132,[159,129],[184,132]);
const emptyGuardianStrike=emptyGuardianPose(EMPTY_GUARDIAN,1,198,127,[164,105],[203,101]);
const emptyGuardianMoves=[
  emptyGuardianPose(EMPTY_GUARDIAN_MOVEMENT,0,220,128,[178,104],[193,96]),
  emptyGuardianPose(EMPTY_GUARDIAN_MOVEMENT,1,200,121,[197,103],[213,95]),
  emptyGuardianPose(EMPTY_GUARDIAN_MOVEMENT,2,220,110,[178,119],[199,106]),
  emptyGuardianPose(EMPTY_GUARDIAN_MOVEMENT,3,152,89,[168,133],[185,129]),
  emptyGuardianPose(EMPTY_GUARDIAN_MOVEMENT,4,220,119,[175,105],[193,91]),
  emptyGuardianPose(EMPTY_GUARDIAN_MOVEMENT,5,171,91,[170,197],[187,209]),
];
export function emptyGuardianFrame(actor:ActorViewState,phase:number):FrameModel|undefined {
  if(actor.profession!=='guardian'||!(actor.statuses.shieldAway>0))return;
  if(actor.dead||actor.pose==='hurt'||actor.pose==='rise'||actor.pose==='knockdown'||actor.pose==='land')
    return emptyGuardianMoves[5];
  if(actor.pose==='run')return emptyGuardianMoves[1-vaultRunCell(phase)%2];
  if(actor.pose==='turn')return emptyGuardianMoves[0];
  if(actor.pose==='jump'||actor.pose==='air')return emptyGuardianMoves[2];
  if(actor.pose==='dodge')return emptyGuardianMoves[3];
  if(actor.pose==='guard'||actor.pose==='charge'||actor.action?.phase==='startup')return emptyGuardianMoves[4];
  if(actor.action&&(actor.action.phase==='active'||actor.action.elapsed-actor.action.startup-actor.action.active<.09))
    return emptyGuardianStrike;
  return emptyGuardianIdle;
}

export function vaultFrame(actor:ActorViewState, phase=0, movementResident=true, specialistsResident=true,bossPosesResident=true):FrameModel|undefined {
  const action=actor.action;
  const extension=!actor.dead&&actor.stagger<=0&&action&&(action.phase==='active'||
    (action.phase==='recovery'&&action.elapsed-action.startup-action.active<.08));
  if(actor.team==='enemy'){
    const regional=regionalFrame(actor,phase);if(regional)return regional;
    if(specialistsResident){
      const role=specialistRows.get(actor.visualId);
      if(role!==undefined)return specialistEnemies[role+(!actor.dead&&action?2:0)];
    }
    const frame=foes.get(actor.visualId);
    if(frame===undefined)return;
    if(actor.boss){
      const index=frame-15;
      if(actor.dead||actor.statuses.bossCollapse>0&&actor.poise<=0)
        return bossPosesResident?bossFrames[index+3]:paintedFrames[poses.bossCollapse+index];
      const gesture=actor.stagger<=0&&graphGesture(action);
      if(gesture&&bossPosesResident){
        if(gesture.vault==='strike')return bossFrames[index];
        return gesture.vault==='windup'?paintedFrames[poses.bossWindup+index]:paintedFrames[frame];
      }
      if(extension)return bossPosesResident?bossFrames[index]:paintedFrames[poses.bossCollapse+index];
      if(action?.phase==='startup'||actor.statuses.bossTransition>0)return paintedFrames[poses.bossWindup+index];
    }else if(extension||(action?.phase==='startup'&&['bolt','beam'].includes(action.kind))){
      return paintedFrames[poses.foeHit+frame-10];
    }
    return paintedFrames[frame];
  }
  if(!actor.profession)return;
  const frame=heroes[actor.profession];
  if(movementResident){
    const rows=movementRows;
    if(actor.dead||actor.pose==='knockdown')return movementFrame(rows.down,frame);
    if(actor.pose==='rise')return movementFrame(actor.poseTime<.11?rows.down:rows.land,frame);
    if(actor.pose==='hurt'||actor.stagger>0)return movementFrame(rows.hurt,frame);
    if(actor.pose==='dodge')return movementFrame((action?.elapsed??actor.poseTime)<.245?rows.dodge:rows.land,frame);
    if(actor.pose==='guard'||!action&&actor.statuses.guardCatch>0)return movementFrame(rows.guard,frame);
    if(actor.pose==='charge'&&(actor.charge??0)<.45)return movementFrame(rows.guard,frame);
    if(!action){
      if(actor.pose==='jump'||actor.pose==='air')return movementFrame(rows.jump,frame);
      if(actor.pose==='land')return movementFrame(actor.poseTime<.075?rows.land:rows.support,frame);
      if(actor.pose==='turn')return movementFrame(rows.support,frame);
      if(actor.pose==='run'){
        switch(vaultRunCell(phase)){
          case 0:return movementFrame(rows.reach,frame);
          case 1:return movementFrame(rows.support,frame);
          case 2:return paintedFrames[poses.heroRunFlight+frame];
          default:return paintedFrames[poses.heroRunPlant+frame];
        }
      }
    }
  }
  if(!actor.dead&&actor.stagger<=0){
    if(extension)return paintedFrames[poses.heroHit+frame];
    if(action?.phase==='startup'||actor.pose==='guard'||actor.pose==='charge')return paintedFrames[poses.heroReady+frame];
    if(action?.phase==='recovery'&&(action.elapsed-action.startup-action.active)<action.recovery*.4)
      return paintedFrames[poses.heroReady+frame];
    if(actor.pose==='run'||actor.pose==='jump'||actor.pose==='air'||actor.pose==='dodge'){
      const flying=actor.pose!=='run'||phase%1>.50;
      return paintedFrames[(flying?poses.heroRunFlight:poses.heroRunPlant)+frame];
    }
  }
  return paintedFrames[frame];
}
