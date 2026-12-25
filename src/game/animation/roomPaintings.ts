export interface RoomPainting{region:string;texture:string;name:string;props?:readonly string[];foreground?:boolean}
export const roomPaintings:Readonly<Record<string,RoomPainting>>={
  d_rootcourt_survey_2:{region:'ashwood',texture:'bg:survey-rootcourt',name:'survey:rootcourt'},
  d_belltower_survey_2:{region:'bellcrypt',texture:'bg:survey-belltower',name:'survey:belltower'},
  d_tidalwell_survey_2:{region:'drowned',texture:'bg:survey-tidalwell',name:'survey:tidalwell'},
  d_bonepass_survey_2:{region:'frostpeak',texture:'bg:survey-bonepass',name:'survey:bonepass'},
  d_sunworks_survey_2:{region:'sunforge',texture:'bg:survey-sunworks',name:'survey:sunworks'},
  d_hollowthrone_survey_2:{region:'throne',texture:'bg:survey-hollowthrone',name:'survey:hollowthrone'},
  d_rootcourt_chief:{region:'ashwood',texture:'bg:herl-rootcourt',name:'rootcourt:oath-chapel',foreground:true},
  d_belltower_chief:{region:'bellcrypt',texture:'bg:bell-vault',name:'bell-vault:interior'},
  d_belltower_vestry:{region:'bellcrypt',texture:'bg:bell-vestry',name:'bell-vestry:interior',props:['prop:lead-seal-desk','prop:lead-seal-desk-open']},
  d_tidalwell_chief:{region:'drowned',texture:'bg:v7-arena-tidalwell',name:'tidalwell:ebbtide-well'},
  d_bonepass_chief:{region:'frostpeak',texture:'bg:v7-arena-bonepass',name:'bonepass:frost-gate'},
  d_sunworks_chief:{region:'sunforge',texture:'bg:v7-arena-sunworks',name:'sunworks:solar-furnace'},
  d_hollowthrone_chief:{region:'throne',texture:'bg:v7-arena-hollowthrone',name:'hollowthrone:broken-seat'},
};


export const isVestryThreatDesk=(sceneId:string|undefined,objectId:string)=>
  sceneId==='d_belltower_vestry'&&objectId==='bell_roll_note';
// Do not spread the readability treatment to unrelated reused props or escort art.
export const revealStoryForeground=(sceneId:string|undefined,objectId:string)=>
  sceneId==='d_rootcourt_hollow'&&objectId==='seventh_lamp_rescue'||
  isVestryThreatDesk(sceneId,objectId)||
  sceneId==='d_waxarchive_stack'&&objectId==='deposition';
export const revealCaptive=(sceneId:string|undefined)=>sceneId==='d_rootcourt_hollow';

// The small moth is the observed disappearing attack source. Never fade remote enemies,
// every desk in the game, or this desk merely because a resting/defeated moth is nearby.
export const isLiveMothAttack=(a:{definitionId:string;dead:boolean;action:{phase:string}|null})=>
  a.definitionId==='moth'&&!a.dead&&(a.action?.phase==='startup'||a.action?.phase==='active');
