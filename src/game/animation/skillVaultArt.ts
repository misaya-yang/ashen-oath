import {PROFESSIONS, PROFESSION_RULES, professionChargeProfiles, professionMovementArts} from '../../data/professions';
import {isBodyArt} from '../../data/advancedArts';
import {lessonSource} from '../../data/lessons';
import {findLesson} from '../../data/learnable';
import {freeTechnique} from '../../data/freeTechniques';
import {bloodMoonMove, combatBalance} from '../../data/combatBalance';
import type {ActorViewState, ProfessionId} from '../../shared/types';
import type {FrameModel} from './frameModel';
import registration from './discipline-frames.json';

// Each track is sampled on the action clock. Hit-stop holds the current cel.
// The first active cel owns the release socket, even for a multi-beat cast.
type Track = readonly [draw:number, release:number | readonly number[], settle:number];
type ChainTrack = readonly [draw:number, contact:number, follow:number, settle:number, load?:number];
interface Score {
  chain: readonly ChainTrack[];
  arts: readonly Track[];
  charge: Track;
  channel: readonly [number,number];
}
const scores: Record<ProfessionId,Score> = {
  paladin:{
    // Short cut, cross-body reverse, low thrust, rising cut, wheel, downstroke.
    chain:[[7,0,9,7],[1,10,13,6],[7,2,10,0],[9,3,14,7],[1,4,10,0],[14,5,9,7,6]],
    arts:[[9,8,3],[6,9,0],[1,[10,4],7],[7,[11,2,11],5],[8,12,5],[6,[13,15],0],[7,14,7],
      [14,[15,15,3,1,4,13,3,15,5,12],7]],
    charge:[6,9,5],channel:[7,6],
  },
  assassin:{
    // Low slash, double jab, rising reverse, split sweep, knee-up finish.
    chain:[[6,0,7,5],[5,2,9,6],[6,1,0,7],[7,4,0,5],[5,3,7,0]],
    arts:[[6,8,3],[12,9,6],[5,[10,4],6],[5,11,5],[6,[12,2,12],9],[7,13,0],[5,[14,4],6],
      [5,[15,8,12,9,14,4,10,8,15,9],6]],
    charge:[7,13,6],channel:[5,6],
  },
  guardian:{
    // Shield straight ahead, across the body, up into the target, down to the floor.
    chain:[[0,1,10,5],[4,12,7,0],[5,2,8,0],[14,3,11,5,8]],
    arts:[[5,8,2],[4,9,5],[7,[10,1,10],3],[2,11,5],[7,[4,12,4],7],[6,13,13],[5,14,3],
      [4,[10,1,12,7,2,8,15,14,3,11],5]],
    charge:[5,14,3],channel:[4,5],
  },
  priest:{
    // Circle the censer, pull it back low, lift from the knees, then drive down.
    chain:[[4,14,0,7,0],[7,0,1,4,7],[0,2,11,7,1],[6,3,8,0,15]],
    arts:[[6,8,3],[7,9,1],[5,[10,10,4],7],[4,11,7],[6,12,8],[4,13,7],
      [7,[5,14,1,5,14,1,5,14,1,5],4],[6,[14,0,9,1,3,8,15,12,3,8],7]],
    charge:[6,8,3],channel:[7,6],
  },
  elementalist:{
    // Palm spark, two-finger frost, high lightning release, open-hand star.
    chain:[[6,0,8,4],[0,2,0,4],[4,3,2,0],[6,7,5,0]],
    arts:[[6,8,1],[4,9,0],[2,10,7],[6,11,7],[0,12,4],[4,13,1],[5,14,0],
      [6,[15,15,8,9,10,11,12,15,11,7],6]],
    charge:[6,13,1],channel:[0,6],
  },
};
// Second oaths use the attacking poses of each weapon. Pair a contact
// and a follow-through for every beat instead of replaying the normal chain.
const secondOaths:Record<ProfessionId,Track>={
  paladin:[9,[8,3,13,2,11,4,14,6,5,12],7],
  assassin:[6,[12,9,2,0,14,4,1,3,15,8],5],
  guardian:[4,[9,12,1,7,10,2,8,14,3,11],5],
  priest:[7,[14,9,5,1,11,3,12,6,8,0],4],
  elementalist:[0,[8,1,11,2,9,4,13,15,12,3],6]
};

