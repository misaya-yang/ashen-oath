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

// Crisp action-RPG tiers modeled on 25-80ms contact freezes: weighty punch without stutter/PPT lag.
export const hitFeel={
  light:feel(2,6,14,4,3,76),
  light_mid:feel(2,7,20,5,3,92),
  launch:feel(3,8,10,7,4,112,{knockbackMode:'launch',cameraDirection:'up',zoom:1.022}),
  finisher:feel(5,12,78,11,5,168,{zoom:1.05,timeScale:.65,slowMs:90}),
  heavy:feel(4,10,58,9,4,142,{zoom:1.035}),
  slam:feel(4,10,0,10,4,152,{knockbackMode:'ground-bounce',cameraDirection:'down',sparkStyle:'ground-crack',zoom:1.04}),
  break:feel(6,13,52,12,5,186,{zoom:1.065,timeScale:.50,slowMs:160}),
  parry:feel(5,0,50,9,3,195,{flashMode:'fullscreen',flashOpacity:.32,zoom:1.045,timeScale:.55,slowMs:130}),
  room_clear:feel(6,0,null,0,3,null,{knockbackMode:'move',cameraDirection:'none',zoom:1.07,sparkStyle:'move',timeScale:.45,slowMs:220}),
  ultimate:feel(7,13,80,13,5,210,{zoom:1.085,flashMode:'fullscreen',flashOpacity:.69,cameraRecoveryMs:210}),
  guard:feel(2,4,12,3,1,64,{flashMode:'none',flashOpacity:0,sparkStyle:'shield'}),
  player_hurt:feel(3,7,36,6,0,0,{cameraDirection:'toward-player',flashMode:'edge-red',sparkStyle:'none'}),
} satisfies Record<string,HitFeel>;

export const hitFeelRules={
  repeatStopFrames:1,eliteKnockbackScale:.6,bossTargetShakeScale:.5,
  zoomInMs:45,zoomOutMs:180,reducedCameraScale:.3,reducedFlashOpacity:.5,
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
