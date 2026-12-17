import {FieldMarks} from './pressureMarks';
import {ExpeditionLens} from '../rendering/expeditionLens';
import Phaser from 'phaser';
import {displayTickBudget} from '../rendering/framePacing';
import {chosenBoons} from '../../data/vaultBoons';
import {delveSceneSeed} from '../../data/delves';
import {districtDesk,districtHostArt} from '../../data/districtDesks';
import {IVRA_ART,lampDestination} from '../../domain/lamplighter';
import {chalkRoute} from './chalkRoute';
import {townNameplate} from './townLabels';
import {FirstRoomThreshold} from './firstRoomThreshold';
import {LightChainPractice,lightChainSpawns} from './lightChainPractice';
import {runtime,type Interaction} from '../Runtime';
import {isSwordTrimPage} from '../animation/swordTrim';
import {isOptionalRoomPainting} from '../animation/load';
import {CombatSystem} from '../combat';
import {executionTarget} from '../combat/execution';
import {CombatCues} from '../vfx/CombatCues';
import {ActorView,Backdrop,preloadTitleVisuals,preloadCombatActors,releaseActorTextures,releaseRoomPaintings,registerClips} from '../animation';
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
import {TownSpeech} from './townSpeech';
import {xiaoheReply} from '../../domain/residentVoice';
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
  const progress=(value:number)=>runtime.setLoading(value);
  const timeout=window.setTimeout(()=>fail('启动资源长时间未响应，请检查网络后重新读取。'),20000);
  const detach=()=>{
   window.clearTimeout(timeout);
   loader.off('progress',progress);loader.off('loaderror',resourceFailed);loader.off('addfile',beforeDecode);
   loader.off('complete',detach);this.events.off('shutdown',detach);
  };
  loader.on('progress',progress);loader.on('loaderror',resourceFailed);loader.on('addfile',beforeDecode);
  loader.once('complete',detach);this.events.once('shutdown',detach);
  preloadTitleVisuals(this);
 }
 create(){if(this.bootFailed)return;registerClips(this);runtime.setLoading(1);this.scene.start('Title');}
}
export class Title extends Phaser.Scene{
 private back?:Backdrop;
 constructor(){super('Title');}
 create(){releaseActorTextures(this);this.back=new Backdrop(this,'sanctuary',1280);this.add.rectangle(0,0,1280,720,0x08111a,.32).setOrigin(0);runtime.bindCombat(null);runtime.attachScene('Title',key=>this.scene.start(key));runtime.setScreen('title');this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.back?.destroy());}
}
export class WorldMapScene extends Phaser.Scene{
 constructor(){super('WorldMap');}
 create(){releaseActorTextures(this);this.cameras.main.setBackgroundColor('#09111b');runtime.bindCombat(null);runtime.attachScene('WorldMap',key=>this.scene.start(key));runtime.setScreen('map');}
}
export class Results extends Phaser.Scene{
 constructor(){super('Results');}
 create(){releaseActorTextures(this);this.cameras.main.setBackgroundColor('#09111b');runtime.bindCombat(null);runtime.attachScene('Results',key=>this.scene.start(key));runtime.setScreen('results');}
}
interface Mark {interaction:Interaction;image?:Phaser.GameObjects.Image;baseScaleY?:number;titleRevision?:number;ring?:Phaser.GameObjects.Ellipse;lantern?:Phaser.GameObjects.Graphics;label:Phaser.GameObjects.Text;foreground?:boolean;doorArt?:boolean;firstThreshold?:FirstRoomThreshold}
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
 private actorClass='';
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
  const progress=(value:number)=>runtime.transferProgress(scene,value);
  const detach=()=>{
   loader.off('progress',progress);loader.off('loaderror',report);loader.off('addfile',beforeDecode);
   loader.off('complete',detach);this.events.off('shutdown',detach);
  };
  loader.on('progress',progress);loader.on('loaderror',report);loader.on('addfile',beforeDecode);
  loader.once('complete',detach);this.events.once('shutdown',detach);
  if(this.mode==='town'&&!this.textures.exists('npc:ivra'))this.load.image('npc:ivra',IVRA_ART);
  if(this.mode==='town')for(const id of campaign.currentTown().people){
   const desk=districtDesk(campaign.state.town,id),lead=districtHostArt(id),texture=desk?.texture??lead?.texture,path=desk?.portrait??lead?.path;
   if(texture&&path&&!this.textures.exists(texture))this.load.image(texture,path);
  }
  this.actorClass=campaign.state.profession??campaign.state.classId;
  const enemies=this.mode==='training'?practiceSpawns():this.mode==='dungeon'?campaign.spawns():[];
  preloadCombatActors(this,campaign.state.classId,[...enemies,...(this.mode==='dungeon'?campaign.pillarSpawns():[])].map(spawn=>spawn.definition),
    this.mode==='dungeon'?campaign.currentRoom()?.sceneId:undefined,campaign.state.profession);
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
  this.lightTrace=undefined;this.lightTracePlate=undefined;
  const town=this.mode==='town',training=this.mode==='training',d=c.currentDungeon(),width=town?c.currentTown().width:training?1520:this.room?.width||1280;
  const battle=this.mode==='dungeon'?c.roomBattle():undefined;
  const enemies=training?practiceSpawns():battle?.enemies??[];
  const checkpoint=this.mode==='dungeon'?c.checkpoint():null;
  const delve=this.mode==='dungeon'?run?.delve:undefined;
  const seed=delve?delveSceneSeed(delve,run!.room):c.state.runCounter+17;
  const roomTactic=this.mode==='dungeon'?c.currentRoomTactic():undefined;
  this.speech=town?new TownSpeech():undefined;
  this.fieldMarks=town?undefined:new FieldMarks(this);
  this.cues=town?undefined:new CombatCues(this);
  this.sim=new CombatSystem({roomTactic,autoExecute:c.state.settings.autoExecute,player:c.getLoadout(training),boons:chosenBoons(run),enemies,width,difficulty:this.mode==='dungeon'?(run?.difficulty??c.state.difficulty):c.state.difficulty,spawn:town?c.state.townPosition:{x:176,y:445},training,
   waves:this.room?.waves,seed,wavePacks:battle?.wavePacks,announceOpeningPack:battle?.announceOpeningPack});
  if(checkpoint)this.sim.restore(checkpoint);
  this.back=new Backdrop(this,town?c.currentTown().art:training?'sanctuary':d?.region||'ashwood',width,town?c.state.town:undefined,this.room?.sceneId,this.room?.panorama);
  this.effects=new CombatEffects(this,c.state.settings,c.state.classId==='mage');this.audio=new Soundscape(this);this.audio.setRegion(town?c.state.town:training?'sanctuary':d?.region||'ashwood',!!this.room?.chief);
  this.debug=new CollisionDebug(this);
  const shot=this.framing.sample(width,this.sim.player,this.sim.enemies,0);
  this.impactOffset={x:0,y:0,zoom:1};this.cameras.main.setBounds(0,0,width,720).setZoom(shot.zoom).setScroll(shot.x,shot.y);
  this.back.sync(shot.x,0,0,shot.y);
  if(town){this.townMarks();for(const mark of this.marks)if(mark.image)this.back.groundResident(mark.image.x,mark.image.y,mark.image.displayWidth);}else if(!training)this.roomMarks();
  else if(runtime.practiceLightChain){
   this.lightTrace=new LightChainPractice();
   this.lightTracePlate=this.add.text(760,205,this.lightTrace.text(),{...textStyle,fontSize:'18px',align:'center',lineSpacing:5})
    .setOrigin(.5,0).setName('training:light-chain');
  }else this.add.text(610,142,'N 试招换技　·　U I O P 施放　·　T 复位　·　Esc 连段练习',
    {...textStyle,fontSize:'17px'}).setOrigin(.5).setScrollFactor(0);
  this.registry.set('ash:inCombat',!town&&enemies.length>0);
  this.syncActors(0);this.updateMarks();
  if(this.room?.chief){
   const boss=delve?enemies.find(s=>s.chief)?.definition as typeof content.bosses[string]|undefined:content.bosses[d?.boss||''];
   if(boss){
    const banter=BOSS_BANTER[boss.id];
    runtime.toast(boss.name+'：'+(banter?.intro||boss.tell||boss.intro||'看清起势，找到破绽。'));
   }
  }else if(this.mode==='dungeon'&&d&&!delve){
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
  if(town.id==='sanctuary'){
   const home=this.campaign.seventhLampHome(),keeper=town.peoplePositions.keeper;
   if(keeper){
    const x=keeper.x+52,y=keeper.y-113;
    for(let i=0;i<7;i++){
     const xx=x+i*18,on=i<6||home;
     const lamp=this.add.image(xx,y,'prop:vault-votive').setDisplaySize(15,25).setDepth(1080);
     if(!on)lamp.setTint(0x466075).setAlpha(.65);
    }
    this.add.text(x+54,y-24,home?'七盏窗灯都亮了':'第七盏窗灯未亮',{...textStyle,fontSize:'12px',color:home?'#ffd8a6':'#becad3'})
      .setOrigin(.5,1).setDepth(1081);
    if(home){
     const xh=this.add.image(keeper.x-62,keeper.y+2,'npc:wanderer').setOrigin(.5,1).setName('npc-body:xiaohe');
     xh.setScale(98/xh.height).setDepth(1000+keeper.y+2);
     const xl=this.add.text(keeper.x-62,keeper.y-106,'小禾 · 窗灯守望',{...textStyle,fontSize:'13px',color:'#fde68a'}).setOrigin(.5,0).setDepth(2000);
     this.marks.push({interaction:{kind:'npc',id:'xiaohe',name:'小禾',x:keeper.x-62,y:keeper.y+2},image:xh,baseScaleY:xh.scaleY,label:xl});
    }
    if(this.campaign.state.ending){
     const tint=this.campaign.state.ending==='rekindle'?0xf59e0b:0x60a5fa;
     this.add.rectangle(0,0,town.width,720,tint,.08).setOrigin(0).setDepth(3200);
    }
   }
  }
  const bodies:Record<string,string>={scribe:'keeper',pilot:'wanderer',standard:'knight'};
  for(const id of town.people){const pos=town.peoplePositions[id],npc=content.npcs[id],desk=districtDesk(town.id,id),host=districtHostArt(id),body=bodies[id]||id;
   const key=desk?.texture??host?.texture??'npc:'+body,name=desk?.name??npc.name,height=desk?.height??126;
   const image=this.add.image(pos.x,pos.y,key).setOrigin(.5,1).setName('npc-body:'+id);image.setScale(height/image.height).setDepth(1000+pos.y);
   const label=this.add.text(pos.x,pos.y-height-8,name,{...textStyle,fontSize:'14px'}).setName('npc-label:'+id).setOrigin(.5,0).setDepth(2000);
   const ring=this.add.ellipse(pos.x,pos.y+2,46,11,0xd3bd81,.12).setDepth(900+pos.y);
   // The flame belongs to the two amber windowpanes of this particular prop,
   // not a screen glow. Dark feet stay planted and the rest of the cast is untouched.
   const lantern=id==='ivra'?this.add.graphics().setName('ivra:lantern-flame')
    .setPosition(pos.x-image.displayWidth*.35,pos.y-image.displayHeight*.37)
    .fillStyle(0xfdb54d,.15).fillCircle(0,0,8).fillStyle(0xffbc50,.22).fillCircle(0,0,5)
    .fillStyle(0xffe29c,.7).fillEllipse(0,0,3,5).setDepth(image.depth+1):undefined;
   this.marks.push({interaction:{kind:'npc',id,name,...pos},image,baseScaleY:image.scaleY,label,ring,lantern});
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
  const town=this.campaign.currentTown(),end=lampDestination(town,stop);
  if(!town.people.includes('ivra')||!end)return false;
  const player=this.sim.player;
  this.lampRoute?.trail.destroy();
  this.lampRoute={stop,trail:chalkRoute(this,{x:player.x,y:player.y},end,stop)};
  return true;
 }
 protected roomMarks(){
  const room=this.room!,run=this.campaign.state.run!,d=this.campaign.currentDungeon()!,width=this.sim.width;
  for(const [i,key] of room.exits.entries()){
   const target=d.rooms.find(v=>v.key===key)!,x=width-103,y=room.exitHeights?.[key]??(room.exits.length===1?449:i===0?381:519);
   const doorName=room.exitLabels?.[key]??target.name;
   // Keep the lower sign clear of the threshold of the upper doorway.
   const inquiry=key===SURVEY_ROOMS[0];
   const label=this.add.text(x,inquiry?y+16:y-107,(target.optional&&!room.exitLabels?.[key]?'支路 · ':'')+doorName,
     {...textStyle,fontSize:'14px',align:'center',...(inquiry?{color:'#a2fff5'}:{})}).setOrigin(.5).setDepth(2100);
   const image=this.roomDoor(x,y,false);
   if(inquiry)image.setDisplaySize(68,78);
   const firstThreshold=room.sceneId==='d_rootcourt_path'&&key==='kiln'?new FirstRoomThreshold():undefined;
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
   else image.setScale(85/image.height);
   if(obj.id.endsWith('-abyss'))image.setTint(0xffb668).setDisplaySize(90,112);
   image.setDepth(1000+obj.y);
   const label=this.add.text(obj.x,obj.y+22,obj.name,textStyle).setOrigin(.5).setDepth(2100);this.marks.push({interaction:{kind:'object',id:obj.id,name:obj.name,x:obj.x,y:obj.y},label,image,foreground:revealStoryForeground(room.sceneId,obj.id)});
  }
  if(room.escort){this.escort=this.add.image(run.escortX??room.escort.start,room.escort.y,'npc:wanderer').setOrigin(.5,1);this.escort.setScale(119/this.escort.height).setDepth(1000+room.escort.y);this.escortLabel=this.add.text(this.escort.x,this.escort.y-137,room.escort.name,{...textStyle,fontSize:'13px'}).setName('npc-label:escort').setOrigin(.5).setDepth(2100);}
  for(const def of roomBreakables(run.id,room.key,width,!!room.chief)){
   if(run.events[def.id])continue;
   const shadow=this.add.ellipse(def.x,def.y+2,44,13,0x07060c,.68).setDepth(949+def.y);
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
  let presentation:CombatSnapshot|undefined;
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
   if(events.length){
    // Only refresh hand/tip sockets mid-loop when an event actually needs live weapon/hit coordinates.
    let needSocket=false;
    for(let i=0;i<events.length;i++){
     const t=events[i].type,ph=events[i].phase;
     if(t==='hit'||t==='parry'||(t==='action'&&(ph==='strike'||ph==='volley'||ph==='release'||ph==='finisher'))){needSocket=true;break;}
    }
    if(needSocket)this.syncActors(0,this.settlementAge,visual,events,1);
    this.effects.consume(events);this.cues?.consume(events);this.debug.consume(events);
    this.audio.consume(events,this.campaign.state.settings,visual.player);
    if(this.mode==='dungeon'&&this.breakables.length){
     const p=visual.player;
     const swinging=events.some(e=>e.actorId===p.uid&&(e.type==='hit'||(e.type==='action'&&(e.phase==='strike'||e.phase==='release'||e.phase==='finisher'))));
     if(swinging){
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
  if(this.escort&&this.room?.escort){this.escort.x=this.campaign.state.run?.escortX??this.room.escort.start;this.escortLabel?.setX(this.escort.x);this.escort.setTint(this.campaign.state.run?.events.escorted?0xc6e5d3:0xffffff);}
  this.updateMarks(Math.min(delta/1000,.05));
  if(this.sinceSave>4){this.checkpoint();this.sinceSave=0;}
  runtime.publishFrame(performance.now());runtime.metric(this.game.loop.rawDelta,performance.now()-begun,this.children.length);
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
  if(this.escort&&revealCaptive(this.room?.sceneId))this.revealBehind(this.escort,1,dt);
  for(const mark of this.marks){
   const i=mark.interaction;let visible=true;
   if(i.kind==='door')i.open=this.campaign.doorOpen(i.id);
   let openedDesk=false;
   if(i.kind==='object'){
    visible=!this.campaign.state.run?.events[i.id];
    if(i.id.endsWith('-abyss')){
      const ready=visible&&this.campaign.roomClear();
      mark.label.setVisible(visible);
      mark.label.setText(!visible?'余火已散':ready?'E · 唤醒双煞 / 必出史诗+':'清房后点燃余火柱');
      mark.label.setColor(ready?'#ffdb87':'#bfa787');
      mark.image?.setVisible(visible);
    }
    if(i.id==='bell_roll_note'){
     mark.label.setText(visible?i.name:'原页已取');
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
    if(mark.foreground)this.revealBehind(mark.image,goal,dt,isVestryThreatDesk(this.room?.sceneId,i.id));
    else mark.image.setAlpha(openedChest?1:goal);
   }
   mark.label.setAlpha(visible?1:.38);
   // Use the same ellipse for an object prompt and its Campaign interaction.
   const dist=Math.hypot(p.x-i.x,(p.y-i.y)*(i.kind==='object'?1.5:1.32));
   if(mark.firstThreshold)i.entryRequiresUse=mark.firstThreshold.sample(!!i.open,dist<43)||undefined;
   if(visible&&dist<distance&&(i.kind!=='object'||dist<=115)){nearest=i;distance=dist;speaker=i.kind==='npc'?mark:undefined;}
   if(mark.doorArt&&mark.image){
    const inquiry=i.kind==='door'&&i.id===SURVEY_ROOMS[0];
    const paint=!i.open?'prop:vault-portal-locked':inquiry?'prop:survey-arch':'prop:vault-portal-open';
    if(mark.image.texture.key!==paint)mark.image.setTexture(paint).setDisplaySize(inquiry?68:90,inquiry?78:98);
   }
   if(mark.ring)mark.ring.setAlpha(dist<110?.8:.2);
   if(i.kind==='npc'){
    if(mark.titleRevision!==this.campaign.state.revision){
     mark.titleRevision=this.campaign.state.revision;
     const q=Object.values(content.quests).find(q=>q.host===i.id&&q.town===this.townId&&['available','ready'].includes(this.campaign.missionStatus(q.id)));
     const namesReady=i.id==='wanderer'&&!this.campaign.state.claims.names&&!!content.npcs.wanderer?.sideQuest?.requires.every(v=>this.campaign.state.defeated.includes(v));
     const title=(q?(this.campaign.missionStatus(q.id)==='ready'?'✓ ':'! '):namesReady?'◆ ':'')+i.name;
     if(mark.label.text!==title){mark.label.setText(title);mark.label.setColor(namesReady?'#67e8f9':textStyle.color);}
    }
    if(mark.image&&mark.baseScaleY){
     mark.image.setScale(mark.image.scaleX,mark.baseScaleY*(1+.014*Math.sin(this.age*2.2+i.x*.02)));
     if(Math.abs(i.x-p.x)>18)mark.image.setFlipX(p.x<i.x);
    }
   }
   if(mark.lantern&&mark.image){
    mark.lantern.setPosition(i.x+(mark.image.flipX?1:-1)*mark.image.displayWidth*.35,i.y-mark.image.displayHeight*.37);
    const settings=this.campaign.state.settings,warm=Math.max(0,1-dist/155);
    mark.lantern.setAlpha(!settings.effects?0:(.40+warm*.35)*(settings.reducedFlash?1:.92+.08*Math.sin(this.age*2.4)));
   }
   if(this.mode==='town'&&(i.kind==='npc'||i.kind==='board'||i.kind==='inn'||i.kind==='gate')){
    const place=townNameplate(i,mark.image?.displayHeight||126,mark.label.width,mark.label.height,p);
    mark.label.setPosition(place.x,place.y);
   }
   if(i.kind==='door'&&i.open&&!i.entryRequiresUse&&this.age>.28&&dist<43&&p.z<7&&!p.dead){this.enterDoor(i);return;}
  }
  for(let i=this.pickups.length-1;i>=0;i--){
   const pk=this.pickups[i];pk.age+=dt;
   pk.gfx.setY(pk.y+Math.sin(pk.age*5.5)*4);
   if(Math.hypot(p.x-pk.x,(p.y-pk.y)*1.4)<76&&!p.dead){
    this.sim.grantPickup(pk.reward);
    pk.gfx.destroy();pk.halo?.destroy();this.pickups.splice(i,1);
   }
  }
  this.speech?.update(this,this.campaign,speaker,this.age);
  runtime.interaction(nearest);
 }
 protected enterDoor(i:Interaction){if(this.changed||runtime.transitioning)return;const cp=this.sim.checkpoint();if(this.campaign.enterRoom(i.id,cp,i.kind==='back')){this.changed=true;runtime.navigate('Dungeon',true);}}
 interact(){
  if(runtime.paused||executionTarget(this.sim.player,this.sim.enemies))return;const i=runtime.getSnapshot().interaction;if(!i)return;
  if(this.lampRoute?.stop===i.id){this.lampRoute.trail.destroy();this.lampRoute=undefined;}
  if(i.kind==='npc'||i.kind==='board'||i.kind==='inn'){if(i.id==='xiaohe'){const line=xiaoheReply(this.campaign);if(line)runtime.toast('小禾：“'+line+'”');return;}runtime.openPanel('dialogue',i.id);}
  else if(i.kind==='gate')runtime.openMap();
  else if(i.kind==='door'||i.kind==='back'){if(i.open)this.enterDoor(i);else runtime.toast('先清理敌人并完成房间目标，门才会亮起。');}
  else if(i.kind==='object'){if(this.campaign.inspectObject(i.id,this.sim.player)){
    if(i.id.endsWith('-abyss'))this.sim.reinforce(this.campaign.spawns());
    runtime.toast(this.room?.objects?.find(o=>o.id===i.id)?.message||'已经记下。');this.updateMarks();}else runtime.toast('先确保附近没有敌人。');}
 }
 checkpoint(){
  if(this.campaign!==runtime.campaign||this.mode==='training'||!this.sim)return;
  if(this.mode==='town'&&this.campaign.state.route==='town'&&this.campaign.state.town===this.townId){const p=this.sim.player;this.campaign.setTownPosition(p.x,p.y,true);}
  else if(this.mode==='dungeon'&&this.campaign.state.route==='dungeon'&&this.campaign.state.run?.id===this.runId&&this.campaign.state.run?.room===this.roomKey)this.campaign.saveCheckpoint(this.sim.checkpoint());
 }
 reset(){if(this.mode==='training')runtime.navigate('Training');}
 refresh(){
  if(this.actorClass!==(this.campaign.state.profession??this.campaign.state.classId)){runtime.navigate(this.sys.settings.key);return;}
  this.sim.setAutoExecute(!!this.campaign.state.settings.autoExecute);this.effects?.configure(this.campaign.state.settings);this.audio?.configure(this.campaign.state.settings);this.updateMarks();
 }
 protected release(){this.speech?.clear();this.speech=undefined;for(const b of this.breakables){b.gfx.destroy();b.shadow?.destroy();}this.breakables=[];for(const pk of this.pickups){pk.gfx.destroy();pk.halo?.destroy();}this.pickups=[];this.cues?.destroy();this.cues=undefined;this.fieldMarks?.destroy();this.fieldMarks=undefined;this.checkpoint();for(const a of this.actors.values())a.destroy();this.actors.clear();this.visibleActors.clear();this.prevPos.clear();this.effects?.destroy();this.debug?.destroy();this.audio?.destroy();this.back?.destroy();releaseRoomPaintings(this);this.sim?.dispose();if(runtime.combat===this.sim)runtime.bindCombat(null);this.lampRoute?.trail.destroy();this.lampRoute=undefined;this.marks=[];this.escort=undefined;this.escortLabel=undefined;this.lightTrace=undefined;this.lightTracePlate=undefined;}
}
export class Town extends ExpeditionScene{constructor(){super('Town','town');}}
export class Dungeon extends ExpeditionScene{constructor(){super('Dungeon','dungeon');}}
export class Training extends ExpeditionScene{constructor(){super('Training','training');}}
