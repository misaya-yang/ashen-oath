import {realDoorReceipt} from '../v6/support/door-receipt';
import {describe,expect,it} from 'vitest';
import {getDailyDelve} from '../../src/data/delves';
import {VAULT_BOSSES,vaultBoss,vaultEnemy} from '../../src/data/vaultEnemies';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import type {SaveStorage} from '../../src/save/storage';
import {EMPTY_INPUT,type CombatEvent,type InputFrame} from '../../src/shared/types';

const tick=1/60;
function memoryStore():SaveStorage{
  const entries=new Map<string,string>();
  return {getItem:key=>entries.get(key)??null,setItem:(key,value)=>{entries.set(key,value);}};
}

function step(sim:CombatSystem,count:number,input:(i:number)=>Partial<InputFrame>=()=>({})):CombatEvent[]{
  const events:CombatEvent[]=[];
  for(let i=0;i<count;i++){
    sim.update(tick,{...EMPTY_INPUT,...input(i)});
    events.push(...sim.drainEvents());
  }
  return events;
}

function creditCurrentPack(c:Campaign){
  const spawns=c.spawns(),pack=spawns[0]?.pack;
  for(const enemy of spawns.filter(spawn=>spawn.pack===pack)){
    expect(c.recordKill(enemy.id,enemy.definition.id)).toBe(true);
    const currency=c.state.runes;
    expect(c.recordKill(enemy.id,enemy.definition.id)).toBe(false);
    expect(c.state.runes).toBe(currency);
  }
}

function resolveRoom(c:Campaign){
  while(c.spawns().length)creditCurrentPack(c);
  for(const goal of c.currentRoom()?.objects??[]){
    expect(c.inspectObject(goal.id,goal)).toBe(true);
    expect(c.inspectObject(goal.id,goal)).toBe(false);
  }
}

describe('暮灯地窟远征',()=>{
  it('要求完成上一波及宝室/祭坛，再受理门口前进，首领结算可读档且不重发',()=>{
    const storage=memoryStore();
    let c=Campaign.newGame('swordsman','standard',storage);
    expect(c.enterDelve('dungeon')).toBe(true);
    const abandoned=c.currentRoom()!.exits[0];
    expect(c.enterRoom(abandoned)).toBe(false);
    const nextWave=c.spawns().find(e=>e.pack===1)!;
    expect(c.recordKill(nextWave.id,nextWave.definition.id)).toBe(false);
    creditCurrentPack(c);
    c=Campaign.load(storage)!;
    expect(c.spawns().every(e=>e.pack===1)).toBe(true);
    expect(c.enterRoom(abandoned)).toBe(false);
    const visited:string[]=[];
    const roles=new Set<string>();
    let elite=0;
    while(c.state.route==='dungeon'){
      const room=c.currentRoom()!;
      visited.push(room.key);
      for(const {definition:d} of c.spawns()){
        if(!d.boss)roles.add(d.kind);
        if(d.elite){
          elite++;
          expect(d.affixes).toHaveLength(2);
          expect(new Set(d.affixes).size).toBe(2);
        }
      }
      if(room.objects?.length)expect(c.doorOpen(room.exits[0])).toBe(false);
      resolveRoom(c);
      if(c.state.route==='dungeon')expect(c.enterRoom(room.exits[0])).toBe(true);
    }
    expect(visited).toHaveLength(7);
    expect(roles).toEqual(new Set(['melee','shield','ranged','caster','charger']));
    expect(elite).toBe(2);
    c=Campaign.load(storage)!;
    expect(c.state.result).toMatchObject({reason:'victory',visited:7,first:true});
    const currency=c.state.runes;
    expect(c.finishRun('victory')?.runId).toBe(c.state.result?.runId);
    expect(c.state.runes).toBe(currency);
    expect(c.returnTown()).toBe(true);
    expect(c.state.route).toBe('town');
    expect(c.missionStatus('q1')).toBe('available');
  });

  it('无尽精英与首领按波出现，击败首领后仍可前进，已通关波次持久化',()=>{
    const storage=memoryStore();
    let c=Campaign.newGame('swordsman','standard',storage);
    expect(c.enterDelve('endless')).toBe(true);
    const confirmed=new Set<string>();
    for(let wave=1;wave<=6;wave++){
      const enemies=c.spawns();
      if(wave===3)expect(enemies.filter(e=>e.definition.elite)).toHaveLength(1);
      if(wave===5)expect(enemies).toMatchObject([{chief:true,definition:{boss:true}}]);
      for(const enemy of enemies){
        expect(confirmed.has(enemy.id)).toBe(false);
        confirmed.add(enemy.id);
      }
      resolveRoom(c);
      expect(c.state.route).toBe('dungeon');
      expect(c.state.delveRecords?.endlessBest).toBe(wave);
      expect(c.finishRun('victory')).toBeNull();
      if(wave<6)expect(c.enterRoom('wave-'+(wave+1),realDoorReceipt(c))).toBe(true);
      c=Campaign.load(storage)!;
      expect(c.state.run?.path).toHaveLength(1);
      expect(Object.keys(c.state.run?.slain??{}).length).toBeLessThanOrEqual(1);
    }
    expect(c.finishRun('retreat')).toMatchObject({reason:'retreat',visited:6,delve:{mode:'endless',wave:6}});
    c=Campaign.load(storage)!;
    expect(c.state.delveRecords?.endlessBest).toBe(6);
    expect(c.retryRun()).toBe(true);
    expect(c.state.run?.room).toBe('wave-1');
    expect(c.state.delveRecords?.endlessBest).toBe(6);
  });

  it('同日挑战的房间、首领和词缀可复现，完成后持久化成绩并可同日重试',()=>{
    const storage=memoryStore();
    let c=Campaign.newGame('mage','challenge',storage);
    expect(c.enterDelve('daily','challenge')).toBe(true);
    const delve=c.state.run?.delve;
    if(delve?.mode!=='daily')throw Error('Missing daily run');
    const plan=getDailyDelve(delve.date);
    expect(getDailyDelve(delve.date)).toEqual(plan);
    expect(new Set(plan.affixes.map(affix=>affix.id)).size).toBe(2);
    expect(c.state.run?.difficulty).toBe('standard');
    const rooms=c.currentDungeon()?.rooms.map(r=>r.key);
    const firstPack=c.spawns();
    while(c.state.route==='dungeon'){
      const room=c.currentRoom()!;
      c.updateMetrics(5,13,7);
      resolveRoom(c);
      if(c.state.route==='dungeon')expect(c.enterRoom(room.exits[0])).toBe(true);
    }
    c=Campaign.load(storage)!;
    const score=c.state.result?.delveScore;
    expect(score).toBeGreaterThan(0);
    expect(c.state.delveRecords?.daily).toEqual({date:delve.date,score,seconds:35});
    expect(c.retryRun()).toBe(true);
    expect(c.state.run?.delve).toEqual(delve);
    expect(c.currentDungeon()?.rooms.map(r=>r.key)).toEqual(rooms);
    expect(c.spawns()).toEqual(firstPack);
  });
});

