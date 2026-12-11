import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {creditXP,xpNeeded} from '../../src/domain/progression';
import {eligibleWeaveArts,readArtWeave} from '../../src/domain/artWeave';
import {content} from '../../src/data/content';
import {PROFESSIONS} from '../../src/data/professions';
import {vaultStorage,type SaveStorage} from '../../src/save/storage';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {skillCost} from '../../src/game/combat/skillCost';
import type {ArtWeave,CombatEvent,PlayerLoadout,ProfessionId} from '../../src/shared/types';

function earn(c:Campaign,level:number){
  while(c.state.level<level)creditXP(c.state,xpNeeded(c.state.level)-c.state.xp);
}
function arena(book:PlayerLoadout){
  const sim=new CombatSystem({player:book,width:2500,spawn:{x:250,y:440},difficulty:'standard',enemies:[
    {id:'far',definition:{...content.enemies.ashbone,moves:[],speed:0,hp:12000},x:2180,y:515,pack:0}]});
  const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
  const tick=(frames=1)=>{for(let i=0;i<frames;i++){sim.update(1/60,input.sample());events.push(...sim.drainEvents());}};
  const cast=(n:number)=>{const k=['KeyU','KeyI','KeyO','KeyP','Space'][n];input.setKey(k,true);input.setKey(k,false);tick();};
  return {sim,tick,cast,events,finish:()=>events.filter(e=>e.kind==='art-weave'),dispose:()=>{input.dispose();sim.dispose();}};
}
const sword:ArtWeave={lead:'cinder_slash',finish:'sky_break',style:'breath'};
function rentalStorage(){
 const records=new Map<string,string>();const store:SaveStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>{records.set(k,v);}};
 return {records,store};
}
it('an existing pre-weave v2 slot earns optional town choices with exactly the original books, points and learned ranks',()=>{
  const {store,records}=rentalStorage();
  const c=Campaign.create('swordsman','standard',store);
  earn(c,2);expect(c.configureArtWeave(sword)).toBe(false);
  earn(c,16);c.save();
  const old=records.get('ashen_oath_v2'),books=structuredClone(c.state.books);
  const loaded=Campaign.load(store)!;
  expect(records.get('ashen_oath_v2')).toBe(old);expect(loaded.getLoadout().artWeave).toBeUndefined();
  expect(loaded.configureArtWeave(sword)).toBe(true);expect(loaded.state.books).toEqual(books);
  expect(Campaign.load(store)!.getLoadout().artWeave).toEqual(sword);
  expect(loaded.getLoadout(true).artWeave).toBeUndefined();
  expect(loaded.enterDelve('dungeon')).toBe(true);
  expect(loaded.configureArtWeave({...sword,style:'return'})).toBe(false);expect(readArtWeave(loaded.state)).toEqual(sword);
  const v=Campaign.create('mage','standard',vaultStorage(store));earn(v,16);v.save();
  expect(v.getLoadout().artWeave).toBeUndefined();
  expect(v.configureArtWeave({lead:'rime_bolt',finish:'spark_chain',style:'return'})).toBe(true);
  expect(Campaign.load(store)!.getLoadout().artWeave).toEqual(sword);
});
it('rejects duplicate, unknown, passive, awakening and foreign arts; returning to a job restores its own pair, without altering the eight arts',()=>{
  const c=Campaign.create('swordsman','standard',null);earn(c,40);
  for(const id of ['sky_break','ember_hook','long_breath','oath_wake','rime_bolt','__proto__'])
    expect(c.configureArtWeave({...sword,lead:id})).toBe(false);
  expect(c.configureArtWeave(sword)).toBe(true);
  expect(c.switchProfession('guardian')).toBe(true);expect(readArtWeave(c.state)).toBeUndefined();
  const baseline=c.getLoadout(),arts=eligibleWeaveArts(c.state);
  const guard:ArtWeave={lead:arts[5].id,finish:arts[6].id,style:'return'};
  expect(arts.length).toBe(7);
  expect(c.configureArtWeave({...guard,finish:'guardian_awakening'})).toBe(false);
  expect(c.configureArtWeave(guard)).toBe(true);
  expect(c.getLoadout().skills).toEqual(baseline.skills);expect(c.getLoadout().equipped).toEqual(baseline.equipped);
  expect(c.switchClass('swordsman')).toBe(true);expect(c.getLoadout().artWeave).toEqual(sword);
  expect(c.switchProfession('guardian')).toBe(true);expect(c.getLoadout().artWeave).toEqual(guard);
  c.state.flags['artWeave:guardian']='guardian_missing|guardian_drop|breath';
  expect(c.getLoadout().artWeave).toBeUndefined();
  expect(c.configureArtWeave(null)).toBe(true);
});
it.each(['swordsman','mage','paladin','assassin','guardian','priest','elementalist'] as const)
('%s pays for two real casts, then recovers half the finisher resource compared to the identical unbound rotation',path=>{
  const job=path==='swordsman'||path==='mage'?null:path as ProfessionId;
  const c=Campaign.create(job?PROFESSIONS[job].baseClass:path==='mage'?'mage':'swordsman','standard',null);
  if(job)c.switchProfession(job);earn(c,3);
  const old=c.getLoadout(),lead=old.equipped[0]!,finish=old.equipped[1]!;
  const cost=skillCost(old.skillDefinitions.find(a=>a.id===finish)!);
  expect(c.configureArtWeave({lead,finish,style:'breath'})).toBe(true);
  const plain=arena(old),trained=arena(c.getLoadout());
  try{
    for(const rig of [plain,trained]){rig.cast(0);rig.tick(65);rig.cast(1);}
    const starts=trained.events.filter(e=>e.type==='action'&&e.phase==='start').map(e=>e.moveId);
    expect(starts).toEqual([lead,finish]);expect(plain.finish()).toHaveLength(0);expect(trained.finish()).toHaveLength(1);
    expect(trained.sim.player[cost.kind]-plain.sim.player[cost.kind]).toBeCloseTo(Math.floor(cost.amount/2),7);
    expect(trained.sim.player.cooldowns[finish]).toBeCloseTo(plain.sim.player.cooldowns[finish],7);
    expect(trained.sim.player.cooldowns[lead]).toBeCloseTo(plain.sim.player.cooldowns[lead],7);
  }finally{plain.dispose();trained.dispose();}
});
it.each([[7,[1,0],false],[8,[1,0],true],[15,[0,2,1],false],[16,[0,2,1],true],[16,[1,2,0],true],[16,[0,2,3,1],false]] as const)
('level %s: the accepted rotation %j grants a real cooldown refund: %s',(level,order,should)=>{
  const c=Campaign.create('swordsman','standard',null);earn(c,level);const old=c.getLoadout();
  c.configureArtWeave({...sword,style:'return'});const plain=arena(old),trained=arena(c.getLoadout());
  try{
    for(const rig of [plain,trained])for(const [i,n] of order.entries()){if(i)rig.tick(48);rig.cast(n);}
    expect(plain.events.filter(e=>e.type==='action'&&e.phase==='start').map(e=>e.moveId)).toEqual(order.map(n=>old.equipped[n]!));
    const first=sword[order[0]===0?'lead':'finish'];
    const remaining=plain.sim.player.cooldowns[first];
    expect(trained.finish().length).toBe(should?1:0);
    expect(trained.sim.player.cooldowns[first]).toBeCloseTo(should?Math.max(0,remaining-2):remaining,7);
    expect(trained.sim.player.stamina).toBeCloseTo(plain.sim.player.stamina,7);
  }finally{plain.dispose();trained.dispose();}
});
it('insufficient payment, an expired opener, and combat checkpoint restoration never pay the reward',()=>{
  const c=Campaign.create('mage','standard',null);earn(c,16);
  const [lead,finish]=c.getLoadout().equipped as string[];c.configureArtWeave({lead,finish,style:'breath'});
  for(const scenario of ['no-resource','timeout','bridge-timeout','restore','clear-config']){
    const rig=arena(c.getLoadout());
    try{
      rig.cast(0);rig.tick(scenario==='timeout'?190:scenario==='bridge-timeout'?100:48);
      if(scenario==='bridge-timeout'){rig.cast(2);rig.tick(100);expect(rig.sim.player.cooldowns[c.getLoadout().equipped[2]!]).toBeGreaterThan(0);}
      if(scenario==='restore')rig.sim.restore(rig.sim.checkpoint());
      if(scenario==='no-resource')rig.sim.player.mana=0;
      if(scenario==='clear-config')rig.sim.applyLoadout({...c.getLoadout(),artWeave:undefined});
      rig.cast(1);expect(rig.finish()).toHaveLength(0);
      if(scenario==='no-resource')expect(rig.sim.player.cooldowns[finish]??0).toBe(0);
    }finally{rig.dispose();}
  }
});
it('the first main contract unlocks an entirely optional pair without a side run or an XP grant from the test',()=>{
  const c=Campaign.create('swordsman','standard',null);
  expect(c.acceptQuest('q1','keeper')).toBe(true);expect(c.enterDungeon('rootcourt')).toBe(true);
  for(const next of ['kiln','chief',null]){
    const group=c.spawns().map(e=>({uid:e.id,definitionId:e.definition.id}));
    expect(c.recordKills(group)).toBe(group.length);
    if(next)expect(c.enterRoom(next)).toBe(true);
  }
  expect(c.returnTown()).toBe(true);expect(c.reportQuest('q1','keeper')).toBe(true);
  expect(c.state.runCounter).toBe(1);expect(c.state.level).toBeGreaterThanOrEqual(3);
  expect(readArtWeave(c.state)).toBeUndefined();expect(c.configureArtWeave(sword)).toBe(true);
});
it('a late pair floors the opener cooldown at zero; one finishing press cannot seed another paid pair',()=>{
  const c=Campaign.create('swordsman','standard',null);earn(c,8);c.configureArtWeave({...sword,style:'return'});
  const rig=arena(c.getLoadout());
  try{
    rig.cast(0);rig.tick(160);
    const remaining=rig.sim.player.cooldowns[sword.lead];
    expect(remaining).toBeGreaterThan(0);expect(remaining).toBeLessThan(2);
    rig.cast(1);expect(rig.sim.player.cooldowns[sword.lead]).toBe(0);
    expect(rig.finish()).toHaveLength(1);expect(rig.finish()[0].amount).toBeCloseTo(remaining-1/60,6);
    rig.tick(42);rig.cast(0);expect(rig.finish()).toHaveLength(1);
    expect(rig.sim.player.cooldowns[sword.finish]).toBeGreaterThan(3);
  }finally{rig.dispose();}
});
it('first-door main routes reach all three weave milestones without replaying anything or requiring a weave to finish a chapter',()=>{
  const c=Campaign.create('swordsman','standard',null),levels:number[]=[];
  const main=Object.values(content.dungeons).filter(d=>!d.side).sort((a,b)=>a.chapter-b.chapter);
  for(const d of main){
    const q=content.quests[d.mission];
    if(c.state.town!==d.town)expect(c.travelTown(d.town)).toBe(true);
    expect(c.acceptQuest(q.id,q.host)).toBe(true);expect(c.enterDungeon(d.id)).toBe(true);
    let rooms=0;
    while(c.state.route==='dungeon'&&rooms++<d.rooms.length){
      const r=c.currentRoom()!,group=c.spawns().map(e=>({uid:e.id,definitionId:e.definition.id}));
      expect(c.recordKills(group)).toBe(group.length);
      if(c.state.route==='dungeon'){
        for(const o of r.objects??[])if(!o.optional)expect(c.inspectObject(o.id,o)).toBe(true);
        expect(c.enterRoom(r.exits[0])).toBe(true);
      }
    }
    expect(c.state.result?.reason).toBe('victory');
    expect(c.returnTown()).toBe(true);expect(c.reportQuest(q.id,q.host)).toBe(true);
    levels.push(c.state.level);expect(c.getLoadout().artWeave).toBeUndefined();
  }
  expect(levels[0]).toBeGreaterThanOrEqual(3);expect(levels[2]).toBeGreaterThanOrEqual(8);
  expect(levels[4]).toBeGreaterThanOrEqual(16);expect(c.state.runCounter).toBe(main.length);
});