interface Clip {
  draw:FrameModel;
  active:readonly FrameModel[];
  settle:FrameModel;
  detached:boolean;
  normal?:true;
  load?:FrameModel;
}
// Shared combat actions still wield the selected profession's gear.
// Keep the raised shield and overhead hammer through their own windups.
const commonTracks:Record<ProfessionId,Readonly<Record<string,Track>>>={
  paladin:{
    sword_lunge:[7,2,11],air_1:[7,4,0],air_2:[0,1,7],air_3:[8,12,5],
    riposte:[9,13,7],boss_execute:[6,5,14],[bloodMoonMove.id]:[14,[15,5],7],
  },
  assassin:{
    sword_lunge:[12,2,9],air_1:[6,0,3],air_2:[5,1,7],air_3:[8,9,6],
    riposte:[5,2,6],boss_execute:[12,9,4],[bloodMoonMove.id]:[5,[15,14],6],
  },
  guardian:{
    sword_lunge:[7,10,1],air_1:[5,1,0],air_2:[7,2,5],air_3:[2,11,3],
    riposte:[4,8,5],boss_execute:[14,11,3],[bloodMoonMove.id]:[4,[15,11],5],
  },
  priest:{
    sword_lunge:[7,10,1],air_1:[7,2,0],air_2:[4,14,5],air_3:[12,8,3],
    riposte:[6,3,7],boss_execute:[12,8,3],[bloodMoonMove.id]:[15,[12,8],7],
  },
  elementalist:{
    mage_riposte:[6,13,7],boss_execute:[9,10,1],[bloodMoonMove.id]:[10,[15,12],6],
  },
};
const cast=new Map<string,Clip>();
const commonCasts=new Map<string,Clip>();
const cells={} as Record<ProfessionId,FrameModel[]>;
// The normal-attack points describe the striking edge. The drive's light
// tracks the fist and the upper, leading corner of the *braced* shield.
// Keep those registrations independent, especially on the low pin cels.
// Grip, forward shoulder of the rim, lower point. For a rotated overhead
// shield the last two anchors follow the same edge through the rotation.
const shieldRims:Record<number,readonly [number,number,number,number,number,number]>={
  0:[162,106,233,78,216,271],1:[211,109,251,70,264,252],2:[166,91,207,41,255,191],
  3:[180,160,237,136,264,277],4:[159,76,210,50,221,207],5:[170,115,236,71,209,280],
  7:[171,108,222,65,260,239],8:[169,97,202,46,248,165],10:[186,124,238,91,277,229],
  11:[185,133,235,99,275,280],12:[160,79,208,63,271,184],14:[136,56,177,23,12,101],15:[194,55,254,29,25,37],
};
const advancedCells={} as Record<ProfessionId,FrameModel[]>;
const heavy={} as Record<ProfessionId,Clip>;
const contactArt=new Map<string,{lead:ReturnType<typeof contactSockets>;head:ReturnType<typeof contactSockets>;follow:ReturnType<typeof contactSockets>} >();
export const disciplineFollowFrame=.52;
export const priestHammerDropContact=.34;
for(const job of Object.values(PROFESSIONS)){
  const id=job.id,score=scores[id];
  // Tuples register foot, visible pixel height, display height, hand and tip.
  // Register the actual silhouette rather than fitting every pose to a box:
  // raising an arm must not shrink the torso, nor a crouch enlarge the head.
  const frames=cells[id]=registration[id].map(([x,y,h,height,hx,hy,tx,ty],frame):FrameModel=>({
    key:'actor:discipline:'+id,frame,layout:[288,288,x,y,h],origin:[x,y],scale:height/h,
    facing:1,hand:[hx,hy],tip:[tx,ty],emit:[tx,ty],
  }));
  advancedCells[id]=frames.map(f=>{
    const socket=id==='guardian'?shieldRims[f.frame]:
      id==='priest'&&f.frame===9?[70,152,147,227]:undefined;
    if(!socket)return f;
    const [x,y,u,v,ex=u,ey=v]=socket;
    return {...f,hand:[x,y],tip:[u,v],emit:[ex,ey]};
  });
  const clip=([lead,beats,end]:Track,detached=false):Clip=>({
    draw:frames[lead],active:(typeof beats==='number'?[beats]:beats).map(n=>frames[n]),settle:frames[end],detached,
  });
  job.chain.forEach((move,i)=>{
    const [draw,contact,follow,settle,load]=score.chain[i];
    cast.set(move.id,{...clip([draw,[contact,follow],settle]),normal:true,load:load===undefined?undefined:frames[load]});
    contactArt.set(move.id,{lead:contactSockets(frames[move.id==='priest_normal_4'?load??draw:draw]),head:contactSockets(frames[contact]),follow:contactSockets(frames[follow])});
  });
  job.skills.forEach((move,i)=>cast.set(move.id,clip(score.arts[i],move.effect==='profession-shield')));
  for(const [move,track] of Object.entries(commonTracks[id]))commonCasts.set(id+'/'+move,clip(track));
  heavy[id]=clip(score.charge);
  if(id!=='elementalist'){
    const path=professionMovementArts[id];
    for(const [move,index] of [[id+'_run_1',path.run.normal],...path.air.map(({normal},i)=>[id+'_air_'+(i+1),normal] as const)] as const){
      const [draw,touch,follow,settle,load]=score.chain[index];
      cast.set(move,{...clip([draw,[touch,follow],settle]),normal:true,load:load===undefined?undefined:frames[load]});
      contactArt.set(move,{lead:contactSockets(frames[draw]),head:contactSockets(frames[touch]),follow:contactSockets(frames[follow])});
    }
  }
  if(id==='elementalist')cast.set('elementalist_prism',heavy[id]);
  cast.set(id+'_charged',id==='priest'?clip([score.chain[3][0],score.chain[3][1],score.chain[3][3]]):heavy[id]);
  const profile=professionChargeProfiles[id];
  if('short' in profile){
    const i={paladin:2,assassin:1,guardian:0,priest:3,elementalist:0}[id];
    const [draw,touch,follow,settle,load]=score.chain[i];
    const track:Clip={...clip([draw,[touch,follow],settle]),normal:true,load:load===undefined?undefined:frames[load]};
    cast.set(profile.short.id,track);
    contactArt.set(profile.short.id,{lead:contactSockets(frames[draw]),head:contactSockets(frames[touch]),follow:contactSockets(frames[follow])});
  }
  cast.set(id+'_ult2',clip(secondOaths[id]));
}

