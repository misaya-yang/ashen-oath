import {riverRescueRoom,withRiverRooms} from '../data/riverRescue';
import {RIVER_FIELD_EDITION,riverLegacyEnding} from '../domain/riverWatch';
import {nightHunt} from '../data/nightHunts';
import {crossing} from '../data/crossings';
import {chronicle} from '../data/chronicles';
import {readNumberPins,readPages} from '../domain/skillPages';
import {currentLoadout} from '../domain/progression';
import {findLesson} from '../data/learnable';
import {DELVE_MODIFIERS} from '../data/endgame';
import {volumePercent} from '../shared/audioMix';
import {migrateSkillSlots} from '../domain/skillSlots';
import {isProfession,repairProfessionBar,validBar} from '../domain/professionBars';
import {directionWindow,PROFESSIONS} from '../data/professions';
import {findAdvancedOrPassive} from '../data/advancedArts';
import {MAX_HUNT} from '../data/hunts';
import {uniteStoryGear,syncStoryMirrors} from '../domain/storyGear';
import {readSetResonance} from '../shared/setResonance';
import {normalizeGear} from '../domain/gear';
import {combatBalance} from '../data/combatBalance';
import {HUNT_EDITION,storyRoute,unlockedHunt} from '../data/returnHunts';
import {surveyAtDeparture,SURVEY_EDITION,withExpeditionSurvey} from '../data/expeditionSurvey';
import {content} from '../data/content';
import {frontier,frontierOpen} from '../data/frontiers';
import {returnee} from '../data/returnees';
import {freshState,initialBook,classIds,creditXP} from '../domain/progression';
import type {CampaignState,Earnings,Expedition,MissionStatus,RunResult} from '../domain/types';
import type {ClassId,CombatCheckpoint,Difficulty} from '../shared/types';
import {hasSecretMerchant} from '../domain/flipRewards';
import {readVaultClearRecords,recordVaultClear} from '../domain/vaultClearRecords';
import {VAULT_ID,isDelveReserveId,delveDifficulty,delveDungeon,readDelve,readDelveRecords,scoreDelve} from '../data/delves';
import {PROLOGUE_DUNGEON,PROLOGUE_DUNGEON_ID} from '../data/prologue';
import {
  CHAPTER_BEAT_DUNGEONS,
  CORE_TOWN_NPC_IDS,
  STORY_BOSS_IDS,
  V7_OATH_ACT_IDS,
  V7_OATH_RULES,
  isValidV7OathChoice,
  mapLegacyChroniclesToOaths,
  type CoreTownNpcId,
  type V7OathActId,
} from '../data/v7NarrativeCore';
import type {CompanionTrialState,NpcBondState,V7TelemetrySnapshot} from '../domain/types';
import {V7_ARENA_EDITION,findCursedBargain,isRoomArchetype,type RoomArchetype} from '../data/v7ArenaMechanics';
import {computeVowHeat,MAX_VOW_HEAT,normalizeAshenVows} from '../data/v7Endgame';
import {findKeystoneRune} from '../data/v7BuildSystem';

