import {waitingLetters} from '../../domain/letters';
import {HomecomingScene} from './HomecomingScene';
import {CREW,SIGNAL,crewPosition,fieldKey,fieldPassage,fieldTask,homeKey,homeGuests,boardGifts,sentKey,workOrders,signalPosition,townPassage} from '../../domain/homecoming';
import {FieldMarks} from './pressureMarks';
import {ExpeditionLens} from '../rendering/expeditionLens';
import Phaser from 'phaser';
import {displayTickBudget} from '../rendering/framePacing';
import {chosenBoons,draftedBoons,VAULT_BOONS} from '../../data/vaultBoons';
import {delveSceneSeed} from '../../data/delves';
import {districtDesk,districtHostArt} from '../../data/districtDesks';
import {IVRA_ART,lampDestination} from '../../domain/lamplighter';
import {chalkRoute} from './chalkRoute';
import {townNameplate} from './townLabels';
import {FirstRoomThreshold} from './firstRoomThreshold';
import {LightChainPractice,lightChainSpawns} from './lightChainPractice';
import {runtime,type Interaction} from '../Runtime';
import {isSwordTrimPage} from '../animation/swordTrim';
import {combatPreloads,isOptionalRoomPainting,sceneDownload,releaseEnemies} from '../animation/load';
import {CombatSystem} from '../combat';
import {executionTarget} from '../combat/execution';
import {CombatCues} from '../vfx/CombatCues';
import {ActorView,Backdrop,preloadTitleVisuals,preloadCombatActors,releaseActorTextures,releaseRoomPaintings,registerClips} from '../animation';
import {backgrounds,floorRegions} from '../animation/Backdrop';
import type {RenderCoords} from '../animation/ActorView';
import {foregroundImageCoversPlayer} from '../animation/ActorView';
import {hookPullProgress} from '../animation/weaponGeometry';
import {SURVEY_ROOMS} from '../../data/expeditionSurvey';
import {revealCaptive,revealStoryForeground,isVestryThreatDesk,isLiveMothAttack} from '../animation/roomPaintings';
import {CombatEffects} from '../vfx/CombatEffects';
import {Soundscape} from '../audio/Soundscape';
import {CollisionDebug} from '../debug/CollisionDebug';
import {content,type RoomDefinition} from '../../data/content';
import {gearName} from '../../domain/gear';
import {roomBreakables,type RoomPropDef} from '../../data/roomProps';
import {BOSS_BANTER} from '../../data/bossBanter';
import {PROLOGUE_CAGE_ID,PROLOGUE_SCENE_ID,XIAOHE_ART} from '../../data/prologue';
import {TownSpeech} from './townSpeech';
import {returneePosts,ReturneeStall} from './returneeStalls';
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
  runtime.attachScene('Boot',key=>this.scene.start(key));runtime.setScreen('loading');
  const loader=this.load;
  const fail=(message:string)=>{if(!this.bootFailed){this.bootFailed=true;runtime.fail(message);}};
  const resourceFailed=()=>fail('启动资源未能加载，请检查网络后重新读取。');
  const beforeDecode=(_key:string,_type:string,_loader:Phaser.Loader.LoaderPlugin,file:Phaser.Loader.File)=>{
   // Image process errors do not emit Phaser's network-level loaderror.
   const original=file.onProcessError;
   file.onProcessError=function(){resourceFailed();original.call(this);};
  };
  let timeout:number;
  const activity=()=>{
   window.clearTimeout(timeout);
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
 create(){if(this.bootFailed)return;registerClips(this);runtime.setLoading(1);this.scene.start('Title');}
}
export class Title extends Phaser.Scene{
 constructor(){super('Title');}
 // The opaque title painting and the travel illustration are rendered by the UI.
 create(){
  releaseActorTextures(this);this.cameras.main.setBackgroundColor('#09111b');
  runtime.combatPreloads=combatPreloads(this);
  runtime.bindCombat(null);runtime.attachScene('Title',key=>this.scene.start(key));runtime.setScreen('title');
 }
}
export class WorldMapScene extends Phaser.Scene{
 constructor(){super('WorldMap');}
 create(){releaseEnemies(this);this.cameras.main.setBackgroundColor('#09111b');runtime.bindCombat(null);runtime.attachScene('WorldMap',key=>this.scene.start(key));runtime.setScreen('map');}
}
export class Results extends Phaser.Scene{
 constructor(){super('Results');}
 create(){releaseEnemies(this);this.cameras.main.setBackgroundColor('#09111b');runtime.bindCombat(null);runtime.attachScene('Results',key=>this.scene.start(key));runtime.setScreen('results');}
}
interface Mark {interaction:Interaction;image?:Phaser.GameObjects.Image;aura?:Phaser.GameObjects.Image;baseScaleY?:number;titleRevision?:number;ring?:Phaser.GameObjects.Image|Phaser.GameObjects.Ellipse;lantern?:Phaser.GameObjects.Graphics;glow?:Phaser.GameObjects.Image;glowSide?:number;glowY?:number;questBadge?:Phaser.GameObjects.Text;label:Phaser.GameObjects.Text;foreground?:boolean;doorArt?:boolean;firstThreshold?:FirstRoomThreshold;stall?:ReturneeStall;line?:string}
const DOOR_SETTLE_SECONDS=.28;
abstract class ExpeditionScene extends Phaser.Scene{
 protected campaign!:Campaign;protected sim!:CombatSystem;protected actors=new Map<string,ActorView>();
 protected back!:Backdrop;protected effects!:CombatEffects;protected audio!:Soundscape;
 protected mode:'town'|'dungeon'|'training';protected room:RoomDefinition|null=null;protected roomKey='';protected runId='';protected townId='';
 protected marks:Mark[]=[];protected tickDebt=0;protected sinceSave=0;protected age=0;protected changed=false;protected escort?:Phaser.GameObjects.Image;protected escortLabel?:Phaser.GameObjects.Text;
 private appliedSettings:VisualSettings|null=null;private settlementAge=0;
 private framing=new ExpeditionLens();private chargeZoom=0;private impactOffset={x:0,y:0,zoom:1};
 private prevPos=new Map<string,RenderCoords>();
 private readonly visibleActors=new Set<string>();
 private readonly interpolated:RenderCoords={x:0,y:0,z:0};
 private speech?:TownSpeech;
 private fieldMarks?:FieldMarks;private cues?:CombatCues;
 private lampRoute?:{stop:string;trail:Phaser.GameObjects.Graphics};
 private lightTrace?:LightChainPractice;private lightTracePlate?:Phaser.GameObjects.Text;
 private debug!:CollisionDebug;
 private breakables:Array<{def:RoomPropDef;gfx:Phaser.GameObjects.GameObject;shadow?:Phaser.GameObjects.Ellipse}>=[];
 private pickups:Array<{x:number;y:number;reward:RoomPropDef['reward'];gfx:Phaser.GameObjects.Graphics|Phaser.GameObjects.Image;halo?:Phaser.GameObjects.Ellipse;age:number}>=[];
 private homecoming?:HomecomingScene;
 private actorClass='';private doorAnnounced=false;
 private cageBubble?:Phaser.GameObjects.Text;private captorBubble?:Phaser.GameObjects.Text;private cageAura?:Phaser.GameObjects.Image;
 private abductionVignette?:{girl:Phaser.GameObjects.Image;bubble:Phaser.GameObjects.Text;age:number};
 private prologueRescuedLocal=false;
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
   for(const id of townDef.people){
    const desk=districtDesk(campaign.state.town,id),lead=districtHostArt(id),texture=desk?.texture??lead?.texture,path=desk?.portrait??lead?.path;
    if(texture&&path){scopeNpcs.push(texture);if(!this.textures.exists(texture))this.load.image(texture,path);}
    else scopeNpcs.push('npc:'+(townBodies[id]||id));
   }
  }
  const curRoom=this.mode==='dungeon'?campaign.currentRoom():null;
  const needXiaohe=curRoom?.escort?.name==='小禾'||curRoom?.escort?.body==='xiaohe'||curRoom?.sceneId===PROLOGUE_SCENE_ID||
    (curRoom?.sceneId==='d_rootcourt_path'&&!campaign.state.clears.rootcourt&&!campaign.state.flags.prologueRescued);
  if(needXiaohe){
   scopeNpcs.push('npc:xiaohe');
   if(!this.textures.exists('npc:xiaohe'))this.load.image('npc:xiaohe',XIAOHE_ART);
  }else if(curRoom?.escort&&curRoom.escort.body!=='window-lamp')scopeNpcs.push('npc:wanderer');
  const scopeProps=(curRoom?.objects??[]).map(o=>'prop:'+o.prop);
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
  this.lightTrace=undefined;this.lightTracePlate=undefined;this.doorAnnounced=false;this.prologueRescuedLocal=false;
  const town=this.mode==='town',training=this.mode==='training',d=c.currentDungeon(),width=town?c.currentTown().width:training?1520:this.room?.width||1280;
  const battle=this.mode==='dungeon'?c.roomBattle():undefined;
  const enemies=training?practiceSpawns():battle?.enemies??[];
  const checkpoint=this.mode==='dungeon'?c.checkpoint():null;
  const delve=this.mode==='dungeon'?run?.delve:undefined;
  const seed=delve?delveSceneSeed(delve,run!.room):c.state.runCounter+17;
  const roomTactic=this.mode==='dungeon'?c.currentRoomTactic():undefined;
  this.speech=town?new TownSpeech(runtime.isVaultSession):undefined;
  this.fieldMarks=town?undefined:new FieldMarks(this);
  this.cues=town?undefined:new CombatCues(this);
  this.sim=new CombatSystem({roomTactic,autoExecute:c.state.settings.autoExecute,player:c.getLoadout(runtime.openStudy),boons:chosenBoons(run),enemies,width,difficulty:this.mode==='dungeon'?(run?.difficulty??c.state.difficulty):c.state.difficulty,spawn:town?c.state.townPosition:{x:176,y:445},training,
   waves:this.room?.waves,seed,wavePacks:battle?.wavePacks,announceOpeningPack:battle?.announceOpeningPack});
  if(checkpoint)this.sim.restore(checkpoint);
  this.back=new Backdrop(this,town?c.currentTown().art:training?'sanctuary':d?.region||'ashwood',width,town?c.state.town:undefined,this.room?.sceneId,this.room?.panorama);
  this.effects=new CombatEffects(this,c.state.settings,c.state.classId==='mage'&&!town,town);this.audio=new Soundscape(this);this.audio.configure(c.state.settings);this.audio.setRegion(town?c.state.town:training?'sanctuary':d?.region||'ashwood',!!this.room?.chief);this.effects.onCoinPickup=()=>this.audio.playWorldCue('coin');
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
   const echoes=(content.regions[d.region] as {echoes?:Array<{x:number;text:string}>}|undefined)?.echoes;
   if(echoes?.length){
    const idx=d.rooms.findIndex(r=>r.key===this.roomKey)%echoes.length;
    const echo=echoes[Math.max(0,idx)];
    if(echo?.text&&!c.state.lore.includes(echo.text)){
     c.recordLoreEcho(echo.text);
     // Screen-space text stays above the fight through lens zoom and impact shake.
     runtime.toast(echo.text);
    }
   }
  }
  this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.release());
  runtime.bindCombat(this.sim);runtime.attachScene(this.sys.settings.key,key=>this.scene.start(key),{interact:()=>this.interact(),checkpoint:()=>this.checkpoint(),reset:()=>this.reset(),refresh:()=>this.refresh(),
   lightGuideRoute:stop=>this.lightGuideRoute(stop),
   bellLesson:()=>{
    const instrument=new Soundscape(this);
    return {ring:tone=>{instrument.configure(c.state.settings);instrument.ringBell(tone);},stop:()=>instrument.destroy()};
   }});runtime.setScreen('play');
 }
 protected townMarks(){
  const town=this.campaign.currentTown();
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
  if(town.id==='sanctuary'){
   const home=this.campaign.seventhLampHome(),rescued=!!this.campaign.state.flags.prologueRescued,keeper=town.peoplePositions.keeper;
   if(keeper){
    const x=keeper.x+114,y=keeper.y-114;
    for(let i=0;i<7;i++){
     const xx=x+i*18,on=i<6||home;
     const lamp=this.add.image(xx,y,'prop:vault-votive').setDisplaySize(15,25).setDepth(1080);
     if(!on)lamp.setTint(0x466075).setAlpha(.65);
     else if(this.campaign.state.settings.effects)makeGlow(xx,y+1,22,0xffb84d)?.setAlpha(.28).setDepth(1082);
    }
    const lampText=home?'七盏窗灯都亮了':rescued?'小禾已归 · 第七盏待寻':'第七盏窗灯未亮';
    this.add.text(x+54,y-24,lampText,{...textStyle,fontSize:'12px',color:home?'#ffd8a6':rescued?'#fde68a':'#becad3'})
      .setOrigin(.5,1).setDepth(1081);
    if(home||rescued){
     const xhKey=this.textures.exists('npc:xiaohe')?'npc:xiaohe':'npc:wanderer';
     const xx=keeper.x-66,xy=keeper.y+2;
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
  const town=this.campaign.currentTown(),visitor=this.marks.find(m=>m.stall&&m.interaction.id===stop);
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
   const label=this.add.text(x,inquiry?y+16:y-107,(target.optional&&!room.exitLabels?.[key]?'支路 · ':'')+doorName,
     {...textStyle,fontSize:'14px',align:'center',...(inquiry?{color:'#a2fff5'}:{})}).setOrigin(.5).setDepth(2100);
   const image=this.roomDoor(x,y,false);
   if(inquiry)image.setDisplaySize(68,78);
   const firstThreshold=new FirstRoomThreshold();
   this.marks.push({interaction:{kind:'door',id:key,name:doorName,x,y,open:false},image,label,firstThreshold,doorArt:true});
  }
  if(run.path.length>1){
   const key=run.path.at(-2)!,x=90,y=445;
   const label=this.add.text(x,y-107,'返回 · '+d.rooms.find(r=>r.key===key)?.name,{...textStyle,fontSize:'13px'}).setOrigin(.5).setDepth(2000);
   this.marks.push({interaction:{kind:'back',id:key,name:'返回上一房间',x,y,open:true},label,image:this.roomDoor(x,y,true),doorArt:true});
  }
  for(const obj of room.objects||[]){
   const prop=this.textures.exists('prop:'+obj.prop)?'prop:'+obj.prop:'prop:grace';const image=this.add.image(obj.x,obj.y,prop).setOrigin(.5,1);
   if(obj.prop==='vault-chest')image.setDisplaySize(94,72);
   else if(obj.prop==='cage')image.setDisplaySize(116,142);
   else image.setScale(85/image.height);
   if(obj.id.endsWith('-abyss'))image.setTint(0xffb668).setDisplaySize(90,112);
   image.setDepth(1000+obj.y);
   const label=this.add.text(obj.x,obj.y+22,obj.name,textStyle).setOrigin(.5).setDepth(2100);this.marks.push({interaction:{kind:'object',id:obj.id,name:obj.name,x:obj.x,y:obj.y},label,image,foreground:revealStoryForeground(room.sceneId,obj.id)});
  }
  if(room.escort){
   const isXiaohe=room.escort.body==='xiaohe'||room.escort.name==='小禾';
   const lamp=room.escort.body==='window-lamp';
   const key=lamp?'prop:vault-votive':isXiaohe&&this.textures.exists('npc:xiaohe')?'npc:xiaohe':'npc:wanderer';
   this.escort=this.add.image(run.escortX??room.escort.start,room.escort.y-(isXiaohe?5:0),key).setOrigin(.5,1);
   this.escort.setScale((lamp?68:isXiaohe?120:119)/this.escort.height).setDepth(1000+room.escort.y-(isXiaohe||lamp?2:0));
   this.escortLabel=this.add.text(this.escort.x,this.escort.y-(isXiaohe?154:137),room.escort.name,{...textStyle,fontSize:'13px',...(isXiaohe?{color:'#fde68a'}:{})}).setName('npc-label:escort').setOrigin(.5).setDepth(2100);
   if(isXiaohe&&(room.sceneId===PROLOGUE_SCENE_ID||room.sceneId==='d_rootcourt_hollow')){
    const bStyle={fontFamily:'"Noto Sans SC", "Microsoft YaHei", sans-serif',fontSize:'13px',color:'#fffbeb',backgroundColor:'#1a1216e8',padding:{x:9,y:5},stroke:'#090b12',strokeThickness:2};
    this.cageBubble=this.add.text(this.escort.x,this.escort.y-176,'',bStyle).setOrigin(.5,1).setDepth(2650).setVisible(false);
    if(room.sceneId===PROLOGUE_SCENE_ID){
     this.captorBubble=this.add.text(800,320,'',{...bStyle,color:'#fecaca',backgroundColor:'#2a0d12e8'}).setOrigin(.5,1).setDepth(2640).setVisible(false);
    }
   }
  }
  if(room.sceneId==='d_rootcourt_path'&&!this.campaign.state.clears.rootcourt&&!this.campaign.state.flags.prologueRescued&&!run.events.path_abduction_seen&&this.textures.exists('npc:xiaohe')){
   run.events.path_abduction_seen=true;
   const girl=this.add.image(820,446,'npc:xiaohe').setOrigin(.5,1).setDepth(1446);
   girl.setScale(106/girl.height);
   const bubble=this.add.text(820,320,'救命啊！他们往炭窑下门拖我去了——',{fontFamily:'"Noto Sans SC", "Microsoft YaHei", sans-serif',fontSize:'13px',color:'#fffbeb',backgroundColor:'#1a1216eb',padding:{x:8,y:4}}).setOrigin(.5,1).setDepth(2650);
   this.abductionVignette={girl,bubble,age:0};
  }
  for(const def of room.sceneId===PROLOGUE_SCENE_ID?[]:roomBreakables(run.id,room.key,width,!!room.chief)){
   if(run.events[def.id])continue;
   const shadow=this.add.ellipse(def.x,def.y+2,def.kind==='crate'?42:28,def.kind==='crate'?11:8,0x07060c,.42).setDepth(949+def.y);
   const tex=def.kind==='crate'&&this.textures.exists('prop:vault-chest')?'prop:vault-chest':this.textures.exists('prop:vault-votive')?'prop:vault-votive':null;
   let gfx:Phaser.GameObjects.GameObject;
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
   this.breakables.push({def,gfx,shadow});
  }
 }
 private roomDoor(x:number,y:number,back:boolean):Phaser.GameObjects.Image{
  return this.add.image(x,y,'prop:vault-portal-locked').setOrigin(.5,1).setDisplaySize(90,98)
    .setFlipX(back).setDepth(920+y).setName(back?'prop:exit-back':'prop:exit-forward');
 }
 update(_time:number,delta:number){
  if(!this.sim||runtime.hasTransferFailed(this.sys.settings.key))return;const begun=performance.now();
  // Campaign.setSettings replaces this object. A reference check avoids a
  // JSON serialization on every rendered frame without missing a real change.
  const settings=this.campaign.state.settings;if(settings!==this.appliedSettings){this.effects.configure(settings);this.audio.configure(settings);this.sim.setAutoExecute(!!settings.autoExecute);this.appliedSettings=settings;}
  if(runtime.paused){runtime.input?.pollGamepad();this.tickDebt=0;this.audio.update(0,true);return;}
  if(this.mode==='dungeon'&&this.campaign.state.route==='results'){
   runtime.input?.clear();const dt=Math.min(delta/1000,.05);this.settlementAge+=dt;const visual=this.sim.snapshot;this.syncActors(dt,this.settlementAge,visual);this.effects.sync(visual,0);runtime.interaction(null);
   if(this.settlementAge>=.78){runtime.setScreen('results');runtime.navigate('Results');}else runtime.publishFrame(performance.now());return;
  }
  const frameDt=Math.min(Math.max(delta/1000,0),.05);
  this.tickDebt=displayTickBudget(this.tickDebt,delta);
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
   const events=this.sim.drainEvents();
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
     if(t==='hit'||t==='parry'||(t==='action'&&(ph==='strike'||ph==='volley'||ph==='release'||ph==='finisher')))needSocket=true;
     if(needSocket&&urgentUi)break;
    }
    if(needSocket)this.syncActors(0,this.settlementAge,visual,events,1);
    this.effects.consume(events);this.cues?.consume(events);this.debug.consume(events);
    this.audio.consume(events,this.campaign.state.settings,visual.player);
    if(swinging&&this.breakables.length){
     const p=visual.player;
     {
      for(let i=this.breakables.length-1;i>=0;i--){
       const br=this.breakables[i];
       if(Math.hypot(p.x-br.def.x,(p.y-br.def.y)*1.5)<125&&this.campaign.breakRoomProp(br.def.id)){
        br.gfx.destroy();br.shadow?.destroy();this.breakables.splice(i,1);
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
    for(let i=0;i<events.length;i++){
     const event=events[i];
     if(event.type==='message'&&event.text&&event.kind!=='ritual-break'&&event.kind!=='poise-break'&&event.kind!=='stagger')runtime.toast(event.text);
     if(event.type==='phase'&&event.actorId){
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
      this.effects.showRelic(drop.x,drop.y,item.rarity,gearName(item));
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
  const focus=visual.player.action?.kind==='hold-release'&&!this.campaign.state.settings.reducedShake?(visual.player.charge??0):0;
  this.chargeZoom+=(focus*.06-this.chargeZoom)*(1-Math.exp(-frameDt*(focus?12:25)));
  camera.setZoom(shot.zoom*this.impactOffset.zoom*(1+this.chargeZoom)).setScroll(shot.x+this.impactOffset.x,shot.y+this.impactOffset.y);
  this.back.sync(shot.x,this.impactOffset.x,this.impactOffset.y,shot.y);
  if(this.escort&&this.room?.escort&&!this.prologueRescuedLocal){this.escort.x=this.campaign.state.run?.escortX??this.room.escort.start;this.escortLabel?.setX(this.escort.x);this.escort.setTint(this.campaign.state.run?.events.escorted?0xc6e5d3:0xffffff);}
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
  this.homecoming?.update(this.campaign.state,this.age,p.x);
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
    visible=!this.campaign.state.run?.events[i.id];
    if(i.id.endsWith('-abyss')){
      const ready=visible&&this.campaign.roomClear();
      const nextText=!visible?'余火已散':ready?'E · 唤醒双煞 / 必出史诗+':'清房后点燃余火柱';
      const nextCol=ready?'#ffdb87':'#bfa787';
      if(mark.label.visible!==visible)mark.label.setVisible(visible);
      if(mark.label.text!==nextText){mark.label.setText(nextText);mark.label.setColor(nextCol);}
      if(mark.image&&mark.image.visible!==visible)mark.image.setVisible(visible);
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
    const nextAlpha=openedChest?1:goal;
    if(mark.foreground)this.revealBehind(mark.image,goal,dt,isVestryThreatDesk(this.room?.sceneId,i.id));
    else if(mark.image.alpha!==nextAlpha)mark.image.setAlpha(nextAlpha);
   }
   const nextLabelAlpha=visible?1:.38;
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
      mark.aura=this.add.image(i.x,i.y+4,'vfx:soft-ring').setDepth((mark.image.depth||1000)-2).setBlendMode(Phaser.BlendModes.ADD).setTint(inquiry?0x67e8f9:0xfde047);
     }
     if(mark.aura){
      const pulse=.5+.5*Math.sin(this.age*4.8);
      mark.aura.setVisible(true).setDisplaySize(132+pulse*26,46+pulse*10).setAlpha((this.campaign.state.settings.reducedFlash?.38:.62)+pulse*.26);
     }
    }else if(mark.aura?.visible)mark.aura.setVisible(false);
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
     mark.line=post?.line;
     const badgeGlyph=post?.badge??(call?'✦':qState==='ready'?'✓':qState==='available'?'!':available?'✦':letter?'信':namesReady?'◆':'');
     const badgeColor=post?.color??(qState==='ready'?'#4ade80':qState==='available'?'#fde047':'#67e8f9');
     const nameColor=post?.color??(crew||available?'#ffdf95':namesReady?'#67e8f9':i.id==='xiaohe'?'#fde68a':textStyle.color);
     if(mark.label.text!==i.name)mark.label.setText(i.name);
     if(mark.label.style.color!==nameColor)mark.label.setColor(nameColor);
     if(badgeGlyph){
      if(!mark.questBadge){
       mark.questBadge=this.add.text(i.x,i.y-150,badgeGlyph,{fontFamily:'Ashen,"Noto Sans SC",sans-serif',fontSize:'22px',fontStyle:'bold',color:badgeColor,stroke:'#090d14',strokeThickness:6}).setOrigin(.5,1).setDepth(2150);
      }else{
       if(mark.questBadge.text!==badgeGlyph)mark.questBadge.setText(badgeGlyph);
       mark.questBadge.setColor(badgeColor).setVisible(true);
      }
     }else if(mark.questBadge?.visible)mark.questBadge.setVisible(false);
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
   }
   if(i.kind==='door'&&i.open&&!i.entryRequiresUse&&this.age>DOOR_SETTLE_SECONDS&&dist<43&&p.z<7&&!p.dead){this.enterDoor(i);return;}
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
  if(i.kind==='npc'||i.kind==='board'||i.kind==='inn'){runtime.openPanel('dialogue',i.id);}
  else if(i.kind==='gate')runtime.openMap();
  else if(i.kind==='door'||i.kind==='back'){if(i.open)this.enterDoor(i);else runtime.toast('先清理敌人并完成房间目标，门才会亮起。');}
  else if(i.kind==='object'){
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
   if(this.campaign.inspectObject(i.id,this.sim.player)){
    if(i.id.endsWith('-abyss')){this.sim.reinforce(this.campaign.spawns());this.effects.burstAbyssPillar(i.x,i.y);this.audio.playWorldCue('abyss-wake');}
    else if(i.id==='seventh_lamp_rescue'){this.effects.burstCageBreak(i.x,i.y);this.audio.playWorldCue('cage-break');this.sim.player.hp=Math.min(this.sim.player.maxHp,this.sim.player.hp+Math.round(this.sim.player.maxHp*.35));}
    runtime.toast(this.room?.objects?.find(o=>o.id===i.id)?.message||'已经记下。');this.updateMarks();
   }else runtime.toast('先确保附近没有敌人。');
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
 protected release(){this.homecoming=undefined;this.speech?.clear();this.speech=undefined;for(const b of this.breakables){b.gfx.destroy();b.shadow?.destroy();}this.breakables=[];for(const pk of this.pickups){pk.gfx.destroy();pk.halo?.destroy();}this.pickups=[];this.cues?.destroy();this.cues=undefined;this.fieldMarks?.destroy();this.fieldMarks=undefined;this.checkpoint();for(const a of this.actors.values())a.destroy();this.actors.clear();this.visibleActors.clear();this.prevPos.clear();this.effects?.destroy();this.debug?.destroy();this.audio?.destroy();this.back?.destroy();releaseRoomPaintings(this);this.sim?.dispose();if(runtime.combat===this.sim)runtime.bindCombat(null);this.lampRoute?.trail.destroy();this.lampRoute=undefined;for(const m of this.marks){m.aura?.destroy();m.questBadge?.destroy();m.glow?.destroy();}this.marks=[];this.cageBubble?.destroy();this.cageBubble=undefined;this.captorBubble?.destroy();this.captorBubble=undefined;this.cageAura?.destroy();this.cageAura=undefined;if(this.abductionVignette){this.abductionVignette.girl.destroy();this.abductionVignette.bubble.destroy();this.abductionVignette=undefined;}this.escort=undefined;this.escortLabel=undefined;this.lightTrace=undefined;this.lightTracePlate=undefined;}
}
export class Town extends ExpeditionScene{constructor(){super('Town','town');}}
export class Dungeon extends ExpeditionScene{constructor(){super('Dungeon','dungeon');}}
export class Training extends ExpeditionScene{constructor(){super('Training','training');}}
