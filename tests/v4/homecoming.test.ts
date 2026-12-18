import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {fieldTask,homeGuests,stationLine,townPassage,witnessed} from '../../src/domain/homecoming';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent} from '../../src/shared/types';

function play(){
 const entries=new Map<string,string>();
 const disk={getItem:(key:string)=>entries.get(key)??null,setItem:(key:string,value:string)=>{entries.set(key,value);}};
 return {disk,first:Campaign.newGame('mage','standard',disk)};
}
const chapters=[
 ['q1','sanctuary','keeper','rootcourt','path kiln chief'],
 ['q2','greyharbor','scribe','belltower','market vestry choir chief'],
 ['q3','moonquay','pilot','tidalwell','steps sluice jetty chief'],
 ['q4','frostwatch','standard','bonepass','trench ribs camp chief'],
 ['q5','frostwatch','standard','sunworks','lift crucible store chain chief'],
 ['q6','sanctuary','keeper','hollowthrone','namegate court axis chief'],
];
const field={x:354,y:502,hp:60};
function clear(c:Campaign){
 for(const enemy of c.spawns())expect(c.recordKill(enemy.id,enemy.definition.id)).toBe(true);
 const obj=c.currentRoom()?.objects?.[0];
 if(obj)expect(c.inspectObject(obj.id,obj)).toBe(true);
}

it.each([true,false])('the five routes can be taken or left open without blocking the ending (rescue %s)',help=>{
 const {first,disk}=play();
 let c=first;
 expect(townPassage(c.state)).toBeUndefined();
 for(const [i,[id,town,desk,dungeon,route]] of chapters.entries()){
  if(c.state.town!==town)expect(c.travelTown(town)).toBe(true);
  const host=c.currentTown().peoplePositions[desk];c.setTownPosition(host.x,host.y);
  expect(c.acceptQuest(id,desk)).toBe(true);
  expect(c.enterDungeon(dungeon)).toBe(true);
  const rooms=route.split(' ');
  for(const [j,room] of rooms.entries()){
   if(j)expect(c.enterRoom(room)).toBe(true);
   const here=['market','jetty','trench','store','court'].includes(room);
   expect(c.state.run!.room).toBe(room);
   if(here&&help){
    expect(c.signalCrew({...field,x:885})).toBeUndefined();
    expect(c.signalCrew({...field,hp:0})).toBeUndefined();
    expect(c.signalCrew(field)?.id).toBe('q'+i);
    c=Campaign.load(disk)!;
    expect(c.signalCrew(field)).toBeUndefined();
    expect(witnessed(c.state)).toHaveLength(i-1);
   }else expect(c.signalCrew(field)).toBeUndefined();
   clear(c);
  }
  expect(c.state.result?.reason).toBe('victory');
  expect(c.returnTown()).toBe(true);
  expect(townPassage(c.state)?.id).toBe(id);
  expect(c.dispatchCrew(id)).toBe(false);
  expect(c.reportQuest(id,desk)).toBe(true);
  expect(c.reportQuest(id,desk)).toBe(false);
  expect(witnessed(c.state)).toHaveLength(help?i:0);
  const tracked=c.state.trackedQuest;
  c.setTownPosition(814,485);
  if(help&&i<5)expect(c.dispatchCrew(id)).toBe(true);
  if(help)expect(c.dispatchCrew(id)).toBe(false);
  expect(c.state.trackedQuest).toBe(tracked);
  c=Campaign.load(disk)!;
  if(help&&i)expect(homeGuests(c.state).length).toBeGreaterThan(0);
 }
 const ending=help?'rekindle':'break';
 expect(c.chooseEnding(ending)).toBe(true);
 c=Campaign.load(disk)!;
 expect(stationLine(c.state,townPassage(c.state)!)).toContain(help?'轮流':'卸下');
 if(!help){
  c.setTownPosition(823,498);
  expect(c.dispatchCrew('vault')).toBe(false);
  expect(c.dispatchCrew('q4')).toBe(true);
  expect(c.enterDungeon('sunworks')).toBe(true);
  for(const room of ['crucible','chain','chief']){clear(c);expect(c.enterRoom(room)).toBe(true);}
  clear(c);
  expect(witnessed(c.state)).toHaveLength(0);
 }
});

