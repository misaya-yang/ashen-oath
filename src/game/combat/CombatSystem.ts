import {CrossLane} from './CrossLane';
import {company} from '../../data/company';
import {ContactLinks,buildKey} from './ContactLinks';
import {GEAR_SET_IDS} from '../../data/gearConfig';
import type {Relief} from '../../domain/homecoming';
import {awakeningMotion,beginAwakening,type AwakeningCast} from './AwakeningMotion';
import {skillCooldown} from '../../domain/skillCooldown';
import {StyleRank} from './StyleRank';
import {advanceBuildup,inflict} from './StatusBuildup';
import {MidroomPressure} from './MidroomPressure';
import {hitFeel,hitFeelRules,impactLevel,knockbackVelocity,type HitFeel} from '../feel/hitFeel';
import {ClassFollows,type FollowChoice} from './ClassFollows';
import {ArtWeaveRhythm} from './ArtWeave';
import {bloodMoonMove,combatBalance} from '../../data/combatBalance';
import {firstOath,quickArts,auxiliaryStart,closeFollowArt,reserveStart,signatureSlot,freeSlot} from '../../data/auxiliaryArts';
import {manualProfessionSkill, professionMovementMove, professionChargeProfiles, professionChargedArts, PROFESSIONS, PROFESSION_RULES} from '../../data/professions';
import {isBodyArt, isSecondAwakening, LEGACY_SLOT_COMMANDS} from '../../data/advancedArts';
import {ASSIST_COOLDOWN, partners} from '../../data/assistSkills';
import {BodyArtRunner} from './BodyArts';
import {TrainingMeter} from './TrainingMeter';
import {canPayProfessionArt, professionAwakeningStrike, professionDamage, professionIncoming, professionLeech, reactToElement} from './ProfessionCombat';
import {GUARD_REACTION} from '../animation/guardReaction';
import type {ActorViewState,ActorPose,BladeContactSweep,CombatCheckpoint,CombatConfig,CombatEvent,CombatPort,CombatSnapshot,Direction,
  Element,InputFrame,PlayerLoadout,SkillDefinition,Vec3} from '../../shared/types';
import {EMPTY_INPUT} from '../../shared/types';
import {activeEnd,airChain,canCancel,castMotion,CHARGE_SECONDS,clamp,forms,groundChain,lengthOf,rootAt,type Intent,type Motion} from './motions';
import {actorBase,direction,foot,pose,type Action,type Arena,type Hit,type RecastKind} from './model';
import {between,body,meleeContact,downstrokeCommit,laneDistance} from './collision';
import {Effects} from './Effects';
import {Foes} from './Foes';
import {VaultBoons} from './VaultBoons';
import {executionTarget} from './execution';
import {skillCost} from './skillCost';
import {ashStepLane,passive,releaseArt,showWardShell,skillHit,skillMotion} from './Arts';

const STEP=1/60,BUFFER=combatBalance.inputBufferSeconds,FROST_DURATION=1.65;
const BLOOD_MOON=combatBalance.bloodMoon,DAMAGE=combatBalance.damage,DEFENSE=combatBalance.defense;
// A directed cast keeps the depth at button-down, even when buffered.
// Other skills leave that axis free for walking during the recovery.
const aimsDepth=(s?:SkillDefinition)=>s?.id.endsWith('_signature')||s?.style==='element-lanes'||s?.id==='assassin_cross'||s?.id==='assassin_fan'||
  s?.effect==='blink'&&!!s.artKey||s?.artKey==='guardian_ram'&&s.pierceFormation;
