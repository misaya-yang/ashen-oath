import {expect,it} from 'vitest';
import {isDelveReserveId} from '../../src/data/delves';
import {nightHunts,type NightHunt} from '../../src/data/nightHunts';
import {COMPANY_ROSTER,isMustered} from '../../src/data/roomFormations';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {laneDistance} from '../../src/game/combat/groundGeometry';
import {restoreCampaign} from '../../src/save/migrate';
import {EMPTY_INPUT,type Difficulty} from '../../src/shared/types';

function hunt(site:NightHunt,difficulty:Difficulty){
  const c=Campaign.newGame('swordsman',difficulty,null);
  for(let i=1;i<site.chapter;i++)c.state.quests['q'+i]='complete';
  c.state.clears[site.parent]=1;
  for(const h of nightHunts)if(h.army===site.army&&h.rank<site.rank)c.state.clears[h.id]=1;
  expect(c.travelTown(site.town)&&c.enterDungeon(site.id,difficulty)).toBe(true);
  return c;
}
function fight(c:Campaign){
  const r=c.currentRoom()!;
  return new CombatSystem({player:c.getLoadout(),difficulty:c.state.difficulty,seed:18,width:r.width??1280,
    waves:r.waves,spawn:{x:176,y:445},...c.roomBattle()});
}
function resume(c:Campaign,old=false){
  const data=JSON.parse(JSON.stringify(c.state));
  if(old)delete data.run.events[COMPANY_ROSTER];
  return new Campaign(restoreCampaign(data,null)!,null);
}

it.each(['explore','standard','challenge'] as const)('%s opens each night hunt with a full, separated live formation',difficulty=>{
  for(const site of nightHunts){
    const c=hunt(site,difficulty),sim=fight(c);
    try{
      const group=sim.enemies;
      expect(group.length,site.id).toBeGreaterThanOrEqual(difficulty==='challenge'?6:5);
      expect(group.length).toBeLessThanOrEqual(difficulty==='challenge'?8:difficulty==='explore'?5:7);
      expect(new Set(group.map(e=>e.uid)).size).toBe(group.length);
      expect(group.some(e=>e.x<560)).toBe(true);
      for(const extra of group.filter(e=>isMustered(e.uid))){
        expect(extra.invulnerable).toBe(0);
        for(const other of group)if(other!==extra)expect(laneDistance(extra,other)).toBeGreaterThan(79);
      }
    }finally{sim.dispose();}
  }
});

it.each([0,1,2,3,4,5])('army %i can be gathered into an opening quake, while the rear still commits an attack',army=>{
  const site=nightHunts.find(s=>s.army===army&&s.rank===0)!;
  const c=hunt(site,'standard');
  const charge=(game:Campaign)=>{
    const sim=fight(game),hit=new Set<string>();
    let responses=0;
    try{
      for(let tick=0;tick<125;tick++){
        sim.update(1/60,{...EMPTY_INPUT,x:tick<44?1:0,skill:tick===45?6:null});
        for(const e of sim.drainEvents()){
          if(e.type==='hit'&&e.moveId==='aux_heel_quake'&&e.targetId)hit.add(e.targetId);
          if(e.type==='action'&&e.phase==='windup'&&e.actorId!=='player')responses++;
        }
      }
      return {hit:hit.size,responses};
    }finally{sim.dispose();}
  };
  const fresh=charge(c),old=charge(resume(c,true));
  expect(fresh.hit).toBeGreaterThanOrEqual(3);
  expect(fresh.hit).toBeGreaterThan(old.hit);
  expect(fresh.responses).toBeGreaterThanOrEqual(2);
});

it('new reserves survive a partial save, gate the next pack and cannot mint extra room rewards or bounty credit',()=>{
  const c=Campaign.newGame('swordsman','challenge',null);
  expect(c.enterDungeon('frontier_wick','challenge')).toBe(true);
  const before=resume(c,true),members=c.spawns(),extra=members.find(f=>f.pack===0&&isMustered(f.id))!;
  const second=members.find(f=>f.pack===1)!;
  expect(before.spawns().map(e=>e.id)).toEqual(members.filter(e=>!isMustered(e.id)).map(e=>e.id));
  expect(c.recordKill(extra.id,extra.definition.id)).toBe(true);
  expect(c.state.run!.earned).toEqual(before.state.run!.earned);
  expect(c.bountyStatus()).toEqual(before.bountyStatus());
  const restored=resume(c);
  expect(restored.recordKill(extra.id)).toBe(false);
  expect(restored.roomBattle()).toEqual(c.roomBattle());
  for(const e of restored.spawns().filter(e=>e.pack===0&&!isMustered(e.id)))expect(restored.recordKill(e.id)).toBe(true);
  expect(restored.recordKill(second.id)).toBe(false);
  for(const game of [before,restored]){
    for(const e of game.spawns()){
      if(isMustered(e.id))expect(isDelveReserveId(e.id)).toBe(true);
      expect(game.recordKill(e.id,e.definition.id)).toBe(true);
    }
    // A surviving mission objective is independent of the larger patrol.
    expect(game.roomClear()).toBe(false);
    const lamp=game.currentRoom()!.objects![0];
    expect(game.inspectObject(lamp.id,lamp)).toBe(true);
    expect(game.roomClear()).toBe(true);
    expect(resume(game).spawns()).toHaveLength(0);
  }
  expect(restored.state.run!.earned).toEqual(before.state.run!.earned);
  expect(restored.state.gear).toEqual(before.state.gear);
  expect(restored.bountyStatus()).toEqual(before.bountyStatus());
});

it('the next packed wave is announced once and lands clear of a fighter on the original spawn',()=>{
  const game=Campaign.create('swordsman','standard',null);
  expect(game.enterDungeon('frontier_wick')).toBe(true);
  const sim=fight(game),next=game.spawns().find(f=>f.pack===1)!;
  try{
    const p=sim.player;
    p.x=next.x;p.y=next.y;
    for(const target of sim.enemies)
      sim.hit(target,{attacker:p,move:'sword_heavy',dir:1,element:'sword',amount:25000,poise:90,piercesGuard:true});
    let arrivals:string[]=[],announced=false;
    for(let i=0;i<105;i++){
      sim.update(1/60,EMPTY_INPUT);
      const progress=sim.snapshot.encounter;
      if(progress?.arrivals?.length){
        if(!announced)arrivals=progress.arrivals.map(a=>a.id);
        announced=true;
        expect(progress.arrivals.every(a=>laneDistance(a,p)>=99)).toBe(true);
      }
      const fresh=sim.enemies.filter(e=>!e.dead&&e.statuses.pack===1);
      if(fresh.length){
        expect(announced).toBe(true);
        expect(fresh.map(e=>e.uid)).toEqual(arrivals);
        expect(fresh.length).toBeGreaterThanOrEqual(5);
        expect(i).toBeLessThan(80);
        return;
      }
    }
    throw new Error('second wave did not arrive');
  }finally{sim.dispose();}
});