it('retreat after signalling leaves the same request open and pays no extra reward',()=>{
 const {first:c,disk}=play();
 c.acceptQuest('q1','keeper');c.enterDungeon('rootcourt');
 clear(c);c.enterRoom('kiln');clear(c);c.enterRoom('chief');clear(c);
 c.returnTown();c.reportQuest('q1','keeper');c.setTownPosition(820,496);
 expect(c.dispatchCrew('q1')).toBe(true);
 c.travelTown('greyharbor');c.acceptQuest('q2','scribe');c.enterDungeon('belltower');
 const before=JSON.stringify(c.state.run!.earned);
 expect(c.signalCrew(field)?.aid).toBe('haul');
 expect(c.finishRun('victory')).toBeNull();
 expect(c.finishRun('retreat')?.reason).toBe('retreat');
 const resumed=Campaign.load(disk)!;
 expect(JSON.stringify(resumed.state.run!.earned)).toBe(before);
 expect(witnessed(resumed.state)).toHaveLength(0);
 resumed.returnTown();expect(resumed.enterDungeon('belltower')).toBe(true);
 expect(fieldTask(resumed.state,resumed.state.run)?.room).toBe('market');
 expect(resumed.signalCrew(field)?.aid).toBe('haul');
});

function bossFight(difficulty:'standard'|'challenge'|'explore'){
 const c=Campaign.newGame('swordsman',difficulty,null);
 c.acceptQuest('q1','keeper');c.enterDungeon('rootcourt');clear(c);c.enterRoom('kiln');clear(c);c.enterRoom('chief');
 const sim=new CombatSystem({player:c.getLoadout(),width:1480,difficulty,seed:151,spawn:{x:480,y:450},enemies:c.spawns()});
 const boss=sim.enemies.find(e=>e.boss)!;
 const strike=(poise:number)=>sim.hit(boss,{attacker:sim.player,move:'sword_heavy',amount:boss.maxHp*.16,
  poise,dir:1,element:'physical',piercesGuard:true});
 return {sim,boss,strike};
}

it('fixed reaction is punishable by leaving its footprint, and a real break cancels the strike',()=>{
 for(const variant of ['wait','move','break','explore'] as const){
  const {sim,boss,strike}=bossFight(variant==='explore'?'explore':variant==='move'?'challenge':'standard');
  try{
   expect(strike(1)).toBe(true);
   const mark=()=>sim.snapshot.field?.marks.find(m=>m.kind==='reprisal');
   if(variant==='explore'){expect(mark()).toBeUndefined();continue;}
   expect(mark()?.x).toBe(480);
   if(variant==='break')strike(20*boss.maxPoise);
   const events:CombatEvent[]=[];
   for(let i=0;i<96;i++){
    sim.update(1/60,{...EMPTY_INPUT,x:variant==='move'?-1:0});
    if(mark())expect(mark()?.x).toBe(480);
    events.push(...sim.drainEvents());
   }
   expect(events.filter(e=>e.type==='hit'&&e.moveId==='field-reprisal')).toHaveLength(variant==='wait'?1:0);
   expect(events.some(e=>e.phase==='opening'&&e.moveId==='reprisal')).toBe(variant==='move');
   if(variant==='break')expect(boss.statuses.bossCollapse).toBeGreaterThan(2);
  }finally{sim.dispose();}
 }
});

