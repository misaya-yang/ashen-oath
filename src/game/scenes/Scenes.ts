import {firstJourney} from '../deferredEntry';
import {crossing} from '../../data/crossings';
import {waitingLetters} from '../../domain/letters';
import {HomecomingScene} from './HomecomingScene';
import {CREW,SIGNAL,crewPosition,fieldKey,fieldPassage,fieldTask,homeKey,homeGuests,boardGifts,sentKey,workOrders,signalPosition,townPassage} from '../../domain/homecoming';
import {FieldMarks} from './pressureMarks';
import {ExpeditionLens} from '../rendering/expeditionLens';
import Phaser from 'phaser';
import {displayTickBudget} from '../rendering/framePacing';
import {boonTiers,chosenBoons,draftedBoons,VAULT_BOONS} from '../../data/vaultBoons';
import {delveSceneSeed} from '../../data/delves';
import {districtDesk,districtHostArt} from '../../data/districtDesks';
import {IVRA_ART,lampDestination} from '../../domain/lamplighter';
import {chalkRoute} from './chalkRoute';
import {residentPoint} from '../../domain/townVisit';
import {townNameplate} from './townLabels';
import {FirstRoomThreshold} from './firstRoomThreshold';
import {LightChainPractice,lightChainSpawns} from './lightChainPractice';
import {runtime,type Interaction} from '../Runtime';
import {isSwordTrimPage} from '../animation/swordTrim';
import {isOptionalRoomPainting,sceneDownload,releaseEnemies} from '../animation/load';
import {CombatSystem} from '../combat';
import {executionTarget} from '../combat/execution';
import {CombatCues} from '../vfx/CombatCues';
import {ActorView,Backdrop,preloadTitleVisuals,preloadCombatActors,releaseActorTextures,releaseRoomPaintings,registerClips} from '../animation';
import {backgrounds,floorRegions} from '../animation/Backdrop';
import type {RenderCoords} from '../animation/ActorView';
import {actorGeometry,foregroundImageCoversPlayer} from '../animation/ActorView';
import {hookPullProgress} from '../animation/weaponGeometry';
import {SURVEY_ROOMS} from '../../data/expeditionSurvey';
import {revealCaptive,revealStoryForeground,isVestryThreatDesk,isLiveMothAttack} from '../animation/roomPaintings';
import {CombatEffects} from '../vfx/CombatEffects';
import {Soundscape} from '../audio/Soundscape';
import {scoreForArea,scorePaused,type ScoreArea} from '../audio/ScorePlayer';
import {CollisionDebug} from '../debug/CollisionDebug';
import {content,type RoomDefinition} from '../../data/content';
import {nightHunt} from '../../data/nightHunts';
import {legends,nightWitness} from '../../data/nightLegends';
import {hangMemorials} from './nightMemorial';
import {chronicle} from '../../data/chronicles';
import {gearName} from '../../domain/gear';
import {roomBreakables,type RoomPropDef} from '../../data/roomProps';
import {
 biomeHazardForRegion,isRoomArchetype,MID_COMBAT_EVENT_META,ROOM_ARCHETYPE_META,roomEchoRelic,
 TACTICAL_PROP_META,V7_PROP_ATLAS_KEY,V7_PROP_FRAMES,
 type BiomeHazardKind,type CombatBarricade,type RoomArchetype,type RoomEchoRelic,type TacticalPropKind,
} from '../../data/v7ArenaMechanics';
import {CURSED_BARGAIN_OPEN_EVENT,CURSED_BARGAIN_RESOLVED_EVENT} from '../../ui/VaultDraft';
import {BossPhaseArt} from '../vfx/BossPhaseArt';
import {bossPhaseCue} from '../../data/bossPhaseCues';
import {BOSS_BANTER} from '../../data/bossBanter';
import {PROLOGUE_CAGE_ID,PROLOGUE_SCENE_ID,XIAOHE_ART} from '../../data/prologue';
import {warmStory} from '../../ui/storyArt';
import {RIVER_STOPS,riverCount,riverRescueCleared,riverRecord,nextRiverRescue} from '../../domain/riverWatch';
import {BELL_TEXTURE,RiverBell,riverBellPoint,riverBellStop} from './riverBell';
import {riverObjectRole,riverRescueRoom,riverGift,RIVER_BALANCE_WINDOW} from '../../data/riverRescue';
import {RiverWorksite,riverEscortBody,riverFitting,RIVER_BANK_ART} from './riverWorksite';
import {bossColdOpen,bossFinalBreath,chapterCardForDungeon,pendingTownStoryScene,prologueOpeningScene,storyBreakFor} from '../../data/v7Narrative';
import {campfireCompanions} from '../../data/v7LivingWorld';
import {partnerCombatCallout,V7_COMPANIONS,type StoryBreakId} from '../../data/v7Companions';
import {vowRank} from '../../data/v7Endgame';
import type {PathId} from '../../data/advancedArts';
import {FIELD_WORD_SECONDS,FieldCaption,wordAlpha} from '../vfx/FieldCaption';
import {SanctuaryMemory} from './sanctuaryMemory';
import {FieldWords} from './fieldWords';
import {drawNpcMoodBadge,npcMoodBadgeKind,TownSpeech} from './townSpeech';
import {returneePosts,ReturneeStall} from './returneeStalls';
import {skillUnlockProfile} from '../../domain/skillUnlock';
import type {Campaign} from '../../domain/Campaign';
import type {CombatEvent,CombatSnapshot,EnemySpawn,VisualSettings} from '../../shared/types';