export function professionContactFrames(moveId:string){
  return contactArt.get(lessonSource(moveId));
}
// Cross the guard, spin the knives, carry the shield, swing the weight
// behind the shoulder, turn on the staff. Only used off the attack beat.
const turnCels={paladin:13,assassin:10,guardian:6,priest:5,elementalist:5} as const;
export function professionTurn(job:ProfessionId){return cells[job][turnCels[job]];}
// Grab redirects (throw behind, cross to a victim's back) can turn the
// fighter after ActionView was published. Hit-stop may hold that snapshot
// for several frames. Follow the fighter immediately on the transfer.
export function paintedFacing(actor:ActorViewState){
  const action=actor.action;
  return action?.kind==='body-grab'?actor.dir:action?.dir??actor.dir;
}
function contactSockets(f:FrameModel){
  return {handX:(f.hand[0]-f.origin[0])*f.scale,handZ:(f.origin[1]-f.hand[1])*f.scale,
    tipX:(f.tip[0]-f.origin[0])*f.scale,tipZ:(f.origin[1]-f.tip[1])*f.scale};
}

// The neutral ray leaves the open palm; the fan opens from the ice crystal
// and the nova vents at the hot hand. A draw and its shot share one socket.
const prismRelease=(step:number)=>step===2?9:step===3?8:7;
export function professionSocket(moveId:string,step=0):{x:number;z:number}|undefined {
  moveId=lessonSource(moveId);
  // Independent emitters for the three-lane advanced salvo and held rail.
  // Redrawing the regular fire seed must not shift either combat ray.
  const frame=moveId==='elementalist_signature'?cells.elementalist[prismRelease(step)]:
    moveId==='elementalist_adv_3'?cells.elementalist[1]:
    moveId==='elementalist_adv_1'?cells.elementalist[0]:cast.get(moveId)?.active[0];
  if(!frame)return;
  return {x:(frame.emit[0]-frame.origin[0])*frame.scale,z:(frame.origin[1]-frame.emit[1])*frame.scale};
}

