import {nightHunt} from '../data/nightHunts';
import {crossing,type CrossingSlug} from '../data/crossings';
import {awardSoulSand,reforge,soulCost,wornSoul} from './forgeSoul';
import {markHunt} from './crossingHunt';
import {crossingChief,crossingChiefName} from '../game/ai/crossingChief';
import {awardCrossing,forgeCost,forgeMarkKey,forgePlan} from './crossingForge';
import {bankQuarry,quarryFee,workQuarry,type QuarryWork} from './quarry';
import {nightChief} from '../game/ai/nightChief';
import {nightPatrol} from '../data/nightPatrol';
import {chronicle} from '../data/chronicles';
import {chronicleChief} from '../game/ai/chronicleChief';
import {deployOrders} from '../data/watchOrders';
import {deployElitePatrols} from '../data/elitePatrols';
import {findLesson,lessonsFor} from '../data/learnable';
import {bindExtra,forgetPages,moveToMain,pinNumberSkill,rememberPages} from './skillPages';
import {activeV7NpcBlessing,blessing,localPerson,receipt,residentKey,waitingLetters,favorite} from './letters';
import {crownProgress,orderFlag,orders,readHunt,sealYield,unlockedTier,type Hunt} from '../data/hunts';
import {MIDROOM_CHART,chartedTactic,fieldTactic} from '../data/midroomTactics';
import {districtCombat,flankingReserve,marchingChief} from '../data/regionalEncounters';
import {COMPANY_ROSTER,isMustered,musterRoom,routFormation} from '../data/roomFormations';
import {VAULT_AFFIXES} from '../data/vaultEnemies';
import {districtFoes,withDistrictRoster,REGIONAL_CHART,SLING,SOUNDING,CARE,FIELD_MED,ROPE_COPY,type DistrictService} from '../data/districtRoster';
import {districtStation,townForgeBonus} from '../data/districtDesks';
import {CLOTH_CHART,CLOTH_WORD,CLOTH_WALKED,whiteClothBrief,whiteClothDelivered,whiteClothEligible,whiteClothEpilogue,withWhiteClothStair} from '../data/whiteClothPassage';
import {crewPosition,signalPosition,fieldKey,fieldTask,homeKey,rescuedThisRun,sentKey,errandAtPost,workOrders} from './homecoming';
import {giveKeepsake} from './townKeepsakes';
import {RIVER_STOPS,nextRiverRescue,riverCount,riverReplyFlags,riverRecord,riverRescueCleared,riverFieldClaim,RIVER_FIELD_EDITION,type RiverReply} from './riverWatch';
import {riverRoomKey,riverRescueRoom,riverObjectOrdinal,riverLane,riverGift,riverForging,riverTideLow,withRiverRooms,RIVER_RESCUE_ACTIVE,RIVER_BALANCE_WINDOW} from '../data/riverRescue';
import {acceptsSkill,migrateSkillSlots} from './skillSlots';
import {setArtWeave} from './artWeave';
import type {ArtWeave} from '../shared/types';
import {content,type ChapterLine,type DungeonDefinition,type QuestDefinition} from '../data/content';
import {frontier,frontierOpen,type Frontier} from '../data/frontiers';
import {paidFlag,requestState,returnee,returnees,sentFlag} from '../data/returnees';
import {atReturnee} from '../data/returneeSpots';
import {aftermathChief,aftermathChiefName} from '../game/ai/aftermathChief';
import type {ClassId,Difficulty,CombatCheckpoint,EnemyDefinition,EnemySpawn,VisualSettings} from '../shared/types';
import type {CampaignState,CompanionTrialState,Expedition,ForgeKind,MissionStatus,ResultReason,RootImprintId,RootImprintOption,RunResult,V7TelemetrySnapshot} from './types';
import {baseSpentSP,classIds,creditItem,creditRunes,creditSP,creditXP,currentLoadout,earnedRootImprint,freshState,initialBook,professionAvailableSP,professionSpentSP,ROOT_IMPRINTS,selectedRootImprint,xpNeeded} from './progression';
import {advancedSkillsFor,findAdvancedOrPassive,PROFESSION_PASSIVES,type PathId} from '../data/advancedArts';
import {findSkillRune,unlockedRuneSlots} from '../data/skillRunes';
import {exportSaveJson,parseSaveJson} from '../save/backup';
import {backupDamagedV2,browserStorage,unchangedStorage,readRaw,writeSave,SAVE_KEY,LEGACY_KEY,vaultStorage,type SaveStorage} from '../save/storage';
import {DELVE_MODIFIERS,ENDLESS_MILESTONES,findTitle,unlockedTitlesFor} from '../data/endgame';
import {restoreCampaign} from '../save/migrate';
import {combatBalance} from '../data/combatBalance';
import {gradeRouteCovered,HUNT_CACHE,HUNT_EDITION,HUNT_ROOM,huntClaim,storyRoute,unlockedHunt} from '../data/returnHunts';
import {surveyAtDeparture,SURVEY_EDITION,SURVEY_EVIDENCE,SURVEY_ROOMS,withExpeditionSurvey,type StoryItinerary} from '../data/expeditionSurvey';
import {directionWindow,PROFESSIONS,type ProfessionId} from '../data/professions';
import {bindProfessionSkill,isProfession,repairProfessionBar,professionBar,validBar} from './professionBars';
import {CLOSET,freeLootSpace,gearPower,type PageId} from './gear';
import {hybridOutfit} from './hybridOutfit';
import {uniteStoryGear,storyDefinition,storySlot,acceptsGearFor,bagOccupancy,outfitSlots,syncStoryMirrors,switchStoryWeapon} from './storyGear';
import {smeltingCost,temperPlan,type Temper} from './attunement';
import {batchSalvageGear,claimOverflowGear,craftCodexMythic,enhanceGear,equipBestGear,equipGear,gearFromRun,gearName,grantGearLoot,inheritGear,inscribeGear,rerollGearAffix,salvageCodexShards,salvageGear,toggleLockGear,unequipGear,type GearSetId,type GearSlot,type GearState} from './gear';
import {modifierOdds,EXTRA_FLIP_COST,hasSecretMerchant,rollFlipCards,secretMerchantOffers,type FlipCardDef} from './flipRewards';
import {AFFINITY_GIFTS,DAILY_BOUNTIES,affinityLevel,findTownMeal,REGIONAL_PACKS,todayKey,type DailyBounty} from '../data/townLife';
import {GEAR_RULES,GEAR_SLOTS,type RelicOath} from '../data/gearConfig';
import {acceptBoon,BOON_RULES,draftedBoons,partnerOf,VAULT_BOONS,type VaultBoon} from '../data/vaultBoons';
import {crossEdictGate,isEdictWave,recordEdictBeat} from '../data/delveEdicts';
import {recordVaultClear} from './vaultClearRecords';
import {wavePacks} from '../game/combat/encounterFlow';
import {WATCHES,markKey,awardWatch,orderCount,watchTarget,nextWatch,openWatch,towerToll,waitingAtBrazier} from '../data/tower';
import {CURRENT_DELVE_ROSTER,DELVE_BALANCE,VAULT_ID,isDelveReserveId,delveDifficulty,delveDungeon,abyssGuardians,deployDelve,isDelveMode,newDelve,nextVaultPatrol,scoreDelve,type DelveMode,type DelveRun,type VaultDungeon} from '../data/delves';
import {PROLOGUE_CAGE_ID,PROLOGUE_DUNGEON,PROLOGUE_DUNGEON_ID,PROLOGUE_FOE_NAMES,XIAOHE_CHARM_ID} from '../data/prologue';
import {
  SHARED_DAWN_KEEPER,
  SHARED_DAWN_LINES,
  V7_OATH_RULES,
  CORE_TOWN_NPC_IDS,
  bondVisit,
  chronicleAnswerKey,
  computeSharedDawnStatus,
  sharedDawnPrereqsMet,
  type CoreTownNpcId,
  type SharedDawnStatus,
  type V7OathActId,
} from '../data/v7NarrativeCore';
import {V7_COMPANIONS,companionBondTier,deriveCompanionTrialState,type PartnerBondTier} from '../data/v7Companions';
import {V7_ARENA_EDITION,findCursedBargain,type RoomArchetype} from '../data/v7ArenaMechanics';
import {findKeystoneRune} from '../data/v7BuildSystem';
import {
  ASHEN_VOW_MAP,
  OATH_BRANCH_ECHOES,
  VOW_HEAT_MILESTONES,
  computeVowHeat,
  isTrueAetherUnlocked,
  vowDropBonusPct,
  vowRank,
  type AshenVowId,
  type AshenVowSelection,
} from '../data/v7Endgame';

export function grantStarterBodyArts(state:CampaignState,isPrologue=false){
  const path=state.profession??state.classId;
  state.flags['starter.'+path]=true;
  if(isPrologue&&!state.profession)state.flags.prologueLoan=state.classId;
  if(state.profession&&isProfession(state.profession)){
    const job=state.profession,arts=advancedSkillsFor(job),base=PROFESSIONS[job].skills;
    const adv1=arts[0],adv2=arts[1];
    const books={...(state.professionBooks??{})};
    const book={...(books[job]??{skills:{},passives:{},spent:0}),skills:{...(books[job]?.skills??{})}};
    if(adv1)book.skills[adv1.id]=Math.max(1,book.skills[adv1.id]||0);
    if(adv2)book.skills[adv2.id]=Math.max(1,book.skills[adv2.id]||0);
    books[job]=book;state.professionBooks=books;
    const ult=base.find(s=>s.ultimate)!;
    const bar=[base[0].id,base[1].id,adv2?.id??base[2].id,adv1?.id??base[3].id,ult.id];
    state.professionBars={...(state.professionBars??{}),[job]:bar};
    return;
  }
  const cls=state.classId,book=state.books[cls],arts=advancedSkillsFor(cls);
  const adv1=arts[0],adv2=arts[1];
  if(adv1)book.skills[adv1.id]=Math.max(1,book.skills[adv1.id]||0);
  if(adv2)book.skills[adv2.id]=Math.max(1,book.skills[adv2.id]||0);
  if(cls==='swordsman'){
    // Keep U/I/O (all 3 have 2-stage recasts) and swap detached P reed_wave for hold-release 焚影拔刀斩.
    if(adv1)book.equipped[3]=adv1.id;
    if(isPrologue&&content.skills.oath_wake){
      book.skills.oath_wake=Math.max(1,book.skills.oath_wake||0);
      book.equipped[4]='oath_wake';
    }
  }else if(cls==='mage'){
    if(adv2)book.equipped[2]=adv2.id;
    if(adv1)book.equipped[0]=adv1.id;
    if(isPrologue&&content.skills.falling_sun){
      book.skills.falling_sun=Math.max(1,book.skills.falling_sun||0);
      book.equipped[4]='falling_sun';
    }
  }
}

const LAST_BLAST='last_cinder_pending';
const lampQuest='q1',lampDungeon='rootcourt',lampRoom='hollow';
const rootTrialRoom='path',rootTrialMark='root_imprint_trial_closed',rootTrialUse='root_imprint_trial_used';
const lampObject='seventh_lamp_rescue',lampHomeFlag='seventhLampHome';
const bellQuest='q2',bellDungeon='belltower',bellRoom='vestry';
const bellObject='bell_roll_note',bellProof='bell_roll_original',bellClaim='proof:belltower:original';
const tideQuest='q3',tideDungeon='tidalwell',tideRoom='jetty';
const tideLamp='tide_ferry_lamp',tideFerryHome='tideFerryHome';
export interface ExpeditionBrief { readonly title:string; readonly detail:string }

// Each captain uses the actual ambient troops in its room: a bond makes
// killing the escort valuable, an aura rewards separating the formation.
const captains:Partial<Record<Frontier['elite'],[string,NonNullable<EnemyDefinition['affixes']>]>>={
  cinderbow:['倒灯猎手',['snare_chain','aegis_aura']],rootguard:['活甲缠根骑士',['tether_twin','rebound_shell']],
  wick_choirmaster:['断索司铃',['aegis_aura','cinder_martyr']],bellsentinel:['谢幕执刑人',['rebound_shell','snare_chain']],
  moon_fork:['拦河双叉',['tether_twin','snare_chain']],tidepriest:['逆潮咏者',['rebound_shell','cinder_martyr']],
  icecharger:['逐烽领兽',['snare_chain','cinder_martyr']],bonewyrm:['折牙翼龙',['aegis_aura','tether_twin']],
  moltenarcher:['引火弩卫',['tether_twin','cinder_martyr']],suncolossus:['执锤巨卫',['aegis_aura','rebound_shell']],
  starseer:['抹字观星人',['tether_twin','rebound_shell']],oathbreaker:['蚀冠禁军',['snare_chain','aegis_aura']],
};
export function frontierChiefName(site:Frontier):string{
  const captain=crossingChiefName(site.id);
  if(captain)return captain;
  const chapter=chronicle(site.id);
  const night=nightHunt(site.id);
  if(night)return night.captain;
  if(chapter)return chapter.captain;
  if(returnee(site.id))return aftermathChiefName(site);
  return captains[site.elite]?.[0]??content.enemies[site.elite].name;
}
function frontierChief(site:Frontier,run:Expedition):EnemyDefinition{
  const guard=crossingChief(site,run);
  if(guard)return guard;
  const chapter=chronicle(site.id);
  const night=nightHunt(site.id);
  if(night)return nightChief(night,run);
  if(chapter)return chronicleChief(chapter,run);
  if(returnee(site.id))return aftermathChief(site,run);
  const body=content.enemies[site.elite];
  const traits=captains[site.elite]?.[1]??['tether_twin','rebound_shell'] as const;
  // Removing the source of a ward trades it for a faster, exposed captain.
  // The first completed mirror fixes which ward survives on the star terrace.
  const broken=site.deep&&run.events.frontierRisk;
  const quick=broken?VAULT_AFFIXES.swift:undefined;
  const weight=(run.difficulty==='challenge'?1.32:run.difficulty==='explore'?.8:1)+Math.min(.9,Math.max(0,run.entryLevel-site.level)*.048);
  return {...body,...districtCombat[body.id],name:frontierChiefName(site),elite:true,tier:'elite',drilled:run.difficulty!=='explore',
    affixes:quick?[traits[run.events.duskMirror?1:0],'swift']:traits,
    speed:quick?body.speed*quick.speed:body.speed,
    moves:quick?body.moves.map(m=>({...m,windup:m.windup*quick.windup})):body.moves,
    hp:Math.round(body.hp*(body.tier==='elite'?1.85:3.6)*weight),
    poise:Math.round(Math.max(74,body.poise*1.38)),scale:Math.min(1.55,body.scale*1.12)};
}

export const VAULT_IMPORT_RECEIPT='vault.import.v6';

