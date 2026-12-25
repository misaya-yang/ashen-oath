import {yieldHop} from '../ai/companySignal';
import {armyFrame,armyRig,armyWeight,sealFrame} from './nightRig';
import {GroundFootwork,strideWeight,transferWeight} from './stride';
import {strideDrawing} from './strideFrames';
import {foeImpactRead,receivedImpact} from './foeImpactRead';
import {regionalFrame} from './regionalFrames';
import {graphGesture} from './graphGesture';
import {VAULT_AFFIXES} from '../../data/vaultEnemies';
import {lessonSource} from '../../data/lessons';
import {isBodyArt} from '../../data/advancedArts';
import {isSignatureArt} from '../../data/signatureArts';
import {paintActorContact,projectActorShade,shadowPlane} from './stageGrade';
import {actorBodyOpacity,feelOf} from '../feel/impactPresentation';
import {hitFeelRules,type HitFeel} from '../feel/hitFeel';
import Phaser from 'phaser';
import {setChangedDepth} from '../rendering/actorDepth';
import {ActorRim} from '../rendering/actorRim';
import {BodySpring} from './bodySpring';
import {TravelEcho} from './travelEcho';
import {EnemyContactRead} from './enemyContactRead';
import type { ActionView, ActorViewState, CombatEvent, Direction } from '../../shared/types';
import { coversPlayer, type BodySample } from './occlusion';
import { advancedSwordPose,curatedPose,curatedProgressPose,rigSheets,type Point } from './rigSheets';
import { painted, type FrameModel } from './frameModel';
import {isSwordTrimPage,resolveDisplayFrame} from './swordTrim';
import {bindSwordTrimRaster} from './swordTrimRaster';
import { foeClip, foePresentationModel, monsterId, nativeFoe } from './foeRig';
import { flowsIntoSwordLead, sampleSword, swordClip, SWORD_HEIGHT } from './weaponGeometry';
import {SwordAshStepSettlement} from './ashStepSettlement';
import {SwordCinderCommitment} from './cinderCommitment';
import {skyBreakAirBody} from './skyBreakBody';
import {SwordSkyBreakLandingLink} from './skyBreakLandingLink';
import { frostStepLanding, IceMirrorBody, mageClip, MAGE_HEIGHT, samplePaintedMage, sparkChainLinked, type FrostStepLanding } from './mageRig';
import { sampleTownSword } from './townSword';
import {EMPTY_GUARDIAN,VAULT_ACTORS,VAULT_BOSS_POSES,VAULT_ENEMY_ROLES,VAULT_MOVEMENT,emptyGuardianFrame,professionPoseMotion,professionPushOff,vaultFrame} from './vaultArt';
import {paintedFacing,professionContactFrames,professionTurn,skillVaultFrame} from './skillVaultArt';
import {WAVE_ENTER_SECONDS} from '../combat/encounterFlow';

const clamp = (v:number, min=0, max=1) => Math.max(min,Math.min(max,v));
// Lean, follow-through and compression of the six authored ground strokes.
const groundBody:Record<string, readonly [number,number,number]>={
  // Heel load, forward transfer, and compression. The same action
  // clock holds the contact stance for the entire impact stop.
  guardian_normal_1:[-.073,.083,.047],guardian_normal_2:[.051,-.039,.065],
  guardian_normal_3:[.083,-.051,.027],guardian_normal_4:[-.115,.096,.092],
  assassin_normal_1:[-.061,.064,.035],assassin_normal_2:[-.026,.087,.056],
  assassin_normal_3:[.061,-.038,.023],assassin_normal_4:[-.068,.067,.048],
  assassin_normal_5:[.074,-.064,.039],assassin_backstab:[-.08,.073,.067],
  priest_normal_1:[-.093,.084,.052],priest_normal_2:[.072,-.038,.041],
  priest_normal_3:[.093,-.045,.027],priest_normal_4:[-.131,.101,.084],
  assassin_run_1:[-.043,.115,.056],priest_run_1:[-.099,.127,.063],
  paladin_run_1:[-.082,.103,.049],guardian_run_1:[-.065,.119,.077],
  paladin_normal_1:[-.061,.073,.041],paladin_normal_2:[.053,-.044,.034],
  paladin_normal_3:[-.065,.085,.056],paladin_normal_4:[.073,-.061,.034],
  paladin_normal_5:[-.057,.076,.042],paladin_normal_6:[-.082,.124,.081],
  elementalist_normal_1:[-.037,.043,.018],elementalist_normal_2:[.036,-.049,.023],
  elementalist_normal_3:[.042,-.033,.022],elementalist_normal_4:[-.049,.065,.031],
  mage_spark:[-.046,.058,.024],mage_twin:[.042,-.049,.026],mage_orb:[-.081,.079,.048],
  sword_lunge:[-.072,.113,.051],sword_pivot:[.085,-.069,.048],
  ground_1:[-.075,.055,.047],ground_2:[.082,-.067,.045],ground_3:[-.052,.044,.081],
  ground_4:[.094,-.093,.058],ground_5:[-.093,.083,.052],ground_6:[-.134,.102,.085],
};
const lightOutlineOffsets=[[1,1],[-1,-1]] as const;
const awakeningCuts=['ground_2','ground_4','air_2','air_3','sword_heavy'];
const crossingCuts=['ground_1','ground_5','ground_2','air_1','ground_6'];
export function heroClip(a: ActorViewState): string {return a.classId === 'mage' ? mageClip(a) : swordClip(a);}
type XY={x:number;y:number};
export interface RenderCoords {x:number;y:number;z:number}
export interface ActorGeometry{
  bodyHeight?:number;rotation?:number;
  /** Projected floor receiver below an airborne cel; footY remains the painted foot. */
  groundY?:number;
  /** World-space crown of the current sprite after recoil, lean, elevation and scale. */
  head?:XY;
  /** Logical rig identity, not a claim about the GPU texture. */
  texture:string;frame:number;gpuTexture:string;gpuFrame:string;gpuSourceIndex:number;clip:string;footX:number;footY:number;originX:number;originY:number;scale:number;dir:Direction;
  /** Optional final pixel-space contacts for drawing only. Never used to resolve damage. */
  inkSockets?:{hand:XY;tip:XY;emit:XY};
  hand:XY;tip:XY;emit:XY;source:{hand:Point;tip:Point;emit:Point};
}
const playerBodies=new WeakMap<Phaser.Scene,BodySample>();
/** Foreground interactables use their real painted alpha, not their full rectangle. */
export function foregroundImageCoversPlayer(scene:Phaser.Scene,image:Phaser.GameObjects.Image,player:ActorViewState):boolean{
  const hero=playerBodies.get(scene);
  return !!hero&&!player.dead&&image.y>=player.y&&imageCoversBody(image,hero);
}
function imageCoversBody(image:Phaser.GameObjects.Image,body:BodySample,minShare=0):boolean{
  if(!image.frame||image.scaleX<=0)return false;
  const frame=image.frame,w=frame.realWidth,h=frame.realHeight;
  return coversPlayer(body,{atlas:image.texture.key,frame:0,layout:[w,h],originX:image.originX*w,originY:image.originY*h,
    scale:image.scaleX,x:image.x,y:image.y,dir:image.flipX?-1:1,textureFrame:frame},minShare);
}
const poses=new WeakMap<Phaser.Scene,Map<string,ActorGeometry>>();
export const actorGeometry=(scene:Phaser.Scene,id:string|undefined):Readonly<ActorGeometry>|undefined=>id?poses.get(scene)?.get(id):undefined;
export const actorHand=(scene:Phaser.Scene,id:string|undefined)=>{
  const p=actorGeometry(scene,id);
  const at=p?.clip.startsWith('graph:')?p.inkSockets:p;
  return at&&{x:at.hand.x,y:at.hand.y,tipX:at.tip.x,tipY:at.tip.y};
};

