import {lessonsFor,findLesson} from '../data/learnable';
import {activeBlessing} from './letters';
import {migrateSkillSlots} from './skillSlots';
import {professionLoadout} from '../data/professions';
import {advancedSkillsFor,PROFESSION_PASSIVES} from '../data/advancedArts';
import {findSkillRune,unlockedRuneSlots} from '../data/skillRunes';
import {findTownMeal,stanceTally} from '../data/townLife';
import {findTitle} from '../data/endgame';
import {equippedStorySource,storyDefinition,uniteStoryGear} from './storyGear';
import {applyGear} from './gear';
import {activeSoul} from './forgeSoul';
import {readArtWeave} from './artWeave';
import {content} from '../data/content';
import type {ClassId,Difficulty,PlayerLoadout} from '../shared/types';
import type {CampaignState,SkillBook,Earnings,RootImprintId,RootImprintOption} from './types';

export const ROOT_IMPRINTS:readonly RootImprintOption[]=[
  {id:'pursuit',name:'追灯印',description:'精准闪过攻击后，趁闪避余势按 J，朝刚避过的敌人追一步再出招。单纯翻滚不会触发。',passive:'rootImprintPursuit'},
  {id:'counter',name:'折枝印',description:'成功招架后，J 反击命中可扫到紧邻的另一个敌人。没有旁敌或反击落空则不会追加。',passive:'rootImprintCounter'}
];
export function earnedRootImprint(st:CampaignState):boolean{
  return st.claims['first:rootcourt']===true&&st.clears.rootcourt>0&&st.defeated.includes('rootwarden');
}
export function selectedRootImprint(st:CampaignState):RootImprintId|null{
  if(!earnedRootImprint(st))return null;
  const choice=st.flags.rootImprint;
  return choice==='pursuit'||choice==='counter'?choice:null;
}