export class Campaign {
  private vaultCache?:{run:DelveRun;origin:string;dungeon:VaultDungeon;rooms:Map<string,EnemySpawn[]>};
  private listeners=new Set<()=>void>();
  private loadedRecord?:CampaignState;
  constructor(public state:CampaignState=freshState(),private storage:SaveStorage|null=browserStorage()){uniteStoryGear(state,true);}
  static create(classId:ClassId='swordsman',difficulty:Difficulty='standard',storage:SaveStorage|null=browserStorage()){return Campaign.newGame(classId,difficulty,storage);}
  static newGame(classId:ClassId='swordsman',difficulty:Difficulty='standard',storage:SaveStorage|null=browserStorage()):Campaign{
    const g=new Campaign(freshState(classId,difficulty),storage);g.save();return g;
  }
  static newPrologueGame(classId:ClassId='swordsman',difficulty:Difficulty='standard',storage:SaveStorage|null=browserStorage(),profession?:ProfessionId):Campaign{
    const state=freshState(classId,difficulty);
    if(isProfession(profession)&&PROFESSIONS[profession].baseClass===classId)state.profession=profession;
    grantStarterBodyArts(state,true);
    const g=new Campaign(state,storage);
    g.startExpedition(PROLOGUE_DUNGEON,difficulty);
    return g;
  }
  static newVaultGame(classId:ClassId,difficulty:Difficulty,storage:SaveStorage|null,profession?:ProfessionId):Campaign|null{
    const previous=restoreCampaign(readRaw(storage,SAVE_KEY),null),state=freshState(classId,difficulty);
    if(previous?.huntRecords)state.huntRecords=previous.huntRecords;
    if(previous?.vaultClearRecords)state.vaultClearRecords=previous.vaultClearRecords;
    if(isProfession(profession)&&PROFESSIONS[profession].baseClass===classId)state.profession=profession;
    grantStarterBodyArts(state,false);
    const g=new Campaign(state,storage);
    return g.enterDelve('dungeon',difficulty)?g:null;
  }
  static load(storage:SaveStorage|null=browserStorage()):Campaign|null{
    const data=readRaw(storage,SAVE_KEY),current=restoreCampaign(data,null),state=current||restoreCampaign(null,readRaw(storage,LEGACY_KEY));
    if(!state)return null;
    if(storage&&!current){
      try{const broken=storage.getItem(SAVE_KEY);if(broken!==null)backupDamagedV2(storage,broken);}
      catch{return new Campaign(state,null);}
    }
    const g=new Campaign(state,storage);
    // Reading valid v2 data is not a save action. Migrate its view in memory;
    // only the next real checkpoint writes the new 4+1 layout.
    if(current)g.loadedRecord=data as CampaignState;
    else g.save();
    return g;
  }
  static hasSave(storage:SaveStorage|null=browserStorage()):boolean{return !!restoreCampaign(readRaw(storage,SAVE_KEY),readRaw(storage,LEGACY_KEY));}
  static mergeVaultIntoMain(mainStore:SaveStorage|null=browserStorage(),vStore:SaveStorage|null=vaultStorage(mainStore),oneTime=false){
    const target=unchangedStorage(mainStore);
    const state=restoreCampaign(readRaw(target,SAVE_KEY),readRaw(target,LEGACY_KEY));
    const vaultState=restoreCampaign(readRaw(vStore,SAVE_KEY),readRaw(vStore,LEGACY_KEY));
    if(!state||!vaultState||!target)return null;
    const main=new Campaign(state,target);
    if(state.claims[VAULT_IMPORT_RECEIPT])return {mergedItems:0,mergedRunes:0,mergedSeals:0,mergedMaterials:0,mergedBest:false,pending:false};
    let pending=false;
    const tag='vault-merge:balance';
    // A settings change or a new room changes revision, but neither earns
    // the whole vault balance again. Keep the watermark on the receiving save.
    const oldReceipt=Object.keys(main.state.claims).some(k=>k.startsWith('vault-merge:'));
    const transfer=(kind:string,total:number,room=Number.MAX_SAFE_INTEGER)=>{
      const key='vault.paid.'+kind,last=Number(main.state.flags[key]??(oldReceipt&&!main.state.claims[tag]?total:0));
      const paid=Number.isSafeInteger(last)&&last>=0?last:0;
      const delta=Math.min(Math.max(0,total-paid),Math.max(0,room));
      if(total>paid+delta)pending=true;
      main.state.flags[key]=String(paid+delta);
      return delta;
    };
    let mergedItems=0,mergedRunes=0,mergedBest=false;
    const mg=main.state.gear??{version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:0}};
    const seen=new Set([...mg.items.map(i=>i.id),...(mg.overflow??[]).map(i=>i.id)]);
    const vg=vaultState.gear;
    if(vg){
      const nextItems=[...mg.items],nextOver=[...(mg.overflow??[])];
      for(const it of [...vg.items,...(vg.overflow??[])]){
        if(it.storyId){
          const src=storyDefinition(it.storyId);if(!src)continue;
          const target=nextItems.find(p=>p.storyId===src.id);
          if(target){
            if(it.level>target.level||!target.affixes&&it.affixes||it.locked&&!target.locked)nextItems[nextItems.indexOf(target)]={
              ...target,level:Math.max(target.level,it.level),...(!target.affixes&&it.affixes?{affixes:{...it.affixes}}:{}),...(it.locked?{locked:true}:{})};
            continue;
          }
          const root='story:'+src.id;let fresh=root,seq=0;while(seen.has(fresh))fresh=root+'#'+(++seq);
          seen.add(fresh);nextItems.push({...it,id:fresh});main.state.inventory[src.id]=Math.max(1,main.state.inventory[src.id]??0);mergedItems++;continue;
        }
        const mid='v:'+it.id;
        const imported='vault.item.'+it.id;
        if(seen.has(mid)){main.state.claims[imported]=true;continue;}
        if(main.state.claims[imported])continue;
        seen.add(mid);
        const copy={...it,id:mid};delete copy.legacyStory;
        if(bagOccupancy({items:nextItems})<GEAR_RULES.capacity){nextItems.push(copy);mergedItems++;}
        else if(nextOver.length<GEAR_RULES.overflowCapacity){nextOver.push(copy);mergedItems++;}
        else {pending=true;continue;}
        main.state.claims[imported]=true;
      }
      main.state.gear={...mg,items:nextItems,...(nextOver.length?{overflow:nextOver}:{}),
        materials:{iron:mg.materials.iron+transfer('iron',vg.materials.iron,GEAR_RULES.maxMaterials-mg.materials.iron),
          dust:mg.materials.dust+transfer('dust',vg.materials.dust,GEAR_RULES.maxMaterials-mg.materials.dust),
          cores:mg.materials.cores+transfer('cores',vg.materials.cores,GEAR_RULES.maxMaterials-mg.materials.cores)}};
    }
    uniteStoryGear(main.state);
    mergedRunes=transfer('runes',vaultState.runes);
    if(mergedRunes)creditRunes(main.state,mergedRunes);
    if(vaultState.huntBest)main.state.huntBest=Math.max(main.state.huntBest??0,vaultState.huntBest);
    if(vaultState.vaultPatrolClears)main.state.vaultPatrolClears=Math.max(main.state.vaultPatrolClears??0,vaultState.vaultPatrolClears);
    const seals=transfer('seals',vaultState.huntSeals??0,99999-(main.state.huntSeals??0));
    if(seals)main.state.huntSeals=(main.state.huntSeals??0)+seals;
    if(vaultState.codex?.length){main.state.codex=[...new Set([...(main.state.codex??[]),...vaultState.codex])];}
    if(vaultState.delveRecords){
      const mb=main.state.delveRecords?.endlessBest??0,vb=vaultState.delveRecords.endlessBest;
      if(vb>mb){main.state.delveRecords={...(main.state.delveRecords??{endlessBest:0}),endlessBest:vb};mergedBest=true;}
    }
    main.state.claims[tag]=true;
    if(oneTime&&!pending)main.state.claims[VAULT_IMPORT_RECEIPT]=true;
    main.state.revision++;
    // Persist both the payout and its receipts in one localStorage write.
    if(!main.save())return null;
    const m=main.state.gear?.materials;
    const mergedMaterials=m?m.iron+m.dust+m.cores-mg.materials.iron-mg.materials.dust-mg.materials.cores:0;
    return {mergedItems,mergedRunes,mergedSeals:seals,mergedMaterials,mergedBest,pending};
  }
  snapshot=():CampaignState=>this.state;
  subscribe=(listener:()=>void):(()=>void)=>{this.listeners.add(listener);return ()=>{this.listeners.delete(listener);};};
  save():boolean{
    const saved=writeSave(this.state,this.storage);
    if(saved)this.loadedRecord=undefined;
    return saved;
  }
  private commit(){this.state={...this.state,revision:this.state.revision+1};this.save();for(const fn of this.listeners)fn();}
  getLoadout(training=false){
    const loadout=currentLoadout(this.state,training);
    const partnerTier=loadout.assistJob?companionBondTier(this.state,loadout.assistJob):undefined;
    const npcBlessing=activeV7NpcBlessing(this.state)??undefined;
    const keystoneId=this.activeKeystone();
    const equippedWeaponId=this.state.gear?.equipped.weapon;
    const equippedWeapon=equippedWeaponId?this.state.gear?.items.find(it=>it.id===equippedWeaponId):undefined;
    const weaponForm=equippedWeapon?.slot==='weapon'?equippedWeapon.form:undefined;
    const bargains=!training&&this.state.route==='dungeon'?this.state.run?.bargains:undefined;
    const runVows=!training&&this.state.route==='dungeon'?this.state.run?.ashenVows:undefined;
    let stats=loadout.stats,passives=loadout.passives,maxFlasks=loadout.maxFlasks;
    const scarceRank=vowRank(runVows,'scarce_flasks');
    if(scarceRank>0)maxFlasks=Math.max(1,maxFlasks-scarceRank);
    if(bargains?.length){
      if(bargains.includes('flask_for_boon')){
        maxFlasks=Math.max(1,maxFlasks-1);
        stats={...stats,cdr:Math.min(.55,(stats.cdr??0)+.08)};
      }
      if(bargains.includes('blood_debt')){
        stats={...stats,maxHp:Math.max(50,Math.round(stats.maxHp*.75)),critDamage:(stats.critDamage??1.5)+.3};
        passives={...passives,leech:(passives.leech??0)+.12};
      }
    }
    return {
      ...loadout,
      stats,
      passives,
      maxFlasks,
      ...(partnerTier?{partnerTier}:{}),
      ...(npcBlessing?{npcBlessing}:{}),
      ...(keystoneId?{keystoneId}:{}),
      ...(weaponForm?{weaponForm}:{}),
    };
  }
  nextLevelXP(){return xpNeeded(this.state.level);}
  currentTown(){return content.towns[this.state.town];}
  townNews():string{
    const town=this.currentTown(),here=Object.values(content.quests).filter(q=>q.town===town.id);
    const paid=here.filter(q=>this.missionStatus(q.id)==='complete');
    const after=paid.map(q=>content.contractAftermath[q.id]||this.questText(q.id));
    if(town.id==='sanctuary'&&this.seventhLampHome()&&!paid.some(q=>q.id===lampQuest))
      after.push('小禾已经回到第七扇窗边，窗灯重新亮了。');
    if(town.id==='greyharbor'&&this.missionStatus(bellQuest)==='ready')after.push(this.questText(bellQuest));
    else if(town.id==='greyharbor'&&this.bellRollRecovered()&&!paid.some(q=>q.id===bellQuest))
      after.push('第十三响的原页在你的行囊里。拿到声誓印，弦生就能把封港的事逐一说清。');
    if(town.id==='moonquay'&&this.state.flags[tideFerryHome]===true&&this.missionStatus(tideQuest)==='ready')after.push(this.questText(tideQuest));
    const localChapter=town.id==='sanctuary'?lampDungeon:town.id==='greyharbor'?bellDungeon:town.id==='moonquay'?tideDungeon:null;
    const localChange=localChapter===lampDungeon?this.seventhLampHome():localChapter===bellDungeon?this.bellRollRecovered():false;
    if(localChapter&&(this.state.clears[localChapter]||localChange)){
      const brief=this.expeditionBrief(localChapter);if(brief)after.push(brief.detail);
    }
    for(const chapter of content.chronicles){
      const choice=this.state.flags['chronicle_'+chapter.id];
      if(typeof choice==='string'&&here.some(q=>content.dungeons[q.dungeon].region===chapter.region)){
        const telling=content.chronicleAftermath[chapter.id]?.[choice];if(telling)after.push(telling);
      }
    }
    if(!after.length&&town.id==='sanctuary'&&this.state.flags.prologueRescued)
      return this.seventhLampHome()?'小禾把灯挂回了窗下。':'小禾在炉边等你。第七盏灯留在炭窑下路的树洞里。';
    return after.length?after.join(' '):town.rumor;
  }
  private currentVault(){
    const run=this.state.run;
    if(!run?.delve)return;
    if(this.vaultCache?.run!==run.delve||this.vaultCache.origin!==run.origin){
      this.vaultCache={run:run.delve,origin:run.origin,dungeon:delveDungeon(run.delve,run.origin,run.difficulty,run.ashenVows),rooms:new Map()};
    }
    return this.vaultCache;
  }
  currentDungeon(){
    const run=this.state.run;if(!run)return null;
    if(run.dungeon===PROLOGUE_DUNGEON_ID)return PROLOGUE_DUNGEON;
    const site=frontier(run.dungeon);
    if(site)return site;
    const base=content.dungeons[run.dungeon];
    const chart=base&&withExpeditionSurvey(storyRoute(base,run.returnHuntEdition),run.surveyEdition);
    return this.currentVault()?.dungeon??(chart?withRiverRooms(withDistrictRoster(withWhiteClothStair(chart,run.events[CLOTH_CHART]===true&&whiteClothDelivered(this.state)),run.events),this.state,run.events):null);
  }
  districtService(action:DistrictService,enabled=true):boolean{
    const st=this.state,desk=districtStation(st.town,action),pos=desk&&this.currentTown().peoplePositions[desk],p=st.townPosition;
    if(!pos||st.route!=='town'||Math.hypot(p.x-pos.x,(p.y-pos.y)*1.35)>=122)return false;
    const key=action==='rope'?SLING:action==='sounding'?SOUNDING:CARE;
    if(action==='care'&&st.claims['district:medicine'])return false;
    if((st.flags[key]===true)===enabled)return false;
    st.flags[key]=enabled;this.commit();return true;
  }
  meetReturnee(id:string):boolean{
    const s=this.state,p=returnees.find(person=>person.id===id);
    if(!p||s.route!=='town'||s.run||!atReturnee(s,p))return false;
    const status=requestState(s,p);
    if(status==='waiting')s.flags[sentFlag(p)]=true;
    else if(status==='ready'){
      const gear:GearState=s.gear??{version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:0}};
      if(gear.materials.cores>=GEAR_RULES.maxMaterials)return false;
      s.flags[paidFlag(p)]=true;
      s.gear={...gear,materials:{...gear.materials,cores:gear.materials.cores+1}};
      s.codexShards=(s.codexShards??0)+3;
    }else return false;
    this.commit();return true;
  }
  canDeliverClothWord():boolean{
    return whiteClothEligible(this.state)&&!whiteClothDelivered(this.state)&&this.atQuestDesk(content.quests.q2,true,'scribe');
  }
  deliverClothWord():boolean{
    if(!this.canDeliverClothWord())return false;
    this.state.claims[CLOTH_WORD]=true;this.commit();return true;
  }
  bellRollRecovered():boolean{return this.state.claims[bellClaim]===true;}
  seventhLampHome():boolean{return this.state.flags[lampHomeFlag]===true;}
  seventhLampRescuedInRun():boolean{
    const r=this.state.run;return r?.dungeon===lampDungeon&&!!r.events[lampObject]&&!!r.events.escorted;
  }
  dispatchCrew(id:string,vault=false):boolean{
    const s=this.state,p=errandAtPost(s,id,vault),pos=s.townPosition;
    if(s.route!=='town'||!p?.target||s.flags[sentKey(p)]||s.flags[homeKey(p)]||
      !(Math.hypot(pos.x-crewPosition.x,(pos.y-crewPosition.y)*1.35)<=115))return false;
    s.flags[sentKey(p)]=true;this.commit();return true;
  }
  fulfillOrder(desk:string,id:string):boolean{
    const s=this.state;
    if(s.route!=='town'||!s.gear)return false;
    const q=workOrders(s,desk).find(order=>order.id===id);
    const pos=this.currentTown().peoplePositions[desk],m=s.gear.materials;
    if(!pos||!q||q.locked||q.claimed||!(m[q.stock]>=q.amount)||
        !(Math.hypot(pos.x-s.townPosition.x,(pos.y-s.townPosition.y)*1.35)<=125)||
        !creditRunes(s,-q.cost))return false;
    s.claims[q.id]=true;
    s.gear={...s.gear,materials:{...m,[q.stock]:m[q.stock]-q.amount}};
    s.codexShards=(s.codexShards??0)+1;
    this.commit();return true;
  }
  signalCrew(position:{x:number;y:number;hp:number}){
    const s=this.state,r=s.run,p=fieldTask(s,r);
    if(!r||s.route!=='dungeon'||!p||r.events[fieldKey(p)]||r.events[LAST_BLAST]||!(position.hp>0)||
       !(Math.hypot(position.x-signalPosition.x,(position.y-signalPosition.y)*1.5)<=115))return;
    // Record only the signal here. A retreat never brings the missing people home.
    r.events[fieldKey(p)]=true;this.commit();return p;
  }
  currentRoomTactic(){const r=this.state.run;return r?chartedTactic(r.dungeon,r.room,r.events):undefined;}
  currentRoom(){
    const d=this.currentDungeon();
    let r=d?.rooms.find(room=>room.key===this.state.run?.room);
    if(!r)return null;
    if(d?.id===lampDungeon&&r.key==='path'&&this.rootImprint()){
      // Same enemies and payouts, a paired formation where either imprint has a use.
      return {...r,waves:false,rewardScale:undefined,name:'拾炭小径 · 回响试印',feature:'荆犬与亡卒一同拦路',
        foes:[{type:'ashbone',x:704,y:435,pack:0},{type:'thornhound',x:773,y:473,pack:0}]};
    }
    if(d?.id===lampDungeon&&r.key===lampRoom&&this.seventhLampHome()){
      // This is a return trip to an evacuated room, not a respawned hostage.
      return {...r,waves:false,rewardScale:undefined,name:'藏灯树洞 · 余响',feature:'留下的白布与伏兵',objects:undefined,escort:undefined,
        foes:[{type:'rootguard',x:755,y:472,pack:0},{type:'cinderbow',x:953,y:397,pack:1}]};
    }
    if(d?.id===lampDungeon&&r.key===lampRoom&&this.state.flags.prologueRescued&&r.escort){
      // Same locks, escort progress and reward ledger. Only the lamp was left behind.
      r={...r,feature:'护送第七盏窗灯',escort:{...r.escort,body:'window-lamp',name:'第七盏窗灯'},
        objects:r.objects?.map(o=>o.id===lampObject?{...o,name:'解开笼锁 · 取回窗灯',message:'灯芯还热着。沿白布护送窗灯，再去打断赫尔的根誓。'}:o)};
    }
    if(d?.id===bellDungeon&&r.key===bellRoom&&this.bellRollRecovered()&&!this.state.run?.events[bellObject]){
      // Once retrieved, retain the same encounter and room ID without resetting the evidence.
      return {...r,objects:undefined,feature:'已经开启的铅匣'};
    }
    if(r.reinforcements&&this.state.run?.chapterWaves){
      const foes=[...r.foes.map(foe=>({...foe,pack:0})),...r.reinforcements];
      const scale=(stat:'xp'|'reward')=>{
        const sum=(members:readonly (typeof foes[number])[])=>members.reduce((n,member)=>n+content.enemies[member.type][stat],0);
        return sum(r.rewardBasis??r.foes)/Math.max(1,sum(foes));
      };
      return {...r,foes,waves:true,rewardScale:{xp:scale('xp'),runes:scale('reward')}};
    }
    return r.legacyFoes&&!this.state.run?.chapterOneWaves?{...r,foes:r.legacyFoes,waves:false,rewardScale:undefined}:r;
  }
  currentBook(){return this.state.books[this.state.classId];}
  missionStatus(id:string):MissionStatus{
    const q=content.quests[id];if(!q)return 'locked';
    return this.state.quests[id]||(!q.requires||this.state.quests[q.requires]==='complete'?'available':'locked');
  }
  questText(id:string):string{
    const q=content.quests[id];if(!q)return '';
    const status=this.missionStatus(id);
    if(id===bellQuest){
      const recovered=this.bellRollRecovered();
      if(status==='ready')return recovered
        ?'声誓印已经取下，第十三响原页上还留着二十九个名字。把两样带回灰港交给弦生。'
        :'交声誓印可解封水路；想让弦生同时抄录东岸名单，请先到铅封衣室取原页。交完仍可回访取回原页，但这次抄录不会补做。';
      if(status==='complete'){
        const reason='弦生说：西桥还在过人，东桥却已经塌了。埃瑟让伊瑟尔扣住第十三响，免得人群折向东桥。';
        const consequence=this.state.flags.bellRollFiled===true
          ?'弦生照着原页，把东岸二十九人的名字抄到了另一张纸上。封港链已解，船可以驶向沉月水都。'
          :recovered?'封港链已解。第十三响原页也已找回，东岸二十九人的名字留在你的行囊里。':q.report;
        return reason+consequence;
      }
      if(status==='active'&&whiteClothDelivered(this.state))return recovered
        ?'原页已经收好。铅封衣室清场后，下门白布搬钟梯直达第十三钟室；上门也仍能走。带回声誓印，再找弦生交付。'
        :'小禾的口信送到了。墓市走下门，进铅封衣室取回原页；清场后可走下门白布侧梯直上钟室，也可照旧走唱席。';
      if(status==='active'&&recovered)return '第十三响的原页已经找回。穿过无字唱席，把声誓印从伊瑟尔手中取回。';
    }
    if(id==='lantern_book'){
      if(status==='ready')return '你护着阿满到了登船栈桥，也打退了盐灯看守。回灯船市集找织沫交付。';
      if(status==='complete'){
        const st=this.state,scarf=st.inventory.salt_scarf>0&&st.equipment.charm!=='salt_scarf'
          ?' 渡水短巾已入行囊，可按 B 换装。':'';
        const shard=st.claims['quest:lantern_book']&&q.reward.shards?' 这趟报酬另有 '+q.reward.shards+' 枚余铁碎片。':'';
        const price=st.flags.merchantFriend===true?' 行商·九枚按老朋友的价钱收，货品九折。':'';
        return q.report+scarf+shard+price;
      }
    }
    if(id===tideQuest&&this.state.flags[tideFerryHome]===true){
      if(status==='ready')return '无名小码头的灯已经亮起，灯舟直通退潮庭。带着忆誓印回灯船市集，向织沫报告。';
      if(status==='complete')return q.report+' 无名小码头的灯还亮着。织沫从此多留一只空灯舟，等还记得回岸路的人。';
    }
    if(id===lampQuest&&this.state.flags.prologueRescued){
      if(status==='active')return '小禾已在守火庭。炭窑上门直达赫尔，下门可找回第七盏窗灯。打断根誓，把根誓印交给璃灯。';
      if(status==='ready')return this.seventhLampHome()?'小禾点亮了第七扇窗。把根誓印交给璃灯。':'把根誓印交给璃灯。第七盏窗灯还在炭窑下路的树洞里。';
    }
    if(status!=='ready'&&status!=='complete')return q.brief;
    if(status==='ready'&&q.returnObjective)return q.returnObjective;
    if(id!==lampQuest)return q.report;
    if(this.seventhLampHome())return status==='ready'
      ?'小禾沿着白布回到守火庭，第七盏窗灯又亮了。把根誓印带给璃灯。'
      :'第七盏窗灯重新亮起。小禾在窗下替夜归的人系白布，灰港的船也能离岸了。';
    return status==='ready'
      ?'拦路的根断了。可第七扇窗还黑着。把根誓印带给璃灯，也可以回藏灯树洞寻小禾。'
      :'灰港的船已经通行。第七扇窗还黑着，无碍你的行程，但藏灯树洞仍可回访。';
  }
  expeditionBrief(id:string):ExpeditionBrief|null{
    if((id!==lampDungeon&&id!==bellDungeon&&id!==tideDungeon)||!this.canEnter(id))return null;
    if(id===tideDungeon)return {
      title:this.state.flags[tideFerryHome]===true?'无名小码头 · 灯舟已归':'盐闸下门 · 可搭灯舟',
      detail:'上门走碎月水镜，迎两只溺灵和一名飞叉手。下门只有深潮咏者；击败它后走近点亮引渡灯，再走码头下门即可直渡退潮庭。每趟远征都要重新点灯。'
    };
    if(id===lampDungeon){
      if(this.seventhLampHome())return {title:'第七盏灯已点亮',detail:'小禾已回家，不再护送。炭窑上门直达赫尔；下门多打一房，藏灯树洞清场得 2 枚余烬铜扣。'};
      if(this.state.flags.prologueRescued)return {title:'炭窑下门 · 找回窗灯',detail:'小禾已经平安。上门直达赫尔，下门进藏灯树洞。清场、解锁、护送窗灯，再击败赫尔，才能点亮第七扇窗。'};
      return this.state.clears[id]
        ?{title:'还可找回小禾',detail:'再到废弃炭窑时选下门。清场后打开囚笼、护送小禾，并击败赫尔，她才能回家。'}
        :{title:'炭窑下门 · 可选救援',detail:'上门直达赫尔。下门进藏灯树洞，清场后打开囚笼，护送小禾一程。'};
    }
    if(whiteClothDelivered(this.state)&&(!this.state.run||this.state.run.dungeon!==bellDungeon||this.state.run.events[CLOTH_CHART]))
      return this.bellRollRecovered()?{title:'白布搬钟梯 · 原页已收好',detail:'原页不必再取。墓市下门进入铅封衣室，清场后下门白布梯直达钟室；上门照旧经过唱席。'}:whiteClothBrief;
    if(this.bellRollRecovered())return {
      title:this.state.flags.bellRollFiled===true?'证词已由弦生抄录':'第十三响原页已找回',
      detail:'匣子已经开启。墓市上门回廊清场得 1 枚碎钟片；下门铅封衣室有精英，清场得 2 枚。两路都通无字唱席。'
    };
    return this.state.clears[id]
      ?{title:'还可找回原页',detail:'回到封蜡墓市时选下门。铅封衣室清场后，靠近案台取回原页。'}
      :{title:'墓市下门 · 可取证词',detail:'上门经抄钟回廊。下门进铅封衣室，清场后靠近案台取回原页。'};
  }
  nextMainQuest(){return Object.values(content.quests).find(q=>!q.side&&this.missionStatus(q.id)!=='complete')||null;}
  private chapterLine(line:ChapterLine):string{
    if(typeof line==='string')return line;
    const recorded='claim' in line?this.state.claims[line.claim]:this.state.flags[line.flag];
    return recorded===true?line.whenTrue:line.text;
  }
  chapterWitness(){
    const {route,result}=this.state;
    if(route!=='results'||!result||result.delve||frontier(result.dungeon)||!result.first||result.reason!=='victory'||this.missionStatus(result.mission)!=='ready')return null;
    const witness=content.quests[result.mission]?.conversation?.witness;
    return witness?{title:witness.title,detail:this.chapterLine(witness.detail)}:null;
  }
  chapterDialogue(host:string){
    const current=this.nextMainQuest();
    const local=(q:QuestDefinition)=>q.host===host&&q.town===this.state.town;
    const previous=current?.requires?content.quests[current.requires]:undefined;
    const status=current&&this.missionStatus(current.id);
    let line:ChapterLine|undefined;
    let destination:QuestDefinition|undefined;
    if(current&&local(current)&&current.conversation){
      if(status==='available')line=current.conversation.arrive;
      else if(status==='active'||status==='ready')line=current.conversation[status];
    }else if(current&&status==='available'&&previous&&local(previous)&&previous.conversation?.depart){
      line=previous.conversation.depart;
      if(this.atQuestDesk(previous,true,host)&&this.townUnlocked(current.town))destination=current;
    }else{
      const last=Object.values(content.quests).filter(q=>!q.side&&local(q)&&this.missionStatus(q.id)==='complete').at(-1);
      line=last?.id==='q6'&&this.state.ending?(content.endings[this.state.ending]?.keeper??(this.state.ending==='shared_dawn'?SHARED_DAWN_KEEPER:undefined)):last?.conversation?.settled;
    }
    if(host==='keeper'&&this.state.flags.prologueRescued&&!this.seventhLampHome()){
      if(current?.id==='q1'&&status==='ready')line='小禾在屋里。你先把根誓印交给我，窗灯留待下回去取。';
      if(current?.id==='q2'&&status==='available')line='小禾去码头送你了。去灰港找弦生。树洞里的灯，她说等你顺路再去取。';
    }
    return {greeting:line?this.chapterLine(line):undefined,destination};
  }
  trackedMission(){const q=content.quests[this.state.trackedQuest||''];return q&&!['locked','complete'].includes(this.missionStatus(q.id))?q:this.nextMainQuest();}
  setTownPosition(x:number,y:number,persist=false):void{
    if(this.state.route!=='town'||!Number.isFinite(x+y))return;
    this.state.townPosition={x:Math.min(this.currentTown().width-55,Math.max(55,x)),y:Math.min(536,Math.max(354,y))};if(persist)this.save();
  }
  townUnlocked(id:string){const t=content.towns[id];return !!t&&(!t.requires||this.missionStatus(t.requires)==='complete');}
  travelTown(id:string):boolean{
    if(this.state.route!=='town'||!this.townUnlocked(id))return false;
    this.state.town=id;this.state.townPosition={...content.towns[id].spawn};
    if(id==='sanctuary'&&(this.seventhLampHome()||this.state.flags.prologueRescued)){
      this.state.townPosition.x=this.currentTown().peoplePositions.keeper.x+60;
    }
    if(!this.state.visitedTowns.includes(id))this.state.visitedTowns.push(id);this.commit();return true;
  }
  atQuestDesk(q:QuestDefinition,_delivery=false,host?:string):boolean{
    if(this.state.route!=='town'||this.state.town!==q.town)return false;
    const t=this.currentTown(),p=this.state.townPosition,nearly=(v:{x:number;y:number}|undefined)=>!!v&&Math.hypot(p.x-v.x,(p.y-v.y)*1.35)<125;
    return (host==null||host===q.host)&&nearly(t.peoplePositions[q.host])||q.side&&(host==null||host==='board')&&nearly(t.board);
  }
  acceptQuest(id:string,host?:string):boolean{
    const q=content.quests[id];if(!q||this.missionStatus(id)!=='available'||!this.atQuestDesk(q,false,host))return false;
    // At Chisui's one desk, adding the flag commission isn't permission to
    // replace an already tracked main departure. Explicit tracking still wins.
    const keepMain=id==='banner_hem'&&this.state.trackedQuest==='q4'&&['active','ready'].includes(this.missionStatus('q4'));
    this.state.quests[id]='active';if(!keepMain)this.state.trackedQuest=id;this.mark('interact');this.commit();return true;
  }
  rootImprint(){return selectedRootImprint(this.state);}
  rootImprintOptions():readonly RootImprintOption[]{
    const st=this.state;
    if(!earnedRootImprint(st)||this.rootImprint())return [];
    if(st.route==='results'&&st.result?.dungeon===lampDungeon&&st.result.reason==='victory'&&st.result.first)
      return ROOT_IMPRINTS;
    return this.atQuestDesk(content.quests[lampQuest],true,'keeper')?ROOT_IMPRINTS:[];
  }
  chooseRootImprint(id:string):boolean{
    const option=this.rootImprintOptions().find(candidate=>candidate.id===id);
    if(!option)return false;
    this.state.flags.rootImprint=option.id;
    this.commit();return true;
  }
  reportQuest(id:string,host?:string):boolean{
    const q=content.quests[id],st=this.state,key='quest:'+id;
    if(!q||this.missionStatus(id)!=='ready'||!this.atQuestDesk(q,true,host)||st.claims[key])return false;
    st.claims[key]=true;st.quests[id]='complete';creditXP(st,q.reward.xp);creditRunes(st,q.reward.runes);creditSP(st,q.reward.skillPoints);
    if(q.reward.item)creditItem(st,q.reward.item);if(q.reward.shards)creditItem(st,'forge_shard',q.reward.shards);
    if(id==='lantern_book')st.flags.merchantFriend=true;
    if(id===bellQuest&&this.bellRollRecovered())st.flags.bellRollFiled=true;
    // Filing this quest only redirects the player if their tracked destination is no longer valid.
    st.trackedQuest=this.trackedMission()?.id||null;this.commit();return true;
  }
  trackQuest(id:string):boolean{if(['locked','complete'].includes(this.missionStatus(id)))return false;this.state.trackedQuest=id;this.commit();return true;}
  canEnter(id:string):boolean{
    const site=frontier(id);
    if(site)return this.townUnlocked(site.town)&&frontierOpen(site,this.state);
    const d=content.dungeons[id];
    return id===VAULT_ID||!!d&&this.townUnlocked(d.town)&&['active','ready','complete'].includes(this.missionStatus(d.mission));
  }
  prologueCageOpen():boolean{
    const {run,route}=this.state;
    return route==='dungeon'&&run?.dungeon===PROLOGUE_DUNGEON_ID&&!!run.events[PROLOGUE_CAGE_ID]&&!this.spawns().length;
  }
  completePrologueRescue(rewarded=true):boolean{
    const st=this.state;
    if(st.route!=='dungeon'||st.run?.dungeon!==PROLOGUE_DUNGEON_ID)
      return !!(rewarded&&st.route==='town'&&st.claims['prologue:reward']);
    if(rewarded)st.flags.prologueRescued=true;
    if(rewarded&&!st.claims['prologue:reward']){
      st.claims['prologue:reward']=true;
      creditXP(st,120);
      creditRunes(st,200);
      creditItem(st,'ember_vial',2);
      const gear:GearState=st.gear??{version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:0}};
      if(!gear.items.some(it=>it.id===XIAOHE_CHARM_ID)){
        gear.items=[...gear.items,{id:XIAOHE_CHARM_ID,slot:'charm',rarity:'rare',setId:'hearth',roll:.86,level:0}];
      }
      gear.equipped={...gear.equipped,charm:XIAOHE_CHARM_ID};
      gear.materials={iron:gear.materials.iron+12,dust:gear.materials.dust+4,cores:gear.materials.cores};
      st.gear=gear;syncStoryMirrors(st);
      if(this.missionStatus('q1')==='available'){st.quests.q1='active';st.trackedQuest='q1';}
      this.mark('move');this.mark('interact');
    }
    const loan=st.flags.prologueLoan;
    if(loan==='mage'||loan==='swordsman'){
      const book=st.books[loan],id=loan==='mage'?'falling_sun':'oath_wake';
      if(book.skills[id]===1){
        delete book.skills[id];
        book.equipped=book.equipped.map(key=>key===id?null:key);
      }
      delete st.flags.prologueLoan;
    }
    st.route='town';st.town='sanctuary';st.run=null;st.result=null;
    st.townPosition={x:420,y:452};
    this.commit();
    return true;
  }
  enterDungeon(id:string,difficulty:Difficulty=this.state.difficulty,itinerary?:StoryItinerary):boolean{
    const site=frontier(id),d=site??content.dungeons[id];
    if(this.state.route!=='town'||!d||!this.canEnter(id)||!content.difficulties[difficulty])return false;
    if(site&&itinerary)return false;
    if(itinerary==='hunt'&&!unlockedHunt(id,this.state)||itinerary==='survey'&&!surveyAtDeparture(id,this.state.flags))return false;
    return this.startExpedition(d,difficulty,undefined,itinerary);
  }
  canEnterBossRush():boolean{return !!this.state.ending||this.state.defeated.length>=6;}
  enterDelve(mode:DelveMode,difficulty:Difficulty=this.state.difficulty,hunt?:Hunt,band=1):boolean{
    if(this.state.route!=='town'||!isDelveMode(mode)||!content.difficulties[difficulty])return false;
    if(mode==='bossrush'&&!this.canEnterBossRush())return false;
    const run=this.prepareDelve(mode);
    if(run.mode==='tower'){
      if(!Number.isInteger(band)||band<1||band>openWatch(this.state))return false;
      run.band=band;
    }
    if(hunt){
      const checked=readHunt(hunt);
      if(!checked||run.mode!=='dungeon'||difficulty==='explore'||checked.tier>unlockedTier(this.state))return false;
      run.hunt=checked;
    }
    const activeVows=this.ashenVows();
    return this.startExpedition(delveDungeon(run,this.state.town,difficulty,activeVows),delveDifficulty(mode,difficulty),run);
  }
  private prepareDelve(mode:DelveMode){
    return nextVaultPatrol(newDelve(mode,this.state.runCounter+1),this.state.vaultPatrolClears??0);
  }
  ashenVows():AshenVowSelection{
    return {...(this.state.ashenVows??{})};
  }
  vowHeat():number{
    return computeVowHeat(this.state.ashenVows);
  }
  setAshenVow(id:AshenVowId,rank:number):boolean{
    if(this.state.route!=='town')return false;
    const def=ASHEN_VOW_MAP[id];
    if(!def)return false;
    const clamped=Math.max(0,Math.min(def.maxRank,Math.floor(rank)));
    const next:AshenVowSelection={...(this.state.ashenVows??{})};
    if((next[id]??0)===clamped)return false;
    if(clamped<=0)delete next[id];
    else next[id]=clamped;
    if(Object.keys(next).length)this.state.ashenVows=next;
    else delete this.state.ashenVows;
    this.commit();
    return true;
  }
  toggleAshenVow(id:AshenVowId):boolean{
    const def=ASHEN_VOW_MAP[id];
    if(!def)return false;
    const cur=vowRank(this.state.ashenVows,id);
    return this.setAshenVow(id,cur>=def.maxRank?0:cur+1);
  }
  clearAshenVows():boolean{
    if(this.state.route!=='town'||!this.state.ashenVows||!Object.keys(this.state.ashenVows).length)return false;
    delete this.state.ashenVows;
    this.commit();
    return true;
  }
  private settleVowMilestones(r:Expedition):void{
    const st=this.state;
    const heat=r.vowHeat??0;
    if(r.trueAether&&(r.dungeon==='hollowthrone'||r.delve?.mode==='bossrush')){
      st.trueAetherCleared=true;
    }
    if(heat<=0)return;
    st.vowBestHeat=Math.max(st.vowBestHeat??0,heat);
    for(const m of VOW_HEAT_MILESTONES){
      if(heat<m.heat||st.claims[m.id])continue;
      st.claims[m.id]=true;
      creditRunes(st,m.runes,r.earned);
      const gear:GearState=st.gear??{version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:0}};
      st.gear={...gear,materials:{...gear.materials,cores:Math.min(GEAR_RULES.maxMaterials,gear.materials.cores+m.cores),dust:Math.min(GEAR_RULES.maxMaterials,gear.materials.dust+m.dust)}};
      if(m.lockStones)st.mythicLockStones=Math.min(999,(st.mythicLockStones??0)+m.lockStones);
      if(m.unlocksOtherBranches){
        for(const b of OATH_BRANCH_ECHOES)st.flags[b.completionFlag]=true;
      }
    }
  }
  toggleDelveModifier(id:string):boolean{
    if(this.state.route!=='town'||!DELVE_MODIFIERS.some(m=>m.id===id))return false;
    const cur=[...(this.state.delveModifiers??[])];
    const idx=cur.indexOf(id);
    if(idx>=0)cur.splice(idx,1);
    else{if(cur.length>=3)return false;cur.push(id);}
    this.state.delveModifiers=cur;
    this.commit();return true;
  }
  unlockedTitles(){return unlockedTitlesFor(this.state);}
  equipTitle(id:string|null):boolean{
    if(id!==null){const t=findTitle(id);if(!t||!t.check(this.state))return false;}
    this.state.equippedTitle=id;
    this.commit();return true;
  }
  private startExpedition(d:DungeonDefinition,difficulty:Difficulty,delve?:DelveRun,itinerary?:StoryItinerary):boolean{
    const st=this.state,room=d.rooms[0].key;
    const site=frontier(d.id);
    const hunt=!delve&&itinerary!=='survey'&&unlockedHunt(d.id,st);
    const survey=!delve&&!hunt&&surveyAtDeparture(d.id,st.flags);
    st.difficulty=difficulty;st.runCounter++;st.result=null;st.route='dungeon';st.run={id:'run-'+st.runCounter,dungeon:d.id,room,origin:d.town,difficulty,
      ...(hunt?{returnHuntEdition:HUNT_EDITION}:{}),...(survey?{surveyEdition:SURVEY_EDITION}:{}),
      ...(delve?{delve}:d.chapter===1?{chapterOneWaves:true as const}:{chapterWaves:true as const}),entryLevel:st.level,path:[room],visited:[room],slain:{},roomEnemies:{},events:{},escortX:null,checkpoint:null,earned:{xp:0,runes:0,sp:0,drops:{}},maxCombo:0,damageTaken:0,seconds:0};
    // A departure fixes this encounter contract; resuming never rewrites an older room.
    st.run.events.musterBalanceV6=true;
    // Old unfinished expeditions retain exactly the attack/route timing they saved.
    // Every new departure, including a return to a previous dungeon, can use the new footwork.
    st.run.companySteps=9;
    if(d.id!==PROLOGUE_DUNGEON_ID){
      st.run.v7Arena=V7_ARENA_EDITION;
      const archetypes:Record<string,RoomArchetype>={};
      for(const rm of d.rooms)if(rm.archetype)archetypes[rm.key]=rm.archetype;
      if(Object.keys(archetypes).length)st.run.roomArchetypes=archetypes;
      const vows=st.ashenVows;
      const heat=computeVowHeat(vows);
      if(heat>0&&vows){
        st.run.ashenVows={...vows};
        st.run.vowHeat=heat;
        if(vowRank(vows,'boss_remix')>0)st.run.bossRemix=true;
      }
      if(d.id==='hollowthrone'&&isTrueAetherUnlocked(st,vows)){
        st.run.trueAether=true;
        st.run.bossRemix=true;
      }
    }
    if(!delve&&d.id!==PROLOGUE_DUNGEON_ID)st.run.events[COMPANY_ROSTER]=true;
    if(difficulty!=='explore'&&(delve?.mode==='tower'||delve?.mode==='bossrush'||
      delve?.mode==='dungeon'&&(delve.hunt||st.level>=15||st.vaultPatrolClears||difficulty==='challenge')||
      !delve&&d.chapter>1&&(difficulty==='challenge'||st.clears[d.id])))st.run.events.watchOrders=true;
    if(difficulty!=='explore'&&(delve?.mode==='dungeon'||delve?.mode==='bossrush'||delve?.mode==='tower'||!delve&&d.chapter>1&&(difficulty==='challenge'||st.clears[d.id])))st.run.events.rankedCompanies=true;
    if(difficulty!=='explore'&&(delve?.mode==='dungeon'&&st.run.events.watchOrders||delve?.mode==='tower'||delve?.mode==='endless'&&delve.gauntlet||
      !delve&&!site&&d.chapter>1))st.run.events.veteranPatrol=true;
    if(site){
      if(crossing(d.id)&&st.clears[d.id]>0&&difficulty!=='explore'){
        st.run.events.forgeHunt=true;
        if(st.clears[d.id]%2)st.run.events.firstMark=true;
      }
      if(chronicle(site.id))st.run.events[MIDROOM_CHART]=true;
      // These packs are composed by hand, including their reinforcements.
      st.run.events[REGIONAL_CHART]=true;
      if(difficulty==='challenge'||site.deep&&difficulty==='standard')st.run.events.watchOrders=true;
    }else if(!delve){
      if(d.id!==PROLOGUE_DUNGEON_ID)st.run.events.marchingReserves=true;
      st.run.events[REGIONAL_CHART]=true;
      if(d.id==='tidalwell'||d.id==='bonepass')st.run.events[MIDROOM_CHART]=true;
      if(d.id==='waxarchive'&&st.flags[SLING]===true)st.run.events[SLING]=true;
      if(d.id==='lastferry'&&st.flags[SOUNDING]===true)st.run.events[SOUNDING]=true;
      if(d.id==='bonepass'&&st.flags[CARE]===true&&!st.claims['district:medicine'])st.run.events[CARE]=true;
    }
    if(!delve&&d.id===bellDungeon&&whiteClothDelivered(st))st.run.events[CLOTH_CHART]=true;
    this.mark('map');this.commit();return true;
  }
  pillarSpawns():EnemySpawn[]{
    const run=this.state.run;
    if(!run?.delve)return [];
    const hasPillar=this.currentRoom()?.objects?.some(o=>o.id===run.room+'-abyss')||run.events['v7:bargain:ambush:'+run.room]===true;
    if(!hasPillar)return [];
    return abyssGuardians(run.delve,run.room,run.entryLevel,this.state.delveModifiers);
  }
  private allSpawns():EnemySpawn[]{
    const d=this.currentDungeon(),r=this.currentRoom();if(!d||!r)return [];
    // Field parties are hand-staged around interactables. A random marching
    // cohort or an expedition variant must never overwrite their wave contract.
    if(riverRescueRoom(r.key))return r.foes.map((foe,i)=>({id:r.key+'/mob'+i,
      definition:content.enemies[foe.type],x:foe.x,y:foe.y,pack:foe.pack,wave:true,authoredMoves:true}));
    const vault=this.currentVault();
    if(vault){
      const existing=vault.rooms.get(r.key);
      if(existing)return existing;
      const run=this.state.run!;
      const spawns=deployDelve(vault.run,vault.dungeon,r,this.state.delveModifiers,
        run.events.rankedCompanies||vault.run.mode==='endless'&&vault.run.gauntlet?{difficulty:run.difficulty,level:run.entryLevel,risk:run.events.towerRisk,staminaV9:run.companySteps===9}:undefined);
      if(vault.run.roster===CURRENT_DELVE_ROSTER){
        if(run.events.rankedCompanies)for(const spawn of spawns){
          const d=spawn.definition;
          if(!d.boss)spawn.definition={...d,drilled:true};
        }
        for(const spawn of spawns)if(spawn.definition.boss){
          // Locked at departure. Equipping a reward never scales the opponent.
          const foe=spawn.definition,delta=Math.max(0,run.entryLevel-1);
          const climb=1+Math.min(delta,30)*.099;
          const tower=vault.run.mode==='tower'?vault.run.band:0;
          const rush=vault.run.mode==='bossrush'||!!tower&&!!content.bosses[vault.dungeon.boss??''];
          const strength=rush?(run.difficulty==='challenge'?1.25:run.difficulty==='explore'?.62:.94):run.difficulty==='explore'?1.95:run.difficulty==='challenge'?4.25:3.25;
          // An intact doorway can withstand the saved opening burst. Once
          // the seal breaks, a focused counter should earn an execution.
          const guarded=!rush&&(vault.run.mode==='dungeon'||tower>0||vault.run.mode==='endless'&&vault.run.gauntlet)&&run.difficulty!=='explore';
          const stage=vault.run.mode==='dungeon'?vault.run.hunt?.tier??0:tower*.45;
          const poise=rush?3.15:guarded?8.8+stage*1.2:run.difficulty==='explore'?2:3.45;
          spawn.definition={...foe,hp:Math.round(foe.hp*strength*climb*(tower?1+(tower-1)*.092:1)),poise:Math.round(foe.poise*poise),
            ...(guarded?{reprisal:true,phaseAt:.60,phaseTwoPoise:Math.round(foe.poise*(4.8+stage*.85))}:{})};
        }
      }
      if(this.state.run?.events[r.key+'-duel']){
        const pack=1+Math.max(-1,...spawns.map(s=>s.pack));
        spawns.push(...this.pillarSpawns().map(s=>({...s,pack,wave:true as const})));
      }
      const wave=vault.run.mode==='endless'&&vault.run.gauntlet?vault.run.wave:0;
      const patrolSeed=vault.run.seed+(wave||vault.dungeon.rooms.findIndex(room=>room.key===r.key));
      const crossfire=wave>=(run.difficulty==='challenge'?10:15)&&!isEdictWave(vault.run);
      if(run.events.watchOrders||crossfire)deployOrders(spawns,patrolSeed,run.difficulty);
      // The contract bearer must remain the sole elite on an edict wave.
      if(run.events.veteranPatrol&&!r.chief&&!isEdictWave(vault.run)){
        const count=wave?(wave<2?0:wave<9?1:wave<19?2:3):
          run.difficulty==='challenge'||vault.run.mode==='tower'&&vault.run.band>=5?2:1;
        deployElitePatrols(spawns,patrolSeed+wave,run.difficulty,count);
      }
      const roster=routFormation(r,spawns,run);
      if(run.companySteps===9)for(const spawn of roster)if(!spawn.definition.boss)
        spawn.definition={...spawn.definition,individualFootwork:true};
      vault.rooms.set(r.key,roster);
      return roster;
    }
    // Formation tactics belong to the marching roster. Standalone enemies
    // and expeditions begun before regional charts keep their native moves.
    const regional=this.state.run?.events[REGIONAL_CHART],site=frontier(d.id);
    const list:EnemySpawn[]=r.foes.map((foe,i)=>{
      const body=content.enemies[foe.type];
      if(d.id===PROLOGUE_DUNGEON_ID){
        const leader=i===3;
        return {id:r.key+'/mob'+i,x:foe.x,y:foe.y,pack:foe.pack,definition:{
          ...body,name:PROLOGUE_FOE_NAMES[i]??body.name,
          hp:Math.max(45,Math.round(body.hp*(leader?.95:.62))),
          poise:Math.max(30,Math.round(body.poise*.55)),
          scale:leader?(body.scale??1)*1.24:body.scale,
          tier:'grunt',
        }};
      }
      const profile=regional&&districtCombat[foe.type];
      // Let the front rank demonstrate its original tell at the entrance.
      // Reserves and interior rooms have space to split and intercept.
      const deployment=profile&&r.key===d.rooms[0].key&&foe.pack===0
        ?(profile.visualId?{visualId:profile.visualId,windupCue:profile.windupCue}:undefined):profile;
      const authored=!!site||r.reinforcements&&r.waves&&foe.pack===0||Object.hasOwn(districtFoes,foe.type);
      return {id:r.key+'/mob'+i,definition:deployment?{...body,...deployment}:body,x:foe.x,y:foe.y,pack:foe.pack,
        ...(r.waves?{wave:true as const}:{}),...(authored?{authoredMoves:true as const}:{})};
    });
    const run=this.state.run!;
    // A survey or return-hunt edition also includes regular route rooms.
    // Keep its authored bonus rooms and timed crossings intact, but let a
    // veteran join a main-road reinforcement wave on fresh departures.
    const patrol=run.events.veteranPatrol&&!r.chief&&!!r.reinforcements&&!fieldTactic(d.id,r.key);
    const patrolSeed=this.state.runCounter+d.rooms.findIndex(room=>room.key===r.key);
    const alternate=run.surveyEdition||run.returnHuntEdition;
    const patrolCount=run.difficulty==='challenge'?2:1;
    if(run.events.marchingReserves&&!r.chief&&list.length>=3&&(!alternate||patrol)){
      const originals=list.slice(),count=alternate?patrolCount:Math.round(originals.length*.3);
      const packs=[...new Set(originals.map(f=>f.pack))].reverse();
      for(let i=0;i<count;i++){
        const pack=packs[i%packs.length],group=list.filter(f=>f.pack===pack);
        const level=Math.min(20,d.level-1);
        const definition=flankingReserve((r.key.charCodeAt(0)+i+d.chapter+(patrol?patrolSeed:0))%3,
          {hp:1+level*.17,damage:1+level*.09,speed:1});
        const x0=Math.min((r.width??1280)-120,Math.max(...group.map(f=>f.x))+96);
        const at=[395,501,448,373,528].flatMap(y=>[0,-86,-172].map(dx=>({x:x0+dx,y})))
          .find(p=>group.every(g=>Math.hypot(p.x-g.x,(p.y-g.y)*1.65)>74));
        if(at)list.push({id:r.key+'/reserve'+pack+'-'+i,pack,...at,definition,
          ...(r.waves?{wave:true as const}:{}),authoredMoves:true});
      }
      list.sort((a,b)=>a.pack-b.pack);
    }
    // Keep the original lane approach where a timed field order already
    // dictates the encounter. An early interception can bypass the hazard.
    if(run.events.rankedCompanies&&!fieldTactic(d.id,r.key)){
      for(const member of list){
        const foe=member.definition;
        const step=run.difficulty==='challenge'?1.24:1.1;
        const weight=step+Math.min(.5,Math.max(0,run.entryLevel-d.level)*.035);
        member.definition={...foe,drilled:true,hp:Math.round(foe.hp*weight),speed:foe.speed*1.07,
          damage:Math.round(foe.damage*step),moves:foe.moves.map(move=>({...move,damage:Math.round(move.damage*step)}))};
      }
    }
    const hunt=nightHunt(d.id);
    if(hunt)nightPatrol(hunt,r.key,list,run.events.frontierRisk===true);
    if(r.chief){
      const source=content.enemies[d.boss||d.elite||''];
      // A saved expedition keeps its original encounter contract until the next departure.
      const definition=d.chapter>1&&d.boss&&!this.state.run?.chapterWaves?{...source,graph:undefined}:source;
      if((hunt||chronicle(d.id))&&run.events.frontierRisk)list.length=0;
      const chief=site?frontierChief(site,run):run.events.marchingReserves&&definition.boss?
        marchingChief(definition,run.difficulty,run.entryLevel-d.level,run.events.musterBalanceV6===true):definition;
      list.push({id:r.key+'/chief',definition:chief,x:chief.boss?925:792,y:448,pack:0,chief:true,...(site?{authoredMoves:true}:{})});
      // The fork determines this duel. No automatic escort, order or reinforcement.
      if(crossing(d.id))return list.slice(-1);
    }
    const repeat=run.events.forgeHunt&&crossing(d.id);
    if(repeat)markHunt(repeat,run,r,list);
    if(patrol)deployElitePatrols(list,patrolSeed,run.difficulty,patrolCount);
    // Returnee chiefs already direct the arena through their own rituals.
    if(run.events.watchOrders&&!(r.chief&&(hunt||returnee(d.id)||chronicle(d.id)))&&!fieldTactic(d.id,r.key))
      deployOrders(list,this.state.runCounter+d.rooms.indexOf(r),run.difficulty);
    const squad=routFormation(r,musterRoom(d,r,run,list),run);
    // In a first early story entrance the paired guard/charge/frost lessons are
    // choreographed to a particular last-frame parry. Free crowd lanes begin
    // in its field rooms; the escort still deliberately screens the cart.
    const lesson=!site&&d.chapter<=3&&!this.state.clears[d.id]&&r.key===d.rooms[0].key;
    if(run.companySteps===9&&!lesson&&!r.escort)for(const spawn of squad)if(!spawn.definition.boss)
      spawn.definition={...spawn.definition,individualFootwork:true};
    return squad;
  }
  private survivors(all:EnemySpawn[]){
    const run=this.state.run,slain=run?.slain[run.room]??[];
    return all.filter(s=>!slain.includes(s.id));
  }
  spawns():EnemySpawn[]{return this.survivors(this.allSpawns());}
  roomBattle(){
    const all=this.allSpawns(),enemies=this.survivors(all),packs=wavePacks(all),first=wavePacks(enemies)[0];
    const saved=this.checkpoint()?.enemies;
    const pendingDuel=first!==undefined&&enemies.some(e=>e.pack===first&&e.id.startsWith(this.state.run?.room+'/abyss-'));
    const announceOpeningPack=first!==undefined&&(first!==packs[0]||pendingDuel)&&
      !saved?.some(e=>!e.dead&&enemies.some(s=>s.pack===first&&s.id===e.uid));
    const routCoreIds=all.filter(s=>s.routRole==='core').map(s=>s.id);
    const routSpentSource=routCoreIds.find(id=>this.state.run?.slain[this.state.run.room]?.includes(id));
    const run=this.state.run;
    const crossingSlug=run&&!this.currentRoom()?.chief?crossing(run.dungeon)?.slug:undefined;
    return {enemies,wavePacks:packs,announceOpeningPack,...(crossingSlug?{crossingSlug}:{}),
      ...(routCoreIds.length?{routCoreIds}:{}),...(routSpentSource?{routSpentSource}:{})};
  }
  recordKill(uid:string,definitionId?:string):boolean{
    return this.recordKills([{uid,definitionId}])===1;
  }
  // Multi-target attacks resolve in order, but no UI can observe or save
  // half of a single combat beat. Each foe still passes the same ledger checks.
  recordKills(kills:readonly {uid:string;definitionId?:string;fled?:true}[],awaitingBlast=false):number{
    let credited=0,defeated=0;
    for(const {uid,definitionId,fled} of kills)if(this.creditKill(uid,definitionId,awaitingBlast,!!fled)){
      credited++;if(!fled)defeated++;
    }
    if(credited){
      const run=this.state.run;
      if(run&&defeated&&isEdictWave(run.delve))recordEdictBeat(run,this.allSpawns(),defeated);
      this.commit();
    }
    return credited;
  }
  private receiveLoot(loot:ReturnType<typeof grantGearLoot>){
    const st=this.state,{item}=loot;
    st.gear=loot.gear;
    if(!item)return;
    const codex=new Set(st.codex??[]);
    if(item.uniqueEffectId)codex.add('u:'+item.uniqueEffectId);
    if(item.setId)codex.add('s:'+item.setId);
    st.codex=[...codex];
    if(loot.autoSalvaged){
      if(st.run)st.run.events.autoSalvaged=true;
      st.codexShards=(st.codexShards??0)+salvageCodexShards(item);
    }
  }
  private creditKill(uid:string,definitionId:string|undefined,awaitingBlast:boolean,fled=false):boolean{
    const st=this.state,run=st.run,d=this.currentDungeon(),r=this.currentRoom();
    if(!run||!d||!r||st.route!=='dungeon')return false;
    const spawns=this.allSpawns(),spawn=spawns.find(s=>s.id===uid);if(!spawn||definitionId&&spawn.definition.id!==definitionId)return false;
    const slain=run.slain[r.key]||(run.slain[r.key]=[]);if(slain.includes(uid))return false;
    if((r.waves||spawn.wave)&&spawns.some(s=>s.pack<spawn.pack&&!slain.includes(s.id)))return false;
    if(fled&&(spawn.routRole!=='reserve'||!spawns.some(s=>s.routRole==='core'&&slain.includes(s.id))))return false;
    slain.push(uid);if(!fled)st.kills++;
    // Count a defeated encounter, not an entrance, kill, wave, reload or a
    // visit to an already cleared room. This shares the kill ledger's commit.
    if((st.hudBattles??0)<3&&spawns.every(member=>slain.includes(member.id)))st.hudBattles=(st.hudBattles??0)+1;
    // Fleeing settles the exact billet for doors and waves, never a kill,
    // bounty, item roll, XP, execution, or a second payout after reloading.
    if(fled){
      if(!this.spawns().length){if(awaitingBlast)run.events[LAST_BLAST]=true;else this.onFinalKill(run);}
      return true;
    }
    const e=spawn.definition,bounty=e.boss?d.bossXP:e.xp;
    if(!isMustered(uid))this.bumpBounty('kill_any',1);
    const reserve=isDelveReserveId(uid);
    if(!reserve&&(e.boss||e.elite))this.bumpBounty('kill_elite',1);
    const lastGuardian=!!run.events[r.key+'-duel']&&uid.startsWith(r.key+'/abyss-')&&spawns.every(s=>slain.includes(s.id));
    if(lastGuardian){
      creditRunes(st,180,run.earned);
      if(run.delve?.mode==='dungeon'&&run.delve.hunt)run.events.huntDuel=true;
    }
    const site=frontier(d.id);
    // A district pays a single targeted relic at extraction. Killing the
    // leader while a guard survives, or dying in its blast, pays no relic.
    if(!site&&!reserve&&(run.delve||e.boss||e.elite)){
      const rarityBoost=1+Math.min(.6,(st.paragonLevel??0)*.01)+(run.delve?modifierOdds(st.delveModifiers).drop:0)+(run.vowHeat?vowDropBonusPct(run.vowHeat)/100:0)+(st.mealBuff?.includes('loot')?.25:0);
      const hunt=e.boss&&run.delve?.mode==='dungeon'?run.delve.hunt:undefined;
      const crown=hunt&&crownProgress(st.flags,hunt,run.difficulty).completes;
      const watch=e.boss&&run.delve?.mode==='tower'?WATCHES[run.delve.band-1]:undefined;
      const quarry=watch?.set??hunt?.set;
      const loot=grantGearLoot(st.gear,{runId:run.id,enemyId:uid,difficulty:run.difficulty,
        reserveLastSlot:!e.boss&&run.delve?.mode==='tower'&&(run.events.towerRisk||!!watchTarget(run)),
        targetSlot:watch&&orderCount(run)>=2?watchTarget(run):undefined,
        guaranteedMythic:crown||!!watch&&run.events.towerRisk&&(!run.events.repeatBrazier||run.difficulty==='challenge'&&orderCount(run)>=2),guaranteedEpic:lastGuardian||!!quarry,quarry,source:e.boss?'boss':e.elite?'elite':'ordinary',caster:st.classId==='mage',rarityBoost});
      this.receiveLoot(loot);
    }
    const difficulty=combatBalance.killXP[run.difficulty];
    // Allocate integer rewards by cumulative boundaries so rounding each
    // small payout cannot alter the room's total or depend on kill order.
    const cumulative=(kind:'xp'|'reward',factor:number)=>{
      let prior=0;for(const member of spawns){if(member===spawn)break;prior+=member.definition[kind];}
      return Math.round((prior+e[kind])*factor)-Math.round(prior*factor);
    };
    const scale=site?{xp:.35,runes:.25}:r.rewardScale;
    if(!reserve)creditXP(st,scale?cumulative('xp',scale.xp*difficulty):Math.max(1,Math.floor(bounty*difficulty)),run.earned);
    if(!reserve)creditRunes(st,scale?cumulative('reward',scale.runes):e.reward,run.earned);
    const paidKills=run.delve?0:slain.filter(id=>!isDelveReserveId(id)).length;
    const eliteDrop=!reserve&&(e.elite||spawn.chief),secondDrop=!reserve&&paidKills===2;
    const reinforcement=r.waves&&r.reinforcements&&spawn.pack>0;
    if(r.rewardScale&&!r.reinforcements){
      if(!reserve&&paidKills===Math.min(2,spawns.filter(o=>!isDelveReserveId(o.id)).length))creditItem(st,d.salvage,1,run.earned);
    }else if(!site&&!run.delve&&!reinforcement&&(eliteDrop||secondDrop)){
      // The vestment room and rescued Echo have a distinct elite and room
      // drop. Keep both if that elite happens to be the second kill.
      const splitsLoot=(d.id===bellDungeon&&r.key===bellRoom)||(d.id===lampDungeon&&r.key===lampRoom&&this.seventhLampHome());
      const combined=splitsLoot&&eliteDrop&&secondDrop;
      creditItem(st,d.salvage,combined?2:1,run.earned);
    }
    if(!this.spawns().length){
      if(awaitingBlast)run.events[LAST_BLAST]=true;
      else this.onFinalKill(run);
    }
    return true;
  }
  private onFinalKill(run:Expedition){
    if(run.delve?.mode==='endless'){
      const records=this.state.delveRecords??{endlessBest:0};
      const w=run.delve.wave;
      this.state.delveRecords={...records,endlessBest:Math.max(records.endlessBest,w)};
      const ms=ENDLESS_MILESTONES.find(m=>m.wave===w);
      if(ms&&!this.state.claims['endless-m:'+w]){
        this.state.claims['endless-m:'+w]=true;
        this.state.endlessMilestones=[...(this.state.endlessMilestones??[]),w];
        creditRunes(this.state,ms.runes,run.earned);
        const g=this.state.gear??{version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:0}};
        this.state.gear={...g,materials:{...g.materials,dust:g.materials.dust+ms.dust,cores:g.materials.cores+ms.cores}};
        if(ms.guaranteedEpic){
          const loot=grantGearLoot(this.state.gear,{runId:'endless-ms',enemyId:'wave-'+w,difficulty:run.difficulty,source:'boss',caster:this.state.classId==='mage',guaranteedEpic:true});
          this.receiveLoot(loot);
        }
      }
    }else if(this.currentRoom()?.chief&&(run.delve?.mode!=='bossrush'||this.currentRoom()?.exits.length===0))this.settle('victory');
  }
  // Credit drops and kills on contact, but only open exits / award victory
  // after a death ring resolves. The journal survives a checkpoint reload;
  // like other transient combat zones a blast is not replayed on re-entry.
  resolveLastBlast(){
    const run=this.state.run;
    if(!run?.events[LAST_BLAST]||this.state.route!=='dungeon')return;
    delete run.events[LAST_BLAST];
    if(!this.spawns().length)this.onFinalKill(run);
    this.commit();
  }
  chooseBoon(id:VaultBoon):boolean{
    const {run,route}=this.state;
    if(route!=='dungeon'||!run?.delve||!this.roomClear()||!acceptBoon(run,id))return false;
    this.commit();return true;
  }
  roomClear():boolean{
    const run=this.state.run,r=this.currentRoom();return !!(run&&r&&!run.events[LAST_BLAST]&&!this.spawns().length&&!(r.objects||[]).some(o=>!o.optional&&!run.events[o.id])&&(!r.escort||this.currentEscortDone()));
  }
  noteWatchRead(event:import('../shared/types').CombatEvent){
    const r=this.state.run;
    if(this.state.route!=='dungeon'||r?.delve?.mode!=='tower'||!r.events.watchOrders||r.events['outplay.'+r.room])return false;
    const counter=event.type==='parry'&&(event.moveId==='watch-volley'||event.moveId==='watch-judgment');
    const disarm=event.type==='action'&&event.moveId==='watch-line'&&
      (event.phase==='interrupt'||event.phase==='outstep'||event.phase==='opening');
    if(!counter&&!disarm)return false;
    const owner=event.actorId==='player'?event.targetId:event.actorId;
    if(!this.spawns().some(e=>e.id===owner&&e.definition.watchOrder))return false;
    r.events['outplay.'+r.room]=true;
    return true;
  }
  chooseBrazier(choice:'rest'|'risk',target?:GearSlot):boolean{
    const s=this.state,r=s.run;
    if(s.route!=='dungeon'||r?.delve?.mode!=='tower'||!waitingAtBrazier(r)||!this.roomClear())return false;
    if(target!==undefined&&(!r.events.watchOrders||!GEAR_SLOTS.includes(target)))return false;
    if(choice==='risk'){
      const price=towerToll(r.delve.band),gear=s.gear;
      if(!gear||freeLootSpace(gear)<1||gear.materials.cores<price.cores||!creditRunes(s,-price.runes))return false;
      gear.materials.cores-=price.cores;
      r.events.towerRisk=true;
      // Record the promise at the brazier. Trips that already paid before
      // this rule existed retain the original guaranteed drop.
      if(s.claims[markKey(r.delve.band,'risk')])r.events.repeatBrazier=true;
    }else if(choice==='rest')r.events.towerRest=true;
    else return false;
    if(target)r.events['target.'+target]=true;
    this.commit();return true;
  }
  doorOpen(key:string):boolean{
    const d=this.currentDungeon(),r=this.currentRoom(),run=this.state.run;
    if(run&&(returnee(run.dungeon)||chronicle(run.dungeon)||crossing(run.dungeon))&&(key==='risk'&&run.events.returnRoad||key==='road'&&run.events.frontierRisk))return false;
    if(run&&r&&run.events[RIVER_RESCUE_ACTIVE]&&this.state.route==='dungeon'&&this.roomClear()){
      const f=riverRescueRoom(key),stop=f&&RIVER_STOPS[f.index];
      if(f&&f.stage==='approach'&&stop&&run.dungeon===stop.dungeon&&run.room===stop.room)
        return this.canEnterRiverRescue(f.index);
    }
    return !!(d&&r&&run&&this.state.route==='dungeon'&&r.exits.includes(key)&&this.roomClear()&&!waitingAtBrazier(run)&&
      (key!=='chief'||((d.requirements||[]).every(k=>run.events[k])&&
        (d.id!=='waxarchive'||r.key!=='press'||run.events.deposition===true)&&
        (d.id!==tideDungeon||r.key!==tideRoom||run.events[tideLamp]===true)&&
        (d.id!==bellDungeon||r.key!==bellRoom||this.bellRollRecovered()))));
  }
  private roomRhythm(prior:CombatCheckpoint,back=false){
    const rhythm=prior.rhythm;
    // Only the still-visible critical chain follows its owner. A wave, trail,
    // arrow or echo is a debt to a location/target in the OLD encounter.
    const critical=!back&&prior.player.hp>0&&rhythm&&rhythm.remaining>0&&rhythm.combo>0
      ?Math.min(rhythm.combo,15,prior.resonance?.critical??0):0;
    return {
      ...(prior.critState!==undefined?{critState:prior.critState}:{}),
      ...(critical>0?{resonance:{critical,pending:[]}}:{}),
      ...(!back&&rhythm&&prior.player.hp>0?{rhythm:{...rhythm,remaining:combatBalance.doorCarry}}:{}),
    };
  }
  enterRoom(key:string,checkpoint?:CombatCheckpoint,back=false):boolean{
    const run=this.state.run,d=this.currentDungeon(),st=this.state;if(!run||!d||st.route!=='dungeon'||run.events[LAST_BLAST])return false;
    if(run.delve?.mode==='endless'){
      if(back||!this.doorOpen(key))return false;
      const prior=checkpoint??run.checkpoint;
      // A clear ledger isn't a health receipt. Reject before paying an edict or
      // advancing the room, rather than letting a missing snapshot spawn a full hero.
      if(!prior?.player||!Number.isFinite(prior.player.hp)||prior.player.hp<0)return false;
      const maxHp=this.getLoadout().stats.maxHp;
      crossEdictGate(run);
      run.delve={...run.delve,wave:run.delve.wave+1};
      run.room=key;run.path=[key];run.visited=[key];run.roomEnemies={};run.slain={};
      run.checkpoint=null;
      if(prior){
        const {rout:_oldCompany,resonance:_oldRoom,...hero}=prior;
        run.checkpoint={...hero,...this.roomRhythm(prior),time:0,player:{
          ...prior.player,x:176,y:445,
          hp:prior.player.hp>0?Math.min(maxHp,prior.player.hp):0,
        },enemies:[]};
      }
      this.commit();
      return true;
    }
    const originField=riverRescueRoom(run.room);
    const returning=originField&&key===RIVER_STOPS[originField.index].room;
    if(back){if(run.path.length<2||run.path.at(-2)!==key)return false;run.path.pop();}
    else {
      if(!this.doorOpen(key))return false;
      if(returning&&originField.stage==='landing'&&run.path.includes(key)){
        // The ferry returns to the same bell: keep the explored rooms in
        // visited, not as a phantom backwards door on the original route.
        run.path.splice(run.path.lastIndexOf(key)+1);
      }else run.path.push(key);
    }
    if(returnee(d.id)||chronicle(d.id)||crossing(d.id)){
      // Looking through either doorway is reversible. Commit only after
      // finishing its fight and objectives, even when leaving by the back door.
      if((run.room==='road'||run.room==='risk')&&this.roomClear())
        run.events[run.room==='road'?'returnRoad':'frontierRisk']=true;
    }else if(frontier(d.id)?.deep&&!run.events.frontierRisk&&this.currentRoom()?.optional&&this.roomClear()){
      run.events.frontierRisk=true;
      if(run.room==='dusk')run.events.duskMirror=true;
    }
    if(!back&&run.dungeon===bellDungeon&&run.room===bellRoom&&key==='chief'&&run.events[CLOTH_CHART])st.flags[CLOTH_WALKED]=true;
    if(!run.visited.includes(key))run.visited.push(key);
    const prior=checkpoint||run.checkpoint;
    if(prior)run.roomEnemies[run.room]=structuredClone(prior.enemies);
    run.room=key;
    const width=d.rooms.find(r=>r.key===key)?.width||1280;
    const shell=prior?.ward;
    const ward=prior&&shell&&prior.player.hp>0&&Number.isFinite(shell.amount)&&Number.isFinite(shell.remaining)&&
      shell.amount>0&&shell.remaining>0?{ward:{amount:shell.amount,remaining:shell.remaining}}:{};
    // Doors change the encounter, not a paid personal shell. Only the exact
    // unspent pool and duration cross; no action, guard timing or room zones.
    const surge=prior?.bloodMoon&&prior.player.hp>0?{bloodMoon:{...prior.bloodMoon}}:{};
    run.checkpoint=prior?{...ward,...(prior.guardLedger&&prior.player.hp>0?{guardLedger:{...prior.guardLedger}}:{}),...surge,...this.roomRhythm(prior,back),time:0,player:{...prior.player,x:returning?width-410:back?width-245:176,y:445,cooldowns:{...prior.player.cooldowns}},enemies:structuredClone(run.roomEnemies[key]||[])}:null;
    if(!back&&run.delve?.mode==='tower'&&key==='vault-3'&&run.events.towerRest&&!run.events.towerHealSpent){
      run.events.towerHealSpent=true;
      const player=run.checkpoint?.player;
      if(player&&player.hp>0){
        const max=this.getLoadout().stats.maxHp;
        player.hp=Math.min(max,player.hp+Math.ceil(max*.25));
      }
    }
    this.commit();return true;
  }
  inspectObject(id:string,position?:{x:number;y:number}):boolean{
    const run=this.state.run,o=this.currentRoom()?.objects?.find(v=>v.id===id);
    if(!run||this.state.route!=='dungeon'||!o||run.events[LAST_BLAST]||run.events[id]||(!o.midCombat&&this.spawns().length)||position&&Math.hypot(o.x-position.x,(o.y-position.y)*1.5)>115)return false;
    const field=riverRescueRoom(run.room);
    if(field){
      // A handbook reply, a forged object ID, a dead actor, NaN coordinates,
      // touching the far pulley first and a phoned-in interaction do not count.
      if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.y)||
        ('hp' in position&&!(typeof position.hp==='number'&&position.hp>0))||run.checkpoint?.player.hp===0)return false;
      if(this.riverObjective()?.target!==id)return false;
      const n=riverObjectOrdinal(run.room,id),previous=run.room+'-1';
      const twins=run.room===riverRoomKey(5,'approach')&&riverRecord(this.state,4)?.reply==='divert';
      if(field.index===5&&field.stage==='approach'&&n===0){
        const casting=riverRecord(this.state,4)?.reply;
        if(!casting||!(this.state.inventory[riverForging(casting)]>0))return false;
        if(twins)run.riverBalanceStarted=run.seconds;
      }
      if(n===2&&(!twins||!run.events[previous]||run.riverBalanceStarted===undefined||run.seconds-run.riverBalanceStarted>=RIVER_BALANCE_WINDOW))return false;
      if(n===1&&twins&&!run.events[run.room+'-3'])return false;
      if(n<0||n===1&&(!run.events[previous]||this.spawns().length||this.currentRoom()?.escort&&!this.currentEscortDone()))return false;
      if(n===1&&field.index===4&&field.stage==='landing'&&!riverTideLow(run.seconds))return false;
      if(n===1&&field.stage==='landing'){
        const approach=riverRoomKey(field.index,'approach');
        if(!run.visited.includes(approach)||!run.events[approach+'-2']||
          field.index>0&&!riverRescueCleared(this.state,field.index-1))return false;
        const claim=riverFieldClaim(field.index);
        if(!this.state.claims[claim]){
          this.state.claims[claim]=true;
          creditXP(this.state,45+field.index*24,run.earned);
          creditRunes(this.state,28+field.index*16,run.earned);
          creditItem(this.state,riverGift(field.index),1,run.earned);
          if(field.index===4)creditItem(this.state,riverForging(riverRecord(this.state,4)!.reply),1,run.earned);
        }
      }
      // Starting a hand-off establishes a real position even if an enemy
      // pins the passenger in place before they can make their first step.
      const passenger=n===0&&this.currentRoom()?.escort;
      if(passenger)(run.riverEscortX??={})[run.room]=passenger.start;
      run.events[id]=true;this.commit();return true;
    }
    if(frontier(run.dungeon)&&(!position||!Number.isFinite(position.x+position.y)))return false;
    // The ferry requires the actual on-site interaction after clearing the priest.
    if(id===tideLamp&&(!position||!Number.isFinite(position.x)||!Number.isFinite(position.y)))return false;
    if(o.echoRelic){
      this.recordLoreEcho(o.message);
      creditRunes(this.state,20,run.earned);
    }
    if(id===bellObject&&run.dungeon===bellDungeon&&run.room===bellRoom){
      if(this.bellRollRecovered())return false;
      this.state.claims[bellClaim]=true;
      creditItem(this.state,bellProof,1,run.earned);
      creditItem(this.state,'bell_chip',2,run.earned);
    }
    if(id===ROPE_COPY){
      if(!run.events[SLING]||run.dungeon!=='waxarchive'||run.room!=='press'||!run.events.stamp||
        !position||!Number.isFinite(position.x+position.y))return false;
      run.events.deposition=true;
    }
    if(id===FIELD_MED){
      if(!run.events[CARE]||run.dungeon!=='bonepass'||run.room!=='trench'||this.state.claims['district:medicine']||
        !position||!Number.isFinite(position.x+position.y)||!creditItem(this.state,'ember_vial',1,run.earned))return false;
      this.state.claims['district:medicine']=true;
    }
    if(id===HUNT_CACHE){
      if(run.returnHuntEdition!==HUNT_EDITION||run.room!==HUNT_ROOM||!unlockedHunt(run.dungeon,this.state)||
        !position||!Number.isFinite(position.x)||!Number.isFinite(position.y))return false;
      const key=huntClaim(run.dungeon);
      creditItem(this.state,content.dungeons[run.dungeon].salvage,this.state.claims[key]?1:2,run.earned);
      this.state.claims[key]=true;
    }
    if(id===SURVEY_EVIDENCE&&run.room===SURVEY_ROOMS[1]&&run.surveyEdition===SURVEY_EDITION){
      if(!position||!Number.isFinite(position.x+position.y))return false;
      this.recordLoreEcho(o.message);
    }
    const vaultRoom=this.currentVault()?.dungeon.rooms.find(room=>room.key===run.room);
    if(id.endsWith('-abyss')&&run.delve){
      if(!position||!Number.isFinite(position.x+position.y)||!this.roomClear())return false;
      // A separate flag keeps old already-paid pillars inert after migration.
      run.events[run.room+'-duel']=true;
      this.currentVault()?.rooms.delete(run.room);
    }else if(vaultRoom?.vaultKind==='treasure')creditRunes(this.state,DELVE_BALANCE.chestRunes,run.earned);
    else if(vaultRoom?.vaultKind==='event')creditRunes(this.state,DELVE_BALANCE.altarRunes,run.earned);
    run.events[id]=true;this.commit();return true;
  }
  currentEscortDone():boolean{
    const r=this.state.run;return !!r?.events?.[r&&riverRescueRoom(r.room)?r.room+'-escorted':'escorted'];
  }
  currentEscortX():number|null{
    const r=this.state.run;return r?(riverRescueRoom(r.room)?r.riverEscortX?.[r.room]??null:r.escortX):null;
  }
  advanceEscort(dt:number,x:number,y:number,nearbyDanger:boolean):boolean{
    const run=this.state.run,e=this.currentRoom()?.escort;if(!run||!e||this.state.route!=='dungeon'||this.currentEscortDone()||!Number.isFinite(dt+x+y)||dt<=0)return false;
    if(run.dungeon===PROLOGUE_DUNGEON_ID||run.dungeon===lampDungeon&&run.room===lampRoom&&!run.events[lampObject])return false;
    const field=riverRescueRoom(run.room);
    if(field&&!run.events[run.room+'-1'])return false;
    const now=this.currentEscortX()??e.start;
    if(nearbyDanger||x<now-65||Math.abs(x-now)>245||Math.abs(y-e.y)>160)return false;
    // Let the lamp catch a running player without bypassing the escort radius.
    const pace=e.body==='window-lamp'?Math.min(370,145+Math.max(0,x-now)*2):107;
    const next=Math.min(e.end,now+Math.max(0,Math.min(dt,.12))*pace);
    if(field)(run.riverEscortX??={})[run.room]=next;else run.escortX=next;
    if(next===e.end){run.events[field?run.room+'-escorted':'escorted']=true;this.commit();}return true;
  }
  updateMetrics(seconds:number,combo:number,damageTaken=0,styleScore=0){
    const run=this.state.run;if(!run||this.state.route!=='dungeon')return;
    run.seconds+=Math.max(0,seconds);
    if(run.room===riverRoomKey(5,'approach')&&run.riverBalanceStarted!==undefined&&!run.events[run.room+'-3']&&run.seconds-run.riverBalanceStarted>=RIVER_BALANCE_WINDOW){
      delete run.events[run.room+'-1'];delete run.riverBalanceStarted;run.events[run.room+'-slipped']=true;this.commit();
    }
    run.maxCombo=Math.max(run.maxCombo,combo);
    if(styleScore>0)run.peakStyle=Math.max(run.peakStyle??0,styleScore);
    run.damageTaken+=Math.max(0,damageTaken);this.state.playtime+=Math.max(0,seconds);
  }
  breakRoomProp(propKey:string):boolean{
    const run=this.state.run;
    if(!run||this.state.route!=='dungeon'||run.events[propKey])return false;
    run.events[propKey]=true;
    return true;
  }
  resolveCursedBargain(bargainId:string):boolean{
    const st=this.state,run=st.run;
    if(st.route!=='dungeon'||!run||run.events[LAST_BLAST])return false;
    const bargain=findCursedBargain(bargainId);
    if(!bargain)return false;
    const roomKey='v7:bargain:'+run.room;
    if(run.events[roomKey])return false;
    run.events[roomKey]=true;
    run.events['v7:bargain:id:'+bargain.id]=true;
    run.bargains=[...(run.bargains??[]),bargain.id];
    const altarObj=this.currentRoom()?.objects?.find(o=>o.cursedAltar||o.prop==='vault-altar'||o.id.endsWith('-altar'));
    if(altarObj)run.events[altarObj.id]=true;
    if(bargain.id==='flask_for_boon'){
      if(run.checkpoint?.player){
        run.checkpoint.player.flasks=Math.max(0,run.checkpoint.player.flasks-1);
        run.checkpoint.player.cooldowns={};
      }
      if(run.delve){
        const taken=draftedBoons(run);
        const boonIds=Object.keys(VAULT_BOONS) as VaultBoon[];
        const openStage=BOON_RULES.rooms.find(stage=>!boonIds.some(b=>run.events['vault.boon.'+stage+'.'+b]));
        const preferred=taken.map(partnerOf).find(b=>!taken.includes(b))??boonIds.find(b=>!taken.includes(b));
        if(openStage!==undefined&&preferred)run.events['vault.boon.'+openStage+'.'+preferred]=true;
      }
    }else if(bargain.id==='blood_debt'){
      const newMax=this.getLoadout().stats.maxHp;
      if(run.checkpoint?.player)run.checkpoint.player.hp=Math.min(run.checkpoint.player.hp,newMax);
    }else if(bargain.id==='wake_twins'){
      run.events['v7:bargain:ambush:'+run.room]=true;
      creditRunes(st,90,run.earned);
      const g=st.gear??{version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:0}};
      st.gear={...g,materials:{...g.materials,dust:Math.min(GEAR_RULES.maxMaterials,g.materials.dust+6)}};
      if(run.delve){
        run.events[run.room+'-duel']=true;
        this.currentVault()?.rooms.delete(run.room);
      }
    }else if(bargain.id==='ember_ward'){
      const paid=Math.min(st.runes,45);
      if(paid>0)creditRunes(st,-paid);
      const loadout=this.getLoadout();
      if(run.checkpoint?.player){
        const maxHp=loadout.stats.maxHp;
        run.checkpoint.player.hp=Math.min(maxHp,run.checkpoint.player.hp+Math.ceil(maxHp*.45));
        run.checkpoint.player.stamina=loadout.stats.maxStamina;
        run.checkpoint.player.mana=loadout.stats.maxMana;
        run.checkpoint.ward={amount:Math.round(maxHp*.22),remaining:12};
      }
    }
    st.telemetry={deathStreak:0,vowHeat:0,...(st.telemetry??{}),lastAltarBargain:bargain.id};
    this.commit();
    return true;
  }
  collectRoomEcho(echoText:string,echoId?:string):boolean{
    const st=this.state,run=st.run;
    if(!echoText||!run||st.route!=='dungeon')return false;
    const key=echoId?'v7:echo:'+echoId:'v7:echo:'+echoText;
    if(run.events[key])return false;
    run.events[key]=true;
    const isNew=!st.lore.includes(echoText);
    if(isNew)this.recordLoreEcho(echoText);
    creditRunes(st,isNew?25:10,run.earned);
    if(run.checkpoint?.player){
      const maxStamina=this.getLoadout().stats.maxStamina;
      run.checkpoint.player.stamina=Math.min(maxStamina,run.checkpoint.player.stamina+25);
    }
    this.commit();
    return true;
  }
  private promoteGrade(base:string,r:Expedition,totalRooms:number):string{
    if(base!=='S')return base;
    const style=r.peakStyle??0;
    const targetSec=Math.max(45,totalRooms*52);
    if((r.maxCombo>=35||style>=420)&&r.seconds>0&&r.seconds<=targetSec)return 'SSS';
    if(r.maxCombo>=20||style>=260)return 'SS';
    return 'S';
  }
  saveCheckpoint(checkpoint:CombatCheckpoint){
    if(this.state.route!=='dungeon'||!this.state.run)return false;
    this.state.run.checkpoint=structuredClone(checkpoint);return this.save();
  }
  checkpoint():CombatCheckpoint|null{return this.state.run?.checkpoint||null;}
  rootImprintTrialChoice():RootImprintId|null{
    const s=this.state,r=s.run;
    return r&&r.dungeon===lampDungeon&&s.runCounter>=2&&r.id==='run-'+s.runCounter&&r.room===rootTrialRoom&&
      r.path.length===1&&r.path[0]===rootTrialRoom&&r.visited.length===1&&r.visited[0]===rootTrialRoom?this.rootImprint():null;
  }
  rootImprintTrialUsed():boolean{
    return !!this.rootImprintTrialChoice()&&this.state.run!.events[rootTrialUse]===true;
  }
  noteRootImprintTrialUse(id:RootImprintId):void{
    if(this.state.route!=='dungeon'||this.rootImprintTrialChoice()!==id||this.rootImprintTrialUsed())return;
    // The next normal checkpoint/kill/retreat saves this with that same run.
    // No separate save or reward for each activation.
    this.state.run!.events[rootTrialUse]=true;
  }
  canFinishRootImprintTrial():boolean{
    return this.state.route==='dungeon'&&!!this.rootImprintTrialChoice()&&this.roomClear();
  }
  finishRootImprintTrial():RunResult|null{
    if(!this.canFinishRootImprintTrial())return null;
    // A receipt detail on the existing run, not an additional victory or payout.
    this.state.run!.events[rootTrialMark]=true;
    return this.finishRun('retreat');
  }
  isRootImprintTrialReceipt():boolean{
    const {route,run,result}=this.state;
    return route==='results'&&result?.reason==='retreat'&&result.runId===run?.id&&
      !!run.events[rootTrialMark]&&!!this.rootImprintTrialChoice();
  }
  private settle(reason:ResultReason):RunResult|null{
    const st=this.state,r=st.run,d=this.currentDungeon();if(!r||!d)return null;
    if(st.route==='results')return st.result;
    if(r.delve)return this.settleDelve(r,r.delve,d,reason);
    if(reason==='victory'&&(!this.currentRoom()?.chief||!this.roomClear()))return null;
    const site=frontier(d.id),patron=returnee(d.id),forge=crossing(d.id);
    if(reason==='victory'&&(patron||chronicle(d.id)||forge)&&!!r.events.frontierRisk===!!r.events.returnRoad)return null;
    const victory=reason==='victory',first=!!(victory&&!st.claims['first:'+d.id]),bonusXP=victory?(first?d.firstXP:Math.round(d.firstXP*.30)):0,
      bonusRunes=victory?Math.round(d.firstXP*(first?.65:.33)):0;
    if(victory){
      if(st.claims['settled:'+r.id])return st.result;
      st.claims['settled:'+r.id]=true;st.clears[d.id]=(st.clears[d.id]||0)+1;
      creditXP(st,bonusXP,r.earned);creditRunes(st,bonusRunes,r.earned);
      if(first)st.claims['first:'+d.id]=true;
      if(site){
        const risk=(site.deep||!!patron)&&r.events.frontierRisk===true;
        const night=nightHunt(d.id);
        if(night&&first)st.huntSeals=Math.min(99999,(st.huntSeals??0)+(night.rank===7?3:1));
        if(patron&&first)st.flags['returnee.first.'+patron.id]=risk?'risk':'road';
        const trophy=grantGearLoot(st.gear,{runId:r.id,enemyId:r.room+'/chief',source:'boss',difficulty:r.difficulty,
          caster:st.classId==='mage',quarry:site.set,targetSlot:(night||patron||chronicle(d.id)||forge)&&risk?site.preferred:undefined,
          guaranteedEpic:forge?r.difficulty!=='explore':!!(patron||risk||night&&night.rank===7)&&r.difficulty==='challenge',
          rarityBoost:1+Math.min(.6,(st.paragonLevel??0)*.01)+(st.mealBuff?.includes('loot')?.25:0)});
        this.receiveLoot(trophy);
        if(forge){
          // A witnessed crossing survives forging away the stamp. Exploration
          // can bring people back too, without changing its economic rewards.
          st.flags['river.'+(risk?'risk.':'road.')+forge.slug]=true;
          bankQuarry(st,r,forge,trophy.item);
          awardCrossing(st,r,forge);
          if(!first)awardSoulSand(st,r,forge);
        }
        creditItem(st,site.salvage,risk&&!patron?2:1,r.earned);
      }else{
        const rescued=rescuedThisRun(r);
        if(rescued&&st.flags[sentKey(rescued)]===true)st.flags[homeKey(rescued)]=true;
        if(first)creditItem(st,d.firstItem,1,r.earned);
        if(this.seventhLampRescuedInRun())st.flags[lampHomeFlag]=true;
        // A lit lamp followed by walking back through the mirror isn't a
        // ferry victory. Match the actual last door, not visits or loot.
        if(d.id===tideDungeon&&r.events[tideLamp]===true&&r.path.at(-2)===tideRoom)st.flags[tideFerryHome]=true;
        if(d.boss&&!st.defeated.includes(d.boss)){st.defeated.push(d.boss);creditSP(st,2,r.earned);const relic=content.bosses[d.boss].relic;if(relic)creditItem(st,relic,1,r.earned);}
        // A newly earned turn-in can guide the player; a replay must not replace their tracked expedition.
        if(this.missionStatus(d.mission)==='active'){
          st.quests[d.mission]='ready';st.trackedQuest=d.mission;
        }
      }
      this.settleVowMilestones(r);
      this.mark('result');
      this.bumpBounty('clear_run',1);
    }else if(reason==='death')st.deaths++;
    const covered=site?(!site.deep||!!patron||r.events.frontierRisk):gradeRouteCovered(d,r.path,r.visited);
    const baseGrade=!victory?(reason==='death'?'败退':'撤离'):r.damageTaken<=this.getLoadout().stats.maxHp*.35&&covered?'S':r.damageTaken<this.getLoadout().stats.maxHp?'A':'B';
    const grade=this.promoteGrade(baseGrade,r,d.rooms.length);
    const secretMerchant=victory&&hasSecretMerchant(r.id,grade)?true:undefined;
    st.result={...r.earned,drops:{...r.earned.drops},runId:r.id,dungeon:d.id,town:r.origin,reason,grade,...(r.peakStyle?{peakStyle:Math.floor(r.peakStyle)}:{}),...(secretMerchant?{secretMerchant}:{}),first,bonusXP,bonusRunes,
      entryLevel:r.entryLevel,level:st.level,visited:r.visited.length,totalRooms:d.rooms.length,maxCombo:r.maxCombo,damageTaken:r.damageTaken,seconds:r.seconds,mission:d.mission};
    this.recordRunTelemetry(r,d,reason);
    st.route='results';r.checkpoint=null;return st.result;
  }
  private settleDelve(r:Expedition,delve:DelveRun,d:DungeonDefinition,reason:ResultReason):RunResult|null{
    const st=this.state,victory=reason==='victory',endless=delve.mode==='endless';
    if(victory&&(endless||!this.currentRoom()?.chief||!this.roomClear()))return null;
    const first=victory&&delve.mode==='dungeon'&&!st.claims['first:'+d.id];
    const bonusXP=victory?(delve.mode==='daily'?DELVE_BALANCE.dailyXP:first?DELVE_BALANCE.firstXP:DELVE_BALANCE.replayXP):0;
    const daily=delve.mode==='daily'&&victory?delve:undefined;
    const delveScore=daily?scoreDelve({...r,kills:Object.values(r.slain).reduce((total,room)=>total+room.filter(uid=>!isDelveReserveId(uid)).length,0)}):undefined;
    if(victory){
      const rescued=rescuedThisRun(r);
      if(rescued&&st.flags[sentKey(rescued)]===true)st.flags[homeKey(rescued)]=true;
      if(delve.mode==='dungeon'&&delve.hunt){
        const hunt=delve.hunt;
        const cycle=crownProgress(st.flags,hunt,r.difficulty);
        if(cycle.completes){
          for(const rule of orders)delete st.flags[orderFlag(rule)];
          r.events.huntCrown=true;
        }else if(cycle.earns)st.flags[orderFlag(hunt.rule)]=true;
        st.huntBest=Math.max(st.huntBest??0,hunt.tier);
        st.huntSeals=Math.min(99999,(st.huntSeals??0)+sealYield(hunt.tier)+(r.events.huntDuel?1:0));
      }
      if(delve.mode==='tower')awardWatch(st,r,delve.band);
      if(delve.mode==='dungeon')st.vaultPatrolClears=(st.vaultPatrolClears??0)+1;
      if(first)st.claims['first:'+d.id]=true;
      st.clears[d.id]=(st.clears[d.id]||0)+1;
      creditXP(st,bonusXP,r.earned);
      this.settleVowMilestones(r);
      this.bumpBounty('clear_run',1);
    }else if(reason==='death')st.deaths++;
    if(daily&&delveScore!==undefined){
      const records=st.delveRecords??{endlessBest:0};
      const previous=records.daily;
      if(!previous||previous.date!==daily.date||delveScore>previous.score||delveScore===previous.score&&r.seconds<previous.seconds){
        st.delveRecords={...records,daily:{date:daily.date,score:delveScore,seconds:r.seconds}};
      }
    }
    const baseGrade=victory?(r.damageTaken<=this.getLoadout().stats.maxHp*DELVE_BALANCE.gradeSDamageRatio?'S':'A'):reason==='death'?'败退':'撤离';
    const grade=this.promoteGrade(baseGrade,r,endless?delve.wave:d.rooms.length);
    const secretMerchant=victory&&hasSecretMerchant(r.id,grade)?true:undefined;
    const visited=endless?delve.wave:r.visited.length;
    st.result={...r.earned,drops:{...r.earned.drops},delve,delveScore,runId:r.id,dungeon:d.id,town:r.origin,reason,grade,...(r.peakStyle?{peakStyle:Math.floor(r.peakStyle)}:{}),...(secretMerchant?{secretMerchant}:{}),first,bonusXP,bonusRunes:0,
      entryLevel:r.entryLevel,level:st.level,visited,totalRooms:endless?visited:d.rooms.length,maxCombo:r.maxCombo,damageTaken:r.damageTaken,seconds:r.seconds,mission:d.mission};
    recordVaultClear(st,st.result);
    this.recordRunTelemetry(r,d,reason);
    st.route='results';r.checkpoint=null;
    return st.result;
  }
  finishRun(reason:ResultReason='victory'):RunResult|null{if(this.state.route==='results')return this.state.result;const result=this.settle(reason);if(result)this.commit();return result;}
  private arriveAtExpeditionOrigin(r:Expedition){
    const st=this.state,d=content.dungeons[r.dungeon],town=content.towns[r.origin],quest=d&&content.quests[d.mission];
    const pos=quest?town.peoplePositions[quest.host]??town.spawn:town.spawn;
    // After the rescue, Xiaohe stands just left of the Keeper. The old
    // return point was closer to the child than to the quest hand-in.
    const deskOffset=r.origin==='sanctuary'&&quest?.host==='keeper'&&(this.seventhLampHome()||st.flags.prologueRescued)?-60:48;
    st.town=r.origin;st.townPosition={x:pos.x-(quest?deskOffset:0),y:pos.y};
    if(!st.visitedTowns.includes(st.town))st.visitedTowns.push(st.town);
  }
  returnTown():boolean{
    const st=this.state,r=st.run;if(st.route!=='results'||!r)return false;
    this.arriveAtExpeditionOrigin(r);st.mealBuff=null;st.route='town';st.run=null;st.result=null;this.commit();return true;
  }
  flipRewardCard(index:number):{card:FlipCardDef;summary:string}|null{
    const st=this.state,res=st.result;
    if(st.route!=='results'||!res||res.reason!=='victory'||!Number.isInteger(index)||index<0||index>3)return null;
    const cardKey=`flip:${res.runId}:card:${index}`;
    const freeKey=`flip:${res.runId}:free`,paidKey=`flip:${res.runId}:paid`;
    if(st.claims[cardKey])return null;
    const freeUsed=st.claims[freeKey]===true;
    if(freeUsed&&(st.claims[paidKey]===true||st.runes<EXTRA_FLIP_COST))return null;
    const card=rollFlipCards(res.runId,res.grade,res.delve?st.delveModifiers:0)[index];
    if(!card)return null;
    if(freeUsed){creditRunes(st,-EXTRA_FLIP_COST);st.claims[paidKey]=true;}
    else st.claims[freeKey]=true;
    st.claims[cardKey]=true;
    let summary=card.label;
    if(card.kind==='runes'){creditRunes(st,card.amount);}
    else if(card.kind==='materials'){
      const g=st.gear??{version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:0}};
      st.gear={...g,materials:{...g.materials,iron:g.materials.iron+card.amount,dust:g.materials.dust+(card.dust??0)}};
    }else if(card.kind==='vial'){creditItem(st,'ember_vial',card.amount);}
    else if(card.kind==='gold-cores'){
      const g=st.gear??{version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:0}};
      st.gear={...g,materials:{...g.materials,cores:g.materials.cores+card.amount}};
      creditRunes(st,350);
    }else if(card.kind==='gold-gear'){
      const loot=grantGearLoot(st.gear,{runId:res.runId,enemyId:'flip-card-'+index,difficulty:st.difficulty,source:'boss',caster:st.classId==='mage',guaranteedEpic:true});
      this.receiveLoot(loot);
      if(loot.item)summary=gearName(loot.item,st.profession??st.classId)+(loot.overflowed?'（已入溢出箱）':'');
    }
    this.commit();
    return {card,summary};
  }
  buySecretOffer(offerId:string):boolean{
    const st=this.state,res=st.result;
    if(st.route!=='results'||!res||res.reason!=='victory'||!res.secretMerchant)return false;
    const key=`secret:${res.runId}:${offerId}`;
    if(st.claims[key])return false;
    const offer=secretMerchantOffers(res.runId).find(o=>o.id===offerId);
    if(!offer||st.runes<offer.price)return false;
    creditRunes(st,-offer.price);
    st.claims[key]=true;
    if(offer.kind==='item'&&offer.itemId)creditItem(st,offer.itemId,offer.count??1);
    else if(offer.kind==='cores'){
      const g=st.gear??{version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:0}};
      st.gear={...g,materials:{...g.materials,cores:g.materials.cores+(offer.count??1)}};
    }else if(offer.kind==='gear'){
      const loot=grantGearLoot(st.gear,{runId:res.runId,enemyId:'secret-'+offer.id,difficulty:st.difficulty,source:'boss',caster:st.classId==='mage',guaranteedEpic:true});
      this.receiveLoot(loot);
    }
    this.commit();return true;
  }
  retryItineraries():StoryItinerary[]{
    const r=this.state.run;
    if(!r||r.delve)return [];
    const paths:StoryItinerary[]=[];
    if(unlockedHunt(r.dungeon,this.state))paths.push('hunt');
    if(surveyAtDeparture(r.dungeon,this.state.flags))paths.push('survey');
    return paths;
  }
  vaultReplayScouts(difficulty:Difficulty){
    const st=this.state,r=st.run;
    if(st.route!=='results'||r?.delve?.mode!=='dungeon'||st.result?.reason!=='victory')return [];
    const next=this.prepareDelve('dungeon');
    if(next.mode!=='dungeon')return [];
    const base=next.patrol??0;
    return ([base,(base+1)%3] as const).map(value=>{
      const patrol=value as 0|1|2;
      const route=delveDungeon({...next,patrol},r.origin,difficulty);
      const watch=route.rooms.find(room=>room.march);
      return {patrol,title:watch?.name??'披铁守庭',hint:watch?.feature??''};
    });
  }
  retryRun(difficulty?:Difficulty,itinerary?:StoryItinerary,patrol?:0|1|2,hunt?:Hunt|null):boolean{
    const run=this.state.run;
    const nextDiff=difficulty??run?.difficulty;
    if(!run||this.state.route!=='results'||!this.canEnter(run.dungeon)||!nextDiff||!content.difficulties[nextDiff])return false;
    if(itinerary&&!this.retryItineraries().includes(itinerary))return false;
    if(patrol!==undefined&&!this.vaultReplayScouts(nextDiff).some(choice=>choice.patrol===patrol))return false;
    const prior=run.delve?.mode==='dungeon'?run.delve.hunt:undefined;
    const choice=hunt===undefined&&nextDiff!=='explore'?prior:hunt;
    const checked=readHunt(choice);
    if(choice&&(!checked||run.delve?.mode!=='dungeon'||nextDiff==='explore'||checked.tier>unlockedTier(this.state)))return false;
    // Validate before clearing the result, and save only the new run.
    const won=this.state.result?.reason==='victory';
    this.arriveAtExpeditionOrigin(run);
    if(run.delve){
      const prepared=run.delve.mode==='daily'?run.delve:this.prepareDelve(run.delve.mode);
      const next=prepared.mode==='dungeon'&&patrol!==undefined?{...prepared,patrol}:prepared;
      if(checked&&next.mode==='dungeon')next.hunt=checked;
      if(next.mode==='tower'&&run.delve.mode==='tower')next.band=nextWatch(run.delve.band,won);
      return this.startExpedition(delveDungeon(next,run.origin,nextDiff),delveDifficulty(next.mode,nextDiff),next);
    }
    return this.startExpedition(frontier(run.dungeon)??content.dungeons[run.dungeon],nextDiff,undefined,itinerary??(run.surveyEdition?'survey':undefined));
  }
  configureArtWeave(weave:ArtWeave|null):boolean{
    if(!setArtWeave(this.state,weave))return false;
    this.commit();return true;
  }
  canLearn(id:string):boolean{
    const st=this.state,s=content.skills[id]??findAdvancedOrPassive(id)??findLesson(id,st.classId),b=this.currentBook(),rank=b.skills[id]||0;
    if(!s||s.classId!==st.classId)return false;
    const isAdv=advancedSkillsFor(st.classId).some(a=>a.id===id);
    if(!content.skills[id]&&!isAdv&&!findLesson(id,st.classId)||st.flags.prologueLoan===st.classId&&s.ultimate)return false;
    const need=rank>0?1:s.cost;
    return !!(rank<s.maxRank&&b.points>=need&&(rank>0||st.level>=s.level&&(!s.requiresBoss||st.defeated.includes(s.requiresBoss))&&(s.prerequisites||[]).every(k=>b.skills[k]>0)));
  }
  learn(id:string,requestedOpenSlot?:number):boolean{
    if(!this.canLearn(id))return false;const s=(content.skills[id]??findAdvancedOrPassive(id)??findLesson(id,this.state.classId))!,b=this.currentBook(),rank=b.skills[id]||0;
    if(requestedOpenSlot!==undefined&&(!Number.isInteger(requestedOpenSlot)||requestedOpenSlot<0||
      requestedOpenSlot>=b.equipped.length||b.equipped[requestedOpenSlot]!==null||rank>0||!acceptsSkill(requestedOpenSlot,id)))return false;
    const need=rank>0?1:s.cost;
    b.points-=need;b.skills[id]=rank+1;
    const slot=requestedOpenSlot??b.equipped.findIndex((equipped,i)=>equipped===null&&acceptsSkill(i,id));
    if(rank===0&&s.kind==='active'&&slot>=0&&!b.equipped.includes(id))b.equipped[slot]=id;this.commit();return true;
  }
  professionSp():number{return professionAvailableSP(this.state);}
  canLearnProfessionSkill(id:string):boolean{
    const job=this.state.profession;if(!job)return false;
    const pool=[...PROFESSIONS[job].skills,...advancedSkillsFor(job),...PROFESSION_PASSIVES[job],...lessonsFor(job)];
    const s=pool.find(a=>a.id===id);if(!s)return false;
    const isBase=PROFESSIONS[job].skills.some(a=>a.id===id);
    const rank=this.state.professionBooks?.[job]?.skills[id]??(isBase?1:0);
    if(rank>=s.maxRank)return false;
    const need=rank===0?s.cost:1;
    if(this.professionSp()<need)return false;
    return rank>0||this.state.level>=s.level;
  }
  learnProfessionSkill(id:string):boolean{
    if(!this.canLearnProfessionSkill(id))return false;
    const job=this.state.profession!;
    const isBase=PROFESSIONS[job].skills.some(a=>a.id===id);
    const books={...(this.state.professionBooks??{})};
    const prev=books[job]??{skills:{}};
    const cur=prev.skills[id]??(isBase?1:0);
    books[job]={...prev,skills:{...prev.skills,[id]:cur+1}};
    this.state.professionBooks=books;
    this.commit();return true;
  }
  resetProfessionBook():boolean{
    const job=this.state.profession;if(!job||this.state.route!=='town')return false;
    if(professionSpentSP(this.state)===0)return false;
    const books={...(this.state.professionBooks??{})};
    const gifts=this.state.flags['starter.'+job]?advancedSkillsFor(job).slice(0,2):[];
    books[job]={skills:Object.fromEntries(gifts.map(a=>[a.id,1])),builds:books[job]?.builds};
    this.state.professionBooks=books;
    forgetPages(this.state,job);
    repairProfessionBar(this.state,job);
    this.commit();return true;
  }
  bindExtraSkill(id:string|null,index:number):boolean{
    if(!bindExtra(this.state,this.getLoadout(),index,id))return false;
    this.commit();return true;
  }
  pinNumber(id:string|null,index:number):boolean{
    if(!pinNumberSkill(this.state,this.getLoadout(),id,index))return false;
    this.commit();return true;
  }
  equipSkill(id:string|null,slot:number):boolean{
    const b=this.currentBook();if(!acceptsSkill(slot,id)||id!==null&&!b.skills[id])return false;
    moveToMain(this.state,this.state.classId,id,b.equipped[slot]);
    const from=id?b.equipped.indexOf(id):-1;if(from>=0&&from!==slot)b.equipped[from]=b.equipped[slot];b.equipped[slot]=id;this.commit();return true;
  }
  saveBuild(slot:number):boolean{return this.build(slot,true);}
  loadBuild(slot:number):boolean{return this.build(slot,false);}
  private build(slot:number,save:boolean):boolean{
    if(!Number.isInteger(slot)||slot<0||slot>2)return false;const b=this.currentBook();
    const st=this.state,job=st.profession;
    if(job){
      if(st.route!=='town')return false;
      const current=st.professionBooks?.[job]??{skills:{}};
      const builds=[...(current.builds??[null,null,null])];
      if(save){
        builds[slot]=[...professionBar(st,job)];
        st.professionBooks={...st.professionBooks,[job]:{...current,builds}};
      }else{
        const layout=builds[slot];
        if(!validBar(job,layout)||layout.some(key=>!current.skills[key]&&!PROFESSIONS[job].skills.some(a=>a.id===key)))return false;
        st.professionBars={...st.professionBars,[job]:[...layout]};
      }
      rememberPages(st,slot,save,this.getLoadout());
      this.commit();return true;
    }
    if(save)b.builds[slot]=[...b.equipped];else{const saved=b.builds[slot];if(!saved)return false;b.equipped=migrateSkillSlots(saved,b.skills);}
    rememberPages(st,slot,save,this.getLoadout());
    this.commit();return true;
  }
  bookResetRefund():number{return baseSpentSP(this.state);}
  canResetBook(retryRunId?:string):boolean{
    const {route,run,result,clears}=this.state;
    if(retryRunId===undefined)return route==='town';
    // This is the unresolved first Q2, with a real retryable loss receipt.
    // Opening a normal skill book, a later replay, or a live room never qualifies.
    return route==='results'&&run?.id===retryRunId&&result?.runId===retryRunId&&
      run.dungeon===bellDungeon&&result.dungeon===bellDungeon&&result.reason!=='victory'&&
      !clears[bellDungeon]&&this.missionStatus(bellQuest)==='active'&&this.canEnter(bellDungeon);
  }
  resetBook(retryRunId?:string):boolean{
    if(!this.canResetBook(retryRunId))return false;
    const b=this.currentBook(),fresh=initialBook(this.state.classId),points=b.points+this.bookResetRefund();
    if(this.state.flags['starter.'+this.state.classId])
      for(const art of advancedSkillsFor(this.state.classId).slice(0,2))fresh.skills[art.id]=1;
    forgetPages(this.state,this.state.classId);
    Object.assign(b,{skills:fresh.skills,equipped:fresh.equipped,points,builds:[null,null,null]});this.commit();return true;
  }
  switchClass(id:ClassId):boolean{
    if(this.state.route!=='town'||!classIds.includes(id))return false;
    if(id===this.state.assistJob)this.state.assistJob=this.state.profession??this.state.classId;
    const before=this.state.classId;delete this.state.profession;this.state.classId=id;switchStoryWeapon(this.state,before);this.commit();return true;
  }
  switchProfession(id:ProfessionId):boolean{
    if(this.state.route!=='town'||!isProfession(id))return false;
    if(id===this.state.assistJob)this.state.assistJob=this.state.profession??this.state.classId;
    const before=this.state.classId;this.state.classId=PROFESSIONS[id].baseClass;this.state.profession=id;switchStoryWeapon(this.state,before);this.commit();return true;
  }
  bindProfessionSkill(key:string,slot:number):boolean{
    const job=this.state.profession;
    if(!job||findLesson(key,job)&&!this.state.professionBooks?.[job]?.skills[key])return false;
    const old=professionBar(this.state,job)[slot];
    if(!bindProfessionSkill(this.state,key,slot))return false;
    moveToMain(this.state,job,key,old);
    this.commit();return true;
  }
  private replaceGear(next:GearState|null):boolean{
    if(!next||this.state.route!=='town')return false;
    this.state.gear=next;syncStoryMirrors(this.state);this.commit();return true;
  }
  equipRelic(id:string){
    const it=this.state.gear?.items.find(p=>p.id===id);if(!it||!acceptsGearFor(it,this.state.classId))return false;
    return this.replaceGear(equipGear(this.state.gear,id));
  }
  applyQuarry(runId:string,id:string,choice:QuarryWork):boolean{
    const st=this.state,plan=workQuarry(st,runId,id,choice);
    if(!plan||!st.run||!creditRunes(st,-quarryFee.runes))return false;
    st.gear=plan.gear;
    st.claims[plan.claim]=true;
    st.run.events[choice.kind==='base'?'quarryBase':'quarryLine']=true;
    this.commit();
    return true;
  }
  // The settlement permits wearing only this victory's drops. General
  // forging and salvage stay in town. Undo changes just this slot,
  // preserving cards, purchases and materials collected since the swap.
  wearSpoil(id:string){
    const st=this.state,result=st.result;
    if(st.route!=='results'||result?.reason!=='victory'||result.runId!==st.run?.id)return;
    const item=gearFromRun(st.gear,result.runId).find(piece=>piece.id===id);
    if(!item)return;
    const old=st.gear?.equipped[item.slot],next=equipGear(st.gear,id);
    if(!next)return;
    st.gear=next;syncStoryMirrors(st);this.commit();
    return ()=>{
      const now=this.state;
      if(now.route!=='results'||now.result!==result||now.gear?.equipped[item.slot]!==id)return false;
      const restored=old?equipGear(now.gear,old):unequipGear(now.gear,item.slot);
      if(!restored)return false;
      now.gear=restored;syncStoryMirrors(now);this.commit();return true;
    };
  }
  wearSet(set:GearSetId):boolean{
    const g=this.state.gear;if(!g)return false;
    const score=(it:GearState['items'][number])=>gearPower(it,this.state.classId==='mage');
    const best=new Map<GearSlot,GearState['items'][number]>();
    for(const it of g.items){
      if(it.setId!==set||!acceptsGearFor(it,this.state.classId))continue;
      const prev=best.get(it.slot);
      if(!prev||score(it)>score(prev)||score(it)===score(prev)&&it.id===g.equipped[it.slot])best.set(it.slot,it);
    }
    const equipped={...g.equipped};let changed=false;
    for(const [slot,it] of best)if(equipped[slot]!==it.id){equipped[slot]=it.id;changed=true;}
    return changed&&this.replaceGear({...g,equipped});
  }
  wearHybrid(lead:GearSetId,echo:GearSetId):boolean{
    const {gear,classId,route}=this.state;
    if(!gear||route!=='town')return false;
    const fit=hybridOutfit(gear,classId,{lead,echo});
    if(!fit||fit.filled!==5||fit.same===5)return false;
    return this.replaceGear({...gear,equipped:fit.equipped});
  }
  reforgeSoul(id:string,slug:CrossingSlug):boolean{
    const plan=reforge(this.state,id,slug);
    if(!plan||!creditRunes(this.state,-soulCost.runes))return false;
    this.state.gear=plan.gear;
    this.state.flags=plan.flags;
    this.commit();return true;
  }
  selectSoul(id:string|null):boolean{
    const g=this.state.gear;
    if(!g||this.state.route!=='town'||(g.soulId??null)===id)return false;
    const next={...g};
    if(id===null)delete next.soulId;
    else if(wornSoul(g,id))next.soulId=id;
    else return false;
    return this.replaceGear(next);
  }
  saveOutfit(id:PageId):boolean{
    const g=this.state.gear;
    if(!g||!CLOSET.includes(id)||!Object.keys(g.equipped).length)return false;
    const oath=g.oath&&Object.values(g.equipped).includes(g.oath.id)?{...g.oath}:undefined;
    const soul=wornSoul(g,g.soulId)?{soulId:g.soulId}:{};
    return this.replaceGear({...g,pages:{...g.pages,[id]:{equipped:{...g.equipped},oath,...soul}}});
  }
  changeOutfit(id:PageId):boolean{
    const g=this.state.gear,page=g?.pages?.[id];
    if(!g||!CLOSET.includes(id)||!page)return false;
    const equipped=outfitSlots(page,this.state.classId);
    if(Object.entries(equipped).some(([slot,key])=>!g.items.some(i=>i.slot===slot&&i.id===key&&acceptsGearFor(i,this.state.classId))))return false;
    const next={...g,equipped,oath:page.oath&&{...page.oath}};
    if(page.soulId&&wornSoul(next,page.soulId))next.soulId=page.soulId;
    else delete next.soulId;
    return this.replaceGear(next);
  }
  smeltCore():boolean{
    const s=this.state,g=s.gear;
    if(!g||s.route!=='town'||g.materials.cores>=GEAR_RULES.maxMaterials||
        g.materials.iron<smeltingCost.iron||!creditRunes(s,-smeltingCost.runes))return false;
    const m=g.materials;
    s.gear={...g,materials:{...m,iron:m.iron-smeltingCost.iron,cores:m.cores+1}};
    this.commit();return true;
  }
  transferSet(id:string,target:string,supports:readonly string[]):boolean{
    const st=this.state,g=st.gear;
    if(!g||st.route!=='town')return false;
    const plan=forgePlan(st,id,target,supports);
    if(!plan||!creditRunes(st,-forgeCost.runes))return false;
    for(const key of plan.marks)delete st.flags[forgeMarkKey(key)];
    const m=g.materials;
    st.gear={...g,items:g.items.map(i=>i.id===id?plan.item:i),
      materials:{...m,dust:m.dust-forgeCost.dust,cores:m.cores-forgeCost.cores}};
    st.codex=[...new Set([...(st.codex??[]),'s:'+plan.item.setId])];
    this.commit();return true;
  }
  temperRelic(id:string,choice:Temper):boolean{
    const st=this.state,gear=st.gear;
    if(!gear||st.route!=='town')return false;
    const it=gear.items.find(x=>x.id===id);if(!it)return false;
    const plan=temperPlan(it,choice,st.codex??[]);
    if(!plan)return false;
    const {seals,iron,dust,cores,runes,item}=plan,m=gear.materials;
    if((st.huntSeals??0)<seals||m.iron<iron||m.dust<dust||m.cores<cores||!creditRunes(st,-runes))return false;
    st.huntSeals=(st.huntSeals??0)-seals;
    st.gear={...gear,items:gear.items.map(x=>x===it?item:x),materials:{iron:m.iron-iron,dust:m.dust-dust,cores:m.cores-cores}};
    this.commit();return true;
  }
  equipBestRelics():number{
    if(this.state.route!=='town'||!this.state.gear)return 0;
    const {gear,changed}=equipBestGear(this.state.gear,this.state.classId==='mage');
    if(changed<=0)return 0;
    this.state.gear=gear;syncStoryMirrors(this.state);this.commit();return changed;
  }
  inscribeRelic(id:string,kind:RelicOath|null){return this.replaceGear(inscribeGear(this.state.gear,id,kind));}
  removeRelic(slot:GearSlot){return this.replaceGear(unequipGear(this.state.gear,slot));}
  salvageRelic(id:string){
    const prev=this.state.gear?.items.find(p=>p.id===id);
    if(!prev)return false;
    const gear=salvageGear(this.state.gear,id);
    if(!gear||this.state.route!=='town')return false;
    const shards=salvageCodexShards(prev);
    if(shards)this.state.codexShards=(this.state.codexShards??0)+shards;
    this.state.gear=gear;this.commit();return true;
  }
  toggleLockRelic(id:string){return this.replaceGear(toggleLockGear(this.state.gear,id));}
  batchSalvageRelics(maxRarity:'common'|'uncommon'|'rare'='rare'):number{
    if(this.state.route!=='town')return 0;
    const res=batchSalvageGear(this.state.gear,maxRarity,this.state.classId==='mage');
    if(res.count<=0)return 0;
    this.state.gear=res.gear;
    if(res.shards>0)this.state.codexShards=(this.state.codexShards??0)+res.shards;
    this.commit();
    return res.count;
  }
  claimOverflowRelic(id:string){return this.replaceGear(claimOverflowGear(this.state.gear,id));}
  relicEnhanceDiscount(slot:GearSlot):number{
    const bonus=townForgeBonus(this.state.town);
    if(slot==='weapon')return bonus.weaponDiscount??0;
    if(slot==='coat'||slot==='greaves'||slot==='boots')return bonus.armorDiscount??0;
    return 0;
  }
  enhanceRelic(id:string):boolean|null{
    if(this.state.route!=='town')return null;
    const item=this.state.gear?.items.find(p=>p.id===id);
    if(!item)return null;
    const bonus=townForgeBonus(this.state.town);
    const result=enhanceGear(this.state.gear,id,Math.random,this.relicEnhanceDiscount(item.slot),bonus.pityMult??1);
    if(!result||!this.replaceGear(result.gear))return null;
    return result.success;
  }
  inheritRelic(fromId:string,toId:string):boolean{
    const disc=townForgeBonus(this.state.town).inheritDiscount??0;
    return this.replaceGear(inheritGear(this.state.gear,fromId,toId,disc));
  }
  rerollRelic(id:string):boolean{
    const bias=townForgeBonus(this.state.town).rerollCaster===true||this.state.classId==='mage';
    return this.replaceGear(rerollGearAffix(this.state.gear,id,bias));
  }
  codexMode(effect:string,set:GearSetId){
    const st=this.state;
    if(st.codex?.includes('s:'+set)&&st.codex.includes('u:'+effect))return 'known';
    if(st.level>=30&&!st.claims['codex.discovery'])return 'discovery';
    return 'locked';
  }
  craftMythicFromCodex(slot:GearSlot,uniqueEffectId:string,setId:GearSetId):boolean{
    const st=this.state;
    if(st.route!=='town'||(st.codexShards??0)<GEAR_RULES.codexCraftShards)return false;
    const mode=this.codexMode(uniqueEffectId,setId);if(mode==='locked')return false;
    const res=craftCodexMythic(st.gear,slot,uniqueEffectId,setId,st.revision+1);
    if(!res)return false;
    st.codexShards=(st.codexShards??0)-GEAR_RULES.codexCraftShards;
    if(mode==='discovery')st.claims['codex.discovery']=true;
    st.gear=res.gear;
    const codex=new Set(st.codex??[]);codex.add('u:'+uniqueEffectId);codex.add('s:'+setId);st.codex=[...codex];
    this.commit();return true;
  }
  toggleSkillRune(runeId:string,training=false):boolean{
    const st=this.state,rune=findSkillRune(runeId);
    const path:PathId=st.profession??st.classId;
    if(!rune||rune.path!==path)return false;
    const cap=unlockedRuneSlots(st.level,training);
    const cur=[...(st.skillRunes?.[path]??[])];
    const idx=cur.indexOf(runeId);
    if(idx>=0){cur.splice(idx,1);}
    else{if(cap<=0)return false;if(cur.length>=cap)cur.shift();cur.push(runeId);}
    st.skillRunes={...(st.skillRunes??{}),[path]:cur};
    this.commit();return true;
  }
  activeKeystone(path?:PathId):string|undefined{
    const target:PathId=path??this.state.profession??this.state.classId;
    const id=this.state.keystoneRunes?.[target];
    if(!id)return undefined;
    const def=findKeystoneRune(id);
    return def?.path===target?def.id:undefined;
  }
  setKeystoneRune(path:PathId,id:string|null):boolean{
    const st=this.state;
    if(id===null){
      if(!st.keystoneRunes?.[path])return false;
      const next={...st.keystoneRunes};
      delete next[path];
      if(Object.keys(next).length)st.keystoneRunes=next;
      else delete st.keystoneRunes;
      this.commit();return true;
    }
    const def=findKeystoneRune(id);
    if(!def||def.path!==path||st.keystoneRunes?.[path]===def.id)return false;
    st.keystoneRunes={...(st.keystoneRunes??{}),[path]:def.id};
    this.commit();return true;
  }
  setAssistJob(job:PathId|null):boolean{
    if(this.state.route!=='town'||job!==null&&(!isProfession(job)&&job!=='swordsman'&&job!=='mage'||job===(this.state.profession??this.state.classId)))return false;
    if(job===null)delete this.state.assistJob;else this.state.assistJob=job;
    this.commit();return true;
  }
  exportSave():string{return exportSaveJson(this.state);}
  importSave(rawJson:string):boolean{
    const parsed=parseSaveJson(rawJson);
    if(!parsed)return false;
    this.state={...parsed,revision:Math.max(this.state.revision,parsed.revision)+1};
    this.vaultCache=undefined;this.loadedRecord=undefined;
    this.save();
    for(const fn of this.listeners)fn();
    return true;
  }
  equipItem(id:string|null):boolean{
    // Legacy callers keep their public entry point. It now writes the same equipped IDs as the five-slot workshop.
    const st=this.state,a=id?content.items[id]:null;
    if(id&&(!a||!st.inventory[id]||a.classId&&a.classId!==st.classId||!['weapon','armor','talisman'].includes(a.kind)))return false;
    const slot=a?storySlot(a):'charm';
    if(id&&a?.relic)uniteStoryGear(st);
    if(st.gear){
      const signed=id&&a?.relic?st.gear.items.find(it=>it.storyId===id):null;
      if(id&&a?.relic&&!signed)return false;
      if(signed)st.gear=equipGear(st.gear,signed.id)??st.gear;
      else st.gear=unequipGear(st.gear,slot)??st.gear;
    }
    if(slot==='weapon')st.books[st.classId].weapon=id!;
    else if(slot==='coat')st.equipment.armor=id!;
    else st.equipment.charm=id;
    syncStoryMirrors(st);this.commit();return true;
  }
  price(id:string,vendor='merchant'){
    const item=content.items[id];if(!item?.price)return 0;
    const discount=vendor==='merchant'&&(this.state.town==='sanctuary'&&this.state.flags.merchantFriend===true||
      blessing(this.state,this.state.town,vendor).level>=3);
    return Math.max(item.sell||0,item.effect==='runes'?item.power||0:0,Math.floor(item.price*(discount?.9:1)));
  }
  buy(id:string,vendor='merchant'):boolean{
    const st=this.state,item=content.items[id],npc=content.npcs[vendor],price=this.price(id,vendor);
    if(st.route!=='town'||!this.currentTown().people.includes(vendor)||!npc?.shop?.includes(id)||!item||!price||st.runes<price||item.requiresBoss&&!st.defeated.includes(item.requiresBoss)||item.effect==='flask'&&st.maxFlasks>=7)return false;
    if(!creditItem(st,id))return false;creditRunes(st,-price);if(item.effect==='flask')st.maxFlasks++;this.commit();return true;
  }
  sell(id:string):boolean{
    const item=content.items[id],st=this.state;if(st.route!=='town'||!item?.sell||!st.inventory[id])return false;
    st.inventory[id]--;creditRunes(st,item.sell);this.commit();return true;
  }
  useItem(id:string,apply?:(effect:string,power:number)=>boolean):boolean{
    const item=content.items[id],st=this.state;if(item?.kind!=='consumable'||!st.inventory[id])return false;
    if(item.effect==='runes')creditRunes(st,item.power||0);else if(!apply?.(item.effect||'',item.power||0))return false;
    st.inventory[id]--;this.commit();return true;
  }
  forgeCost(kind:ForgeKind):number{
    const base=({weapon:200,armor:180,flask:250}[kind])*Math.pow(({weapon:1.5,armor:1.45,flask:1.58}[kind]),this.state.forge[kind]);
    const bonus=townForgeBonus(this.state.town);
    const disc=kind==='weapon'?(bonus.weaponDiscount??0):kind==='armor'?(bonus.armorDiscount??0):(bonus.flaskDiscount??0);
    return Math.floor(base*(1-disc));
  }
  upgrade(kind:ForgeKind):boolean{const st=this.state,cost=this.forgeCost(kind);if(st.route!=='town'||st.forge[kind]>=({weapon:12,armor:10,flask:8}[kind])||!creditRunes(st,-cost))return false;st.forge[kind]++;this.commit();return true;}
  craft(id:string):boolean{
    const st=this.state,r=content.recipes[id];if(st.route!=='town'||!r||st.claims['craft:'+id]||st.inventory[r.output]||!st.defeated.includes(r.requiresBoss)||(st.inventory.forge_shard||0)<r.shards||st.runes<r.runes)return false;
    creditRunes(st,-r.runes);st.inventory.forge_shard-=r.shards;creditItem(st,r.output);st.claims['craft:'+id]=true;this.commit();return true;
  }
  riverRescueStatus(index:number):'unheard'|'promised'|'rescued'{
    return riverRescueCleared(this.state,index)?'rescued':riverRecord(this.state,index)?'promised':'unheard';
  }
  canEnterRiverRescue(index:number):boolean{
    const s=this.state,r=s.run,stop=RIVER_STOPS[index];
    return !!(stop&&r&&!r.delve&&s.route==='dungeon'&&stop.dungeon===r.dungeon&&stop.room===r.room&&
      this.riverRescueStatus(index)==='promised'&&nextRiverRescue(s)===index&&this.roomClear());
  }
  enterRiverRescue(index:number,checkpoint?:CombatCheckpoint):boolean{
    if(!this.canEnterRiverRescue(index)||checkpoint&&!(checkpoint.player.hp>0))return false;
    const r=this.state.run!;
    r.events[RIVER_RESCUE_ACTIVE]=true;
    return this.enterRoom(riverRoomKey(index,'approach'),checkpoint);
  }
  riverObjective(){
    const s=this.state,r=s.run,field=r&&riverRescueRoom(r.room);
    if(!r||s.route!=='dungeon'||!field)return;
    const record=riverRecord(s,field.index);if(!record)return;
    const lane=riverLane(field.index,record.reply,field.stage);
    const one=r.events[r.room+'-1']===true,two=r.events[r.room+'-2']===true,escort=!!lane.escort;
    const twins=field.index===5&&field.stage==='approach'&&riverRecord(s,4)?.reply==='divert',balanced=twins&&r.events[r.room+'-3']===true;
    const escortsDone=escort&&this.currentEscortDone(),total=2+Number(escort)+Number(twins);
    // Each field station and its on-screen prompt share a single active step.
    // Slain includes completed waves. A gap between waves is not a clear.
    const blocked=(r.slain[r.room]?.length??0)<lane.foes.length||!!r.events[LAST_BLAST];
    let target:string|undefined,hint:string;
    if(two)hint=field.stage==='approach'?'去'+riverLane(field.index,record.reply,'landing').name+' →':'回'+RIVER_STOPS[field.index].location+' →';
    else if(!one){
      target=r.room+'-1';
      hint=twins&&r.events[r.room+'-slipped']?'配重滑脱 · 重挂西岸':this.currentRoom()?.objects?.[0].name??lane.actions[0][1];
    }else if(twins&&!balanced){
      target=r.room+'-3';
      const seconds=Math.max(0,Math.ceil(RIVER_BALANCE_WINDOW-(r.seconds-(r.riverBalanceStarted??r.seconds))));
      hint='赶到东岸锁紧配重 · '+seconds+' 秒';
    }else if(escort&&!escortsDone)hint='贴近'+lane.escort![0]+'前进';
    else if(blocked)hint=r.events[LAST_BLAST]?'避开余爆':'击退拦路者';
    else if(field.index===4&&field.stage==='landing'&&!riverTideLow(r.seconds)){
      hint='涨潮 · '+Math.ceil(8-r.seconds%8)+' 秒后起模';
    }else{
      target=r.room+'-2';
      hint=lane.actions[1][1];
    }
    return {...field,reply:record.reply,title:lane.name,hint,target,done:Number(one)+Number(two)+Number(escortsDone)+Number(balanced),total};
  }
  nextRiverStop():number|undefined{
    const s=this.state,run=s.run,next=riverCount(s);
    if(next===RIVER_STOPS.length)return;
    if(s.route==='town'){
      return RIVER_STOPS.slice(0,next+1).every(stop=>s.defeated.includes(stop.boss))?next:undefined;
    }
    if(s.route!=='dungeon'||!run||run.delve)return;
    const current=RIVER_STOPS.findIndex(stop=>stop.dungeon===run.dungeon&&stop.room===run.room);
    return current>=next&&this.roomClear()?next:undefined;
  }
  answerRiver(index:number,reply:RiverReply):boolean{
    if(index!==this.nextRiverStop())return false;
    const flags=riverReplyFlags(this.state,index,reply);
    if(!flags)return false;
    flags[RIVER_FIELD_EDITION]=true;
    this.state.flags=flags;
    this.commit();return true;
  }
  resolveChronicle(id:string,choice:string):boolean{
    const c=content.chronicles.find(v=>v.id===id),st=this.state,key='chronicle_'+id;
    if(!c||c.requiresBoss&&!st.defeated.includes(c.requiresBoss)||st.flags[key]||!c.choices.some(v=>v.id===choice))return false;
    st.flags[key]=choice;st.flags[chronicleAnswerKey(id)]=true;this.commit();return true;
  }
  claimTownKeepsake(npc:string):boolean{
    if(!giveKeepsake(this.state,npc))return false;
    this.commit();return true;
  }
  replyToNPC(id:string,choice:string):boolean{
    const n=content.npcs[id],st=this.state,b=n?.branches?.find(v=>v.id===choice);if(st.route!=='town'||!this.currentTown().people.includes(id)||!b||st.flags['choice_'+id]||b.requiresBoss&&!st.defeated.includes(b.requiresBoss))return false;
    st.flags['choice_'+id]=choice;st.flags[b.flag]=true;this.commit();return true;
  }
  claimNames():boolean{
    const st=this.state,q=content.npcs.wanderer.sideQuest;if(!q||st.route!=='town'||!this.currentTown().people.includes('wanderer')||st.claims['names']||!q.requires.every(id=>st.defeated.includes(id)))return false;
    st.claims.names=true;creditRunes(st,q.reward.runes);creditSP(st,q.reward.skillPoints);creditXP(st,560);this.commit();return true;
  }
  hasSeenBeat(id:string):boolean{
    return !!this.state.seenBeats?.includes(id);
  }
  markBeatSeen(id:string):void{
    if(!id||this.state.seenBeats?.includes(id))return;
    if(id.startsWith('bond_')){
      const s=this.state;
      if(s.route!=='town'||s.town!=='sanctuary')return;
      const npc=CORE_TOWN_NPC_IDS.find(person=>bondVisit(s,person)?.sceneId===id);
      if(!npc||!localPerson(s,npc))return;
      const visit=bondVisit(s,npc)!;
      const previous=s.npcBonds?.[npc];
      const stage=Math.max(visit.stage,previous?.stage??0);
      s.npcBonds={...s.npcBonds,[npc]:{...previous,stage,...(stage===4?{unlockedBlessing:true}:{})}};
    }
    this.state.seenBeats=[...(this.state.seenBeats??[]),id];
    this.commit();
  }
  consumeTelemetryReaction(beatId:string):void{
    this.markBeatSeen(beatId);
  }
  recordTelemetry(patch:Partial<V7TelemetrySnapshot>):void{
    if(this.state.run?.dungeon==='training')return;
    const prev=this.state.telemetry??{deathStreak:0,vowHeat:0};
    this.state.telemetry={
      ...prev,
      ...patch,
      deathStreak:Math.max(0,Math.floor(patch.deathStreak??prev.deathStreak)),
      vowHeat:Math.max(0,Math.floor(patch.vowHeat??prev.vowHeat)),
    };
    this.commit();
  }
  private recordRunTelemetry(r:Expedition,d:DungeonDefinition,reason:ResultReason):void{
    if(r.dungeon==='training')return;
    const st=this.state;
    const prev=st.telemetry??{deathStreak:0,vowHeat:0};
    const maxHp=Math.max(1,this.getLoadout().stats.maxHp);
    const partnerId=st.assistJob;
    const vowHeat=Math.max(prev.vowHeat,r.vowHeat??computeVowHeat(st.ashenVows),st.delveModifiers?.length??0);
    if(reason==='death'){
      st.telemetry={
        ...prev,
        deathStreak:(prev.deathStreak||0)+1,
        lastDeathBy:prev.lastDeathBy??d.boss??r.room,
        partnerId,
        vowHeat,
      };
    }else if(reason==='victory'){
      const clutch=r.checkpoint
        ?r.checkpoint.player.hp<=maxHp*.15
        :r.damageTaken>=maxHp*.85;
      st.telemetry={
        ...prev,
        deathStreak:0,
        lastDeathBy:undefined,
        ...(d.boss?{lastBossId:d.boss,lastBossNoHit:r.damageTaken<=0,lastBossClutch:clutch}:{}),
        partnerId,
        vowHeat,
      };
      // Organically complete matching companion vow trial on real dungeon/boss clear.
      const candidates:PathId[]=[];
      const activePath=st.profession??st.classId;
      if(activePath)candidates.push(activePath);
      if(st.assistJob&&st.assistJob!==activePath)candidates.push(st.assistJob);
      for(const job of candidates){
        const def=V7_COMPANIONS[job];
        if(!def||st.companionTrials?.[job]==='complete')continue;
        if(def.trialChapterDungeon===d.id||(d.boss&&def.trialBossId===d.boss)){
          st.companionTrials={...(st.companionTrials??{}),[job]:'complete'};
        }
      }
    }else{
      st.telemetry={...prev,partnerId,vowHeat};
    }
  }
  npcBondStage(npcId:CoreTownNpcId):number{
    const st=this.state;
    const explicit=st.npcBonds?.[npcId]?.stage??0;
    const affLv=affinityLevel(st.affinity?.[npcId]);
    let derived=0;
    if(npcId==='keeper'){
      if((st.clears.rootcourt??0)>0||st.defeated.includes('rootwarden'))derived=1;
      if(st.defeated.includes('bellsaint'))derived=Math.max(derived,2);
      if(st.v7Oaths?.act5_truth||st.defeated.includes('sunbeast'))derived=Math.max(derived,3);
    }else if(npcId==='smith'){
      if((st.clears.rootcourt??0)>0)derived=1;
      if(st.defeated.includes('frostking'))derived=Math.max(derived,2);
      if(st.v7Oaths?.act4_anvil)derived=Math.max(derived,3);
    }else if(npcId==='mentor'){
      if((st.clears.rootcourt??0)>0)derived=1;
      if(st.defeated.includes('bellsaint'))derived=Math.max(derived,2);
      if(st.v7Oaths?.act2_bell)derived=Math.max(derived,3);
    }else if(npcId==='wanderer'){
      if(st.defeated.includes('bellsaint'))derived=1;
      if((st.clears.tidalwell??0)>0||st.defeated.includes('tidalwidow'))derived=Math.max(derived,2);
      if(st.v7Oaths?.act3_name)derived=Math.max(derived,3);
    }else if(npcId==='xiaohe'){
      if(st.flags.prologueRescued===true||st.flags.seventhLampHome===true)derived=1;
      if(st.flags.whiteClothDelivered===true||(st.clears.belltower??0)>0)derived=Math.max(derived,2);
      if(st.v7Oaths?.act1_lamp)derived=Math.max(derived,3);
    }
    // The unlocked mark, carrier and journal must agree, even on a migrated save.
    return affLv>=5?4:Math.min(4,Math.max(0,explicit,derived));
  }
  advanceNpcBond(npcId:CoreTownNpcId,stage:number,route?:string):boolean{
    const clamped=Math.max(0,Math.min(4,Math.floor(stage)));
    const prev=this.state.npcBonds?.[npcId];
    const current=this.npcBondStage(npcId);
    if(clamped<=(prev?.stage??0)&&(!route||prev?.route===route))return false;
    const nextStage=Math.max(prev?.stage??0,current,clamped);
    this.state.npcBonds={
      ...(this.state.npcBonds??{}),
      [npcId]:{
        ...(prev??{}),
        stage:nextStage,
        ...(route?{route}:{}),
        ...(nextStage>=4?{unlockedBlessing:true}:{}),
      },
    };
    this.commit();
    return true;
  }
  companionTrialStatus(job:PathId):CompanionTrialState{
    return deriveCompanionTrialState(this.state,job);
  }
  companionTier(job:PathId):PartnerBondTier{
    return companionBondTier(this.state,job);
  }
  completeCompanionTrial(job:PathId):boolean{
    if(!V7_COMPANIONS[job]||this.state.companionTrials?.[job]==='complete')return false;
    this.state.companionTrials={...(this.state.companionTrials??{}),[job]:'complete'};
    this.commit();
    return true;
  }
  resolveV7Oath(actId:V7OathActId,choiceId:string):boolean{
    const rule=V7_OATH_RULES[actId];if(!rule)return false;
    const legacyChoiceId=Object.hasOwn(rule.choices,choiceId)?rule.choices[choiceId]:undefined;
    if(!legacyChoiceId)return false;
    const existing=this.state.v7Oaths?.[actId];
    const isSparkUpgrade=actId==='act5_truth'&&choiceId==='shared_dawn_spark'&&existing!=='shared_dawn_spark'&&!this.state.ending;
    if(existing&&!isSparkUpgrade)return false;
    if(actId==='act5_truth'&&choiceId==='shared_dawn_spark'&&!sharedDawnPrereqsMet(this.state))return false;
    this.state.v7Oaths={...(this.state.v7Oaths??{}),[actId]:choiceId};
    const legacyKey='chronicle_'+rule.legacyChronicleId;
    if(!this.state.flags[legacyKey])this.state.flags[legacyKey]=legacyChoiceId;
    const seen=new Set(this.state.seenBeats??[]);
    seen.add(rule.sceneId);
    if(isSparkUpgrade)seen.add('town_act5_spark_upgrade');
    this.state.seenBeats=[...seen];
    this.state.telemetry={deathStreak:0,vowHeat:0,...(this.state.telemetry??{}),lastOath:actId+':'+choiceId};
    this.commit();
    return true;
  }
  sharedDawnStatus():SharedDawnStatus{
    return computeSharedDawnStatus(this.state);
  }
  canUnlockSharedDawn():boolean{
    return computeSharedDawnStatus(this.state).unlocked;
  }
  epilogue():string[]{
    const st=this.state,legacyEnding=content.endings[st.ending||''];
    const baseLines=legacyEnding
      ?legacyEnding.text.map(line=>this.chapterLine(line))
      :st.ending==='shared_dawn'
        ?[...SHARED_DAWN_LINES]
        :null;
    if(!baseLines)return [];
    const lines=[...baseLines];
    const cloth=whiteClothEpilogue(st);if(cloth)lines.push(cloth);
    for(const c of content.chronicles){const choice=st.flags['chronicle_'+c.id];if(typeof choice==='string'&&content.chronicleAftermath[c.id]?.[choice])lines.push(content.chronicleAftermath[c.id][choice]);}
    for(const [id,line] of Object.entries(content.contractAftermath))if(this.missionStatus(id)==='complete')lines.push(line);
    return lines;
  }
  chooseEnding(id:string):boolean{
    const eligibleEnding=!!content.endings[id]||(id==='shared_dawn'&&this.canUnlockSharedDawn());
    if(this.state.ending||!eligibleEnding||this.missionStatus('q6')!=='complete'||this.state.town!=='sanctuary'||this.state.route!=='town')return false;
    // An ending choice writes only the ending and revision on an untouched old save.
    // Its hotbar is already migrated in memory and will persist at the next checkpoint.
    const original=this.loadedRecord;
    if(original&&original.revision===this.state.revision&&this.storage){
      const latest=readRaw(this.storage,SAVE_KEY);
      if(JSON.stringify(latest)!==JSON.stringify(original))return false;
      const revision=this.state.revision+1;
      if(!writeSave({...original,ending:id,revision},this.storage))return false;
      this.state={...this.state,ending:id,revision};this.loadedRecord=undefined;
      for(const fn of this.listeners)fn();
    }else{this.state.ending=id;this.commit();}
    return true;
  }
  private ensureBounties(){
    const today=todayKey();
    if(!this.state.bounties||this.state.bounties.date!==today){
      this.state.bounties={date:today,kills:{},claimed:[]};
    }
    return this.state.bounties;
  }
  private bumpBounty(id:DailyBounty['id'],delta:number){
    const b=this.ensureBounties();
    b.kills[id]=(b.kills[id]||0)+delta;
  }
  bountyStatus(){
    const b=this.state.bounties?.date===todayKey()?this.state.bounties:{date:todayKey(),kills:{},claimed:[]};
    return DAILY_BOUNTIES.map(def=>({def,count:b.kills[def.id]||0,claimed:b.claimed.includes(def.id)}));
  }
  claimBounty(id:DailyBounty['id']):boolean{
    if(this.state.route!=='town')return false;
    const def=DAILY_BOUNTIES.find(d=>d.id===id);
    if(!def)return false;
    const b=this.ensureBounties();
    if(b.claimed.includes(id)||(b.kills[id]||0)<def.goal)return false;
    b.claimed.push(id);
    creditRunes(this.state,def.runes);creditXP(this.state,def.xp);
    const g=this.state.gear??{version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:0}};
    this.state.gear={...g,materials:{iron:g.materials.iron+def.iron,dust:g.materials.dust+def.dust,cores:g.materials.cores+def.cores}};
    this.commit();return true;
  }
  orderMeal(mealId:string):boolean{
    const st=this.state,meal=findTownMeal(mealId);
    if(st.route!=='town'||!meal||meal.town!==st.town||st.runes<meal.price)return false;
    creditRunes(st,-meal.price);st.mealBuff=meal.id;this.commit();return true;
  }
  exchangeForgeShard():boolean{
    const st=this.state;
    if(st.route!=='town'||(st.inventory.forge_shard||0)<1)return false;
    st.inventory.forge_shard--;
    const g=st.gear??{version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:0}};
    st.gear={...g,materials:{...g.materials,dust:g.materials.dust+6,cores:g.materials.cores+2}};
    this.commit();return true;
  }
  sellAllJunk():{count:number;runes:number}{
    const st=this.state;
    if(st.route!=='town')return {count:0,runes:0};
    let count=0,runes=0;
    for(const [id,n] of Object.entries(st.inventory)){
      if(n<=0||id==='forge_shard'||id===bellProof)continue;
      const item=content.items[id];
      if(item?.kind==='material'&&item.sell){count+=n;runes+=n*item.sell;st.inventory[id]=0;}
    }
    if(count>0){creditRunes(st,runes);this.commit();}
    return {count,runes};
  }
  buyRegionalPack(packId:string):boolean{
    const st=this.state,pack=REGIONAL_PACKS.find(p=>p.id===packId);
    if(st.route!=='town'||!pack||pack.town!==st.town||st.runes<pack.price)return false;
    creditRunes(st,-pack.price);
    if(pack.kind==='item'&&pack.itemId){creditItem(st,pack.itemId,pack.amount);}
    else{
      const g=st.gear??{version:1,items:[],equipped:{},materials:{iron:0,dust:0,cores:0}};
      const key=pack.kind as 'iron'|'dust'|'cores';
      st.gear={...g,materials:{...g.materials,[key]:g.materials[key]+pack.amount}};
    }
    this.commit();return true;
  }
  deliverWord(quest:string,host:string):boolean{
    const s=this.state,letter=waitingLetters(s,host).find(l=>l.quest===quest),pos=this.currentTown().peoplePositions[host];
    if(!letter||s.route!=='town'||!pos||Math.hypot(pos.x-s.townPosition.x,(pos.y-s.townPosition.y)*1.4)>125)return false;
    const key=residentKey(s.town,host);
    s.claims[receipt(letter)]=true;
    s.affinity={...s.affinity,[key]:(s.affinity?.[key]??0)+3};
    this.commit();return true;
  }
  carryWord(id:string):boolean{
    const s=this.state;
    if(s.route!=='town'||!localPerson(s,id)||blessing(s,s.town,id).level<2)return false;
    s.flags.carrier=id;s.flags.carrierTown=s.town;
    this.commit();return true;
  }
  giftNpc(npcId:string,itemId:string):boolean{
    const st=this.state,gift=AFFINITY_GIFTS.find(g=>g.itemId===itemId);
    if(st.route!=='town'||!gift||!localPerson(st,npcId)||(st.inventory[itemId]||0)<1)return false;
    const key=residentKey(st.town,npcId),amount=gift.points+(gift.itemId===favorite(npcId)?1:0);
    st.inventory[itemId]--;
    st.affinity={...(st.affinity??{}),[key]:(st.affinity?.[key]||0)+amount};
    this.commit();return true;
  }
  recordLoreEcho(entry:string):void{
    if(!entry||this.state.lore.includes(entry))return;
    this.state.lore=[...this.state.lore,entry];
  }
  setSettings(settings:Partial<VisualSettings>){
    this.state.settings={...this.state.settings,...settings};
    if(settings.commandWindowMs!==undefined)this.state.settings.commandWindowMs=directionWindow(settings.commandWindowMs);
    this.commit();
  }
  private mark(id:string){if(!this.state.tutorial.includes(id))this.state.tutorial.push(id);}
  markTutorial(id:string){if(!content.tutorial.some(t=>t.id===id)||this.state.tutorial.includes(id))return;this.mark(id);this.commit();}
}