type Fields=Record<string,unknown>;
const obj=(v:unknown):Fields=>v&&typeof v==='object'&&!Array.isArray(v)?v as Fields:{};
const list=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
const str=(v:unknown,d='')=>typeof v==='string'?v:d;
const num=(v:unknown,d=0)=>typeof v==='number'&&Number.isFinite(v)?v:d;
const integer=(v:unknown,d=0)=>Math.max(0,Math.floor(num(v,d)));
const bounded=(v:unknown,lo:number,hi:number,d:number)=>Math.min(hi,Math.max(lo,num(v,d)));
const strings=(v:unknown):string[]=>[...new Set(list(v).filter((x):x is string=>typeof x==='string'))];
const totals=(v:unknown)=>Object.fromEntries(Object.entries(obj(v)).filter(([,n])=>typeof n==='number'&&n>0).map(([id,n])=>[id,integer(n)]));
const truths=(v:unknown):Record<string,boolean>=>Object.fromEntries(Object.entries(obj(v)).filter(([,n])=>n===true).map(([k])=>[k,true]));
const difficulty=(v:unknown):Difficulty=>v==='challenge'||v==='explore'?v:'standard';
const classId=(v:unknown):ClassId=>v==='mage'?'mage':'swordsman';
const point=(v:unknown,fallback:{x:number;y:number})=>({x:num(obj(v).x,fallback.x),y:bounded(obj(v).y,354,536,fallback.y)});
const missionStatus=(v:unknown):v is MissionStatus=>['active','ready','complete','available','locked'].includes(str(v));
function earned(raw:unknown):Earnings{const r=obj(raw);return {xp:integer(r.xp),runes:integer(r.runes),sp:integer(r.sp),drops:totals(r.drops)};}
function normalizeBook(id:ClassId,raw:Fields,buildData:unknown,fallbackPoints=2){
  const book=initialBook(id),learned=totals(raw.skills);
  for(const [key,rank] of Object.entries(learned)){
    const s=content.skills[key]??findAdvancedOrPassive(key)??findLesson(key,id);if(s?.classId===id)book.skills[key]=Math.min(rank,s.maxRank);
  }
  const slots=(v:unknown)=>migrateSkillSlots(list(v),book.skills);
  const equipped=raw.equipped??raw.equippedSkills;if(Array.isArray(equipped))book.equipped=slots(equipped);
  const builds=list(buildData||raw.builds);book.builds=[0,1,2].map(i=>Array.isArray(builds[i])?slots(builds[i]):null);
  const weapon=content.items[str(raw.weapon)];if(weapon?.kind==='weapon'&&(!weapon.classId||weapon.classId===id))book.weapon=weapon.id;
  book.points=integer(raw.points??raw.skillPoints,fallbackPoints);return book;
}
function checkpointEnemies(raw:unknown):CombatCheckpoint['enemies']{
  return list(raw).map(rawEnemy=>{
    const e=obj(rawEnemy),hp=Math.max(0,num(e.hp));
    return {uid:str(e.uid),hp,x:num(e.x,560),y:bounded(e.y,332,566,445),phase:integer(e.phase,1),dead:e.dead===true||hp===0};
  }).filter(e=>e.uid);
}
function checkpoint(raw:unknown,room:string,legacy:boolean):CombatCheckpoint|null {
  const o=obj(raw),p=legacy?o:obj(o.player);if(!Object.keys(p).length||!Number.isFinite(p.x)||!Number.isFinite(p.hp))return null;
  const foes=legacy?Object.entries(obj(o.foes)).map(([uid,rawEnemy])=>({...obj(rawEnemy),uid:room+'/'+uid})):list(o.enemies);
  const savedWard=legacy?{}:obj(o.ward),amount=num(savedWard.amount),remaining=num(savedWard.remaining);
  const ward=amount>0&&remaining>0?{ward:{amount,remaining}}:{};
  const l=obj(o.guardLedger),guardLedger=(!legacy&&(num(l.window)>0||num(l.pressure)>0||num(l.broken)>0))?
    {guardLedger:{...((l.issuer==='skill'||l.issuer==='support'||l.issuer==='trigger')?{issuer:l.issuer as 'skill'|'support'|'trigger'}:{}),face:Math.max(0,num(l.face)),window:Math.max(0,num(l.window)),chain:integer(l.chain),pressure:Math.max(0,num(l.pressure)),broken:Math.max(0,num(l.broken)),regen:Math.max(0,num(l.regen))}}:{};
  const moon=obj(o.bloodMoon),rule=combatBalance.bloodMoon;
  const moonRemaining=bounded(moon.remaining,0,rule.duration,0);
  const cooldown=bounded(moon.cooldown,moonRemaining,rule.duration+rule.cooldownAfterSurge,moonRemaining);
  const surge=cooldown>0?{bloodMoon:{remaining:moonRemaining,cooldown,finisherUsed:moon.finisherUsed===true}}:{};
  const link=obj(o.rhythm),peak=bounded(link.peakStyleScore,0,combatBalance.style.max,0);
  const rhythm=num(link.remaining)>0||peak>0?{rhythm:{
    combo:integer(link.combo),damage:integer(link.damage),remaining:bounded(link.remaining,0,combatBalance.doorCarry,0),
    styleScore:bounded(link.styleScore,0,peak,0),peakStyleScore:peak,styleTimeSPlus:Math.max(0,num(link.styleTimeSPlus)),
  }}:{};
  const m=obj(o.roomPressure),roomPressure:CombatCheckpoint['roomPressure']=m.kind==='snow-cord'&&room==='trench'?
    {kind:'snow-cord',silence:bounded(m.silence,0,3.1,0)}:m.kind==='salt-sluice'&&room==='sluice'&&typeof m.far==='boolean'&&
    (m.phase==='tell'||m.phase==='surge'||m.phase==='ebb')?{kind:'salt-sluice',far:m.far,phase:m.phase,left:bounded(m.left,0,3.7,0)}:undefined;
  const r=obj(o.rout),source=str(r.source),remain=bounded(r.remaining,0,6,0);
  const rout=!legacy&&Number.isFinite(r.remaining)&&source.startsWith(room+'/')?{rout:{source,remaining:remain}}:{};
  const resonance=!legacy?readSetResonance(o.resonance):undefined;
  return {...(resonance?{resonance}:{}),...rout,...(roomPressure?{roomPressure}:{}),...ward,...guardLedger,...surge,...rhythm,...(Number.isFinite(o.critState)?{critState:integer(o.critState)>>>0}:{}),time:num(o.time),player:{x:num(p.x,177),y:bounded(p.y,332,566,445),hp:Math.max(0,num(p.hp)),stamina:num(p.stamina),mana:num(p.mana),flasks:integer(p.flasks),cooldowns:Object.fromEntries(Object.entries(obj(p.cooldowns)).filter((entry):entry is [string,number]=>typeof entry[1]==='number'&&Number.isFinite(entry[1])&&entry[1]>0))},
    enemies:checkpointEnemies(foes)};
}
function readRun(st:CampaignState,data:Fields,legacy:boolean):Expedition|null{
  const delve=!legacy&&data.dungeon===VAULT_ID?readDelve(data.delve):null;
  const origin=str(data.origin);
  const rawDungeon=str(data.dungeon);
  const site=frontier(rawDungeon);
  if(site){
    const required=content.towns[site.town].requires;
    if(legacy||!frontierOpen(site,st)||required&&st.quests[required]!=='complete')return null;
  }
  const base=rawDungeon===PROLOGUE_DUNGEON_ID?PROLOGUE_DUNGEON:site??content.dungeons[rawDungeon];
  const hunt=!legacy&&base&&data.returnHuntEdition===HUNT_EDITION&&unlockedHunt(base.id,st)?HUNT_EDITION:undefined;
  const survey=!legacy&&!hunt&&base&&data.surveyEdition===SURVEY_EDITION&&surveyAtDeparture(base.id,obj(data.events))?SURVEY_EDITION:undefined;
  const d=delve?delveDungeon(delve,Object.hasOwn(content.towns,origin)?origin:st.town):base&&withRiverRooms(withExpeditionSurvey(storyRoute(base,hunt),survey),st,obj(data.events));
  const room=delve?.mode==='endless'?d?.rooms[0]:d?.rooms.find(r=>r.key===data.room);if(!d||!room||room.key!==data.room)return null;
  const keep=(v:unknown)=>strings(v).filter(key=>d.rooms.some(r=>r.key===key));
  const path=delve?.mode==='endless'?[room.key]:list(data.path).map(v=>str(v)).filter(key=>d.rooms.some(r=>r.key===key));
  if(path.at(-1)!==room.key)path.push(room.key);
  const kills:Record<string,string[]>={};
  for(const [key,value] of Object.entries(obj(data.slain)))if(d.rooms.some(r=>r.key===key))kills[key]=strings(value).map(slot=>legacy?key+'/'+slot:slot);
  const events=truths(data.events);
  if(nightHunt(d.id)){
    const guard=d.rooms.find(r=>r.key==='ward');
    if(!guard||!guard.foes.every((_,i)=>kills.ward?.includes('ward/mob'+i))||
      !guard.objects?.every(o=>events[o.id]))delete events.frontierRisk;
  }
  if(returnee(d.id)||chronicle(d.id)||crossing(d.id)){
    // A restored branch must agree with the cleared encounter, not just a
    // reward flag. Backtracking removes it from path but keeps the receipts.
    for(const key of ['road','risk']){
      const branch=d.rooms.find(r=>r.key===key),flag=key==='road'?'returnRoad':'frontierRisk';
      const complete=branch&&branch.foes.every((_,i)=>kills[key]?.includes(key+'/mob'+i))&&
        (!branch.escort||events.escorted)&&!branch.objects?.some(o=>!o.optional&&!events[o.id]);
      if(!complete)delete events[flag];
      else if(path.includes(key)&&room.key!==key)events[flag]=true;
    }
    if(events.returnRoad&&events.frontierRisk||room.chief&&!events.returnRoad&&!events.frontierRisk)return null;
  }
  const roomEnemies:Expedition['roomEnemies']={};
  for(const [key,values] of Object.entries(obj(data.roomEnemies))){
    if(d.rooms.some(r=>r.key===key))roomEnemies[key]=checkpointEnemies(values).filter(e=>e.uid.startsWith(key+'/'));
  }
  const riverEscortX:Record<string,number>={};
  for(const [key,x] of Object.entries(obj(data.riverEscortX))){
    const e=riverRescueRoom(key)&&d.rooms.find(r=>r.key===key)?.escort;if(e&&typeof x==='number'&&Number.isFinite(x))riverEscortX[key]=Math.min(e.end,Math.max(e.start,x));
  }
  const oldEarnings=earned(data.earned);if(legacy)oldEarnings.drops=totals(data.drops);
  const v7Arena=!legacy&&data.v7Arena===V7_ARENA_EDITION?V7_ARENA_EDITION:undefined;
  const bargains=!legacy&&Array.isArray(data.bargains)?strings(data.bargains).filter(id=>!!findCursedBargain(id)):[];
  const rawArchetypes=!legacy&&data.roomArchetypes&&typeof data.roomArchetypes==='object'&&!Array.isArray(data.roomArchetypes)?obj(data.roomArchetypes):undefined;
  const roomArchetypes:Record<string,RoomArchetype>={};
  if(rawArchetypes){
    for(const [key,val] of Object.entries(rawArchetypes)){
      if(d.rooms.some(r=>r.key===key)&&isRoomArchetype(val))roomArchetypes[key]=val;
    }
  }
  const runVows=!legacy&&data.ashenVows?normalizeAshenVows(data.ashenVows):undefined;
  const runVowHeat=runVows?computeVowHeat(runVows):0;
  const runBossRemix=!legacy&&data.bossRemix===true?true:undefined;
  const runTrueAether=!legacy&&data.trueAether===true?true:undefined;
  return {...(!legacy&&data.companySteps===9?{companySteps:9 as const}:{}),...(v7Arena?{v7Arena}:{}),...(bargains.length?{bargains}:{}),...(Object.keys(roomArchetypes).length?{roomArchetypes}:{}),...(runVowHeat>0&&runVows?{ashenVows:runVows,vowHeat:runVowHeat}:{}),...(runBossRemix?{bossRemix:true}:{}),...(runTrueAether?{trueAether:true}:{}),...(hunt?{returnHuntEdition:hunt}:{}),...(survey?{surveyEdition:survey}:{}),...(delve?{delve}:{}),...(data.chapterWaves===true?{chapterWaves:true as const}:{}),...(data.chapterOneWaves===true?{chapterOneWaves:true as const}:{}),id:legacy?'legacy-'+integer(data.serial,1):str(data.id,'run-'+st.runCounter),dungeon:d.id,room:room.key,origin:d.town,difficulty:delve?delveDifficulty(delve.mode,difficulty(data.difficulty)):difficulty(data.difficulty),
    entryLevel:integer(data.entryLevel??data.level,st.level),path,visited:delve?.mode==='endless'?[room.key]:[...new Set([...keep(data.visited),room.key])],slain:kills,roomEnemies,events,
    ...(Number.isFinite(data.riverBalanceStarted)?{riverBalanceStarted:bounded(data.riverBalanceStarted,0,num(data.seconds),0)}:{}),...(Object.keys(riverEscortX).length?{riverEscortX}:{}),escortX:typeof data.escortX==='number'?data.escortX:null,checkpoint:checkpoint(data.checkpoint,room.key,legacy),earned:oldEarnings,
    maxCombo:integer(data.maxCombo),damageTaken:num(data.damageTaken),seconds:num(data.seconds),
    ...(!legacy&&num(data.peakStyle)>0?{peakStyle:bounded(data.peakStyle,0,combatBalance.style.max,0)}:{})};
}
function readResult(st:CampaignState,data:Fields,legacy:boolean,death=false):RunResult{
  const r=st.run!,rawD=r.dungeon===PROLOGUE_DUNGEON_ID?PROLOGUE_DUNGEON:frontier(r.dungeon)??content.dungeons[r.dungeon],d=r.delve?delveDungeon(r.delve,r.origin):withRiverRooms(withExpeditionSurvey(storyRoute(rawD,r.returnHuntEdition),r.surveyEdition),st,r.events),
    reason=death?'death':data.reason==='death'||data.reason==='retreat'?data.reason:r.delve?.mode==='endless'?'retreat':'victory';
  const endless=r.delve?.mode==='endless'?r.delve.wave:undefined;
  const delveScore=r.delve?.mode==='daily'&&reason==='victory'?scoreDelve({...r,kills:Object.values(r.slain).reduce((total,room)=>total+room.filter(uid=>!isDelveReserveId(uid)).length,0)}):undefined;
  const grade=str(data.grade,reason==='victory'?'A':'败退');
  const peakStyle=integer(bounded(data.peakStyle??r.peakStyle,0,combatBalance.style.max,0));
  // Recover the same seeded merchant, not a fresh roll on each reload.
  // A legacy receipt never had this feature; a retreat/death never earns it.
  const merchant=!legacy&&reason==='victory'&&data.runId===r.id&&hasSecretMerchant(r.id,grade);
  return {...r.earned,drops:{...r.earned.drops},...(r.delve?{delve:r.delve,delveScore}:{}),runId:r.id,dungeon:d.id,town:r.origin,reason,grade,
    ...(peakStyle?{peakStyle}:{}),...(merchant?{secretMerchant:true}:{}),
    first:data.first===true,bonusXP:integer(data.bonusXP),bonusRunes:integer(data.bonusRunes),entryLevel:r.entryLevel,level:integer(data.level,st.level),
    visited:endless??r.visited.length,totalRooms:endless??d.rooms.length,maxCombo:r.maxCombo,damageTaken:r.damageTaken,seconds:r.seconds,mission:d.mission};
}
export function recognizesV2(raw:unknown):boolean{
  const two=obj(raw);return two.version===2&&Object.keys(obj(two.books)).length>0;
}
export function restoreCampaign(raw2:unknown,raw1:unknown):CampaignState|null{
  const two=obj(raw2),one=obj(raw1),v2=recognizesV2(raw2),
    legacy=!v2&&one.version===1&&!one.testMode;
  if(!v2&&!legacy)return null;
  const o=v2?two:one,id=classId(o.classId),st=freshState(id,difficulty(o.difficulty)),j=obj(o.journey),hasJourney=Object.keys(j).length>0;
  st.revision=integer(o.revision);st.level=bounded(integer(o.level,1),1,40,1);st.runes=integer(o.runes);
  if(v2){
    if(isProfession(o.profession)&&PROFESSIONS[o.profession].baseClass===id)st.profession=o.profession;
    for(const [job,layout] of Object.entries(obj(o.professionBars))){
      if(isProfession(job)&&validBar(job,layout))(st.professionBars??={})[job]=[...layout];
    }
    const gear=normalizeGear(o.gear);if(gear)st.gear=gear;
    if(o.professionBooks&&typeof o.professionBooks==='object'){
      const pb:Record<string,{skills:Record<string,number>;builds?:Array<string[]|null>}>={};
      for(const [k,v] of Object.entries(obj(o.professionBooks))){
        const entry=obj(v);
        const builds=isProfession(k)&&Array.isArray(entry.builds)?
          entry.builds.slice(0,3).map(bar=>validBar(k,bar)?[...bar]:null):undefined;
        const skills=totals(entry.skills);
        for(const key of Object.keys(skills))if(key.includes('_lesson_')){
          const art=isProfession(k)&&findLesson(key,k);
          if(!art)delete skills[key];else skills[key]=Math.min(skills[key],art.maxRank);
        }
        pb[k]={skills,...(builds?{builds}:{})};
      }
      if(Object.keys(pb).length)st.professionBooks=pb;
    }
    for(const job of Object.keys(st.professionBars??{}))if(isProfession(job))repairProfessionBar(st,job);
    if(integer(o.paragonLevel)>0)st.paragonLevel=integer(o.paragonLevel);
    if(integer(o.paragonXp)>0)st.paragonXp=integer(o.paragonXp);
    if(o.skillRunes&&typeof o.skillRunes==='object'){
      const sr:Record<string,string[]>={};
      for(const [k,v] of Object.entries(obj(o.skillRunes)))sr[k]=strings(v).slice(0,3);
      if(Object.keys(sr).length)st.skillRunes=sr;
    }
    if(o.keystoneRunes&&typeof o.keystoneRunes==='object'){
      const kr:Record<string,string>={};
      for(const [k,v] of Object.entries(obj(o.keystoneRunes))){
        if(typeof v==='string'){
          const def=findKeystoneRune(v);
          if(def&&def.path===k)kr[k]=def.id;
        }
      }
      if(Object.keys(kr).length)st.keystoneRunes=kr;
    }
    if(o.customAux&&typeof o.customAux==='object'){
      const ca:Record<string,string[]>={};
      for(const [k,v] of Object.entries(obj(o.customAux)))ca[k]=strings(v).slice(0,3);
      if(Object.keys(ca).length)st.customAux=ca;
    }
    if((isProfession(o.assistJob)||o.assistJob==='swordsman'||o.assistJob==='mage')&&o.assistJob!==(st.profession??st.classId))
      st.assistJob=o.assistJob;
    if(Array.isArray(o.codex))st.codex=strings(o.codex);
    if(integer(o.codexShards)>0)st.codexShards=integer(o.codexShards);
    if(o.affinity&&typeof o.affinity==='object')st.affinity=totals(o.affinity);
    if(o.bounties&&typeof o.bounties==='object'){
      const bo=obj(o.bounties);
      if(str(bo.date))st.bounties={date:str(bo.date),kills:totals(bo.kills),claimed:strings(bo.claimed)};
    }
    if(typeof o.mealBuff==='string'&&o.mealBuff)st.mealBuff=o.mealBuff;
    if(Array.isArray(o.titles))st.titles=strings(o.titles);
    if(typeof o.equippedTitle==='string'&&o.equippedTitle)st.equippedTitle=o.equippedTitle;
    if(Array.isArray(o.endlessMilestones))st.endlessMilestones=list(o.endlessMilestones).map(n=>integer(n)).filter(n=>n>0);
    if(typeof o.quickItem==='string'&&o.quickItem)st.quickItem=o.quickItem;
    if(Array.isArray(o.delveModifiers))st.delveModifiers=[...new Set(strings(o.delveModifiers))].filter(id=>DELVE_MODIFIERS.some(m=>m.id===id)).slice(0,3);
    const migratedVows=normalizeAshenVows(o.ashenVows,st.delveModifiers);
    if(Object.keys(migratedVows).length)st.ashenVows=migratedVows;
    if(integer(o.vowBestHeat)>0)st.vowBestHeat=Math.min(MAX_VOW_HEAT,integer(o.vowBestHeat));
    if(o.trueAetherCleared===true)st.trueAetherCleared=true;
    if(integer(o.mythicLockStones)>0)st.mythicLockStones=Math.min(999,integer(o.mythicLockStones));
  }
  if(legacy)st.runes+=integer(obj(o.bloodstain).runes);
  st.maxFlasks=bounded(integer(o.maxFlasks,3),1,7,3);
  const forge=obj(o.forge);
  st.forge={weapon:bounded(forge.weapon??o.weaponLevel,0,12,0),armor:bounded(forge.armor??o.armorLevel,0,10,0),flask:bounded(forge.flask??o.flaskLevel,0,8,0)};
  const equipped=obj(o.equipment),books=obj(v2?o.books:o.classLoadouts),oldBuilds=obj(o.builds);
  let budget=integer(o.skillPoints,2);
  if(legacy)for(const [key,n] of Object.entries(totals(o.skills)))if(content.skills[key]?.classId===id)budget+=Math.max(0,n-(st.books[id].skills[key]||0))*(content.skills[key].cost||1);
  for(const cid of classIds){
    const entry=obj(books[cid]),source=legacy&&cid===id?{...entry,skills:o.skills??entry.skills,equipped:o.equippedSkills??entry.equippedSkills,points:o.skillPoints??entry.skillPoints,weapon:equipped.weapon??entry.weapon}:entry;
    st.books[cid]=normalizeBook(cid,source,legacy?oldBuilds[cid]:source.builds,budget);
  }
  st.inventory={...st.inventory,...totals(o.inventory)};
  for(const book of Object.values(st.books))st.inventory[book.weapon]=Math.max(1,st.inventory[book.weapon]||0);
  const armor=str(equipped.armor),charm=str(equipped.charm||equipped.talisman);
  if(content.items[armor]?.kind==='armor'&&st.inventory[armor])st.equipment.armor=armor;
  if(content.items[charm]?.kind==='talisman'&&st.inventory[charm])st.equipment.charm=charm;
  st.flags=Object.fromEntries(Object.entries(obj(o.flags)).filter((p):p is [string,string|boolean]=>typeof p[1]==='string'||typeof p[1]==='boolean'));
  st.claims=truths(o.claims);st.defeated=strings(o.defeated).filter(key=>!!content.bosses[key]);st.clears=totals(legacy?j.clears:o.clears);
  for(const m of Object.values(content.quests)){
    let status=v2?obj(o.quests)[m.id]:st.flags[(m.side?'contract_':'mission_')+m.id];
    const d=content.dungeons[m.dungeon];
    if(legacy&&!m.side&&!status&&(st.flags['quest_'+m.id]||!hasJourney&&st.defeated.includes(d.boss||'')))status='complete';
    if(missionStatus(status)&&!['available','locked'].includes(status))st.quests[m.id]=status;
    if(status==='complete')st.claims['quest:'+m.id]=true;
    if(st.clears[d.id]||!hasJourney&&legacy&&((d.boss&&st.defeated.includes(d.boss))||m.side&&status==='complete')){
      st.clears[d.id]=Math.max(1,st.clears[d.id]||0);st.claims['first:'+d.id]=true;
    }
  }
  for(const [id,r] of Object.entries(content.recipes))if(st.flags['crafted_'+id]||st.inventory[r.output])st.claims['craft:'+id]=true;
  if(st.flags.sidequest_names)st.claims.names=true;
  let availableXP=integer(o.xp);
  if(legacy&&!hasJourney)for(let level=1;level<st.level;level++)availableXP-=85+40*(level-1)+3*(level-1)**2;
  creditXP(st,Math.max(0,availableXP));
  const desired=str(v2?o.town:j.town||o.region);
  st.town=content.towns[desired]?desired:Object.values(content.towns).filter(t=>!t.requires||st.quests[t.requires]==='complete').at(-1)?.id||'sanctuary';
  st.townPosition=point(legacy?j.townPosition:o.townPosition,content.towns[st.town].spawn);
  st.visitedTowns=[...new Set([...strings(v2?o.visitedTowns:o.visited).filter(key=>!!content.towns[key]),st.town])];
  st.runCounter=integer(legacy?j.serial:o.runCounter);st.trackedQuest=str(legacy?j.tracked:o.trackedQuest)||null;
  st.lore=strings(o.lore);st.tutorial=strings(o.tutorial);st.kills=integer(o.kills);st.deaths=integer(o.deaths);st.playtime=num(o.playtime);
  // Earlier saves do not count individual battles; their recorded expedition
  // victories are a conservative lower bound. A blank save starts at zero.
  st.hudBattles=Math.min(3,integer(o.hudBattles,Object.values(st.clears).reduce((n,v)=>n+v,0)));
  const endingId=str(o.ending);
  st.ending=content.endings[endingId]||endingId==='shared_dawn'?endingId:null;
  // V7 optional narrative extensions: sanitize & derive non-destructively from legacy flags.
  const oaths:Partial<Record<V7OathActId,string>>=mapLegacyChroniclesToOaths(st.flags);
  if(v2&&o.v7Oaths&&typeof o.v7Oaths==='object'){
    const rawOaths=obj(o.v7Oaths);
    for(const actId of V7_OATH_ACT_IDS){
      const choice=rawOaths[actId];
      if(typeof choice==='string'&&isValidV7OathChoice(actId,choice))oaths[actId]=choice;
    }
  }
  if(Object.keys(oaths).length)st.v7Oaths=oaths;
  if(v2&&o.npcBonds&&typeof o.npcBonds==='object'){
    const rawBonds=obj(o.npcBonds),bonds:Partial<Record<CoreTownNpcId,NpcBondState>>={};
    for(const npcId of CORE_TOWN_NPC_IDS){
      const rawEntry=rawBonds[npcId];
      if(!rawEntry||typeof rawEntry!=='object'||Array.isArray(rawEntry))continue;
      const entry=obj(rawEntry);
      const stage=Math.min(4,integer(entry.stage));
      const route=typeof entry.route==='string'&&entry.route?entry.route.slice(0,64):undefined;
      const unlockedBlessing=entry.unlockedBlessing===true?true:undefined;
      bonds[npcId]={stage,...(route?{route}:{}),...(unlockedBlessing?{unlockedBlessing}:{})};
    }
    if(Object.keys(bonds).length)st.npcBonds=bonds;
  }
  if(v2&&o.companionTrials&&typeof o.companionTrials==='object'){
    const rawTrials=obj(o.companionTrials),trials:Partial<Record<string,CompanionTrialState>>={};
    const validStates:readonly CompanionTrialState[]=['locked','hinted','ready','complete'];
    for(const [pathKey,val] of Object.entries(rawTrials)){
      if((pathKey==='swordsman'||pathKey==='mage'||isProfession(pathKey))&&typeof val==='string'&&(validStates as readonly string[]).includes(val)){
        trials[pathKey]=val as CompanionTrialState;
      }
    }
    if(Object.keys(trials).length)st.companionTrials=trials;
  }
  if(v2&&Array.isArray(o.seenBeats)){
    st.seenBeats=strings(o.seenBeats).filter(s=>s.length>0&&s.length<=120);
  }else if(o.seenBeats===undefined&&(st.defeated.length>0||st.ending!==null)){
    const seeded=new Set<string>();
    for(const [cardId,dungeonId] of CHAPTER_BEAT_DUNGEONS){
      if(st.clears[dungeonId]>0||st.ending!==null)seeded.add(cardId);
    }
    for(const bossId of STORY_BOSS_IDS){
      if(st.defeated.includes(bossId)||st.ending!==null){
        seeded.add('boss_open_'+bossId);
        seeded.add('boss_breath_'+bossId);
      }
    }
    for(const actId of V7_OATH_ACT_IDS){
      if(st.v7Oaths?.[actId]||st.ending!==null)seeded.add(V7_OATH_RULES[actId].sceneId);
    }
    if(seeded.size)st.seenBeats=[...seeded];
  }
  if(v2&&o.telemetry&&typeof o.telemetry==='object'){
    const t=obj(o.telemetry);
    const snap:V7TelemetrySnapshot={
      deathStreak:Math.min(999,integer(t.deathStreak)),
      vowHeat:Math.min(20,integer(t.vowHeat)),
    };
    if(typeof t.lastDeathBy==='string'&&t.lastDeathBy)snap.lastDeathBy=t.lastDeathBy.slice(0,64);
    if(typeof t.lastBossId==='string'&&t.lastBossId)snap.lastBossId=t.lastBossId.slice(0,64);
    if(typeof t.lastBossNoHit==='boolean')snap.lastBossNoHit=t.lastBossNoHit;
    if(typeof t.lastBossClutch==='boolean')snap.lastBossClutch=t.lastBossClutch;
    if(typeof t.lastAltarBargain==='string'&&t.lastAltarBargain)snap.lastAltarBargain=t.lastAltarBargain.slice(0,64);
    if(typeof t.partnerId==='string'&&(t.partnerId==='swordsman'||t.partnerId==='mage'||isProfession(t.partnerId)))snap.partnerId=t.partnerId;
    if(typeof t.lastOath==='string'&&t.lastOath)snap.lastOath=t.lastOath.slice(0,64);
    st.telemetry=snap;
  }
  const settings=obj(o.settings);
  for(const key of ['reducedShake','reducedFlash','effects','muted'] as const){
    if(typeof settings[key]==='boolean')st.settings[key]=settings[key];
  }
  for(const key of ['musicVolume','effectsVolume'] as const){
    if(typeof settings[key]==='number'&&Number.isFinite(settings[key]))st.settings[key]=volumePercent(settings[key]);
  }
  if(typeof settings.directionCommands==='boolean')st.settings.directionCommands=settings.directionCommands;
  if(typeof settings.commandWindowMs==='number'&&Number.isFinite(settings.commandWindowMs))st.settings.commandWindowMs=directionWindow(settings.commandWindowMs);
  if(typeof settings.autoExecute==='boolean')st.settings.autoExecute=settings.autoExecute;
  if(typeof settings.softenBattlefield==='boolean')st.settings.softenBattlefield=settings.softenBattlefield;
  if(typeof settings.dangerAssist==='boolean')st.settings.dangerAssist=settings.dangerAssist;
  if(typeof settings.damageNumbers==='boolean')st.settings.damageNumbers=settings.damageNumbers;
  if(typeof settings.autoPot==='boolean')st.settings.autoPot=settings.autoPot;
  if(!st.flags[RIVER_FIELD_EDITION]&&Object.keys(st.flags).some(key=>key.startsWith('river.'))){
    if(riverLegacyEnding(st))st.flags['river:legacy-homecoming']=true;
    st.flags[RIVER_FIELD_EDITION]=true;
  }
  const rawRun=obj(legacy?j.run:o.run);st.run=readRun(st,rawRun,legacy);
  const delveRecords=!legacy?readDelveRecords(o.delveRecords):undefined;
  if(v2&&integer(o.huntBest)>0)st.huntBest=Math.min(MAX_HUNT,integer(o.huntBest));
  if(v2&&integer(o.huntSeals)>0)st.huntSeals=Math.min(99999,integer(o.huntSeals));
  if(integer(o.vaultPatrolClears)>0)st.vaultPatrolClears=integer(o.vaultPatrolClears);
  if(delveRecords)st.delveRecords=delveRecords;
  const vaultClearRecords=v2?readVaultClearRecords(o.vaultClearRecords):undefined;
  if(vaultClearRecords)st.vaultClearRecords=vaultClearRecords;
  if(v2&&o.huntRecords)for(let tier=1;tier<=MAX_HUNT;tier++){
    const records=readVaultClearRecords(obj(o.huntRecords)[tier]);
    if(records)(st.huntRecords??={})[tier]=records;
  }
  if(st.run){
    st.route='dungeon';const result=obj(legacy?rawRun.settlement:o.result);
    if(Object.keys(result).length||rawRun.retry===true||st.run.checkpoint?.player.hp===0){
      st.route='results';st.result=readResult(st,result,legacy,rawRun.retry===true||st.run.checkpoint?.player.hp===0);st.run.checkpoint=null;
      if(v2&&o.vaultClearRecords===undefined&&result.reason==='victory'&&result.runId===st.run.id&&st.clears[VAULT_ID]>0){
        recordVaultClear(st,st.result);
      }
    }
  }else if(Object.keys(rawRun).length){st.flags.recoveredRun=true;}
  if(legacy)st.flags.importedLegacy=true;
  if(!legacy){
    const pages={...obj(o.skillPages)};
    // Pre-4+1 v2 books could have a fifth/sixth ordinary skill equipped. Keep
    // those active bindings (and their individual presets) on the first V page.
    // Existing v3+ pages/pins are authoritative, including deliberately empty ones.
    for(const cid of classIds){
      if(pages[cid]!==undefined)continue;
      const rawBook=obj(books[cid]),main=st.books[cid],pins=new Set(list(obj(o.numberPins)[cid]));
      const overflow=(row:unknown,bar:readonly (string|null)[])=>Array.isArray(row)&&row.length>5
        ?[...new Set(row.filter((skill):skill is string=>typeof skill==='string'&&!!main.skills[skill]&&!bar.includes(skill)&&!pins.has(skill)))]
        :[];
      const slots=overflow(rawBook.equipped??rawBook.equippedSkills,main.equipped);
      const rawPresets=list(rawBook.builds);
      const builds=main.builds.map((bar,n)=>bar?overflow(rawPresets[n],bar):null);
      if(slots.length||builds.some(row=>row?.length))pages[cid]={slots,builds};
    }
    readPages(st,pages,currentLoadout);
    readNumberPins(st,o.numberPins,currentLoadout);
  }
  uniteStoryGear(st,true);syncStoryMirrors(st);
  return st;
}