const textStyle={fontFamily:'"Noto Sans SC", "Microsoft YaHei", sans-serif',fontSize:'15px',color:'#f0dfb9',stroke:'#111820',strokeThickness:4};
const practiceSpawns=():EnemySpawn[]=>runtime.practiceLightChain?lightChainSpawns():runtime.practiceDrill?[
 {id:'drill-center',definition:{...content.enemies.ashbone,hp:480,moves:[],speed:0},x:421,y:445,pack:0},
 {id:'drill-near',definition:{...content.enemies.ashbone,hp:480,moves:[],speed:0},x:490,y:472,pack:0},
 {id:'drill-far',definition:{...content.enemies.ashbone,hp:480,moves:[],speed:0},x:575,y:433,pack:0}
]:[
 {id:'practice-front',definition:content.enemies.ashbone,x:610,y:446,pack:0},
 {id:'practice-rear',definition:content.enemies.rootguard,x:920,y:457,pack:1},
 {id:'practice-range',definition:content.enemies.cinderbow,x:1180,y:410,pack:1}
];
export class Boot extends Phaser.Scene{
 constructor(){super('Boot');}
 private bootFailed=false;
 preload(){
  const journey=firstJourney.peek();
  if(!journey){runtime.attachScene('Boot',key=>this.scene.start(key));runtime.setScreen('loading');}
  const loader=this.load;
  const fail=(message:string)=>{if(!this.bootFailed){this.bootFailed=true;if(journey)runtime.transferFailure(journey,message);else runtime.fail(message);}};
  const resourceFailed=()=>fail('启动资源未能加载，请检查网络后重新读取。');
  const beforeDecode=(_key:string,_type:string,_loader:Phaser.Loader.LoaderPlugin,file:Phaser.Loader.File)=>{
   // Image process errors do not emit Phaser's network-level loaderror.
   const original=file.onProcessError;
   file.onProcessError=function(){resourceFailed();original.call(this);};
  };
  let timeout:number;
  const activity=()=>{
   window.clearTimeout(timeout);if(journey)runtime.transferActivity(journey);
   if(!this.bootFailed)timeout=window.setTimeout(()=>fail('启动资源长时间未响应，请检查网络后重新读取。'),20_000);
  };
  const progress=(value:number)=>{activity();runtime.setLoading(value);};
  const detach=()=>{
   window.clearTimeout(timeout);
   loader.off('fileprogress',activity);
   loader.off('progress',progress);loader.off('loaderror',resourceFailed);loader.off('addfile',beforeDecode);
   loader.off('complete',detach);this.events.off('shutdown',detach);
  };
  activity();loader.on('fileprogress',activity);
  loader.on('progress',progress);loader.on('loaderror',resourceFailed);loader.on('addfile',beforeDecode);
  loader.once('complete',detach);this.events.once('shutdown',detach);
  preloadTitleVisuals(this);
 }
 create(){if(this.bootFailed)return;registerClips(this);runtime.setLoading(1);this.scene.start(firstJourney.arrive()??'Title');}
}
// Loading a room can suspend the world simulation for several frames; a running
// score is one continuous audio graph. A real menu pause/focus loss still mutes it.
function menuScore(scene:Phaser.Scene,area:ScoreArea,dt:number){
 const state=runtime.campaign?.state,mixer=Soundscape.forGame(scene);if(state)mixer.configure(state.settings);
 const track=scoreForArea(area,{victory:state?.result?.reason==='victory'});
 mixer.setScore(track);if(track)mixer.update(dt,scorePaused(runtime.getSnapshot().focused,runtime.pause.keys));
}
export class Title extends Phaser.Scene{
 constructor(){super('Title');}
 // The opaque title painting and the travel illustration are rendered by the UI.
 create(){
  releaseActorTextures(this);this.cameras.main.setBackgroundColor('#09111b');
  runtime.bindCombat(null);runtime.attachScene('Title',key=>this.scene.start(key));runtime.setScreen('title');menuScore(this,'title',0);
 }
}
export class WorldMapScene extends Phaser.Scene{
 constructor(){super('WorldMap');}
 create(){releaseEnemies(this);this.cameras.main.setBackgroundColor('#09111b');runtime.bindCombat(null);runtime.attachScene('WorldMap',key=>this.scene.start(key));runtime.setScreen('map');menuScore(this,'map',0);}
 update(_time:number,delta:number){menuScore(this,'map',Math.min(.1,delta/1000));}
}
export class Results extends Phaser.Scene{
 constructor(){super('Results');}
 create(){releaseEnemies(this);this.cameras.main.setBackgroundColor('#09111b');runtime.bindCombat(null);runtime.attachScene('Results',key=>this.scene.start(key));runtime.setScreen('results');menuScore(this,'results',0);}
 update(_time:number,delta:number){menuScore(this,'results',Math.min(.1,delta/1000));}
}
interface Mark {interaction:Interaction;image?:Phaser.GameObjects.Image;gfx?:Phaser.GameObjects.Graphics;aura?:Phaser.GameObjects.Image;crest?:Phaser.GameObjects.Graphics;badge?:Phaser.GameObjects.Text;doorTint?:number;echoRelic?:RoomEchoRelic;baseScaleY?:number;titleRevision?:number;ring?:Phaser.GameObjects.Image|Phaser.GameObjects.Ellipse;lantern?:Phaser.GameObjects.Graphics;glow?:Phaser.GameObjects.Image;glowSide?:number;glowY?:number;questBadge?:Phaser.GameObjects.Text;moodBadge?:Phaser.GameObjects.Graphics;label:Phaser.GameObjects.Text;foreground?:boolean;doorArt?:boolean;firstThreshold?:FirstRoomThreshold;stall?:ReturneeStall;line?:string}
const DOOR_SETTLE_SECONDS=.28;
abstract class ExpeditionScene extends Phaser.Scene{
 protected campaign!:Campaign;protected sim!:CombatSystem;protected actors=new Map<string,ActorView>();
 protected back!:Backdrop;protected effects!:CombatEffects;protected audio!:Soundscape;
 private motionSuspended=false;
 protected mode:'town'|'dungeon'|'training';protected room:RoomDefinition|null=null;protected roomKey='';protected runId='';protected townId='';
 protected marks:Mark[]=[];protected tickDebt=0;protected sinceSave=0;protected age=0;protected changed=false;protected escort?:Phaser.GameObjects.Image;protected escortLabel?:Phaser.GameObjects.Text;
 private appliedSettings:VisualSettings|null=null;private settlementAge=0;
 private framing=new ExpeditionLens();private chargeZoom=0;private impactOffset={x:0,y:0,zoom:1};
 private prevPos=new Map<string,RenderCoords>();
 private readonly visibleActors=new Set<string>();
 private readonly interpolated:RenderCoords={x:0,y:0,z:0};
 private speech?:TownSpeech;
 private townMemory?:SanctuaryMemory;private words?:FieldWords;private wordTime=0;
 private dualCallout?:FieldCaption;private dualBeat?:{line:string;x:number;y:number;since:number};
 private lastHitBy?:string;
 private fieldMarks?:FieldMarks;private cues?:CombatCues;private oathArt?:BossPhaseArt;
 private lampRoute?:{stop:string;trail:Phaser.GameObjects.Graphics};
 private riverField?:RiverWorksite;
 private weightChime?:number;
 private river?:{
  bell:RiverBell; point:Interaction; label:Phaser.GameObjects.Text; stop:number;
  revision:number; count:number; ready:boolean;
 };
 private lightTrace?:LightChainPractice;private lightTracePlate?:Phaser.GameObjects.Text;
 private debug!:CollisionDebug;
 private breakables:Array<{def:RoomPropDef;hitsLeft:number;hitCd:number;gfx:Phaser.GameObjects.GameObject;shadow?:Phaser.GameObjects.Ellipse;halo?:Phaser.GameObjects.Ellipse}>=[];
 private beacons:Array<{id:string;x:number;y:number;gfx:Phaser.GameObjects.GameObject;halo?:Phaser.GameObjects.Ellipse;label?:Phaser.GameObjects.Text}>=[];
 private ringVfx:Array<{gfx:Phaser.GameObjects.Image|Phaser.GameObjects.Graphics;x:number;y:number;age:number;life:number;startSize:number;endSize:number;tint:number;coreTint:number;isImage:boolean}>=[];
 private onBargainResolved?:(e:Event)=>void;
 private pickups:Array<{x:number;y:number;reward:RoomPropDef['reward'];gfx:Phaser.GameObjects.Graphics|Phaser.GameObjects.Image;halo?:Phaser.GameObjects.Ellipse;age:number}>=[];
 private homecoming?:HomecomingScene;
 private actorClass='';private doorAnnounced=false;
 private cageBubble?:Phaser.GameObjects.Text;private captorBubble?:Phaser.GameObjects.Text;private cageAura?:Phaser.GameObjects.Image;
 private abductionVignette?:{girl:Phaser.GameObjects.Image;bubble:Phaser.GameObjects.Text;age:number};
 private prologueRescuedLocal=false;
 private finalBreath?:ReturnType<typeof bossFinalBreath>;
 constructor(key:string,mode:'town'|'dungeon'|'training'){super(key);this.mode=mode;}
 preload(){
  const campaign=runtime.campaign;if(!campaign)return;
  const scene=this.sys.settings.key,loader=this.load;
  const report=(file:Phaser.Loader.File)=>{
   // Packed sword atlases already have an independent, lossless retry path.
   if(!isSwordTrimPage(file.key)&&!isOptionalRoomPainting(file.key))runtime.transferFailure(scene,'无法读取场景资源，请返回标题后重试。');
  };
  const beforeDecode=(_key:string,_type:string,_loader:Phaser.Loader.LoaderPlugin,file:Phaser.Loader.File)=>{
   if(isSwordTrimPage(file.key))return;
   const original=file.onProcessError;
   file.onProcessError=function(){report(this);original.call(this);};
  };
  const activity=()=>runtime.transferActivity(scene);
  const stopMeasuring=sceneDownload(this,value=>runtime.transferProgress(scene,value));
  const detach=()=>{
   stopMeasuring();loader.off('fileprogress',activity);loader.off('load',activity);
   loader.off('loaderror',report);loader.off('addfile',beforeDecode);
   loader.off('complete',detach);this.events.off('shutdown',detach);
  };
  loader.on('fileprogress',activity);loader.on('load',activity);
  loader.on('loaderror',report);loader.on('addfile',beforeDecode);
  loader.once('complete',detach);this.events.once('shutdown',detach);
  const townBodies:Record<string,string>={scribe:'keeper',pilot:'wanderer',standard:'knight'};
  const scopeNpcs:string[]=[];
  if(this.mode==='town'){
   scopeNpcs.push('npc:ivra',...homeGuests(campaign.state).map(g=>'npc:'+g.body));
   if(!this.textures.exists('npc:ivra'))this.load.image('npc:ivra',IVRA_ART);
   const townDef=campaign.currentTown();
   if(townDef.id==='sanctuary'&&(campaign.seventhLampHome()||campaign.state.flags.prologueRescued)){
    scopeNpcs.push('npc:xiaohe');
    if(!this.textures.exists('npc:xiaohe'))this.load.image('npc:xiaohe',XIAOHE_ART);
   }
   if(townDef.id==='sanctuary'&&!runtime.isVaultSession){
    const campBodies:Record<PathId,string>={swordsman:'npc:knight',mage:'npc:scribe',paladin:'npc:knight',assassin:'npc:wanderer',guardian:'npc:standard',priest:'npc:smith',elementalist:'npc:pilot'};
    for(const job of campfireCompanions(campaign.state))scopeNpcs.push(campBodies[job]??'npc:knight');
   }
   for(const id of townDef.people){
    const desk=districtDesk(campaign.state.town,id),lead=districtHostArt(id),texture=desk?.texture??lead?.texture,path=desk?.portrait??lead?.path;
    if(texture&&path){scopeNpcs.push(texture);if(!this.textures.exists(texture))this.load.image(texture,path);}
    else scopeNpcs.push('npc:'+(townBodies[id]||id));
   }
  }
  const curRoom=this.mode==='dungeon'?campaign.currentRoom():null;
  const rescueEscort=curRoom?.escort&&riverEscortBody(curRoom.escort.body);
  const needXiaohe=rescueEscort?.key==='npc:xiaohe'||curRoom?.escort?.name==='小禾'||curRoom?.escort?.body==='xiaohe'||curRoom?.sceneId===PROLOGUE_SCENE_ID||
    (curRoom?.sceneId==='d_rootcourt_path'&&!riverRescueRoom(curRoom.key)&&!campaign.state.clears.rootcourt&&!campaign.state.flags.prologueRescued);
  if(needXiaohe){
   scopeNpcs.push('npc:xiaohe');
   if(!this.textures.exists('npc:xiaohe'))this.load.image('npc:xiaohe',XIAOHE_ART);
  }else if(curRoom?.escort&&curRoom.escort.body!=='window-lamp')scopeNpcs.push(rescueEscort?.key??'npc:wanderer');
  const scopeProps=curRoom&&riverRescueRoom(curRoom.key)?[]:(curRoom?.objects??[]).map(o=>'prop:'+o.prop);
  if(curRoom&&riverRescueRoom(curRoom.key)){
   const rescue=riverRescueRoom(curRoom.key)!;
   const route=riverRecord(campaign.state,rescue.index);
   for(const obj of curRoom.objects??[]){
    const role=riverObjectRole(curRoom.key,obj.id,route?.reply);
    const fitting=role&&riverFitting(role);
    if(fitting&&!scopeProps.includes(fitting))scopeProps.push(fitting);
   }
   if(!this.textures.exists(RIVER_BANK_ART))this.load.image(RIVER_BANK_ART,'assets/v7/river-gate.webp');
  }
  if(curRoom?.escort?.body==='window-lamp')scopeProps.push('prop:vault-votive');
  if(curRoom&&!runtime.isVaultSession&&riverBellStop(campaign.state)!==undefined)scopeProps.push(BELL_TEXTURE);
  // The prologue has its own cage/rescue art and no breakables or echoes.
  if(this.mode==='dungeon'&&curRoom?.sceneId!==PROLOGUE_SCENE_ID)scopeProps.push(V7_PROP_ATLAS_KEY);
  const crew=this.mode==='town'?townPassage(campaign.state,runtime.isVaultSession):undefined;
  if(crew)scopeNpcs.push('npc:'+crew.body);
  if(this.mode==='town')for(const [,prop] of boardGifts(campaign.state))scopeProps.push('prop:'+prop);
  if(this.mode==='town')for(const post of returneePosts(campaign.state)){
   scopeNpcs.push('npc:'+post.person.body);
   scopeProps.push('prop:'+post.prop,'prop:vault-votive');
  }
  if(crew||curRoom&&fieldTask(campaign.state,campaign.state.run))scopeProps.push('prop:return-light');
  if(curRoom?.sceneId===PROLOGUE_SCENE_ID&&!scopeProps.includes('prop:cage'))scopeProps.push('prop:cage');
  const rawRegion=this.mode==='town'?(backgrounds[campaign.state.town]?campaign.state.town:campaign.currentTown().art):this.mode==='training'?'sanctuary':campaign.currentDungeon()?.region||'ashwood';
  const regionKey=backgrounds[rawRegion]?rawRegion:'sanctuary';
  const floorKey=floorRegions.includes(regionKey)?regionKey:'sanctuary';
  this.actorClass=campaign.state.profession??campaign.state.classId;
  const enemies=this.mode==='training'?practiceSpawns():this.mode==='dungeon'?campaign.spawns():[];
  preloadCombatActors(this,campaign.state.classId,[...enemies,...(this.mode==='dungeon'?campaign.pillarSpawns():[])].map(spawn=>spawn.definition),
    curRoom?.sceneId,campaign.state.profession,{mode:this.mode,regionKey,floorKey,panorama:curRoom?.panorama,npcs:scopeNpcs,props:scopeProps,includeConfluence:!!campaign.state.run?.delve});
 }
 create(){
  const scene=this.sys.settings.key;
  // Phaser calls create even if some files failed; never attach a partial room.
  if(runtime.hasTransferFailed(scene))return;
  try{this.createArea();}
  catch(error){
   console.error('Could not start Ashen scene:',scene,error);
   runtime.transferFailure(scene,'未能绘制场景，请返回标题后重试。');
  }
 }
 private createArea(){
  this.campaign=runtime.campaign!;if(!this.campaign){this.scene.start('Title');return;}
  registerClips(this);
  const c=this.campaign,run=c.state.run;this.townId=c.state.town;this.runId=run?.id||'';this.roomKey=run?.room||'';this.room=this.mode==='dungeon'?c.currentRoom():null;
  this.appliedSettings=null;this.tickDebt=0;this.sinceSave=0;this.age=0;this.changed=false;this.settlementAge=0;this.framing=new ExpeditionLens();this.marks=[];this.actors=new Map();this.prevPos.clear();
  this.lightTrace=undefined;this.lightTracePlate=undefined;this.doorAnnounced=false;this.prologueRescuedLocal=false;this.finalBreath=undefined;
  const town=this.mode==='town',training=this.mode==='training',d=c.currentDungeon(),width=town?c.currentTown().width:training?1520:this.room?.width||1280;
  const battle=this.mode==='dungeon'?c.roomBattle():undefined;
  const enemies=training?practiceSpawns():battle?.enemies??[];
  const checkpoint=this.mode==='dungeon'?c.checkpoint():null;
  this.wordTime=0;this.words=this.mode==='dungeon'?new FieldWords(this,!checkpoint||checkpoint.time<=0,!!run?.events.frontierRisk):undefined;
  this.dualCallout=this.mode==='dungeon'?new FieldCaption(this,'story:dual-callout','#ffe7b0'):undefined;
  this.dualBeat=undefined;this.lastHitBy=undefined;
  const delve=this.mode==='dungeon'?run?.delve:undefined;
  const seed=delve?delveSceneSeed(delve,run!.room):c.state.runCounter+17;
  const roomTactic=this.mode==='dungeon'?c.currentRoomTactic():undefined;
  const sceneRegion=town?c.state.town:training?'sanctuary':delve?'vault':d?.region||'ashwood';
  const roomIdx=d?d.rooms.findIndex(r=>r.key===this.roomKey):0;
  const volatileVow=vowRank(run?.ashenVows,'volatile_grounds')>0;
  let biomeHazard:BiomeHazardKind|undefined;
  if(this.mode==='dungeon'&&!training&&run?.v7Arena===1&&this.room?.sceneId!==PROLOGUE_SCENE_ID&&!this.room?.chief&&enemies.length>0){
   const isHazardRoom=this.room?.archetype==='hazard'||run.roomArchetypes?.[this.roomKey]==='hazard';
   // The downriver beaches share a forest painting, not the kiln floor.
   // Otherwise alternating fire credits all three kills to an idle rescuer.
   const atBeach=!!this.room&&riverRescueRoom(this.room.key)?.index===0;
   const isMidChapterCombat=!delve&&!roomTactic&&roomIdx>=1&&!atBeach;
   if(isHazardRoom||isMidChapterCombat||volatileVow){
    const hazardRegion=delve&&this.room?.panorama?(
     this.room.panorama==='belfry'?'bellcrypt':
     this.room.panorama==='lagoon'||this.room.panorama==='moonchannel'?'drowned':
     this.room.panorama==='ramfoundry'?'sunforge':sceneRegion
    ):sceneRegion;
    biomeHazard=biomeHazardForRegion(hazardRegion);
   }
  }
  let storyBreak:StoryBreakId|undefined;
  if(this.mode==='dungeon'&&!training&&!delve&&this.room?.chief&&d?.boss&&(!checkpoint||checkpoint.time<=0)){
   storyBreak=storyBreakFor(d.boss,c.state);
  }
  this.speech=town?new TownSpeech(runtime.isVaultSession):undefined;
  this.fieldMarks=town?undefined:new FieldMarks(this);
  this.cues=town?undefined:new CombatCues(this,uid=>actorGeometry(this,uid)?.head);this.oathArt=town?undefined:new BossPhaseArt(this);
  this.sim=new CombatSystem({...battle,roomTactic,biomeHazard,storyBreak,autoExecute:c.state.settings.autoExecute,player:c.getLoadout(runtime.openStudy),boons:chosenBoons(run),boonTiers:boonTiers(run),ashenVows:run?.ashenVows,vowHeat:run?.vowHeat,bossRemix:run?.bossRemix,trueAether:run?.trueAether,skillUnlockStage:skillUnlockProfile(c.state,training).stage,enemies,width,difficulty:this.mode==='dungeon'?(run?.difficulty??c.state.difficulty):c.state.difficulty,spawn:town?c.state.townPosition:{x:176,y:445},training,
   waves:this.room?.waves,seed});
  if(checkpoint)this.sim.restore(checkpoint);
  this.back=new Backdrop(this,town?c.currentTown().art:training?'sanctuary':d?.region||'ashwood',width,town?c.state.town:undefined,this.room?.sceneId,this.room?.panorama);
  this.back.setFieldSoftening(c.state.settings.softenBattlefield!==false);
  this.effects=new CombatEffects(this,c.state.settings,c.state.classId==='mage'&&!town,town,sceneRegion);this.audio=Soundscape.forGame(this);this.audio.configure(c.state.settings);
  const initial=this.sim.snapshot,bossRoom=!!this.room?.chief||this.mode==='dungeon'&&initial.enemies.some(e=>e.boss&&!e.dead);
  this.audio.setRegion(town?c.state.town:training?'sanctuary':d?.region||'ashwood',bossRoom,scoreForArea(this.mode,{boss:bossRoom,vault:!!delve}),
    this.mode==='dungeon'&&initial.enemies.some(e=>e.boss&&e.phase===2&&!e.dead)&&(!initial.bossTransition||initial.bossTransition.stage==='return'));this.effects.onCoinPickup=()=>this.audio.playWorldCue('coin');
  this.debug=new CollisionDebug(this);
  const shot=this.framing.sample(width,this.sim.player,this.sim.enemies,0);
  this.impactOffset={x:0,y:0,zoom:1};this.cameras.main.setBounds(0,0,width,720).setZoom(shot.zoom).setScroll(shot.x,shot.y);
  this.back.sync(shot.x,0,0,shot.y);
  if(town){this.townMarks();for(const mark of this.marks)if(mark.image)this.back.groundResident(mark.image.x,mark.image.y,mark.image.displayWidth);}else if(!training)this.roomMarks();
  else if(runtime.practiceLightChain){
   this.lightTrace=new LightChainPractice();
   this.lightTracePlate=this.add.text(760,205,this.lightTrace.text(),{...textStyle,fontSize:'18px',align:'center',lineSpacing:5})
    .setOrigin(.5,0).setName('training:light-chain');
  }else if(!globalThis.matchMedia?.('(pointer:coarse)').matches)this.add.text(610,142,'N 换技　·　Y U I O P G　·　1 2 3 4　·　T 复位　·　Esc 连段',
    {...textStyle,fontSize:'17px'}).setOrigin(.5).setScrollFactor(0);
  this.registry.set('ash:inCombat',!town&&enemies.length>0);
  this.syncActors(0);this.updateMarks();
  if(this.room?.chief){
   this.audio.playWorldCue('boss-intro');
  }else if(this.mode==='dungeon'&&d&&!delve&&this.room?.sceneId!==PROLOGUE_SCENE_ID){
   const night=nightHunt(d.id),chapter=chronicle(d.id);
   if(night||chapter){
    if(night&&this.roomKey==='post0')runtime.toast(night.rank===7?legends[night.army].summons:night.captain+' · '+night.crime+'。');
    if(chapter&&this.roomKey==='entry')runtime.toast(chapter.objective);
   }
   const echoes=!night&&!chapter?(content.regions[d.region] as {echoes?:Array<{x:number;text:string}>}|undefined)?.echoes:undefined;
   if(!this.riverField&&echoes?.length&&run?.v7Arena!==1){
    const idx=d.rooms.findIndex(r=>r.key===this.roomKey)%echoes.length;
    const echo=echoes[Math.max(0,idx)];
    if(echo?.text&&!c.state.lore.includes(echo.text)){
     c.recordLoreEcho(echo.text);
     // Screen-space text stays above the fight through lens zoom and impact shake.
     runtime.toast(echo.text);
    }
   }
  }
  if(this.mode==='dungeon'&&typeof window!=='undefined'){
   this.onBargainResolved=(ev:Event)=>{
    const detail=(ev as CustomEvent<{bargainId?:string}>).detail;
    this.applyBargainLive(detail?.bargainId);
   };
   window.addEventListener(CURSED_BARGAIN_RESOLVED_EVENT,this.onBargainResolved);
  }
  this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.release());
  runtime.bindCombat(this.sim);runtime.attachScene(this.sys.settings.key,key=>this.scene.start(key),{interact:()=>this.interact(),checkpoint:()=>this.checkpoint(),reset:()=>this.reset(),refresh:()=>this.refresh(),
   lightGuideRoute:stop=>this.lightGuideRoute(stop),
   bellLesson:()=>{
    const instrument=new Soundscape(this);
    return {ring:tone=>{instrument.configure(c.state.settings);instrument.ringBell(tone);},stop:()=>instrument.destroy()};
   }});runtime.setScreen('play');
  if(this.mode==='dungeon'&&!runtime.training&&d&&!delve&&this.room?.sceneId===PROLOGUE_SCENE_ID){
   if((!checkpoint||checkpoint.time<=0)&&!c.hasSeenBeat('prologue_opening')){
    const opening=prologueOpeningScene(c.state);
    warmStory(opening,c.state.profession??c.state.classId);
    runtime.openStoryStage(opening);
   }
  }
  if(this.mode==='dungeon'&&!runtime.training&&d&&!delve&&this.room?.sceneId!==PROLOGUE_SCENE_ID){
   if(this.roomKey===d.rooms[0]?.key){
    const card=chapterCardForDungeon(d.id);
    if(card&&!c.hasSeenBeat(card.id)){
     c.markBeatSeen(card.id);
     runtime.showChapterCard(card);
    }
   }
   if(this.room?.chief&&d.boss&&c.state.route==='dungeon'&&(!checkpoint||checkpoint.time<=0)&&initial.enemies.some(e=>e.boss&&!e.dead)){
    const coldOpen=bossColdOpen(d.boss,c.state);
    if(coldOpen&&!c.hasSeenBeat(coldOpen.id)){
     warmStory(coldOpen,c.state.profession??c.state.classId);
     runtime.openStoryStage(coldOpen);
    }
   }
  }
  if(town&&!runtime.training&&!runtime.isVaultSession&&!runtime.getSnapshot().panels.length&&!runtime.getSnapshot().storyStage){
   const townScene=pendingTownStoryScene(c.state);
   if(townScene&&!c.hasSeenBeat(townScene.id)){
    warmStory(townScene,c.state.profession??c.state.classId);
    runtime.openStoryStage(townScene,()=>runtime.completeTownArrival());
   }else runtime.completeTownArrival();
  }
 }
 protected townMarks(){
  const town=this.campaign.currentTown();
  if(!runtime.isVaultSession)hangMemorials(this,this.campaign.state,town.board);
  const makeRing=(x:number,y:number):Phaser.GameObjects.Image|Phaser.GameObjects.Ellipse=>{
   if(this.textures.exists('vfx:soft-ring')){
    return this.add.image(x,y+2,'vfx:soft-ring').setDisplaySize(70,18).setTint(0xe5c882).setAlpha(.22).setDepth(900+y);
   }
   return this.add.ellipse(x,y+2,46,11,0xd3bd81,.12).setDepth(900+y);
  };
  const makeGlow=(x:number,y:number,size:number,tint=0xffc25c)=>{
   if(!this.textures.exists('vfx:soft-dot'))return undefined;
   return this.add.image(x,y,'vfx:soft-dot').setDisplaySize(size,size).setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setAlpha(.42);
  };
  if(!runtime.isVaultSession){this.townMemory=new SanctuaryMemory(this,town);this.townMemory.sync(this.campaign.state);}
  if(town.id==='sanctuary'){
   if(!runtime.isVaultSession){
    const campBodies:Record<PathId,string>={swordsman:'npc:knight',mage:'npc:scribe',paladin:'npc:knight',assassin:'npc:wanderer',guardian:'npc:standard',priest:'npc:smith',elementalist:'npc:pilot'};
    const hearth=town.innSpot;
    const spots=[{dx:-76,dy:10},{dx:72,dy:12},{dx:128,dy:2}];
    campfireCompanions(this.campaign.state).forEach((job,idx)=>{
     const spot=spots[idx];if(!spot)return;
     const cx=Math.max(120,Math.min(town.width-120,hearth.x+spot.dx)),cy=hearth.y+spot.dy;
     const tex=this.textures.exists(campBodies[job])?campBodies[job]:'npc:knight';
     if(!this.textures.exists(tex))return;
     const comp=V7_COMPANIONS[job];
     const img=this.add.image(cx,cy,tex).setOrigin(.5,1).setName('campfire-companion:'+job);
     img.setScale(116/img.height).setDepth(1000+cy).setFlipX(spot.dx>0);
     const lbl=this.add.text(cx,cy-124,comp.name,{...textStyle,fontSize:'13px',color:this.campaign.state.assistJob===job?'#fde68a':'#e5d6b8'})
      .setName('npc-label:campfire:'+job).setOrigin(.5,0).setDepth(2000);
     const ring=makeRing(cx,cy);
     this.marks.push({interaction:{kind:'npc',id:'campfire:'+job,name:`${comp.name} · 誓团营火`,x:cx,y:cy},image:img,baseScaleY:img.scaleY,ring,label:lbl,line:comp.voice});
    });
   }
   const home=this.campaign.seventhLampHome(),rescued=!!this.campaign.state.flags.prologueRescued,keeper=town.peoplePositions.keeper;
   if(keeper){
    const x=keeper.x+114,y=keeper.y-114;
    for(let i=0;i<7;i++){
     const xx=x+i*18,on=i<6||home;
     const lamp=this.add.image(xx,y,'prop:vault-votive').setDisplaySize(15,25).setDepth(1080).setName('town-window:'+i+(on?':lit':':dark'));
     if(!on)lamp.setTint(0x466075).setAlpha(.65);
     else if(this.campaign.state.settings.effects)makeGlow(xx,y+1,22,0xffb84d)?.setAlpha(.28).setDepth(1082);
    }
    const lampText=home?'七盏窗灯都亮了':rescued?'小禾已归 · 第七盏待寻':'第七盏窗灯未亮';
    this.add.text(x+54,y-24,lampText,{...textStyle,fontSize:'12px',color:home?'#ffd8a6':rescued?'#fde68a':'#becad3'})
      .setOrigin(.5,1).setDepth(1081);
    if(home||rescued){
     const xhKey=this.textures.exists('npc:xiaohe')?'npc:xiaohe':'npc:wanderer';
     const {x:xx,y:xy}=residentPoint(town.id,'xiaohe')!;
     const xh=this.add.image(xx,xy,xhKey).setOrigin(.5,1).setName('npc-body:xiaohe');
     xh.setScale(118/xh.height).setDepth(1000+xy);
     const xl=this.add.text(xx,xy-126,'小禾',{...textStyle,fontSize:'14px',color:'#fde68a'}).setName('npc-label:xiaohe').setOrigin(.5,0).setDepth(2000);
     const ring=makeRing(xx,xy);
     const glow=makeGlow(xx+xh.displayWidth*.34,xy-xh.displayHeight*.36,34,0xffca66)?.setDepth(xh.depth+1);
     this.marks.push({interaction:{kind:'npc',id:'xiaohe',name:'小禾',x:xx,y:xy},image:xh,baseScaleY:xh.scaleY,ring,glow,glowSide:.34,glowY:.36,label:xl});
    }
    if(this.campaign.state.ending){
     const tint=this.campaign.state.ending==='rekindle'?0xf59e0b:0x60a5fa;
     this.add.rectangle(0,0,town.width,720,tint,.08).setOrigin(0).setDepth(3200);
    }
   }
  }
  // Residents leave the object they used by the guild board. A side
  // contract can change the square even before the first chapter is done.
  boardGifts(this.campaign.state).forEach(([id,prop],i)=>{
   const x=town.board.x+(i?1:-1)*82,y=town.board.y+15;
   const image=this.add.image(x,y,'prop:'+prop).setOrigin(.5,1).setDepth(1360).setName('town-gift:'+id);
   image.setScale(Math.min(71/image.width,74/image.height));
   this.add.ellipse(x,y,54,10,0x180f0b,.37).setDepth(1359);
   if(this.campaign.state.settings.effects)makeGlow(x,y-13,39)?.setDepth(1361);
  });
  // The crossing is visible on the far shore too, even after the guest
  // who commissioned it has left. Keep the landing behind the walk lane.
  homeGuests(this.campaign.state).forEach(({body},i)=>{
   const x=118+i*56,y=381+i*9;
   this.add.ellipse(x,y+1,51,10,0x14101a,.38).setDepth(1090);
   const guest=this.add.image(x,y,'npc:'+body).setOrigin(.5,1).setDepth(1092+i).setName('passenger:'+i);
   guest.setScale(98/guest.height).setTint(0xd8cac0).setFlipX(!i);
   this.add.image(x+22,y+5,'prop:vault-votive').setDisplaySize(18,32).setOrigin(.5,1).setDepth(1095);
   if(this.campaign.state.settings.effects)makeGlow(x+22,y-15,44)?.setDepth(1096);
  });
  const crew=townPassage(this.campaign.state,runtime.isVaultSession);
  if(crew){
   const {x,y}=crewPosition,key='npc:'+crew.body;
   this.homecoming=new HomecomingScene(this,crew,false);
   const image=this.add.image(x,y,key).setOrigin(.5,1).setName('npc-body:'+CREW);
   image.setScale(128/image.height).setDepth(1000+y);
   const label=this.add.text(x,y-141,crew.speaker,{...textStyle,fontSize:'14px',color:'#ffdf95'})
    .setOrigin(.5,0).setDepth(2001).setName('npc-label:'+CREW);
   this.marks.push({interaction:{kind:'npc',id:CREW,x,y,name:crew.speaker},image,label,ring:makeRing(x,y),baseScaleY:image.scaleY});
  }
  const bodies:Record<string,string>={scribe:'keeper',pilot:'wanderer',standard:'knight'};
  for(const post of returneePosts(this.campaign.state)){
   const {x,y,person:{id,name,body}}=post,stall=new ReturneeStall(this,post);
   const image=this.add.image(x,y,'npc:'+body).setOrigin(.5,1).setName('npc-body:'+id).setDepth(1000+y);
   image.setScale(124/image.height);
   const label=this.add.text(x,y-132,name,{...textStyle,fontSize:'14px'}).setOrigin(.5,0).setDepth(2001).setName('npc-label:'+id);
   this.marks.push({interaction:{kind:'npc',id,name,x,y},image,label,ring:makeRing(x,y),baseScaleY:image.scaleY,stall});
  }
  for(const id of town.people){const pos=town.peoplePositions[id],npc=content.npcs[id],desk=districtDesk(town.id,id),host=districtHostArt(id),body=bodies[id]||id;
   const key=desk?.texture??host?.texture??'npc:'+body,name=desk?.name??npc.name,height=desk?.height??126;
   const image=this.add.image(pos.x,pos.y,key).setOrigin(.5,1).setName('npc-body:'+id);image.setScale(height/image.height).setDepth(1000+pos.y);
   const label=this.add.text(pos.x,pos.y-height-8,name,{...textStyle,fontSize:'14px'}).setName('npc-label:'+id).setOrigin(.5,0).setDepth(2000);
   const ring=makeRing(pos.x,pos.y);
   // The flame belongs to the two amber windowpanes of this particular prop,
   // not a screen glow. Dark feet stay planted and the rest of the cast is untouched.
   const lantern=id==='ivra'?this.add.graphics().setName('ivra:lantern-flame')
    .setPosition(pos.x-image.displayWidth*.35,pos.y-image.displayHeight*.37)
    .fillStyle(0xfdb54d,.15).fillCircle(0,0,8).fillStyle(0xffbc50,.22).fillCircle(0,0,5)
    .fillStyle(0xffe29c,.7).fillEllipse(0,0,3,5).setDepth(image.depth+1):undefined;
   const glow=id==='keeper'?makeGlow(pos.x,pos.y-image.displayHeight*.52,40,0xffbe55)?.setDepth(image.depth+1):undefined;
   this.marks.push({interaction:{kind:'npc',id,name,...pos},image,baseScaleY:image.scaleY,label,ring,lantern,glow,glowSide:0,glowY:.52});
  }
  for(const [kind,id,pos,name] of [['board','board',town.board,town.guild],['inn','inn',town.innSpot,town.inn],['gate','gate',town.gateSpot,town.gate]] as const){
   const prop=kind==='gate'?'prop:vault-portal-open':kind==='board'?'prop:vault-notice-board':'prop:grace';
   const image=this.add.image(pos.x,pos.y,prop).setOrigin(.5,1);
   image.setScale((kind==='gate'?127:95)/image.height).setDepth(900+pos.y);
   const label=this.add.text(pos.x,pos.y-image.displayHeight-8,name,textStyle).setName('npc-label:'+id).setOrigin(.5,0).setDepth(2100);this.marks.push({interaction:{kind,id,name,...pos},image,label});
  }
 }
 private lightGuideRoute(stop:string){
  if(this.mode!=='town'||this.campaign.state.route!=='town')return false;
  const town=this.campaign.currentTown(),visitor=this.marks.find(m=>m.interaction.kind==='npc'&&m.interaction.id===stop);
  const end=visitor?.interaction??(stop===CREW&&this.homecoming?crewPosition:lampDestination(town,stop));
  if(!town.people.includes('ivra')||!end)return false;
  const player=this.sim.player;
  this.lampRoute?.trail.destroy();
  this.lampRoute={stop,trail:chalkRoute(this,{x:player.x,y:player.y},end,stop)};
  return true;
 }
 // The lamps left on earlier floors light the way back at each return arch.
 private returnLights(run:NonNullable<Campaign['state']['run']>){
  if(run.delve?.mode!=='dungeon'||run.path.length<2)return;
  const lights=draftedBoons(run);
  if(!lights.length)return;
  const g=this.add.graphics().setDepth(1330).setName('vault:return-lamps');
  for(const [n,id] of lights.entries()){
   const x=39+n*24,y=437+Math.sin(n*2)*6,col=parseInt(VAULT_BOONS[id].color.slice(1),16);
   g.fillStyle(0x140e09,.86).fillEllipse(x,y,23,8).fillRoundedRect(x-7,y-22,14,21,3);
   g.lineStyle(1,0xba8f57,.95).strokeRoundedRect(x-7,y-22,14,21,3).strokeCircle(x,y-24,3);
   g.fillStyle(col,.24).fillCircle(x,y-11,17).fillStyle(col,.88).fillEllipse(x,y-11,10,17);
   g.fillStyle(0xfff4bf,1).fillEllipse(x,y-10,4,10);
  }
 }
 protected roomMarks(){
  const room=this.room!,run=this.campaign.state.run!,d=this.campaign.currentDungeon()!,width=this.sim.width;
  this.returnLights(run);
  const stop=riverBellStop(this.campaign.state);
  if(stop!==undefined&&!runtime.isVaultSession){
   const {x,y}=riverBellPoint(d.id,width);
   const label=this.add.text(x,y+21,'',{...textStyle,color:'#ffe0a2',fontSize:'14px'})
    .setOrigin(.5).setDepth(2100).setVisible(false);
   this.river={point:{kind:'object',id:'river-bell',name:'敲渡铃',x,y},bell:new RiverBell(this,x,y),
    label,stop,revision:-1,count:0,ready:false};
  }
  const field=riverRescueRoom(room.key);
  const reply=field&&riverRecord(this.campaign.state,field.index)?.reply;
  if(field&&reply)this.riverField=new RiverWorksite(this,field.index,field.stage,reply,width);
  const crew=fieldTask(this.campaign.state,run);
  if(crew){
   const {x,y}=signalPosition;
   this.homecoming=new HomecomingScene(this,crew,true);
   const label=this.add.text(x,y+14,crew.action,{...textStyle,color:'#ffdf98',fontSize:'15px'})
    .setOrigin(.5,0).setDepth(2100);
   this.marks.push({interaction:{kind:'object',id:SIGNAL,name:crew.action,x,y},label});
  }
  for(const [i,key] of room.exits.entries()){
   const target=d.rooms.find(v=>v.key===key)!,x=width-103,y=room.exitHeights?.[key]??(room.exits.length===1?449:i===0?381:519);
   const appointment=fieldPassage(this.campaign.state,run.dungeon,run.delve?.mode);
   const guide=appointment?.room===key&&!run.events[fieldKey(appointment)];
   const doorName=(guide?'接应 · ':'')+(room.exitLabels?.[key]??target.name);
   // Keep the lower sign clear of the threshold of the upper doorway.
   const inquiry=key===SURVEY_ROOMS[0];
   const rawArch=target.archetype??run.roomArchetypes?.[key]??(room.exits.length>1?(target.chief?'boss':target.optional?'echo':'combat'):undefined);
   const archetype=rawArch&&isRoomArchetype(rawArch)?rawArch:undefined;
   const meta=archetype?ROOM_ARCHETYPE_META[archetype]:undefined;
   const doorTint=meta?parseInt(meta.color.slice(1),16):undefined;
   const showCrest=!!(meta&&(room.exits.length>1||target.archetype||run.roomArchetypes?.[key]));
   const label=this.add.text(x,inquiry?y+16:showCrest?y-150:y-107,(target.optional&&!room.exitLabels?.[key]?'支路 · ':'')+doorName,
     {...textStyle,fontSize:'14px',align:'center',...(inquiry?{color:'#a2fff5'}:{})}).setOrigin(.5).setDepth(2100);
   const image=this.roomDoor(x,y,false);
   if(inquiry)image.setDisplaySize(68,78);
   let crest:Phaser.GameObjects.Graphics|undefined;
   let badge:Phaser.GameObjects.Text|undefined;
   if(showCrest&&archetype&&meta&&doorTint!==undefined&&!inquiry){
    crest=this.drawDoorCrest(x,y-126,archetype,doorTint,key);
    badge=this.add.text(x,y-106,meta.tag,{
     fontFamily:'"Noto Sans SC", "Microsoft YaHei", sans-serif',fontSize:'12px',fontStyle:'bold',
     color:meta.color,backgroundColor:'#0b1018e6',padding:{x:6,y:2},stroke:'#06090f',strokeThickness:2,
    }).setOrigin(.5).setDepth(2112).setName('door-badge:'+key);
   }
   const firstThreshold=new FirstRoomThreshold();
   this.marks.push({interaction:{kind:'door',id:key,name:doorName,x,y,open:false},image,label,crest,badge,doorTint,firstThreshold,doorArt:true});
  }
  if(run.path.length>1){
   const key=run.path.at(-2)!,x=90,y=445;
   const label=this.add.text(x,y-107,'返回 · '+d.rooms.find(r=>r.key===key)?.name,{...textStyle,fontSize:'13px'}).setOrigin(.5).setDepth(2000);
   this.marks.push({interaction:{kind:'back',id:key,name:'返回上一房间',x,y,open:true},label,image:this.roomDoor(x,y,true),doorArt:true});
  }
  const hasV7Atlas=!!this.textures?.exists?.(V7_PROP_ATLAS_KEY);
  for(const obj of room.objects||[]){
   let image:Phaser.GameObjects.Image|undefined;
   let gfx:Phaser.GameObjects.Graphics|undefined;
   let glow:Phaser.GameObjects.Image|undefined;
   let role=field&&reply&&riverObjectRole(room.key,obj.id,reply);
   if(field?.index===5&&field.stage==='approach'&&obj===room.objects?.[0])role=riverRecord(this.campaign.state,4)?.reply==='answer'?'pin':'weight';
   if(role&&this.riverField){
    image=this.riverField.station(obj.id,role,obj.x,obj.y);
   }else if(obj.cursedAltar&&hasV7Atlas){
    image=this.add.image(obj.x,obj.y,V7_PROP_ATLAS_KEY,V7_PROP_FRAMES.altar).setOrigin(.5,1).setDisplaySize(96,96).setDepth(1000+obj.y).setName('v7-altar:'+obj.id);
    if(this.campaign.state.settings.effects&&this.textures.exists('vfx:soft-dot')){
     glow=this.add.image(obj.x,obj.y-46,'vfx:soft-dot').setDisplaySize(76,76).setTint(0xc084fc).setBlendMode(Phaser.BlendModes.ADD).setAlpha(.36).setDepth(1001+obj.y);
    }
   }else if(obj.echoRelic){
    if(hasV7Atlas){
     image=this.add.image(obj.x,obj.y,V7_PROP_ATLAS_KEY,V7_PROP_FRAMES.lore_echo).setOrigin(.5,1).setDisplaySize(74,74).setDepth(1000+obj.y).setName('v7-echo:'+obj.id);
    }else{
     gfx=this.drawProceduralProp('lore_echo',obj.x,obj.y,1000+obj.y,'v7-echo:'+obj.id);
    }
    if(this.campaign.state.settings.effects&&this.textures.exists('vfx:soft-dot')){
     glow=this.add.image(obj.x,obj.y-34,'vfx:soft-dot').setDisplaySize(64,64).setTint(0x2dd4bf).setBlendMode(Phaser.BlendModes.ADD).setAlpha(.42).setDepth(1001+obj.y);
    }
   }else{
    const prop=this.textures.exists('prop:'+obj.prop)?'prop:'+obj.prop:'prop:grace';
    image=this.add.image(obj.x,obj.y,prop).setOrigin(.5,1);
    if(obj.prop==='vault-chest')image.setDisplaySize(94,72);
    else if(obj.prop==='cage')image.setDisplaySize(116,142);
    else if(obj.prop==='desk'&&crossing(d.id))image.setScale(56/image.height);
    else image.setScale(85/image.height);
    if(obj.id.endsWith('-abyss'))image.setTint(0xffb668).setDisplaySize(90,112);
    image.setDepth(1000+obj.y);
   }
   const label=this.add.text(obj.x,obj.y+22,obj.name,{...textStyle,...(obj.echoRelic?{color:'#99f6e4'}:obj.cursedAltar?{color:'#e9d5ff'}:{})}).setOrigin(.5).setDepth(2100);
   this.marks.push({interaction:{kind:'object',id:obj.id,name:obj.name,x:obj.x,y:obj.y},label,image,gfx,glow,glowSide:0,glowY:.45,foreground:revealStoryForeground(room.sceneId,obj.id)});
  }
  // V7-M3: Materialize region.echoes as glowing interactable room relics instead of room-entry toast.
  const hasAuthoredEcho=!!room.objects?.some(o=>o.echoRelic);
  if(!field&&run.v7Arena===1&&!run.delve&&!room.chief&&room.sceneId!==PROLOGUE_SCENE_ID&&!hasAuthoredEcho&&!nightHunt(d.id)&&!chronicle(d.id)&&!crossing(d.id)){
   const rIdx=Math.max(0,d.rooms.findIndex(r=>r.key===this.roomKey));
   const relic=roomEchoRelic(d.region,rIdx);
   if(relic&&!run.events['v7:echo:'+relic.id]){
    const rx=Math.min(width-260,Math.max(320,Math.round(width*.56))),ry=392;
    const image=hasV7Atlas?this.add.image(rx,ry,V7_PROP_ATLAS_KEY,V7_PROP_FRAMES.lore_echo).setOrigin(.5,1).setDisplaySize(72,72).setDepth(1000+ry).setName('v7-echo:'+relic.id):undefined;
    const gfx=image?undefined:this.drawProceduralProp('lore_echo',rx,ry,1000+ry,'v7-echo:'+relic.id);
    const glow=this.campaign.state.settings.effects&&this.textures.exists('vfx:soft-dot')?this.add.image(rx,ry-34,'vfx:soft-dot').setDisplaySize(66,66).setTint(0x2dd4bf).setBlendMode(Phaser.BlendModes.ADD).setAlpha(.44).setDepth(1001+ry):undefined;
    const label=this.add.text(rx,ry+18,'残响 · '+relic.name,{...textStyle,fontSize:'13px',color:'#99f6e4'}).setOrigin(.5).setDepth(2100);
    this.marks.push({interaction:{kind:'object',id:'v7-echo:'+relic.id,name:'残响 · '+relic.name,x:rx,y:ry},image,gfx,glow,glowSide:0,glowY:.48,echoRelic:relic,label});
   }
  }
  // V7-M3: Mid-combat ritual beacons in hazard / ritual_beacons rooms.
  const hasBeacons=run.v7Arena===1&&!room.chief&&room.sceneId!==PROLOGUE_SCENE_ID&&!run.events['v7:beacons:'+room.key]&&
    (room.midCombatEvent==='ritual_beacons'||room.archetype==='hazard')&&this.sim.enemies.some(e=>!e.dead);
  if(hasBeacons){
   const spots=[{x:Math.round(width*.43),y:394},{x:Math.round(width*.67),y:496}];
   spots.forEach((pt,idx)=>{
    const bid=`beacon:${room.key}:${idx}`;
    const halo=this.add?.ellipse?this.add.ellipse(pt.x,pt.y+2,44,12,0xf59e0b,.28).setDepth(952+pt.y):undefined;
    const gfx:Phaser.GameObjects.GameObject=hasV7Atlas
     ?this.add.image(pt.x,pt.y,V7_PROP_ATLAS_KEY,V7_PROP_FRAMES.ritual_beacon).setOrigin(.5,1).setDisplaySize(70,70).setDepth(960+pt.y).setName(bid)
     :this.drawProceduralProp('ritual_beacon',pt.x,pt.y,960+pt.y,bid);
    const label=this.add.text(pt.x,pt.y-74,MID_COMBAT_EVENT_META.ritual_beacons.name,{...textStyle,fontSize:'12px',color:'#fcd34d'}).setOrigin(.5).setDepth(2105);
    this.beacons.push({id:bid,x:pt.x,y:pt.y,gfx,halo,label});
   });
  }
  if(room.escort){
   const isXiaohe=room.escort.body==='xiaohe'||room.escort.name==='小禾';
   const lamp=room.escort.body==='window-lamp';
   const riverActor=riverEscortBody(room.escort.body);
   const key=riverActor?.key??(lamp?'prop:vault-votive':isXiaohe&&this.textures.exists('npc:xiaohe')?'npc:xiaohe':'npc:wanderer');
   this.escort=this.add.image(this.campaign.currentEscortX()??room.escort.start,room.escort.y-(isXiaohe?5:0),key).setOrigin(.5,1);
   if(key==='npc:sangjiu')this.escort.setFrame(0).setOrigin(.5,.965);
   this.riverField?.carried(room.escort.body);
   this.escort.setScale((riverActor?.h??(lamp?68:isXiaohe?120:119))/this.escort.height).setDepth(1000+room.escort.y-(isXiaohe||lamp?2:0));
   this.escortLabel=this.add.text(this.escort.x,this.escort.y-(isXiaohe?154:137),room.escort.name,{...textStyle,fontSize:'13px',...(isXiaohe?{color:'#fde68a'}:{})}).setName('npc-label:escort').setOrigin(.5).setDepth(2100);
   if(isXiaohe&&(room.sceneId===PROLOGUE_SCENE_ID||room.sceneId==='d_rootcourt_hollow')){
    const bStyle={fontFamily:'"Noto Sans SC", "Microsoft YaHei", sans-serif',fontSize:'13px',color:'#fffbeb',backgroundColor:'#1a1216e8',padding:{x:9,y:5},stroke:'#090b12',strokeThickness:2};
    this.cageBubble=this.add.text(this.escort.x,this.escort.y-176,'',bStyle).setOrigin(.5,1).setDepth(2650).setVisible(false);
    if(room.sceneId===PROLOGUE_SCENE_ID){
     this.captorBubble=this.add.text(800,320,'',{...bStyle,color:'#fecaca',backgroundColor:'#2a0d12e8'}).setOrigin(.5,1).setDepth(2640).setVisible(false);
    }
   }
  }
  if(!field&&room.sceneId==='d_rootcourt_path'&&!this.campaign.state.clears.rootcourt&&!this.campaign.state.flags.prologueRescued&&!run.events.path_abduction_seen&&this.textures.exists('npc:xiaohe')){
   run.events.path_abduction_seen=true;
   const girl=this.add.image(820,446,'npc:xiaohe').setOrigin(.5,1).setDepth(1446);
   girl.setScale(106/girl.height);
   const bubble=this.add.text(820,320,'救命啊！他们往炭窑下门拖我去了——',{fontFamily:'"Noto Sans SC", "Microsoft YaHei", sans-serif',fontSize:'13px',color:'#fffbeb',backgroundColor:'#1a1216eb',padding:{x:8,y:4}}).setOrigin(.5,1).setDepth(2650);
   this.abductionVignette={girl,bubble,age:0};
  }
  const propRegion=run.v7Arena===1?(d.region||'ashwood'):undefined;
  const baseProps=field||room.sceneId===PROLOGUE_SCENE_ID?[]:roomBreakables(run.id,room.key,width,!!room.chief,propRegion);
  const doubledProps=vowRank(run.ashenVows,'volatile_grounds')>0&&!room.chief
    ?[...baseProps,...baseProps.filter(p=>p.tactical).map((p,idx)=>({...p,id:p.id+':vow'+idx,x:Math.min(width-90,Math.max(110,p.x+(idx%2===0?140:-140))),y:p.y===448?398:488}))]
    :baseProps;
  for(const def of doubledProps){
   if(run.events[def.id])continue;
   const shadow=this.add.ellipse(def.x,def.y+2,def.kind==='crate'||def.tactical==='barricade'?46:32,def.kind==='crate'||def.tactical==='barricade'?12:9,0x07060c,.44).setDepth(949+def.y);
   let gfx:Phaser.GameObjects.GameObject;
   let halo:Phaser.GameObjects.Ellipse|undefined;
   if(def.tactical){
    const meta=TACTICAL_PROP_META[def.tactical];
    const tint=parseInt(meta.color.slice(1),16);
    if(this.add?.ellipse)halo=this.add.ellipse(def.x,def.y+1,48,14,tint,.26).setDepth(951+def.y);
    if(hasV7Atlas){
     gfx=this.add.image(def.x,def.y,V7_PROP_ATLAS_KEY,meta.frame).setOrigin(.5,1).setDisplaySize(68,68).setDepth(955+def.y).setName('breakable:'+def.id);
    }else{
     gfx=this.drawProceduralProp(def.tactical,def.x,def.y,955+def.y,'breakable:'+def.id);
    }
   }else{
    const tex=def.kind==='crate'&&this.textures.exists('prop:vault-chest')?'prop:vault-chest':this.textures.exists('prop:vault-votive')?'prop:vault-votive':null;
    if(tex){
     const img=this.add.image(def.x,def.y,tex).setOrigin(.5,1).setDepth(950+def.y).setName('breakable:'+def.id);
     if(def.kind==='crate')img.setDisplaySize(48,38).setTint(0xb59c82).setAlpha(.92);
     else img.setDisplaySize(26,44).setTint(0xd8c3a5).setAlpha(.92);
     gfx=img;
    }else{
     const g=this.add.graphics().setPosition(def.x,def.y).setDepth(950+def.y).setName('breakable:'+def.id);
     g.fillStyle(0x4a3525,1).lineStyle(1.5,0x1f140d,1).fillRoundedRect(-14,-26,28,26,3).strokeRoundedRect(-14,-26,28,26,3);
     gfx=g;
    }
   }
   this.breakables.push({def,hitsLeft:def.hitsToBreak??1,hitCd:0,gfx,shadow,halo});
  }
  this.syncBarricades();
 }
 private syncBarricades(){
  const list:CombatBarricade[]=this.breakables
   .filter(b=>b.def.tactical==='barricade'&&b.hitsLeft>0)
   .map(b=>({id:b.def.id,x:b.def.x,y:b.def.y,intact:true}));
  this.sim?.setBarricades?.(list);
 }
 private drawPoly(g:Phaser.GameObjects.Graphics,pts:ReadonlyArray<readonly [number,number]>,stroke=true){
  if(!pts.length)return;
  g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);
  g.closePath();g.fillPath();if(stroke)g.strokePath();
 }
 private drawDoorCrest(x:number,y:number,archetype:RoomArchetype,tint:number,key:string):Phaser.GameObjects.Graphics{
  const g=this.add.graphics().setPosition(x,y).setDepth(2110).setName('door-crest:'+key);
  g.fillStyle(0x0b1018,.92).fillCircle(0,0,15);
  g.lineStyle(1.8,tint,.95).strokeCircle(0,0,15);
  g.fillStyle(tint,.95).lineStyle(1.6,0xfffbeb,.92);
  if(archetype==='combat'){
   g.fillRoundedRect(-7,-6,14,12,3).strokeRoundedRect(-7,-6,14,12,3);
   g.fillStyle(0xfffbeb,.9);this.drawPoly(g,[[0,-3],[3,0],[0,3],[-3,0]],false);
  }else if(archetype==='elite'){
   this.drawPoly(g,[[0,-9],[8,-4],[6,3],[0,9],[-6,3],[-8,-4]],true);
   g.lineStyle(1.7,0xfff5f5,.95).lineBetween(-3.5,-3,3.5,3.5).lineBetween(3.5,-3,-3.5,3.5);
  }else if(archetype==='altar'){
   this.drawPoly(g,[[-8,-7],[8,-7],[0,7]],true);
   g.lineStyle(1.8,0xfffbeb,.9).lineBetween(-5,9,5,9);
  }else if(archetype==='hazard'){
   this.drawPoly(g,[[-4.5,-8],[4.5,-8],[9,0],[4.5,8],[-4.5,8],[-9,0]],true);
   g.fillStyle(0x1c1917,1).fillCircle(0,0,2.8);
  }else if(archetype==='echo'){
   g.fillStyle(0x0d1a1f,.94).lineStyle(2,tint,1);
   this.drawPoly(g,[[0,-9],[9,0],[0,9],[-9,0]],true);
   g.fillStyle(0x99f6e4,1).fillCircle(0,0,3);
  }else{
   g.fillRoundedRect(-8,-4,16,10,2).strokeRoundedRect(-8,-4,16,10,2);
   g.fillStyle(0xfde047,1);this.drawPoly(g,[[-7,-4],[-6,-10],[-2,-6],[0,-11],[2,-6],[6,-10],[7,-4]],false);
  }
  return g;
 }
 private drawProceduralProp(kind:TacticalPropKind|'lore_echo'|'ritual_beacon',x:number,y:number,depth:number,name:string):Phaser.GameObjects.Graphics{
  const g=this.add.graphics().setPosition(x,y).setDepth(depth).setName(name);
  if(kind==='cask'){
   g.fillStyle(0x7c2d12,1).lineStyle(2,0xfb923c,1).fillRoundedRect(-17,-38,34,38,7).strokeRoundedRect(-17,-38,34,38,7);
   g.lineStyle(2,0xfde047,.9).lineBetween(-15,-26,15,-26).lineBetween(-15,-12,15,-12);
   g.fillStyle(0xfb923c,.95).fillCircle(0,-40,6);
  }else if(kind==='frost_pillar'){
   g.fillStyle(0x164e63,.95).lineStyle(2,0x67e8f9,1);
   this.drawPoly(g,[[-14,0],[-10,-44],[0,-58],[12,-40],[14,0]],true);
   g.fillStyle(0xa5f3fc,.75);this.drawPoly(g,[[-4,-8],[0,-46],[5,-10]],false);
  }else if(kind==='bell_post'){
   g.lineStyle(3,0x78350f,1).lineBetween(-14,0,-14,-52).lineBetween(14,0,14,-52).lineBetween(-16,-50,16,-50);
   g.fillStyle(0xd97706,1).lineStyle(2,0xfde047,1).fillRoundedRect(-10,-42,20,24,6).strokeRoundedRect(-10,-42,20,24,6);
  }else if(kind==='barricade'){
   g.fillStyle(0x475569,1).lineStyle(2,0xcbd5e1,1).fillRoundedRect(-22,-44,44,44,4).strokeRoundedRect(-22,-44,44,44,4);
   g.lineStyle(2,0x94a3b8,.9).lineBetween(-18,-30,18,-30).lineBetween(-18,-15,18,-15);
  }else if(kind==='ritual_beacon'){
   g.fillStyle(0x451a03,.95).lineStyle(2,0xf59e0b,1).fillRoundedRect(-11,-50,22,50,4).strokeRoundedRect(-11,-50,22,50,4);
   g.fillStyle(0xfef08a,.95).fillCircle(0,-54,9);
  }else{
   g.fillStyle(0x115e59,.9).lineStyle(2,0x2dd4bf,1);
   this.drawPoly(g,[[0,-50],[14,-26],[0,-4],[-14,-26]],true);
   g.fillStyle(0x99f6e4,1).fillCircle(0,-26,5);
  }
  return g;
 }
 private spawnRingVfx(x:number,y:number,tint:number,endSize=136,coreTint=0xfffbeb){
  if(!this.campaign?.state.settings.effects)return;
  const life=this.campaign.state.settings.reducedFlash?.22:.32;
  if(this.add?.image&&this.textures?.exists?.('vfx:soft-ring')){
   const im=this.add.image(x,y,'vfx:soft-ring').setDepth(1845).setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setDisplaySize(24,14).setAlpha(.9);
   this.ringVfx.push({gfx:im,x,y,age:0,life,startSize:24,endSize,tint,coreTint,isImage:true});
  }else if(this.add?.graphics){
   const g=this.add.graphics().setPosition(x,y).setDepth(1845);
   this.ringVfx.push({gfx:g,x,y,age:0,life,startSize:14,endSize:endSize*.55,tint,coreTint,isImage:false});
  }
 }
 private stepRingVfx(dt:number){
  for(let i=this.ringVfx.length-1;i>=0;i--){
   const r=this.ringVfx[i];r.age+=dt;
   const t=Math.min(1,r.age/r.life);
   if(r.isImage){
    const im=r.gfx as Phaser.GameObjects.Image;
    const w=r.startSize+(r.endSize-r.startSize)*(1-(1-t)*(1-t));
    im.setDisplaySize(w,w*.56).setAlpha((1-t)*.88);
   }else{
    const g=r.gfx as Phaser.GameObjects.Graphics;
    const rad=r.startSize+(r.endSize-r.startSize)*(1-(1-t)*(1-t));
    g.clear().lineStyle(3*(1-t)+1,r.tint,(1-t)*.9).strokeEllipse(0,0,rad*2,rad*1.1)
     .lineStyle(1.5,r.coreTint,(1-t)*.75).strokeEllipse(0,0,rad*1.3,rad*.72);
   }
   if(r.age>=r.life){r.gfx.destroy();this.ringVfx.splice(i,1);}
  }
 }
 private applyBargainLive(bargainId?:string){
  if(!bargainId||!this.sim||!this.campaign)return;
  const p=this.sim.player;
  if(bargainId==='wake_twins'){
   this.sim.reinforce(this.campaign.spawns());
   this.effects.burstAbyssPillar(p.x+160,p.y);
   this.audio.playWorldCue('abyss-wake');
  }else if(bargainId==='ember_ward'){
   p.hp=Math.min(p.maxHp,p.hp+Math.ceil(p.maxHp*.45));
   p.stamina=p.maxStamina;p.mana=p.maxMana;
   p.statuses.ward=Math.max(p.statuses.ward||0,Math.round(p.maxHp*.22));
   p.statuses.wardTime=Math.max(p.statuses.wardTime||0,12);
   this.spawnRingVfx(p.x,p.y-28,0xfbbf24,140,0xfef3c7);
  }else if(bargainId==='flask_for_boon'){
   p.flasks=Math.max(0,p.flasks-1);
   for(const key of Object.keys(p.cooldowns))p.cooldowns[key]=0;
   this.spawnRingVfx(p.x,p.y-28,0xc084fc,148,0xf3e8ff);
  }else if(bargainId==='blood_debt'){
   const nextMax=this.campaign.getLoadout(runtime.openStudy).stats.maxHp;
   p.maxHp=nextMax;p.hp=Math.min(p.hp,nextMax);
   this.spawnRingVfx(p.x,p.y-28,0xef4444,140,0xfee2e2);
  }
  this.updateMarks();
 }
 private roomDoor(x:number,y:number,back:boolean):Phaser.GameObjects.Image{
  return this.add.image(x,y,'prop:vault-portal-locked').setOrigin(.5,1).setDisplaySize(90,98)
    .setFlipX(back).setDepth(920+y).setName(back?'prop:exit-back':'prop:exit-forward');
 }
 update(_time:number,delta:number){
  if(!this.sim||runtime.hasTransferFailed(this.sys.settings.key))return;const begun=performance.now();
  // Campaign.setSettings replaces this object. A reference check avoids a
  // JSON serialization on every rendered frame without missing a real change.
  const settings=this.campaign.state.settings;if(settings!==this.appliedSettings){this.back.setFieldSoftening(settings.softenBattlefield!==false);this.effects.configure(settings);this.audio.configure(settings);this.sim.setAutoExecute(!!settings.autoExecute);this.appliedSettings=settings;}
  const endingView=this.mode==='town'&&runtime.getSnapshot().panels.at(-1)?.kind==='ending';
  if(this.mode==='town')this.audio.setScore(scoreForArea('town',{ending:endingView}));
  if(runtime.paused){
   if(!this.motionSuspended){for(const actor of this.actors.values())actor.suspendMotion();this.motionSuspended=true;}
   runtime.input?.pollGamepad();this.tickDebt=0;this.audio.update(Math.min(.05,delta/1000),scorePaused(runtime.getSnapshot().focused,runtime.pause.keys,endingView?'ending':undefined));return;
  }
  this.motionSuspended=false;this.wordTime+=Math.max(0,delta/1000);
  if(this.mode==='dungeon'&&this.campaign.state.route==='results'){
   runtime.input?.clear();const dt=Math.min(delta/1000,.05);
   const res=this.campaign.state.result;
   // Evaluate the ending once, including repeat wins without an epilogue.
   // Use the existing settlement animation to decode the first portrait.
   if(this.finalBreath===undefined){
    const bossId=!runtime.training&&res?.reason==='victory'&&!res.delve?content.dungeons[res.dungeon]?.boss:undefined;
    const scene=bossId?bossFinalBreath(bossId,this.campaign.state):null;
    this.finalBreath=scene&&!this.campaign.hasSeenBeat(scene.id)?scene:null;
    if(this.finalBreath)warmStory(this.finalBreath,this.campaign.state.profession??this.campaign.state.classId);
   }
   const finalScene=this.finalBreath;
   this.audio.setScore(scoreForArea('results',{victory:res?.reason==='victory'}));this.audio.update(dt,false);this.settlementAge+=dt;const visual=this.sim.snapshot;this.syncActors(finalScene?dt*.45:dt,this.settlementAge,visual);this.effects.sync(visual,0);runtime.interaction(null);
   if(finalScene&&this.settlementAge>=1.05){
    this.finalBreath=null;
    runtime.openStoryStage(finalScene,()=>{runtime.setScreen('results');runtime.navigate('Results');});
   }else if(!finalScene&&this.settlementAge>=.78){
    runtime.setScreen('results');runtime.navigate('Results');
   }else runtime.publishFrame(performance.now());
   return;
  }
  const frameDt=Math.min(Math.max(delta/1000,0),.05);
  const beforeDebt=this.tickDebt;
  this.tickDebt=displayTickBudget(beforeDebt,delta);
  // Frame pacing caps catch-up to five physics steps. A running oath is instead
  // measured in unpaused real time, including the unsimulated share of a stall.
  const unsimulated=(beforeDebt+Math.max(0,delta)*.06-this.tickDebt)/60;
  if(unsimulated>1e-6)this.sim.elapseUnrenderedPhase(unsimulated);
  let presentation:CombatSnapshot|undefined,urgentUi=false;
  while(this.tickDebt>=1&&!runtime.transitioning){
   this.tickDebt-=1;const frame=runtime.input!.sample();if(runtime.paused)break;
   // Record pre-step actor coordinates so high-refresh displays interpolate smoothly instead of juddering.
   const p0=this.sim.player;
   const prevPlayer=this.prevPos.get(p0.uid);
   if(prevPlayer){prevPlayer.x=p0.x;prevPlayer.y=p0.y;prevPlayer.z=p0.z;}
   else this.prevPos.set(p0.uid,{x:p0.x,y:p0.y,z:p0.z});
   for(let i=0;i<this.sim.enemies.length;i++){
    const e=this.sim.enemies[i],slot=this.prevPos.get(e.uid);
    if(e.dead&&!slot)continue;
    if(slot){slot.x=e.x;slot.y=e.y;slot.z=e.z;}
    else this.prevPos.set(e.uid,{x:e.x,y:e.y,z:e.z});
   }
   const beforeX=p0.x,beforeY=p0.y;this.sim.update(1/60,frame);this.age+=1/60;this.sinceSave+=1/60;
   // A hitstop tick leaves actor.previous unchanged. Measure this actual update.
   const intendedTravel=(this.sim.player.x-beforeX)*frame.x+(this.sim.player.y-beforeY)*frame.y;
   if(this.mode==='town'){const p=this.sim.player;this.campaign.setTownPosition(p.x,p.y);}
   const events=this.sim.drainEvents();this.words?.hear(events,this.wordTime);
   if(this.lightTrace?.consume(events))this.lightTracePlate?.setText(this.lightTrace.text());
   this.settlementAge=this.mode==='training'&&this.sim.player.dead?Math.min(.78,this.settlementAge+1/60):0;
   const visual=this.sim.snapshot;
   const beforePublish=runtime.getSnapshot();
   const swinging=this.mode==='dungeon'&&events.some(e=>e.actorId===visual.player.uid&&(e.type==='hit'||(e.type==='action'&&(e.phase==='strike'||e.phase==='release'||e.phase==='finisher'))));
   if(events.length){
    // Only refresh hand/tip sockets mid-loop when an event actually needs live weapon/hit coordinates.
    let needSocket=false;
    for(let i=0;i<events.length;i++){
     const t=events[i].type,ph=events[i].phase;
     if(t==='hit'||t==='kill'||t==='parry'||t==='heal'||t==='combo'||t==='clear'||(t==='action'&&(ph==='recast'||ph==='start'||ph==='finisher'||events[i].kind==='awakening')))urgentUi=true;
     if(t==='hit'||t==='parry'||t==='land'||(t==='action'&&(events[i].moveId==='jump'||ph==='strike'||ph==='volley'||ph==='release'||ph==='finisher')))needSocket=true;
     if(needSocket&&urgentUi)break;
    }
    if(needSocket)this.syncActors(0,this.settlementAge,visual,events,1);
    // Replace the generic instant rings/music only for a real staged oath. Keep the
    // original phase receipt intact for save, history, debug and the rest of the game.
    const staged=events.some(e=>e.type==='phase'&&e.data?.cinematic);
    const presentationEvents=staged?events.filter(e=>e.type!=='phase'||!e.data?.cinematic):events;
    this.effects.consume(presentationEvents);this.cues?.consume(presentationEvents);this.debug.consume(events);
    this.audio.consume(presentationEvents,this.campaign.state.settings,visual.player);
    for(const br of this.breakables)if(br.hitCd>0)br.hitCd=Math.max(0,br.hitCd-1/60);
    if(swinging&&this.breakables.length){
     const p=visual.player;
     {
      for(let i=this.breakables.length-1;i>=0;i--){
       const br=this.breakables[i];
       if(br.hitCd>0)continue;
       if(Math.hypot(p.x-br.def.x,(p.y-br.def.y)*1.5)<128){
        if(br.def.tactical){
         br.hitCd=.22;
         br.hitsLeft-=1;
         const tint=parseInt(TACTICAL_PROP_META[br.def.tactical].color.slice(1),16);
         if(br.def.tactical==='bell_post'){
          this.sim.triggerTacticalProp?.('bell_post',br.def.x,br.def.y,p.dir);
          this.spawnRingVfx(br.def.x,br.def.y-30,tint,148,0xfef3c7);
         }
         if(br.hitsLeft>0){
          this.spawnRingVfx(br.def.x,br.def.y-24,tint,74,0xfffbeb);
          continue;
         }
         if(!this.campaign.breakRoomProp(br.def.id))continue;
         if(br.def.tactical!=='bell_post'){
          this.sim.triggerTacticalProp?.(br.def.tactical,br.def.x,br.def.y,p.dir);
          this.spawnRingVfx(br.def.x,br.def.y-24,tint,140,0xfffbeb);
         }
         const wasBarricade=br.def.tactical==='barricade';
         br.gfx.destroy();br.shadow?.destroy();br.halo?.destroy();this.breakables.splice(i,1);
         if(wasBarricade)this.syncBarricades();
        }else{
         if(!this.campaign.breakRoomProp(br.def.id))continue;
         br.gfx.destroy();br.shadow?.destroy();br.halo?.destroy();this.breakables.splice(i,1);
        }
        const col=br.def.reward==='heal'?0x4ade80:br.def.reward==='energy'?0x38bdf8:0xfbbf24;
        const halo=this.add.ellipse(br.def.x,br.def.y+2,28,10,col,.28).setDepth(952+br.def.y).setBlendMode?.(Phaser.BlendModes.ADD);
        let orb:Phaser.GameObjects.Graphics|Phaser.GameObjects.Image;
        if(this.textures.exists('spell:ink')){
         orb=this.add.image(br.def.x,br.def.y-20,'spell:ink',0).setDisplaySize(30,30).setTint(col).setAlpha(.88).setDepth(1400+br.def.y).setBlendMode?.(Phaser.BlendModes.ADD);
        }else{
         const g=this.add.graphics().setPosition(br.def.x,br.def.y-20).setDepth(1400+br.def.y);
         g.fillStyle(col,.22).fillCircle(0,0,15).fillStyle(col,.65).fillCircle(0,0,6);
         orb=g;
        }
        this.pickups.push({x:br.def.x,y:br.def.y-20,reward:br.def.reward,gfx:orb,halo,age:0});
       }
      }
     }
    }
    if(swinging&&this.beacons.length){
     const p=visual.player;
     for(let i=this.beacons.length-1;i>=0;i--){
      const bc=this.beacons[i];
      if(Math.hypot(p.x-bc.x,(p.y-bc.y)*1.5)<126){
       this.spawnRingVfx(bc.x,bc.y-30,0xf59e0b,136,0xfef3c7);
       bc.gfx.destroy();bc.halo?.destroy();bc.label?.destroy();this.beacons.splice(i,1);
       if(this.beacons.length===0&&this.campaign.state.run){
        this.campaign.state.run.events['v7:beacons:'+this.roomKey]=true;
        this.sim.triggerTacticalProp?.('bell_post',bc.x,bc.y,p.dir);
        runtime.toast('破阵成功！仪式灯柱尽毁，全场敌军架势受挫！');
       }
      }
     }
    }
    for(let i=0;i<events.length;i++){
     const event=events[i];
     if(event.type==='action'&&event.kind==='wall-slam'&&event.x!==undefined&&event.y!==undefined){
      this.spawnRingVfx(event.x,event.y-(event.z??0)-34,0xfbbf24,158,0xfffbeb);
     }
     if(event.type==='action'&&event.kind==='barricade-block'&&event.x!==undefined&&event.y!==undefined){
      this.spawnRingVfx(event.x,event.y-34,0x94a3b8,76,0xe2e8f0);
     }
     if(this.riverField&&event.type==='hit'&&event.actorId===visual.player.uid&&event.x!==undefined&&event.y!==undefined
        &&this.campaign.state.settings.effects&&!this.campaign.state.settings.reducedFlash){
      this.riverField.impact(event.x,event.y-(event.z??32),this.age,event.dir??visual.player.dir,event.element==='fire');
     }
     if(event.type==='hit'&&event.targetId===visual.player.uid&&event.actorId){
      const attacker=visual.enemies.find(e=>e.uid===event.actorId);
      if(attacker?.definitionId)this.lastHitBy=attacker.definitionId;
     }
     if(event.type==='player-death'&&this.mode==='dungeon'&&!runtime.training){
      const directKiller=typeof event.data?.killer==='string'?event.data.killer:event.actorId?visual.enemies.find(e=>e.uid===event.actorId)?.definitionId:undefined;
      const fallbackBoss=visual.enemies.find(e=>e.boss&&!e.dead)?.definitionId??this.campaign.currentDungeon()?.boss;
      const killer=directKiller??this.lastHitBy??fallbackBoss;
      if(killer)this.campaign.recordTelemetry({lastDeathBy:killer});
     }
     if(event.type==='message'&&(event.kind==='story-break:mia_name'||event.kind==='story-break:sola_bell')){
      this.campaign.markBeatSeen(event.kind);
     }
     if(event.type==='message'&&event.kind==='assist'&&typeof event.data?.partnerJob==='string'&&Object.hasOwn(V7_COMPANIONS,event.data.partnerJob)){
      const line=partnerCombatCallout(this.campaign.state.profession??this.campaign.state.classId,event.data.partnerJob as PathId,event.data.dualOath===true);
      this.dualBeat={line,x:event.x??visual.player.x,y:event.y??visual.player.y,since:this.wordTime};
     }
     if(event.type==='message'&&event.kind==='element-reaction'&&event.x!==undefined&&event.y!==undefined){
      const col=typeof event.color==='string'?Number.parseInt(event.color.replace('#',''),16):0xfbbf24;
      this.spawnRingVfx(event.x,event.y-(event.z??0)-28,Number.isFinite(col)?col:0xfbbf24,132,0xffffff);
     }
     if(event.type==='message'&&event.text&&event.kind==='ritual-hint')runtime.ritualHint(event.text);
     else if(event.type==='message'&&event.text&&event.kind!=='ritual-break'&&event.kind!=='poise-break'&&event.kind!=='stagger'&&event.kind!=='element-reaction')runtime.toast(event.text);
     if(event.type==='phase'&&event.actorId&&!event.data?.cinematic){
      const foe=visual.enemies.find(e=>e.uid===event.actorId);
      const line=foe&&BOSS_BANTER[foe.definitionId]?.p2;
      if(line)runtime.toast(foe.name+'：'+line);
     }
    }
   }
   const relicCount=this.campaign.state.gear?.items.length??0;
   const overflowCount=this.campaign.state.gear?.overflow?.length??0;
   runtime.handleCombat(events,1/60,intendedTravel,visual);
   if(swinging&&this.room?.sceneId===PROLOGUE_SCENE_ID&&!this.prologueRescuedLocal&&visual.enemies.every(e=>e.dead)){
    const p=visual.player;
    if(Math.hypot(p.x-928,(p.y-452)*1.4)<195)this.triggerPrologueRescue();
   }
   const relics=this.campaign.state.gear?.items;
   const overflow=this.campaign.state.gear?.overflow;
   if((relics?.length??0)>relicCount||(overflow?.length??0)>overflowCount){
    const freshDrops=[
     ...(relics&&relics.length>relicCount?relics.slice(relicCount):[]),
     ...(overflow&&overflow.length>overflowCount?overflow.slice(overflowCount):[]),
    ];
    for(const item of freshDrops){
     const drop=events.find(event=>event.type==='kill'&&item.id===JSON.stringify([this.runId,event.targetId]));
     if(drop?.x!==undefined&&drop.y!==undefined){
      this.effects.showRelic(drop.x,drop.y,item.rarity,gearName(item,this.campaign.state.profession??this.campaign.state.classId));
      if(item.rarity==='epic'||item.rarity==='mythic'){
       this.audio.consume([{type:'sound',id:0,time:this.age,kind:item.rarity==='mythic'?'loot-mythic':'loot-epic'}],this.campaign.state.settings,visual.player);
      }
     }
    }
   }
   if(this.mode==='dungeon'&&!runtime.transitioning){const p=visual.player;this.campaign.advanceEscort(1/60,p.x,p.y,visual.enemies.some(e=>!e.dead&&Math.abs(e.x-p.x)<380));}
   // A pickup, room transition or changed loadout can invalidate the frame.
   // With no events or publications, reuse the same read-only view for paint.
   presentation=events.length||runtime.getSnapshot()!==beforePublish?undefined:visual;
   if(this.mode==='dungeon'){
    // Read the actual restored/current roster as well as the authored room:
    // an endless wave can spawn a boss without setting RoomDefinition.chief.
    const boss=visual.enemies.find(e=>e.boss&&!e.dead);
    this.audio.setScore(scoreForArea('dungeon',{boss:!!boss||!!this.room?.chief,vault:!!this.campaign.state.run?.delve}),
      boss?.phase===2&&(!visual.bossTransition||visual.bossTransition.stage==='return'));
   }
   this.audio.update(1/60,false);
   if(this.mode==='dungeon'&&this.campaign.state.route==='results')break;
  }
  if(runtime.transitioning)return;
  const visual=presentation??this.sim.snapshot;
  const fighting=this.mode!=='town'&&!visual.player.dead&&!visual.complete&&visual.enemies.some(a=>!a.dead);
  if(this.registry.get('ash:inCombat')!==fighting)this.registry.set('ash:inCombat',fighting);
  this.back.setCombat(fighting,frameDt,!!visual.awakening&&visual.awakening.age<.5);
  const alpha=visual.hitstop>0?1:Math.min(1,this.tickDebt);
  // Render actors, VFX, camera kick, and backdrop ONCE per display frame at full native refresh rate.
  this.syncActors(frameDt,this.settlementAge,visual,undefined,alpha);
  this.effects.sync(visual,frameDt);this.fieldMarks?.update(visual);
  this.cues?.update(visual,frameDt,this.campaign.state.settings,runtime.input);
  this.impactOffset=this.effects.impactCamera.step(frameDt,visual.hitstop,this.campaign.state.settings.reducedShake);
  this.debug.sync(visual);
  const player=this.sim.player,camera=this.cameras.main;
  const pp=this.prevPos.get(player.uid);
  const interpX=pp&&Math.abs(player.x-pp.x)<140?pp.x+(player.x-pp.x)*alpha:player.x;
  const shot=this.framing.sample(this.sim.width,player,visual.enemies,frameDt,interpX);
  const chargedFocus=visual.player.action?.kind==='hold-release'&&!this.campaign.state.settings.reducedShake?(visual.player.charge??0):0;
  this.chargeZoom+=(chargedFocus*.06-this.chargeZoom)*(1-Math.exp(-frameDt*(chargedFocus?12:25)));
  const shift=visual.bossTransition,boss=shift?visual.enemies.find(e=>e.uid===shift.actorId)
    :visual.enemies.find(e=>e.boss&&!e.dead&&e.phase===2&&bossPhaseCue(e.definitionId));
  // Phaser scroll is the world coordinate of the screen centre minus half the
  // logical viewport, not its left-hand edge when zoomed. Frame the midpoint,
  // keeping the hero in shot, then blend back to the unmodified exploration lens.
  const amplitude=shift?(settings.reducedShake?.35:1):0,focus=(shift?.focus??0)*amplitude;
  const panX=boss&&focus?Math.max(-90,Math.min(90,(boss.x-player.x)*.30))*focus:0;
  const panY=boss&&focus?Math.max(-24,Math.min(24,((boss.y-boss.z)-(player.y-player.z))*.24))*focus:0;
  const lens=1+((shift?.zoom??1)-1)*amplitude,kick=shift?{x:0,y:0,zoom:1}:this.impactOffset;
  camera.setZoom(shot.zoom*kick.zoom*(1+(1-focus)*this.chargeZoom)*lens).setScroll(shot.x+panX+kick.x,shot.y+panY+kick.y);
  this.back.sync(shot.x+panX,kick.x,kick.y,shot.y+panY);
  this.oathArt?.draw(shift,boss,settings,Math.max(0,delta/1000));
  if(this.words){
   const obj=this.room?.objects?.find(o=>o.id==='survey-evidence'||o.id.endsWith('-clue'));
   const run=this.campaign.state.run,clue=obj?.id==='survey-evidence'&&run?content.fieldEvidence[run.dungeon]:obj?.message.split(/[。！？]/)[0];
   this.words.landmark(obj,clue,player,!!(obj&&run?.events[obj.id]),this.wordTime);
   this.words.paint(visual.enemies,this.wordTime,this.oathArt?.phasePlate);
  }
  if(this.dualCallout){
   const b=this.dualBeat;
   if(b&&this.wordTime-b.since<FIELD_WORD_SECONDS){
    const h=actorGeometry(this,'player'),hero=h?.head?{head:h.head,foot:{x:h.footX,y:h.footY}}:undefined;
    this.dualCallout.paint(b.line,{head:{x:b.x,y:b.y-136},foot:{x:b.x,y:b.y}},hero,wordAlpha(this.wordTime-b.since),this.oathArt?.phasePlate);
   }else{this.dualCallout.hide();this.dualBeat=undefined;}
  }
  if(this.escort&&this.room?.escort&&!this.prologueRescuedLocal){const oldX=this.escort.x;this.escort.x=this.campaign.currentEscortX()??this.room.escort.start;
   if(this.riverField){
    const moving=this.escort.x>oldX+.01;
    const floating=this.room.escort.body==='window-lamp';
    // The passenger approaches along the far side of the plank, leaving the
    // foreground lever and the player's silhouette clear at the hand-off.
    const stride=moving?Math.abs(Math.sin(this.escort.x/9))*2.5:0;
    const lane=this.room.escort.y-18-31*Math.max(0,Math.min(1,(this.escort.x-this.room.escort.end+98)/98));
    this.escort.y=lane-(floating?12+Math.sin(this.age*3)*3:stride);
    if(moving)this.escort.setFlipX(false);
    this.escort.setDepth(997+lane);
    this.escortLabel?.setY(this.escort.y-this.escort.displayHeight-18);
    const crossed=this.campaign.state.run?.events[this.roomKey+'-2'];
    const status=this.room.escort.name+(crossed?' · 已送达':'');
    if(this.escortLabel&&this.escortLabel.text!==status)this.escortLabel.setText(status);
    this.riverField.updateEscort(this.escort,oldX);
   }
   this.escortLabel?.setX(this.escort.x);this.escort.setTint(this.campaign.currentEscortDone()?0xc6e5d3:0xffffff);
  }
  this.stepRingVfx(frameDt);
  this.updateMarks(Math.min(delta/1000,.05));
  if(this.sinceSave>4){this.checkpoint();this.sinceSave=0;}
  runtime.publishFrame(performance.now(),urgentUi);runtime.metric(this.game.loop.rawDelta,performance.now()-begun,this.children.length);
 }
 protected syncActors(dt:number,presentationAge=0,visual:CombatSnapshot=this.sim.snapshot,events?:readonly CombatEvent[],alpha=1){
  const {player,enemies,zones}=visual,pull=hookPullProgress(player,zones);
  const ids=this.visibleActors;
  ids.clear();
  let covered=false,coveredByBoss=false;
  // Player first. A sync only borrows the interpolated coordinates while
  // updating the sprite, so even the event pass can use the same storage.
  for(let i=-1;i<enemies.length;i++){
   const a=i<0?player:enemies[i];
   if(a.dead&&a.poseTime+presentationAge>1.8)continue;
   ids.add(a.uid);
   let view=this.actors.get(a.uid);
   if(!view){view=new ActorView(this,a);this.actors.set(a.uid,view);}
   const prev=alpha<1?this.prevPos.get(a.uid):undefined;
   let interp:RenderCoords|undefined;
   if(prev&&Math.abs(a.x-prev.x)<140&&Math.abs(a.y-prev.y)<90){
    interp=this.interpolated;
    interp.x=prev.x+(a.x-prev.x)*alpha;
    interp.y=prev.y+(a.y-prev.y)*alpha;
    interp.z=prev.z+(a.z-prev.z)*alpha;
   }
   view.sync(a,dt,player,presentationAge,i<0?pull:undefined,events,interp);
   if(i>=0&&view.obscuresHero)covered=true;
   if(i>=0&&view.deeplyObscuresHero)coveredByBoss=true;
  }
  this.actors.get(player.uid)?.revealHero(covered,coveredByBoss);
  for(const [id,view] of this.actors)if(!ids.has(id)){
   view.destroy();this.actors.delete(id);this.prevPos.delete(id);
  }
 }
 private revealBehind(image:Phaser.GameObjects.Image,goal:number,dt:number,threatDesk=false){
  const covered=foregroundImageCoversPlayer(this,image,this.sim.player)||
   (threatDesk&&this.sim.enemies.some(e=>isLiveMothAttack(e)&&this.actors.get(e.uid)?.obscuredByDesk(image)));
  const target=covered?Math.min(.42,goal):goal;
  const alpha=image.alpha+(target-image.alpha)*(1-Math.exp(-dt/(covered?.043:.065)));
  image.setAlpha(Math.abs(alpha-target)<.004?target:alpha);
 }
 protected updateMarks(dt=0){
  const p=this.sim.player;let nearest:Interaction|null=null,distance=116,speaker:Mark|undefined;
  const npcSpeakers:Mark[]=[];
  const field=this.riverField&&this.campaign.riverObjective();
  if(this.riverField){
   const run=this.campaign.state.run!;
   this.riverField.guide(field?.target,run.seconds,this.age,this.campaign.state.settings);
   const beat=field?.target?.endsWith('-3')&&run.riverBalanceStarted!==undefined
    ?Math.floor(3*(run.seconds-run.riverBalanceStarted)/RIVER_BALANCE_WINDOW):undefined;
   if(beat!==undefined&&beat!==this.weightChime)this.audio.ringBell(beat===2?'high':'low');
   this.weightChime=beat;
  }
  this.townMemory?.sync(this.campaign.state);this.homecoming?.update(this.campaign.state,this.age,p.x);
  if(this.escort&&revealCaptive(this.room?.sceneId))this.revealBehind(this.escort,1,dt);
  for(const mark of this.marks){
   const i=mark.interaction;let visible=true;
   if(i.kind==='door'){
    const wasOpen=!!i.open;
    i.open=this.campaign.doorOpen(i.id);
    if(!wasOpen&&i.open&&this.age>.25&&!this.doorAnnounced){this.doorAnnounced=true;this.audio.playWorldCue('go-cue');}
   }
   let openedDesk=false;
   if(i.kind==='object'){
    visible=mark.echoRelic?!this.campaign.state.run?.events['v7:echo:'+mark.echoRelic.id]:!this.campaign.state.run?.events[i.id];
    if(mark.gfx&&mark.gfx.alpha!==(visible?1:.32))mark.gfx.setAlpha(visible?1:.32);
    if(i.id.endsWith('-abyss')){
      const ready=visible&&this.campaign.roomClear();
      const nextText=!visible?'余火已散':ready?'E · 唤醒双煞 / 必出史诗+':'清房后点燃余火柱';
      const nextCol=ready?'#ffdb87':'#bfa787';
      if(mark.label.visible!==visible)mark.label.setVisible(visible);
      if(mark.label.text!==nextText){mark.label.setText(nextText);mark.label.setColor(nextCol);}
      if(mark.image&&mark.image.visible!==visible)mark.image.setVisible(visible);
    }
    if(this.riverField&&mark.image){
     this.riverField.setDone(i.id,!visible);
     const current=field?.target===i.id;
     if(current&&mark.label.style.color!=='#ffdf98')mark.label.setColor('#ffdf98');
     // Keep the hardware on the ground. Only an action that can succeed owns
     // a prompt, even while enemies arrive or the passenger is still walking.
     mark.label.setVisible(current);
     if(!current)visible=false;
    }
    if(i.id===SIGNAL&&this.homecoming){
      const lit=!!this.campaign.state.run?.events[fieldKey(this.homecoming.passage)];
      visible=!lit;
      const text=lit?'已接应':i.name;
      if(text!==mark.label.text)mark.label.setText(text);
    }
    if(i.id==='bell_roll_note'){
     const nextText=visible?i.name:'原页已取';
     if(mark.label.text!==nextText)mark.label.setText(nextText);
     // Same mark and art dimensions; taking the page changes the seal, not the footprint.
     const open='prop:lead-seal-desk-open';
     openedDesk=!visible&&this.textures.exists(open);
     if(openedDesk&&mark.image&&mark.image.texture.key!==open)mark.image.setTexture(open);
    }
    if(!visible&&mark.image?.texture.key==='prop:vault-chest'){
     mark.image.setTexture('prop:vault-chest-open').setDisplaySize(94,94);
     mark.label.setText(i.id==='field-dressing'?'伤药已取':'烛匣已取');
    }
   }
   const goal=visible||openedDesk?1:.45;
   if(mark.image){
    const openedChest=mark.image.texture.key==='prop:vault-chest-open';
    const nextAlpha=openedChest||this.riverField?1:goal;
    if(mark.foreground)this.revealBehind(mark.image,goal,dt,isVestryThreatDesk(this.room?.sceneId,i.id));
    else if(mark.image.alpha!==nextAlpha)mark.image.setAlpha(nextAlpha);
   }
   const nextLabelAlpha=visible ? 1 : this.riverField ? .78 : .38;
   if(mark.label.alpha!==nextLabelAlpha)mark.label.setAlpha(nextLabelAlpha);
   // Use the same ellipse for an object prompt and its Campaign interaction.
   const dist=Math.hypot(p.x-i.x,(p.y-i.y)*(i.kind==='object'?1.5:1.32));
   if(mark.firstThreshold)i.entryRequiresUse=mark.firstThreshold.sample(!!i.open,dist<43)||undefined;
   // The arrival point is still inside the back door's interaction
   // ellipse. Don't let repeated pickup presses undo a room transition.
   const arriving=i.kind==='back'&&this.age<=DOOR_SETTLE_SECONDS;
   if(!arriving&&visible&&dist<distance&&(i.kind!=='object'||dist<=115)){nearest=i;distance=dist;speaker=i.kind==='npc'?mark:undefined;}
   if(mark.doorArt&&mark.image){
    const inquiry=i.kind==='door'&&i.id===SURVEY_ROOMS[0];
    const paint=!i.open?'prop:vault-portal-locked':inquiry?'prop:survey-arch':'prop:vault-portal-open';
    if(mark.image.texture.key!==paint)mark.image.setTexture(paint).setDisplaySize(inquiry?68:90,inquiry?78:98);
    if(i.kind==='door'&&i.open&&this.campaign.state.settings.effects){
     if(!mark.aura&&this.add?.image&&this.textures.exists('vfx:soft-ring')){
      mark.aura=this.add.image(i.x,i.y+4,'vfx:soft-ring').setDepth((mark.image.depth||1000)-2).setBlendMode(Phaser.BlendModes.ADD).setTint(inquiry?0x67e8f9:(mark.doorTint??0xfde047));
     }
     if(mark.aura){
      const pulse=.5+.5*Math.sin(this.age*4.8);
      mark.aura.setVisible(true).setDisplaySize(132+pulse*26,46+pulse*10).setAlpha((this.campaign.state.settings.reducedFlash?.38:.62)+pulse*.26);
     }
    }else if(mark.aura?.visible)mark.aura.setVisible(false);
    if(mark.crest)mark.crest.setAlpha(i.open?1:.72);
    if(mark.badge)mark.badge.setAlpha(i.open?1:.78);
   }
   if(mark.ring){
    const near=dist<110;
    const pulse=near?.5+.5*Math.sin(this.age*4.6):0;
    const targetAlpha=near?.62+pulse*.24:.20;
    if(Math.abs(mark.ring.alpha-targetAlpha)>.015)mark.ring.setAlpha(targetAlpha);
    if(mark.ring instanceof Phaser.GameObjects.Image){
     const w=near?78+pulse*10:68,h=near?21+pulse*3:17;
     if(Math.abs(mark.ring.displayWidth-w)>.4)mark.ring.setDisplaySize(w,h);
    }
   }
   if(i.kind==='npc'){
    npcSpeakers.push(mark);
    if(mark.titleRevision!==this.campaign.state.revision){
     mark.titleRevision=this.campaign.state.revision;
     const q=Object.values(content.quests).find(q=>q.host===i.id&&q.town===this.townId&&['available','ready'].includes(this.campaign.missionStatus(q.id)));
     const qState=q?this.campaign.missionStatus(q.id):null;
     const namesReady=i.id==='wanderer'&&!this.campaign.state.claims.names&&!!content.npcs.wanderer?.sideQuest?.requires.every(v=>this.campaign.state.defeated.includes(v));
     const crew=i.id===CREW?this.homecoming?.passage:undefined;
     const call=crew?.target&&!this.campaign.state.flags[sentKey(crew)]&&!this.campaign.state.flags[homeKey(crew)];
     const available=workOrders(this.campaign.state,i.id).some(q=>!q.locked&&!q.claimed);
     const letter=waitingLetters(this.campaign.state,i.id).length>0;
     const post=mark.stall?.refresh(this.campaign.state);
     const memorial=!runtime.isVaultSession&&qState!=='ready'&&!namesReady&&!letter&&nightWitness(this.campaign.state,i.id);
     mark.line=i.id.startsWith('campfire:')?V7_COMPANIONS[i.id.slice(9) as PathId]?.voice:post?.line??(memorial&&memorial.returned?memorial.story.call:undefined);
     const badgeGlyph=post?.badge??(call?'✦':qState==='ready'?'✓':qState==='available'?'!':available?'✦':letter?'信':namesReady?'◆':'');
     const badgeColor=post?.color??(qState==='ready'?'#4ade80':qState==='available'?'#fde047':'#67e8f9');
     const nameColor=post?.color??(crew||available?'#ffdf95':namesReady?'#67e8f9':i.id==='xiaohe'?'#fde68a':i.id.startsWith('campfire:')?(this.campaign.state.assistJob===i.id.slice(9)?'#fde68a':'#e5d6b8'):textStyle.color);
     if(mark.label.text!==i.name)mark.label.setText(i.name);
     if(mark.label.style.color!==nameColor)mark.label.setColor(nameColor);
     if(badgeGlyph){
      if(mark.moodBadge){mark.moodBadge.destroy();mark.moodBadge=undefined;}
      if(!mark.questBadge){
       mark.questBadge=this.add.text(i.x,i.y-150,badgeGlyph,{fontFamily:'Ashen,"Noto Sans SC",sans-serif',fontSize:'22px',fontStyle:'bold',color:badgeColor,stroke:'#090d14',strokeThickness:6}).setOrigin(.5,1).setDepth(2150);
      }else{
       if(mark.questBadge.text!==badgeGlyph)mark.questBadge.setText(badgeGlyph);
       mark.questBadge.setColor(badgeColor).setVisible(true);
      }
     }else{
      if(mark.questBadge?.visible)mark.questBadge.setVisible(false);
      if(mark.moodBadge){mark.moodBadge.destroy();mark.moodBadge=undefined;}
      if(!i.id.startsWith('campfire:')&&!runtime.isVaultSession){
       const mood=npcMoodBadgeKind(this.campaign.state,i.id);
       if(mood)mark.moodBadge=drawNpcMoodBadge(this,i.x,i.y-152,mood);
      }
     }
    }
    if(mark.image&&mark.baseScaleY){
     if(mark.stall){
      mark.stall.animate(this.campaign.state.settings,this.age);
      const work=mark.stall.object;
      if(work.visible&&(work.alpha<1||Math.abs(work.x-p.x)<126))this.revealBehind(work,1,dt);
      if(mark.image.alpha<1||Math.abs(i.x-p.x)<126)this.revealBehind(mark.image,1,dt);
     }
     const nextSy=mark.baseScaleY*(1+.014*Math.sin(this.age*2.2+i.x*.02));
     if(Math.abs(mark.image.scaleY-nextSy)>1e-4)mark.image.setScale(mark.image.scaleX,nextSy);
     if(Math.abs(i.x-p.x)>18){
      const flip=p.x<i.x;
      if(mark.image.flipX!==flip)mark.image.setFlipX(flip);
     }
    }
   }
   if(mark.lantern&&mark.image){
    const lx=i.x+(mark.image.flipX?1:-1)*mark.image.displayWidth*.35,ly=i.y-mark.image.displayHeight*.37;
    if(Math.abs(mark.lantern.x-lx)>.2||Math.abs(mark.lantern.y-ly)>.2)mark.lantern.setPosition(lx,ly);
    const settings=this.campaign.state.settings,warm=Math.max(0,1-dist/155);
    mark.lantern.setAlpha(!settings.effects?0:(.40+warm*.35)*(settings.reducedFlash?1:.92+.08*Math.sin(this.age*2.4)));
   }
   if(mark.glow&&mark.image){
    const settings=this.campaign.state.settings;
    if(!settings.effects){if(mark.glow.visible)mark.glow.setVisible(false);}
    else{
     if(!mark.glow.visible)mark.glow.setVisible(true);
     const side=(mark.glowSide??0)*(mark.image.flipX?-1:1);
     const gx=i.x+side*mark.image.displayWidth,gy=i.y-(mark.glowY??.42)*mark.image.displayHeight;
     if(Math.abs(mark.glow.x-gx)>.2||Math.abs(mark.glow.y-gy)>.2)mark.glow.setPosition(gx,gy);
     const warm=Math.max(0,1-dist/175),flicker=settings.reducedFlash?1:.88+.12*Math.sin(this.age*3.1+i.x*.03);
     mark.glow.setAlpha((.32+warm*.30)*flicker);
    }
   }
   if(this.mode==='town'&&(i.kind==='npc'||i.kind==='board'||i.kind==='inn'||i.kind==='gate')){
    const place=townNameplate(i,mark.image?.displayHeight||126,mark.label.width,mark.label.height,p);
    if(mark.label.x!==place.x||mark.label.y!==place.y)mark.label.setPosition(place.x,place.y);
    if(mark.questBadge?.visible){
     const bob=this.campaign.state.settings.reducedFlash?0:Math.sin(this.age*4.2+i.x*.01)*3;
     mark.questBadge.setPosition(place.x,place.y-2+bob);
    }
    if(mark.moodBadge?.visible){
     const bob=this.campaign.state.settings.reducedFlash?0:Math.sin(this.age*3.6+i.x*.01)*2.5;
     mark.moodBadge.setPosition(place.x,place.y-10+bob);
    }
   }
   if(i.kind==='door'&&i.open&&!i.entryRequiresUse&&this.age>DOOR_SETTLE_SECONDS&&dist<43&&p.z<7&&!p.dead){this.enterDoor(i);return;}
  }
  if(this.river){
   const bell=this.river,state=this.campaign.state;
   // A pending death blast can keep the room sealed after the last kill.
   // Only check the authoritative room state when it changes.
   if(bell.revision!==state.revision){
    bell.revision=state.revision;
    const heard=bell.count;
    bell.count=riverCount(state);
    if(bell.ready&&bell.count>heard)this.audio.riverReply();
    const promised=!!riverRecord(state,bell.stop)&&!riverRescueCleared(state,bell.stop);
    const next=this.campaign.nextRiverStop(),missing=nextRiverRescue(state);
    const previous=missing>=0&&missing<bell.stop;
    const listening=next!==undefined&&next<=bell.stop;
    const cleared=this.campaign.roomClear();
    bell.ready=cleared&&(promised||listening);
    if(cleared&&previous&&promised){
     bell.point.name='查看待援地点';
     bell.label.setText('先回'+RIVER_STOPS[missing].location+'救援').setVisible(true);
    }else if(bell.ready){
     const catchUp=next!==undefined&&next<bell.stop;
     bell.point.name=promised?'赴约救援 · '+RIVER_STOPS[bell.stop].title:
      (catchUp?'补听 · ':previous?'听铃 · ':'敲渡铃 · ')+RIVER_STOPS[next??bell.stop].title;
     bell.label.setText(promised?'赴约 · 前往救援现场':previous?'渡铃 · 听取约定':'渡铃 · 第二百人').setVisible(true);
    }else bell.label.setVisible(false);
   }
   const d=Math.hypot(bell.point.x-p.x,(bell.point.y-p.y)*1.5);
   const near=bell.ready&&d<distance&&d<=115&&!p.dead;
   const done=riverRescueCleared(state,bell.stop);
   bell.bell.update(bell.ready||done,near,this.age,bell.count,done,state.settings.effects);
   if(near){nearest=bell.point;speaker=undefined;}
  }
  for(let i=this.pickups.length-1;i>=0;i--){
   const pk=this.pickups[i];pk.age+=dt;
   pk.gfx.setY(pk.y+Math.sin(pk.age*5.5)*4);
   if(Math.hypot(p.x-pk.x,(p.y-pk.y)*1.4)<76&&!p.dead){
    this.sim.grantPickup(pk.reward);
    pk.gfx.destroy();pk.halo?.destroy();this.pickups.splice(i,1);
   }
  }
  this.speech?.update(this,this.campaign,speaker,this.age,this.mode==='town'?npcSpeakers:undefined);
  this.updateStoryDrama(dt);
  runtime.interaction(nearest);
 }
 private triggerPrologueRescue(){
  if(this.prologueRescuedLocal||this.room?.sceneId!==PROLOGUE_SCENE_ID)return;
  if(!this.campaign.state.run?.events[PROLOGUE_CAGE_ID]&&!this.campaign.inspectObject(PROLOGUE_CAGE_ID,{x:928,y:452}))return;
  this.prologueRescuedLocal=true;
  const cage=this.marks.find(m=>m.interaction.id===PROLOGUE_CAGE_ID);
  if(cage?.image)cage.image.setVisible(false);
  if(cage?.label)cage.label.setVisible(false);
  this.cageAura?.setVisible(false);
  this.captorBubble?.setVisible(false);
  this.effects.burstCageBreak(928,452);
  this.audio.playWorldCue('cage-break');
  if(this.escort){
   const nx=Math.min(890,this.sim.player.x+78);
   this.escort.setPosition(nx,this.sim.player.y).setFlipX(this.sim.player.x<nx);
   this.escortLabel?.setPosition(nx,this.escort.y-130);
  }
  this.sim.player.hp=this.sim.player.maxHp;
  this.setBubble(this.cageBubble,'太好了——谢谢你救了我！',this.escort?.x??890,(this.escort?.y??452)-152,true);
  this.time.delayedCall(420,()=>runtime.openPrologueDialogue());
 }
 private setBubble(node:Phaser.GameObjects.Text|undefined,text:string,x:number,y:number,show:boolean){
  if(!node)return;
  if(!show){if(node.visible)node.setVisible(false);return;}
  if(node.text!==text)node.setText(text);
  const cam=this.cameras?.main;
  if(cam){
   const half=node.width*.5,wv=cam.worldView,left=wv?.width?wv.x:cam.scrollX,vw=wv?.width||cam.width/(cam.zoom||1);
   x=Math.max(left+half+16,Math.min(left+vw-half-16,x));
  }
  node.setPosition(x,y);
  if(!node.visible)node.setVisible(true);
 }
 private updateStoryDrama(dt:number){
  if(this.abductionVignette){
   const v=this.abductionVignette;v.age+=dt;
   const t=Math.min(1,v.age/3.2);
   const gx=820+t*460,gy=446-Math.abs(Math.sin(v.age*14))*10;
   v.girl.setPosition(gx,gy).setAlpha(t>.8?(1-t)/.2:1);
   v.bubble.setPosition(Math.min(1180,gx),gy-126).setAlpha(t>.8?(1-t)/.2:1);
   if(v.age>=3.2){v.girl.destroy();v.bubble.destroy();this.abductionVignette=undefined;}
  }
  const isPrologue=this.room?.sceneId===PROLOGUE_SCENE_ID;
  const isHollow=this.room?.sceneId==='d_rootcourt_hollow';
  if(!isPrologue&&!isHollow)return;
  const cageId=isPrologue?PROLOGUE_CAGE_ID:'seventh_lamp_rescue';
  const rescued=!!this.campaign.state.run?.events[cageId];
  const cageMark=this.marks.find(m=>m.interaction.id===cageId);
  const alive=this.sim.enemies.filter(e=>!e.dead);
  const cx=cageMark?.interaction.x??928,cy=cageMark?.interaction.y??452;
  if(this.room?.escort?.body==='window-lamp'&&this.escort){
   if(rescued){
    cageMark?.image?.setVisible(false);cageMark?.label.setVisible(false);
    this.escort.y=cy-14+Math.sin(this.age*3)*4;
    this.escortLabel?.setY(this.escort.y-82);
   }else this.escort.y=cy-19;
   return;
  }
  if(cageMark?.image&&!rescued){
   const rattle=alive.length>0&&(this.age%1.6)<.42?Math.sin(this.age*34)*2.4:0;
   cageMark.image.setAngle(rattle);
  }
  if(isPrologue&&rescued){
   // The cage was saved before the dialogue finished. Restore that beat on reload.
   if(!this.prologueRescuedLocal)this.triggerPrologueRescue();
   return;
  }
  if(this.escort&&!rescued){
   this.escort.setFlipX(this.sim.player.x<this.escort.x);
   const baseS=120/this.escort.height;
   this.escort.setScale(baseS,baseS*(1+.022*Math.sin(this.age*5.4)));
  }
  if(isPrologue&&!rescued){
   const clear=alive.length===0;
   if(clear){
    if(cageMark?.label&&cageMark.label.text!=='J 劈开囚笼 / E 救出小禾'){
     cageMark.label.setText('J 劈开囚笼 / E 救出小禾').setColor('#fde047');
    }
    if(!this.cageAura&&this.add?.image&&this.textures.exists('vfx:soft-ring')){
     this.cageAura=this.add.image(cx,cy+4,'vfx:soft-ring').setDepth(998+cy).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfde047);
    }
    if(this.cageAura){
     const pulse=.5+.5*Math.sin(this.age*6.2);
     this.cageAura.setVisible(true).setDisplaySize(160+pulse*30,56+pulse*12).setAlpha(.58+pulse*.32);
    }
    this.setBubble(this.cageBubble,'快劈开笼子救我出去！',cx,cy-178,true);
    this.setBubble(this.captorBubble,'',0,0,false);
    if(Math.hypot(this.sim.player.x-cx,(this.sim.player.y-cy)*1.4)<58)this.triggerPrologueRescue();
   }else{
    const slain=4-alive.length;
    const girlLine=slain>=2?'我在这儿！笼锁快断了！':'救命！别让他们带走窗灯！';
    this.setBubble(this.cageBubble,girlLine,cx,cy-178,true);
    const speaker=alive[alive.length-1];
    // Leave the space above a struck group to the damage and guard cues.
    const speaking=this.age<2.2&&slain===0&&!this.sim.player.action&&speaker.stagger<=0&&cx-speaker.x>175;
    this.setBubble(this.captorBubble,'守住笼子！',speaker.x,speaker.y-178,speaking);
   }
  }else if(isHollow&&!rescued){
   this.setBubble(this.cageBubble,alive.length>0?'救命啊！我被关在树洞里，快打败守卫！':'按 E 打开笼子！',cx,cy-178,true);
  }else if(isHollow&&rescued){
   this.setBubble(this.cageBubble,'谢谢你！跟着白布前面就是赫尔！',this.escort?.x??cx,(this.escort?.y??cy)-178,!this.campaign.state.run?.events.escorted);
  }
 }
 protected enterDoor(i:Interaction){if(this.changed||runtime.transitioning)return;const cp=this.sim.checkpoint();if(this.campaign.enterRoom(i.id,cp,i.kind==='back')){this.changed=true;runtime.navigate('Dungeon',true);}}
 interact(){
  if(runtime.paused||executionTarget(this.sim.player,this.sim.enemies))return;const i=runtime.getSnapshot().interaction;if(!i)return;
  if(this.lampRoute?.stop===i.id){this.lampRoute.trail.destroy();this.lampRoute=undefined;}
  if(i.kind==='npc'&&i.id.startsWith('campfire:')){
   const job=i.id.slice(9) as PathId,comp=V7_COMPANIONS[job];
   if(comp)runtime.toast(`${comp.name}：「${comp.voice}」`);
   runtime.openPanel('classes');
  }else if(i.kind==='npc'||i.kind==='board'||i.kind==='inn'){runtime.openPanel('dialogue',i.id);}
  else if(i.kind==='gate')runtime.openMap();
  else if(i.kind==='door'||i.kind==='back'){if(i.open)this.enterDoor(i);else runtime.toast('先清理敌人并完成房间目标，门才会亮起。');}
  else if(i.kind==='object'){
   if(i.id==='river-bell'&&this.river){
    const index=this.river.stop;
    if(this.sim.player.dead)return;
    if(this.campaign.riverRescueStatus(index)==='promised'){runtime.enterRiverRescue(index);return;}
    const next=this.campaign.nextRiverStop();
    if(next===undefined||next>index)return;
    this.river.bell.strike();
    this.audio.ringBell('low');
    void runtime.openRiverStory(next);
    return;
   }
   if(i.id===SIGNAL){
    if(this.sim.player.dead||this.sim.player.z>8)return;
    const signal=this.campaign.signalCrew(this.sim.player);
    if(signal){
      const hauled=this.sim.supportCrew(signal.aid,i.x,i.y);
      if(this.campaign.state.settings.effects)this.homecoming?.signal(this.age,signal.aid==='haul'?hauled:[this.sim.player]);
      this.audio.crewCue(signal.aid);
      runtime.toast(signal.action+' · 接应成功，击败首领带他们回去');
      this.updateMarks();
    }
    return;
   }
   if(i.id===PROLOGUE_CAGE_ID&&this.sim.enemies.every(e=>e.dead)){this.triggerPrologueRescue();return;}
   const markObj=this.marks.find(m=>m.interaction.id===i.id);
   if(markObj?.echoRelic){
    const relic=markObj.echoRelic;
    if(this.campaign.collectRoomEcho(relic.text,relic.id)){
     this.spawnRingVfx(i.x,i.y-26,0x2dd4bf,126,0x99f6e4);
     runtime.toast(relic.text);
     this.updateMarks();
    }
    return;
   }
   const roomObj=this.room?.objects?.find(o=>o.id===i.id);
   if(roomObj&&(roomObj.cursedAltar||(this.room?.archetype==='altar'&&roomObj.id.endsWith('-altar')))&&!this.campaign.state.run?.events['v7:bargain:'+this.roomKey]&&this.sim.enemies.every(e=>e.dead)){
    if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent(CURSED_BARGAIN_OPEN_EVENT));
    return;
   }
   if(this.campaign.inspectObject(i.id,this.sim.player)){
    if(this.riverField&&roomObj){
     const receipt=this.campaign.riverObjective();
     const role=receipt&&riverObjectRole(this.roomKey,i.id,receipt.reply);
     const vent=receipt?.index===4&&receipt.stage==='approach';
     // Do not let repeatedly rehanging the west counterweight become an attack.
     const release=roomObj.midCombat&&(!this.room?.objects?.some(o=>o.id===this.roomKey+'-3')||i.id.endsWith('-3'));
     if(release){
      if(role==='bell')this.sim.triggerTacticalProp('bell_post',i.x,i.y);
      else if(vent||role==='winch'||role==='rope'||role==='weight'||role==='pin')
       this.sim.releaseRig(vent?'vent':'cable',i.x,i.y);
     }
     if(this.campaign.state.settings.effects){
      this.spawnRingVfx(i.x,i.y-15,vent?0xff9e41:0xaad4bf,vent?164:107,0xffdfae);
      if(!this.campaign.state.settings.reducedFlash)this.riverField.impact(i.x,i.y-39,this.age,this.sim.player.dir,vent||role==='furnace');
     }
     const final=receipt?.stage==='landing'&&receipt.done===receipt.total;
     if(final){this.audio.playWorldCue('go-cue');runtime.resultChime?.('reward');}
     else if(vent||role==='furnace'||role==='pin'||role==='weight')this.audio.riverTool('forge');
     else if(role==='rope'||role==='winch'||role==='plank')this.audio.riverTool('rope');
     else this.audio.ringBell(role==='bell'?'low':'high');
     const reward=final&&content.items[riverGift(receipt.index)]?.name;
     runtime.toast(roomObj.message+(reward?'　获得「'+reward+'」':''));this.updateMarks();return;
    }
    if(i.id.endsWith('-abyss')){this.sim.reinforce(this.campaign.spawns());this.effects.burstAbyssPillar(i.x,i.y);this.audio.playWorldCue('abyss-wake');}
    else if(i.id==='seventh_lamp_rescue'){this.effects.burstCageBreak(i.x,i.y);this.audio.playWorldCue('cage-break');this.sim.player.hp=Math.min(this.sim.player.maxHp,this.sim.player.hp+Math.round(this.sim.player.maxHp*.35));}
    else if(roomObj?.echoRelic){this.spawnRingVfx(i.x,i.y-26,0x2dd4bf,126,0x99f6e4);}
    runtime.toast(roomObj?.message||'已经记下。');this.updateMarks();
   }else runtime.toast(this.riverField?(this.campaign.riverObjective()?.hint??'先完成前一道工序。'):'先确保附近没有敌人。');
  }
 }
 checkpoint(){
  if(this.campaign!==runtime.campaign||this.mode==='training'||!this.sim)return;
  if(this.mode==='town'&&this.campaign.state.route==='town'&&this.campaign.state.town===this.townId){const p=this.sim.player;this.campaign.setTownPosition(p.x,p.y,true);}
  else if(this.mode==='dungeon'&&this.campaign.state.route==='dungeon'&&this.campaign.state.run?.id===this.runId&&this.campaign.state.run?.room===this.roomKey)this.campaign.saveCheckpoint(this.sim.checkpoint());
 }
 reset(){if(this.mode==='training')runtime.navigate('Training');}
 refresh(){
  if(this.actorClass!==(this.campaign.state.profession??this.campaign.state.classId)){runtime.navigate(this.sys.settings.key);return;}
  this.sim.player.statuses.weaponGlow=this.campaign.getLoadout(runtime.openStudy).passives.weaponGlow||0;
  this.sim.setAutoExecute(!!this.campaign.state.settings.autoExecute);this.effects?.configure(this.campaign.state.settings);this.audio?.configure(this.campaign.state.settings);this.updateMarks();
 }
 protected release(){
  this.river?.bell.destroy();this.river=undefined;
  this.riverField?.destroy();this.riverField=undefined;this.weightChime=undefined;
  if(this.onBargainResolved&&typeof window!=='undefined'){window.removeEventListener(CURSED_BARGAIN_RESOLVED_EVENT,this.onBargainResolved);this.onBargainResolved=undefined;}this.townMemory?.destroy();this.townMemory=undefined;this.words?.destroy();this.words=undefined;this.dualCallout?.destroy();this.dualCallout=undefined;this.dualBeat=undefined;this.lastHitBy=undefined;this.oathArt?.destroy();this.oathArt=undefined;this.homecoming=undefined;this.speech?.clear();this.speech=undefined;for(const b of this.breakables){b.gfx.destroy();b.shadow?.destroy();b.halo?.destroy();}this.breakables=[];for(const bc of this.beacons){bc.gfx.destroy();bc.halo?.destroy();bc.label?.destroy();}this.beacons=[];for(const r of this.ringVfx)r.gfx.destroy();this.ringVfx=[];for(const pk of this.pickups){pk.gfx.destroy();pk.halo?.destroy();}this.pickups=[];this.cues?.destroy();this.cues=undefined;this.fieldMarks?.destroy();this.fieldMarks=undefined;this.checkpoint();for(const a of this.actors.values())a.destroy();this.actors.clear();this.visibleActors.clear();this.prevPos.clear();this.effects?.destroy();this.debug?.destroy();this.audio?.releaseEffects();this.back?.destroy();releaseRoomPaintings(this);this.sim?.dispose();if(runtime.combat===this.sim)runtime.bindCombat(null);this.lampRoute?.trail.destroy();this.lampRoute=undefined;for(const m of this.marks){m.aura?.destroy();m.crest?.destroy();m.badge?.destroy();m.gfx?.destroy();m.questBadge?.destroy();m.moodBadge?.destroy();m.glow?.destroy();}this.marks=[];this.cageBubble?.destroy();this.cageBubble=undefined;this.captorBubble?.destroy();this.captorBubble=undefined;this.cageAura?.destroy();this.cageAura=undefined;if(this.abductionVignette){this.abductionVignette.girl.destroy();this.abductionVignette.bubble.destroy();this.abductionVignette=undefined;}this.escort=undefined;this.escortLabel=undefined;this.lightTrace=undefined;this.lightTracePlate=undefined;}
}
export class Town extends ExpeditionScene{constructor(){super('Town','town');}}
export class Dungeon extends ExpeditionScene{constructor(){super('Dungeon','dungeon');}}
export class Training extends ExpeditionScene{constructor(){super('Training','training');}}
