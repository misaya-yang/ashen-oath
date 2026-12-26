import {shortRitualCue} from '../shared/battlePrompts';
import {returnees,returnee,requestState} from '../data/returnees';
import {frontier} from '../data/frontiers';
import {crossing} from '../data/crossings';
import {huntOutcome} from '../domain/crossingHunt';
import {readQuarryBreak} from '../domain/quarry';
import {findLesson,lessonsFor} from '../data/learnable';
import type {Hunt} from '../data/hunts';
import type {RewardChime} from './audio/MenuChimes';
import {PROLOGUE_DUNGEON_ID,PROLOGUE_RESCUE_DIALOGUE} from '../data/prologue';
import {RIVER_STOPS,riverRecord,nextRiverRescue} from '../domain/riverWatch';
import {heartVisit,lampTravelTown,questVisit,residentPoint,resultVisit,type TownVisit} from '../domain/townVisit';
import {newWeaveMilestones} from '../data/artWeaveRules';
import type {BellTone} from '../data/bellScore';
import {skillUnlockProfile} from '../domain/skillUnlock';
import {migrateSkillSlots} from '../domain/skillSlots';
import {prepareTrainingBook} from '../domain/trainingBook';
import {browserStorage,stageSave,unchangedStorage,vaultStorage} from '../save/storage';
import {heroStorage,newHeroStorage,readHero,rememberHero,type HeroSlot} from '../save/heroSlots';
import { Campaign,VAULT_IMPORT_RECEIPT } from '../domain/Campaign';
import {PROFESSIONS,type ProfessionId} from '../data/professions';
import type {DelveMode} from '../data/delves';
import type {StoryItinerary} from '../data/expeditionSurvey';
import {gearName} from '../domain/gear';
import {parseSaveJson} from '../save/backup';
import { content } from '../data/content';
import type { ChapterTitleCardDef, CoreTownNpcId, StoryChoice, StoryScene } from '../data/v7NarrativeCore';
import type { CampaignState } from '../domain/types';
import type { ClassId, CombatEvent, CombatPort, CombatSnapshot, Difficulty } from '../shared/types';
import { InputController, type UiCommand, BINDINGS, skillControls, keyboardLabel } from './combat/bindings';

export type PanelKind = 'pause'|'skills'|'inventory'|'gear'|'dialogue'|'journal'|'shop'|'help'|'lore'|'ending'|'route'|'classes'|'confirm-new';
export interface Panel {id:number;kind:PanelKind;subject?:string}
export interface Interaction {kind:'npc'|'board'|'inn'|'gate'|'object'|'door'|'back';id:string;name:string;x:number;y:number;open?:boolean;entryRequiresUse?:true}
export type ImprintCue={id:'pursuit'|'counter';until:number};
export interface SceneTransfer {scene:string;label:string;progress:number;region?:string;room?:string;error?:string}
export interface UiState {
 revision:number;screen:'loading'|'title'|'play'|'map'|'results';campaign:CampaignState|null;mapFocus?:string;
 combat:CombatSnapshot|null;panels:Panel[];interaction:Interaction|null;training:boolean;prologueStep?:number;
 storyStage?:{scene:StoryScene;step:number};chapterCard?:ChapterTitleCardDef;
 lastRitualHint?:string;transfer?:SceneTransfer;imprintCue:ImprintCue|null;wardAbsorbUntil:number;mirrorSpentUntil?:number;mirrorSpentBranch?:'needle'|'fence';groundLesson?:CombatSnapshot['groundLesson'];loading:number;focused:boolean;message:string|null;toast:string|null;scene:string;hasSave:boolean;
}
export interface SceneBridge {interact():void;checkpoint():void;reset?():void;refresh?():void;
 lightGuideRoute?(stop:string):boolean;
 bellLesson?():{ring(tone:BellTone):void;stop():void}
}
export class PauseReasons {
 private reasons=new Map<string,number>();
 add(reason:string){this.reasons.set(reason,(this.reasons.get(reason)||0)+1);}
 remove(reason:string){const n=this.reasons.get(reason)||0;if(n<=1)this.reasons.delete(reason);else this.reasons.set(reason,n-1);}
 clear(){this.reasons.clear();}
 get paused(){return this.reasons.size>0;}
 get keys(){return [...this.reasons.keys()];}
}
class Runtime {
 campaign:Campaign|null=null;
 input:InputController|null=null;
 combat:CombatPort|null=null;
 readonly pause=new PauseReasons();
 sceneBridge:SceneBridge|null=null;
 resultChime?:(kind:RewardChime)=>void;
 sceneName='Boot';training=false;practiceDrill=false;practiceLightChain=false;transitioning=false;isVaultSession=false;
 private equippedPractice=false;
 get openStudy(){return this.training&&!this.equippedPractice;}
 private returnCampaign:Campaign|null=null;
 private guideToGuest?:string;
 private pendingVisit?:{campaign:Campaign;visit:TownVisit};
 private pendingTitleSave?:{scene:string;commit:()=>void};
 private transferTimer?:ReturnType<typeof setTimeout>;
 private practiceReturnPanel:{campaign:Campaign;skillId:string}|null=null;
 private storyOnComplete?:()=>void;
 private unsubscribeCampaign:(()=>void)|null=null;
 private crossingRoom=false;
 private navigation:((key:string)=>void)|null=null;
 private listeners=new Set<()=>void>();
 private serial=0;private panelSerial=0;private publishTime=0;private timingCursor=0;private toastTimer:ReturnType<typeof setTimeout>|null=null;
 private view:UiState={revision:0,screen:'loading',campaign:null,combat:null,panels:[],interaction:null,training:false,imprintCue:null,wardAbsorbUntil:0,loading:0,focused:true,message:null,toast:null,scene:'Boot',hasSave:false};
 readonly timings:{frame:number[];update:number[];objects:number;peakObjects:number;transitions:number}={frame:[],update:[],objects:0,peakObjects:0,transitions:0};
 readonly combatLog:CombatEvent[]=[];
 initialize(){if(this.input)return;this.input=new InputController(window,this.command,()=>this.combat?.clearInput?.(),()=>this.combat?.snapshot.player.action?.id==='sword_charge');this.configureDirections();window.addEventListener('blur',this.onBlur);window.addEventListener('focus',this.onFocus);document.addEventListener('visibilitychange',this.onVisibility);this.view.hasSave=Campaign.hasSave();}
 dispose(){this.resetTransfer();this.resultChime=undefined;this.input?.dispose();this.input=null;window.removeEventListener('blur',this.onBlur);window.removeEventListener('focus',this.onFocus);document.removeEventListener('visibilitychange',this.onVisibility);this.unsubscribeCampaign?.();if(this.toastTimer)clearTimeout(this.toastTimer);}
 subscribe=(fn:()=>void)=>{this.listeners.add(fn);return ()=>{this.listeners.delete(fn);};};
 getSnapshot=()=>this.view;
 get paused(){return this.pause.paused||this.transitioning;}
 private onBlur=()=>{if(!this.view.focused)return;this.view.focused=false;this.clearWardCues();this.pause.add('focus');this.input?.clear();this.sceneBridge?.checkpoint();this.publish();};
 private onFocus=()=>{if(this.view.focused)return;this.view.focused=true;this.pause.remove('focus');this.input?.clear();this.publish();};
 private onVisibility=()=>{if(document.hidden)this.onBlur();else this.onFocus();};
 attachScene(name:string,navigation:(key:string)=>void,bridge:SceneBridge|null=null){
  // Only the queued destination can release that navigation's input lock.
  if(this.view.transfer&&this.view.transfer.scene!==name)return;
  if(this.view.transfer?.error)return;
  if(this.pendingTitleSave?.scene===name){this.pendingTitleSave.commit();this.pendingTitleSave=undefined;}
  this.resetTransfer();
  this.sceneName=name;this.navigation=navigation;this.sceneBridge=bridge;this.transitioning=false;this.pause.remove('transition');
  if(this.crossingRoom&&name==='Dungeon')this.input?.clearRoomActions();else this.input?.clear();
  this.crossingRoom=false;
  const guest=this.guideToGuest;
  this.guideToGuest=undefined;
  if(name==='Town'&&guest)bridge?.lightGuideRoute?.(guest);
  const request=this.practiceReturnPanel;this.practiceReturnPanel=null;
  if(name==='Town'&&!this.training&&this.view.screen==='play'&&request&&request.campaign===this.campaign&&
   (content.skills[request.skillId]??findLesson(request.skillId,this.campaign.state.classId))?.classId===this.campaign.state.classId&&!this.view.panels.length){
   this.presentPanel('skills',request.skillId);return;
  }
  this.publish();
 }
 private configureDirections(){
  const s=this.campaign?.state.settings,allowed=s?.directionCommands!==false;
  this.input?.setDirectionalCommands?.(allowed,s?.commandWindowMs);
  this.combat?.setDirectionalCommands?.(allowed);
 }
 bindCombat(combat:CombatPort|null){this.combat=combat;this.configureDirections();this.view.lastRitualHint=undefined;this.view.imprintCue=null;this.clearWardCues();this.publish();}
 setScreen(screen:UiState['screen']){this.view.screen=screen;if(screen!=='play')this.clearWardCues();this.publish();}
 private clearWardCues(){this.view.wardAbsorbUntil=0;this.view.mirrorSpentUntil=0;this.view.mirrorSpentBranch=undefined;}
 setLoading(value:number){
  // The loader reports once per file, while the label shows whole percents.
  const percent=Math.round(value*100);
  if(value!==1&&percent===Math.round(this.view.loading*100))return;
  this.view.loading=value;this.publish();
 }
 fail(message:string){this.view.message=message;this.publish();}
 private resetTransfer(){
  clearTimeout(this.transferTimer);this.transferTimer=undefined;this.view.transfer=undefined;
 }
 // A cold scene can take longer than 20 s. Only time out a stalled download.
 transferActivity(scene:string){
  const current=this.view.transfer;
  if(current?.scene!==scene||current.error)return;
  clearTimeout(this.transferTimer);
  this.transferTimer=setTimeout(()=>this.transferFailure(scene,'场景加载超时。返回标题后可重新尝试。'),20_000);
 }
 transferProgress(scene:string,value:number){
  const current=this.view.transfer,progress=Math.min(99,Math.round(value*100));
  if(current?.scene!==scene||current.error||!Number.isFinite(progress)||progress<=current.progress)return;
  this.transferActivity(scene);
  this.view.transfer={...current,progress};this.publish();
 }
 transferFailure(scene:string,error:string){
  const current=this.view.transfer;
  if(current?.scene!==scene||current.error)return;
  clearTimeout(this.transferTimer);this.transferTimer=undefined;
  this.pendingTitleSave=undefined;this.view.transfer={...current,error};this.publish();
 }
 hasTransferFailed(scene:string){return this.view.transfer?.scene===scene&&!!this.view.transfer.error;}
 private transferLabel(key:string){
  if(key==='Town')return this.campaign?.currentTown().name??'城镇';
  if(key==='Dungeon')return this.campaign?.currentRoom()?.name??'远征';
  return ({WorldMap:'舆图',Results:'战报',Training:'演武场',Title:'标题'} as Record<string,string>)[key]??'下一场景';
 }
 private transferRoute(key:string){
  if(key!=='Dungeon'||!this.campaign)return;
  const run=this.campaign.state.run,dungeon=this.campaign.currentDungeon();
  if(!dungeon||!run)return;
  if(run.delve&&run.delve.mode!=='endless'){
   const index=dungeon.rooms.findIndex(room=>room.key===run.room);
   if(index>=0)return {region:dungeon.name,room:`${index+1} / ${dungeon.rooms.length}`};
  }
  return {region:run.dungeon===PROLOGUE_DUNGEON_ID?'序章':dungeon.name};
 }

