export interface HitFeel {
  stopFrames:number;
  targetShakePx:number;
  knockbackPx:number|null;
  knockbackMode:'horizontal'|'launch'|'ground-bounce'|'move';
  cameraPx:number;
  cameraDirection:'hit'|'up'|'down'|'toward-player'|'none';
  cameraRecoveryMs:number;
  zoom:number;
  flashFrames:number;
  flashMode:'target'|'fullscreen'|'edge-red'|'none';
  flashOpacity:number;
  sparkPx:number|null;
  sparkStyle:'default'|'ground-crack'|'shield'|'move'|'none';
  timeScale:number;
  slowMs:number;
}

const feel=(stopFrames:number,targetShakePx:number,knockbackPx:number|null,cameraPx:number,flashFrames:number,sparkPx:number|null,extra:Partial<HitFeel>={}):HitFeel=>({
  stopFrames,targetShakePx,knockbackPx,knockbackMode:'horizontal',cameraPx,cameraDirection:'hit',cameraRecoveryMs:140,zoom:1,
  flashFrames,flashMode:'target',flashOpacity:1,sparkPx,sparkStyle:'default',timeScale:1,slowMs:0,...extra,
});

// Combat PRD FR1.1: use fixed simulation frames, not renderer timing.
export const hitFeel={
  light:feel(2,5,14,4,3,96,{cameraRecoveryMs:120}),
  light_mid:feel(3,6,20,5,3,116),
  launch:feel(6,7,10,7,4,136,{knockbackMode:'launch',cameraDirection:'up'}),
  finisher:feel(9,9,70,11,5,190,{zoom:1.04,timeScale:.35,slowMs:120}),
  heavy:feel(8,8,60,9,4,162),
  slam:feel(8,9,0,11,4,176,{knockbackMode:'ground-bounce',cameraDirection:'down',sparkStyle:'ground-crack'}),
  break:feel(12,11,40,13,5,220,{zoom:1.06,timeScale:.25,slowMs:250}),
  parry:feel(10,0,50,9,3,225,{flashMode:'fullscreen',flashOpacity:.32,timeScale:.3,slowMs:200}),
  room_clear:feel(14,0,null,0,4,null,{knockbackMode:'move',cameraDirection:'none',zoom:1.08,sparkStyle:'move',timeScale:.2,slowMs:400}),
  ultimate:feel(15,14,80,15,5,265,{zoom:1.08,flashMode:'fullscreen',flashOpacity:.69,cameraRecoveryMs:210}),
  guard:feel(2,3,8,2,1,70,{flashMode:'none',flashOpacity:0,sparkStyle:'shield'}),
  player_hurt:feel(5,6,30,6,2,0,{cameraDirection:'toward-player',flashMode:'edge-red',sparkStyle:'none'}),
} satisfies Record<string,HitFeel>;

export const hitFeelRules={
  repeatStopFrames:1,eliteKnockbackScale:.6,bossTargetShakeScale:.5,
  zoomInMs:60,zoomOutMs:200,reducedCameraScale:.3,reducedFlashOpacity:.5,
};

export type HitFeelLevel=keyof typeof hitFeel;
const normalByMove:Readonly<Partial<Record<string,HitFeelLevel>>>={
  ground_1:'light',ground_2:'light',ground_3:'light_mid',ground_4:'launch',ground_5:'light_mid',ground_6:'finisher',
  air_1:'light',air_2:'light',air_3:'finisher',
};

export function impactLevel(move:string,impact:'guard'|'break'|'slam'|'launch'|'heavy'|'tap',enemy:boolean):HitFeelLevel {
  if(!enemy)return 'player_hurt';
  if(move==='boss_execute')return 'break';
  if(move==='ultimate_final')return 'ultimate';
  if(impact==='guard'||impact==='break')return impact;
  return normalByMove[move]??(impact==='tap'?'light':impact);
}

/** Convert total displacement into velocity under the fixed-step exponential drag. */
export const knockbackVelocity=(distance:number,step:number,elite:boolean)=>distance*(elite?hitFeelRules.eliteKnockbackScale:1)*(-Math.expm1(-8*step))/step;