export const MAX_LEVEL=40;
export const classIds:ClassId[]=['swordsman','mage'];
export function xpNeeded(level:number):number{
  if(level<=3)return [100,140,200][Math.max(0,level-1)]??200;
  const n=level-3;return 200+58*n+3*n*n;
}
export function initialBook(id:ClassId):SkillBook{
  const c=content.classes[id];
  const skills=Object.fromEntries(c.initialSkills.map(key=>[key,1]));
  return {points:2,skills,equipped:migrateSkillSlots(c.initialHotbar,skills),weapon:c.startWeapon,builds:[null,null,null]};
}
export function freshState(classId:ClassId='swordsman',difficulty:Difficulty='standard'):CampaignState{
  return {version:2,revision:0,classId,difficulty,level:1,xp:0,runes:0,maxFlasks:3,forge:{weapon:0,armor:0,flask:0},
    books:{swordsman:initialBook('swordsman'),mage:initialBook('mage')},inventory:{pilgrim_sword:1,pilgrim_staff:1,pilgrim_coat:1},
    equipment:{armor:'pilgrim_coat',charm:null},town:'sanctuary',townPosition:{...content.towns.sanctuary.spawn},route:'town',run:null,result:null,
    runCounter:0,quests:{},trackedQuest:'q1',clears:{},defeated:[],visitedTowns:['sanctuary'],flags:{},claims:{},ending:null,tutorial:[],lore:[],
    hudBattles:0,deaths:0,kills:0,playtime:0,settings:{reducedShake:false,reducedFlash:true,effects:true,muted:false}};
}
export function creditSP(state:CampaignState,amount:number,earned?:Earnings){
  for(const id of classIds)state.books[id].points+=amount;
  if(earned)earned.sp+=amount;
}
export const PARAGON_XP_STEP=3500;
// First purchase uses the listed price. All subsequent ranks cost one
// point, including upgrades to a skill granted with the starter book.
export function giftedRank(st:CampaignState,path:Parameters<typeof advancedSkillsFor>[0],id:string){
  if(st.flags.prologueLoan===path&&content.skills[id]?.ultimate)return 1;
  return st.flags['starter.'+path]&&advancedSkillsFor(path).slice(0,2).some(s=>s.id===id)?1:0;
}
export function baseSpentSP(st:CampaignState):number{
  const b=st.books[st.classId];
  let spent=0;
  const fresh=initialBook(st.classId);
  for(const [id,rank] of Object.entries(b.skills)){
    const base=fresh.skills[id]||giftedRank(st,st.classId,id);
    const def=content.skills[id]??findLesson(id,st.classId)??advancedSkillsFor(st.classId).find(s=>s.id===id);
    if(def&&rank>base)spent+=base?rank-base:def.cost+rank-1;
  }
  return spent;
}
export function totalEarnedSP(st:CampaignState):number{
  return st.books[st.classId].points+baseSpentSP(st);
}
export function professionSpentSP(st:CampaignState):number{
  const job=st.profession;if(!job)return 0;
  const learned=st.professionBooks?.[job]?.skills??{};
  let spent=0;
  const adv=advancedSkillsFor(job),pas=PROFESSION_PASSIVES[job];
  for(const [id,rank] of Object.entries(learned)){
    const a=adv.find(s=>s.id===id)??findLesson(id,job);
    if(a){spent+=rank>0?(giftedRank(st,job,id)?0:a.cost)+rank-1:0;continue;}
    const p=pas.find(s=>s.id===id);
    if(p){spent+=rank>0?p.cost+rank-1:0;continue;}
    if(rank>1)spent+=rank-1;
  }
  return spent;
}
export function professionAvailableSP(st:CampaignState):number{
  return Math.max(0,totalEarnedSP(st)-professionSpentSP(st));
}
export function creditXP(state:CampaignState,amount:number,earned?:Earnings):number {
  if(!Number.isFinite(amount)||amount<=0)return 0;
  amount=Math.floor(amount);const before=state.level;
  if(earned)earned.xp+=amount;
  if(state.level>=MAX_LEVEL){
    state.paragonXp=(state.paragonXp??0)+amount;
    while(state.paragonXp>=PARAGON_XP_STEP){state.paragonXp-=PARAGON_XP_STEP;state.paragonLevel=(state.paragonLevel??0)+1;}
    state.xp=0;return 0;
  }
  state.xp+=amount;
  while(state.level<MAX_LEVEL&&state.xp>=xpNeeded(state.level)){state.xp-=xpNeeded(state.level);state.level++;}
  if(state.level>=MAX_LEVEL){
    if(state.xp>0){
      state.paragonXp=(state.paragonXp??0)+state.xp;
      while(state.paragonXp>=PARAGON_XP_STEP){state.paragonXp-=PARAGON_XP_STEP;state.paragonLevel=(state.paragonLevel??0)+1;}
    }
    state.xp=0;
  }
  creditSP(state,state.level-before,earned);return state.level-before;
}
export function creditRunes(st:CampaignState,amount:number,earned?:Earnings):boolean{
  if(!Number.isInteger(amount)||st.runes+amount<0)return false;
  st.runes+=amount;if(earned&&amount>0)earned.runes+=amount;return true;
}
export function creditItem(st:CampaignState,id:string,amount=1,earned?:Earnings):boolean{
  const item=content.items[id];if(!item||amount<1)return false;
  const old=st.inventory[id]||0,cap=['weapon','armor','talisman','key'].includes(item.kind)?1:item.kind==='consumable'?99:99999;
  const delta=Math.min(amount,cap-old);if(delta<=0)return false;
  st.inventory[id]=old+delta;if(storyDefinition(id))uniteStoryGear(st);if(earned)earned.drops[id]=(earned.drops[id]||0)+delta;return true;
}
export function currentLoadout(st:CampaignState,training=false):PlayerLoadout{
  const id=st.classId,book=st.books[id],job=st.profession;
  const legacyAdv=advancedSkillsFor(id);
  const tree=[...Object.values(content.skills).filter(s=>s.classId===id),...legacyAdv];
  const skills=training?Object.fromEntries(tree.map(s=>[s.id,Math.max(s.branch==='本体进阶'||s.branch==='真誓二觉'?3:1,book.skills[s.id]||0)])):{...book.skills};
  const passives:Record<string,number>={flaskBonus:st.forge.flask*.045};
  const imprint=training?null:ROOT_IMPRINTS.find(option=>option.id===selectedRootImprint(st));
  if(imprint)passives[imprint.passive]=1;
  // Legacy passives apply only when playing the base class (professions have their own 4 dedicated passives).
  if(!job){
    for(const s of tree){
      const rank=skills[s.id]||0;if(!rank||s.kind!=='passive')continue;
      const boost=(s.bonus??s.power??0)*rank;
      passives[s.effect]=(passives[s.effect]||0)+boost;
      if(s.effect==='elementPower')passives['elementPower_'+s.element]=boost;
    }
  }
  // Story flats enter exactly once before class/level multipliers, from the same five worn IDs as random stats.
  const weapon=equippedStorySource(st,'weapon')??content.items[content.classes[id].startWeapon];
  const armor=equippedStorySource(st,'coat')??content.items.pilgrim_coat,charm=equippedStorySource(st,'charm');
  const pLv=st.paragonLevel??0;
  const pAtkMult=1+Math.min(30,pLv)*.012+Math.max(0,pLv-30)*.003;
  const pCrit=Math.min(30,pLv)*.0025;
  const hp=220+24*(st.level-1)+8*st.forge.armor+(armor.hp||0)+(charm?.hp||0)+(passives.vitality||0);
  const base:PlayerLoadout={classId:id,level:st.level,skills,equipped:[...book.equipped],skillDefinitions:tree,maxFlasks:st.maxFlasks,weaponName:weapon.name,passives,
    assistJob:st.assistJob,mealBuff:st.mealBuff??undefined,
    skillRunes:st.skillRunes?.[job??id]??[],
    stats:{maxHp:hp,maxStamina:110+2*(st.level-1)+(charm?.stamina||0)+(passives.stamina||0),
      maxMana:id==='mage'?100+(st.level-1)*2+(passives.mana||0):0,attack:(25+3.5*(st.level-1)+5*st.forge.weapon+(weapon.attack||0))*pAtkMult,
      defense:Math.min(.65,(2*st.forge.armor+(armor.defense||0))/100),speed:263,staminaRegen:48*(1+(!job?((skills.long_breath||0)*.07):0)),
      manaRegen:id==='mage'?11.5:0,poise:1+(passives.poise||0)+(weapon.poiseBonus||0),
      critChance:pCrit,critDamage:0,cdr:0,elemDamage:0}};
  const learnedJob=job?st.professionBooks?.[job]?.skills:undefined;
  const path=job??id,lessons=lessonsFor(path);
  // Some old books carry ranks from another discipline sharing the same
  // base class. Preserve those records, but only the job book grants its arts.
  if(job)for(const art of advancedSkillsFor(job))delete skills[art.id];
  const source=job?professionLoadout(base,job,st.professionBars?.[job],learnedJob,training,lessons):base;
  if(!job)source.skillDefinitions=[...tree,...lessons];
  for(const s of lessons){
    const rank=job?learnedJob?.[s.id]:skills[s.id];
    if(training||rank)source.skills[s.id]=rank||1;
  }
  const reserves=st.skillPages?.[path]?.slots;
  if(reserves)source.reserveSkills=[...reserves];
  const pins=st.numberPins?.[path];
  if(pins)source.numberPins=[...pins];
  const built=applyGear(source,st.gear);
  const soul=activeSoul(st);
  if(soul)built.forgeSoul=soul;
  // Apply equipped skill runes (up to unlocked slots at Lv.12/20/30).
  const runeCap=unlockedRuneSlots(st.level,training);
  const equippedRunes=[...new Set(st.skillRunes?.[job??id]??[])]
    .filter(rid=>findSkillRune(rid)?.path===(job??id)).slice(0,runeCap);
  let rTact=0,rCdr=0,rCrit=0,rCritD=0,rPoise=0,rSpeed=0;
  for(const rid of equippedRunes){
    const rn=findSkillRune(rid);if(!rn)continue;
    built.skillDefinitions=built.skillDefinitions.map(s=>s.id===rn.moveId?{...s,...rn.form}:s);
    if(rn.tacticalBonus)rTact+=rn.tacticalBonus;
    if(rn.cdrBonus)rCdr+=rn.cdrBonus;
    if(rn.critBonus)rCrit+=rn.critBonus;
    if(rn.critDmgBonus)rCritD+=rn.critDmgBonus;
    if(rn.poiseBonus)rPoise+=rn.poiseBonus;
    if(rn.speedBonus)rSpeed+=rn.speedBonus;
  }
  if(rTact||rCdr||rCrit||rCritD||rPoise||rSpeed){
    const prevBonus=built.gearDamageBonus??0;
    built.gearDamageBonus=prevBonus+rTact;
    built.stats={
      ...built.stats,
      attack:built.stats.attack/(1+prevBonus)*(1+prevBonus+rTact),
      cdr:Math.min(.35,(built.stats.cdr??0)+rCdr),
      critChance:(built.stats.critChance??0)+rCrit,
      critDamage:(built.stats.critDamage??0)+rCritD,
      poise:built.stats.poise*(1+rPoise),
      speed:built.stats.speed*(1+rSpeed),
    };
  }
  built.skillRunes=equippedRunes;
  const word=activeBlessing(st);
  if(word)built.passives={...built.passives,['letter_'+word.kind]:word.amount,...word.level===5?{['hearthAid_'+word.kind]:1}:{}};
  const weapId=st.gear?.equipped.weapon;
  const weapLv=Math.max(st.forge.weapon,weapId?st.gear?.items.find(it=>it.id===weapId)?.level??0:0);
  if(weapLv>0)built.passives={...built.passives,weaponGlow:weapLv};
  const meal=!training?findTownMeal(st.mealBuff):undefined;
  const stance=st.defeated.length>=5?stanceTally(st.flags):{hpPct:0,atkPct:0};
  const title=findTitle(st.equippedTitle);
  const titleOn=title&&title.check(st)?title:undefined;
  const extraHpPct=(meal?.hpPct??0)+stance.hpPct+(titleOn?.hpPct??0);
  const extraAtkPct=(meal?.attackPct??0)+stance.atkPct+(titleOn?.atkPct??0);
  const extraCrit=(meal?.critPct??0)+(titleOn?.critPct??0);
  const extraCdr=(meal?.cdrPct??0)+(titleOn?.cdrPct??0);
  if(extraHpPct||extraAtkPct||extraCrit||extraCdr||meal?.speedPct){
    const prevBonus=built.gearDamageBonus??0;
    built.gearDamageBonus=prevBonus+extraAtkPct;
    built.stats={
      ...built.stats,
      maxHp:Math.round(built.stats.maxHp*(1+extraHpPct)),
      attack:built.stats.attack/(1+prevBonus)*(1+prevBonus+extraAtkPct),
      critChance:(built.stats.critChance??0)+extraCrit,
      cdr:Math.min(.35,(built.stats.cdr??0)+extraCdr),
      speed:built.stats.speed*(1+(meal?.speedPct??0)),
    };
  }
  if(!training&&st.run?.delve&&st.delveModifiers?.includes('frail_vessel')){
    built.passives={...built.passives,frailVessel:1};
  }
  const weave=!training&&readArtWeave(st);
  if(weave)built.artWeave=weave;
  return built;
}