// The four-key attacks share a command but no shared sword pose. A recast
// starts a fresh action clock and the hit signal wins over elapsed time on
// the first impact frame. Held inputs can never advance a frozen drawing.
function weaponCel(actor:ActorViewState):number|undefined {
  const {id,elapsed:t}=actor.action!,s=actor.statuses,step=s.signatureStep||0;
  const touched=s.bodyBeat>0;
  switch(id){
    case 'guardian_signature':
      // The shield-away sheet owns the whole flight, including recall.
      // Catch the returning rim high before driving it from the shoulder.
      if(touched&&s.bodySlam>0)return step||s.guardCatch>0?10:1;
      if(t<.35)return step?(t<.14?8:7):t<.08?4:t<.21?12:5;
      return t<.48?3:7;
    case 'paladin_signature':
      if(step){
        if(touched||s.bodySlam>0)return t<.455?12:5;
        return t<.08?8:t<.2?14:t<.32?15:t<.38?6:t<.49?5:9;
      }
      if(touched)return 3;
      return t<.055?7:t<.12?9:t<.28?8:t<.37?14:7;
    case 'assassin_signature':
      if(touched)return step?10:9;
      if(step)return t<.075?5:t<.15?6:t<.285?4:14;
      return t<.067?7:t<.15?12:t<.285?2:6;
    case 'priest_signature':
      // Travel out on a long arm, turn the shaft over to reel the chain,
      // then bring the weight over the shoulder and plant it at the feet.
      if(touched)return s.swingIndex===2?8:s.swingIndex===1?1:14;
      return t<.062?5:t<.13?6:t<.256?2:t<.33?4:t<.447?6:t<.51?15:t<.635?3:0;
    case 'elementalist_signature':
      if(touched)return prismRelease(step);
      if(t<.21){
        if(step===2)return t<.081?4:2;
        if(step===3)return t<.104?6:11;
        return t<.113?10:3;
      }
      if(t<.349)return step===2?2:step===3?5:1;
      return step===2?4:0;
  }
}

// Both the drawn shaft and the free chain use this single orbit. Mirroring
// a left-facing spin reverses the lateral motion, not its foreground pass.
export function censerOrbit(elapsed:number,dir:number){
  const angle=elapsed*19;
  return {x:dir*Math.cos(angle),y:Math.sin(angle)};
}

// The same arts may be moved to a main page. Sample the paid attack rather
// than a hotkey, preserving each projectile's registered release drawing.
function reserveCel(actor:ActorViewState):number|undefined {
  const act=actor.action!,t=act.elapsed-act.startup;
  const wind=t<-.000001,recover=t>=act.active,u=t/act.active;
  const prep=act.elapsed/Math.max(.001,act.startup),settle=t-act.active;
  switch(act.id){
    case 'guardian_reflect':
      if(wind)return 0;
      if(actor.statuses.guardCatch>0||act.hit)return recover?7:1;
      return recover?5:u<.2?4:u<.76?7:4;
    case 'guardian_boomerang':
      if(wind)return prep<.45?0:6;
      return actor.statuses.shieldAway>0||!recover?13:7;
    case 'guardian_drop':
      if(wind)return prep<.37?4:prep<.7?8:14;
      return t<.072?15:t<.15?3:t<.239?11:5;
    case 'guardian_ram':
      return wind?(prep<.52?4:5):recover?(settle<.07?3:7):u<.24?1:10;
    case 'guardian_fault':
      return wind?(prep<.4?8:15):recover?(settle<.06?3:5):11;
    case 'priest_meteor':
      if(wind)return prep<.5?7:6;
      // The authored leap drives z directly (vz stays zero). Tuck both
      // knees on ascent, lift through the apex, then unwind into the floor.
      if(actor.z>0)return u<.41?12:u<.67?15:actor.z>47?6:3;
      return recover?(settle<.11?8:0):t<.105?12:3;
    case 'priest_free':
      // Raise the censer with both hands, land its head by the boots
      // and lever the shaft forward as the second ground front arrives.
      if(wind)return prep<.34?4:prep<.69?2:15;
      return t<.119?8:t<.228?3:0;
    case 'priest_rage':
      return wind?(prep<.45?4:7):recover?(settle<.08?11:4):13;
    case 'priest_spin':{
      if(wind)return 1;
      if(recover)return settle<.072?0:7;
      const arc=censerOrbit(act.elapsed,act.dir),forward=arc.x*act.dir;
      if(forward<0)return arc.y>.18?1:5;
      return arc.y>.69?0:arc.y<-.72?2:14;
    }
    case 'priest_shoulder':
      return wind?(prep<.46?0:1):recover?(settle<.091?4:7):u<.76?10:14;
    case 'priest_banner':
      return wind?(prep<.45?4:2):recover?(settle<.077?0:7):11;
    case 'paladin_fall':
      if(wind)return prep<.46?8:6;
      return recover?(settle<.089?5:9):12;
    case 'paladin_free':
      return wind?(prep<.51?7:9):recover?7:u<.74?2:3;
    case 'paladin_cross':{
      if(wind)return prep<.43?9:1;
      const beat=PROFESSION_RULES.paladin.crossDelay;
      return t<beat*.56?4:t<beat-.01?3:t<beat+.081?5:7;
    }
    case 'paladin_blessing':
      return wind?(prep<.46?7:14):recover?(settle<.074?12:9):15;
    case 'paladin_vortex':
      return wind?(prep<.52?7:1):recover?(settle<.08?13:0):u<.5?10:4;
    case 'paladin_charge':
      return wind?7:recover?(settle<.064?5:9):u<.32?11:u<.72?2:10;
    case 'assassin_flurry':
      return wind?6:recover?(settle<.065?9:5):u<.33?2:u<.66?10:0;
    case 'assassin_fan':
      return wind?(prep<.44?5:7):recover?(settle<.057?0:6):13;
    case 'assassin_free':{
      if(wind)return prep<.51?5:7;
      const next=.04+freeTechnique('assassin').interval!;
      return t<.064||Math.abs(t-next)<.038?13:t<next?14:6;
    }
    case 'assassin_cross':
      return wind?(prep<.52?6:5):recover?(settle<.067?7:5):u<.4?14:4;
    case 'assassin_decoy':
      return wind?(prep<.43?0:5):recover?(settle<.058?13:6):11;
    case 'elementalist_meteor':
      return wind?(prep<.51?6:15):recover?(settle<.082?8:4):12;
    case 'elementalist_free':
      return wind?(prep<.55?6:9):recover?(settle<.088?1:4):2;
    case 'elementalist_lance':
      return wind?(prep<.46?9:4):recover?(settle<.074?1:0):13;
    case 'elementalist_blink':
      return wind?5:recover?(settle<.047?11:0):14;
    case 'elementalist_thunder':
      return wind?(prep<.57?6:2):recover?(settle<.076?3:7):10;
    case 'elementalist_well':
      return wind?(prep<.51?0:6):recover?(settle<.075?5:7):11;
  }
}

