import assert from 'node:assert/strict';

// Use the same campaign rewards for the isolated duel and the walk up to its door.
export async function routeStarter(load){
 const {Campaign}=await load('domain/Campaign'),{creditItem,creditXP,xpNeeded}=await load('domain/progression');
 const {PROFESSIONS}=await load('data/professions'),{content}=await load('data/content');
 const story=Object.values(content.dungeons).filter(d=>!d.side&&d.boss).sort((a,b)=>a.chapter-b.chapter);
 // Route: real title starter arts; chapter 1 may legitimately skip the prologue at
 // listed Lv1 (earning its reward instead grants Lv2). Later builds use the free
 // lamp charm + previous guaranteed first-clear armour/jewellery in chapter order.
 // The smith's +10 weapon is bought ONLY once prior quest reward money covers it.
 // Starter sensitivity uses the M12 starting bar/gear on all seven classes.
 return function begin(d,job,diff,{crossing=false,gear='route',clears=0}={}){
  const cls=PROFESSIONS[job]?.baseClass??job;
  const c=gear==='route'?Campaign.newPrologueGame(cls,diff,null,PROFESSIONS[job]?job:undefined):Campaign.newGame(cls,diff,null);
  if(gear==='route')assert(c.completePrologueRescue(!!crossing||d.chapter>1));
  else if(PROFESSIONS[job])assert(c.switchProfession(job));
  for(const prev of story.slice(0,crossing?d.chapter:d.chapter-1)){
   c.state.quests[prev.mission]='complete';c.state.defeated.push(prev.boss);
   if(gear==='route'){
    c.state.runes+=content.quests[prev.mission].reward.runes;
    assert(creditItem(c.state,prev.firstItem));assert(c.equipItem(prev.firstItem));
   }
  }
  while(c.state.level<d.level)creditXP(c.state,xpNeeded(c.state.level)-c.state.xp);
  assert.equal(c.state.level,d.level);
  if(gear==='route'&&c.state.runes>=1500&&c.state.defeated.includes('rootwarden')){
   const weapon=cls==='mage'?'bell_rod':'bell_blade';
   assert(c.buy(weapon,'smith'));assert(c.equipItem(weapon));
  }
  if(crossing){
   c.state.clears[d.parent]=1;
   if(clears)c.state.clears[d.id]=clears;
   assert(c.travelTown(d.town));
  }else c.state.quests[d.mission]='active';
  assert(c.enterDungeon(d.id,diff));
  return c;
 };
}