// After a terminal event the simulation stays frozen while the drawn fall and last recovery finish.
function terminalPose(source:ActorViewState,age:number):ActorViewState{
  if(age<=0)return source;
  if(source.dead)return {...source,action:null,poseTime:source.poseTime+age};
  const act=source.action;
  if(!act)return {...source,poseTime:source.poseTime+age};
  const elapsed=act.elapsed+age;
  if(elapsed>=act.duration)return {...source,action:null,pose:'idle',poseTime:elapsed-act.duration};
  const phase=elapsed<act.startup?'startup':elapsed<act.startup+act.active?'active':'recovery';
  return {...source,poseTime:source.poseTime+age,action:{...act,elapsed,phase,progress:elapsed/act.duration}};
}

// Interleaving Phaser Shape and Sprite pipelines once per actor forces two
// batch flushes per body. Keep floor contact and meters on the quad path.
const contactTexture='floor:actor-contact';
function contactShadow(scene:Phaser.Scene,x:number,y:number){
  const textures=scene.textures;
  if(textures?.createCanvas&&scene.add.image){
    if(!textures.exists(contactTexture)){
      const plate=textures.createCanvas(contactTexture,112,40);
      if(plate){paintActorContact(plate.getContext());plate.refresh();}
    }
    if(textures.exists(contactTexture))return scene.add.image(x,y,contactTexture).setOrigin(55/112,20/40);
  }
  return scene.add.ellipse(x,y,66,16,0x080b14,.70);
}
type Meter=Phaser.GameObjects.Image|Phaser.GameObjects.Rectangle;
function meter(scene:Phaser.Scene,w:number,h:number,tint:number,alpha=1):Meter{
  if(scene.add.image&&scene.textures?.exists?.('__WHITE')){
    return scene.add.image(0,0,'__WHITE').setDisplaySize(w,h).setTint(tint).setAlpha(alpha).setVisible(false);
  }
  return scene.add.rectangle(0,0,w,h,tint,alpha).setVisible(false);
}

/** A scene owns one visible body per actor. The fixed simulation selects the texture and frame directly. */
export class ActorView{
  readonly sprite:Phaser.GameObjects.Sprite;
  private readonly rim?:ActorRim;
  private readonly enemyContact?:EnemyContactRead;
  readonly hand={x:0,y:0,tipX:0,tipY:0};
  private readonly shadow:Phaser.GameObjects.Ellipse|Phaser.GameObjects.Image;
  private readonly health?:Phaser.GameObjects.Graphics;
  private readonly hpBg?:Meter;
  private readonly hpTrail?:Meter;
  private readonly hpFill?:Meter;
  private readonly poiseFill?:Meter;
  private displayedHp=1;
  private lastTintKey=-2;
  private readonly body:BodySample={atlas:'',frame:0,layout:[],originX:0,originY:0,scale:1,x:0,y:0,dir:1};
  private readonly uid:string;
  private stride=0;
  private runPhase=0;
  private runDirectionX=0;
  private runDirectionY=0;
  private runBlend=0;
  private readonly footwork?:GroundFootwork;
  private paintedTilt=0;
  private paintedFlex=1;
  private previousX:number;
  private previousY:number;
  private hit?:{age:number;dir:number;feel:HitFeel;body?:boolean;reel?:boolean;read:ReturnType<typeof receivedImpact>};
  private playerRecoil=0;
  private playerRecoilHeavy=false;
  private recoilMove='';
  private recoilTime=0;
  private tucked=false;
  private visualClock=0;
  private outline?:Phaser.GameObjects.Sprite[];
  private readonly travelEcho?:TravelEcho;
  private readonly bodySpring=new BodySpring();
  obscuresHero=false;
  deeplyObscuresHero=false;
  private clip='';
  private mageLanding?:FrostStepLanding;
  private mageSparkLinked=false;
  private readonly iceMirrorBody=new IceMirrorBody();
  private swordAction:ActionView|null=null;
  private linkedSwordLead=false;
  private readonly swordSettlement=new SwordAshStepSettlement();
  private readonly cinderCommitment=new SwordCinderCommitment();
  private readonly skyLandingLink=new SwordSkyBreakLandingLink();
  private spriteRotation=0;
  private affixLabel?:Phaser.GameObjects.Text;

