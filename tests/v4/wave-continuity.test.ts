import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {laneDistance} from '../../src/game/combat/groundGeometry';
import {EMPTY_INPUT,type CombatConfig,type CombatEvent} from '../../src/shared/types';

const store=()=>{const items=new Map<string,string>();return {
  getItem:(k:string)=>items.get(k)??null,setItem:(k:string,v:string)=>{items.set(k,v);},
};};

function makeBattle(c:Campaign,options:Partial<CombatConfig>={}){
  const sim=new CombatSystem({width:c.currentRoom()?.width??1280,player:c.getLoadout(),difficulty:'standard',
    waves:c.currentRoom()?.waves,...c.roomBattle(),...options});
  const checkpoint=c.checkpoint();
  if(checkpoint)sim.restore(checkpoint);
  return sim;
}
function step(sim:CombatSystem,i=1,move=EMPTY_INPUT){
  const events:CombatEvent[]=[];
  for(let n=0;n<i;n++){sim.update(1/60,move);events.push(...sim.drainEvents());}
  return events;
}
function start(){
  const storage=store(),c=Campaign.newGame('swordsman','standard',storage);
  const spot=c.currentTown().peoplePositions.keeper;
  c.setTownPosition(spot.x,spot.y);expect(c.acceptQuest('q1','keeper')).toBe(true);
  expect(c.enterDungeon('rootcourt')).toBe(true);
  return {storage,c};
}
function kill(c:Campaign,pack:number){
  for(const s of c.spawns().filter(e=>e.pack===pack))expect(c.recordKill(s.id,s.definition.id)).toBe(true);
}

it('does not collapse the campaign wave count when the ledger only has the last wave left',()=>{
  const {c,storage}=start();
  kill(c,0);kill(c,1);expect(c.enterRoom('kiln')).toBe(true);kill(c,0);kill(c,1);
  const alive=c.spawns();
  const initial=makeBattle(c,{announceOpeningPack:false});
  const between=initial.checkpoint();initial.dispose();
  c.saveCheckpoint({...between,time:32,enemies:[]});
  const resumed=Campaign.load(storage)!;
  expect(resumed.roomBattle()).toMatchObject({enemies:alive,wavePacks:[0,1,2],announceOpeningPack:true});
  const sim=makeBattle(resumed);
  try{
    expect(sim.enemies).toHaveLength(0);
    expect(sim.snapshot.encounter).toMatchObject({wave:2,total:3,remaining:0,nextIn:expect.closeTo(.4,5)});
    expect(step(sim,24).filter(e=>e.kind==='encounter-wave').map(e=>e.text)).toEqual(['第 3 波']);
    expect(sim.snapshot.encounter).toMatchObject({wave:3,total:3,remaining:alive.length,nextIn:null});
    const target=sim.enemies[0];
    target.hp-=9;resumed.saveCheckpoint(sim.checkpoint());
    const reloaded=makeBattle(Campaign.load(storage)!);
    try{
      expect(reloaded.snapshot.encounter).toMatchObject({wave:3,total:3,remaining:alive.length,nextIn:null});
      expect(reloaded.enemies[0].hp).toBe(target.hp);
    }finally{reloaded.dispose();}
  }finally{sim.dispose();}
});

