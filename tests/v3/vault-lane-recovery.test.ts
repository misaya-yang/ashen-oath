import {expect,it} from 'vitest';
import {vaultBoss,vaultEnemy,type VaultRole} from '../../src/data/vaultEnemies';
import {Campaign} from '../../src/domain/Campaign';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {enemyBodyTell,enemyGroundCue} from '../../src/game/vfx/enemyTellPresentation';
import type {CombatEvent} from '../../src/shared/types';

it('沃铎走进玩家所在的纵深再出近身连招，武器在前摇持续示警，仍可用瞬反打断',()=>{
  const definition=vaultBoss('vault-castellan',{hp:1,damage:1,speed:1});
  // Isolate the two melee openers so a valid charge or shockwave cannot
  // cover the lane-selection regression. The authored beats stay intact.
  const graph=definition.graph!;
  definition.graph={...graph,moves:graph.moves.filter(move=>move.id.endsWith('-cadence')||move.id.endsWith('-reprise'))};
  const campaign=Campaign.create('swordsman','standard',null);
  const fight=new CombatSystem({player:campaign.getLoadout(),width:1574,difficulty:'standard',
    seed:7,spawn:{x:470,y:474},
    enemies:[{id:'vault-7/chief',definition,x:510,y:400,pack:0,chief:true,authoredMoves:true}]});
  const input=new InputController(new EventTarget() as Window);
  const events:CombatEvent[]=[];
  const step=()=>{fight.update(1/60,input.sample());events.push(...fight.drainEvents());};
  const boss=fight.enemies[0],player=fight.player;
  let early=false,parry=false,aligned=false;
  try{
    expect(Math.abs(player.y-boss.y)).toBeGreaterThan(70);
    for(let i=0;i<720&&!events.some(e=>e.type==='parry');i++){
      const action=boss.action;
      if(!action&&boss.y>403&&boss.y<player.y-44)aligned=true;
      if(action?.phase==='startup'&&action.kind==='melee'){
        const zone=fight.snapshot.zones.find(z=>z.owner===boss.uid&&z.kind==='tell-melee');
        if(zone){
          expect(enemyGroundCue(zone,boss)).toBe('none');
          expect(enemyGroundCue(zone,boss,true)).toBe('outline');
        }
        const due=action.startup-action.elapsed;
        if(due>.20&&enemyBodyTell(boss,undefined)?.color===0xffdcab)early=true;
        if(due<.09&&!parry){
          input.setKey('ShiftLeft',true);input.setKey('ShiftLeft',false);parry=true;
        }
      }
      step();
    }
    expect(aligned).toBe(true);
    expect(early).toBe(true);
    expect(events.find(e=>e.type==='parry')).toMatchObject({targetId:boss.uid});
    const afterParry=events.length;
    for(let i=0;i<420&&!events.slice(afterParry).some(e=>e.actorId===boss.uid&&e.phase==='windup');i++)step();
    expect(events.slice(afterParry).some(e=>e.actorId===boss.uid&&e.phase==='windup')).toBe(true);
  }finally{fight.dispose();input.dispose();}
});

it('满载前排仍给两个招魂师轮流起手，各自召出的援兵真实入场',()=>{
  const routes:ReadonlyArray<readonly [VaultRole,number,number]>=[
    ['marauder',590,428],['marauder',560,460],['marauder',425,438],
    ['hound',440,415],['sentinel',470,480],['marauder',550,503],['hound',625,484],
    ['marksman',780,415],['summoner',760,456],['summoner',786,484],
  ];
  const campaign=Campaign.create('swordsman','standard',null);
  const player=campaign.getLoadout();
  player.stats.maxHp=4000; // Long enough to measure multiple real support cycles.
  const fight=new CombatSystem({player,width:1574,difficulty:'standard',seed:191,spawn:{x:510,y:445},
    enemies:routes.map(([role,x,y],i)=>({
      id:'vault-2/mob'+i,x,y,definition:vaultEnemy(role,{hp:1,damage:1,speed:1}),pack:0,authoredMoves:true,
    }))});
  const input=new InputController(new EventTarget() as Window);
  let overlap=false;
  const owners=new Set<string>(),children=new Set<string>();
  try{
    for(let i=0;i<2100;i++){
      fight.update(1/60,input.sample());
      const actions=fight.enemies.filter(e=>e.action?.phase==='startup'||e.action?.phase==='active');
      const invocations=actions.filter(e=>e.action?.kind==='summon');
      expect(invocations.length).toBeLessThanOrEqual(1);
      overlap||=invocations.length===1&&actions.length>=3;
      for(const event of fight.drainEvents())if(event.kind==='summon'&&event.phase==='arrive'){
        owners.add(event.actorId!);
        children.add(event.targetId!);
        expect(fight.enemies.some(foe=>foe.uid===event.targetId&&!foe.dead)).toBe(true);
      }
      expect(fight.enemies.filter(foe=>foe.statuses.temporary&&!foe.dead).length).toBeLessThanOrEqual(2);
    }
    expect(overlap).toBe(true);
    expect(owners.size).toBe(2);
    expect(children.size).toBeGreaterThanOrEqual(2);
  }finally{fight.dispose();input.dispose();}
});

it('多段觉醒击中已跪下的首领不刷新崩解，首领会在原窗口结束后重新起手',()=>{
  const definition={...vaultBoss('vault-castellan',{hp:4,damage:1,speed:1}),poise:38};
  const campaign=Campaign.create('swordsman','standard',null);
  expect(campaign.switchProfession('paladin')).toBe(true);
  const fight=new CombatSystem({player:campaign.getLoadout(),width:1574,difficulty:'standard',
    seed:7,spawn:{x:445,y:445},
    enemies:[{id:'vault-7/chief',definition,x:544,y:445,pack:0,chief:true,authoredMoves:true}]});
  const input=new InputController(new EventTarget() as Window);
  const boss=fight.enemies[0],events:CombatEvent[]=[];
  try{
    input.setKey('Space',true);input.setKey('Space',false);
    for(let i=0;i<360;i++){
      fight.update(1/60,input.sample());
      events.push(...fight.drainEvents());
    }
    const collapse=events.filter(e=>e.actorId===boss.uid&&e.kind==='boss-collapse');
    expect(collapse).toHaveLength(1);
    const [{time,duration}]=collapse;
    const midWindow=events.filter(e=>e.type==='hit'&&e.targetId===boss.uid&&e.time>time&&e.time<time+duration!);
    expect(midWindow.length).toBeGreaterThanOrEqual(2);
    const resume=events.find(e=>e.actorId===boss.uid&&e.phase==='windup'&&e.time>time);
    expect(resume).toBeDefined();
    expect(resume!.time-time).toBeGreaterThanOrEqual(duration!-1e-6);
    expect(resume!.time-time).toBeLessThanOrEqual(duration!+.3);
    expect(boss.poise).toBe(boss.maxPoise);
  }finally{fight.dispose();input.dispose();}
});