// Hits, lifts and releases use the simulation's signals. Time only fills
// the anticipation and transfer between them. A frozen hit therefore keeps
// its contact cel, even when a charge was released early or a grab hit a boss.
function advancedCel(actor:ActorViewState):number|undefined {
  const {id,elapsed:t,kind}=actor.action!,s=actor.statuses;
  const beat=s.swingIndex||0,contact=s.bodyBeat>0,slam=s.bodySlam||0;
  const held=actor.pose==='charge',charge=actor.charge??0,release=actor.poseTime;
  const source=lessonSource(id);
  const variant=id===source?undefined:findLesson(id,actor.profession);
  // A lesson borrows the weapon, but may change the actual throw, launch
  // or travel. Keep the final pose on the heavy beat even with extra runes.
  const last=actor.pose==='heavy',lift=!!variant?.launch;
  if(variant){
    if(kind==='body-grab'&&variant.style==='back-slam'){
      if(actor.profession==='guardian')return slam>0?(slam>.08?11:5):t<.08?1:t<.18?8:t<.264?15:14;
      if(actor.profession==='paladin')return slam>0?(slam>.08?5:9):t<.08?2:t<.18?3:t<.264?15:6;
      if(actor.profession==='assassin')return slam>0?(slam>.08?9:5):t<.08?2:t<.18?3:t<.264?8:10;
    }
    if(kind==='body-grab'&&variant.style==='overhead-slam'){
      if(actor.profession==='guardian')return slam>0?(slam>.08?3:5):t<.10?1:t<.207?8:15;
      if(actor.profession==='priest')return slam>0?(slam>.08?8:0):t<.10?14:t<.207?2:15;
      if(actor.profession==='paladin')return slam>0?(slam>.08?12:9):t<.10?2:t<.207?3:6;
    }
    if(kind==='body-grab'&&variant.style==='push-wall'){
      if(actor.profession==='guardian')return slam>0?(slam>.08?3:5):t<.096?1:10;
      if(actor.profession==='priest')return slam>0?(slam>.08?3:8):t<.096?14:10;
    }
    if(kind==='steerable-chain'){
      const finish=beat+1===(variant.hits??2);
      if(actor.profession==='guardian')return t<.061?5:t<.147?(beat%2?12:10):finish&&lift?2:1;
      if(actor.profession==='priest')return t<.061?1:t<.147?10:finish&&lift?2:14;
      if(actor.profession==='paladin')return t<.061?7:t<.147?(beat%2?10:11):finish&&lift?3:2;
      if(actor.profession==='assassin'&&finish&&lift&&t>.117)return 3;
    }
    if(kind==='hold-release'){
      if(actor.profession==='assassin')return held?(charge<.49?5:14):release<.1?4:9;
      if(actor.profession==='priest'&&variant.style!=='spin-move')return held?(charge<.54?6:15):release<.1?3:8;
      if(actor.profession==='guardian'&&!variant.distance)return held?(charge<.43?4:5):release<.1?1:7;
    }
    if(kind==='air-plunge-combo'&&actor.profession==='guardian')return actor.z>0?(actor.vz>0?14:15):slam>.09?11:5;
  }
  switch(source){
    case 'guardian_adv_1':
      if(held)return charge<.24?4:charge<.64?7:5;
      return slam>.057?3:slam>0?5:release<.065?1:10;
    case 'guardian_adv_2':
      if(beat===1){
        // A boss converts the grab to an immediate, single guard crush.
        // Only a carried foe is lifted off the second ground contact.
        if(t<.34)return slam>.08?3:5;
        return slam>.095?11:slam>.039?8:5;
      }
      if(slam>0&&t<.279)return 3;
      return t<.06?5:t<.128?1:t<.204?14:t<.28?3:t<.38?15:5;
    case 'guardian_adv_3':
      // Front edge, diagonal brace, running ram, then plant the bottom
      // rim. Never open the guard or recycle an uppercut on the third hit.
      if(t<.05&&!contact)return 5;
      if(lift)return last?(contact?2:8):contact?(beat?1:12):7;
      if(last)return contact?3:11;
      return contact?[1,12,10][beat%3]:[7,4,5][beat%3];
    case 'guardian_adv_4':
      if(s.counterFlash>0)return s.counterFlash>.105?10:s.counterFlash>.043?1:5;
      return t<.085?4:t<.18?7:5;
    case 'priest_adv_1':
      if(!held)return release<.073?14:release<.137?3:8;
      // Contact alternates across the body, not always on the right.
      if(t<.06&&!contact)return 6;
      return beat%2?(contact?5:15):(contact?14:1);
    case 'priest_adv_2':
      if(slam>0)return slam>.108?3:slam>.044?8:7;
      return t<.06?7:t<.129?14:t<.193?11:t<.265?15:t<.35?6:4;
    case 'priest_adv_3':
      if(t<.05&&!contact)return 6;
      if(variant){
        if(last)return lift?(contact?2:11):(contact?3:8);
        return contact?(beat%2?0:14):(beat%2?6:1);
      }
      // The last two six-hit rune intervals are shorter than the normal
      // beat pulse. Start the return early so every strike has a backswing.
      if(contact&&(last||beat<3||s.bodyBeat>.04))return beat%2?8:3;
      if(last)return 0;
      if(beat>=3)return beat%2?6:15;
      return beat===0&&t<.184?2:[15,6,12][beat%3];
    case 'priest_adv_4':
      if(actor.z>0)return t<.102?6:actor.vz>0?12:15;
      return slam>.124?3:slam>.044?8:0;
    case 'assassin_adv_1':
      if(t<.05&&!contact)return 5;
      if(last)return variant?(lift?3:9):15;
      return [0,2,9,7,4,10,2][beat%7];
    case 'assassin_adv_2':
      if(slam>0)return slam>.105?15:slam>.042?6:5;
      return t<.06?12:t<.144?9:t<.224?2:t<.34?14:6;
    case 'assassin_adv_3':
      return t<.055?[12,6,7,14,12][beat]:t<.14?[9,2,10,4,9][beat]:[7,0,6,5,14][beat];
    case 'assassin_adv_4':
      if(actor.z>0)return t<.074?8:t<.16?15:t<.238?14:t<.303?10:4;
      return slam>.11?9:slam>.041?5:6;
    case 'paladin_adv_1':
      if(t<.05&&!contact)return 1;
      if(variant){
        if(last)return lift?(contact?3:8):(contact?5:12);
        return contact?[4,2,10][beat%3]:[9,1,7][beat%3];
      }
      return contact?[4,3,5][beat]:[9,6,12][beat];
    case 'paladin_adv_2':
      if(slam>0)return slam>.11?5:slam>.049?12:9;
      return t<.06?7:t<.144?2:t<.34?11:9;
    case 'paladin_adv_3':
      if(held)return charge<.34?6:charge<.76?14:15;
      return release<.085?5:release<.154?12:9;
    case 'paladin_adv_4':
      if(beat===0)return t<.079?8:t<.166?3:7;
      return t<.074?6:actor.z>18?14:t<.195?5:12;
    case 'elementalist_adv_1':
      if(s.bodyBeat>.05)return 0;
      if(t<.05)return 6;
      return contact?8+beat%3:[2,4,7][beat%3];
    case 'elementalist_adv_2':
      return beat===0?(t<.064?9:t<.153?14:5):(t<.068?2:t<.153?13:7);
    case 'elementalist_adv_3':
      if(held)return charge<.3?6:charge<.74?10:15;
      // Each live ray uses the forward palm registered in professionSocket.
      return s.castFade>.075?1:s.castFade>0?13:6;
    case 'elementalist_adv_4':
      return t<.06?6:t<.151?1:t<.282?9:t<.48?12:7;
  }
}