  constructor(private readonly scene:Phaser.Scene,state:ActorViewState){
    this.uid=state.uid;this.previousX=state.x;this.previousY=state.y;
    if(state.team==='player')this.footwork=new GroundFootwork(state.dir);
    const role=state.team==='player'?(state.classId==='mage'?'mage':'hero_sword'):nativeFoe(state);
    const illustrated=this.illustratedFrame(state,0);
    const key=illustrated?.key??(role?rigSheets[role].idle.key:'motion:'+monsterId(state));
    const frame=resolveDisplayFrame(scene,key,illustrated?.frame??0);
    this.sprite=scene.add.sprite(state.x,state.y-state.z,frame.key,frame.frame).setName('actor:'+state.uid);
    if(state.team==='enemy')this.enemyContact=new EnemyContactRead();
    if((state.team==='player'||state.boss)&&typeof scene.add.image==='function')this.travelEcho=new TravelEcho(scene,state,this.sprite);
    if(state.team==='player'||state.boss||state.elite||state.tier==='elite')this.rim=new ActorRim(scene,this.sprite,state);
    this.shadow=contactShadow(scene,state.x,state.y).setName('shadow:'+state.uid).setDepth(shadowPlane);
    if(state.team==='enemy'&&!state.boss){
      if(typeof scene.add?.rectangle==='function'){
        const w=state.elite?68:48;
        this.hpBg=meter(scene,w+4,8,0x090b12,.92);
        this.hpTrail=meter(scene,w,5,0xfef3c7,.92).setOrigin(0,.5);
        this.hpFill=meter(scene,w,5,state.elite?0xf43f5e:0xe11d48).setOrigin(0,.5);
        if(state.affixes?.length){
          const sign=state.forgeOrder==='first'?'◆ 先斩 · ':state.forgeOrder==='last'?'◇ 末斩 · ':'';
          const affixes=sign+state.affixes.map(key=>VAULT_AFFIXES[key].name).join(' · ');
          this.affixLabel=scene.add.text(state.x,state.y-133,affixes,{
            fontFamily:'AshenSerif, serif',fontSize:'12px',color:'#facc86',stroke:'#181414',strokeThickness:4
          }).setOrigin(.5,1).setVisible(false);
        }
        if(state.elite||state.maxPoise>=45){
          this.poiseFill=meter(scene,w,3,0xf59e0b).setOrigin(0,.5);
        }
      }else{
        this.health=scene.add.graphics();
      }
    }
    if(!poses.has(scene))poses.set(scene,new Map());
    this.sync(state,0);
  }
  private illustratedFrame(actor:ActorViewState,phase:number):FrameModel|undefined{
    const textures=this.scene.textures;
    if(actor.team==='enemy'){
      const key=armyRig(actor.definitionId,actor.visualId);
      if(key&&textures?.exists(key))return armyFrame(actor,key,phase);
    }
    if(actor.visualId==='votive'){
      const seal=textures.exists('prop:night-seals')&&sealFrame(actor.name);
      if(seal)return seal;
      const {width:w,height:h}=textures.getFrame('prop:vault-votive');
      const center:[number,number]=[w/2,h/2];
      return {key:'prop:vault-votive',frame:0,layout:[w,h],origin:[w/2,h],scale:66/h,facing:1,hand:center,tip:center,emit:center};
    }
    const skill=skillVaultFrame(actor);
    if(skill&&textures?.exists(skill.key))return skill;
    const empty=emptyGuardianFrame(actor,phase);
    if(empty){
      if(textures?.exists(empty.key))return empty;
      // The exact no-shield idle cel is shared by both shield-away packs.
      if(textures?.exists(EMPTY_GUARDIAN))return emptyGuardianFrame({...actor,pose:'idle',action:null},phase);
    }
    // The regional sheets also ship on story routes without the Vault atlas.
    if(actor.team==='enemy'&&actor.visualId?.startsWith('actor:')&&textures?.exists(actor.visualId)){
      const regional=regionalFrame(actor,phase);
      if(regional)return regional;
    }
    if(textures?.exists(VAULT_ACTORS)){
      return vaultFrame(actor,phase,textures.exists(VAULT_MOVEMENT),textures.exists(VAULT_ENEMY_ROLES),actor.boss&&textures.exists(VAULT_BOSS_POSES));
    }
  }
  sync(source:ActorViewState,dt:number,player?:ActorViewState,presentationAge=0,hookProgress?:number,events?:readonly CombatEvent[],interp?:RenderCoords):void {
    const state=terminalPose(source,presentationAge);
    // Keep the feet planted on the compressed landing cel during a held
    // recovery. Waking via Shift must not replay the prone get-up frames.
    const tuck=state.team==='player'&&!state.dead&&state.statuses.rebound>0;
    const rising=this.tucked&&state.pose==='rise'&&!state.dead;
    this.tucked=tuck||rising;
    // Input may still say "run" at a wall. A halted stride can otherwise
    // freeze on a flight cel indefinitely. Compare simulation positions,
    // since a second socket pass can have zero renderer travel mid-stride.
    const blocked=state.team==='player'&&state.pose==='run'&&!state.action&&state.z<=.5&&
      state.x===state.previous.x&&state.y===state.previous.y;
    const a=this.tucked?{...state,pose:'land' as const,poseTime:tuck?.04:.04+state.poseTime,action:null}:
      blocked?{...state,pose:'idle' as const}:state;
    const safeDt=Math.max(0,Math.min(.05,dt));
    this.visualClock+=safeDt;
    for(const e of events??[]){
      if(e.targetId===a.uid)this.enemyContact?.strike(e);
      if(e.type!=='hit'||e.data?.secondary===true&&e.data.awakeningBeat===undefined)continue;
      if(e.targetId===a.uid){
        const feel=feelOf(e);
        // Keep the body readable on a shield, chain head or short trained weapon
        // impact; the local contact flash owns the color, not a flat white fill.
        const body=e.data?.bodyArt===true||e.data?.rush===true||e.data?.awakeningBeat!==undefined||!!e.shieldStroke||e.actorId==='player'&&!!e.moveId&&!!professionContactFrames(e.moveId);
        if(feel)this.hit={age:0,dir:e.dir??1,feel,body,reel:e.moveId==='priest_normal_2',read:receivedImpact(feel,e.data?.impact,e.data?.earnedBreak===true)};
      }
      if(a.team==='player'&&e.actorId===a.uid){
        const directMelee=e.bladeSweep||(e.shieldStroke&&e.shieldStroke!=='fist')||e.data?.bodyArt===true||
          (a.classId!=='mage'&&!['reed_wave','returning_wave','shore_break','swallow_blades','needle_rain','ember_hook','ember_lance','paladin_flame','assassin_fan','guardian_boomerang','priest_hook','counter'].includes(lessonSource(e.moveId??'')));
        if(directMelee){
          this.playerRecoil=e.heavy||e.data?.link||e.data?.crit||e.data?.earnedBreak?0.105:0.082;
          this.playerRecoilHeavy=!!(e.heavy||e.data?.link||e.data?.crit||e.data?.earnedBreak);
          this.recoilMove=a.action?.id??'';
          this.recoilTime=a.action?.elapsed??0;
        }
      }
    }
    const impact=this.hit,impactAge=impact?.age??Infinity;
    const contact=!!impact&&impactAge<3/60;
    if(impact)impact.age+=safeDt;
    if(impact&&impact.age>.18)this.hit=undefined;
    if(this.playerRecoil>0){
      // Keep the striking shoulder and weapon together through hitstop.
      // Discard the previous shoulder impulse when a new attack takes over.
      const live=a.action;
      if(live&&this.recoilMove){
        if(live.id!==this.recoilMove||live.elapsed<this.recoilTime)this.playerRecoil=0;
        else this.playerRecoil=Math.max(0,this.playerRecoil-(live.elapsed-this.recoilTime));
        this.recoilTime=live.elapsed;
      }else this.playerRecoil=Math.max(0,this.playerRecoil-safeDt);
    }

    // An escaped soldier has left the fight already; its presentation runs
    // a brief retreat rather than displaying a defeated corpse or loot.
    const flee=a.statuses.fled?Math.min(.38,a.poseTime):0;
    const rx=(interp?interp.x:a.x)+a.dir*flee*208;
    const ry=interp?interp.y:a.y;
    const rz=interp?interp.z:a.z;
    const dx=rx-this.previousX,dy=ry-this.previousY;
    const step=Math.hypot(dx,dy*1.5);
    const depth=1000+ry;
    const motion=a.profession?professionPoseMotion[a.profession]:undefined;
    const hasMovement=this.scene.textures?.exists(VAULT_MOVEMENT)??false;
    const trackStride=motion?hasMovement:a.team==='player'&&a.classId==='mage';
    const running=trackStride&&a.pose==='run'&&!a.action&&step<=180;
    if(safeDt>0){
      // A zero-dt sync publishes contact sockets before VFX. Only the
      // visible pass consumes distance or combat events drop running steps.
      this.previousX=rx;this.previousY=ry;
      if(step<=180)this.stride+=step/(a.boss?110:a.team==='player'?102:86);
      if(running&&step>.01){
        const nextX=dx/step,nextY=dy/step;
        const reversing=nextX*this.runDirectionX+nextY*this.runDirectionY*2.25<-.2;
        if(reversing){
          this.runPhase=.25;
          this.runBlend=0;
        }
        this.runPhase=(this.runPhase+step/(motion?.cyclePx??102))%1;
        this.runDirectionX=nextX;
        this.runDirectionY=nextY;
      }
      if(trackStride){
        this.runBlend+=((running&&step>.01?1:0)-this.runBlend)*(1-Math.exp(-safeDt/.055));
        if(step>180){this.runPhase=.25;this.runBlend=0;}
      }
    }
    const x=rx,y=ry-rz;
    let m:FrameModel,bladeLock:FrameModel|undefined,pitch=0;
    const visual=a.statuses.fled?{...a,dead:false,pose:'run' as const,action:null}:a;
    const illustrated=this.illustratedFrame(visual,motion&&hasMovement?this.runPhase:this.stride);
    const authoredAction=!!a.action&&illustrated?.key.startsWith('actor:');
    if(illustrated){
      m=illustrated;
      this.clip=a.boss&&a.action?.graphPose?foeClip(a,monsterId(a)):'vault:'+(authoredAction?a.action!.id:visual.pose);
    }else if(a.team==='player'){
      // This is the actual live town scene, never the battle, practice or
      // preview. No body shift is inferred from pressing into a room edge.
      const town=this.scene.sys?.settings?.key==='Town'?sampleTownSword(a,this.stride,step>.10&&step<=180):undefined;
      this.clip=town?.clip??heroClip(a);
      const sword=a.classId==='swordsman'&&!a.dead?a.action:null,before=this.swordAction;
      if(!sword||before?.id!==sword.id||sword.elapsed<before.elapsed-1e-6)
        this.linkedSwordLead=a.z<=.5&&flowsIntoSwordLead(before,sword);
      this.swordAction=sword;
      if(a.classId==='mage'){
        if(this.clip!=='frost-step'||a.action?.phase==='startup')this.mageLanding=undefined;
        else if(events?.length)this.mageLanding=frostStepLanding(events,this.uid)??this.mageLanding;
        if(this.clip!=='chain'||a.action?.id!=='spark_chain'||a.action.phase==='startup')this.mageSparkLinked=false;
        else if(events?.length)this.mageSparkLinked=sparkChainLinked(events,this.uid)??this.mageSparkLinked;
        m=painted(samplePaintedMage(a,this.clip,this.stride,this.mageLanding,this.mageSparkLinked,
          this.iceMirrorBody.sample(a,events)),MAGE_HEIGHT);
      }else{
        const landing=presentationAge<=0?this.skyLandingLink.sample(source,events):undefined;
        const handoff=presentationAge<=0?(this.swordSettlement.sample(source)??this.cinderCommitment.sample(source)):undefined;
        const tick=a.action?.awakeningTick;
        const index=tick===undefined?-1:tick<36?0:tick<47?1:tick<58?2:tick<68?3:4;
        const v3=tick!==undefined&&tick>=18?curatedProgressPose('hero_sword',(sword?.id.endsWith('_ult2')?crossingCuts:awakeningCuts)[index],
          clamp(.48+(tick-[30,41,52,63,72][index])/(index===4?23:11)),a.z>0):
          (a.dead||a.pose==='knockdown')&&a.poseTime>=.28?
          curatedProgressPose('hero_sword','knockdown',(a.poseTime-.28)/.18,a.z>0):
          a.pose==='hurt'?curatedProgressPose('hero_sword',a.statuses.heavyRecoil>0?'hurt_high':'hurt_low',a.poseTime/.24,a.z>0):
          a.action?.id==='sword_charge'?curatedProgressPose('hero_sword','sword_charge',a.action.elapsed/1.10,a.z>0):
          a.action&&a.stagger<=0?advancedSwordPose(a)??curatedPose('hero_sword',a.action,a.z>0):undefined;
        const selected=v3&&this.scene.textures.exists(v3.sheet.key)?v3:undefined;
        m=handoff??landing??painted(town?.pose??selected??sampleSword(a,this.stride,hookProgress,this.linkedSwordLead),SWORD_HEIGHT);
        if(selected&&!town&&!handoff&&!landing)this.clip='v3_'+selected.sheet.id;
        const fit=presentationAge<=0?skyBreakAirBody(source,m):undefined;
        if(fit){m=fit.model;pitch=fit.pitch;bladeLock=fit.lock;}
      }
    }else{
      this.clip=foeClip(visual,nativeFoe(visual)??monsterId(visual));
      const v3=a.visualId!=='rootwarden'||a.dead?undefined:
        a.statuses.bossTransition>0?curatedProgressPose('rootwarden','phase_roar',1-a.statuses.bossTransition/1.5):
        a.statuses.bossCollapse>0?curatedProgressPose('rootwarden','break',a.poseTime/.45):
        // The painted charge recovery is a one-knee impact. Reserve it for a
        // real wall; after a free run Herl pulls back through the stride cels.
        a.action?.id==='armor_charge'&&a.action.phase==='recovery'&&a.pose==='recover'?
          curatedProgressPose('rootwarden','armor_charge',.68*(1-Math.min(1,a.poseTime/.32))):
        a.pose==='hurt'?curatedProgressPose('rootwarden','hurt',a.poseTime/.28):
        a.action&&a.stagger<=0?curatedPose('rootwarden',a.action):undefined;
      const original=foePresentationModel(visual,this.clip,flee?flee*3.5:this.stride);
      if(v3&&this.scene.textures.exists(v3.sheet.key)){
        this.clip='v3_'+v3.sheet.id;m=painted(v3,original.layout[4]*original.scale);
      }else m=original;
    }
    const art=a.action&&a.team==='player'?lessonSource(a.action.id):undefined;
    const stroke=art&&!a.dead&&a.z<=.5&&a.action?.shieldStroke!=='fist'?groundBody[art]:undefined;
    const foot=this.footwork?.sample(a,!!stroke&&art!=='assassin_backstab');
    const turning=a.team==='player'&&!a.action&&a.pose==='turn'&&!a.dead&&a.z<=.5;
    const stepArt=trackStride?strideDrawing(a,this.runPhase,foot,!!stroke):undefined;
    if(stepArt&&this.scene.textures?.exists(stepArt.key)){
      m=stepArt;
      // A real follow-through already advanced this foot. Resume the run
      // from that leg instead of replaying the pre-attack airborne pose.
      if(safeDt>0&&foot?.step==='step')this.runPhase=foot.t<.38?.25:foot.t<.79?.375:.5;
    }else if(foot){
      const brace=foot.step==='brace';
      if(a.profession){
        const cel=brace?professionTurn(a.profession):professionPushOff(a.profession,foot.t>.65);
        if(this.scene.textures?.exists(cel.key))m=cel;
      }else{
        const mage=a.classId==='mage';
        const sheet=rigSheets[mage?'mage':'hero_sword'].turn;
        const index=brace?1:mage?2:foot.t>.65?3:2;
        m=painted({sheet,index,physicalZ:false},mage?MAGE_HEIGHT:SWORD_HEIGHT);
      }
    }else if(turning&&a.profession&&!(a.statuses.shieldAway>0)&&a.poseTime<.047){
      const cel=professionTurn(a.profession);
      if(this.scene.textures?.exists(cel.key))m=cel;
    }
    const dir=foot?.dir??paintedFacing(a),mirror=dir*m.facing<0,sign=mirror?-1:1;
    const [w,h]=m.layout,[ax,ay]=m.origin,k=m.scale;
    const display=resolveDisplayFrame(this.scene,m.key,m.frame);
    if(this.sprite.texture.key!==display.key)this.sprite.setTexture(display.key,display.frame);
    else if(String(this.sprite.frame.name)!==String(display.frame))this.sprite.setFrame(display.frame);
    if(a.team==='player'&&a.classId==='swordsman')bindSwordTrimRaster(this.sprite,isSwordTrimPage(display.key));
    this.sprite.setOrigin(mirror?1-ax/w:ax/w,ay/h).setFlipX(mirror);
    setChangedDepth(this.sprite,depth);
    // Compose the final pose before assigning scale, position or rotation.
    // The socket projection below uses the authored transform, not the sprite.
    const rotation=pitch?pitch*sign:0;
    const cs=rotation?Math.cos(rotation):1,sn=rotation?Math.sin(rotation):0;
    const map=(p:Point):XY=>{
      const lx=sign*(p[0]-ax)*k,ly=(p[1]-ay)*k;
      return rotation?{x:x+lx*cs-ly*sn,y:y+lx*sn+ly*cs}:{x:x+lx,y:y+ly};
    };
    // The fitted pixels project to these exact two authored sockets. Keep
    // their original evaluation order for active effects/collision readers.
    const steel=(p:Point):XY=>({x:x+sign*(p[0]-bladeLock!.origin[0])*bladeLock!.scale,
      y:y+(p[1]-bladeLock!.origin[1])*bladeLock!.scale});
    const hand=bladeLock?steel(bladeLock.hand):map(m.hand),tip=bladeLock?steel(bladeLock.tip):map(m.tip),emit=map(m.emit);
    this.hand.x=hand.x;this.hand.y=hand.y;this.hand.tipX=tip.x;this.hand.tipY=tip.y;
    Object.assign(this.body,{atlas:m.key,frame:m.frame,layout:m.layout,originX:ax,originY:ay,scale:k,x,y,dir:sign,depth,textureFrame:this.sprite.frame});
    this.obscuresHero=false;
    this.deeplyObscuresHero=false;
    if(a.team==='player')playerBodies.set(this.scene,this.body);
    else if(player&&!player.dead&&!a.dead){
      const hero=playerBodies.get(this.scene),covered=!!hero&&depth>=(hero.depth??1000+player.y)&&coversPlayer(hero,this.body,.08);
      // A live opponent must keep its material during recovery and pursuit as well.
      // When it actually conceals us, draw the hero's existing silhouette, not a ghost enemy.
      this.obscuresHero=covered;
      this.deeplyObscuresHero=covered&&a.boss&&coversPlayer(hero!,this.body,.28);
    }
    const entry=a.dead?1:clamp(1-(a.statuses.entering||0)/WAVE_ENTER_SECONDS);
    this.sprite.setAlpha(a.statuses.fled?Math.max(0,1-flee/.38):actorBodyOpacity(a,entry,!!illustrated&&a.statuses.stealth>0));
    const weak=this.scene.registry.get('ash:reducedFlash')===true;
    let sx=1,sy=1,turn=0,jiggle=0,jiggleY=0;
    if(stroke&&a.action){
      const act=a.action;
      const weight=transferWeight(act.elapsed,act.startup,act.active,act.recovery,stroke,art==='priest_normal_4',
        !a.profession&&a.classId==='swordsman');
      // On a staff release the painted emitter must meet the physical
      // projectile. Kick the shoulder back only after it has left the hand.
      const staff=a.classId==='mage';
      const amount=staff?clamp((Math.abs(act.elapsed-act.startup)-1/60)*35):1;
      turn=weight.turn*act.dir*amount;
      sx+=weight.press*.76*amount;sy-=weight.press*amount;
      const drive=staff?0:art?.endsWith('_run_1')||a.profession==='assassin'?3:2;
      jiggle+=weight.reach*act.dir*drive*amount;
    }
    const armyPaint=illustrated?.key.startsWith('actor:night-')||illustrated?.key.startsWith('actor:officer-')||
      illustrated?.key.startsWith('actor:cross-');
    if(armyPaint){
      const weight=armyWeight(a,m.key,this.stride,this.visualClock);
      turn=weight.turn*dir;jiggleY=-weight.lift;sy=1-weight.press;sx=1+weight.press*.54;
    }else if(illustrated){
      if(a.dead){
        turn=dir*Math.min(1,a.poseTime/.27)*(motion?.28:1.31);
        sy=.79;
      }else if(!motion&&(a.statuses.bossCollapse>0||a.pose==='knockdown')){
        turn=(a.boss?.07:.33)*dir;sy=a.boss?1:.72;sx=1.08;
      }else if(!authoredAction&&a.action?.phase==='startup'){
        const draw=clamp(a.action.elapsed/Math.max(a.action.startup,.01));
        turn=-dir*draw*(motion?motion.draw*.42:.143);
        sy=motion?1.006:1.035;
      }else if(!authoredAction&&a.action?.phase==='active'&&!(a.team==='enemy'&&a.enemyRole==='ranged'&&a.action.kind==='bolt')){
        // A drawn crossbow shows its firing cel already. Don't rotate/squash
        // that cel like a melee swing after its physical projectile detaches.
        const act=a.action,t=clamp((act.elapsed-act.startup)/Math.max(.01,act.active));
        turn=(motion?motion.strike*.48*(1-.45*t):.15)*dir;
        sy=motion?1+(motion.height-1)*.5:.94;sx=1+(1-sy)*.68;
      }else if(a.pose==='run'){
        if(motion&&a.profession){
          const step=strideWeight(a.profession,this.runPhase,this.runBlend);
          turn=step.lean*dir;sy=1-step.compression;jiggleY=-step.rise;
        }else{
          const footfall=Math.sin(this.stride*Math.PI*2);
          turn=(.07+footfall*.022)*dir;
          jiggleY=-2.8*Math.abs(footfall);sy=1-Math.abs(footfall)*.032;
        }
      }else if(motion&&a.pose==='hurt'){
        turn=-.035*dir;
      }else if(motion&&a.pose==='dodge'){
        turn=.035*dir;
      }else if(motion&&(a.pose==='jump'||a.pose==='air')){
        turn=clamp(a.vz/450,-1,1)*-.075*dir;
      }else if(!a.action&&a.pose==='idle'){
        sy=1+Math.sin(this.visualClock*3.8)*(motion?.006:.015);
      }
    }
    if(authoredAction){
      // A planted cel already contains its weight shift. Reapplying the
      // locomotion spring would move the shield or staff during hit-stop.
      this.paintedTilt=0;
      this.paintedFlex=1;
    }else if(motion&&illustrated){
      const response=1-Math.exp(-safeDt/.041);
      this.paintedTilt+=(turn-this.paintedTilt)*response;
      this.paintedFlex+=(sy-this.paintedFlex)*response;
      turn=this.paintedTilt;
      sy=this.paintedFlex;
      sx=1+(1-sy)*.5;
    }
    if(foot||turning){
      const t=foot?.t??clamp(a.poseTime/.095);
      // Brake over a bent knee, then pass the hips beyond the support
      // boot. The original step length is entirely simulation-driven.
      const load=Math.sin(Math.PI*t),mass=a.profession==='guardian'||a.profession==='priest'?1.24:1;
      const unwind=foot?.step==='brace'?1-t:0;
      turn=dir*(.048*load-.04*unwind);
      sx=1+mass*(.024*load-.047*unwind);
      sy=1-mass*(.038*load+.025*unwind);
      jiggle=-dir*mass*(1.8*load+2*unwind);
    }
    if(a.team==='player'&&!a.dead){
      if(this.playerRecoil>0){
        const heavy=this.playerRecoilHeavy;
        const r=clamp(this.playerRecoil/(heavy?0.105:0.082));
        sx*=1+r*(heavy?0.105:motion?0.064:0.078);
        sy*=1-r*(heavy?0.092:motion?0.056:0.068);
        jiggle+=dir*r*(heavy?7.2:3.8);
      }
      if(!motion&&(a.action?.id==='dodge'||a.action?.id==='ashen_step'||a.action?.id==='sword_lunge')){
        turn+=.14*dir;
      }
    }
    if(!illustrated&&a.team==='enemy'&&!a.dead&&!a.boss&&!a.action?.graphPose){
      if(a.statuses.bossCollapse>0||a.statuses.breakGuard>0)turn=.16*dir;
      else if(a.pose==='hurt')turn=-.12*dir;
      else if(a.action?.phase==='startup')turn=-.10*dir;
      else if(a.action?.phase==='active')turn=.12*dir;
    }
    if(this.tucked){
      const bend=tuck?1:clamp(1-state.poseTime/.14);
      sy*=1-.22*bend;sx*=1+.04*bend;turn+=.08*dir*bend;
    }
    const beat=!armyPaint&&!a.dead&&this.clip.startsWith('graph:')&&graphGesture(a.action);
    if(beat){
      turn=beat.tilt;sy=beat.height;sx=1+(1-sy)*.48;
    }else if(a.statuses.bossTransition>0){
      const wave=Math.sin(a.poseTime*13)*.015;
      sx=1+wave;sy=1-wave+.035;
    }
    if(impact&&!a.dead){
      if(a.team==='enemy'){
        const mass=a.boss?.45:a.elite||a.tier==='elite'?.71:1;
        const push=foeImpactRead(impact.read,impactAge,mass,impact.dir);
        // Rapid alternating hitstop vibration makes frozen contacts read like solid impact instead of lag.
        const stopSpan=Math.max(.065,impact.feel.stopFrames/60+.045);
        const buzzDecay=Math.max(0,1-impactAge/stopSpan);
        const buzzAmp=impact.feel.targetShakePx*(impact.read==='break'?1.28:impact.read==='heavy'?1.18:1.05)*mass*buzzDecay;
        const buzz=buzzAmp>0.25?buzzAmp*Math.sin(this.visualClock*260):0;
        jiggle=push.x+buzz;
        jiggleY=push.y+(buzzAmp>=4.5?Math.cos(this.visualClock*310)*buzzAmp*.26:0);
        // Contact has one explicit six-degree punch. Retain shield bracing and the original
        // mass-dependent compression/vibration without accidentally adding two more tilts.
        sx*=push.scaleX;sy*=push.scaleY;if(impact.read==='guard')turn+=push.roll;
      }else{
        const amount=impact.feel.targetShakePx,decay=Math.max(0,1-impactAge/.145);
        jiggle=amount*impact.dir*Math.sin(this.visualClock*165)*decay;
        if(amount>=8)jiggleY=Math.cos(this.visualClock*195)*2.4*decay;
      }
    }
    if(a.team==='enemy'&&!a.dead&&!a.boss&&a.z>14&&(a.pose==='hurt'||a.pose==='knockdown'||a.stagger>0)){
      const jugDir=impact?.dir??-dir;
      const vzTilt=clamp(a.vz/520,-1,1);
      turn+=jugDir*(.18+.16*vzTilt);
    }
    if(beat){jiggle+=beat.x;jiggleY+=beat.y;}
    if(a.team==='player'&&a.action){
      const k=a.action.kind;
      const tick=a.action.awakeningTick;
      if(tick!==undefined){
        // The drawn preparation precedes the hit. Contact and recovery use
        // the same fixed-step clock as the weapon, including its hit-stop.
        const next=tick<=30?30:tick<=41?41:tick<=52?52:tick<=63?63:72;
        const load=clamp((tick-9)/8)*clamp((26-tick)/7);
        const brace=clamp((tick-next+6)/6)*clamp((77-tick)/5);
        const lean=a.profession==='guardian'?.145:a.profession==='priest'?.122:
          a.profession==='assassin'?.184:a.classId==='mage'?-.064:.093;
        turn+=dir*(brace*lean-load*.119);
        if(a.profession==='guardian'||a.profession==='priest'){
          sy*=1-.058*load-.047*brace;
          sx*=1+.039*load+.053*brace;
        }else if(a.profession==='assassin'){
          sy*=1-.086*brace;sx*=1+.074*brace;
        }
      }
      const signature=isSignatureArt(a.action.id);
      const braced=a.profession==='guardian'&&isBodyArt(k);
      const hammerDrop=art==='priest_adv_3'&&a.action.id===art;
      if(signature){
        const t=a.action.elapsed,step=a.statuses.signatureStep||0;
        const pulse=clamp((a.statuses.bodyBeat||0)/.096);
        const press=clamp((a.statuses.bodySlam||0)/.15);
        const draw=clamp(t/.11)*(1-clamp((t-.15)/.12));
        switch(a.profession??a.classId){
          case 'swordsman':
            turn+=dir*((step?.066:-.072)*draw+.073*pulse);
            sy*=1-.057*draw-.041*pulse;
            break;
          case 'guardian':
            // The shield flies home on its own trajectory. The empty arm
            // opens to catch it before the planted shoulder goes through.
            turn+=dir*(a.statuses.shieldAway>0?-.065:.049*draw+.082*press);
            sy*=1-.063*draw-.054*press;sx*=1+.048*press;
            break;
          case 'paladin':
            turn+=dir*(step?-.082*Math.sin(Math.PI*clamp(t/.34))+.108*press:.058*draw-.11*pulse);
            sy*=1-.088*press;
            break;
          case 'assassin':
            turn+=dir*(step?-.073:.078)*pulse;
            sy*=1-.086*draw;sx*=1+.044*pulse;
            break;
          case 'priest':
            turn+=dir*(a.statuses.swingIndex===1?-.119:.088)*pulse;
            sy*=1-.07*press;sx*=1+.052*press;
            break;
          // The staff and the palm are also the actual flight origin.
          // Settle the pre-cast lean before the first release sample.
          case 'mage':case 'elementalist':
            if(t<.13&&!pulse)turn-=dir*.064*Math.sin(Math.PI*t/.13);
            break;
        }
      }else if(braced){
        // Roll the weight through the heel. The shield stays in front,
        // even on the backswing between two consecutive rams.
        const loading=a.pose==='charge'||a.pose==='guard';
        const brace=loading?clamp(a.action.elapsed/.24):0;
        const push=clamp(Math.max((a.statuses.bodyBeat||0)/.075,(a.statuses.counterFlash||0)/.18));
        const strike=clamp((a.statuses.bodySlam||0)/.15);
        const drive=art==='guardian_adv_3'?.055:art==='guardian_adv_1'&&!loading?.098:0;
        const lift=k==='body-grab'&&a.action.elapsed>.107&&strike===0?-.053:0;
        sy*=1-.046*brace-.048*push-.062*strike;
        sx*=1+.019*brace+.043*push+.044*strike;
        turn+=dir*(drive+lift+.037*brace+.064*push+.062*strike);
      }else if(hammerDrop){
        const press=clamp((a.statuses.bodyBeat||0)/.075);
        const lift=clamp((a.poseTime-.049)/.064);
        turn+=dir*(.086*press-.082*lift);
        sy*=1-.071*press+.014*lift;sx*=1+.047*press;
      }else if(k==='dash'&&(art==='guardian_ram'||art==='priest_shoulder')){
        const push=a.action.phase==='startup'?-Math.sin(Math.PI*a.action.elapsed/a.action.startup):a.action.phase==='active'?1:.23;
        turn+=dir*push*.19;sy*=1-Math.abs(push)*.07;sx*=1+Math.abs(push)*.045;
      }else if(art==='priest_quake'||art==='guardian_fault'){
        const wind=a.action.phase==='startup';
        turn+=dir*(wind?-.14:.14);sy*=wind?1.035:.91;
      }else if(a.classId==='mage'&&k==='charge'){
        const q=a.charge??0;
        jiggleY-=q*(5+Math.sin(a.action.elapsed*8)*2);
        turn-=dir*q*.065;
      }else if(a.classId==='mage'&&k==='body-grab'){
        jiggleY-=4*Math.sin(Math.PI*a.action.progress);
        turn-=dir*.045*Math.sin(Math.PI*2*a.action.progress);
      }else if(a.classId==='mage'&&k==='body-flurry'){
        turn+=a.action.style==='element-lanes'?dir*(a.statuses.bodyBeat||0)*-.4:dir*(a.statuses.bodyBeat||0)*.8;
      }else if(a.classId==='mage'&&k==='hold-release'&&a.statuses.castFade>0){
        const pulse=a.statuses.castFade/(a.action.style==='rail-sweep'?.15:.22);
        jiggle-=dir*pulse*3;turn-=dir*pulse*.047;
      }else if(k==='hold-release'&&(a.charge??0)>0){
        sx*=1.08;sy*=.90;turn+=dir*(a.statuses.bodyBeat>0?.16:-.09);
      }else if(k==='steerable-chain')turn+=dir*.21*(1-a.action.progress);
      else if(k==='body-grab')turn+=dir*.19*Math.cos(a.action.elapsed*16);
      else if(k==='air-plunge-combo'&&a.z>0)turn+=dir*(a.vz>0?-.18:.25);
      else if(a.statuses.bodyBeat>0){
        const beat=a.statuses.bodyBeat/.075,side=(a.statuses.swingIndex??0)%2?-1:1;
        if(a.profession==='guardian'){sy*=1-.043*beat;sx*=1+.056*beat;turn+=dir*.052*beat;}
        else if(a.profession==='priest'){sy*=1-.071*beat;turn+=dir*.105*beat;}
        else if(a.profession==='assassin')turn+=dir*side*.084*beat;
        else turn+=dir*side*beat*(a.profession==='paladin'?.125:.083);
      }
      if(a.statuses.bodySlam>0&&!signature&&!braced&&!hammerDrop){sy*=.9;sx*=1.08;turn+=dir*.14;}
    }else if(a.statuses.ensnared>0)turn-=dir*Math.min(.72,a.z*.006);
    const hop=a.companyCue&&yieldHop(a.companyCue,a.companyCue.start+a.companyCue.age);
    if(hop){jiggleY-=hop.lift;turn+=hop.lean;sx*=1-hop.compress;sy*=1+hop.compress;}
    this.bodySpring.sample(a,events,safeDt);
    sx*=this.bodySpring.sx;sy*=this.bodySpring.sy;
    this.sprite.setPosition(x+jiggle,y+jiggleY-(1-entry)*12).setScale(k*sx*(.95+.05*entry),k*sy*(.90+.10*entry));
    const visualTurn=rotation+turn+(this.enemyContact?.lean??0);
    if(this.spriteRotation!==visualTurn){this.sprite.setRotation(visualTurn);this.spriteRotation=visualTurn;}
    // Labels and weapon ink use the final rendered pose, not the hitbox or the impact point.
    const bodyHeight=m.layout[4]??ay;
    const crown=bodyHeight*k*sy*(.90+.10*entry),screenCos=Math.cos(visualTurn),screenSin=Math.sin(visualTurn);
    const geometry:ActorGeometry={texture:m.key,frame:m.frame,gpuTexture:this.sprite.texture.key,
      gpuFrame:String(this.sprite.frame.name),gpuSourceIndex:this.sprite.frame.sourceIndex,clip:this.clip,
      footX:x,footY:y,groundY:ry,bodyHeight:bodyHeight*k,originX:ax,originY:ay,scale:k,dir,...(rotation?{rotation}:{}),
      head:{x:x+jiggle+crown*screenSin,y:y+jiggleY-(1-entry)*12-crown*screenCos},
      hand,tip,emit,source:{hand:m.hand,tip:m.tip,emit:m.emit}};
    poses.get(this.scene)!.set(this.uid,geometry);
    // Ink follows the final sprite (including mirrored lean and impact squash).
    // Keep authored sockets above immutable for physics, aim and diagnostics.
    if(beat||armyPaint||a.companyCue||a.team==='player'&&a.action||a.statuses.ensnared>0){
      const display=(point:Point):XY=>{
        const lx=sign*(point[0]-ax)*this.sprite.scaleX,ly=(point[1]-ay)*this.sprite.scaleY;
        return {x:this.sprite.x+lx*screenCos-ly*screenSin,y:this.sprite.y+lx*screenSin+ly*screenCos};
      };
      geometry.inkSockets={hand:display(m.hand),tip:display(m.tip),emit:display(m.emit)};
    }
    const flashDur=impact?impact.feel.flashFrames/60:0;
    const shouldFlash=a.team==='player'&&!!impact&&impactAge<flashDur&&impact.feel.flashMode==='target'&&!a.dead;
    const afterGlint=a.team==='player'&&!!impact&&!shouldFlash&&impactAge<flashDur+.035&&impact.feel.flashMode==='target'&&!a.dead;
    const armour=a.team==='enemy'&&a.tier==='elite'&&!a.boss&&a.stagger<=0&&!(a.statuses.breakGuard>0)
      &&(a.action?.phase==='startup'||a.action?.phase==='active');
    const windupTell=a.team==='enemy'&&!a.dead&&!armour&&a.stagger<=0&&a.action?.phase==='startup';
    const parryFlash=a.team==='player'&&!a.dead&&a.statuses.guardCatch>0;
    let tintColor=-1,tintMode=Phaser.TintModes.MULTIPLY;
    if(shouldFlash&&!weak){
      // Keep the authored silhouettes and enemy tells legible through volleys.
      const hard=!impact.reel&&impact.read!=='tap'&&impactAge<1/60;
      tintColor=hard?0xfff2de:impact.body?0xb2794f:0x88869b;
      tintMode=hard?Phaser.TintModes.FILL:Phaser.TintModes.SCREEN;
    }else if(afterGlint&&!weak){
      tintColor=0xd8f3ff;
    }else if(a.team==='player'&&!weak&&!impact&&!a.dead&&a.hitFlash>0){
      tintColor=0x928177;tintMode=Phaser.TintModes.SCREEN;
    }else if(armour&&!armyPaint){
      tintColor=0xfdba74;
    }else if(windupTell){
      const committed=a.action?.unparryable&&a.action.startup-a.action.elapsed<=.15;
      tintColor=committed?0xfca5a5:0xe7d5b4;
    }else if(illustrated&&!armyPaint&&a.boss&&a.phase>1&&!a.dead){
      tintColor=0xffac92;
    }else if(parryFlash){
      tintColor=0xfef08a;
    }
    const tintKey=tintColor<0?-1:tintColor+(tintMode<<24);
    if(this.lastTintKey!==tintKey){
      this.lastTintKey=tintKey;
      if(tintColor<0)this.sprite.clearTint().setTintMode?.(Phaser.TintModes.MULTIPLY);
      else this.sprite.setTint(tintColor).setTintMode(tintMode);
    }
    this.whiteOutline(shouldFlash&&weak);
    this.enemyContact?.paint(this.scene,this.sprite,weak);
    const fighting=this.scene.registry.get('ash:inCombat')===true;
    this.rim?.sync(a,fighting,shouldFlash||this.enemyContact?.pulse===true,weak,rx,ry,rz,dir,geometry.head);
    this.enemyContact?.advance(safeDt);
    this.travelEcho?.sample(a,this.sprite,safeDt,rx,ry,rz,this.scene.registry.get('ash:combatEffects')!==false,weak);
    projectActorShade(this.shadow,a,rx,ry,rz,entry);
    if(a.statuses.fled)this.shadow.setAlpha(Math.max(0,1-flee/.38)*.26);
    if(this.hpBg&&this.hpFill){
      const show=!a.dead&&!(a.statuses.entering>0)&&(a.hp<a.maxHp||a.elite);
      if(show){
        const barW=a.elite?68:48,by=y-m.layout[4]*k-8,ratio=clamp(a.hp/Math.max(1,a.maxHp));
        if(ratio>this.displayedHp)this.displayedHp=ratio;
        else if(safeDt>0)this.displayedHp=Math.max(ratio,this.displayedHp-(this.displayedHp-ratio)*(1-Math.exp(-safeDt*6.5)));
        if(this.affixLabel)setChangedDepth(this.affixLabel,depth+.25).setPosition(rx,by-7).setVisible(true);
        setChangedDepth(this.hpBg,depth+.2).setPosition(rx,by).setVisible(true);
        if(this.hpTrail){
          const trailShow=this.displayedHp>ratio+.015;
          if(trailShow){
            setChangedDepth(this.hpTrail,depth+.205).setPosition(rx-barW/2,by).setVisible(true);
            this.hpTrail.displayWidth=Math.max(0,barW*this.displayedHp);
          }else if(this.hpTrail.visible)this.hpTrail.setVisible(false);
        }
        setChangedDepth(this.hpFill,depth+.21).setPosition(rx-barW/2,by).setVisible(true);
        this.hpFill.displayWidth=Math.max(0,barW*ratio);
        if(this.poiseFill){
          const showPoise=a.maxPoise>0&&!(a.statuses.breakGuard>0);
          if(showPoise){
            setChangedDepth(this.poiseFill,depth+.21).setPosition(rx-barW/2,by+5).setVisible(true);
            this.poiseFill.displayWidth=Math.max(0,barW*clamp(a.poise/Math.max(1,a.maxPoise)));
          }else if(this.poiseFill.visible)this.poiseFill.setVisible(false);
        }
      }else{
        if(this.affixLabel?.visible)this.affixLabel.setVisible(false);
        if(this.hpBg.visible)this.hpBg.setVisible(false);
        if(this.hpTrail?.visible)this.hpTrail.setVisible(false);
        if(this.hpFill.visible)this.hpFill.setVisible(false);
        if(this.poiseFill?.visible)this.poiseFill.setVisible(false);
        this.displayedHp=1;
      }
    }else if(this.health){
      const bar=setChangedDepth(this.health,depth+.2).clear();
      if(!a.dead&&!(a.statuses.entering>0)&&(a.hp<a.maxHp||a.elite)){
        const width=a.elite?52:35,by=y-m.layout[4]*k-4;
        bar.fillStyle(0x130f13,.88).fillRoundedRect(rx-width/2,by,width,4,2);
        bar.fillStyle(a.elite?0xe3b669:0xc77766,.96).fillRect(rx-width/2+1,by+1,(width-2)*clamp(a.hp/a.maxHp),2);
      }
    }
  }
  private matchSprite(copy:Phaser.GameObjects.Sprite,dx=0,dy=0){
    const s=this.sprite;
    if(copy.texture.key!==s.texture.key||String(copy.frame.name)!==String(s.frame.name))copy.setTexture(s.texture.key,s.frame.name);
    copy.setOrigin(s.originX,s.originY).setFlipX(s.flipX)
      .setScale(s.scaleX,s.scaleY).setRotation(s.rotation).setPosition(s.x+dx,s.y+dy);
  }
  private whiteOutline(visible:boolean){
    if(visible&&!this.outline){
      this.outline=lightOutlineOffsets.map(()=>this.scene.add.sprite(0,0,this.sprite.texture.key,this.sprite.frame.name)
        .setTint(0xffffff).setTintMode(Phaser.TintModes.FILL).setAlpha(hitFeelRules.reducedFlashOpacity));
    }
    const list=this.outline;if(!list)return;
    const edgeDepth=this.sprite.depth-.15;
    for(let i=0;i<list.length;i++){
      const s=list[i];
      if(s.visible!==visible)s.setVisible(visible);
      if(visible){const d=lightOutlineOffsets[i];this.matchSprite(s,d[0]*2,d[1]*2);setChangedDepth(s,edgeDepth);}
    }
  }
  revealHero(visible:boolean,behindBoss=false){this.rim?.cover(visible,behindBoss);}
  suspendMotion(){this.travelEcho?.suspend();}
  /** Interactables are created before actors: tied depth already draws the actor in front. */
  obscuredByDesk(image:Phaser.GameObjects.Image):boolean{
    return image.depth>this.sprite.depth&&imageCoversBody(image,this.body,.38);
  }
  get currentClip():string{return this.clip;}
  destroy():void{
    if(playerBodies.get(this.scene)===this.body)playerBodies.delete(this.scene);
    poses.get(this.scene)?.delete(this.uid);
    this.sprite.destroy();this.shadow.destroy();this.health?.destroy();this.affixLabel?.destroy();this.hpBg?.destroy();this.hpTrail?.destroy();this.hpFill?.destroy();this.poiseFill?.destroy();
    this.rim?.destroy();this.enemyContact?.destroy();
    for(const s of this.outline??[])s.destroy();
    this.travelEcho?.destroy();
  }
}
