import type {ActorViewState,ProfessionId} from '../../shared/types';
import type {GroundFootwork} from './stride';
import type {FrameModel} from './frameModel';

// Registration is in the original 362 px art cells, padded by 9 px. X tracks
// the hips, not the centre of a trailing cloak. The sole line includes
// the small amount of air under the boot on the two flight drawings.
// [hip X, ground Y, crown Y, display height, grip XY, edge XY]
type Key=ProfessionId|'mage';
type Cel=readonly [number,number,number,number,number,number,number,number];
function steps(key:Key,poses:readonly Cel[]):readonly FrameModel[]{
  const k=256/380;
  const point=(x:number,y:number)=>[(x+9)*k,(y+9)*k] as const;
  return poses.map(([x,y,top,h,hx,hy,tx,ty],frame)=>{
    const height=(y-top)*k;
    const tip=point(tx,ty),origin=point(x,y);
    return {key:'actor:steps:'+key,frame,layout:[256,256,...origin,height],
      origin,scale:h/height,facing:1,hand:point(hx,hy),tip,emit:tip};
  });
}
const strideFrames:Record<Key,readonly FrameModel[]>={
  assassin:steps('assassin',[
    [208,334,47,104,294,185,350,201],[207,334,47,103,298,163,336,135],
    [185,334,46,104,249,174,309,159],[201,323,46,104,273,150,332,131],
    [205,340,44,104,292,173,343,170],[204,338,45,103,286,159,317,131],
    [189,337,42,104,264,154,311,130],[199,321,45,104,275,159,333,122],
    [207,329,50,101,249,181,309,204],[174,328,75,92,217,177,281,200],
    [184,329,61,99,297,142,355,130],[194,328,50,104,275,165,321,188],
  ]),
  priest:steps('priest',[
    [178,331,43,116,259,164,306,223],[191,332,46,114,262,165,311,223],
    [183,332,38,116,256,152,288,209],[178,326,38,116,257,143,302,189],
    [190,334,39,116,264,152,315,196],[201,333,40,114,263,159,316,205],
    [188,334,36,116,245,144,288,194],[179,322,35,116,250,144,309,184],
    [158,331,39,118,251,173,280,242],[167,331,67,110,202,207,236,266],
    [186,331,55,113,284,150,329,201],[180,331,44,118,244,163,303,222],
  ]),
  guardian:steps('guardian',[
    [188,336,40,126,256,138,318,121],[193,339,50,124,261,144,318,122],
    [186,339,41,126,254,121,309,111],[181,328,38,126,251,124,316,111],
    [186,337,37,126,255,131,323,113],[190,339,46,124,258,130,317,110],
    [180,338,42,126,247,126,307,112],[179,329,42,126,251,121,305,113],
    [186,337,49,122,255,127,323,107],[191,340,68,116,248,132,305,112],
    [179,337,52,124,266,143,333,104],[186,337,53,123,255,131,311,114],
  ]),
  paladin:steps('paladin',[
    [183,323,18,118,225,149,342,111],[185,324,18,117,225,149,340,107],
    [190,324,17,118,223,148,341,104],[181,322,15,118,226,142,334,102],
    [183,328,18,118,228,142,341,100],[185,329,21,117,222,140,339,101],
    [192,329,21,118,232,142,339,99],[183,315,20,118,231,137,340,96],
    [179,329,30,117,168,155,300,129],[171,327,49,111,131,179,268,152],
    [155,328,44,114,250,133,364,125],[177,330,33,117,202,162,323,97],
  ]),
  elementalist:steps('elementalist',[
    [200,333,18,120,275,130,314,49],[195,338,27,119,279,137,312,55],
    [184,338,18,120,254,134,293,51],[193,337,20,120,279,131,316,48],
    [196,338,22,120,272,139,307,53],[194,338,23,119,277,142,311,56],
    [184,341,20,120,252,135,288,51],[195,334,21,120,287,134,320,50],
    [173,345,18,122,235,130,280,48],[164,345,45,114,218,142,254,69],
    [169,345,49,116,252,120,322,89],[178,345,38,123,218,140,274,84],
  ]),
  mage:steps('mage',[
    [206,333,49,126,256,158,292,66],[197,328,54,125,224,170,266,70],
    [181,332,48,126,224,163,267,66],[191,325,41,126,228,146,273,56],
    [204,323,38,126,241,158,291,58],[199,325,43,125,225,163,269,62],
    [184,326,35,126,221,148,261,55],[196,312,35,126,229,147,276,56],
    [178,313,27,126,201,141,252,46],[170,305,65,110,173,163,246,86],
    [168,304,59,113,231,132,331,88],[184,313,31,126,211,155,251,53],
  ]),
};

// The artist's heel strike starts on frame zero. The existing footfall
// spring reaches maximum compression at .375 and .875 (frames 1 and 5).
export function strideDrawing(a:ActorViewState,phase:number,
  foot:ReturnType<GroundFootwork['sample']>,stroke:boolean){
  const hero=a.profession??a.classId;
  if(a.team!=='player'||!hero||hero==='swordsman'||a.dead||a.stagger>0||a.z>.5||
    a.statuses.shieldAway>0||a.pose==='hurt'||a.pose==='knockdown')return;
  const cycle=strideFrames[hero],act=a.action;
  if(!act){
    if(a.pose==='run')return cycle[Math.floor(((phase+.8125)%1)*8)];
    return;
  }
  if(!stroke||act.phase==='active'||act.shieldStroke==='fist'||act.awakeningTick!==undefined)return;
  if(foot){
    // A crossed weapon or a sideways turn still owns the actual reversal.
    // On exit take the load on a bent leg, then lift the heel for the run.
    if(foot.step==='brace')return;
    return cycle[foot.t<.38?11:foot.t<.79?8:2];
  }
  const till=act.startup-act.elapsed;
  if(act.phase==='startup'){
    // Never replace a contact which is already due on this simulation tick.
    if(till<.000001)return;
    switch(act.id){
      case 'guardian_normal_1':case 'guardian_run_1':
        if(till<=.04)return cycle[9];
        break;
      case 'assassin_run_1':case 'assassin_normal_2':case 'paladin_normal_3':case 'paladin_run_1':
        if(till<=.026)return cycle[10];
        if(till<=.058)return cycle[9];
        break;
      case 'priest_normal_3':case 'priest_run_1':case 'elementalist_normal_3':case 'mage_orb':
        if(till>.053)return cycle[9];
        break;
    }
    return;
  }
  // Close the weapon after the outward pass. The planted hand and the
  // first recovery drawing stay intact even when J was tapped in motion.
  const since=-till-act.active;
  if(since<.034)return;
  switch(act.id){
    case 'guardian_normal_1':case 'guardian_run_1':case 'priest_normal_1':
    case 'elementalist_normal_2':case 'mage_twin':
      if(since<.075)return cycle[10];
      break;
    case 'assassin_normal_1':case 'assassin_normal_2':case 'assassin_run_1':
      if(since>=.060)return cycle[11];
      break;
    case 'paladin_normal_1':case 'guardian_normal_2':case 'priest_normal_2':
    case 'mage_spark':case 'elementalist_normal_1':
      if(since<.076)return cycle[8];
      break;
  }
}
