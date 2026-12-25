// Serial, 60 Hz replay of real story boss rooms. No synthetic DPS, HP mutation,
// assist, healing or forced hits. --source can point at the prior revision.
// --policy attack keeps movement and executes but gives up timed guard/evade.
import assert from 'node:assert/strict';
import {realpathSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {createServer} from 'vite';

const {values}=parseArgs({options:{
 policy:{type:'string',default:'defend'},source:{type:'string',default:'.'},seed:{type:'string',default:'7'},gear:{type:'string',default:'route'},
 'decision-ms':{type:'string',default:'144'},json:{type:'string'},job:{type:'string'},difficulty:{type:'string'},boss:{type:'string'},
}});
const seed=Number(values.seed),cadence=Number(values['decision-ms']),gear=values.gear;
assert(Number.isSafeInteger(seed)&&seed>0&&seed<=0xffffffff);
assert(Number.isInteger(cadence)&&cadence>=17&&cadence<=1000);
assert(gear==='route'||gear==='starter');
assert(values.policy==='attack'||values.policy==='defend');
const server=await createServer({root:realpathSync(resolve(values.source)),configFile:false,logLevel:'error',appType:'custom',server:{middlewareMode:true,watch:null,ws:false,hmr:false},optimizeDeps:{noDiscovery:true}});
try{
 const load=p=>server.ssrLoadModule('/src/'+p+'.ts');
 const {Campaign}=await load('domain/Campaign'),{creditItem,creditXP,xpNeeded}=await load('domain/progression');
 const {CombatSystem}=await load('game/combat/CombatSystem'),{EMPTY_INPUT}=await load('shared/types');
 const {PROFESSIONS}=await load('data/professions'),{chosenBoons}=await load('data/vaultBoons'),{content}=await load('data/content');
 const {executionTarget}=await load('game/combat/execution');
 const {forecasts}=await load('game/vfx/warningForecast'),{contains}=await load('game/vfx/forecastFootprint');
 const sites=Object.values(content.dungeons).filter(d=>!d.side&&d.boss).sort((a,b)=>a.chapter-b.chapter);
 const jobs=['assassin','priest','paladin','elementalist','guardian','swordsman','mage'];
 const difficulties=['standard','challenge'];
 assert.equal(sites.length,6); if(values.job)assert(jobs.includes(values.job));if(values.difficulty)assert(difficulties.includes(values.difficulty));if(values.boss)assert(sites.some(s=>s.boss===values.boss));
 // Route: real title starter arts; chapter 1 may legitimately skip the prologue at
 // listed Lv1 (earning its reward instead grants Lv2). Later builds use the free
 // lamp charm + previous guaranteed first-clear armour/jewellery in chapter order.
 // The smith's +10 weapon is bought ONLY once prior quest reward money covers it.
 // Starter sensitivity uses the M12 starting bar/gear on all seven classes.
 function scene(d,job,diff){
  const cls=PROFESSIONS[job]?.baseClass??job;
  const c=gear==='route'?Campaign.newPrologueGame(cls,diff,null,PROFESSIONS[job]?job:undefined):Campaign.newGame(cls,diff,null);
  if(gear==='route')assert(c.completePrologueRescue(d.chapter>1));
  else if(PROFESSIONS[job])assert(c.switchProfession(job));
  for(const prev of sites.slice(0,d.chapter-1)){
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
  c.state.quests[d.mission]='active';
  assert(c.enterDungeon(d.id,diff));
  // Start at the real room's doorway, not at the first room of the map.
  // Only the route setup is positioned; never jump the actual fight clock.
  const real=c.currentDungeon().rooms.find(x=>x.chief);
  assert(real);c.state.run.room=real.key;
  const room=c.currentRoom(),battle=c.roomBattle(),run=c.state.run;
  const player=c.getLoadout();assert(!player.assistJob);
  const sim=new CombatSystem({player,difficulty:diff,roomTactic:c.currentRoomTactic(),autoExecute:c.state.settings.autoExecute,boons:chosenBoons(run),enemies:battle.enemies,width:room.width??1280,spawn:{x:176,y:445},waves:room.waves,seed,wavePacks:battle.wavePacks,announceOpeningPack:battle.announceOpeningPack});
  const boss=sim.enemies.find(e=>e.boss&&e.definitionId===d.boss);assert(boss);
  return {sim,boss,player,progression:{level:c.state.level,weapon:c.currentBook().weapon,armour:c.state.equipment.armor,charm:c.state.equipment.charm,relic:c.state.gear?.equipped?.charm??null,skills:player.equipped,hp:sim.player.maxHp,attack:+player.stats.attack.toFixed(3)},royal:run.events.musterBalanceV6===true};
 }
 // All seven jobs use the same decision rule and cadence; visible ground warnings
 // and on-screen execute hints only. Never inspect an unchosen move or RNG.
 function decide(sim,boss,player,n){
  const frame=sim.snapshot,p=frame.player,dx=boss.x-p.x,d=Math.abs(dx),dy=boss.y-p.y;
  const reach=player.classId==='mage'&&!player.profession||player.profession==='elementalist'?116:69;
  const input={...EMPTY_INPUT,x:d>reach||dx*p.dir<0&&d>8?Math.sign(dx):0,y:Math.abs(dy)>16?Math.sign(dy):0};
  if(frame.bossTransition)return input;
  const cues=forecasts(frame).filter(f=>f.cue!=='prepare'&&contains(f.shape.edge,p)&&!f.holes.some(h=>contains(h,p))).sort((a,b)=>a.due-b.due);
  if(values.policy==='defend'&&cues.length&&cues[0].due<=.15){
   if(cues[0].cue==='parry')input.parry=true;
   else{input.dodge=true;input.y=p.y>445?-1:1;}
  }else if(executionTarget(p,frame.enemies))input.execute=true;
  else if(d<reach+105&&Math.abs(dy)<55){
   const slot=[4,0,1,2,3].find(i=>player.equipped[i]&&!p.cooldowns[player.equipped[i]]);
   if(slot===undefined||n%3===0)input.light=input.lightPressed=true;
   else input.skill=slot;
  }
  return input;
 }
 const round=x=>Math.round(x*1000)/1000;
 function fight(d,job,diff){
  const {sim,boss,player,progression,royal}=scene(d,job,diff);
  let f=0,phaseFrames=0,phaseEvents=0,first=-1,damage=0,actualHealthLost=0,hits=0,parries=0,evades=0,executes=0,phaseAt=null;
  const incoming={},moveIds=new Set();const cap=150*60,tick=n=>Math.round(n*cadence*60/1000);
  try{
   for(let n=0;f<cap&&!sim.player.dead&&!boss.dead;n++){
    const command=decide(sim,boss,player,n),hold={...EMPTY_INPUT,x:command.x,y:command.y};
    for(let i=tick(n);i<tick(n+1)&&f<cap&&!sim.player.dead&&!boss.dead;i++){
     const beforeHP=sim.player.hp;sim.update(1/60,i===tick(n)?command:hold);f++;
     actualHealthLost+=Math.max(0,beforeHP-sim.player.hp);
     if(boss.statuses.bossTransition>0)phaseFrames++;
     for(const e of sim.drainEvents()){
      if(e.type==='hit'&&(e.targetId===boss.uid||e.targetId===sim.player.uid)&&first<0)first=f;
      if(e.type==='phase'&&e.actorId===boss.uid){phaseEvents++;phaseAt=round(f/60);}
      if(e.type==='hit'&&e.targetId===boss.uid)hits++;
      if(e.type==='hit'&&e.targetId===sim.player.uid){damage+=e.amount??0;const move=e.moveId??'other';incoming[move]=(incoming[move]??0)+(e.amount??0);}
      if(e.type==='action'&&e.actorId===boss.uid&&e.phase==='windup')moveIds.add(e.moveId);
      if(e.type==='parry')parries++;if(e.phase==='evade')evades++;
      if(e.type==='action'&&e.actorId===sim.player.uid&&e.moveId==='boss_execute'&&e.phase==='strike')executes++;
     }
    }
   }
   return {boss:d.boss,job,difficulty:diff,progression,royal,win:boss.dead,loss:sim.player.dead,timeout:!boss.dead&&!sim.player.dead,
    hp:boss.maxHp,bossEndingHP:boss.hp,bossEndingPoise:boss.maxPoise,injury:round(actualHealthLost/sim.player.maxHp),nominalHitDamage:round(damage/sim.player.maxHp),hits,attacks:[...moveIds],incoming,parries,evades,executes,phaseAt,phaseEvents,phaseSeconds:round(phaseFrames/60),
    firstContact:round(Math.max(0,first)/60),wallSeconds:round(f/60),activeSeconds:round((f-Math.max(0,first)-phaseFrames)/60)};
  }finally{sim.dispose();}
 }
 const rows=[],summary=[];
 for(const diff of difficulties.filter(x=>!values.difficulty||x===values.difficulty))for(const d of sites.filter(x=>!values.boss||x.boss===values.boss)){
  const group=jobs.filter(x=>!values.job||x===values.job).map(job=>fight(d,job,diff));rows.push(...group);
  const mean=(xs,k)=>xs.length?round(xs.reduce((n,x)=>n+x[k],0)/xs.length):null;
  const wins=group.filter(x=>x.win),losses=group.filter(x=>x.loss);
  const line={difficulty:diff,boss:d.boss,n:group.length,wins:wins.length,losses:losses.length,timeout:group.filter(x=>x.timeout).length,active:mean(group,'activeSeconds'),wall:mean(group,'wallSeconds'),winnerActive:mean(wins,'activeSeconds'),loserActive:mean(losses,'activeSeconds'),injury:mean(group,'injury'),phase:mean(group,'phaseSeconds')};
  summary.push(line);console.log(Object.values(line).join('\t'));
 }
 if(values.json)writeFileSync(values.json,JSON.stringify({seed,cadence,gear,policy:values.policy,logic:'60Hz CombatSystem, 150s cap; active = wall minus doorway time to first actual contact minus phase cut; terminal losses/timeouts retained',summary,rows},null,2)+'\n');
}finally{await server.close();}