it('announces from the first free lane, locks the warning, and the marked feet really arrive there',()=>{
  const {c}=start();
  const h={...content.enemies.ashbone,reward:0,speed:0,moves:[]};
  const sim=makeBattle(c,{spawn:{x:500,y:445},enemies:[
    {id:'near',definition:h,x:565,y:445,pack:0},
    {id:'blocked',definition:h,x:500,y:445,pack:1},
    {id:'next',definition:h,x:537,y:462,pack:1},
    {id:'authored',definition:h,x:830,y:398,pack:1},
  ],wavePacks:[0,1]});
  try{
    const p=sim.player,e=sim.enemies[0];
    sim.hit(e,{attacker:p,move:'ground_1',element:'physical',amount:e.maxHp*10,dir:1,poise:0});
    const out:CombatEvent[]=[];
    for(let i=0;i<30&&!sim.snapshot.encounter?.arrivals.length;i++)out.push(...step(sim));
    expect(sim.enemies.filter(e=>!e.dead)).toEqual([]);
    const marks=sim.snapshot.encounter!.arrivals;
    expect(marks.map(m=>m.id)).toEqual(['blocked','next','authored']);
    expect(marks.map(v=>laneDistance(v,p)).every(n=>n>=100)).toBe(true);
    expect(marks[2]).toMatchObject({x:830,y:398});
    for(const [i,a] of marks.entries())for(const b of marks.slice(i+1))expect(laneDistance(a,b)).toBeGreaterThanOrEqual(45);
    step(sim,10,{...EMPTY_INPUT,x:1});
    expect(sim.snapshot.encounter?.arrivals).toEqual(marks);
    const fresh=step(sim,14).filter(e=>e.kind==='reinforcement');
    expect(fresh.map(e=>[e.actorId,e.x,e.y])).toEqual(marks.map(e=>[e.id,e.x,e.y]));
    expect(sim.enemies.slice(1).every(e=>e.statuses.entering>0&&!e.action)).toBe(true);
    expect(out.some(e=>e.type==='clear')).toBe(false);
  }finally{sim.dispose();}
});

it.each([39,45])('can reopen an optional pillar without a phantom extra wave or loot, seed serial %i',serial=>{
  const storage=store(),c=Campaign.newGame('mage','standard',storage);
  c.state.runCounter=serial;
  expect(c.enterDelve('dungeon')).toBe(true);
  while(!c.currentRoom()?.objects?.some(o=>o.id.endsWith('-abyss'))){
    const r=c.currentRoom()!;
    if(!r.exits.length)throw Error('expected pillar before boss');
    for(const foe of c.spawns())expect(c.recordKill(foe.id)).toBe(true);
    for(const o of r.objects??[])expect(c.inspectObject(o.id,o)).toBe(true);
    expect(c.enterRoom(r.exits[0])).toBe(true);
  }
  for(const foe of c.spawns())expect(c.recordKill(foe.id)).toBe(true);
  for(const o of c.currentRoom()!.objects!.filter(o=>!o.id.endsWith('-abyss')))expect(c.inspectObject(o.id,o)).toBe(true);
  const oldPacks=c.roomBattle().wavePacks;
  const pillar=c.currentRoom()!.objects!.find(o=>o.id.endsWith('-abyss'))!;
  const bench=makeBattle(c);
  try{
    expect(c.inspectObject(pillar.id,pillar)).toBe(true);
    const battle=c.roomBattle();
    expect(battle.wavePacks).toHaveLength(oldPacks.length+1);
    expect(battle.enemies).toHaveLength(2);
    expect(battle.enemies.every(e=>e.pack===oldPacks.length)).toBe(true);
    expect(battle.announceOpeningPack).toBe(true);
    bench.reinforce(battle.enemies);
    expect(bench.snapshot.encounter).toMatchObject({wave:oldPacks.length,total:oldPacks.length+1,remaining:0});
    expect(step(bench,24).filter(e=>e.phase==='enter')).toHaveLength(2);
    expect(bench.enemies.map(e=>e.uid)).toEqual(battle.enemies.map(e=>e.id));
    const resume=makeBattle(Campaign.load(storage)!);
    try{
      expect(resume.snapshot.encounter).toMatchObject({wave:oldPacks.length,total:oldPacks.length+1,remaining:0});
      const continued=step(resume,24);
      expect(continued.filter(e=>e.phase==='enter')).toHaveLength(2);
      expect(resume.enemies.map(e=>e.uid)).toEqual(battle.enemies.map(e=>e.id));
      expect(c.recordKill(resume.enemies[0].uid)).toBe(true);
      expect(c.recordKill(resume.enemies[1].uid)).toBe(true);
      expect(c.roomClear()).toBe(true);
      expect(c.inspectObject(pillar.id,pillar)).toBe(false);
    }finally{resume.dispose();}
  }finally{bench.dispose();}
});
