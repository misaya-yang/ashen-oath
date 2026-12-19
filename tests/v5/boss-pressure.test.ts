import {expect,it} from 'vitest';
import {content,type BossDefinition} from '../../src/data/content';
import {VAULT_BOSSES,vaultBoss} from '../../src/data/vaultEnemies';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent,type Difficulty} from '../../src/shared/types';

const bosses=[...Object.values(content.bosses),...VAULT_BOSSES.map(id=>vaultBoss(id,{hp:1,damage:1,speed:1}))];
function trial(boss:BossDefinition,difficulty:Difficulty,x=1170){
  const player=Campaign.newGame('mage',difficulty,null).getLoadout();
  player.stats.maxHp=4100;
  return new CombatSystem({player,difficulty,width:1574,seed:7,spawn:{x:176,y:445},
    enemies:[{id:'chief',x,y:445,pack:0,chief:true,definition:boss}]});
}

for(const boss of bosses)it(boss.name+' closes against a retreating caster and commits a real attack',()=>{
  const sim=trial(boss,'challenge'),enemy=sim.enemies[0],events:CombatEvent[]=[];
  try{
    for(let i=0;i<1200;i++){
      sim.update(1/60,{...EMPTY_INPUT,x:Math.sign(sim.player.x-enemy.x),y:i%235<110?1:-1});
      events.push(...sim.drainEvents().filter(e=>e.actorId===enemy.uid&&e.type==='action'));
    }
    const first=events.find(e=>e.phase==='windup')!;
    const releases=events.filter(e=>e.phase==='strike');
    expect(first.time).toBeLessThan(2.9);
    expect(releases[0].moveId).toBe(first.moveId);
    expect(releases[0].time-first.time).toBeGreaterThanOrEqual(first.duration!-1e-6);
    expect(releases.length).toBeGreaterThanOrEqual(5);
  }finally{sim.dispose();}
});

it('a running player can reverse after the lit circle locks, even on challenge',()=>{
  const boss=vaultBoss('vault-choirmaster',{hp:1,damage:1,speed:1});
  // Isolate the real targeted slam. Random rushes have a different footprint.
  boss.graph={...boss.graph!,moves:boss.graph!.moves.filter(m=>m.id.endsWith('-signature'))};
  for(const difficulty of ['explore','challenge'] as const){
    const sim=trial(boss,difficulty,485);
    try{
      let tell:CombatEvent|undefined,strike:CombatEvent|undefined,lane=0;
      for(let i=0;i<115;i++){
        sim.update(1/60,{...EMPTY_INPUT,y:tell?-1:1});
        for(const event of sim.drainEvents()){
          if(event.actorId!=='chief')continue;
          if(event.phase==='windup'){
            tell=event;
            lane=sim.player.y;
          }
          if(event.phase==='strike')strike=event;
        }
      }
      if(difficulty==='challenge')expect(tell!.targetY).toBeGreaterThan(lane+20);
      else expect(tell!.targetY).toBeCloseTo(lane);
      expect(strike!.targetY).toBe(tell!.targetY);
      expect(sim.player.hp).toBe(sim.player.maxHp);
    }finally{sim.dispose();}
  }
});

it('staying in the Sunbeast pocket invites a three-beat challenge punish, all marked before contact',()=>{
  const sim=trial(content.bosses.sunbeast,'challenge',366),events:CombatEvent[]=[];
  try{
    for(let i=0;i<300;i++){
      sim.update(1/60,EMPTY_INPUT);
      events.push(...sim.drainEvents().filter(e=>e.actorId==='chief'));
    }
    const strikes=events.filter(e=>e.phase==='strike');
    expect(strikes.map(e=>e.moveId).slice(0,4)).toEqual([
      'sunbeast-advance','sunbeast-cadence','sunbeast-cadence:fold','sunbeast-cadence:finish',
    ]);
    for(const release of strikes.slice(1,4)){
      const cue=events.find(e=>e.phase==='windup'&&e.moveId===release.moveId)!;
      expect(release.time-cue.time).toBeGreaterThanOrEqual(cue.duration!-1e-6);
    }
  }finally{sim.dispose();}
});