const fullCut=[{start:0,end:1}];
const dashCuts=[{start:.005/.245-.00001,end:.24},{start:.095/.245-.00001,end:.65},{start:.20/.245-.00001,end:1}];
interface FrostState {layers:Map<number,number>;skillMark:number}
interface Command {follow?:FollowChoice;reprise?:Action;kind:Intent;x:number;y:number;slot:number|null;manualSkill?:string;manualBloodMoon?:true;left:number;padEpoch?:number;released?:boolean;pressed?:boolean;lightPress?:number; sprint?:true;afterMirrorCatch?:Action;afterRearGuard?:ActorViewState}
const pauseBuffs=new Set(['cleanStep','guard','guardCatch','riposte','dodgeDraw','wardTime','chase','armor','parryImprint','stealth','professionFury','professionBlessing','shadowVeil']);
const temporaryTimers=['ashSeal','crossReady','crossRest','crossReply','partnerBeat','linkWindow','setPulse','pairPulse','hearthWindow','castFade','ensnared','fullFlash','fullRelease','counterFlash','bodySlam','bodyBeat','opening','cleanStep','burn','down','stand','guard','guardCatch','riposte','dodgeDraw','launchGuard','wardTime','staminaDelay','manaDelay','chase','turn','land','armor','breakGuard','guardRecoil','heavyRecoil','parryImprint','frontalBreak','skyLift','foregroundRead','bossCollapse','entering','stealth','professionFury','professionBlessing','reactionMarkTime','shadowVeil','pickupHaste','wallBounced'];
function makeArt(id:string,name:string,effect:string,element:string,details:Partial<SkillDefinition>):SkillDefinition{
  return {id,name,effect,element,classId:'mage',kind:'active',description:'',branch:'基础',level:1,cost:0,maxRank:1,...details};
}
const mageNormals=[
  makeArt('mage_spark','点星','bolt','fire',{range:540,speed:800,power:.76,poiseDamage:7}),
  makeArt('mage_twin','双弦冰矢','fan','frost',{range:555,speed:760,hits:2,spread:.065,power:.86,slow:.18,poiseDamage:9}),
  makeArt('mage_orb','鸣雷星核','orb','lightning',{range:585,speed:500,splash:83,power:1.13,poiseDamage:13})
];
const RECAST_SPECS:Readonly<Record<string,{label:string;kind:RecastKind;power:number;window:number}>>={
  cinder_slash:{label:'余烬·回身十字',kind:'cross',power:1.35,window:.62},
  sky_break:{label:'挑月·断地坠劈',kind:'slam',power:1.48,window:.68},
  ashen_step:{label:'掠火·折返一闪',kind:'return-slash',power:1.32,window:.62},
  paladin_rise:{label:'举誓·凌空重裁',kind:'slam',power:1.45,window:.68},
  paladin_charge:{label:'破令·回马裂斩',kind:'upper-burst',power:1.38,window:.62},
  assassin_rise:{label:'影牙·坠影绞杀',kind:'slam',power:1.40,window:.66},
  assassin_flurry:{label:'幻潮·折返割喉',kind:'return-slash',power:1.35,window:.62},
  guardian_crush:{label:'壁门·震岳重砸',kind:'slam',power:1.46,window:.68},
  guardian_ram:{label:'铁壁·怒肩反顶',kind:'upper-burst',power:1.42,window:.62},
  priest_quake:{label:'裂殿·怒锤二砸',kind:'quake-slam',power:1.52,window:.68},
  priest_shoulder:{label:'狂怒·回身崩锤',kind:'upper-burst',power:1.42,window:.62},
};
export class CombatSystem implements CombatPort,Arena {
  readonly player:ActorViewState;readonly enemies:ActorViewState[]=[];readonly width:number;
  private book:PlayerLoadout;private library=new Map<string,SkillDefinition>();private fx:Effects;private foes:Foes;
  private readonly style=new StyleRank();
  private critState:number;
  private autoExecute=false;
  setAutoExecute(value:boolean){this.autoExecute=value;}
  private links=new ContactLinks();
  private crossing=new CrossLane();
  private readonly weaveRhythm=new ArtWeaveRhythm();
  private readonly classFollows=new ClassFollows();
  private readonly bodyArts=new BodyArtRunner();
  private readonly trainingMeter=new TrainingMeter();
  private readonly castNames=new Map<string,string>();
  private lastArt?:Action;
  private repriseUntil=0;
  private recast?:{skillId:string;until:number;label:string;kind:RecastKind;element:Element;dir:Direction;power:number};
  private freeTechnique?:SkillDefinition;
  get freeArt(){return this.freeTechnique;}
  private additionalArts:readonly SkillDefinition[]=[];
  get auxiliaryArts(){return this.additionalArts;}
  get encounterTime(){return this.time;}
  get encounterSkills(){return this.library.keys();}
  private events:CombatEvent[]=[];private serial=0;private time=0;private accumulator=0;private stopped=false;
  private current:Action|null=null;private pending:Command[]=[];private intent:InputFrame={...EMPTY_INPUT};
  private turn:Direction|0=0;private turnAge=0;private lastInputX=0;private facingBefore:Direction=1;
  private chain=0;private aerial=0;private chainTime=0;private combo=0;private comboDamage=0;private comboTime=0;
  private bloodMoonRemaining=0;private bloodMoonCooldown=0;private bloodMoonFinisherUsed=false;
  private normalAction?:Action;
  private runAttackUsed=false;
  private lightPress=0;
  private lightHold?:{air:boolean;eligible?:number};
  private heldCharge?:Action;
  private awakening?:AwakeningCast;
  private freezeFrames=0;private slowMs=0;private slowScale=1;private complete=false;
  private readonly impactBeats=new WeakMap<Action,number>();private chaseTarget?:ActorViewState;private riposteTarget?:ActorViewState;private riposteFromMageWard=false;private riposteRearCatch=false;private riposteFromIceCharge=false;private evadeTarget?:ActorViewState;
  private readonly groundedChaseActions=new WeakSet<Action>();
  private readonly finisherLoad=new WeakMap<Action,number>();
  private readonly lampSteps=new WeakMap<Action,{dx:number;dy:number;target:string}>();
  private readonly groundedConfirmActions=new WeakSet<Action>();
  private readonly closeFollowContacts=new WeakSet<Action>();
  // The source action survives delayed projectiles. A later cast with the
  // same move ID, or a second body in the sweep, is not another paid contact.
  private readonly relicOathContacts=new WeakSet<Action>();
  private readonly caughtMirrorCasts=new WeakSet<Action>();
  private parryImprintSource?:{target:ActorViewState;action?:Action};
  private riposteRecoil?:{target:ActorViewState;velocity:number;distance:number};
  private marks=new Set<string>();private reservedMarks=new WeakMap<Action,string[]>();
  private frost=new WeakMap<ActorViewState,FrostState>();
  private burns=new Map<string,{hit:Hit;next:number}>();
  private readonly boons?:VaultBoons;
  private readonly roomPressure?:MidroomPressure;
  constructor(private config:CombatConfig){
    this.critState=(config.seed??1)>>>0;
    this.autoExecute=!!config.autoExecute;
    if(config.boons?.length)this.boons=new VaultBoons(config.boons);
    if(!config.waves&&config.enemies.some(member=>member.wave))this.config=config={...config,waves:true};
    this.width=Math.max(160,config.width);this.book=config.player;
    this.player=actorBase('player',config.spawn?.x??125,config.spawn?.y??453);
    Object.assign(this.player,{team:'player',classId:this.book.classId,name:this.book.classId==='mage'?'星契法师':'巡烬剑士',
      visualId:this.book.classId,definitionId:this.book.classId,color:'#cbb383'});
    this.applyLoadout(this.book);const p=this.player;p.hp=p.maxHp;p.stamina=p.maxStamina;p.mana=p.maxMana;p.flasks=this.book.maxFlasks;
    this.fx=new Effects(this);this.foes=new Foes(this,this.fx,config);
    if(config.roomTactic)this.roomPressure=new MidroomPressure(config.roomTactic,this);
  }
  reinforce(group:CombatConfig['enemies']){
    if(!group.length)return;
    this.complete=false;
    this.foes.reinforce(group);
  }
  get snapshot():CombatSnapshot{
    const projectiles=this.fx.projectiles,zones=this.fx.zones;
    const terminalEnemyRings=this.player.dead||this.complete?undefined:this.fx.terminalEnemyRings;
    const mirrorCounter=this.presentMirrorCounter(),groundLesson=this.presentGroundLesson();
    const awakening=this.awakening,roomPressure=this.roomPressure?.view;
    const encounter=this.foes.encounter,active=this.current,infused=active?this.reservedMarks.get(active):undefined;
    const candidate=this.repriseFor(this.lastArt?.spell);
    const reprise=candidate?.spell&&this.canAfford(candidate.spell)?candidate:undefined,followUp=this.presentFollow(groundLesson);
    return {time:this.time,width:this.width,player:this.player,enemies:this.enemies,projectiles,zones,combo:this.combo,comboDamage:this.comboDamage,
      comboTime:this.comboTime,comboWindow:Math.max(this.comboTime,combatBalance.comboTimeoutSeconds),
      field:this.foes.field.view,styleScore:this.style.score,styleRank:this.style.rank,
      peakStyleScore:this.style.peak,styleTimeSPlus:this.style.timeSPlus,
      ...(reprise?.spell?{reprise:{id:reprise.spell.id,remaining:Math.min(this.repriseUntil-this.time,this.player.cooldowns[reprise.spell.id])}}:{}),
      ...(followUp?{followUp}:{}),
      ...(encounter?{encounter}:{}),...(roomPressure?{roomPressure}:{}),
      ...(this.book.classId==='mage'?{mageMarks:[...this.marks],...(active&&infused?{mageInfusion:{moveId:active.motion.id,name:active.motion.name,marks:[...infused]}}:{})}:{}),
      ...(awakening?{awakening:{id:awakening.action.motion.id,name:awakening.action.motion.name,age:awakening.tick*STEP}}:{}),
      ...(this.bloodMoonActive()?{bloodMoon:{remaining:this.bloodMoonRemaining,finisherReady:this.bloodMoonFinisherReady()}}:{}),
      ...(terminalEnemyRings?{terminalEnemyRings}:{}),...(mirrorCounter?{mirrorCounter}:{}),
      ...(groundLesson?{groundLesson}:{}),
      ...(this.bodyArts.chain?{chainWindow:{skillId:this.bodyArts.chain.skillId,remaining:this.bodyArts.chain.remaining,segmentsLeft:this.bodyArts.chain.segmentsLeft}}:{}),
      ...(this.config.training?{trainingReport:this.trainingMeter.snapshot()}:{}),
      assistCooldown:Math.max(0,this.player.cooldowns.assist||0),
      hitstop:this.freezeFrames*STEP,complete:this.complete,training:!!this.config.training,objects:1+this.enemies.filter(e=>!e.dead).length+projectiles.length+zones.length};
  }
  emit(type:CombatEvent['type'],data:Omit<CombatEvent,'type'|'id'|'time'>){this.events.push({...data,actorClass:data.actorId===this.player.uid?(this.book.profession??this.book.classId):undefined,type,id:++this.serial,time:this.time});}
  drainEvents(){const result=this.events;this.events=[];return result;}
  clearInput(){
    this.intent={...EMPTY_INPUT};this.pending=[];this.lightHold=undefined;this.heldCharge=undefined;this.turn=0;this.turnAge=0;this.lastInputX=0;this.facingBefore=this.player.dir;
    this.runAttackUsed=false;
    if(this.current?.motion.family==='charge')this.end('interrupted');
  }
  private bloodMoonActive():boolean{
    return !this.player.dead&&this.bloodMoonRemaining>0;
  }
  private bloodMoonFinisherReady():boolean{
    return this.bloodMoonActive()&&!this.bloodMoonFinisherUsed;
  }
  private recordCombo(damage:number){
    this.combo=this.comboTime>0?this.combo+1:1;
    this.comboDamage+=damage;
    this.comboTime=combatBalance.comboTimeoutSeconds;
    const p=this.player;
    const eclipse=this.book.uniqueEffects?.includes('blood_eclipse')===true;
    const moonNeed=Math.max(10,BLOOD_MOON.comboThreshold-(eclipse?7:0));
    if(this.combo<moonNeed||this.bloodMoonActive()||this.bloodMoonCooldown>0||p.dead)return;

    const moonDur=BLOOD_MOON.duration+(eclipse?3:0);
    this.bloodMoonRemaining=moonDur;
    this.bloodMoonCooldown=moonDur+BLOOD_MOON.cooldownAfterSurge;
    this.bloodMoonFinisherUsed=false;
    p.invulnerable=Math.max(p.invulnerable,BLOOD_MOON.activationInvulnerability);
    p.mana=Math.min(p.maxMana,p.mana+BLOOD_MOON.restoredMana);
    p.stamina=p.maxStamina;
    const healed=Math.min(p.maxHp-p.hp,Math.round(p.maxHp*BLOOD_MOON.healFraction));
    p.hp+=healed;
    if(healed>0)this.emit('heal',{...foot(p),actorId:p.uid,moveId:bloodMoonMove.id,amount:healed,text:'血月 · 生命复苏'});
    this.emit('action',{...foot(p),actorId:p.uid,moveId:bloodMoonMove.id,kind:'blood-moon',
      phase:'surge',dir:p.dir,duration:BLOOD_MOON.duration,color:bloodMoonMove.color,text:'SSS 血月觉醒'});
    this.freezeFrames=Math.max(this.freezeFrames,hitFeel.break.stopFrames);
    this.emit('shake',{...foot(p),actorId:p.uid,dir:p.dir,amount:hitFeel.break.cameraPx,
      duration:hitFeel.break.cameraRecoveryMs/1000,data:{feel:'break'}});
  }
  private castBloodMoonFinisher(manualCommand:boolean){
    if(!this.bloodMoonFinisherReady())return;
    const p=this.player;
    this.bloodMoonFinisherUsed=true;this.weaveRhythm.clear();
    p.invulnerable=Math.max(p.invulnerable,BLOOD_MOON.finisherInvulnerability);
    const motion=castMotion(bloodMoonMove.id,bloodMoonMove.name,0,STEP,BLOOD_MOON.finisherRecoverySeconds);
    const sourceAction=this.begin(motion,p.dir);sourceAction.released=true;sourceAction.manual=manualCommand;
    pose(p,'cast');
    const comboBonus=Math.min(BLOOD_MOON.finisherComboBonusCap,this.combo*BLOOD_MOON.finisherComboBonusPerHit);
    const baseDamage=this.book.stats.attack*BLOOD_MOON.finisherAttackMultiplier*(1+comboBonus);
    this.emit('action',{...foot(p),actorId:p.uid,moveId:bloodMoonMove.id,kind:'blood-moon',phase:'finisher',
      dir:p.dir,element:p.classId==='mage'?'arcane':'physical',color:bloodMoonMove.color,text:bloodMoonMove.name,
      duration:BLOOD_MOON.finisherInvulnerability,data:{manualCommand}});
    let landed=false;
    for(const target of this.enemies)if(!target.dead){
      if(this.hit(target,{attacker:p,sourceAction,move:bloodMoonMove.id,amount:baseDamage,
        poise:BLOOD_MOON.finisherPoiseDamage,dir:direction(target.x-p.x,p.dir),element:p.classId==='mage'?'arcane':'physical',heavy:true,
        launch:target.elite?undefined:BLOOD_MOON.finisherLaunchSpeed,piercesGuard:true,sharedImpact:true}))landed=true;
    }
    if(!landed)return;
    const feel=hitFeel.ultimate;
    this.freezeFrames=Math.max(this.freezeFrames,feel.stopFrames);
    this.emit('shake',{...foot(p),actorId:p.uid,dir:p.dir,amount:feel.cameraPx,
      duration:feel.cameraRecoveryMs/1000,data:{feel:'ultimate'}});
  }
  useConsumable(effect:string,power:number):boolean{
    const p=this.player;
    if(this.stopped||p.dead||this.current||p.stagger>0||p.z>0||this.enemies.some(e=>!e.dead)||!Number.isFinite(power)||power<=0)return false;
    const resource=effect==='heal'?'hp':effect==='stamina'?'stamina':effect==='mana'?'mana':null;
    if(!resource)return false;
    const cap=resource==='hp'?p.maxHp:resource==='stamina'?p.maxStamina:p.maxMana;
    const gain=Math.min(cap-p[resource],cap*Math.min(power,1));if(gain<=0)return false;
    p[resource]+=gain;
    this.emit(resource==='hp'?'heal':'message',{...foot(p),actorId:p.uid,moveId:'item-'+effect,kind:resource,
      amount:gain,text:(resource==='hp'?'生命':resource==='stamina'?'气力':'星辉')+' +'+Math.round(gain)});return true;
  }
  useQuickConsumable(effect:'heal'|'stamina',power:number):boolean{
    const p=this.player;
    if(this.stopped||p.dead||(p.cooldowns.quickItem||0)>0||!Number.isFinite(power)||power<=0)return false;
    if(effect==='heal'){
      const gain=Math.min(p.maxHp-p.hp,Math.round(p.maxHp*Math.min(power,1)));
      if(gain<=0)return false;
      p.hp+=gain;p.cooldowns.quickItem=1.5;
      this.emit('heal',{...foot(p),actorId:p.uid,moveId:'quick-heal',amount:gain,text:'速饮伤药 +'+gain});
      return true;
    }
    const gain=Math.min(p.maxStamina-p.stamina,Math.round(p.maxStamina*Math.min(power,1)));
    if(gain<=0)return false;
    p.stamina+=gain;p.cooldowns.quickItem=1.5;
    this.emit('message',{...foot(p),actorId:p.uid,kind:'pickup',text:'速服绿叶 · 气力 +'+gain});
    return true;
  }
  // A signal is spent by the expedition before this effect runs. It changes
  // the current fight without creating kills, items or cooldown resets.
  supportCrew(aid:Relief,x:number,y:number){
    const p=this.player;
    const caught:ActorViewState[]=[];
    if(p.dead||this.stopped)return caught;
    if(aid==='triage'){
      const amount=Math.min(p.maxHp-p.hp,Math.round(p.maxHp*.2));
      p.hp+=amount;
      if(amount)this.emit('heal',{...foot(p),actorId:p.uid,amount,text:'战地救护 +'+amount});
    }else if(aid==='rally'){
      p.statuses.ward=Math.max(p.statuses.ward||0,Math.round(p.maxHp*.26));
      p.statuses.wardTime=Math.max(p.statuses.wardTime||0,6);
    }else for(const foe of this.enemies){
      if(foe.dead||foe.boss||foe.statuses.anchor||foe.invulnerable>0||foe.statuses.bossCollapse>0)continue;
      const distance=Math.hypot(foe.x-x,(foe.y-y)*1.45);
      if(distance>(aid==='haul'?500:375))continue;
      this.foes.interrupt(foe);pose(foe,'hurt');
      foe.stagger=Math.max(foe.stagger,aid==='peal'?1.75:.87);
      if(aid==='haul'){
        // The fixed-step drag dissipates this impulse over the haul.
        // A follow-up can launch or strike the target while it is moving.
        caught.push(foe);
        foe.vx=(x-foe.x)*5.55;foe.vy=(y-foe.y)*5.55;
      }else if(aid==='vent'&&!foe.elite)foe.vz=490;
      else if(aid==='light')foe.vx=direction(foe.x-x,p.dir)*640;
    }
    if(aid!=='rally'&&aid!=='triage')this.emit('shake',{x,y,z:0,actorId:p.uid,amount:aid==='vent'?6:3,duration:.14});
    return caught;
  }
  grantPickup(kind:'heal'|'energy'|'haste'):void{
    const p=this.player;if(p.dead)return;
    if(kind==='heal'){
      const gain=Math.min(p.maxHp-p.hp,Math.round(p.maxHp*.12));
      p.hp+=gain;
      this.emit('heal',{...foot(p),actorId:p.uid,moveId:'pickup-heal',amount:gain,text:'拾取生命灵珠 +'+gain});
    }else if(kind==='energy'){
      p.stamina=clamp(p.stamina+p.maxStamina*.30,0,p.maxStamina);
      if(p.maxMana>0)p.mana=clamp(p.mana+p.maxMana*.30,0,p.maxMana);
      this.emit('message',{...foot(p),actorId:p.uid,kind:'pickup',text:'拾取星气灵珠 +30%'});
    }else{
      p.statuses.pickupHaste=15;
      this.emit('message',{...foot(p),actorId:p.uid,kind:'pickup',text:'疾风妖精 · 15秒移速+18%/伤害+10%'});
    }
  }
  trainingCommand(cmd:'reset-meter'|'clear-cd'|'fill-moon'|'heal'){
    if(!this.config.training)return;
    const p=this.player;
    if(cmd==='reset-meter')this.trainingMeter.reset(20);
    else if(cmd==='clear-cd'){p.cooldowns={};this.bloodMoonCooldown=0;p.stamina=p.maxStamina;p.mana=p.maxMana;}
    else if(cmd==='fill-moon'){this.bloodMoonCooldown=0;this.bloodMoonRemaining=BLOOD_MOON.duration;this.bloodMoonFinisherUsed=false;p.stamina=p.maxStamina;p.mana=p.maxMana;this.emit('message',{...foot(p),actorId:p.uid,kind:'blood-moon',text:'血月充能已满'});}
    else if(cmd==='heal'){p.hp=p.maxHp;p.stamina=p.maxStamina;p.mana=p.maxMana;p.flasks=this.book.maxFlasks;}
  }
  triggerAssist():boolean{
    const p=this.player,job=this.book.assistJob;
    if(this.stopped||p.dead||!job||(p.cooldowns.assist||0)>0)return false;
    const spec=partners[job];
    if(!spec)return false;
    const reply=this.crossing.answer(p);
    p.cooldowns.assist=ASSIST_COOLDOWN-(reply?8:0);
    p.statuses.partnerBeat=.86;
    const cx=reply?.x??clamp(p.x+p.dir*145,60,this.width-60),cy=reply?.y??p.y;
    if(spec.pull){
      for(const e of this.enemies){
        if(e.dead||e.boss||e.statuses.entering>0)continue;
        if(Math.hypot(e.x-cx,(e.y-cy)*1.4)<=spec.radius){
          e.x+=(cx-e.x)*spec.pull;e.y+=(cy-e.y)*spec.pull;
        }
      }
    }
    if(spec.shieldPct){
      p.statuses.ward=(p.statuses.ward||0)+Math.round(p.maxHp*spec.shieldPct);
      p.statuses.wardTime=Math.max(p.statuses.wardTime||0,6);
    }
    this.emit('zone',{actorId:p.uid,moveId:'assist-'+job,kind:'assist-'+job,phase:'burst',x:cx,y:cy,z:0,radius:spec.radius,dir:p.dir,element:spec.element,color:spec.color,text:'援护 · '+spec.name});
    this.emit('shake',{...foot(p),actorId:p.uid,dir:p.dir,amount:9,duration:.22});
    this.emit('message',{x:cx,y:cy,z:40,actorId:p.uid,kind:'assist',text:`${reply?'截锋合击':'传火援护'} · ${company[job].name}「${spec.name}」`});
    this.fx.radial(cx,cy,spec.radius,190,{attacker:p,move:'assist-'+job,dir:p.dir,element:spec.element,
      amount:this.book.stats.attack*spec.power,poise:spec.poise+(reply?22:0),heavy:true,secondary:true,
      crowdControl:!!spec.freeze||!!spec.pull,onHit:spec.freeze?(t)=>{if(!t.boss)t.statuses.frozen=Math.max(t.statuses.frozen||0,spec.freeze!);else t.statuses.slow=Math.max(t.statuses.slow||0,spec.freeze!);}:spec.vuln?(t)=>{t.statuses.ignited=Math.max(t.statuses.ignited||0,spec.vuln!);}:undefined});
    return true;
  }
  applyLoadout(book:PlayerLoadout){
    // Swapping gear or skill builds must not act as a renewable flask.
    // Only a real oath-level increase grants the newly earned capacity immediately.
    const former=this.book;
    const identityChanged=former.classId!==book.classId||former.profession!==book.profession;
    if(identityChanged||buildKey(former)!==buildKey(book))this.clearLinks();
    const oldWeave=former.artWeave,newWeave=book.artWeave;
    if(identityChanged||oldWeave?.lead!==newWeave?.lead||oldWeave?.finish!==newWeave?.finish||oldWeave?.style!==newWeave?.style)this.weaveRhythm.clear();
    const leveled=book.level>former.level&&!identityChanged;
    this.book=book;this.library=new Map(book.skillDefinitions.map(s=>[s.id,s]));
    const {numbered,free,signature}=quickArts(book);
    this.additionalArts=[...numbered,signature];
    this.freeTechnique=free;
    this.library.set(free.id,free);
    if(!book.profession&&!book.equipped[4]){
      const loan=firstOath[book.classId];this.library.set(loan.id,loan);
    }
    for(const skill of this.additionalArts)this.library.set(skill.id,skill);
    const p=this.player,stats=book.stats;
    if(identityChanged){
      this.bodyArts.clear();
      this.lastArt=undefined;this.repriseUntil=0;this.recast=undefined;
      this.classFollows.clear();
      this.awakening=undefined;
      this.end('interrupted');
      this.clearInput();
      this.chain=this.aerial=this.chainTime=0;this.marks.clear();
      p.statuses.shadowVeil=p.statuses.veilSpent=p.statuses.shieldAway=0;
      p.statuses.stealth=p.statuses.professionFury=p.statuses.professionBlessing=p.statuses.marks=0;
      p.statuses.ward=p.statuses.wardTime=0;
      p.statuses.bodyBeat=p.statuses.bodySlam=p.statuses.fullFlash=p.statuses.fullRelease=p.statuses.castFade=p.statuses.counterFlash=p.statuses.swingIndex=0;
      this.fx.clearOwner(p.uid);
      if(former.classId!==book.classId)p.mana=stats.maxMana;
    }
    p.classId=book.classId;p.profession=book.profession;
    p.visualId=p.definitionId=book.classId;
    p.name=book.profession?PROFESSIONS[book.profession].name:book.classId==='mage'?'星契法师':'巡烬剑士';
    const gain=(next:number,previous:number)=>leveled?Math.max(0,next-previous):0;
    const hpGain=gain(stats.maxHp,p.maxHp),stGain=gain(stats.maxStamina,p.maxStamina),mpGain=gain(stats.maxMana,p.maxMana);
    p.maxHp=stats.maxHp;p.maxStamina=stats.maxStamina;p.maxMana=stats.maxMana;p.hp=p.dead?0:clamp(p.hp+hpGain,0,p.maxHp);
    p.stamina=clamp(p.stamina+stGain,0,p.maxStamina);p.mana=clamp(p.mana+mpGain,0,p.maxMana);p.flasks=Math.min(p.flasks,book.maxFlasks);
    p.statuses.weaponGlow=book.passives.weaponGlow||0;
  }
  update(dt:number,frame:InputFrame){
    if(this.stopped||!Number.isFinite(dt)||dt<=0)return;
    this.capture(frame);
    this.accumulator+=Math.min(dt,.20);
    while(this.accumulator+.0000001>=STEP){
      this.accumulator-=STEP;
      const firstEvent=this.events.length;
      if(this.awakening){
        const intro=this.advanceAwakening();
        if(this.events.length!==firstEvent)this.boons?.resolve(this,this.fx,this.book,this.events,firstEvent);
        if(intro&&this.awakening&&this.awakening.tick%5!==0)continue;
      }
      if(this.freezeFrames>0){this.freezeFrames--;continue;}
      if(this.player.dead)continue;
      let stepDt=STEP;
      if(this.slowMs>0){
        this.slowMs=Math.max(0,this.slowMs-STEP*1000);
        stepDt=STEP*this.slowScale;
      }
      const start=this.events.length;
      this.step(stepDt,start);
    }
  }
  private advanceAwakening():boolean{
    const cast=this.awakening!,action=cast.action,p=this.player;
    cast.tick++;
    const clock=combatBalance.awakening.beats;
    // The cinematic retains its wall-clock duration, but the landing pose
    // must hold through the whole final impact freeze.
    if(p.action&&this.current===action&&!this.freezeFrames)p.action.awakeningTick=cast.tick;
    if(cast.tick>=combatBalance.awakening.durationFrames){
      this.awakening=undefined;
      if(this.current===action)this.end();
      this.emit('action',{...foot(p),actorId:p.uid,moveId:action.motion.id,kind:'awakening',phase:'dissolve'});
      return false;
    }
    if(!this.freezeFrames&&cast.tick<=clock[clock.length-1])awakeningMotion(this,cast,this.intent);
    p.invulnerable=Math.max(p.invulnerable,STEP*2);
    if(cast.beat<clock.length&&cast.tick>=clock[cast.beat]){
      const final=cast.beat===clock.length-1,id=action.motion.id,job=p.profession;
      const hit=skillHit(this,action,this.book);
      p.statuses.swingIndex=cast.beat;p.statuses.bodyBeat=final?.098:.074;
      if(final&&job==='guardian'&&action.spell){
        const guardian=PROFESSION_RULES.guardian;
        p.statuses.ward=Math.max(p.statuses.ward||0,p.maxHp*guardian.awakeningWardFraction);
        p.statuses.wardTime=guardian.awakeningWardTime;
        showWardShell(this.fx,p,action.spell,action.direction);
      }
      const landed=professionAwakeningStrike(this,this.fx,cast,hit,final);
      cast.from=foot(p);
      // All beats of one awakening form a single strike at the phase boundary.
      if(final)for(const enemy of this.enemies)delete enemy.statuses.finishBurst;
      if(landed&&!final){
        // One physical accent per volley, independent of target count or elemental procs.
        const stop=[2,2,3,4][cast.beat];
        this.freezeFrames=Math.max(this.freezeFrames,stop+1);
        this.emit('shake',{...foot(p),actorId:p.uid,moveId:id,dir:p.dir,amount:4+cast.beat,duration:.09,
          data:{feel:cast.beat<2?'light':'light_mid',volley:cast.beat}});
      }
      if(final&&landed){
        this.freezeFrames=Math.max(this.freezeFrames,hitFeel.ultimate.stopFrames+1); // This update consumes the first FROZEN tick.
      }
      cast.beat++;
    }
    return cast.tick<clock[0];
  }
  private afterImpactSlow(feel:HitFeel){
    if(feel.slowMs<=0||feel.timeScale>=1)return;
    this.slowScale=this.slowMs>0?Math.min(this.slowScale,feel.timeScale):feel.timeScale;
    this.slowMs=Math.max(this.slowMs,feel.slowMs);
  }
  private slottedSkill(slot:number|null):SkillDefinition|undefined{
    // Explicitly equipped skills take precedence over a supplemental binding.
    if(slot===4&&!this.book.profession&&!this.book.equipped[4])return firstOath[this.book.classId];
    if(slot===signatureSlot)return this.additionalArts.at(-1);
    if(slot===freeSlot)return this.freeTechnique;
    if(slot!==null&&slot>=reserveStart){
      const id=this.book.reserveSkills?.[slot-reserveStart],s=id?this.library.get(id):undefined;
      return s&&s.kind==='active'&&!s.ultimate&&s.classId===this.book.classId&&this.book.skills[s.id]>0?s:undefined;
    }
    if(slot!==null&&slot>=auxiliaryStart&&!this.book.equipped[slot])return this.additionalArts[slot-auxiliaryStart];
    const id=slot===null?null:this.book.equipped[slot],s=id?this.library.get(id):undefined;
    return s?.kind==='active'&&s.classId===this.book.classId&&this.book.skills[s.id]>0?s:undefined;
  }
  private skillFor(slot:number|null,manualSkill?:string):SkillDefinition|undefined {
    if(!manualSkill)return this.slottedSkill(slot);
    if(!this.book.profession)return this.slottedSkill(this.book.equipped.indexOf(manualSkill));
    if(!Object.hasOwn(PROFESSIONS[this.book.profession].commands,manualSkill))return;
    const skill=this.library.get(manualSkill);
    return skill?.kind==='active'&&this.book.skills[manualSkill]>0?skill:undefined;
  }
  private isBloodMoonCommand(slot:number|null,skill?:SkillDefinition):boolean {
    return (slot===4||skill?.ultimate===true)&&this.bloodMoonFinisherReady();
  }
  private repriseFor(skill?:SkillDefinition){
    if(!skill||this.repriseUntil<=this.time||this.player.dead||this.complete||this.awakening||
       skill.id!==this.lastArt?.spell?.id||!(this.player.cooldowns[skill.id]>0)||
       (skill.effect==='profession-shield'&&this.player.statuses.shieldAway>0)||!this.boundSkill(skill.id))return;
    return this.lastArt;
  }
  private recastFor(skill?:SkillDefinition){
    if(!skill||!this.recast||this.recast.until<=this.time||this.recast.skillId!==skill.id||this.player.dead||this.complete||this.awakening)return;
    return this.recast;
  }
  private readyEscape(kind:'dodge'|'parry'){
    // Vitals tick before dispatch. A late second tap outside the buffer must
    // not erase an already queued attack or the other defense.
    return !(this.player.cooldowns[kind]>BUFFER+STEP+1e-6);
  }
  private capture(f:InputFrame){
    const lastLight=f.events?.filter(e=>e.kind==='light').at(-1);
    const freshLight=lastLight!==undefined||!f.events&&f.lightPressed;
    if(freshLight)this.lightPress++;
    // A fresh aggregate press proves the previous hold ended, even if both
    // transitions happened between samples.
    if(!f.light||freshLight||f.lightCancelled){
      this.lightHold=undefined;
      if(this.heldCharge===this.current&&this.heldCharge){
        if(f.lightCancelled)this.end('interrupted');
        else this.heldCharge.releaseRequested=true;
      }
      this.heldCharge=undefined;
    }
    const p=this.player;
    this.intent=f;
    const rearGuard=this.riposteRearCatch&&this.riposteTarget?.definitionId==='ringless'&&p.statuses.riposte>0?this.riposteTarget:undefined;
    if(f.padLost)for(const loss of f.padLost){
      this.pending=this.pending.filter(c=>{
        if(c.padEpoch!==loss.epoch)return true;
        // Aggregate Heavy stayed held exactly through disconnection. Its sole
        // press remains live if a keyboard/mouse/touch source now carries it.
        if(loss.heavy==='continued'&&c.kind==='heavy'&&!c.released){delete c.padEpoch;return true;}
        return false;
      });
      if(loss.heavy==='lost'&&this.current?.motion.family==='charge'&&!this.current.releaseRequested)this.end('interrupted');
    }
    if(!f.running||f.x!==this.lastInputX)this.runAttackUsed=false;
    if(f.x&&f.x!==this.lastInputX){this.facingBefore=p.dir;this.turn=direction(f.x);this.turnAge=.43;}
    this.lastInputX=f.x;
    if(f.events){
      for(const e of f.events){
        if(e.kind==='heavy-cancel'){
          // Discard the preceding uncommitted press, not real releases or
          // unrelated buffered commands. Paid actions already in flight stay real.
          for(let i=this.pending.length-1;i>=0;i--){
            const c=this.pending[i];
            if(c.kind==='heavy'&&!c.released){this.pending.splice(i,1);break;}
          }
          if(this.current?.motion.family==='charge'&&!this.current.releaseRequested)this.end('interrupted');
          continue;
        }
        if(e.kind==='heavy-release'){
          // A release belongs to the newest still-pending press, not an earlier charged attack.
          const queued=[...this.pending].reverse().find(c=>c.kind==='heavy'&&!c.released);
          if(queued)queued.released=true;
          else if(this.current?.motion.family==='charge'){
            if(this.book.classId==='mage'&&e.x)this.player.dir=this.current.direction=direction(e.x,this.current.direction);
            this.current.releaseRequested=true;
          }
          continue;
        }
        // An empty slot is not a pending attack. It must not claim this
        // sample or a place ahead of a real follow-up in the buffer.
        if(e.kind==='execute'&&!executionTarget(p,this.enemies))continue;
        const taps=e.kind==='light'?e.manualDirections:undefined;
        const manualBloodMoon=taps?.at(-2)==='up'&&taps.at(-1)==='down'&&this.bloodMoonFinisherReady();
        // A horizontal double tap that is still held is the sprint command,
        // not the released direction chord for a manual cast. In either case
        // a rejected manual cast must not eat the player's ordinary J edge.
        const sprintLight=e.kind==='light'&&e.x!==0&&(e.running??(f.running&&e.x===f.x));
        const last=taps?.at(-1),prev=taps?.at(-2);
        // Base slots use released chords: normal movement + J must remain an ordinary attack.
        const legacySlot=!this.book.profession&&!e.x&&!e.y&&last&&prev
          ?LEGACY_SLOT_COMMANDS.findIndex(seq=>seq[0]===prev&&seq[1]===last):-1;
        const manualId=taps&&this.book.profession&&!sprintLight?manualProfessionSkill(this.book.profession,taps)
          :legacySlot>=0?this.book.equipped[legacySlot]??undefined:undefined;
        const manual=this.skillFor(null,manualId);
        const manualCost=manual?skillCost(manual):undefined;
        const manualSkill=manual&&manualCost&&(this.isBloodMoonCommand(null,manual)||
          (((p.cooldowns[manual.id]??0)<=BUFFER||this.repriseFor(manual))&&p[manualCost.kind]>=Math.round(manualCost.amount*.9)&&canPayProfessionArt(p,manual)))
          ?manualId:undefined;
        const slot=manualBloodMoon?4:e.slot,kind=manualBloodMoon||manualSkill?'skill':e.kind==='heal'?'drink':e.kind;
        const validSkill=this.skillFor(slot,manualSkill);
        const bloodMoonCut=kind==='skill'&&this.isBloodMoonCommand(slot,validSkill);
        if(kind==='skill'&&!validSkill&&!bloodMoonCut)continue;
        if(e.kind==='dodge'||e.kind==='parry'){
          if(!this.readyEscape(e.kind))continue;
          // Defensive intent explicitly interrupts stale offensive buffer.
          this.pending=[];
        }
        // A held press takes the next light slot from a released tap. It
        // cannot charge the earlier tap or move ahead of a different command.
        const committedFinisher=this.current===this.normalAction&&this.current?.motion.heavyContact===true;
        const replacesLight=kind==='light'&&e===lastLight&&(f.light||committedFinisher)&&this.pending.at(-1)?.kind==='light';
        const priority=kind==='execute'||bloodMoonCut||kind==='skill'&&validSkill?.ultimate&&!(p.cooldowns[validSkill.id]>STEP)&&this.canAfford(validSkill);
        if(priority||replacesLight||this.pending.length<combatBalance.inputBufferCapacity){
          const normalBuffer=kind==='light'&&committedFinisher&&!this.current?.released ? .29 : BUFFER;
          const c:Command={kind,x:e.x,y:kind==='light'||kind==='heavy'?0:kind==='skill'
            ?aimsDepth(validSkill)?(e.depth??(e.kind==='skill'?0:f.y)):validSkill?.effect==='steerable-chain'?f.y:0:e.y,slot,manualSkill,
            manualBloodMoon:manualBloodMoon?true:undefined,left:normalBuffer,pressed:true,
            ...(sprintLight?{sprint:true}:{})};
          if(kind==='skill'||kind==='dodge')c.follow=this.classFollows.choose(this.time,p,kind==='dodge'?'dodge':validSkill?.id,e.x,c.y);
          if(kind==='skill')c.reprise=this.repriseFor(validSkill);
          if(e.padEpoch!==undefined)c.padEpoch=e.padEpoch;
          if(c.kind==='light'){
            if(e===lastLight)c.lightPress=this.lightPress;
            if(rearGuard)c.afterRearGuard=rearGuard;
          }
          const a=this.current;
          // Recall the catch at the key edge, not an enemy hit we have not
          // seen yet. A buffered early Needle must never sell the shell.
          if(c.kind==='skill'&&this.mirrorDirection(c.x,c.y)&&a&&this.caughtMirrorCasts.has(a))c.afterMirrorCatch=a;
          if(priority){
            // A ready awakening may cancel a roll even when a previously
            // buffered guard cannot. Dispatch the dedicated edge immediately.
            this.pending.unshift(c);
            if(this.pending.length>combatBalance.inputBufferCapacity)this.pending.pop();
          }else if(replacesLight)this.pending[this.pending.length-1]=c;
          else this.pending.push(c);
        }
      }
      return;
    }
    const escape=f.dodge&&this.readyEscape('dodge')?'dodge':f.parry&&this.readyEscape('parry')?'parry':null;
    if(escape)this.pending=[];
    // A tap can start and end entirely inside one rendered frame. Retain the
    // chord in action order (e.g. rising heavy then chase jump), including
    // edges that share the same fixed sample.
    const edges:Intent[]=[];
    if(escape)edges.push(escape);
    if(f.execute&&executionTarget(p,this.enemies))edges.push('execute');
    if(f.heal)edges.push('drink');
    const requestedSkill=this.skillFor(f.skill,f.manualSkill);
    if(requestedSkill||this.isBloodMoonCommand(f.skill,requestedSkill))edges.push('skill');
    if(f.heavyPressed)edges.push('heavy');
    if(f.jump)edges.push('jump');
    if(f.lightPressed&&!f.manualSkill)edges.push('light');
    if(edges.length){
      const rest=this.pending.filter(c=>!edges.includes(c.kind));
      const heldEscape=rest.filter(c=>c.kind==='dodge'||c.kind==='parry');
      const a=this.current,catchRead=this.mirrorDirection(f.x,0)&&a&&this.caughtMirrorCasts.has(a)?a:undefined;
      const next=edges.map(kind=>({kind,x:f.x,y:kind==='light'||kind==='heavy'||kind==='skill'&&requestedSkill?.effect!=='steerable-chain'&&!aimsDepth(requestedSkill)?0:f.y,slot:f.skill,manualSkill:kind==='skill'?f.manualSkill:undefined,left:BUFFER,released:f.heavyReleased,pressed:true,
        ...(kind==='light'?{lightPress:this.lightPress}:{}),
        ...(kind==='skill'?{reprise:this.repriseFor(requestedSkill)}:{}),
        ...(kind==='light'&&rearGuard?{afterRearGuard:rearGuard}:{}),
        ...(kind==='skill'||kind==='dodge'?{follow:this.classFollows.choose(this.time,p,kind==='dodge'?'dodge':requestedSkill?.id,f.x,kind==='dodge'?f.y:0)}:{}),
        ...(kind==='skill'&&catchRead?{afterMirrorCatch:catchRead}:{})}));
      // An ordinary light tap cannot erase a buffered skill or escape.
      this.pending=[...heldEscape,...next.filter(c=>c.kind!=='light'),...rest.filter(c=>!heldEscape.includes(c)),...next.filter(c=>c.kind==='light')].slice(0,2);
    }
    if(f.heavyReleased){
      if(this.current?.motion.family==='charge'){
        if(this.book.classId==='mage'&&f.x)this.player.dir=this.current.direction=direction(f.x,this.current.direction);
        this.current.releaseRequested=true;
      }
      const heavy=this.pending.find(c=>c.kind==='heavy');if(heavy)heavy.released=true;
    }
  }
  private step(dt:number,start:number){
    this.time+=dt;const p=this.player;
    // Input is sampled from the previous rendered frame. Preserve its last
    // advertised execution edge through this step's pre-dispatch timer tick.
    const queued=this.pending[0]?.kind;
    if((queued==='execute'||queued==='light'&&this.autoExecute)&&this.allowed(queued)){
      const target=executionTarget(p,this.enemies);
      if(target&&target.statuses.bossCollapse<=dt+1e-7)target.statuses.bossCollapse=dt+STEP;
    }
    const transition=this.enemies.some(a=>!a.dead&&a.statuses.bossTransition>0);
    const entering=this.enemies.some(a=>!a.dead&&a.statuses.entering>0)&&
      !this.enemies.some(a=>!a.dead&&!a.statuses.temporary&&!(a.statuses.entering>0));
    const hold=transition||this.foes.betweenWaves||entering;
    if(!hold){
      this.bloodMoonRemaining=Math.max(0,this.bloodMoonRemaining-dt);
      this.bloodMoonCooldown=Math.max(0,this.bloodMoonCooldown-dt);
    }
    for(const a of [p,...this.enemies]){
      a.previous=foot(a);a.poseTime+=dt;
      if(!a.dead){
        // Element timers already present at the start of this step age before new contacts.
        this.vitals(a,dt,transition&&a===p);
        if(a!==p&&!(a.statuses.bossTransition>0)&&advanceBuildup(a,dt)){
          this.hit(a,{attacker:p,move:'status_ignite',element:'fire',dir:p.dir,amount:this.book.stats.attack*combatBalance.buildup.fire.power,
            poise:0,piercesGuard:true,secondary:true});
        }
      }
      else if(a.statuses.deathDrift>0){
        // A killing blow still transfers momentum to the falling body. Dead
        // targets are excluded from every combat query throughout the recoil.
        a.statuses.deathDrift=Math.max(0,a.statuses.deathDrift-dt);
        a.x=clamp(a.x+a.vx*dt,38,this.width-38);a.vx*=Math.exp(-7*dt);
        if(a.z>0||a.vz>0){a.vz-=1220*dt;a.z=Math.max(0,a.z+a.vz*dt);if(!a.z)a.vz=0;}
        if(!a.statuses.deathDrift){a.vx=0;a.vz=0;a.z=0;}
      }
    }
    this.turnAge=Math.max(0,this.turnAge-dt);if(!this.turnAge)this.turn=0;
    if(!hold&&!this.complete){
      this.comboTime=this.comboTime-dt<1e-7?0:this.comboTime-dt;if(!this.comboTime){this.combo=0;this.comboDamage=0;}
      this.style.tick(dt,this.comboTime>0);
    }
    if(!hold){this.chainTime=Math.max(0,this.chainTime-dt);if(!this.chainTime)this.chain=0;}
    this.updateRebound(dt);
    // A cooldown beyond this request's remaining buffer can't resolve.
    // Drop only that impossible edge so it can't swallow a later legal one.
    // A skill or defense that can be ready in time keeps its queue priority.
    let waitingForCooldown=false;
    while(this.pending.length){
      const queued=this.pending[0];
      const skill=queued.kind==='skill'?this.skillFor(queued.slot,queued.manualSkill):undefined;
      if(queued.kind==='skill'){
        if(this.isBloodMoonCommand(queued.slot,skill))break;
        if(!skill){this.pending.shift();continue;}
      }
      // A ready but unaffordable mage spell still reports the shortfall.
      // It doesn't spend the very beat of an explicitly pressed, legal J.
      const fallback=this.pending[1];
      if(skill?.classId==='mage'&&!p.cooldowns[skill.id]&&fallback?.kind==='light'&&fallback.pressed&&
        this.allowed('skill',queued)&&this.allowed('light',fallback)&&p.mana<skillCost(skill).amount){
        this.resourceTip('mana',skill.id);this.pending.shift();continue;
      }
      // If the drink is ready to be interpreted but cannot start, don't make
      // a nonexistent animation consume the next independently legal edge.
      if(queued.kind==='drink'&&this.allowed('drink')&&!this.canDrink()){
        this.pending.shift();continue;
      }
      const cooldown=queued.kind==='dodge'?p.cooldowns.dodge:
        queued.kind==='parry'?p.cooldowns.parry:skill?p.cooldowns[skill.id]:0;
      const recast=this.recastFor(skill);
      // A second tap can arrive while the first blade is still approaching.
      // Keep it only for this stroke, within the regular buffer. A different
      // command behind a still unconfirmed tap takes priority on a miss.
      if(cooldown&&!recast&&skill&&this.bodyArts.chain?.skillId!==skill.id&&this.current?.motion.id===skill.id&&(Object.hasOwn(RECAST_SPECS,skill.id)||skill.id==='assassin_signature'||skill.id==='paladin_signature'||skill.id==='mage_signature')
        &&this.current.age<activeEnd(this.current.motion)&&this.pending.length===1&&!this.complete){
        waitingForCooldown=true;break;
      }
      if(!cooldown||skill&&this.bodyArts.chain?.skillId===skill.id||queued.reprise&&queued.reprise===this.repriseFor(skill)||recast){
        // A grounded skill owns its buffered edge until touchdown. Authored
        // plunges and airborne mobility retain their own trajectory.
        if(skill&&!recast&&p.z>0&&!p.stagger&&!p.statuses.down&&!skill.ultimate&&!skill.airBonus&&
           !['blink','plunge','profession-quake'].includes(skill.effect)&&skill.style!=='dive'&&
           this.allowed('skill',queued)&&this.canAfford(skill)){
          this.dive();queued.left=BUFFER+dt;waitingForCooldown=true;
        }
        break;
      }
      // Only reserve priority if this cooldown can really reach zero on a
      // remaining fixed step. Timer subtraction can leave a tiny positive
      // residual on the nominal boundary; do not stall a ready next key.
      if(cooldown<=queued.left+.00001){
        if(!skill)break; // Dodge/parry already defer at their original readiness gate.
        let residual=cooldown;
        for(let ticks=Math.round(queued.left/STEP);ticks>0&&residual>0;ticks--)residual-=STEP;
        if(residual<=0){waitingForCooldown=true;break;}
      }
      this.pending.shift();
    }
    const cmd=this.pending[0];
    if(cmd){
      if(!waitingForCooldown&&this.allowed(cmd.kind,cmd)){this.pending.shift();this.command(cmd);}
      for(const queued of this.pending)queued.left-=dt;
      this.pending=this.pending.filter(queued=>queued.left>=-.00001);
    }else this.advanceHeldLight();
    const oldDepth=p.y;
    this.playerStep(dt);
    this.crossing.track(p,this.enemies,oldDepth,this.intent.y,this.time);
    this.foes.update(dt,this.time);this.fx.update(dt);this.roomPressure?.tick(dt);
    for(const a of this.enemies){
      if(a.dead)continue;
      const burning=this.burns.get(a.uid);
      if(burning&&a.statuses.burn<=0)this.burns.delete(a.uid);
      else if(burning&&this.time>=burning.next){burning.next+=.52;this.hit(a,burning.hit);}
    }
    for(let i=this.enemies.length-1;i>=0;i--){const e=this.enemies[i];if(e.dead&&e.statuses.temporary&&e.poseTime>.72){this.foes.forget(e.uid);this.enemies.splice(i,1);}}
    let skillHeld=false;
    if(this.bodyArts.isHolding){
      const id=this.bodyArts.moveId,slot=this.slotFor(id!);
      const extra=slot<0?this.additionalArts.findIndex(s=>s.id===id):-1;
      const key=extra>=0?auxiliaryStart+extra:slot;
      skillHeld=this.current?.manual?this.intent.light:key>=0&&!!((this.intent.heldSlots??0)&(1<<key));
    }
    this.bodyArts.update(this,this.book,dt,this.current??undefined,this.intent.x,this.intent.y,skillHeld,this.fx);
    if(this.events.length!==start){
      this.boons?.resolve(this,this.fx,this.book,this.events,start);
      if(this.config.training)this.trainingMeter.record(this.events.slice(start),dt,this.combo,
        id=>this.castNames.get(id)??this.library.get(id)?.name??(id==='status_ignite'?'灼烧':'追击'));
    }else if(this.config.training){
      this.trainingMeter.record([],dt,this.combo,id=>id);
    }
    const incoming=this.foes.nextWave();
    if(incoming!==undefined)this.emit('message',{actorId:p.uid,kind:'encounter-wave',amount:incoming+1,text:'第 '+(incoming+1)+' 波'});
    if(!this.complete&&this.enemies.length&&!this.foes.pendingWaves&&!this.foes.field.pendingBlast&&this.enemies.every(e=>e.dead||!!e.statuses.temporary)){
      this.complete=true;this.roomPressure?.stop();for(const e of this.enemies)if(e.statuses.temporary){e.dead=true;e.hp=0;pose(e,'dead');}
      this.fx.clear();this.emit('clear',{actorId:p.uid,kind:'room_clear'});
    }
  }
  private advanceHeldLight(){
    const hold=this.lightHold,p=this.player;
    if(!hold||!this.intent.light)return;
    if(p.stagger>0||p.dead||p.statuses.down>0){this.lightHold=undefined;return;}
    if(hold.eligible===undefined){
      if(!this.allowed('light'))return;
      hold.eligible=this.time;
    }
    if(this.time-hold.eligible+1e-6<(hold.air?.20:.30))return;
    this.lightHold=undefined;
    if(hold.air&&this.book.classId==='swordsman'){
      if(p.z>1){const job=p.profession;this.begin(job&&job!=='elementalist'?professionMovementMove(job,'air',2):airChain[2],p.dir);this.dive();}
      return;
    }
    this.startCharge(p.dir,true);
  }
  private startCharge(dir:Direction,fromLight=false,released=false){
    const p=this.player,mage=this.book.classId==='mage';
    if(mage&&p.mana<6){this.resourceTip('mana');return;}
    if(!mage&&p.stamina<9){this.resourceTip('stamina');return;}
    const job=p.profession, profile=job&&professionChargeProfiles[job];
    const m=castMotion(job?job+'_gather':mage?'mage_charge':'sword_charge',profile?.name??(mage?'合棱凝光':'抱锋'),0,1.15,.03);m.family='charge';
    const a=this.begin(m,dir);a.releaseRequested=released;
    if(job)this.emit('sound',{...foot(p),actorId:p.uid,moveId:m.id,kind:'charge-rise',duration:CHARGE_SECONDS});
    if(fromLight)this.heldCharge=a;
  }
  private updateRebound(dt:number){
    const p=this.player,s=p.statuses,rule=combatBalance.rebound;
    if(s.reboundWindow>0){
      if(this.intent.dodgeHeld&&!(p.cooldowns.rebound>0)){
        s.rebound=rule.hold;s.reboundWindow=0;p.stagger=p.vx=p.vy=p.vz=p.z=0;
        s.stand=0;s.down=p.invulnerable=rule.hold;this.pending=[];this.lightHold=undefined;
        this.emit('action',{...foot(p),actorId:p.uid,kind:'rebound',phase:'start',duration:rule.hold});return;
      }else s.reboundWindow=Math.max(0,s.reboundWindow-dt);
    }
    if(!(s.rebound>0))return;
    this.pending=[];
    if(!this.intent.dodgeHeld||s.rebound<=dt+1e-7){
      s.rebound=s.down=0;s.stand=rule.rise;p.invulnerable=rule.rise;p.cooldowns.rebound=rule.cooldown;
      this.emit('action',{...foot(p),actorId:p.uid,kind:'rebound',phase:'rise',duration:rule.rise});
    }else{
      s.rebound-=dt;
      s.down=p.invulnerable=s.rebound;
    }
  }
  private vitals(a:ActorViewState,dt:number,pauseBuffsNow:boolean){
    // A break earned on the phase-crossing hit resumes after the unplayable interval.
    const pauseCollapse=a.statuses.bossTransition>0&&a.statuses.bossCollapse>0;
    for(const k of temporaryTimers){
      if(!(a.statuses[k]>0)||(pauseBuffsNow&&pauseBuffs.has(k)))continue;
      if(pauseCollapse&&(k==='bossCollapse'||k==='breakGuard'||k==='opening'))continue;
      a.statuses[k]=a.statuses[k]-dt<1e-7?0:a.statuses[k]-dt;
    }
    if((a.boss||a.elite||a.tier==='elite')&&a.poise<=0&&!a.dead&&!(a.statuses.bossCollapse>0))a.poise=a.maxPoise;
    if(a.statuses.slow>0)this.updateFrost(a,dt);
    for(const k of Object.keys(a.cooldowns)){
      const accelerated=a===this.player&&this.library.has(k)&&!this.library.get(k)?.ultimate;
      a.cooldowns[k]=Math.max(0,a.cooldowns[k]-dt*(accelerated?1+this.style.cooldown:1));
    }
    if(a.statuses.otgBounced&&!(a.statuses.down>0)&&!(a.statuses.stand>0)&&a.z===0)a.statuses.otgBounced=0;
    a.invulnerable=Math.max(0,a.invulnerable-dt);a.hitFlash=Math.max(0,a.hitFlash-dt);if(!pauseCollapse)a.stagger=a.stagger-dt<1e-7?0:a.stagger-dt;
    if(!a.statuses.wardTime)a.statuses.ward=0;
    if(!a.statuses.guard)a.statuses.counter=0;
    if(a.team==='player'){
      if(!a.statuses.parryImprint)this.parryImprintSource=undefined;
      if(!(a.statuses.staminaDelay>0))a.stamina=Math.min(a.maxStamina,a.stamina+this.book.stats.staminaRegen*dt);
      if(!(a.statuses.manaDelay>0))a.mana=Math.min(a.maxMana,a.mana+this.book.stats.manaRegen*dt);
    }
    const beforeX=a.x,recoil=this.riposteRecoil;
    const rawX=a.x+a.vx*dt;
    a.x=clamp(rawX,38,this.width-38);a.y=clamp(a.vy*dt+a.y,332,566);
    const followsParry=recoil?.target===a&&a.vx===recoil.velocity;
    if(followsParry)recoil.distance+=a.x-beforeX;
    // DNF-style wall bounce when a staggered/airborne non-boss enemy slams hard into an arena edge.
    if(a.team==='enemy'&&!a.dead&&!a.boss&&!a.statuses.anchor&&!(a.statuses.wallBounced>0)&&(rawX<=38||rawX>=this.width-38)&&Math.abs(a.vx)>=240&&(a.stagger>0||a.z>4)){
      const inward=rawX<=38?1:-1;
      a.vx=inward*Math.min(280,Math.abs(a.vx)*.62);
      a.vz=Math.max(a.vz,290);a.z=Math.max(a.z,12);
      a.stagger=Math.max(a.stagger,.48);
      a.statuses.wallBounced=1.6;
      this.style.bonus(25);
      this.emit('land',{...foot(a),actorId:a.uid,kind:'wall-bounce',dir:inward});
    }
    a.vx*=Math.exp(-8*dt);a.vy*=Math.exp(-8*dt);
    if(followsParry)recoil.velocity=a.vx;
    // The downstroke owns its whole arc, including the landing event.
    const kind=a===this.player&&this.current&&!this.current.released?this.current.recast?.kind:undefined;
    if(kind==='slam'||kind==='quake-slam'||a===this.player&&this.awakening)return;
    if(a.z>0||a.vz>0){
      const grav=a.team==='player'?1270:((a.stagger>0||a.statuses.juggles>0)&&a.vz<=0?880:1180);
      a.vz-=grav*dt;a.z+=a.vz*dt;
      if(a.z<=0){
        a.z=0;a.vz=0;a.statuses.land=.105;
        if(a.team==='player'){this.aerial=0;a.statuses.chase=0;this.emit('land',{...foot(a),actorId:a.uid});}
        else if(a.statuses.juggles){if(a.statuses.juggles>=5||a.statuses.slam){a.statuses.launchGuard=.52;a.statuses.down=.20;a.statuses.stand=.36;}a.statuses.juggles=0;a.statuses.slam=0;}
      }
    }
  }
  private presentGroundLesson():CombatSnapshot['groundLesson']{
    const a=this.current,p=this.player;
    if(!a||p.dead||this.complete||p.z>1||!groundChain.includes(a.motion)||p.stagger>0||p.statuses.down>0||p.statuses.stand>0)return undefined;
    if(a.motion===groundChain[3]&&this.groundedChaseActions.has(a)&&this.chaseTarget&&!this.chaseTarget.dead&&
      !this.pending.length&&this.allowed('jump'))return 'chase';
    if(a.motion!==groundChain[5]&&this.groundedConfirmActions.has(a))return 'link';
    // Startup is not a miss, and anything that actually touched (including a
    // guard) should not tell the player to aim again.
    if(a.released&&!a.hit&&a.age>=activeEnd(a.motion)&&!this.allowed('light'))return 'miss';
    return undefined;
  }
  private slotFor(id:string){
    if(id===this.freeTechnique?.id)return freeSlot;
    if(id===this.additionalArts.at(-1)?.id)return signatureSlot;
    const index=this.book.reserveSkills?.indexOf(id)??-1;
    return index>=0?reserveStart+index:this.book.equipped.indexOf(id);
  }
  private boundSkill(id:string):SkillDefinition|undefined{
    return this.slottedSkill(this.slotFor(id))??this.additionalArts.find(skill=>skill.id===id);
  }
  private cancelCost(s:SkillDefinition){
    const a=this.current;
    if(!a||s.ultimate||a.spell?.ultimate)return 0;
    if(a.motion.family!=='light'&&a.motion.family!=='heavy'&&(!a.spell||!this.library.has(a.spell.id)))return 0;
    if(a.lastContact!==undefined&&this.time-a.lastContact<=combatBalance.preciseCancel+1e-7)return 0;
    return (this.book.classId==='mage'?this.player.maxMana:this.player.maxStamina)*combatBalance.cancelFraction;
  }
  private canAfford(s:SkillDefinition){
    const cost=skillCost(s);
    return this.player[cost.kind]>=cost.amount+this.cancelCost(s)&&canPayProfessionArt(this.player,s);
  }
  private readonly readyFollow=(id:string)=>{
    const s=this.boundSkill(id);
    return s&&!(this.player.cooldowns[id]>0)&&this.canAfford(s)?s:undefined;
  };
  private presentFollow(lesson:CombatSnapshot['groundLesson']):CombatSnapshot['followUp']{
    const p=this.player,a=this.current;
    if(this.awakening||this.complete||p.dead||p.stagger>0||p.statuses.down>0||p.statuses.stand>0||this.pending.length)return;
    if(p.statuses.riposte>0&&this.riposteTarget&&!this.riposteTarget.dead&&p.z<=1&&this.allowed('light')){
      const dx=(this.riposteTarget.x-p.x)*p.dir;
      if(dx>=-20&&dx<=(p.classId==='mage'?370:160)&&Math.abs(this.riposteTarget.y-p.y)<=50&&!executionTarget(p,this.enemies))
        return {name:'招架反击',control:'light',remaining:p.statuses.riposte};
    }
    if(a&&this.closeFollowContacts.has(a)&&this.allowed('light'))
      return {name:'贴锋追斩',control:'light',remaining:lengthOf(a.motion)-a.age};
    if(a&&lesson==='chase')
      return {name:'挑空追击',control:'jump',remaining:Math.min(p.statuses.chase,lengthOf(a.motion)-a.age)};
    if(this.recast&&this.recast.until>this.time&&this.boundSkill(this.recast.skillId)){
      return {name:this.recast.label,skill:this.recast.skillId,remaining:this.recast.until-this.time,free:true};
    }
    return this.classFollows.preview(this.time,p,this.readyFollow,!(p.cooldowns.dodge>0)&&p.stamina>=DEFENSE.dodgeCost);
  }
  private presentMirrorCounter():CombatSnapshot['mirrorCounter']{
    const a=this.current,p=this.player;
    if(a?.motion.id!=='ice_mirror'||p.dead||this.complete||p.stagger>0||p.statuses.down>0||p.statuses.stand>0||
      canCancel(a.motion,a.age,a.hit,'skill',false))return undefined;
    const needle=this.boundSkill('rime_bolt');
    if(!needle||p.cooldowns[needle.id]>STEP||p.mana<skillCost(needle).amount)return undefined;
    // From the actual paid windup, teach the choice before the short contact.
    // Only a true bound, fully absorbed hit may turn that advice into "ready".
    if(!a.released)return 'prepare';
    if(!(p.statuses.ward>0&&p.statuses.wardTime>STEP))return undefined;
    // An earlier buffered action still owns the next decision; don't offer a paid branch it would block.
    return this.caughtMirrorCasts.has(a)?this.pending.length?undefined:'ready':'prepare';
  }
  private mirrorCanPlant(){return this.player.z===0&&this.current?.start.z===0;}
  private mirrorDirection(x:number,y:number):boolean{
    return !!(x&&!y||y&&!x&&this.mirrorCanPlant());
  }
  private mirrorColdBranch(c:Command):boolean{
    const a=this.current,p=this.player;
    // Spend real remaining ward only on an intentional option after this
    // mirror's own catch: one axis names either the existing level needle
    // or, on ground, the existing planted fence. Before the hit, after the
    // recovery gate, and diagonally the normal protected shot still wins.
    return !!(a&&c.afterMirrorCatch===a&&p.statuses.ward>0&&p.statuses.wardTime>0&&
      c.kind==='skill'&&this.mirrorDirection(c.x,c.y)&&this.slottedSkill(c.slot)?.id==='rime_bolt'&&
      !canCancel(a.motion,a.age,a.hit,'skill',false));
  }
  private allowed(k:Intent,cmd?:Command){
    if(this.awakening)return false;
    const p=this.player,m=this.current;if(p.stagger>0||p.statuses.down>0||p.statuses.stand>0)return false;
    if(k==='skill'&&cmd&&this.bodyArts.chain&&this.skillFor(cmd.slot,cmd.manualSkill)?.id===this.bodyArts.chain.skillId)
      return !m||m.spell?.id===this.bodyArts.chain.skillId&&m.age>=.16;
    if(k==='execute')return !m||m.released;
    if(k==='skill'){
      const slot=cmd?.slot??null,skill=this.skillFor(slot,cmd?.manualSkill);
      if(skill?.ultimate||this.isBloodMoonCommand(slot,skill))return true;
    }
    if((k==='jump'&&p.z>0)||(k==='dodge'&&p.cooldowns.dodge>0)||(k==='parry'&&p.cooldowns.parry>0))return false;
    if(m&&p.statuses.cleanStep>0&&['dodge','mage_blink'].includes(m.motion.id)&&m.age>=.15&&(k==='light'||k==='skill'))return true;
    if(m?.motion.id===closeFollowArt&&(k==='light'||k==='heavy'||k==='skill')){
      // Spend the remainder of this slash on a miss or an intact guard.
      // A confirmed cut earns only the quick J continuation, not a free spell cancel.
      return m.age+1e-6>=lengthOf(m.motion)||
        k==='light'&&this.closeFollowContacts.has(m)&&canCancel(m.motion,m.age,true,k,false);
    }
    if(k==='light'&&m){
      if(m.motion.family==='charge')return false;
      if(m===this.normalAction&&m.released&&cmd?.pressed){
        // Only a new press gets the normal-to-normal link. A held J still
        // needs the authored recovery before beginning its charge clock.
        if(m.spell){
          // A ranged release can hit after the shooter begins recovering.
          // The actual contact opens a quicker press, but never eats the
          // visible throw and first two follow-through cels.
          const broad=m.spell.effect==='orb',split=m.spell.effect==='fan';
          const elapsed=m.age-m.motion.startup;
          if(elapsed+1e-6>=(m.hit?(broad?.064:split?.054:.050):m.motion.active))return true;
          return false;
        }
        if(!m.hit&&m.age+1e-6>=activeEnd(m.motion))return true;
      }
    }
    if(k==='light'&&m&&this.book.classId==='mage'&&m.motion.family==='light'){
      const recover=m.spell?.effect==='orb'?.215:m.spell?.effect==='fan'?.165:.133;
      if(m.age<m.motion.startup+recover)return false;
    }
    if(m&&(k==='dodge'||k==='parry')&&m.motion.family==='charge')return true;
    if(m&&(k==='dodge'||k==='parry')&&m.released&&m.age>=m.motion.startup&&
      (m.motion.family!=='defense'||k==='dodge'&&p.statuses.guard>0))return true;
    if(m&&k==='skill'){
      // Finish the cutting pass before reversing. Never cancel the
      // return sweep half way through the group.
      if(m.recast?.kind==='return-slash'&&m.age<activeEnd(m.motion))return false;
      if(m===this.normalAction&&m.lastContact!==undefined&&p.statuses.linkCount===2&&p.statuses.linkWindow>0&&
        m.age>=m.motion.startup+Math.min(.065,m.motion.active))return true;
      const branch=cmd&&this.recastFor(this.skillFor(cmd.slot,cmd.manualSkill));
      if(branch?.kind==='return-slash'&&branch.skillId===m.motion.id&&m.spell?.effect==='dash')
        return m.age+1e-6>=m.motion.startup+.12;
      if(branch&&m.age+1e-6>=m.motion.startup+STEP)return true;
      if(m.motion.family==='light'&&m.released)return true;
      if(m.spell&&this.library.has(m.spell.id))return !m.spell.ultimate&&m.released&&m.age+1e-6>=m.motion.startup+STEP;
    }
    return (cmd&&this.mirrorColdBranch(cmd))||!m||canCancel(m.motion,m.age,m.hit,k,!!this.chaseTarget&&!this.chaseTarget.dead&&p.statuses.chase>0);
  }
  private begin(m:Motion,dir:Direction,spell?:SkillDefinition,aimSide=false):Action{
    if(m.family!=='light')this.lightHold=undefined;
    const wasCancelled=!!this.current;
    if(this.current){
      const old=this.current;
      const softCancel=!!(old.hit&&old.spell&&spell&&old.spell.id!==spell.id&&!spell.ultimate&&old.motion.family!=='light');
      if(softCancel)this.style.bonus(35);
      this.emit('action',{...foot(this.player),actorId:'player',moveId:old.motion.id,phase:'cancel',kind:m.id,...(softCancel?{data:{softCancel:true}}:{})});
      this.dropGuard();
      if(old.hit&&['cast','defense','heavy'].includes(m.family)&&!(this.player.cooldowns.breath>0)){
        const refund=this.book.passives.relicOathWeave&&this.relicOathContacts.has(old)?this.book.passives.relicOathWeave:0;
        this.player.stamina=clamp(this.player.stamina+passive(this.book,'cancelRegen')+refund,0,this.player.maxStamina);this.player.cooldowns.breath=.65;
      }
    }
    const p=this.player;p.dir=dir;p.poseTime=0;this.turn=0;
    if(p.classId==='swordsman'&&p.z<=1&&(groundChain.includes(m)||p.profession&&PROFESSIONS[p.profession].chain.includes(m))){
      let nearest:ActorViewState|undefined,best=Infinity;
      for(const foe of this.enemies){
        if(foe.dead||foe.statuses.anchor||Math.abs(foe.z-p.z)>48)continue;
        const x=(foe.x-p.x)*dir,y=foe.y-p.y;
        if(x<=0||x>120||Math.abs(y)>64)continue;
        const score=x*x+y*y;
        if(score<best){nearest=foe;best=score;}
      }
      if(nearest){
        p.dir=dir=direction(nearest.x-p.x,dir);
        if(p.profession!=='priest')p.y=clamp(p.y+clamp(nearest.y-p.y,-16,16),332,566);
        // The snap happens before the blade exists. Don't sweep the space
        // the preparatory alignment just skipped.
        p.previous.y=p.y;
      }
    }
    if(spell&&p.z===0&&this.library.has(spell.id)&&(m.blade||spell.effect==='dash'||spell.effect==='spin')&&!spell.ultimate){
      const assist=combatBalance.depthAssist;
      let depth=0,best=Infinity;
      for(const e of this.enemies){
        const x=(e.x-p.x)*dir,y=e.y-p.y;
        if(e.dead||e.invulnerable>0||x<=0||x>assist.forward||Math.abs(y)>assist.tolerance)continue;
        const distance=x*x+y*y;
        if(distance<best){depth=y;best=distance;}
      }
      p.previous.y=p.y=clamp(p.y+clamp(depth,-assist.step,assist.step),332,566);
    }
    const reach=spell?.range??m.reach,depth=spell?.effect==='chain'?150:95;
    // A direction held on the pillar's cast edge lets the caster deliberately
    // place it ahead, not under a foe they just passed. Neutral casts and an
    // empty chosen side keep the existing close-contact lock.
    const front=aimSide&&spell?.id==='hearth_pillar'?
      this.fx.nearest(p,reach,depth,p,dir,e=>(e.x-p.x)*dir>=0):undefined;
    const target=front??this.fx.nearest(p,reach,depth);
    if(target&&p.profession&&m.id===p.profession+'_run_1'&&(p.profession==='assassin'||p.profession==='paladin')
        &&Math.abs(target.y-p.y)<=m.lane){
      // Continuing a real sprint cannot put the committed blade behind a nearby
      // foe before it becomes live. Space the planted boot, not the hitbox.
      const gap=(target.x-p.x)*dir;
      if(gap>=0)m={...m,travel:Math.min(m.travel,Math.max(0,gap-(p.profession==='paladin'?66:53)))};
    }
    if(m.blade&&!m.contact){
      const weapon=p.profession==='guardian'?'shield':p.profession==='priest'?'hammer':undefined;
      if(weapon)m={...m,contact:weapon};
    }
    if(m.contact==='shield'&&!m.waveHeight){
      const shieldStroke=m.shieldStroke??(m.blade==='rise'?'lift':m.blade==='heavy'||m.blade==='fall'?'drop':'drive');
      m={...m,blade:undefined,shieldStroke};
      if(p.statuses.shieldAway>0){
        const guardian=PROFESSION_RULES.guardian;
        m={...m,shieldStroke:'fist',unarmed:true,reach:m.reach*guardian.unarmedReach,travel:m.travel*guardian.unarmedTravel,
          launch:undefined,slam:undefined,heavyContact:undefined};
      }
    }
    const a:Action={motion:m,age:0,startedAt:this.time,direction:dir,start:foot(p),target:target?foot(target):{x:clamp(p.x+dir*Math.min(spell?.range??m.reach,240),38,this.width-38),y:p.y,z:0},
      ...(wasCancelled?{cancelled:true}:{}),hit:false,released:false,beat:0,hitIds:new Set(),previousSweep:-1,charge:0,releaseRequested:false,spell,rank:spell?this.book.skills[spell.id]||1:1,
      power:1,poise:m.poise,chargeX:0,chargeY:0};
    this.current=a;
    if(this.config.training)this.castNames.set(m.id,m.name);
    this.emit('action',{...foot(p),actorId:p.uid,moveId:m.id,kind:m.family,phase:'start',dir,text:m.name,duration:lengthOf(m),
      targetX:a.target.x,targetY:a.target.y,shieldStroke:m.shieldStroke,element:spell?.element??(p.classId==='mage'?'arcane':p.profession==='guardian'||m.contact==='hammer'?'physical':'sword'),data:{startup:m.startup,active:m.active,recovery:m.recovery}});
    return a;
  }
  private beginNormal(m:Motion,dir:Direction,nextStage:number,art?:SkillDefinition){
    const p=this.player;
    // A reaching stroke closes space until the shield rim or paired blades
    // can connect. Keep close-range follow-ups on the near side.
    if(p.z<=1&&(p.profession==='assassin'||p.profession==='guardian')&&m.travel>0){
      const knife=p.profession==='assassin',travel=m.travel+(knife?(nextStage===3||nextStage===5?20:12):10);
      const foe=this.fx.nearest(p,m.reach+travel,m.lane,p,dir,e=>(e.x-p.x)*dir>=0);
      if(foe){
        const gap=knife?46:54;
        m={...m,travel:Math.min(travel,Math.max(0,(foe.x-p.x)*dir-gap))};
      }
    }
    const action=this.begin(m,dir,art);
    const finalStage=this.player.profession?PROFESSIONS[this.player.profession].chain.length:this.book.classId==='mage'?mageNormals.length:0;
    action.normalStage=nextStage;
    action.refundsOnHit=nextStage===finalStage;
    this.normalAction=action;
    this.chain=nextStage;
    this.chainTime=PROFESSION_RULES.normal.chainWindow;
    return action;
  }
  private command(c:Command){
    const p=this.player,mage=this.book.classId==='mage';let face=direction(c.x||this.turn||p.dir,p.dir);
    if(c.kind==='execute'||c.kind==='light'){
      if(this.current?.motion.family==='charge')return;
      const vulnerable=(c.kind==='execute'||this.autoExecute)?executionTarget(p,this.enemies):undefined;
      if(vulnerable){
        const move=castMotion('boss_execute',mage?'星锁破誓':'破誓处决',mage?.13:.17,mage?.16:.13,mage?.36:.42);move.family='heavy';
        const spell=mage?makeArt('boss_execute','星锁破誓','beam','lightning',{range:144,width:48}):undefined;
        const action=this.begin(move,direction(vulnerable.x-p.x,p.dir),spell);
        action.targetUid=vulnerable.uid;action.target=foot(vulnerable);
        action.executionFinale=vulnerable.statuses.bossCollapse<=DEFENSE.execution.finale+1e-7;
        vulnerable.statuses.bossCollapse=Math.max(vulnerable.statuses.bossCollapse,move.startup+STEP*2);
        vulnerable.stagger=Math.max(vulnerable.stagger,.7);p.invulnerable=Math.max(p.invulnerable,.57);
        return;
      }
      if(c.kind==='execute')return;
      this.lightHold=this.intent.light&&c.lightPress===this.lightPress?{air:p.z>1}:undefined;

      const evade=this.evadeTarget;
      let lamp:{dx:number;dy:number;target:string}|undefined;
      const beforePursuit=p.dir;
      if(p.z<2&&p.statuses.cleanStep>0&&this.book.passives.rootImprintPursuit&&evade&&!evade.dead){
        const dx=evade.x-p.x,dy=evade.y-p.y;
        // Pursuit assists a neutral or agreed horizontal input. Never turn
        // a deliberate opposing strike into a lunge at the dodged attacker.
        if(Math.hypot(dx,dy*1.65)<=260&&(!c.x||dx*c.x>=0)){
          const from=foot(p);face=direction(dx,face);
          // Do not cross the attacker or steer a second follow-up on a held key.
          const x=clamp(p.x+face*clamp(Math.abs(dx)-(mage?145:64),0,66),38,this.width-38),
            y=clamp(p.y+clamp(dy,-34,34),332,566);
          if(!mage&&p.z===0&&p.statuses.dodgeDraw>0&&!p.statuses.riposte&&Math.hypot(x-from.x,y-from.y)>.5)
            lamp={dx:x-from.x,dy:y-from.y,target:evade.uid};
          else{
            p.x=x;p.y=y;
            if(Math.hypot(x-from.x,y-from.y)>.5)
              this.emit('action',{...from,actorId:p.uid,targetId:evade.uid,targetX:x,targetY:y,phase:'imprint-pursuit',moveId:'pursuit',dir:face});
          }
        }
        this.evadeTarget=undefined;
      }
      // Ground-only. Airborne J belongs to the player's launcher follow-up.
      if(p.statuses.riposte>0&&p.z<=1){
        const target=this.riposteTarget,reach=mage?370:160;
        // The parry's own push doesn't revoke its near-side facing permission.
        // Real geometry below always uses live feet, not the caught position.
        const recoil=this.riposteRecoil;
        const pushed=recoil&&recoil.target===target?recoil.distance:0;
        const m={...forms.heavy,...DEFENSE.counter,family:'light' as const,id:mage?'mage_riposte':'riposte',name:'趁隙反击'};
        if(target&&mage&&this.riposteFromMageWard&&c.pressed&&!c.x&&!target.dead&&target.invulnerable<=0){
          const rear=(target.x-p.x-pushed)*p.dir;
          // A fresh, directionless response only turns within the overlap
          // between the existing parry tolerance and old response tolerance.
          if(rear>=-48&&rear<-20&&Math.abs(target.y-p.y)<=50&&Math.abs(target.z-p.z)<=100)face=direction(target.x-p.x,face);
        }
        // A real L catch can admit shoulder overlap just past the facing.
        // Keep the true attacker on a fresh neutral response, but never
        // turn a deliberate move or let an old stagger buy a new window.
        const ringlessCatch=target?.definitionId==='ringless';
        if(target&&!mage&&this.riposteRearCatch&&c.pressed&&!c.x&&!this.intent.x&&!target.dead&&target.invulnerable<=0&&
          (!ringlessCatch||c.afterRearGuard===target&&target.statuses.opening>m.startup+STEP)){
          const rear=(target.x-p.x-pushed)*face;
          if(rear>=-48&&rear<-20&&Math.abs(target.y-p.y)<=m.lane+(ringlessCatch?12:0)){
            const toward=direction(target.x-p.x,face),feet=foot(p);
            // Use the original painted heavy arc at the current foot. This
            // never guarantees contact later or adds any reach/y/z padding.
            if(meleeContact(m,toward,target,feet,feet,0,1))face=toward;
          }
        }
        const iceCatch=!!(target&&!mage&&this.riposteFromIceCharge&&p.z===0&&target.z===0);
        const lane=target?target.y-p.y:0;
        const step=iceCatch&&c.pressed&&!c.x&&c.y*lane>0&&Math.abs(lane)>14
          ?clamp(p.y+Math.sign(lane)*Math.min(26,Math.abs(lane)-12),332,566)-p.y:0;
        // The guard can catch the shoulder farther across depth than the
        // blade can reach. Keep J ordinary there unless the player opts to
        // step in; the side cut gives up the original forward travel.
        const onLine=iceCatch?Math.abs(lane)<=50&&Math.abs(lane-step)<=m.lane:Math.abs(lane)<=50;
        if(target&&!target.dead&&(!target.boss||c.pressed)&&(target.x-p.x)*face>=-20&&(target.x-p.x)*face<=reach&&onLine){
          p.statuses.riposte=0;this.riposteTarget=undefined;this.riposteRecoil=undefined;this.riposteFromMageWard=false;
          this.riposteRearCatch=false;this.riposteFromIceCharge=false;
          const beam=mage?makeArt('mage_riposte','镜光反击','beam','lightning',{range:reach,width:39,power:DEFENSE.counter.power,poiseDamage:DEFENSE.counter.poise}):undefined;
          const motion=beam?{...m,name:beam.name,blade:undefined,travel:0}:step?{...m,name:'横踏反刃',travel:20}:m;
          const a=this.begin(motion,face,beam),imprint=this.parryImprintSource;
          if(step)a.chargeY=step;
          // A nearby enemy's ordinary poise break may own this J instead.
          if(imprint?.target===target&&!imprint.action&&p.statuses.parryImprint>0)imprint.action=a;
          if(mage){a.targetUid=target.uid;a.target=foot(target);}return;}
      }
      const profession=p.profession?PROFESSIONS[p.profession]:undefined;
      const runAttack=!mage&&p.z<=1&&(c.sprint||this.intent.running&&c.x===this.intent.x)&&c.x&&!this.runAttackUsed;
      if(profession&&(mage||p.z<=1&&!runAttack)){
        const index=this.chain%profession.chain.length;
        const move=profession.chain[index];
        const planted=p.profession==='priest'&&!c.x&&!this.intent.x&&!this.intent.y;
        const a=this.beginNormal(move,face,index+1,profession.normalArts?.[index]);
        // Match the actual input edge: movement resumes only while direction
        // is held, but a neutral J never spends a hidden forward step.
        if(planted)a.motion={...a.motion,travel:0};
        if(p.statuses.cleanStep>0){a.power=PROFESSION_RULES.normal.cleanStepDamage;p.statuses.cleanStep=0;}
        return;
      }
      if(mage){
        const i=this.chain%3,s=mageNormals[i],m=castMotion(s.id,s.name,[.067,.084,.10][i],.076,[.135,.15,.17][i]);m.family='light';
        const a=this.beginNormal(m,face,i+1,s);
        if(p.statuses.cleanStep>0){a.power=1.22;p.statuses.cleanStep=0;}
        return;
      }
      const air=p.z>1;let m:Motion,normal=false;
      if(air){
        const chased=this.chaseTarget;
        if(this.aerial===0&&c.pressed&&chased&&!chased.dead&&p.statuses.chase>0&&(
          c.x&&c.x===this.intent.x&&(chased.x-p.x)*c.x< -12||
          !c.x&&p.statuses.skyLift>0&&c.y&&c.y===this.intent.y&&(chased.y-p.y)*c.y< -12)){
          // The paid launcher can be left with a deliberate sideways first
          // cut. The original reverse-X escape keeps its broader scope.
          p.statuses.chase=0;this.chaseTarget=undefined;
        }
        const stage=Math.min(2,this.aerial++);
        m=p.profession&&p.profession!=='elementalist'?professionMovementMove(p.profession,'air',stage):airChain[stage];
      }
      else if(p.statuses.dodgeDraw>0){m=forms.draw;p.statuses.dodgeDraw=0;}
      else if(runAttack){m=p.profession&&p.profession!=='elementalist'?professionMovementMove(p.profession,'run'):forms.lunge;this.runAttackUsed=true;this.chain=this.chainTime=0;}
      else if(!this.chainTime&&c.x&&this.turnAge>0&&c.x!==this.facingBefore){m=forms.pivot;this.turnAge=0;}
      else {m=groundChain[this.chain];normal=true;}
      const a=normal?this.beginNormal(m,face,(this.chain+1)%groundChain.length):this.begin(m,face);
      if(m===groundChain[5]&&c.pressed&&!c.x&&!c.y){
        // A deliberate neutral sixth tap loads the rear heel. Repeating J
        // or asking for a direction keeps the original pressure step.
        // Read available room once, so backing against a wall can't mint reach.
        const backSpace=face===1?p.x-38:this.width-38-p.x;
        this.finisherLoad.set(a,Math.max(0,Math.min(22,backSpace-3)));
      }
      if(m===forms.draw&&lamp){
        this.lampSteps.set(a,lamp);
        a.variant=beforePursuit===face?'lamp-pursuit':'lamp-pursuit-turn';
      }
      if(m===forms.draw&&p.statuses.cleanStep>0){a.power=1.24;p.statuses.cleanStep=0;}
      if(m.landing)this.dive();return;
    }
    if(c.kind==='heavy'){
      this.lightHold=undefined;
      this.startCharge(face,false,!!c.released||!this.intent.heavy);
      return;
    }
    if(c.kind==='skill'){
      const s=this.skillFor(c.slot,c.manualSkill);
      if(this.isBloodMoonCommand(c.slot,s)){this.castBloodMoonFinisher(!!(c.manualSkill||c.manualBloodMoon));return;}
      const replay=!!c.reprise&&c.reprise===this.repriseFor(s);
      const chainFollow=!!s&&this.bodyArts.chain?.skillId===s.id&&this.bodyArts.chain.segmentsLeft>0&&this.bodyArts.chain.remaining>0;
      const rc=this.recastFor(s);
      if(rc&&s){
        this.recast=undefined;
        this.lightHold=undefined;
        this.executeRecast(s,rc,c.x?direction(c.x,face):face);
        this.chain=this.chainTime=0;
        return;
      }
      if(c.manualBloodMoon&&!c.manualSkill||!s||p.cooldowns[s.id]>0&&!replay&&!chainFollow)return;
      if(!canPayProfessionArt(p,s)){
        const shield=s.requiresShield===true;
        this.emit('message',{...foot(p),actorId:p.uid,moveId:s.id,kind:shield?'shield-away':'fury-cost',
          text:shield?'飞盾未归 · 先用徒手连击':'生命不足 · 血誓未立'});
        return;
      }
      const confirm=s.id==='cinder_slash'&&!!this.current&&this.groundedConfirmActions.has(this.current);
      const cost=skillCost(s,confirm);
      const manualDiscount=c.manualSkill?.9:1;
      if(!chainFollow&&!this.pay(cost.kind,Math.round(cost.amount*manualDiscount)+this.cancelCost(s),s.id))return;
      this.lightHold=undefined;
      if(this.mirrorColdBranch(c)){
        // Only spend the remainder once the normal Needle cost was paid.
        const remainder=p.statuses.ward;p.statuses.ward=0;p.statuses.wardTime=0;
        this.emit('action',{...foot(p),actorId:p.uid,moveId:s.id,phase:'mirror-counter',kind:'ward-spent',amount:remainder,dir:face,
          data:{mirrorBranch:c.y?'fence':'needle'}});
      }
      const cutLane=ashStepLane(s.id,p.z,c.x,c.y),m=skillMotion(s,this.book,p.z>1,cutLane);
      if(s.id==='moon_thrust'&&p.z<=1&&c.y>0&&!c.x){
        // A lowered heel keeps this paid thrust on the near side. It spends
        // the same stroke, but gives up the old cross-through distance.
        m.travel=106;m.name='驻月刺';
      }
      const a=this.begin(m,face,s,!!c.x),rank=a.rank;
      if(isBodyArt(s.effect)){
        const seg=chainFollow?this.bodyArts.consumeChainSegment(s.id):0;
        this.bodyArts.start(this,a,s,c.x,c.y,seg);
      }
      this.repriseUntil=0;
      this.lastArt=s.ultimate||replay?undefined:a;
      if(replay){
        this.emit('action',{...foot(p),actorId:p.uid,moveId:s.id,phase:'reprise',dir:face,element:s.element});
      }
      if(s.ultimate){
        if(s.id==='guardian_awakening')this.classFollows.retireWard();
        this.awakening=beginAwakening(this,a);p.invulnerable=Math.max(p.invulnerable,STEP*2);
        this.emit('action',{...foot(p),actorId:p.uid,moveId:s.id,kind:'awakening',phase:'formation',dir:face,duration:combatBalance.awakening.durationFrames*STEP,data:{ult2:isSecondAwakening(s.id)}});
      }
      this.classFollows.apply(this,this.time,a,c.follow);
      a.chargeX=c.x;a.chargeY=c.y;if(cutLane)a.variant='ash-step-depth';
      if(confirm){
        a.motion={...m,heavyContact:true,travel:m.travel+12,knock:146};
        this.emit('action',{...foot(p),actorId:p.uid,moveId:s.id,phase:'confirm',dir:face});
      }
      if(mage&&!['blink','ward'].includes(s.effect)&&this.marks.size>=3){
        a.power*=1.35;this.reservedMarks.set(a,[...this.marks]);this.marks.clear();p.statuses.marks=0;
      }
      if(c.manualSkill){
        a.manual=true;
        this.emit('message',{...foot(p),actorId:p.uid,moveId:s.id,kind:'manual-command',text:'手搓 · '+s.name});
      }
      if(s.effect==='dash')p.invulnerable=Math.max(p.invulnerable,Math.min(.18,s.invulnerable??.16));
      if(s.superArmor)p.statuses.armor=s.superArmor;
      if(m.landing){a.power*=1+(s.airBonus??.40);this.dive();}
      if(!replay&&!chainFollow)p.cooldowns[s.id]=skillCooldown(s,rank,this.book.passives,this.book.stats.cdr);
      if(this.book.artWeave){
        const receipt=this.weaveRhythm.paid(this.book.artWeave,this.book.level,this.time,s,p,cost);
        if(receipt)this.emit('message',{...foot(p),actorId:p.uid,moveId:s.id,phase:'weave-finish',kind:'art-weave',...receipt});
      }
      this.chain=this.chainTime=0;return;
    }
    if(c.kind==='jump'){
      const target=this.chaseTarget,a=this.current;
      const canFollow=target&&p.statuses.chase>0&&!target.dead;
      // A real lift from J4 or W+Heavy earns the immediate jump, not control of its direction.
      // Explicit retreat uses that same opening without the target tether.
      const retreat=canFollow&&!mage&&a&&(a.motion.id==='ground_4'||a.motion.id==='sword_rise')&&this.groundedChaseActions.has(a)&&
        !!c.x&&(target.x-p.x)*c.x<0;
      const follow=canFollow&&!retreat;
      this.end('jump');p.vz=follow?502:534;p.z=1;this.aerial=0;this.chain=this.chainTime=0;p.statuses.chase=follow?.28:0;
      if(follow)p.dir=direction(target.x-p.x,face);
      else if(retreat)p.dir=face;
      pose(p,'jump');this.emit('action',{...foot(p),actorId:p.uid,moveId:'jump',phase:follow?'chase':'start',dir:p.dir});return;
    }
    if(c.kind==='dodge'){
      if(!this.pay('stamina',DEFENSE.dodgeCost))return;
      this.foes.notePlayer('dodge',this.time);
      this.boons?.dodge(this,this.fx,this.book);
      const m=castMotion(mage?'mage_blink':'dodge',mage?'折光步':'侧步翻滚',.016,.19,.135);m.family='defense';
      const a=this.begin(m,face);a.chargeX=c.x||(!c.y?face:0);a.chargeY=c.y;
      this.classFollows.apply(this,this.time,a,c.follow);
      if(p.profession==='assassin'&&!(p.statuses.shadowVeil>0)){
        p.statuses.veilSpent=0;p.statuses.stealth=PROFESSION_RULES.shadow.dodgeStealth;
      }
      p.invulnerable=Math.max(p.invulnerable,DEFENSE.dodgeImmunity);this.links.dodge(this.time);p.cooldowns.dodge=mage?.65:.52;if(!mage)p.statuses.dodgeDraw=.57;return;
    }
    if(c.kind==='parry'){
      if(!this.pay('stamina',DEFENSE.parryCost))return;
      const guardian=PROFESSION_RULES.guardian;
      const guardWindow=p.profession==='guardian'?
        (p.statuses.shieldAway>0?guardian.withoutShieldGuard:guardian.parryWindow):DEFENSE.parryWindow;
      const opening=.018;
      const m=castMotion(mage?'mage_ward':'parry',mage?'折镜':'架锋',opening,guardWindow-opening,.135);
      m.family='defense';this.begin(m,face);p.statuses.guard=guardWindow;p.cooldowns.parry=.62;return;
    }
    if(this.canDrink()){const m=castMotion('drink','饮下圣露',.235,.035,.23);m.family='drink';this.begin(m,p.dir);}
  }
  private canDrink(){const p=this.player;return p.flasks>0&&p.hp<p.maxHp-.5&&!p.cooldowns.heal;}
  private resourceTip(kind:'mana'|'stamina',skillId?:string){
    if(skillId)this.player.statuses['shortfall:'+skillId]=this.time+.25;
    this.emit('message',{text:kind==='mana'?'星辉不足 · 轻击命中可回星辉':'气力不足'});
  }
  private pay(kind:'mana'|'stamina',cost:number,skillId?:string){
    const p=this.player;if(p[kind]<cost){this.resourceTip(kind,skillId);return false;}
    p[kind]-=cost;p.statuses[kind==='mana'?'manaDelay':'staminaDelay']=kind==='mana'?.22:.29;return true;
  }
  private dive(){
    const p=this.player;p.vz=Math.min(p.vz,-720);p.statuses.chase=0;
  }
  private dropGuard(){
    // The paid guard belongs to the drawn stance, not another action's pose.
    // An actual catch reads the counter amount before ending its stance.
    if(this.current&&isBodyArt(this.current.spell?.effect)){
      this.bodyArts.cancel(this.current);
      this.player.charge=0;
      if(this.current.spell?.effect==='stance-counter')this.player.statuses.guard=0;
    }
    if(this.current?.motion.family!=='defense'&&this.current?.spell?.effect!=='counter')return;
    this.player.statuses.guard=0;this.player.statuses.counter=0;
  }
  private end(reason='end'){
    const action=this.current,p=this.player;
    if(action){
      // Paying for a windup still spends mana and cooldown. Only the
      // elemental charge returns if an enemy stopped it before emission.
      const marks=this.reservedMarks.get(action);
      if(marks&&reason==='interrupted'&&!action.released&&p.hp>0){
        for(const mark of marks)this.marks.add(mark);
        p.statuses.marks=this.marks.size;
      }
      this.reservedMarks.delete(action);
      this.emit('action',{...foot(p),actorId:'player',moveId:action.motion.id,phase:reason});
    }
    this.dropGuard();this.current=null;this.player.action=null;this.player.charge=0;
  }
  private playerStep(dt:number){
    const p=this.player,frame=this.intent;let a=this.current;
    if(p.statuses.down>0||p.statuses.stand>0||p.stagger>0){
      if(a)this.end('interrupted');
      pose(p,p.statuses.down>0?'knockdown':p.statuses.stand>0?'rise':'hurt');
      return;
    }
    if(p.statuses.chase>0&&p.z>1&&this.chaseTarget&&!this.chaseTarget.dead){
      p.x+=clamp(this.chaseTarget.x-p.dir*59-p.x,-205*dt,205*dt);p.y+=clamp(this.chaseTarget.y-p.y,-105*dt,105*dt);
    }
    const mx=frame.x,my=frame.y,norm=Math.hypot(mx,my)||1;
    const bloodMoon=this.bloodMoonActive();
    const furySpeed=p.profession==='priest'?1+PROFESSION_RULES.fury.maxSpeed*(1-p.hp/p.maxHp):1;
    const haste=p.statuses.pickupHaste>0?1.18:1;
    const debuff=p.statuses.slow>0?1-Math.min(.45,p.statuses.slowPower||0):1;
    const peaceful=!this.foes.pendingWaves&&!this.enemies.some(e=>!e.dead);
    let speed=this.book.stats.speed*(1+this.style.speed)*furySpeed*haste*debuff*(frame.running?1.52:1)*(peaceful?1.32:1)*(bloodMoon?BLOOD_MOON.moveSpeedMultiplier:1);
    if(a){
      const m=a.motion,before=a.age;
      const spedUp=bloodMoon&&!this.awakening&&a.spell?.effect!=='air-plunge-combo'&&(m.family==='light'||m.family==='heavy'||m.family==='cast');
      if(a.startedAt!==this.time)a.age+=dt*(spedUp?BLOOD_MOON.actionSpeedMultiplier:1);
      const end=activeEnd(m);
      const committedDive=m.id==='grave_dive'&&m.landing&&a.start.z>=45&&!!a.chargeX&&!a.chargeY&&p.previous.z>0;
      if(committedDive&&a.startedAt!==this.time){
        // Aerial horizontal intent commits to a landing side. Tie the
        // approach to real descent: never move twice while hitstop holds or
        // grant extra reach to the actual footprint when touching ground.
        const descended=Math.max(0,Math.min(a.start.z,p.previous.z)-p.z);
        p.x=clamp(p.x+a.direction*72*descended/a.start.z,38,this.width-38);
      }
      if(m.landing&&p.z>0)a.age=Math.min(a.age,Math.max(0,m.startup-.0001));
      const load=this.finisherLoad.get(a);
      let advance=rootAt(m,a.age,load)-rootAt(m,before,load);
      // Neutral third light step should not pass a solid target's center.
      // Real horizontal input still commits to a drive-through, as do all other thrusts.
      const checkedStep=m.id==='ground_3'&&(!mx||a.chargeY!==0);
      const plantedMoon=m.id==='moon_thrust'&&a.start.z<=1&&a.chargeY>0&&!a.chargeX;
      if(advance>0&&p.z<1&&(m.id==='assassin_lotus'||m.id==='priest_quake'||m.shieldStroke||m.blade&&(m.blade!=='thrust'||checkedStep||plantedMoon))&&m.id!=='sword_draw'){
        // A planted cut finishes at the near side of a solid body. A lunge,
        // dodge, deliberate walk or lane change can still cross through it.
        for(const e of this.enemies){
          // A crossing attack still samples its swept blade against each
          // occupant. Only a planted or boss body can stop its forward step.
          if(a.spell?.pierceFormation&&!e.boss&&!e.statuses.anchor)continue;
          const gap=(e.x-p.x)*a.direction;
          const plate=a.normalStage&&m.shieldStroke&&!m.unarmed;
          if(!e.dead&&e.z<(plate?128:22)&&gap>=0&&Math.abs(p.y-e.y)<24){
            const stop=plate?(e.boss?68:54):m.id==='assassin_lotus'?(e.boss?70:48):m.id==='priest_quake'?(e.boss?81:61):
              checkedStep?8:e.boss?55:e.elite?39:29;
            advance=Math.min(advance,Math.max(0,gap-stop));
          }
        }
      }
      p.x=clamp(p.x+a.direction*advance,38,this.width-38);
      const gateStep=a.spell?.artKey==='guardian_ram'&&a.spell.pierceFormation&&a.start.z<=1;
      const cutLane=a.variant==='ash-step-depth'||gateStep?Math.sign(a.chargeY):0;
      if(cutLane&&m.travel>0){
        // Share the original dash clock. The player is actually in this lane
        // before sampling the blade: no wider hitbox or destination strike.
        const depth=Math.min(84,cutLane>0?566-a.start.y:a.start.y-332);
        const stride=(rootAt(m,a.age)-rootAt(m,before))/m.travel;
        p.y=clamp(p.y+cutLane*depth*stride,332,566);
      }
      if(m===groundChain[1]&&p.z===0&&a.age>end&&!mx&&!my&&!frame.light&&!this.pending.length&&this.groundedConfirmActions.has(a)){
        // A real, unlinked backcut gathers back into its stance. Holding
        // J, walking through, or committing another key never borrows its recovery.
        const settle=(age:number)=>{const u=clamp((age-end)/.105,0,1);return u*(2-u);};
        p.x=clamp(p.x-a.direction*17*(settle(a.age)-settle(before)),38,this.width-38);
      }
      if(m.id==='riposte'&&a.chargeY){
        const plant=(age:number)=>{const u=clamp(age/m.startup,0,1);return u*u*(3-2*u);};
        p.y=clamp(p.y+a.chargeY*(plant(a.age)-plant(before)),332,566);
      }
      if(m.id==='ground_3'&&a.chargeY){
        // Trade forward reach for a chosen lane. The committed foot passes
        // through the original blade sampler, not an enlarged hit box.
        const turn=(age:number)=>{const u=clamp(age/m.startup,0,1);return u*u*(3-2*u);};
        p.y=clamp(p.y+a.chargeY*34*(turn(a.age)-turn(before)),332,566);
      }
      if(m.id==='sky_break'&&a.start.z<=1&&a.chargeY&&!a.chargeX){
        // The paid launcher can step into a chosen depth before the blade
        // arrives. Move the player's own feet, never add reach or a fake lift.
        const step=(age:number)=>{const u=clamp(age/m.startup,0,1);return u*u*(3-2*u);};
        p.y=clamp(p.y+Math.sign(a.chargeY)*42*(step(a.age)-step(before)),332,566);
      }
      if(a.age>=end&&this.turn&&this.turn!==p.dir){p.dir=this.turn;p.statuses.turn=.09;this.turn=0;}
      speed*=m.family==='charge'?(this.book.classId==='mage'?.42:.21):m.blade||m.shieldStroke?(a.age<end?.19:.47):
        m.family==='defense'||m.family==='drink'?.10:m.id==='meridian'||m.id==='sun_needle'||m.id==='falling_sun'?.18:this.book.classId==='mage'?.64:.38;
      if(m.id==='dodge'){
        const dx=a.chargeX,dy=a.chargeY,n=Math.hypot(dx,dy)||1;
        const portion=Math.max(0,Math.min(a.age,.255)-Math.min(before,.255));
        if(a.follow?.kind==='shadow-return'){
          p.x+=(a.follow.point.x-a.start.x)*portion/.255;p.y+=(a.follow.point.y-a.start.y)*portion/.255;
        }else{p.x+=dx/n*650*portion;p.y+=dy/n*405*portion;}
      }
      if(m.family==='charge'){
        if(this.book.classId==='mage'&&mx&&!a.releaseRequested)
          p.dir=a.direction=direction(mx,a.direction);
        const cap=this.book.classId==='mage'?clamp((p.mana-6)/8,0,1):1;
        a.charge=clamp(a.age/CHARGE_SECONDS,0,cap);p.charge=a.charge;
        if(p.profession&&before<CHARGE_SECONDS&&a.age>=CHARGE_SECONDS&&cap>=1)
          this.emit('sound',{...foot(p),actorId:p.uid,moveId:m.id,kind:'charge-full'});
        if(a.releaseRequested||a.age>=1.10){this.unleash(a);return;}
      }
      if(this.awakening||(a.recast||isBodyArt(a.spell?.effect))&&a.age<end)speed=0;
      // Movement for this fixed step must precede sockets, melee sweeps and releases.
      // The actor displayed during hitstop is now at the same foot point as the hit.
      let walk=(committedDive?0:mx/norm)*speed*dt;
      // A held forward key used to walk through the very target the
      // shield had just lifted. Reserve room for the rim during contact.
      // Backsteps, a sidestep out of lane and the recovery stay free.
      if(a.normalStage&&m.shieldStroke&&!m.unarmed&&a.age<end&&walk*a.direction>0&&p.z<=1){
        for(const e of this.enemies){
          if(e.dead||Math.abs(e.y-p.y)>26||e.z>128)continue;
          const gap=(e.x-p.x)*a.direction;
          if(gap>=0)walk=a.direction*Math.min(Math.abs(walk),Math.max(0,gap-(e.boss?68:54)));
        }
      }
      p.x=clamp(p.x+walk,38,this.width-38);
      // This paid angled route is locked; the steering key is not a second step.
      p.y=clamp(p.y+(cutLane?0:my/norm)*speed*.76*dt,332,566);speed=0;
      if(a.recast)this.advanceRecast(a,a.recast,before);
      const lamp=this.lampSteps.get(a);
      if(lamp){
        // Pay the existing advance through the prep and settle before the
        // first blade sample. Do not teleport, track, or extend the strike.
        const settle=Math.max(STEP,m.startup-STEP),amount=clamp(a.age/settle,0,1),prev=clamp(before/settle,0,1);
        p.x=clamp(p.x+lamp.dx*(amount-prev),38,this.width-38);
        p.y=clamp(p.y+lamp.dy*(amount-prev),332,566);
        if(amount===1){
          this.lampSteps.delete(a);
          this.emit('action',{...a.start,actorId:p.uid,targetId:lamp.target,targetX:p.x,targetY:p.y,
            phase:'imprint-pursuit',moveId:'pursuit',dir:a.direction});
        }
      }
      // The chain now paints contact on its first active frame. The separate
      // neutral heavy still has its own overhead commitment key.
      const strikeAge=m.startup+m.active*(m.shieldStroke?0:downstrokeCommit(m.id));
      const due=a.age+.000001>=strikeAge&&(!m.landing||p.z<=0);
      if(due&&!a.recast&&!a.released&&m.family!=='charge'){
        a.released=true;
        if(!isBodyArt(a.spell?.effect)&&!(m.id==='boss_execute'&&a.spell))this.emit('action',{...foot(p),actorId:p.uid,moveId:m.id,phase:'strike',kind:a.spell?.effect??(m.shieldStroke?'shield-'+m.shieldStroke:m.blade??m.family),
          dir:a.direction,targetX:a.target.x,targetY:a.target.y,shieldStroke:m.shieldStroke,element:a.spell?.element??(p.classId==='mage'?'arcane':p.profession==='guardian'||m.contact==='hammer'?'physical':'sword'),heavy:m.family==='heavy'||m.heavyContact});
        if(m.family==='drink'){
          if(p.flasks>0&&p.hp<p.maxHp){this.foes.notePlayer('heal',this.time);p.flasks--;const gain=Math.min(p.maxHp-p.hp,p.maxHp*(.60+(this.book.passives.flaskBonus||0)));p.hp+=gain;p.cooldowns.heal=.82;
            p.invulnerable=Math.max(p.invulnerable,.15);
            this.emit('heal',{...foot(p),actorId:p.uid,moveId:'drink',amount:Math.round(gain)});}
        }else if(m.id==='boss_execute'){
          const foe=this.enemies.find(e=>e.uid===a.targetUid&&!e.dead&&e.poise<=0&&e.statuses.bossCollapse>0);
          if(foe){
            // Only the blade closes distance. The astral lock fires from the caster's feet.
            const side=p.x<=foe.x?-1:1;
            if(!a.spell){
              p.x=clamp(foe.x+side*(foe.boss?88:62),42,this.width-42);
              p.y=clamp(foe.y+2,332,566);
            }
            p.dir=a.direction=side===-1?1:-1;
            p.invulnerable=Math.max(p.invulnerable,.42);
            foe.statuses.bossCollapse=foe.statuses.opening=foe.stagger=0;
            foe.statuses.breakGuard=.27;foe.poise=foe.maxPoise;
            const damage=Math.max(this.book.stats.attack*3.9,foe.maxHp*.14)*(a.executionFinale?DEFENSE.execution.bonus:1);
            this.emit('action',{...foot(p),actorId:p.uid,moveId:'boss_execute',phase:'strike',kind:a.spell?'beam':'execute',element:a.spell?.element??'sword',
              dir:a.direction,targetX:foe.x,targetY:foe.y,heavy:true,data:{finale:a.executionFinale===true}});
            this.hit(foe,{attacker:p,move:m.id,amount:damage,poise:0,
              dir:a.direction,element:a.spell?.element??(this.book.classId==='mage'?'arcane':'sword'),heavy:true,piercesGuard:true,sourceAction:a});
          }
        }else if(m.id==='mage_blink'){
          const n=Math.hypot(a.chargeX,a.chargeY)||1;
          p.x=clamp(p.x+a.chargeX/n*167,38,this.width-38);p.y=clamp(p.y+a.chargeY/n*108,332,566);
          this.emit('action',{...a.start,actorId:p.uid,moveId:m.id,phase:'blink',targetX:p.x,targetY:p.y});
        }else if(a.spell&&!a.spell.ultimate){
          const wall=a.spell.id==='guardian_wall',priorWard=wall?(p.statuses.ward||0):0;
          releaseArt(this,this.fx,a,this.book);
          // Adding the wall underneath a stronger existing shell is not a
          // new source of absorption for the shield-drive trade.
          if(wall){if(p.statuses.ward>priorWard)this.classFollows.openWard(this.time,a.spell.duration??4);else this.classFollows.retireWard();}
        }
      }
      if(a.released&&!a.recast&&(m.blade||m.shieldStroke||a.spell?.effect==='dash')&&a.previousSweep<1){
        const progress=clamp((a.age-m.startup)/Math.max(.001,m.active),0,1);
        const previous=Math.max(m.id==='priest_normal_4'&&a.previousSweep<0?downstrokeCommit(m.id)*.55:0,a.previousSweep),delta=a.age-before;
        const footAt=(fraction:number)=>between(p.previous,p,delta>0?clamp((m.startup+fraction*m.active-before)/delta,0,1):1);
        const hit=skillHit(this,a,this.book),dash=a.spell?.effect==='dash';
        if(m.id==='heel_break')hit.element='physical';
        const windows=dash?dashCuts:fullCut;
        for(const [beat,window] of windows.entries()){
          const lo=Math.max(previous,window.start),hi=Math.min(progress,window.end);
          if(lo>hi)continue;
          if(dash&&a.beat<=beat){
            a.beat=beat+1;
            this.emit('action',{...foot(p),actorId:p.uid,moveId:m.id,phase:'volley',kind:'dash',dir:a.direction,data:{beat:a.beat}});
          }
          const from=footAt(lo),to=footAt(hi),last=beat===2;
          for(const e of this.enemies){
            const key=dash?beat+'/'+e.uid:e.uid;
            if(e.dead||a.hitIds.has(key))continue;
            let bladeSweep:BladeContactSweep|undefined;
            const contact=meleeContact(m,a.direction,e,from,to,lo,hi,dash?s=>{bladeSweep=s;}:undefined);
            if(!contact)continue;
            const liftsBefore=e.statuses.juggles||0;
            const touched=this.hit(e,dash?{...hit,point:contact,bladeSweep,amount:hit.amount*(last?.43:.31),poise:hit.poise*(last?.44:.28),
              knock:last?112:24,heavy:last}:{...hit,point:contact});
            if(!touched)continue;
            a.hitIds.add(key);
            // Existing rise (and a fatal hit's cosmetic corpse drift) are not a new launch.
            if(m.launch&&!e.dead&&(e.statuses.juggles||0)>liftsBefore){
              if(p.profession==='paladin')this.classFollows.lift(this.time,a,e);
              // Open a new chase only at this ground action's first real lift.
              // Later contacts by this same attack still choose the nearer body;
              // aerial re-lifts keep their existing follow-through choice.
              const freshGroundLift=a.start.z<=1&&!this.groundedChaseActions.has(a);
              if(freshGroundLift)this.groundedChaseActions.add(a);
              if(freshGroundLift||!this.chaseTarget||this.chaseTarget.dead||Math.abs(e.x-p.x)<Math.abs(this.chaseTarget.x-p.x))this.chaseTarget=e;
              p.statuses.chase=.47;
              if(a.spell?.effect==='launch'&&p.z<1){
                p.z=1;p.vz=448;this.aerial=0;
                if(m.id==='sky_break')p.statuses.skyLift=.45;
                this.emit('action',{...foot(p),actorId:p.uid,targetId:e.uid,moveId:m.id,phase:'chase',dir:a.direction});
              }
            }
            if(p.z>0&&!m.slam&&m.family==='light')p.vz=Math.max(p.vz,102);
          }
        }
        a.previousSweep=progress;
      }
      const phase=a.age<strikeAge?'startup':a.age<end?'active':'recovery',duration=lengthOf(m);
      // Only the already-paid grounded confirmation upgrades this Q to heavy contact.
      // Expose that choice to the pose sampler; it doesn't add any contact or action.
      const variant=m.id==='cinder_slash'&&m.heavyContact?'cinder-confirm':a.variant;
      p.action={id:m.id,name:m.name,kind:a.spell?.effect??(m.shieldStroke?'shield-'+m.shieldStroke:m.family),...(m.shieldStroke?{shieldStroke:m.shieldStroke}:{}),...(isBodyArt(a.spell?.effect)&&a.spell?.style?{style:a.spell.style}:{}),phase,...(m.landing?{landsFromAir:true as const}:{}),...(variant?{variant}:{}),elapsed:a.age,duration,startup:m.startup,active:m.active,recovery:m.recovery,dir:a.direction,hit:a.hit,progress:clamp(a.age/duration,0,1)};
      if(this.awakening?.action===a){p.action.awakeningTick=this.awakening.tick;p.action.dir=p.dir;}
      const actionPose:ActorPose=m.family==='charge'?'charge':m.family==='heavy'?'heavy':m.id==='dodge'||m.id==='mage_blink'?'dodge':
        m.family==='defense'||a.spell?.effect==='ward'||a.spell?.effect==='counter'?'guard':
        this.book.classId==='mage'||m.family==='drink'?'cast':m.family==='cast'&&!m.blade&&!m.shieldStroke?'cast':'attack';
      pose(p,actionPose);
      if(a.age>=duration&&(!m.landing||a.released))this.end();
    }else{
      if(mx){const dir=direction(mx);if(dir!==p.dir)p.statuses.turn=.095;p.dir=dir;}
      pose(p,p.z>1?(p.vz>230?'jump':'air'):p.statuses.land>0?'land':p.statuses.turn>0?'turn':Math.abs(mx)+Math.abs(my)>0?'run':'idle');
    }
    p.x=clamp(p.x+mx/norm*speed*dt,38,this.width-38);p.y=clamp(p.y+my/norm*speed*.76*dt,332,566);
  }
  private unleash(gather:Action){
    const p=this.player,mage=this.book.classId==='mage',amount=mage?Math.min(gather.charge,clamp((p.mana-6)/8,0,1)):gather.charge;
    const charged=gather.age+1e-6>=.82&&(!mage||amount>=1-1e-6);
    if(this.book.classId==='mage'){
      if(!this.pay('mana',6+Math.floor(amount*8))){this.end();return;}
      if(p.profession==='elementalist'){
        const s=makeArt('elementalist_prism',charged?'三相雷锋':'折霜双矢','fan',charged?'lightning':'frost',
          {range:charged?680:360,speed:charged?1000:760,width:charged?16:12,hits:charged?3:2,
            spread:charged?.091:.065,pierce:charged?3:1,power:charged?2.04:1.03+amount*.80,
            poiseDamage:charged?57:21,slow:charged?undefined:.16});
        const a=this.begin(castMotion(s.id,s.name,charged?.123:.088,.106,.22),gather.direction,s);
        a.charge=amount;a.refundsOnHit=charged;return;
      }
      const s=makeArt('mage_prism',charged?'星棱贯日':'棱光','beam','lightning',{range:335+amount*410,width:charged?52:28,power:1.05+amount*1.96,poiseDamage:23+amount*38,hits:charged?3:1});
      const a=this.begin(castMotion(s.id,s.name,charged?.112:.080,charged?.17:.075,charged?.20:.15),gather.direction,s);a.charge=amount;a.refundsOnHit=charged;return;
    }
    if(!this.pay('stamina',9)){this.end();return;}
    if(!charged||p.profession==='guardian'&&p.statuses.shieldAway>0){
      const job=p.profession;
      const a=this.begin(job&&job!=='elementalist'?professionChargeProfiles[job].short:forms.heavy,gather.direction);
      a.power=1+amount*.36;return;
    }
    if(p.profession&&p.profession!=='elementalist'){
      const move=professionChargedArts[p.profession];
      const s=makeArt(p.profession+'_charged',move.name,move.effect,move.element,{...move,classId:'swordsman',color:PROFESSIONS[p.profession].color});
      const m=skillMotion(s,this.book,false);m.family='heavy';m.heavyContact=true;
      const a=this.begin(m,gather.direction,s);a.charge=amount;a.refundsOnHit=charged;
      return;
    }
    const qi=p.statuses.swordQi||0;p.statuses.swordQi=0;
    const s=makeArt('sword_crescent','叠潮出鞘','wave','sword',{classId:'swordsman',range:460+amount*250+qi*30,speed:710,
      pierce:2+qi,power:1.42+amount*.85+qi*.18,poiseDamage:36+amount*18,color:'#8addca'});
    const m=castMotion(s.id,s.name,.105,.09,.20);m.family='heavy';m.travel=16;
    const a=this.begin(m,gather.direction,s);a.charge=amount;a.refundsOnHit=charged;
  }
  cleanse(target:ActorViewState):boolean{
    if(target!==this.player||target.dead)return false;
    const curse=['burn','ignited','igniteNext','slow','slowPower','frozen','shocked','shockDelay','frostBuildup','fireBuildup','lightningBuildup',
      'fireStacks','frostStacks','lightningStacks','skillFrost','skillFrostTime','fanWingFrost','ensnared'] as const;
    let removed=false;
    for(const key of curse){
      if(!(target.statuses[key]>0))continue;
      target.statuses[key]=0;removed=true;
    }
    if(this.burns.delete(target.uid))removed=true;
    if(this.frost.delete(target))removed=true;
    return removed;
  }
  private applyFrost(target:ActorViewState,strength:number,skill:boolean){
    let frost=this.frost.get(target);
    if(!frost){frost={layers:new Map(),skillMark:0};this.frost.set(target,frost);}
    // Only a skill can refresh the relay mark. Even at equal slow strength
    // (boss cap), a basic frost hit refreshes slow, not skill provenance.
    if(skill)frost.skillMark=FROST_DURATION;
    // A new, stronger hit covers any older, weaker entries for its entire
    // lifetime. A lighter hit may only extend its own, weaker tail.
    for(const old of frost.layers.keys())if(old<strength)frost.layers.delete(old);
    frost.layers.set(strength,FROST_DURATION);this.updateFrost(target,0);
  }
  private updateFrost(target:ActorViewState,dt:number){
    const frost=this.frost.get(target);if(!frost)return;
    let strongest=0,remaining=0;
    for(const [strength,duration] of frost.layers){
      const left=Math.max(0,duration-dt);
      if(!left){frost.layers.delete(strength);continue;}
      frost.layers.set(strength,left);
      strongest=Math.max(strongest,strength);remaining=Math.max(remaining,left);
    }
    frost.skillMark=Math.max(0,frost.skillMark-dt);
    target.statuses.slow=remaining;
    if(target.statuses.fanWingFrost>0&&!frost.layers.has(target.statuses.fanWingFrost))target.statuses.fanWingFrost=0;
    target.statuses.skillFrost=strongest>0&&frost.skillMark>0?1:0;
    // Observe the real paid mark for presentation; slow has its own tail.
    target.statuses.skillFrostTime=target.statuses.skillFrost?frost.skillMark:0;
    if(strongest>0)target.statuses.slowPower=strongest;
    else this.frost.delete(target);
  }
  private isFrontalGuard(target:ActorViewState,hit:Hit,frontalArc?:number):boolean{
    if(frontalArc===undefined)return hit.dir===-target.dir;
    const dx=hit.attacker.x-target.x,dy=hit.attacker.y-target.y;
    return dx*target.dir>=Math.hypot(dx,dy*1.6)*frontalArc;
  }
  private ashStepPastLockedShield(target:ActorViewState,h:Hit):boolean{
    // A committed shield bash still faces its locked side. A light beat of
    // Ashen Step can touch the exposed back using a blade swept behind the
    // player; the dash's travel direction is not the side of that contact.
    const blade=h.bladeSweep?.contact,point=h.point,action=target.action;
    const locked=target.definitionId==='rootguard'?'rootguard-0':target.definitionId==='bellpilgrim'?'bellpilgrim-1':null;
    if(h.move!=='ashen_step'||h.heavy||h.secondary||h.attacker!==this.player||!blade||!point
      ||target.z!==0||h.attacker.z!==0||!locked||action?.id!==locked||action.phase!=='active'||action.dir!==target.dir
      ||target.statuses.opening>0||target.statuses.frontalBreak>0)return false;
    const back=-body(target).x,side=(x:number)=>(x-target.x)*target.dir;
    return side(h.attacker.x)<back&&side(blade.hand.x)<back&&side(point.x)<=back;
  }
  /** Separate 32-bit stream: AI choices, rendering, and hit-stop don't consume combat rolls. */
  private critRoll(){
    this.critState=(this.critState+0x9e3779b9)>>>0;
    let r=Math.imul(this.critState^(this.critState>>>16),0x21f0aaad);
    r=Math.imul(r^(r>>>15),0x735a2d97);
    return ((r^(r>>>15))>>>0)/4294967296;
  }
  hit(target:ActorViewState,h:Hit):boolean{
    if(target.dead||target===this.player&&this.awakening)return false;
    const p=this.player,enemy=target.team==='enemy';
    if(target.invulnerable>0){
      const dodge=this.current;
      if(!enemy&&!h.secondary&&dodge&&['dodge','mage_blink'].includes(dodge.motion.id)&&dodge.age<=DEFENSE.perfectDodgeWindow&&!dodge.hit){
        this.links.perfect(this.time);dodge.hit=true;this.evadeTarget=h.attacker;p.statuses.cleanStep=.54;p.stamina=Math.min(p.maxStamina,p.stamina+6);this.style.bonus(50);
        if(this.lastArt?.released&&this.lastArt.spell&&p.cooldowns[this.lastArt.spell.id]>0)
          this.repriseUntil=this.time+DEFENSE.repriseWindow;
        this.emit('action',{...foot(p),actorId:p.uid,targetId:h.attacker.uid,moveId:dodge.motion.id,phase:'evade',dir:p.dir});
      }
      return false;
    }
    if(!enemy&&this.bodyArts.onPlayerStruck(this,this.book,h))return false;
    if(!enemy&&p.statuses.guard>0&&h.parryable!==false&&(h.attacker.x-p.x)*p.dir>=-48){
      if(p.profession==='paladin')p.hp=Math.min(p.maxHp,p.hp+p.maxHp*PROFESSION_RULES.paladin.parryHeal);
      const response=this.current?.spell?.effect==='counter'?this.current.spell:undefined;
      this.links.perfect(this.time);const counter=p.statuses.counter||0;p.statuses.guard=0;p.statuses.counter=0;p.invulnerable=DEFENSE.parryImmunity;p.statuses.riposte=DEFENSE.parryOpening;this.riposteTarget=h.attacker;this.riposteRecoil=undefined;
      this.riposteFromMageWard=this.current?.motion.id==='mage_ward';
      this.riposteRearCatch=this.current?.motion.id==='parry'&&(
        h.move==='thornhound-0'&&h.attacker.definitionId==='thornhound'||
        (h.move==='ringless-0'||h.move==='ringless-6')&&h.attacker.definitionId==='ringless');
      this.riposteFromIceCharge=this.current?.motion.id==='parry'&&h.move==='icecharger-0'&&h.attacker.definitionId==='icecharger';
      if(this.riposteFromMageWard||this.current?.motion.id==='parry')p.statuses.guardCatch=.0834;
      p.statuses.parryImprint=this.book.passives.rootImprintCounter?DEFENSE.parryOpening:0;
      this.parryImprintSource=undefined;
      this.end('parry');this.foes.interrupt(h.attacker);h.attacker.stagger=DEFENSE.parryStagger[h.attacker.boss?'boss':h.attacker.elite?'elite':'grunt'];h.attacker.statuses.opening=h.attacker.stagger;
      if(h.move==='rootwarden-0'&&h.attacker.uid==='chief/chief'){
        // Author the body on the contact sample, before fixed-step hitstop.
        // Start with the visible recoil, not the hurt sheet's idle-like lead.
        pose(h.attacker,'hurt');h.attacker.poseTime=.05;
      }
      p.stamina=clamp(p.stamina+12,0,p.maxStamina);this.style.bonus(70);this.emit('parry',{...foot(p),actorId:p.uid,targetId:h.attacker.uid,moveId:h.move,dir:p.dir,data:{feel:'parry'}});
      const feel=hitFeel.parry;
      this.freezeFrames=Math.max(this.freezeFrames,feel.stopFrames);
      this.afterImpactSlow(feel);
      this.emit('shake',{...foot(p),actorId:p.uid,dir:p.dir,amount:feel.cameraPx,duration:feel.cameraRecoveryMs/1000,data:{feel:'parry'}});
      if(counter)this.hit(h.attacker,{attacker:p,move:response?.id??'bell_counter',amount:counter,poise:response?.poiseDamage??72,knock:142,dir:p.dir,element:response?.element??(p.classId==='mage'?'arcane':'sword'),piercesGuard:true});
      if(!h.attacker.boss&&!h.attacker.statuses.anchor&&!h.attacker.dead){
        const away=direction(h.attacker.x-p.x,p.dir);
        const velocity=away*knockbackVelocity(feel.knockbackPx??0,STEP,!!h.attacker.elite);
        h.attacker.vx=velocity;
        if(this.riposteTarget===h.attacker)this.riposteRecoil={target:h.attacker,velocity,distance:0};
      }
      // Paid counter's own synchronous follow-up is part of this catch.
      if(p.statuses.parryImprint>0)this.parryImprintSource={target:h.attacker};
      return true;
    }
    const basicMagic=mageNormals.some(s=>s.id===h.move)||PROFESSIONS.elementalist.normalArts?.some(s=>s.id===h.move)===true;
    const bloodMoon=this.bloodMoonActive();
    let damage=h.amount,poiseDamage=h.poise,blocked=false;const def=enemy?this.foes.defs.get(target.uid):undefined;
    const outgoing=enemy&&h.attacker===p;
    const execution=h.move==='boss_execute',tick=h.move==='status_ignite';
    const direct=outgoing&&!h.secondary&&!execution&&!target.statuses.anchor;
    let shielded=false;
    const treeGuard=def?.phaseGuard||0;
    const guardedRoot=target.statuses.rootBound>0||target.phase===2&&target.action?.phase==='startup';
    if(treeGuard&&guardedRoot&&target.stagger<=0&&!h.piercesGuard&&h.dir===-target.dir){
      shielded=true;damage*=1-treeGuard;poiseDamage*=DAMAGE.poiseOnGuard.phase;blocked=true;
      if(!target.statuses.armorShown){target.statuses.armorShown=1;this.emit('message',{...foot(target),targetId:target.uid,text:'根甲护身'});}
    }else if(enemy&&def?.block&&!h.piercesGuard&&this.isFrontalGuard(target,h,def.guard?.frontalArc)&&target.stagger<=0&&target.action?.phase!=='recovery'
      &&!this.ashStepPastLockedShield(target,h)){
      shielded=true;damage*=1-def.block;poiseDamage*=h.move==='sword_heavy'?DAMAGE.poiseOnGuard.heavy:def.guard?.quickPoiseMultiplier??DAMAGE.poiseOnGuard.normal;blocked=!h.heavy;
    }
    const opening=enemy&&target.statuses.opening>0;
    const phase=target.action?.phase;
    const counterHit=direct&&!shielded&&!opening&&(phase==='startup'||phase==='active');
    const backAttack=direct&&!shielded&&(p.x-target.x)*target.dir<0;
    const assassin=backAttack&&p.profession==='assassin';
    const crit=direct&&!shielded&&this.critRoll()<DAMAGE.crit.chance+this.style.crit+(this.book.stats.critChance??0)+(backAttack?DAMAGE.back.crit:0);
    const otg=direct&&target.statuses.down>0;
    const paidSkill=!!h.sourceAction?.spell&&this.library.has(h.sourceAction.spell.id);
    const shatter=direct&&!shielded&&target.statuses.frozen>0&&(!!h.heavy||paidSkill);
    const shock=direct&&!shielded&&target.statuses.shocked>0&&!(target.statuses.shockDelay>0);
    const buildup=combatBalance.buildup;
    if(outgoing&&!execution&&!tick){
      // D4.5: strip the displayed gear bonus first; add it exactly once together with all tactical gains.
      const gear=this.book.gearDamageBonus??0;
      const elemBonus=h.element&&['fire','frost','ice','lightning','arcane'].includes(h.element)?(this.book.stats.elemDamage??0):0;
      // Resolve the passive after a mixed volley has selected the element of this specific projectile.
      const fireBonus=direct&&!this.book.profession&&h.element==='fire'?(this.book.passives.elementPower_fire??0):0;
      const uniq=this.book.uniqueEffects;
      let uniqBonus=0;
      if(uniq?.length){
        if(uniq.includes('ember_chain')&&h.sourceAction?.cancelled)uniqBonus+=.24;
        if(uniq.includes('executioner_seal')&&(opening||target.hp<=target.maxHp*.4))uniqBonus+=.22;
        if(uniq.includes('titan_grip')&&h.sourceAction?.spell&&isBodyArt(h.sourceAction.spell.effect))uniqBonus+=.20;
        if(uniq.includes('dawn_draw')&&(h.sourceAction?.spell?.effect==='hold-release'||h.move==='sword_heavy'||h.move==='sword_draw'))uniqBonus+=.26;
      }
      const tactical=professionDamage(p,h,this.combo)+gear+elemBonus+fireBonus+uniqBonus+(p.statuses.pickupHaste>0?.10:0)+(h.tacticalBonus??0)+this.style.damage+
        (counterHit?DAMAGE.counter.damage:0)+(backAttack?DAMAGE.back.damage:0)+(assassin?PROFESSION_RULES.shadow.backstab:0)+
        (h.sourceAction?.manual?PROFESSION_RULES.manualDamage-1:0)+(target.statuses.ignited>0?buildup.fire.vulnerable:0);
      damage=damage/(1+gear)*tactical;
      if(counterHit)poiseDamage*=DAMAGE.counter.poise;
      if(crit)damage*=Math.min(DAMAGE.crit.cap,DAMAGE.crit.power+(this.book.stats.critDamage??0)+(assassin?PROFESSION_RULES.shadow.backstabCrit:0));
      if(opening){damage*=DAMAGE.opening.health;poiseDamage*=DAMAGE.opening.poise;}
      else if(phase==='recovery'){damage*=DAMAGE.recovery.health;poiseDamage*=DAMAGE.recovery.poise;}
      if(bloodMoon)damage*=BLOOD_MOON.damageMultiplier;
      if(otg)damage*=DAMAGE.otg.power;
      if(shatter)damage+=buildup.frost.shatter*this.book.stats.attack;
      if(shock)damage+=buildup.lightning.power*this.book.stats.attack;
    }
    if(!enemy){
      damage*=DAMAGE.incoming[this.config.difficulty??'standard'];
      damage*=(1-clamp(this.book.stats.defense,0,DAMAGE.defenseCap))*professionIncoming(p);
      if(this.book.passives.frailVessel)damage*=1.25;
      if(bloodMoon)damage*=1-BLOOD_MOON.damageReduction;
      // A two-beat floor order must allow the player to act on the return
      // beat, even where a chapter enemy's base damage scales far past it.
      if(h.move==='watch-judgment')damage=Math.min(damage,p.maxHp*(this.config.difficulty==='challenge'?.25:.19));
      const ward=target.statuses.ward||0;
      if(ward){
        const n=Math.min(ward,damage);target.statuses.ward-=n;damage-=n;
        this.fx.absorbWard(p,n);
        if(!h.secondary)this.classFollows.ward(this.time,p,h.attacker,n);
        if(damage<=0){
          const a=this.current;
          if(a?.motion.id==='ice_mirror'&&a.released&&p.statuses.ward>0)this.caughtMirrorCasts.add(a);
          p.invulnerable=.10;
          // The paid shell has protected the current cast. It didn't open an L
          // riposte or perform the evade tutorial, even when the attack itself
          // could have been parried by a separate, timed input.
          // Ice Mirror is the mage's only paid ward. Keep the existing shell
          // position for its renderer; add the swept point only for a real shot.
          const bolt=this.book.classId==='mage'&&h.enemyBolt&&h.point
            ?{enemyBolt:h.enemyBolt,contactX:h.point.x,contactY:h.point.y,contactZ:h.point.z}:undefined;
          this.emit('action',{...foot(p),actorId:p.uid,targetId:h.attacker.uid,moveId:'ward',phase:'ward-absorb',
            kind:'ward',element:'frost',amount:n,data:{sourceMove:h.move,...bolt}});
          return true;
        }
      }
    }
    const swordBody=enemy&&h.attacker===p&&p.classId==='swordsman'&&!h.secondary;
    if(enemy&&h.attacker===p)target.statuses.foregroundRead=.40;
    // Several impacts can resolve before the next AI tick. A graph boss must
    // still perform its committed phase change if a burst would end phase one.
    const phaseGate=target.boss&&!!def?.graph&&target.phase===1;
    const phaseAt=def?.phaseAt??.5;
    const threshold=target.maxHp*phaseAt;
    const burst=outgoing&&(!!h.sourceAction?.spell?.ultimate||h.move===bloodMoonMove.id)&&
      (target.hp>threshold||!!target.statuses.finishBurst);
    // Use the same strict ratio as Foes.update. For 5250 HP, 56% rounds
    // to 2940.0000000000005, but 2940/5250 is still in phase one.
    const whole=Math.floor(threshold);
    const lastPhaseTwoHp=whole/target.maxHp<phaseAt?whole:whole-1;
    const floor=phaseGate?Math.max(1,burst?Math.ceil(target.maxHp*DAMAGE.burstFloor):lastPhaseTwoHp):0;
    const ropeWard=enemy&&h.attacker===p?this.roomPressure?.protection(target)??0:0;
    if(ropeWard)damage*=1-ropeWard;
    if(outgoing){
      if(def?.reprisal&&this.foes.field.brace(target)){
        damage*=.52;poiseDamage*=.22;
      }
      damage=this.foes.field.absorb(target,damage);
      if(counterHit&&target.statuses.shellCharge>0)poiseDamage=Math.max(poiseDamage,target.poise);
    }
    const cross=direct&&!shielded&&target.hp>floor&&h.sourceAction&&this.crossing.confirm(p,target,h.sourceAction);
    if(cross){
      const sign=this.book.passives;
      poiseDamage+=24+(sign.letter_impact||0);
      if(sign.letter_stride&&p.cooldowns.assist>0)p.cooldowns.assist=Math.max(0,p.cooldowns.assist-sign.letter_stride);
      if(sign.letter_ward){
        p.statuses.ward=Math.max(p.statuses.ward||0,Math.round(sign.letter_ward*p.maxHp/100));
        p.statuses.wardTime=Math.max(p.statuses.wardTime||0,2.2);
      }
    }
    const accent=direct&&!shielded&&target.hp>floor?this.links.land(this,this.time,this.book,this.library,target,h,
      {paid:paidSkill,back:backAttack,counter:counterHit,crit}):undefined;
    if(accent){
      poiseDamage+=accent.poise;
      if(accent.power)damage+=accent.power*Math.min(this.book.stats.attack*2,h.amount/(1+(this.book.gearDamageBonus??0)));
      if(accent.burn||accent.slow)h={...h,burn:Math.max(h.burn||0,accent.burn||0),slow:Math.max(h.slow||0,accent.slow||0)};
      if(accent.set){p.statuses.setPulse=.82;p.statuses.setIndex=GEAR_SET_IDS.indexOf(accent.set);}
    }
    const actual=Math.min(target.hp-floor,Math.max(1,Math.round(damage)));
    if(actual<=0)return false;
    target.hp-=actual;
    if(phaseGate&&burst&&target.hp<=threshold&&this.awakening?.action===h.sourceAction&&h.sourceAction?.spell?.ultimate)
      target.statuses.finishBurst=1;
    if(outgoing){
      this.foes.field.struck(target,!!h.secondary);
      if(def?.reprisal&&target.hp>threshold)this.foes.field.pressureHit(target,actual);
    }
    if(shatter)target.statuses.frozen=0;
    if(shock)target.statuses.shockDelay=buildup.lightning.icd;
    // Contact with a shield is still a timed cancel; only unblocked hits earn bonus refunds.
    if(direct&&h.sourceAction)h.sourceAction.lastContact=this.time;
    if(direct&&!shielded){
      this.style.contact(h);
      if(counterHit&&!h.secondary)this.style.bonus(35);
      const action=h.sourceAction;
      if(action){
        if(action.refundsOnHit){
          action.refundsOnHit=false;
          for(const [id,skill] of this.library)if(!skill.ultimate&&p.cooldowns[id]>0)
            p.cooldowns[id]=Math.max(0,p.cooldowns[id]-combatBalance.finisherRefund);
        }
      }
      const uniq=this.book.uniqueEffects;
      if(outgoing&&uniq?.length){
        if(counterHit&&uniq.includes('bell_verdict')){
          let bestId='';let bestCd=0;
          for(const [id,skill] of this.library)if(!skill.ultimate&&(p.cooldowns[id]||0)>bestCd){bestCd=p.cooldowns[id];bestId=id;}
          if(bestId)p.cooldowns[bestId]=Math.max(0,bestCd-1.2);
        }
        if(shatter&&uniq.includes('frost_echo')){
          p.stamina=clamp(p.stamina+p.maxStamina*.20,0,p.maxStamina);
          if(p.maxMana>0)p.mana=clamp(p.mana+p.maxMana*.20,0,p.maxMana);
          for(const [id,skill] of this.library)if(!skill.ultimate&&p.cooldowns[id]>0)p.cooldowns[id]=Math.max(0,p.cooldowns[id]-1.0);
        }
      }
    }
    if(enemy&&h.attacker===p&&!h.secondary)this.roomPressure?.struck(target);
    const roomClear=enemy&&target.hp===0&&!target.statuses.temporary&&!this.foes.pendingWaves&&
      !this.complete&&this.enemies.every(foe=>foe===target||foe.dead||!!foe.statuses.temporary);
    const physicalImpact=h.slam?'slam':h.launch&&enemy&&!target.boss&&!(target.statuses.launchGuard>0)?'launch':h.heavy?'heavy':'tap';
    const exhausted=enemy&&target.poise>0&&poiseDamage>0&&poiseDamage>=target.poise&&!target.statuses.breakGuard;
    const canCollapse=enemy&&(target.boss||target.elite||target.tier==='elite');
    const impact=blocked?'guard':exhausted?'break':physicalImpact;
    target.hitFlash=blocked?.018:h.heavy?.080:.048;
    // Keep the base strike eligible when F10 shortens the break pause. The
    // gameplay event classification does not depend on these tuning values.
    const rush=direct&&!blocked&&(h.move==='guardian_ram'||h.move==='priest_shoulder');
    const volley=outgoing&&h.secondary&&h.sourceAction?.spell?.ultimate&&h.move===h.sourceAction.motion.id;
    const stage=h.sourceAction?.normalStage;
    const accentTap=enemy&&direct&&!blocked&&physicalImpact==='tap'&&stage&&stage>=2&&p.profession&&p.classId==='swordsman';
    const base=rush?'heavy':impactLevel(h.move,blocked?'guard':physicalImpact,enemy);
    const broke=exhausted&&(!blocked||target.hp>0);
    const feelKey=broke&&hitFeel.break.stopFrames>=hitFeel[base].stopFrames?'break':accentTap?'light_mid':base;
    const feel=hitFeel[feelKey];
    const displacement=accentTap&&!broke?hitFeel[base]:feel;
    const finisherDown=swordBody&&!target.elite&&!target.boss&&h.move==='ground_6';
    // The Priest turns the second chain pass inward and lifts almost in place.
    // Carry the actual body into the falling hammer's own pocket, not forward.
    const chainPull=impact!=='guard'&&h.move==='priest_normal_2'&&!target.boss&&!target.elite&&!(target.statuses.anchor>0);
    const rise=impact!=='guard'&&h.move==='priest_normal_3';
    const kick=h.dir*knockbackVelocity(rush?(h.move==='guardian_ram'?126:95):chainPull?-13:rise?2:finisherDown?(hitFeel.finisher.knockbackPx??0):(displacement.knockbackPx??0),STEP,!!target.elite);
    const point=h.point??{x:target.x,y:target.y,z:target.z+57};
    const contact:NonNullable<CombatEvent['data']>={secondary:!!h.secondary,targetVisual:target.visualId,opening,blocked,impact,feel:feelKey,material:def?.material??'flesh'};
    if(outgoing)Object.assign(contact,{counterHit,backAttack,crit,otg,shatter,shock,executionFinale:!!h.sourceAction?.executionFinale});
    if(cross)contact.crossLane=true;
    if(accent?.link)contact.link=accent.link;
    if(accent?.set)contact.resonance=accent.set;
    if(direct&&h.sourceAction?.normalStage!==undefined)contact.normalStage=h.sourceAction.normalStage;
    if(volley)contact.awakeningBeat=this.awakening?.beat??0;
    if(rush)contact.rush=true;
    if(ropeWard)contact.snowCord=true;
    if(h.sharedImpact)contact.sharedImpact=true;
    if(h.attacker===p&&isBodyArt(h.sourceAction?.spell?.effect))contact.bodyArt=true;
    this.emit('hit',{...point,actorId:h.attacker.uid,targetId:target.uid,moveId:h.move,element:h.element,amount:actual,dir:h.dir,heavy:h.heavy,
      targetX:target.x,targetY:target.y,shieldStroke:!h.secondary&&h.attacker===p?h.sourceAction?.motion.shieldStroke:undefined,...(h.bladeSweep?{bladeSweep:h.bladeSweep}:{}),data:contact});
    if(direct&&h.sourceAction?.recast&&!h.sourceAction.hit&&actual>0&&!blocked)this.style.bonus(30);
    h.onHit?.(target,point);
    if(enemy&&!target.statuses.anchor&&!h.secondary){
      if(blocked)target.statuses.guardRecoil=.075;
      if(impact==='break'||impact==='heavy'||impact==='slam')target.statuses.heavyRecoil=.22;
    }
    if(enemy){
      let brokePoise=false;
      if(volley&&target.hp>0&&!target.boss&&!target.elite&&!target.statuses.anchor&&!blocked){
        // Keep the next strike in reach. Do not use the juggle allowance or trigger on-hit rewards.
        target.stagger=Math.max(target.stagger,.14);
        this.foes.interrupt(target);pose(target,'hurt');
        const brace=p.profession==='guardian';
        target.vx=brace?h.dir*360:clamp((h.sourceAction!.start.x+h.sourceAction!.direction*132-target.x)*2,-152,152);
        if(p.profession==='priest'||p.profession==='paladin'||!p.profession&&p.classId==='swordsman')
          target.vz=Math.max(target.vz,105);
      }
      if(target.hp<=0){
        target.dead=true;target.hp=0;this.foes.interrupt(target);pose(target,'dead');
        if(!target.boss&&!target.statuses.anchor){
          target.statuses.deathDrift=.36;
          target.vx=target.tier==='grunt'?h.dir*Math.max(275,Math.abs(kick)):kick;
          if(h.slam){target.z=0;target.vz=0;}
          else if(h.launch||h.heavy||target.tier==='grunt'){
            const previous=target.vz;
            target.vz=Math.max(target.vz,h.launch?178:110);
            if(h.launch&&h.move==='sky_break'&&target.vz>previous)contact.launched=true;
          }
        }
        if(h.attacker===p&&!h.secondary&&h.move==='ground_3')this.foes.noteGroundThrustKill(target);
        if(!target.statuses.temporary){
          if(this.combo>=2||target.elite||target.boss)this.style.bonus(target.boss?120:target.elite?60:30);
          p.stamina=clamp(p.stamina+10,0,p.maxStamina);
          if(p.maxMana>0)p.mana=clamp(p.mana+8,0,p.maxMana);
          // Elites already trigger EncounterField's 1.5s dew/CD refund; give regular grunts a light 0.55s trim for pack flow.
          if(!target.elite&&!target.boss){
            for(const k of Object.keys(p.cooldowns)){
              if(p.cooldowns[k]>0&&this.library.has(k)&&!this.library.get(k)?.ultimate)p.cooldowns[k]=Math.max(0,p.cooldowns[k]-.55);
            }
          }
          this.emit('kill',{...point,actorId:p.uid,targetId:target.uid,moveId:h.move,kind:target.tier,dir:h.dir,element:h.element,
            data:{definitionId:target.definitionId,xp:def?.xp??0,runes:def?.reward??0,boss:target.boss,elite:target.elite,
              ...(roomClear&&!h.sharedImpact?{roomClear:true}:{})}});
        }
      }else{
        // A collapsed target keeps a zero bar. Further hits during its break
        // guard deal damage without restarting the kneel or its immunity.
        const canDamagePoise=target.poise>0&&!(target.statuses.breakGuard>0);
        if(canDamagePoise)target.poise-=poiseDamage;
        const broken=canDamagePoise&&target.poise<=0;
        if(broken){
          brokePoise=true;this.style.bonus(95);const execute=this.foes.executeWindow(target);
          target.poise=execute>0?0:target.maxPoise;target.stagger=execute|| (target.boss?1.53:1.02);
          if(execute>0)this.foes.collapse(target,execute);
          target.statuses.breakGuard=target.stagger+.27;
          // Preserve reduced damage/guard contact, but expose the actual new
          // opening to feedback. No cue is added to a shield that held or died.
          if(blocked)contact.earnedBreak=true;
          if(target.definitionId==='rootguard'&&h.heavy&&h.dir===-target.dir&&target.z<6){
            target.statuses.frontalBreak=GUARD_REACTION;target.poseTime=0;
          }
          if(!execute)this.foes.interrupt(target);
          this.emit('message',{...point,targetId:target.uid,kind:canCollapse?'poise-break':'stagger',text:execute>0?'架势崩解':'踉跄'});}
        const phase=target.action?.phase;
        const armoured=swordBody&&(target.tier==='elite'||target.elite)&&(phase==='startup'||phase==='active')&&!broken&&
          (!this.config.waves||!h.heavy&&h.move.startsWith('ground_')&&h.dir===-target.dir);
        if(otg&&!target.boss&&!shielded&&!target.statuses.otgBounced&&(h.heavy||h.slam||h.launch)){
          target.vz=DAMAGE.otg.bounce;target.statuses.otgBounced=1;target.statuses.launchGuard=.64;
          target.statuses.stand=Math.max(target.statuses.stand||0,.37);
          contact.otgBounced=true;
        }
        if(!otg&&!(target.statuses.bossCollapse>0)&&!target.boss&&(!h.secondary||h.crowdControl)&&!target.statuses.anchor&&!armoured&&(!blocked||broken)&&
          (!(target.statuses.stand>0&&!h.heavy)||(swordBody&&!target.elite))){
          const wind=phase==='startup';
          if(broken||!wind||swordBody&&!target.elite||poiseDamage>=(target.elite?52:25)){
            target.stagger=Math.max(target.stagger,h.heavy?.20:.105);this.foes.interrupt(target);
            if(swordBody&&!target.elite)pose(target,'hurt');
          }
          if(!wind||broken||target.stagger>0){
            const reel=h.sourceAction?.spell;
            target.vx=reel?.effect==='blades'&&reel.pull&&!target.elite&&outgoing
              ?clamp((p.x+h.sourceAction!.direction*58-target.x)*4,-330,330):kick;
          }
          if(finisherDown){
            target.statuses.down=.27;target.statuses.stand=.43;pose(target,'knockdown');
            if(target.z>0){target.vz=-630;target.statuses.slam=1;}
          }else if(h.slam&&target.z>0){target.vz=-630;target.statuses.slam=1;}
          else if(h.launch&&!(target.statuses.launchGuard>0)&&(target.statuses.juggles||0)<5){
            target.statuses.juggles=(target.statuses.juggles||0)+1;
            const previousZ=target.z,previousVz=target.vz;
            target.z=Math.max(1,target.z);target.vz=Math.max(target.vz,h.launch*(target.statuses.juggles>1?.82:1));
            if(h.move==='sky_break'&&(target.z>previousZ||target.vz>previousVz))contact.launched=true;
            target.stagger=Math.max(target.stagger,Math.min(.68,.18+h.launch/900));
          }else if(!h.slam&&!h.secondary&&target.z>8&&target.vz<=0&&(target.statuses.juggles||0)<5){
            // Light juggle sustain pop catches falling airborne mobs to keep follow-up chains alive without pushing ground chains above finisher height.
            target.vz=Math.max(target.vz,185);
            target.stagger=Math.max(target.stagger,.24);
          }
        }
        if(blocked&&!broken&&!target.boss&&!target.statuses.anchor&&!h.secondary&&!armoured)target.vx=kick;
        if(direct&&!shielded&&!shatter){
          const proc=inflict(target,h,paidSkill);
          if(proc)contact.buildup=proc;
          if(proc==='frost')this.foes.interrupt(target);
        }
        if(h.burn&&!h.secondary){
          target.statuses.burn=h.burn;const old=this.burns.get(target.uid);
          const {attacker,move,dir,element,piercesGuard}=h;
          // A burn lives on the target, not in the original collision. Reuse
          // its source and guard direction, but no contact point or launcher.
          this.burns.set(target.uid,{next:old?.next??this.time+.52,
            hit:{attacker,move,dir,element,piercesGuard,amount:this.book.stats.attack*.12,poise:0,knock:0,secondary:true,heavy:false}});
        }
        if(h.slow&&(!h.secondary||h.crowdControl)){
          this.applyFrost(target,Math.min(target.boss?.15:.62,h.slow),!basicMagic);
        }
      }
      if(h.sourceAction?.spell?.style==='shadow-wake'&&direct&&!shielded&&!target.dead&&!h.sourceAction.earnedWake){
        h.sourceAction.earnedWake=true;
        const tune=PROFESSION_RULES.activeArts.launchWake,r=(h.sourceAction.spell.radius??128)*.57;
        // Only a clean front cut earns one backstrike at the physical contact pocket.
        const center={x:clamp(target.x+h.dir*28,38,this.width-38),y:target.y};
        this.fx.zone({...center,owner:p,move:h.move,kind:'shadow-pinline',dir:h.dir,element:'arcane',
          radius:r,depth:r/1.65,delay:tune.delay+.055,duration:tune.delay+.22,
          pulse:()=>{if(!target.dead&&laneDistance(center,target)<=r&&target.z<184)this.hit(target,{...h,
            dir:direction(target.x-center.x,h.dir===1?-1:1),amount:h.amount*tune.ratio,poise:h.poise*tune.ratio,
            launch:undefined,secondary:true,onHit:undefined,point:{x:target.x,y:target.y,z:target.z+57}});}});
      }
      if(p.profession==='elementalist'&&!blocked&&h.attacker===p&&!h.secondary)reactToElement(this,this.fx,target,h);
      if(h.sourceAction?.follow?.kind==='ward-drive'&&!h.secondary&&(!blocked||brokePoise)&&!target.dead&&!target.boss&&!target.statuses.anchor&&target.stagger>0)
        target.vx=h.dir*Math.max(h.dir*target.vx,425);
      if((p.profession||p.classId==='mage'||h.move==='aux_coal_hook')&&!h.secondary)this.classFollows.contact(this.time,p,target,h,!blocked||brokePoise);
      if(p.profession!=='elementalist'&&!blocked&&h.element==='lightning'&&target.statuses.slow>0&&(!basicMagic||target.statuses.skillFrost)&&!h.secondary){
        this.frost.delete(target);target.statuses.slow=0;target.statuses.skillFrost=0;target.statuses.skillFrostTime=0;
        if(target.statuses.fanWingFrost>0)target.statuses.fanWingFrost=0;
        const center=foot(target);
        this.fx.zone({owner:p,kind:'shatter',move:h.move,element:'frost',dir:h.dir,x:center.x,y:center.y,radius:88,depth:53,delay:.075,duration:.23,
          pulse:()=>this.fx.radial(center.x,center.y,88,center.z+130,{...h,element:'frost',amount:this.book.stats.attack*.56,poise:13,knock:22,secondary:true,onHit:undefined})});
      }
      this.recordCombo(actual);
      const siphon=this.book.passives.relicOathSiphon;
      if((siphon||this.book.passives.relicOathWeave)&&h.attacker===p&&!p.dead&&!blocked&&!h.secondary&&h.sourceAction&&!this.relicOathContacts.has(h.sourceAction)){
        this.relicOathContacts.add(h.sourceAction);
        if(siphon&&!(p.statuses.ashSeal>0))p.hp=Math.min(p.maxHp,p.hp+actual*siphon);
      }
      if(!(p.statuses.ashSeal>0))p.hp=Math.min(p.maxHp,p.hp+actual*(passive(this.book,'leech')+professionLeech(p)+(bloodMoon&&h.attacker===p?BLOOD_MOON.lifeSteal:0)));
      if(!h.secondary){
        if(basicMagic&&!(p.cooldowns['focus-'+h.move]>0)){
          p.cooldowns['focus-'+h.move]=.27;p.mana=Math.min(p.maxMana,p.mana+5+passive(this.book,'focus'));
          if(h.element==='fire'||h.element==='lightning'||h.element==='frost'||h.element==='ice')
            this.marks.add(h.element==='ice'?'frost':h.element);
          p.statuses.marks=this.marks.size;
        }
        const action=this.current;
        // Guard contact keeps its chip, tempo and sword Qi. Only a real hit
        // or a newly broken guard earns this action's special Q follow-up.
        if(action&&h.sourceAction===action&&h.attacker===p&&h.move===closeFollowArt&&(!blocked||brokePoise)&&actual>0)
          this.closeFollowContacts.add(action);
        if(action&&h.attacker===p&&action.motion.id===h.move&&h.move.startsWith('ground_')&&(!blocked||brokePoise))
          this.groundedConfirmActions.add(action);
        if(enemy&&h.attacker===p&&!blocked&&!h.secondary&&actual>0&&action?.motion.id===h.move&&!h.move.endsWith('_recast')&&Object.hasOwn(RECAST_SPECS,h.move)){
          const spec=RECAST_SPECS[h.move];
          this.recast={skillId:h.move,until:this.time+spec.window,label:spec.label,kind:spec.kind,element:h.element,dir:h.dir,power:spec.power};
        }
        if(action&&action.motion.id===h.move&&action.motion.blade&&this.book.classId==='swordsman'&&!p.profession&&action.hitIds.size===0)p.statuses.swordQi=Math.min(3,(p.statuses.swordQi||0)+1);
      }
    }else{
      if(h.slow&&!h.secondary)this.applyFrost(p,Math.min(.45,h.slow),false);
      p.statuses.stealth=p.statuses.shadowVeil=p.statuses.veilSpent=0;
      p.invulnerable=this.config.difficulty==='explore'?.58:.43;this.chain=this.chainTime=0;this.pending=[];
      if(!(p.statuses.armor>0)||h.heavy&&!this.bodyArts.isActive||p.hp<=0){
        this.end('interrupted');p.vx=kick;p.stagger=h.heavy?.25:.18;
        if(h.heavy){p.statuses.down=.21;p.statuses.stand=combatBalance.rebound.window;
          if(!(p.cooldowns.rebound>0))p.statuses.reboundWindow=combatBalance.rebound.window;
          pose(p,'knockdown');}else pose(p,'hurt');
      }
      if(p.hp<=0){p.dead=true;p.hp=0;this.recast=undefined;pose(p,'dead');this.emit('player-death',{...foot(p),actorId:p.uid,targetId:h.attacker.uid});}
    }
    if(accent?.arc){
      const other=accent.arc,point={...foot(other),z:other.z+48};
      if(this.hit(other,{attacker:p,dir:direction(other.x-target.x,h.dir),point,move:h.move,amount:this.book.stats.attack*.68,
          element:'lightning',poise:8,knock:24,secondary:true}))
        this.emit('projectile',{...foot(target),z:target.z+48,actorId:p.uid,targetId:other.uid,targetX:other.x,targetY:other.y,
          phase:'arc',kind:'fork',element:'lightning',color:'#b3d8ff',data:{targetZ:point.z}});
    }
    const imprint=this.parryImprintSource;
    // The real fan may contact a neighbor first. Only a direct hit of the
    // enemy caught by the parry, on its own J response, spends this imprint.
    if(enemy&&!h.secondary&&h.attacker===p&&p.statuses.parryImprint>0&&imprint?.target===target
      &&imprint.action&&imprint.action===this.current&&imprint.action.motion.id===h.move){
      this.parryImprintSource=undefined;p.statuses.parryImprint=0;
      const other=this.enemies.filter(e=>e!==target&&!e.dead&&Math.hypot(e.x-target.x,(e.y-target.y)*1.65)<=122
        &&Math.abs(e.z-target.z)<=70).sort((a,b)=>Math.abs(a.x-target.x)-Math.abs(b.x-target.x))[0];
      if(other){
        const from={x:target.x,y:target.y,z:target.z+43},hitAt={x:other.x,y:other.y,z:other.z+43};
        if(this.hit(other,{...h,move:'counter',point:hitAt,dir:direction(other.x-target.x,h.dir),amount:h.amount*.36,
          poise:Math.min(22,h.poise*.35),knock:38,launch:undefined,slam:false,heavy:false,secondary:true,onHit:undefined}))
          this.emit('projectile',{...from,actorId:p.uid,targetId:other.uid,targetX:hitAt.x,targetY:hitAt.y,phase:'arc',
            kind:'imprint-counter',moveId:'counter',element:h.element,color:'#eac28c',data:{targetZ:hitAt.z}});
      }
    }
    if(!h.sharedImpact&&(!h.secondary||roomClear)){
      const action=h.sourceAction??(this.current?.motion.id===h.move&&h.attacker===p?this.current:null);
      let repeats=false;
      if(action){
        // Contacts on the same simulation beat share one pause (an area slash).
        // A subsequent beat of this action is short even when it hits a new foe.
        const first=this.impactBeats.get(action);
        if(first===undefined)this.impactBeats.set(action,this.time);
        else repeats=first!==this.time;
      }
      // A grunt exhausting poise still gets the full local break spark, recoil, sound
      // and opening. Keep the stronger beat on an elite/boss collapse or a real direct
      // punish within the enemy’s authored opening; a travelling skill cannot claim
      // that accent again as it brushes the rest of the group.
      const majorBreak=broke&&(canCollapse||opening&&!h.secondary&&!repeats);
      const timeline=(accentTap||broke)&&!majorBreak?hitFeel[base]:feel;
      const contactStop=repeats?Math.max(hitFeelRules.repeatStopFrames,majorBreak?hitFeel.break.stopFrames:0):timeline.stopFrames;
      const clearanceStop=roomClear?hitFeel.room_clear.stopFrames:0;
      const roomClimax=clearanceStop>contactStop;
      const specialStop=rush&&!repeats?9:h.attacker===p&&h.heavy&&action?.spell?.effect==='stance-counter'?10:
        h.attacker===p&&h.heavy&&action?.spell?.effect==='hold-release'&&p.statuses.fullRelease>0?11:
        repeats&&h.heavy&&isBodyArt(action?.spell?.effect)?hitFeel.slam.stopFrames:0;
      const requestedStop=Math.max(contactStop,clearanceStop,specialStop,accent?.link?(accent.poise>=30?8:5):0);
      this.freezeFrames=Math.max(this.freezeFrames,requestedStop);
      if((!repeats||majorBreak)&&enemy&&h.attacker===p)this.afterImpactSlow(timeline);
      if(roomClimax)this.afterImpactSlow(hitFeel.room_clear);
      const firstArt=enemy&&!blocked&&!h.secondary&&!repeats&&
        ['cinder_slash','sky_break','ashen_step','reed_wave','cinder_bolt','rime_bolt','spark_chain','rime_step'].includes(h.move);
      this.emit('shake',{...point,actorId:h.attacker.uid,dir:h.dir,amount:accent?.link?Math.max(accent.poise>=30?9:6,feel.cameraPx):firstArt?Math.max(7,feel.cameraPx+2):feel.cameraPx,duration:feel.cameraRecoveryMs/1000,
        data:{feel:feelKey,cameraToward:p.x>=point.x?1:-1,...(crit?{crit:true}:{}),...(broke?{earnedBreak:true}:{}),...(roomClimax?{roomClear:true}:{}),...(h.move==='boss_execute'?{execution:true}:{})}});
    }
    return true;
  }
  checkpoint():CombatCheckpoint{
    const p=this.player,amount=p.statuses.ward,remaining=p.statuses.wardTime;
    const ward=amount>0&&remaining>0?{ward:{amount,remaining}}:{};
    const bloodMoon=this.bloodMoonCooldown>0?{remaining:this.bloodMoonRemaining,cooldown:this.bloodMoonCooldown,
      finisherUsed:this.bloodMoonFinisherUsed}:undefined;
    const roomPressure=this.roomPressure?.save();
    const link=this.comboTime>0||this.style.peak>0?{rhythm:{combo:this.combo,damage:this.comboDamage,remaining:this.comboTime,
      styleScore:this.style.score,peakStyleScore:this.style.peak,styleTimeSPlus:this.style.timeSPlus}}:{};
    return {...link,critState:this.critState,...(roomPressure?{roomPressure}:{}),...ward,...(bloodMoon?{bloodMoon}:{}),time:this.time,player:{x:p.x,y:p.y,hp:p.hp,stamina:p.stamina,mana:p.mana,flasks:p.flasks,cooldowns:{...p.cooldowns}},
      enemies:this.enemies.filter(e=>!e.statuses.temporary).map(e=>({uid:e.uid,hp:e.hp,x:e.x,y:e.y,phase:e.phase,dead:e.dead}))};
  }
  private executeRecast(s:SkillDefinition,rc:NonNullable<CombatSystem['recast']>,face:Direction){
    const p=this.player,dir:Direction=rc.kind==='return-slash'?(rc.dir===1?-1:1):face;
    const motionId=s.id+'_recast';
    const returning=rc.kind==='return-slash',slam=rc.kind==='slam'||rc.kind==='quake-slam';
    const startup=returning?STEP:slam?(rc.kind==='slam'?9:7)*STEP:3*STEP;
    const m=castMotion(motionId,rc.label,startup,returning?5*STEP:.12,.16);
    m.family='heavy';m.heavyContact=true;m.reach=185;m.lane=58;m.poise=52;m.power=rc.power;
    const a=this.begin(m,dir,s,false);
    a.recast={kind:rc.kind,element:rc.element};a.power=rc.power;
    p.statuses.armor=Math.max(p.statuses.armor||0,.26);
    if(returning)p.invulnerable=Math.max(p.invulnerable,.20);
    if(slam)p.statuses.chase=0;
    this.emit('action',{...foot(p),actorId:p.uid,moveId:motionId,phase:'recast',kind:rc.kind,dir,element:rc.element,heavy:true,data:{recast:true,bodyArt:true,label:rc.label}});
  }
  private advanceRecast(a:Action,rc:NonNullable<Action['recast']>,before:number){
    const p=this.player,m=a.motion,dir=a.direction,kind=rc.kind;
    const returning=kind==='return-slash',slam=kind==='slam'||kind==='quake-slam';
    const duration=returning?activeEnd(m):m.startup;
    if(before+1e-7>=duration)return;
    const t=clamp(a.age/duration,0,1);
    const distance=returning?195:kind==='cross'?52:kind==='slam'?56:kind==='quake-slam'?76:82;
    const stride=returning?t:t*t*(3-2*t);
    p.x=clamp(a.start.x+dir*distance*stride,38,this.width-38);
    if(slam){
      const lift=kind==='slam'?68:40;
      p.z=a.start.z*(1-t)+4*lift*t*(1-t);
      p.vz=(4*lift*(1-2*t)-a.start.z)/duration;
    }
    if(a.age+1e-7<m.startup)return;
    if(!a.released){
      a.released=true;
      if(slam){
        p.z=p.vz=0;p.statuses.land=.105;p.statuses.bodySlam=.14;this.aerial=0;
        this.emit('land',{...foot(p),actorId:p.uid,moveId:m.id});
      }
      this.emit('action',{...foot(p),actorId:p.uid,moveId:m.id,phase:'strike',
        kind:slam?'air-plunge-combo':returning?'steerable-chain':'hold-release',
        dir,element:rc.element,heavy:true,data:{recast:true,bodyArt:true}});
    }
    const hit:Hit={attacker:p,sourceAction:a,move:m.id,element:rc.element,dir,heavy:true,piercesGuard:true,
      amount:this.book.stats.attack*a.power*(1+.16*Math.max(0,a.rank-1)),poise:54*this.book.stats.poise,
      onHit:()=>{a.hit=true;}};
    const center=(offset:number)=>clamp(p.x+dir*offset,42,this.width-42);
    if(returning){
      // Sweep each occupied lane once. Let the hit reaction carry the foe,
      // leaving anchored, immune and out-of-lane bodies where they stood.
      for(const foe of this.enemies){
        const gap=(foe.x-p.x)*dir;
        if(foe.dead||a.hitIds.has(foe.uid)||gap< -64||gap>64||Math.abs(foe.y-p.y)>74||foe.z>165)continue;
        if(this.hit(foe,{...hit,point:{x:foe.x,y:foe.y,z:foe.z+54},launch:235,knock:64}))a.hitIds.add(foe.uid);
      }
    }else if(slam){
      this.fx.radial(center(44),p.y,182,190,{...hit,poise:64*this.book.stats.poise,slam:true,launch:kind==='slam'?280:240,knock:118});
    }else if(kind==='cross'){
      this.fx.radial(center(68),p.y,176,160,{...hit,knock:128,burn:rc.element==='fire'?1.6:undefined});
    }else{
      this.fx.radial(center(62),p.y,168,175,{...hit,poise:60*this.book.stats.poise,launch:355,knock:158});
    }
  }
  private clearLinks(){
    this.links=new ContactLinks();this.crossing=new CrossLane();
    this.player.statuses.crossReady=this.player.statuses.crossReply=this.player.statuses.partnerBeat=0;
    const s=this.player.statuses;
    s.linkWindow=s.linkCount=s.setPulse=s.pairPulse=s.hearthWindow=0;
  }
  restore(c:CombatCheckpoint){
    this.clearLinks();
    this.lastArt=undefined;this.repriseUntil=0;this.recast=undefined;
    this.weaveRhythm.clear();
    if(!c?.player||!Array.isArray(c.enemies))return;
    this.boons?.reset();this.roomPressure?.restore(c.roomPressure);this.bodyArts.clear();
    this.classFollows.clear();
    this.awakening=undefined;this.foes.reset();this.fx.clear();this.burns.clear();this.end();this.clearInput();this.events=[];this.freezeFrames=0;this.slowMs=0;this.slowScale=1;this.accumulator=0;
    this.combo=0;this.comboDamage=0;this.comboTime=0;this.chain=0;this.aerial=0;this.chainTime=0;
    this.critState=(c.critState??this.config.seed??1)>>>0;
    this.style.restore(c.rhythm);
    if(c.rhythm){this.combo=c.rhythm.combo;this.comboDamage=c.rhythm.damage;this.comboTime=c.rhythm.remaining;}
    const bloodMoon=c.bloodMoon;
    const moonMax=BLOOD_MOON.duration+(this.book.uniqueEffects?.includes('blood_eclipse')?3:0);
    this.bloodMoonRemaining=Number.isFinite(bloodMoon?.remaining)?clamp(bloodMoon!.remaining,0,moonMax):0;
    this.bloodMoonCooldown=Number.isFinite(bloodMoon?.cooldown)?
      clamp(bloodMoon!.cooldown,this.bloodMoonRemaining,moonMax+BLOOD_MOON.cooldownAfterSurge):this.bloodMoonRemaining;
    this.bloodMoonFinisherUsed=bloodMoon?.finisherUsed===true;
    this.chaseTarget=undefined;this.riposteTarget=undefined;this.riposteRecoil=undefined;this.riposteFromMageWard=false;this.riposteRearCatch=false;this.riposteFromIceCharge=false;this.evadeTarget=undefined;this.parryImprintSource=undefined;this.marks.clear();this.frost=new WeakMap();
    for(let i=this.enemies.length-1;i>=0;i--)if(this.enemies[i].statuses.temporary){this.foes.forget(this.enemies[i].uid);this.enemies.splice(i,1);}
    this.time=Math.max(0,c.time||0);const p=this.player,r=c.player;
    Object.assign(p,{x:clamp(r.x,38,this.width-38),y:clamp(r.y,332,566),z:0,vx:0,vy:0,vz:0,hp:clamp(r.hp,0,p.maxHp),
      stamina:clamp(r.stamina,0,p.maxStamina),mana:clamp(r.mana,0,p.maxMana),flasks:clamp(Math.floor(r.flasks),0,this.book.maxFlasks),
      cooldowns:{...r.cooldowns},statuses:{},invulnerable:0,stagger:0,poseTime:0,hitFlash:0,dead:r.hp<=0});
    p.previous=foot(p);pose(p,p.dead?'dead':'idle');
    const ward=c.ward,source=ward&&this.book.skillDefinitions.find(s=>s.effect==='ward'&&this.book.skills[s.id]>0);
    if(source&&ward&&!p.dead&&Number.isFinite(ward.amount)&&Number.isFinite(ward.remaining)&&ward.amount>0&&ward.remaining>0){
      p.statuses.ward=Math.min(ward.amount,p.maxHp);p.statuses.wardTime=Math.min(ward.remaining,source.duration??3.5);
      showWardShell(this.fx,p,source);
      this.events=[]; // Rebuild the shell's representation, not a new cast/receipt.
    }
    for(const e of this.enemies){const s=c.enemies.find(v=>v.uid===e.uid);if(!s)continue;
      const def=this.foes.defs.get(e.uid);
      if(def?.phaseTwoPoise)e.maxPoise=s.phase===2?def.phaseTwoPoise:def.poise;
      Object.assign(e,{hp:clamp(s.hp,0,e.maxHp),x:clamp(s.x,38,this.width-38),y:clamp(s.y,332,566),phase:s.phase===2?2:1,
        dead:!!s.dead||s.hp<=0,z:this.foes.defs.get(e.uid)?.altitude||0,vx:0,vy:0,vz:0,action:null,stagger:0,poseTime:0,
        poise:e.maxPoise,cooldowns:{},statuses:{pack:e.statuses.pack||0},invulnerable:0,hitFlash:0});e.previous=foot(e);pose(e,e.dead?'dead':'idle');}
    // Restoring a door checkpoint clears transient telegraphs. Re-arm
    // each surviving caller using the same expedition definition.
    for(const e of this.enemies)if(!e.dead)this.foes.field.admit(e,this.foes.defs.get(e.uid)?.watchOrder);
    this.foes.nextWave(this.time);
    this.complete=this.config.enemies.length>0&&!this.foes.pendingWaves&&!this.foes.field.pendingBlast&&this.enemies.every(e=>e.dead||!!e.statuses.temporary);
  }
  dispose(){this.stopped=true;this.bodyArts.clear();this.fx.clear();this.foes.reset();this.enemies.length=0;this.current=null;this.recast=undefined;this.riposteRecoil=undefined;this.parryImprintSource=undefined;this.pending=[];this.burns.clear();this.events=[];}
}