it('the worker charges the displayed price once per contract and waits for the local hand-in',()=>{
 const {first:c,disk}=play();
 c.acceptQuest('q1','keeper');c.enterDungeon('rootcourt');
 clear(c);c.enterRoom('kiln');clear(c);c.enterRoom('chief');clear(c);
 c.returnTown();c.reportQuest('q1','keeper');c.setTownPosition(820,496);
 c.dispatchCrew('q1');c.travelTown('greyharbor');
 const smith=c.currentTown().peoplePositions.smith;
 const deal='passage.work.q1',copy='passage.copy.q1';
 c.setTownPosition(smith.x,smith.y);
 expect(c.fulfillOrder('smith',deal)).toBe(false);
 c.setTownPosition(350,445);c.acceptQuest('q2','scribe');c.enterDungeon('belltower');
 expect(c.signalCrew(field)?.aid).toBe('haul');
 for(const next of ['vestry','choir','chief']){clear(c);expect(c.enterRoom(next)).toBe(true);}
 clear(c);c.returnTown();
 expect(c.fulfillOrder('smith',deal)).toBe(false);
 c.setTownPosition(smith.x,smith.y);
 expect(c.fulfillOrder('merchant',deal)).toBe(false);
 expect(c.fulfillOrder('smith',copy)).toBe(false);
 const wallet=(g:Campaign)=>[g.state.runes,g.state.gear?.materials.iron??0,g.state.codexShards??0];
 const [cash,iron,shards]=wallet(c);
 c.state.runes=119;
 expect(c.fulfillOrder('smith',deal)).toBe(false);
 expect(wallet(c)).toEqual([119,iron,shards]);
 c.state.runes=cash;
 expect(c.fulfillOrder('smith',deal)).toBe(true);
 const resume=Campaign.load(disk)!;
 expect(resume.fulfillOrder('smith',deal)).toBe(false);
 expect(wallet(resume)).toEqual([cash-120,iron-6,shards+1]);
 resume.setTownPosition(350,445);
 expect(resume.reportQuest('q2','scribe')).toBe(true);
 expect(resume.acceptQuest('bell_wax','scribe')).toBe(true);
 expect(resume.enterDungeon('waxarchive')).toBe(true);
 for(const next of ['stack','chief']){clear(resume);expect(resume.enterRoom(next)).toBe(true);}
 clear(resume);resume.returnTown();
 resume.setTownPosition(smith.x,smith.y);
 expect(resume.fulfillOrder('smith',copy)).toBe(false);
 resume.setTownPosition(350,445);expect(resume.reportQuest('bell_wax','scribe')).toBe(true);
 resume.setTownPosition(smith.x,smith.y);
 const dust=resume.state.gear!.materials.dust;
 expect(resume.fulfillOrder('smith',copy)).toBe(true);
 expect(resume.state.gear!.materials.dust).toBe(dust-2);
 const cold=Campaign.load(disk)!;
 expect(cold.fulfillOrder('smith',copy)).toBe(false);
 expect(cold.state.codexShards).toBe(shards+2);
});

it('the winch moves a nearby opponent over multiple physics ticks without giving damage or dragging a boss',()=>{
 const c=Campaign.newGame('mage','standard',null);
 c.acceptQuest('q1','keeper');c.enterDungeon('rootcourt');
 const foe=c.spawns()[0];
 clear(c);c.enterRoom('kiln');clear(c);c.enterRoom('chief');
 const sim=new CombatSystem({player:c.getLoadout(),width:1480,difficulty:'standard',seed:45,spawn:{x:410,y:450},
  enemies:[{...foe,x:724,y:464},...c.spawns().map(e=>({...e,x:818}))]});
 try{
  const boss=sim.enemies.find(a=>a.boss)!;
  const guard=sim.enemies.find(a=>a.uid===foe.id)!;
  const x=guard.x,hp=guard.hp,chief=boss.vx;
  sim.supportCrew('haul',420,465);
  expect(guard.x).toBe(x);
  expect(boss.vx).toBe(chief);
  sim.update(1/60,EMPTY_INPUT);
  expect(guard.x).toBeLessThan(x);
  expect(guard.x).toBeGreaterThan(x-50);
  for(let i=0;i<24;i++)sim.update(1/60,EMPTY_INPUT);
  expect(guard.x).toBeLessThan(x-170);
  expect(guard.hp).toBe(hp);
 }finally{sim.dispose();}
});