export function skillVaultFrame(actor:ActorViewState):FrameModel|undefined {
  const job=actor.profession,action=actor.action;
  if(!job||!action||actor.dead||actor.stagger>0||actor.pose==='hurt'||actor.pose==='knockdown')return;
  if(isBodyArt(action.kind)&&!(actor.statuses.shieldAway>0)){
    const cel=weaponCel(actor)??advancedCel(actor);
    if(cel!==undefined)return advancedCells[job][cel];
  }
  if(!(actor.statuses.shieldAway>0)||action.id==='guardian_boomerang'){
    const cel=reserveCel(actor);
    if(cel!==undefined)return advancedCells[job][cel];
  }
  if(actor.pose==='charge'&&!actor.statuses.shieldAway){
    if(job==='elementalist')return cells[job][(actor.charge??0)<.4?6:(actor.charge??0)<.96?10:15];
    if(action.kind==='hold-release'&&job==='priest')return cells[job][[5,14,1,7][Math.floor(action.elapsed*13)%4]];
    return cells[job][scores[job].channel[(actor.charge??0)<.35?0:1]];
  }
  // A short follow-up dash or a held lesson may use an ordinary skill's art.
  // Its timing still belongs to the live action and each confirmed beat.
  if(isBodyArt(action.kind)&&!(actor.statuses.shieldAway>0)){
    const poses=scores[job],frames=cells[job],t=action.elapsed;
    if(job==='elementalist'){
      if(action.kind==='body-flurry'){
        const beat=(actor.statuses.swingIndex??0)%3;
        // The salvo publishes its first release one simulation tick before
        // the generic active phase. Use the same emitting cel as the shot,
        // then open the arm into its element-specific follow-through.
        if(actor.statuses.bodyBeat>.05)return frames[0];
        return frames[t<.05?6:actor.statuses.bodyBeat>0?8+beat:1+beat];
      }
      if(action.kind==='body-grab')return frames[t<.09?6:t<.28?12:t<.38?15:9];
      if(action.kind==='steerable-chain')return frames[t<.15?14:5];
      if(action.kind==='hold-release')return frames[action.phase==='recovery'?6:action.elapsed>=.20&&actor.charge===0?1:13];
    }
    if(action.kind==='body-grab'){
      const [,strike,carry]=poses.chain[0];
      return t<.13?frames[strike]:t<.25?frames[carry]:t<.34?heavy[job].draw:heavy[job].active[0];
    }
    if(action.kind==='air-plunge-combo')return actor.z>0?heavy[job].draw:t<.53?heavy[job].active[0]:heavy[job].settle;
    if(action.kind==='stance-counter')return actor.statuses.counterFlash>0?heavy[job].active[0]:frames[poses.channel[0]];
    if(action.kind==='steerable-chain'){
      const track=poses.chain[(actor.statuses.swingIndex??0)%poses.chain.length];
      return frames[track[t<.11?1:2]];
    }
    if(action.kind==='body-flurry'){
      const beat=actor.statuses.swingIndex??0,track=poses.chain[beat%poses.chain.length];
      return t<.05?frames[track[0]]:frames[track[actor.statuses.bodyBeat>0?1:2]];
    }
    if(action.kind==='hold-release')return action.phase==='recovery'?heavy[job].settle:heavy[job].active[0];
  }
  const source=lessonSource(action.id);
  // A grounded adaptation of a plunge still needs a raised weapon and a
  // planted follow-through when it no longer takes the airborne branch.
  const track=cast.get(source)??commonCasts.get(job+'/'+source)??
    (actor.pose==='heavy'||action.kind==='beam'||source.startsWith(job+'_adv_')?heavy[job]:undefined);
  if(!track||actor.statuses.shieldAway>0&&!track.detached||action.shieldStroke==='fist')return;
  if(action.awakeningTick!==undefined){
    const tick=action.awakeningTick,{beats,durationFrames}=combatBalance.awakening;
    if(tick<beats[0]){
      // Rise behind the shield and cast the weight out from the shoulder.
      // Other paths have a distinct ready stance in the first twelve ticks.
      if(tick<12)return cells[job][scores[job].chain[0][0]];
      if(tick<23)return track.draw;
      const preparation={guardian:7,priest:6,assassin:12,paladin:9,elementalist:13}[job];
      return cells[job][preparation];
    }
    if(tick>=durationFrames-7)return track.settle;
    // Pair a contact cel and a follow-through with each emitted volley,
    // including the final hit while the underlying action clock is frozen.
    let i=0;
    while(i+1<beats.length&&tick>=beats[i+1])i++;
    const until=beats[i+1]??durationFrames;
    return track.active[i*2+(tick-beats[i]>=(until-beats[i])*.5?1:0)];
  }
  if(action.id==='assassin_lotus'&&action.phase==='active'){
    // One distinct contact per physical pulse. The short cuts alternate
    // hands before the last, raised crossing stroke.
    const cut=Math.min(5,Math.max(0,Math.floor((action.elapsed-action.startup)/.105)));
    return cells.assassin[[10,4,0,2,9,14][cut]];
  }
  // Carry the last hand position into the next grip. The low knife passes
  // through a crossed guard, while the returning censer needs time to fall
  // below the wrist before it can swing back. Contact sockets are unchanged.
  if(track.normal){
    const t=action.elapsed-action.startup,after=t-action.active;
    switch(action.id){
      case 'assassin_run_1':
        if(t<-.028)return cells.assassin[6];
        if(after>=.024&&after<.062)return cells.assassin[5];
        break;
      case 'assassin_normal_1':
        if(t<-.025)return cells.assassin[5];
        if(after>=.018&&after<.056)return cells.assassin[4];
        break;
      case 'assassin_normal_2':
        if(t<0&&t>=-.027)return cells.assassin[6];
        if(after>=.022&&after<.056)return cells.assassin[12];
        break;
      case 'assassin_normal_3':
        if(t<0&&t>=-.031)return cells.assassin[0];
        if(after>=.024&&after<.071)return cells.assassin[4];
        break;
      case 'assassin_normal_4':
        if(t<0&&t>=-.03)return cells.assassin[0];
        if(after>=.025&&after<.065)return cells.assassin[7];
        break;
      case 'assassin_normal_5':
        if(t<0&&t>=-.033)return cells.assassin[1];
        if(after>=.026&&after<.077)return cells.assassin[4];
        break;
      case 'priest_normal_1':
        // Continue the weight past the hip before picking up the slack.
        if(after>=.029&&after<.084)return cells.priest[1];
        break;
      case 'priest_normal_2':case 'priest_run_1':
        if(t<0&&t>=-.047)return cells.priest[14];
        if(after>=.028&&after<.085)return cells.priest[5];
        break;
      case 'priest_normal_3':
        if(t<-.075)return cells.priest[4];
        if(after>=.033&&after<.085)return cells.priest[2];
        break;
      case 'priest_normal_4':
        if(t<-.109)return cells.priest[5];
        if(after>=.034&&after<.11)return cells.priest[3];
        break;
    }
    const sinceContact=action.elapsed-action.startup;
    if(action.phase==='startup'&&sinceContact<-.000001){
      // Give the loaded windup the last three simulation frames. Longer
      // finishers have enough time to show the preceding lift as well.
      return track.load&&sinceContact>=-3/60?track.load:track.draw;
    }
    // The first active frame is the authored contact (and cast emitter).
    // The outgoing cel is visible before a light-to-light link can open.
    if(action.phase!=='recovery'){
      const u=sinceContact/Math.max(.001,action.active);
      if(job==='priest'&&action.id==='priest_normal_4'&&u<priestHammerDropContact)return track.load??track.draw;
      if(job==='priest'&&action.id==='priest_normal_4')return u<.73?track.active[0]:track.active[1];
      return u<disciplineFollowFrame?track.active[0]:track.active[1];
    }
    return sinceContact-action.active<.034?track.active[1]:track.settle;
  }
  if(action.phase==='startup')return track.draw;
  const elapsed=action.elapsed-action.startup;
  if(action.phase==='recovery'){
    return elapsed-action.active<Math.min(.048,action.recovery*.3)?track.active[track.active.length-1]:track.settle;
  }
  const beat=Math.floor(Math.max(0,elapsed)*track.active.length/Math.max(.001,action.active));
  return track.active[Math.min(beat,track.active.length-1)];
}