describe('暮灯地窟首领实战',()=>{
  function makeFight(id:typeof VAULT_BOSSES[number],patch:{attack?:number;poise?:number}={}){
    const player=Campaign.newGame('swordsman','standard',null).getLoadout();
    Object.assign(player.stats,{maxHp:1500,...patch});
    return new CombatSystem({player,seed:731,width:1480,difficulty:'standard',spawn:{x:445,y:445},
      enemies:[{id:'vault-7/chief',definition:vaultBoss(id,{hp:1,damage:1,speed:1}),x:525,y:445,pack:0,chief:true}]});
  }

  for(const id of VAULT_BOSSES){
    it(id+'：首阶段遭遇致命伤害后必须经过二阶段演出',()=>{
      const sim=makeFight(id,{attack:2000});
      try{
        const boss=sim.enemies[0];
        const events=step(sim,245,i=>i===1?{light:true,lightPressed:true}:{});
        const transition=events.find(e=>e.type==='phase'&&e.actorId===boss.uid);
        const phaseTwoWindup=events.find(e=>e.time>transition!.time&&e.actorId===boss.uid&&e.phase==='windup');
        expect(transition).toMatchObject({phase:'2',duration:1.5});
        expect(phaseTwoWindup!.time-transition!.time).toBeGreaterThanOrEqual(1.5-1e-6);
        expect(boss.hp/boss.maxHp).toBeLessThan(.5);
        expect(boss.dead).toBe(false);
      }finally{sim.dispose();}
    });
  }

  it('真实技能耗尽架势后，E 可触发带破防反馈的处决',()=>{
    const sim=makeFight('vault-castellan',{poise:8});
    try{
      const boss=sim.enemies[0];
      const events=step(sim,145,i=>i===1?{skill:1}:i>=37&&i%7===0?{execute:true}:{});
      expect(events.find(e=>e.kind==='boss-collapse')).toMatchObject({actorId:boss.uid,phase:'start'});
      expect(events.find(e=>e.moveId==='boss_execute'&&e.type==='hit')).toMatchObject({targetId:boss.uid,data:{feel:'break'}});
    }finally{sim.dispose();}
  });

  it('真实喝药会使首领选择追击节点并锁定目标落点',()=>{
    const sim=makeFight('vault-choirmaster');
    try{
      const saved=sim.checkpoint();
      sim.restore({...saved,player:{...saved.player,hp:saved.player.hp-200}});
      const events=step(sim,160,i=>i===1?{heal:true}:{});
      const heal=events.find(e=>e.type==='heal'&&e.actorId==='player');
      const windup=events.find(e=>e.actorId==='vault-7/chief'&&e.phase==='windup');
      expect(heal).toBeDefined();
      expect(windup).toMatchObject({moveId:'vault-choirmaster-rush',kind:'charge'});
      expect(windup!.id).toBeGreaterThan(heal!.id);
      expect(Math.abs(windup!.targetX!-windup!.x!)).toBeGreaterThan(300);
    }finally{sim.dispose();}
  });

  it('刺客闪避进入潜行时，普通怪停止起手，首领巡弋至潜行结束',()=>{
    const campaign=Campaign.newGame('swordsman','standard',null);
    expect(campaign.switchProfession('assassin')).toBe(true);
    const scale={hp:1,damage:1,speed:1};
    const sim=new CombatSystem({player:campaign.getLoadout(),seed:52,width:1480,difficulty:'standard',
      spawn:{x:652,y:445},enemies:[
        {id:'vault-6/mob0',definition:vaultEnemy('marauder',scale),x:712,y:445,pack:0},
        {id:'vault-6/chief',definition:vaultBoss('vault-beast',scale),x:765,y:445,pack:0,chief:true},
      ]});
    try{
      const boss=sim.enemies[1],before=boss.x;
      const hidden=step(sim,50,i=>i===0?{dodge:true}:{}).filter(e=>e.phase==='windup');
      expect(sim.player.statuses.stealth).toBeGreaterThan(0);
      expect(hidden).toHaveLength(0);
      expect(Math.abs(boss.x-before)).toBeGreaterThan(20);
      expect(step(sim,172).some(e=>e.phase==='windup'&&e.actorId===boss.uid)).toBe(true);
    }finally{sim.dispose();}
  });
});