 private firstGroundLesson(){
  const s=this.campaign?.state;
  return this.sceneName==='Dungeon'&&this.view.screen==='play'&&this.view.focused&&!this.view.panels.length&&!this.view.storyStage&&!this.training&&
   s?.route==='dungeon'&&s.classId==='swordsman'&&s.run?.dungeon==='rootcourt'&&s.run.room==='path'&&s.quests.q1==='active'&&!s.clears.rootcourt;
 }
 publish(){
  const combat=this.combat?.snapshot||null;
  const groundLesson=this.firstGroundLesson()?combat?.groundLesson:undefined;
  this.view={...this.view,revision:++this.serial,campaign:this.campaign?.state||null,combat,training:this.training,scene:this.sceneName,panels:[...this.view.panels],groundLesson};
  for(const fn of this.listeners)fn();
 }
 publishFrame(now:number,urgent=false){
  const inBattle=this.sceneName==='Dungeon'||this.sceneName==='Training';
  const interval=urgent?45:inBattle?72:160;
  if(now-this.publishTime>=interval){this.publishTime=now;this.publish();}
 }
 ritualHint(text:string){this.view.lastRitualHint=text;this.toast(shortRitualCue(text));}
 toast(text:string){if(this.toastTimer)clearTimeout(this.toastTimer);this.view.toast=text;this.publish();this.toastTimer=setTimeout(()=>{this.view.toast=null;this.publish();},4200);}
 interaction(value:Interaction|null){
  const old=this.view.interaction;
  if(value?.id===old?.id&&value?.name===old?.name&&value?.open===old?.open&&value?.entryRequiresUse===old?.entryRequiresUse)return;
  // The scene mutates its marks every frame. Publish an independent value so
  // a genuine locked/open change is compared against the previous display.
  this.view={...this.view,interaction:value?{...value}:null};this.publish();
 }
 private useCampaign(campaign:Campaign){this.input?.clear();this.input?.selectPage(0);this.unsubscribeCampaign?.();this.campaign=campaign;this.configureDirections();this.unsubscribeCampaign=campaign.subscribe(()=>{this.configureDirections();if(!this.hasSkillPage(this.input?.skillPage??0))this.input?.selectPage(0);this.combat?.applyLoadout(campaign.getLoadout(this.openStudy),skillUnlockProfile(campaign.state,this.training).stage);this.publish();});this.publish();}
 private prepareHero(slot?:HeroSlot){
  const store=slot===undefined?browserStorage():newHeroStorage(slot);
  if(slot!==undefined&&!store&&browserStorage()){this.toast('角色位置已使用，请重新选择。');return;}
  return stageSave(store);
 }
 private saveArrival(scene:string,gate:ReturnType<typeof stageSave>,campaign:Campaign,slot?:HeroSlot){
  this.pendingTitleSave={scene,commit:()=>{
   gate.open();
   if(campaign.save()){if(slot!==undefined)rememberHero(slot);}
   else this.toast('无法写入角色进度，请在退出前导出备份。');
  }};
 }
 start(classId:ClassId,difficulty:Difficulty,profession?:ProfessionId,slot?:HeroSlot){
  if(this.transitioning||this.view.screen!=='title')return;
  this.training=false;this.isVaultSession=false;this.returnCampaign=null;
  const gate=this.prepareHero(slot);if(!gate)return;
  const campaign=Campaign.newGame(classId,difficulty,gate.storage);
  if(profession)campaign.switchProfession(profession);
  this.saveArrival('Town',gate,campaign,slot);
  this.useCampaign(campaign);this.clearPanels();this.view.prologueStep=undefined;this.pause.remove('prologue');this.view.screen='play';this.navigate('Town');
 }
 startPrologue(classId:ClassId,difficulty:Difficulty,profession?:ProfessionId,slot?:HeroSlot){
  if(this.transitioning||this.view.screen!=='title')return;
  this.training=false;this.isVaultSession=false;this.returnCampaign=null;
  const gate=this.prepareHero(slot);if(!gate)return;
  const campaign=Campaign.newPrologueGame(classId,difficulty,gate.storage,profession);
  this.saveArrival('Dungeon',gate,campaign,slot);
  this.useCampaign(campaign);this.clearPanels();this.view.prologueStep=undefined;this.pause.remove('prologue');this.view.screen='play';this.navigate('Dungeon');
 }
 openPrologueDialogue(){
  if(this.view.prologueStep!==undefined||!this.campaign?.prologueCageOpen())return;
  this.pause.add('prologue');
  this.view.prologueStep=0;
  this.publish();
 }
 advancePrologueDialogue(){
  const cur=this.view.prologueStep;
  if(cur===undefined)return;
  if(cur+1<PROLOGUE_RESCUE_DIALOGUE.length){
   this.view.prologueStep=cur+1;
   if(cur+1===1)this.resultChime?.('reward-gold');
   else this.resultChime?.('reward');
   this.publish();
   return;
  }
  this.finishPrologue(true);
 }
 finishPrologue(rewarded=true){
  if(rewarded&&!this.campaign?.prologueCageOpen())return;
  if(!this.campaign?.completePrologueRescue(rewarded))return;
  if(this.view.prologueStep!==undefined)this.pause.remove('prologue');
  this.view.prologueStep=undefined;
  if(rewarded)this.toast('获得「暖灯护符」、200 烬魂与伤药 ×2！前往守火庭找璃灯。');
  this.navigate('Town',true);
 }
 // Check both sides of the async boundary. Walking to a door or closing
 // the journal while the script downloads must not start a stray scene.
 async openRiverStory(index:number){
  const c=this.campaign,bridge=this.sceneBridge,panel=this.view.panels.at(-1);
  if(!c||!Number.isInteger(index)||index<0)return;
  const town=c.state.route==='town';
  const allowed=()=>{
   if(this.campaign!==c||bridge!==this.sceneBridge||this.view.screen!=='play'||this.view.storyStage||
    this.training||this.isVaultSession||this.transitioning||!this.view.focused)return false;
   if(town)return this.sceneName==='Town'&&c.state.route==='town'&&panel===this.view.panels.at(-1)&&
    (panel?.kind==='journal'||panel?.kind==='lore')&&(!!riverRecord(c.state,index)||c.nextRiverStop()===index);
   return this.sceneName==='Dungeon'&&!this.paused&&this.view.interaction?.id==='river-bell'&&c.nextRiverStop()===index;
  };
  if(!allowed())return;
  const script=await import('../data/riverScript').catch(()=>null);
  if(!allowed())return;
  if(!script){this.toast('铃声断了。再试一次，或回城翻看手记。');return;}
  const scene=script.riverScene(c.state,index);
  if(!scene)return;
  if(town&&panel){
   // Keep the exact pause stack. The journal remounts at the listened entry.
   this.view.panels=[...this.view.panels.slice(0,-1),{...panel,kind:'journal',subject:'river-'+index}];
  }
  this.openStoryStage(scene,()=>{
   bridge?.refresh?.();
   if(!town&&c.riverRescueStatus(index)==='promised')this.enterRiverRescue(index);
  });
 }
 /** Only the physical bell in the authored run opens a crossing. Town replays cannot move the player. */
 enterRiverRescue(index:number){
  const c=this.campaign,player=this.combat?.snapshot.player;
  if(!c||!player||player.dead||this.training||this.isVaultSession||this.paused||this.sceneName!=='Dungeon'||
   this.view.screen!=='play'||!this.view.focused||this.view.interaction?.id!=='river-bell')return false;
  const missing=nextRiverRescue(c.state);
  if(missing!==index||c.state.run?.dungeon!==RIVER_STOPS[index]?.dungeon){
   if(missing>=0)this.toast('先赴'+RIVER_STOPS[missing].location+'，完成第'+(missing+1)+'声救援。');
   return false;
  }
  if(!c.enterRiverRescue(index,this.combat?.checkpoint()))return false;
  this.navigate('Dungeon',true);return true;
 }
 deferRiverStory(){
  const cur=this.view.storyStage;
  if(cur?.scene.riverStop!==undefined&&cur.scene.beats[cur.step]?.choices?.length)this.finishStoryStage();
 }
 openStoryStage(scene:StoryScene,onComplete?:()=>void){
  if(this.training||!scene?.beats?.length){onComplete?.();return;}
  if(this.view.storyStage)return;
  this.clearWardCues();
  this.clearChapterCard();
  this.storyOnComplete=onComplete;
  this.pause.add('story');
  this.input?.clear();
  this.view.storyStage={scene,step:0};
  this.publish();
 }
 advanceStoryStage(){
  const cur=this.view.storyStage;
  if(!cur)return;
  const beat=cur.scene.beats[cur.step];
  if(beat?.choices?.length)return;
  if(cur.step+1<cur.scene.beats.length){
   this.view.storyStage={scene:cur.scene,step:cur.step+1};
   this.publish();
   return;
  }
  this.finishStoryStage();
 }
 chooseStoryOption(choice:StoryChoice){
  const cur=this.view.storyStage;
  if(!cur||choice.lockedReason||!cur.scene.beats[cur.step]?.choices?.includes(choice))return;
  if(cur.scene.riverStop!==undefined){
   const river=choice.river;
   if(!river||this.training||this.isVaultSession||!this.campaign?.answerRiver(cur.scene.riverStop,river.reply))return;
   const beats=[...cur.scene.beats.slice(0,cur.step+1),...river.response];
   this.view.storyStage={scene:{...cur.scene,beats},step:cur.step+1};
   this.publish();
   return;
  }
  if(choice.oathAct&&this.campaign&&!this.training){
   if(!this.campaign.resolveV7Oath(choice.oathAct,choice.id))return;
  }
  if(cur.step+1<cur.scene.beats.length){
   this.view.storyStage={scene:cur.scene,step:cur.step+1};
   this.publish();
   return;
  }
  this.finishStoryStage();
 }
 skipStoryStage(){
  const cur=this.view.storyStage;
  if(!cur)return;
  const choiceIdx=cur.scene.beats.findIndex((b,idx)=>idx>=cur.step&&b.choices&&b.choices.length>0);
  if(choiceIdx>cur.step){
   this.view.storyStage={scene:cur.scene,step:choiceIdx};
   this.publish();
   return;
  }
  if(choiceIdx===cur.step)return;
  this.finishStoryStage();
 }
 private finishStoryStage(){
  const cur=this.view.storyStage;
  if(!cur)return;
  const done=this.storyOnComplete;
  this.storyOnComplete=undefined;
  this.view.storyStage=undefined;
  this.pause.remove('story');
  if(!this.training&&cur.scene.riverStop===undefined)this.campaign?.markBeatSeen(cur.scene.id);
  this.input?.clear();
  this.publish();
  done?.();
 }
 private clearStoryStage(){
  if(this.view.storyStage){
   this.view.storyStage=undefined;
   this.storyOnComplete=undefined;
   this.pause.remove('story');
  }
  this.clearChapterCard();
 }
 private clearChapterCard(){
  if(!this.view.chapterCard)return;
  this.view.chapterCard=undefined;
  this.pause.remove('chapter-card');
  this.input?.clear();
 }
 showChapterCard(card:ChapterTitleCardDef){
  if(this.training||this.view.storyStage)return;
  if(!this.view.chapterCard)this.pause.add('chapter-card');
  this.input?.clear();
  this.view.chapterCard=card;
  this.publish();
 }
 dismissChapterCard(){
  if(!this.view.chapterCard)return;
  this.clearChapterCard();
  this.publish();
 }
 startVault(classId:ClassId,difficulty:Difficulty,profession?:ProfessionId,slot:HeroSlot=0){
  if(this.transitioning||this.view.screen!=='title')return;
  const gate=stageSave(vaultStorage(heroStorage(slot))),fresh=Campaign.newVaultGame(classId,difficulty,gate.storage,profession);
  if(!fresh)return;
  this.saveArrival('Dungeon',gate,fresh,slot);
  this.training=false;this.isVaultSession=true;this.returnCampaign=null;this.useCampaign(fresh);this.clearPanels();this.route();
 }
 /** The canonical story slot also hosts quick runs. Never abandon a story run
  * or transact a report on a title click. Legacy data is never rewritten. */
 startMainVault(difficulty:Difficulty,profession?:ProfessionId,baseClass?:ClassId,slot:HeroSlot=0){
  if(this.transitioning||this.view.screen!=='title')return;
  const record=readHero(slot),state=record.story??record.vault;
  if(!record.story&&!record.storyFree){this.toast('角色进度无法读取，已保留原档。');return;}
  if(state?.route==='results'){this.toast('请先继续旅程领取战报，再进入暮灯地窟。');return;}
  if(state?.route==='dungeon'){
   if(!state.run?.delve){this.toast('当前远征尚未结束，请先继续旅程回城。');return;}
   this.continueJourney(slot);return;
  }
  const store=record.story?unchangedStorage(heroStorage(slot)):newHeroStorage(slot);
  if(!store&&browserStorage()){this.toast('角色进度已变更或无法读取，请重新选择。');return;}
  const gate=stageSave(store);
  const fresh=state?new Campaign(state,gate.storage):Campaign.newVaultGame(baseClass??'swordsman',difficulty,gate.storage,profession);
  if(!fresh)return;
  if(!record.story&&record.vault)fresh.state.claims[VAULT_IMPORT_RECEIPT]=true;
  if(state&&!fresh.enterDelve('dungeon',difficulty)){this.toast('请先完成当前旅程，再进入地窟。');return;}
  this.saveArrival('Dungeon',gate,fresh,slot);
  this.training=false;this.isVaultSession=false;this.returnCampaign=null;this.useCampaign(fresh);this.clearPanels();this.route();
 }
 continueJourney(slot:HeroSlot=0){
  if(this.transitioning||this.view.screen!=='title')return;
  const record=readHero(slot);
  if(record.story){this.continue(false,slot);return;}
  if(!record.vault||!record.storyFree){this.toast('没有可继续的旅程，已保留原档。');return;}
  const gate=this.prepareHero(slot);if(!gate)return;
  // A vault-only player keeps their career, loadout, checkpoint and records,
  // not just some items in a replacement character. Keep the source intact.
  const fresh=new Campaign(record.vault,gate.storage);fresh.state.claims[VAULT_IMPORT_RECEIPT]=true;
  const scene=fresh.state.route==='town'?'Town':fresh.state.route==='results'?'Results':'Dungeon';
  this.saveArrival(scene,gate,fresh,slot);
  this.training=false;this.isVaultSession=false;this.returnCampaign=null;this.useCampaign(fresh);this.clearPanels();this.route();
 }
 importLegacyVault(slot:HeroSlot=0):boolean{
  if(this.transitioning||this.view.screen!=='title')return false;
  const record=readHero(slot);
  if(!record.vault||record.story?.claims[VAULT_IMPORT_RECEIPT])return false;
  if(!record.story){
   const store=record.storyFree?newHeroStorage(slot):null;
   record.vault.claims[VAULT_IMPORT_RECEIPT]=true;
   if(!store||!new Campaign(record.vault,store).save()){this.toast('未能写入，旧地窟档已保留。');return false;}
   this.toast('旧角色、战利品与探索进度已一并承接。');return true;
  }
  const storage=heroStorage(slot),res=Campaign.mergeVaultIntoMain(storage,vaultStorage(storage),true);
  if(!res){this.toast('未能写入，旧战利品已保留。');return false;}
  this.toast(res.pending?'可容纳的战利品已收下；整理背包或使用材料后可继续领取。':`已导入旧地窟战利品：${res.mergedItems} 件遗物 · ${res.mergedRunes} 烬魂。`);
  return true;
 }
 continue(vault=false,slot:HeroSlot=0){
  if(this.transitioning)return;
  const storage=heroStorage(slot),saved=Campaign.load(vault?vaultStorage(storage):storage);
  if(!saved){this.toast('没有可继续的旅程。');return;}
  rememberHero(slot);
  this.training=false;this.isVaultSession=vault;this.useCampaign(saved);this.clearPanels();this.route();
 }
 importSave(rawJson:string,slot?:HeroSlot):boolean{
  if(this.transitioning)return false;
  const parsed=parseSaveJson(rawJson);
  if(!parsed){this.toast('存档文件无效或已损坏。');return false;}
  if(slot!==undefined){
   const next=new Campaign(parsed,newHeroStorage(slot));
   if(!next.save()){this.toast('未能导入，请检查存储空间或重新选择空位。');return false;}
   rememberHero(slot);this.isVaultSession=false;this.useCampaign(next);
  }else if(this.campaign&&!this.training){if(!this.campaign.importSave(rawJson))return false;}
  else{const next=new Campaign(parsed);next.save();this.useCampaign(next);}
  this.training=false;this.view.hasSave=true;this.clearPanels();this.toast('存档已导入。');this.route();return true;
 }
 route(){if(!this.campaign)return;const route=this.campaign.state.route;this.view.screen=route==='results'?'results':'play';this.navigate(route==='town'?'Town':route==='results'?'Results':'Dungeon');}
 navigate(key:string,throughDoor=false){
  if(this.transitioning)return;
  if(key==='Results')this.view.toast=null;
  if(key!=='Town')this.pendingVisit=undefined;
  this.crossingRoom=throughDoor;
  this.sceneBridge?.checkpoint();
  if(key!=='WorldMap')this.view.mapFocus=undefined;
  this.transitioning=true;this.pause.add('transition');this.view.interaction=null;
  if(this.view.prologueStep!==undefined){this.pause.remove('prologue');this.view.prologueStep=undefined;}
  this.clearStoryStage();
  this.view.transfer={scene:key,label:this.transferLabel(key),progress:0,...this.transferRoute(key)};
  this.transferActivity(key);
  this.clearPanels(throughDoor);this.timings.transitions++;this.navigation?.(key);this.publish();
 }
 quit(){this.clearStoryStage();this.sceneBridge?.checkpoint();if(this.training){if(this.returnCampaign)this.useCampaign(this.returnCampaign);else{this.unsubscribeCampaign?.();this.unsubscribeCampaign=null;this.campaign=null;}this.returnCampaign=null;this.training=false;this.practiceLightChain=false;}this.campaign?.save();this.clearPanels();this.view.hasSave=Campaign.hasSave();this.view.screen='title';this.navigate('Title');}
 openMap(dungeon?:string){
  if(this.transitioning)return;
  if(this.training){this.toast('演武场没有远征门。');return;}
  if(this.campaign?.state.route==='town'){
   if(dungeon&&!this.campaign.canEnter(dungeon)){
    const person=returnee(dungeon);
    if(!person||requestState(this.campaign.state,person)!=='waiting')return;
   }
   // The quest card picks this map view only. A run still needs embark and
   // closing the map leaves the tracked mission untouched.
   this.view.toast=null;
   this.view.mapFocus=dungeon;this.view.screen='map';this.navigate('WorldMap');
  }else if(!dungeon)this.openPanel('route');
 }
 // WorldMap can paint before Phaser attaches. Wait before committing travel or a new run.
 private canLeaveWorldMap(){return !this.transitioning&&this.sceneName==='WorldMap'&&this.view.screen==='map';}
 closeMap(){if(!this.canLeaveWorldMap())return;this.view.screen='play';this.navigate('Town');}
 enterDungeon(id:string,difficulty:Difficulty,itinerary?:StoryItinerary){if(!this.canLeaveWorldMap())return;if(this.campaign?.enterDungeon(id,difficulty,itinerary)){this.view.screen='play';this.navigate('Dungeon');}else this.toast('请先向委托人接取这项任务。');}
 enterDelve(mode:DelveMode,difficulty:Difficulty,hunt?:Hunt,band?:number){
  if(!this.canLeaveWorldMap()||!this.campaign?.enterDelve(mode,difficulty,hunt,band))return;
  this.view.screen='play';this.navigate('Dungeon');
 }
 goToReturnee(id:string){
  const c=this.campaign,person=returnees.find(p=>p.id===id);
  if(!person||!c||!this.canLeaveWorldMap()||this.view.panels.length||requestState(c.state,person)==='away')return;
  if(person.town!==c.state.town&&!c.travelTown(person.town))return;
  this.guideToGuest=id;
  this.closeMap();
 }
 travel(id:string){if(this.canLeaveWorldMap()&&this.campaign?.travelTown(id)){this.view.screen='play';this.navigate('Town');}}
 followChapter(questId:string){
  const c=this.campaign,panel=this.view.panels.at(-1);
  if(!c||this.training||this.transitioning||this.sceneName!=='Town'||this.view.screen!=='play'||panel?.kind!=='dialogue'||!panel.subject)return;
  const next=c.chapterDialogue(panel.subject).destination;
  if(next?.id===questId&&c.travelTown(next.town)){
   this.guideToGuest=next.host;
   this.navigate('Town');
  }
 }
 followLampGuide(town:string,mainOnly:boolean){
  const c=this.campaign,panel=this.view.panels.at(-1);
  if(!c||this.training||this.transitioning||this.sceneName!=='Town'||this.view.screen!=='play'||
     panel?.kind!=='dialogue'||panel.subject!=='ivra')return;
  const next=lampTravelTown(c,mainOnly?c.nextMainQuest():c.trackedMission());
  if(next===town&&c.travelTown(town))this.navigate('Town');
 }
 // The results overlay can render while Phaser still has its scene start queued. Do
 // not consume a real receipt until we can also queue its destination.
 private canLeaveResults(){return !this.transitioning&&this.sceneName==='Results'&&this.view.screen==='results';}
 prepareRetrySkills(){
  const c=this.campaign,r=c?.state.result;
  if(!this.canLeaveResults()||this.view.panels.length||!c||!r||c.state.route!=='results'||
   c.state.run?.id!==r.runId||c.state.run.dungeon!==r.dungeon||!c.canEnter(r.dungeon))return false;
  this.openPanel('skills','retry-prep');return true;
 }
 scoutFromResults(id:string){
  const c=this.campaign,r=c?.state.result,to=frontier(id);
  if(!c||!r||!to||!this.canLeaveResults()||this.view.panels.length||!c.canEnter(id))return;
  if(c.state.run?.id!==r.runId||c.state.run.dungeon!==r.dungeon)return;
  const local=(frontier(r.dungeon)?.parent??r.dungeon)===to.parent;
  const nextForge=r.reason==='victory'&&crossing(r.dungeon)&&crossing(id);
  if(!(local||nextForge)||!c.returnTown())return;
  this.openMap(id);
 }
 // Fast travel only opens a conversation. Accept/report and every oath still require a choice.
 visitFromResults(runId:string){
  const c=this.campaign;
  if(!c||!this.canLeaveResults()||this.training||this.isVaultSession||this.view.panels.length||c.state.result?.runId!==runId)return;
  const target=resultVisit(c);
  if(target&&c.returnTown())this.leaveForResident(c,target);
 }
 visitFromJournal(goal:{quest:string}|{bond:CoreTownNpcId}){
  const c=this.campaign,panel=this.view.panels.at(-1);
  if(!c||this.transitioning||this.training||this.isVaultSession||this.sceneName!=='Town'||this.view.screen!=='play'||
     c.state.route!=='town'||this.view.storyStage||(panel?.kind!=='journal'&&panel?.kind!=='lore'))return;
  const target='quest' in goal?questVisit(c,goal.quest):heartVisit(c,goal.bond);
  if(!target)return;
  if(c.state.town!==target.town){this.leaveForResident(c,target);return;}
  const dest=residentPoint(target.town,target.id),p=c.state.townPosition;
  if(!dest)return;
  if(Math.hypot(dest.x-p.x,(dest.y-p.y)*1.4)<103){
   this.clearPanels();this.openPanel('dialogue',target.id);
  }else if(this.sceneBridge?.lightGuideRoute?.(target.id)){
   this.clearPanels();this.toast('沿金色路标前往 · '+target.label);
  }
 }
 private leaveForResident(c:Campaign,visit:TownVisit){
  const p=residentPoint(visit.town,visit.id);
  if(p&&(visit.town===c.state.town||c.travelTown(visit.town))){
   c.setTownPosition(p.x+(visit.id==='keeper'?60:-48),p.y,true);
   this.pendingVisit={campaign:c,visit};
  }
  this.view.toast=null;this.view.screen='play';this.navigate('Town');
 }
 completeTownArrival(){
  const request=this.pendingVisit;this.pendingVisit=undefined;
  const c=this.campaign;
  if(!request||!c||request.campaign!==c||c.state.route!=='town'||c.state.town!==request.visit.town||
     this.transitioning||this.training||this.isVaultSession||this.sceneName!=='Town'||this.view.screen!=='play'||
     this.view.panels.length||this.view.storyStage)return;
  const {town,id}=request.visit,p=c.state.townPosition,dest=residentPoint(town,id);
  if(dest&&Math.hypot(dest.x-p.x,(dest.y-p.y)*1.4)<103)this.openPanel('dialogue',id);
 }
 returnTown(){
  const c=this.campaign,r=c?.state.result;
  if(!this.canLeaveResults()||!c||!r)return;
  const guest=returnees.find(p=>p.town===r.town&&(p.dungeon===r.dungeon&&requestState(c.state,p)==='ready'||
    p.deep===r.dungeon&&requestState(c.state,p)==='waiting'));
  if(!c.returnTown())return;
  this.guideToGuest=guest?.id;this.view.toast=null;this.view.screen='play';this.navigate('Town');
 }
 retry(difficulty?:Difficulty,itinerary?:StoryItinerary,patrol?:0|1|2,hunt?:Hunt|null){if(this.canLeaveResults()&&this.campaign?.retryRun(difficulty,itinerary,patrol,hunt)){this.view.screen='play';this.navigate('Dungeon');}}
 canFinishRootImprintTrial(){
  const panel=this.view.panels.at(-1);
  return this.sceneName==='Dungeon'&&this.view.screen==='play'&&!this.transitioning&&!this.training&&this.view.focused&&
   !this.view.message&&!this.view.storyStage&&(!panel||panel.kind==='pause')&&!!this.campaign?.canFinishRootImprintTrial()&&
   !!this.combat&&!this.combat.snapshot.player.dead;
 }
 retreat(kind?:'root-imprint-trial'){
  if(kind&&!this.canFinishRootImprintTrial())return;
  const result=kind?this.campaign?.finishRootImprintTrial():this.campaign?.finishRun('retreat');
  if(result){this.view.screen='results';this.navigate('Results');}
 }
 openPanel(kind:PanelKind,subject?:string){
  if(kind==='dialogue')this.view.toast=null;
  this.sceneBridge?.checkpoint();this.presentPanel(kind,subject);
 }
 private presentPanel(kind:PanelKind,subject?:string){this.clearWardCues();const panel={id:++this.panelSerial,kind,subject};this.view.panels.push(panel);this.pause.add('panel:'+panel.id);this.input?.clear();this.publish();}
 closePanel(){const old=this.view.panels.pop();if(old)this.pause.remove('panel:'+old.id);this.input?.clear();this.publish();}
 clearPanels(throughDoor=false){
  for(const panel of this.view.panels)this.pause.remove('panel:'+panel.id);
  this.view.panels=[];
  if(throughDoor)this.input?.clearRoomActions();else this.input?.clear();
 }
 act(operation:()=>boolean|void,success?:string){const result=operation();if(result===false){this.toast('条件尚未满足，请查看所需等级、物品或任务。');return false;}this.combat?.applyLoadout(this.campaign!.getLoadout(this.openStudy),skillUnlockProfile(this.campaign!.state,this.training).stage);this.sceneBridge?.refresh?.();if(success)this.toast(success);this.publish();return true;}
 cast(slot:number){const control=skillControls[slot];if(control)this.input?.trigger(control);}
 heal(){this.input?.trigger('heal');}
 trainEquipped(){
  const c=this.campaign;
  if(this.training||this.transitioning||!c||c.state.route!=='town')return;
  this.sceneBridge?.checkpoint();
  this.returnCampaign=c;
  const rehearsal=new Campaign(structuredClone(c.state),null);
  this.training=true;this.equippedPractice=true;this.practiceDrill=false;this.practiceLightChain=false;
  this.useCampaign(rehearsal);this.clearPanels();this.view.screen='play';this.navigate('Training');
 }
 startTraining(classId:ClassId,lightChain=false,profession?:ProfessionId){
  if(this.transitioning)return;
  this.sceneBridge?.checkpoint();this.returnCampaign=this.view.screen==='title'?null:this.campaign;
  const from=this.returnCampaign?.state.route==='town'&&this.returnCampaign.state.classId===classId?this.returnCampaign.currentBook():null;
  const practice=Campaign.newGame(classId,'standard',null),book=practice.currentBook();
  const job=profession??(from?this.returnCampaign?.state.profession:undefined);
  if(job){
   practice.switchProfession(job);
   if(from){
    practice.state.professionBars=structuredClone(this.returnCampaign?.state.professionBars);
    practice.state.professionBooks=structuredClone(this.returnCampaign?.state.professionBooks);
   }
  }
  // Practice is a real rehearsal of the current presentation, not a forced
  // graphics/audio reset. The scalar copy remains independent of the save.
  if(this.returnCampaign){
   practice.state.skillPages=structuredClone(this.returnCampaign.state.skillPages);
   practice.state.settings={...this.returnCampaign.state.settings};
   practice.state.skillRunes=structuredClone(this.returnCampaign.state.skillRunes);
  }
  if(job){
    const skills=((practice.state.professionBooks??={})[job]??={skills:{}}).skills;
    for(const art of lessonsFor(job))skills[art.id]??=1;
  }
  this.equippedPractice=false;prepareTrainingBook(book,classId,from);
  this.training=true;this.practiceDrill=false;this.practiceLightChain=lightChain&&classId==='swordsman';this.useCampaign(practice);this.clearPanels();this.view.screen='play';this.navigate('Training');
 }
 startLightChainPractice():boolean{
  const c=this.campaign;
  if(this.transitioning||c?.state.classId!=='swordsman'||c.state.route!=='town')return false;
  if(!this.training&&this.sceneName==='Town'){this.startTraining('swordsman',true);return true;}
  if(!this.training||this.sceneName!=='Training'||!this.sceneBridge?.reset)return false;
  this.practiceDrill=false;this.practiceLightChain=true;this.sceneBridge.reset();return true;
 }
 equipPracticeDrill(){
  const c=this.campaign;if(!this.openStudy||!c)return false;
  const book=c.currentBook(),moves=c.state.classId==='swordsman'
    ?['cinder_slash','sky_break','grave_dive','reed_wave','ashen_step','oath_wake']
    :['cinder_bolt','rime_bolt','spark_chain','winter_well','meridian','falling_sun'];
  if(!moves.every(id=>content.skills[id]?.classId===c.state.classId&&book.skills[id]>0))return false;
  this.practiceDrill=true;this.practiceLightChain=false;book.equipped=migrateSkillSlots(moves,book.skills);this.combat?.applyLoadout(c.getLoadout(true));
  this.sceneBridge?.reset?.();this.closePanel();
  const k=(control:Parameters<typeof keyboardLabel>[0])=>keyboardLabel(control,this.input);
  this.toast(c.state.classId==='swordsman'?`练习：${k('light')} 命中接 ${k('slot0')}；第四刀挑飞后用 ${k('jump')} 追跳，空中按住 ${k('light')} 下劈。`:`练习：${k('slot1')} 凝霜针控制，${k('slot2')} 引雷；对准怪群所在的纵深。`);
  return true;
 }
 private practiceOrigin(skillId:string):Campaign|null{
  const origin=this.training?this.returnCampaign:null,skill=content.skills[skillId]??findLesson(skillId,origin?.state.classId);
  return origin?.state.route==='town'&&skill&&skill.classId===origin.state.classId&&skill.classId===this.campaign?.state.classId?origin:null;
 }
 practiceFormalSkill(skillId:string){
  const origin=this.practiceOrigin(skillId);if(!origin)return null;
  const skill=content.skills[skillId]??findLesson(skillId,origin.state.classId)!,book=origin.currentBook(),state=origin.state,rank=book.skills[skillId]||0;
  const missing:string[]=[];
  if(!rank){
   if(state.level<skill.level)missing.push('誓阶 '+skill.level);
   if(skill.requiresBoss&&!state.defeated.includes(skill.requiresBoss))missing.push('击败 '+content.bosses[skill.requiresBoss].name);
   for(const id of skill.prerequisites||[])if(!book.skills[id])missing.push('先领悟 '+content.skills[id].name);
   if(book.points<skill.cost)missing.push(skill.cost+' 悟点');
  }
  return {rank,slot:book.equipped.indexOf(skillId),learnable:origin.canLearn(skillId),missing};
 }
 leaveTraining(skillId?:string){
  const origin=this.returnCampaign;
  if(skillId&&(!this.practiceOrigin(skillId)||this.transitioning))return false;
  // An explicit skill-view request is one-use; opening a freshly attached Town
  // panel does not checkpoint or touch either book.
  this.practiceReturnPanel=origin&&skillId?{campaign:origin,skillId}:null;
  this.training=false;this.practiceDrill=false;this.practiceLightChain=false;this.clearPanels();
  if(origin){this.useCampaign(origin);this.returnCampaign=null;this.route();}
  else{this.unsubscribeCampaign?.();this.unsubscribeCampaign=null;this.campaign=null;this.quit();}
  return true;
 }
 handleCombat(events:CombatEvent[],dt:number,intendedTravel:number,frame?:CombatSnapshot){
  for(const e of events)this.combatLog.push({...e});
  if(this.combatLog.length>512)this.combatLog.splice(0,this.combatLog.length-512);
  const c=this.campaign,sim=this.combat;if(!c||!sim)return;
  const battle=frame??sim.snapshot,{player,enemies,combo}=battle;
  let mirrorChanged=this.view.combat?.mirrorCounter!==battle.mirrorCounter||
   this.view.combat?.mirrorFenceChoice!==battle.mirrorFenceChoice;
  const groundLesson=this.firstGroundLesson()?battle.groundLesson:undefined;
  const old=this.view.combat,opportunityChanged=old?.reprise?.id!==battle.reprise?.id||
    old?.followUp?.name!==battle.followUp?.name||old?.followUp?.direction!==battle.followUp?.direction||
    old?.followConfirmation?.id!==battle.followConfirmation?.id||
    (old?.activeFollowSkillIds?.length??0)!==(battle.activeFollowSkillIds?.length??0)||
    !!battle.activeFollowSkillIds?.some((id,i)=>old?.activeFollowSkillIds?.[i]!==id||old?.followDirections?.[id]!==battle.followDirections?.[id]);
  const bossBeat=events.some(e=>{
   // Match the few real commitment beats before looking up actors. A wall
   // opening should appear with the contact, not one throttled HUD tick later.
   const cue=e.type==='phase'||e.type==='land'&&e.kind==='wall-impact'||
    e.type==='action'&&(e.phase==='windup'||e.phase==='opening'||e.kind==='boss-collapse');
   return cue&&enemies.some(a=>a.boss&&a.uid===e.actorId);
  });
  if(c.state.classId==='mage'&&!player.dead){
   const absorb=events.find(e=>e.actorId===player.uid&&e.type==='action'&&e.phase==='ward-absorb'&&e.kind==='ward'&&e.moveId==='ward'&&(e.amount??0)>0);
   // This is a view receipt, not a parry or an action. Keep the same live
   // message for the whole beat instead of restarting it on repeated hits.
   if(absorb&&this.view.wardAbsorbUntil<=absorb.time)this.view.wardAbsorbUntil=absorb.time+.95;
   const spent=events.find(e=>e.actorId===player.uid&&e.type==='action'&&e.moveId==='rime_bolt'&&e.phase==='mirror-counter'&&e.kind==='ward-spent'&&(e.amount??0)>0);
   if(spent){
    this.view.wardAbsorbUntil=0;this.view.mirrorSpentUntil=spent.time+.95;
    this.view.mirrorSpentBranch=spent.data?.mirrorBranch==='fence'?'fence':'needle';mirrorChanged=true;
   }
  }
  if(this.training){if(opportunityChanged||mirrorChanged||bossBeat)this.publish();return;}
  // Moving casts keep their cast pose. Count intended travel, not a pose name,
  // a key held against a wall, or an involuntary knockback.
  if(!player.dead&&player.stagger<=0&&!player.statuses.down&&!player.statuses.stand&&intendedTravel>.01)c.markTutorial('move');
  for(const event of events){
   if((event.type==='action'||event.type==='parry')&&c.noteWatchRead(event))this.toast('破令 · 本层得印');
   if(event.kind==='ritual-break'&&readQuarryBreak(c.state,event))this.toast('破仪 · 炉心余温提升一档');
   if(event.actorId!==player.uid)continue;
   if(event.type==='hit'&&event.data?.crossLane&&c.state.run?.delve?.mode==='tower')c.state.run.events['cross.'+c.state.run.room]=true;
   const move=event.moveId||'';
   const imprint=event.type==='action'&&event.phase==='imprint-pursuit'&&move==='pursuit'?'pursuit':
    event.type==='projectile'&&event.kind==='imprint-counter'&&event.phase==='arc'&&move==='counter'?'counter':null;
   if(imprint&&event.targetId){
    this.view.imprintCue={id:imprint,until:event.time+1.0};
    c.noteRootImprintTrialUse(imprint);
   }
   if(event.type==='action'&&event.phase==='strike'&&(/^(ground_|air_|sword_|mage_)/.test(move)||c.state.profession&&PROFESSIONS[c.state.profession].chain.some(m=>m.id===move)||move==='heel_break'||move==='stance_draw')&&!['mage_blink','mage_ward'].includes(move))c.markTutorial('attack');
   // Dodge is protective on start; paid steps can still be interrupted during
   // a spent windup. Count those steps only when the blink actually resolves.
   if(event.type==='parry'||event.type==='action'&&(
    event.phase==='start'&&['dodge','mage_blink'].includes(move)||
    event.phase==='blink'&&['rime_step','storm_step'].includes(move)))c.markTutorial('evade');
   if(event.type==='action'&&event.phase==='start'&&(content.skills[move]?.kind==='active'||findLesson(move)||sim.auxiliaryArts?.some(skill=>skill.id===move)||
     c.state.profession&&PROFESSIONS[c.state.profession].skills.some(s=>s.id===move)))c.markTutorial('skill');
  }
  const before=c.state.level,taken=events.reduce((sum,event)=>sum+(event.type==='hit'&&event.targetId===player.uid?event.amount||0:0),0);
  c.updateMetrics(dt,combo,taken,battle.styleScore??0);
  const awaitingBlast=battle.field?.pendingBlast===true;
  let kills:{uid:string;definitionId?:string;fled?:true}[]|undefined;
  for(const event of events){
   if(event.type==='player-death'){
    if(kills){c.recordKills(kills,awaitingBlast);kills=undefined;}
    c.finishRun('death');break;
   }
   const fled=event.type==='action'&&event.kind==='formation-rout'&&event.phase==='flee';
   if((event.type==='kill'||fled)&&event.targetId){
    const actor=enemies.find(e=>e.uid===event.targetId);
    if(fled&&(!actor?.dead||actor.routRole!=='reserve'||!actor.statuses.fled))continue;
    (kills??=[]).push({uid:event.targetId,definitionId:actor?.definitionId,...(fled?{fled:true as const}:{})});
   }
  }
  if(kills){
   const prior=c.state.gear?.items.length??0;
   const priorOver=c.state.gear?.overflow?.length??0;
   const run=c.state.run;
   const hunt=run?.events.forgeHunt?crossing(run.dungeon):undefined;
   const room=hunt&&c.currentRoom();
   const order=hunt&&room&&run&&huntOutcome(hunt,run,room);
   c.recordKills(kills,awaitingBlast);
   if(hunt&&room&&run&&(order==='first'||order==='last')){
    const result=huntOutcome(hunt,run,room);
    if(result==='won'){
     this.toast((order==='first'?'先斩':'末斩')+'得令 · 通关结算');
     this.resultChime?.('reward');
    }else if(result==='lost')this.toast('追令错失 · 仍可获取套装与炉印');
   }
   const items=c.state.gear?.items;
   const over=c.state.gear?.overflow;
   if(over&&over.length>priorOver)this.toast('行囊已满 · '+gearName(over[over.length-1])+' 已暂存溢出箱');
   // The results panel already presents the final pickup above its flip controls.
   else if(c.state.route==='dungeon'&&items&&items.length>prior)this.toast('拾获 '+(items.length>prior+1?(items.length-prior)+' 件遗物':gearName(items[prior]))+' · 行囊中查看');
  }
  if(!awaitingBlast&&!player.dead)c.resolveLastBlast();
  if(c.state.level>before){
   sim.applyLoadout(c.getLoadout(),skillUnlockProfile(c.state,this.training).stage);
   const newArts=newWeaveMilestones(before,c.state.level);
   const next=newArts.length?' · '+newArts.join('、')+'（回城打开招式书）':c.state.profession?'，按 N 查看招式':'，按 N 学习新传承';
   this.toast('誓阶 '+before+' → '+c.state.level+' · 获得 '+(c.state.level-before)+' 悟点'+next);
  }
  if(c.state.settings.autoPot&&!player.dead&&player.hp>0&&player.hp<=player.maxHp*.25){
   if(player.flasks>0&&!(player.cooldowns.heal>0))this.input?.trigger('heal');
   else if((c.state.inventory.ember_vial||0)>0&&!(player.cooldowns.quickItem>0)){
    c.useItem('ember_vial',(ef,pw)=>ef==='heal'&&(sim.useQuickConsumable?.('heal',pw)??false));
   }
  }
  if(opportunityChanged||mirrorChanged||bossBeat||this.view.groundLesson!==groundLesson)this.publish(); // Read branches and boss commitments on their real beat, not the 90ms HUD throttle.
  // The Scene keeps the final hit and authored fall visible before changing view.
 }
 metric(frame:number,cost:number,objects:number){
  // Quantiles do not depend on insertion order. Overwrite the oldest slot
  // instead of shifting two 3,600-item arrays on every frame after a minute.
  const at=this.timingCursor;this.timings.frame[at]=frame;this.timings.update[at]=cost;
  this.timingCursor=(at+1)%3600;this.timings.objects=objects;this.timings.peakObjects=Math.max(this.timings.peakObjects,objects);
 }
 private hasSkillPage(page:number){
  if(!page)return true;
  const s=this.campaign?.state,at=(page-1)*4;
  return skillUnlockProfile(s,this.training).auxiliaryUnlocked&&!!s?.skillPages?.[s.profession??s.classId]?.slots.slice(at,at+4).some(Boolean);
 }
 turnSkillPage(){
  const input=this.input;
  if(!input||!this.combat||!this.view.focused||this.paused||this.transitioning||this.view.panels.length||this.view.screen!=='play')return;
  for(let step=1;step<=3;step++){
   const next=(input.skillPage+step)%4;
   if(!this.hasSkillPage(next))continue;
   if(input.selectPage(next))this.publish();
   return;
  }
 }
 private command=(command:UiCommand)=>{
  if(this.transitioning||this.view.screen==='loading'||this.view.screen==='title')return;
  if(this.view.storyStage){if(command==='pause')this.skipStoryStage();return;}
  if(this.view.chapterCard){if(command==='pause')this.dismissChapterCard();return;}
  if(command==='pause'){
   if(this.view.panels.length)this.closePanel();else if(this.view.screen==='map')this.closeMap();else this.openPanel('pause');return;
  }
  if(this.view.panels.length){if(command==='inventory'&&this.view.panels.at(-1)?.kind==='inventory'||command==='skills'&&this.view.panels.at(-1)?.kind==='skills'||command==='map'&&this.view.panels.at(-1)?.kind==='route')this.closePanel();return;}
  if(command==='page')this.turnSkillPage();
  else if(command==='interact')this.sceneBridge?.interact();
  else if(command==='inventory')this.openPanel('inventory');else if(command==='skills')this.openPanel('skills');
  else if(command==='map'){if(this.view.screen==='map')this.closeMap();else this.openMap();}
  else if(command==='reset'&&this.training)this.sceneBridge?.reset?.();
  else if(command==='quickItem'&&this.campaign&&this.combat&&!this.training){
   const itemId=this.campaign.state.quickItem||'ember_vial';
   const item=content.items[itemId];
   if(item&&(this.campaign.state.inventory[itemId]||0)>0){
    const ok=this.campaign.useItem(itemId,(ef,pw)=>(ef==='heal'||ef==='stamina')&&(this.combat?.useQuickConsumable?.(ef,pw)??false));
    if(ok)this.toast('使用了 '+item.name);
   }
  }else if(command==='assist'&&this.combat){
   if(!this.combat.triggerAssist?.())this.toast(this.campaign?.state.assistJob?'援护冷却中或当前不可释放':'可在教头处指定传火援护伙伴（按 '+keyboardLabel('assist',this.input)+' 召唤）');
  }
 };
}
export const runtime=new Runtime();
