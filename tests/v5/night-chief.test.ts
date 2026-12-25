import {expect,it} from 'vitest';
import {nightHunts,type NightHunt} from '../../src/data/nightHunts';
import {Campaign} from '../../src/domain/Campaign';
import {nightChief} from '../../src/game/ai/nightChief';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type ClassId,type CombatEvent,type Difficulty,type InputFrame,type ProfessionId} from '../../src/shared/types';

type Fighter=ClassId|ProfessionId;
const party:readonly Fighter[]=['swordsman','mage','paladin','assassin','guardian','priest','elementalist'];
function fight(site:NightHunt,difficulty:Difficulty,fighter:Fighter='swordsman'){
  const campaign=Campaign.newGame(fighter==='mage'?'mage':'swordsman',difficulty,null);
  if(fighter!=='mage'&&fighter!=='swordsman')expect(campaign.switchProfession(fighter)).toBe(true);
  const player=campaign.getLoadout();
  player.stats.maxHp=1600;
  const definition=nightChief(site,{difficulty,entryLevel:site.level,events:{}});
  return new CombatSystem({player,width:1650,difficulty,seed:7,spawn:{x:450,y:445},
    enemies:[{id:'chief',x:830,y:445,pack:0,chief:true,definition}]});
}

// React only to the published action clock, real enemies and painted signals.
// Stay on the unmodified input path for parry, jump, running and actual strikes.
function answer(sim:CombatSystem,rank:number,tick:number):InputFrame{
  const p=sim.player,boss=sim.enemies[0],a=boss.action,input={...EMPTY_INPUT};
  if(a?.kind!=='ritual')return input;
  const remaining=a.startup-a.elapsed;
  const toward=(x:number,y:number)=>{
    input.x=Math.abs(x-p.x)>5?Math.sign(x-p.x):0;
    input.y=Math.abs(y-p.y)>5?Math.sign(y-p.y):0;
  };
  const safe=sim.snapshot.zones.find(z=>z.kind==='ritual-safe'&&!z.active);
  if(safe)toward(safe.x,safe.y);
  if(rank===2)input.parry=remaining<.09&&remaining>=.09-1/60;
  if(rank===3){
    const lock=sim.enemies.find(v=>v.statuses.anchor&&!v.dead);
    if(lock){
      toward(lock.x-63,lock.y);
      if(Math.abs(lock.y-p.y)<7)input.light=input.lightPressed=tick%12===0;
    }
  }
  if(rank===4)input.jump=remaining<.28&&remaining>=.28-1/60;
  if(rank===6&&!safe)toward(587,445);
  if(rank===7){
    toward(boss.x-65,boss.y);
    if(remaining<-.09&&boss.x-p.x<94)input.light=input.lightPressed=tick%12===0;
  }
  return input;
}

it.each(nightHunts)('$captain closes from distance, damages an idle target and yields to its own counter',site=>{
  const first=fight(site,'standard');
  try{
    const actions:CombatEvent[]=[];
    for(let i=0;i<360;i++){
      first.update(1/60,EMPTY_INPUT);
      actions.push(...first.drainEvents().filter(e=>e.actorId==='chief'));
    }
    const firstCue=actions.find(e=>e.phase==='windup')!;
    const strike=actions.find(e=>e.phase==='strike')!;
    expect(strike.moveId).toBe(firstCue.moveId);
    expect(strike.time-firstCue.time).toBeGreaterThanOrEqual(firstCue.duration!-1e-6);
    expect(first.player.hp).toBeLessThan(first.player.maxHp);
  }finally{first.dispose();}
  for(const difficulty of ['standard','challenge'] as const){
    // The control stands still. A challenge counter must also work with
    // each hero's own guard window, walk speed and normal attack.
    const runs:readonly (Fighter|null)[]=difficulty==='standard'?[null,'swordsman']:[null,...party];
    for(const fighter of runs){
      const respond=fighter!==null;
      const sim=fight(site,difficulty,fighter??'swordsman'),events:CombatEvent[]=[];
      try{
        const boss=sim.enemies[0];
        // Start immediately below the threshold, with both bodies still on
        // their starting marks. The live phase transition must invoke the rite.
        boss.hp=Math.round(boss.maxHp*.52);
        for(let tick=0;tick<420;tick++){
          sim.update(1/60,respond?answer(sim,site.rank,tick):EMPTY_INPUT);
          events.push(...sim.drainEvents());
          if(boss.statuses.bossCollapse>0||sim.player.hp<sim.player.maxHp)break;
        }
        const tell=events.find(e=>e.phase==='windup'&&e.actorId==='chief')!;
        expect(events.some(e=>e.type==='phase'&&e.actorId==='chief')).toBe(true);
        expect(tell.kind).toBe('ritual');
        expect(events.some(e=>e.type==='zone'&&e.phase==='mark'&&e.moveId===tell.moveId)).toBe(true);
        expect(events.filter(e=>e.kind==='ritual-break'),site.captain+' / '+fighter).toHaveLength(respond?1:0);
        expect(sim.player.hp===sim.player.maxHp).toBe(respond);
        if(respond){
          expect(boss.statuses.bossCollapse).toBeGreaterThan(1);
          expect(sim.snapshot.zones.some(z=>z.sourceMove===tell.moveId)).toBe(false);
          expect(sim.enemies.some(e=>e.statuses.anchor&&!e.dead)).toBe(false);
          if(site.rank===2){
            expect(events.filter(e=>e.type==='sound'&&e.kind==='night-reflect')).toHaveLength(1);
            expect(events.filter(e=>e.type==='parry')).toHaveLength(1);
          }
          if(site.rank===3)expect(events.some(e=>e.type==='hit'&&e.targetId?.includes('-seal-'))).toBe(true);
          if(site.rank===7)expect(events.some(e=>e.type==='hit'&&e.targetId==='chief')).toBe(true);
        }
      }finally{sim.dispose();}
    }
  }
});
