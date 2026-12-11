import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {professionLoadout, type ProfessionId} from '../../src/data/professions';
import {Campaign} from '../../src/domain/Campaign';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import type {CombatEvent} from '../../src/shared/types';

function play(profession:ProfessionId,targets:readonly (readonly [id:string,x:number,y:number])[]){
  const campaign=Campaign.create(profession==='elementalist'?'mage':'swordsman','standard',null);
  const sim=new CombatSystem({player:professionLoadout(campaign.getLoadout(),profession),width:1800,difficulty:'standard',
    spawn:{x:300,y:440},enemies:targets.map(([id,x,y],pack)=>({
      id,x,y,pack,definition:{...content.enemies.ashbone,hp:2000,poise:4000,moves:[],speed:0}
    }))});
  const events:CombatEvent[]=[];
  const input=new InputController(new EventTarget() as Window);
  function step(count:number){
    for(let i=0;i<count;i++){
      sim.update(1/60,input.sample());
      events.push(...sim.drainEvents());
    }
  }
  function tap(key:string){input.setKey(key,true);step(1);input.setKey(key,false);step(1);}
  return {sim,events,input,tap,step,cleanup:()=>{input.dispose();sim.dispose();}};
}

it('feeds a late, larger Paladin fire wake only from a real projectile contact',()=>{
  const run=play('paladin',[['first',555,440],['flank',567,510]]);
  try{
    run.tap('KeyI');run.step(75);
    const hit=run.events.find(e=>e.type==='hit'&&e.targetId==='first'&&e.moveId==='paladin_flame');
    const splash=run.events.find(e=>e.type==='hit'&&e.targetId==='flank'&&e.moveId==='paladin_flame');
    expect(hit).toBeDefined();
    expect(splash?.time).toBeGreaterThan(hit!.time+.13);
    expect(run.events.filter(e=>e.type==='zone'&&e.moveId==='paladin_flame'&&e.phase==='pulse'&&e.kind==='burst')).toHaveLength(1);
  }finally{run.cleanup();}
});

it('anchors the Assassin backstrike follow-up at the real contact so it clips an enemy on a second lane',()=>{
  const run=play('assassin',[['front',475,440],['adjacent',490,506]]);
  try{
    run.tap('KeyI');run.step(57);
    const opening=run.events.find(e=>e.type==='hit'&&e.moveId==='assassin_backstab'&&e.targetId==='front');
    const delayed=run.events.find(e=>e.type==='hit'&&e.moveId==='assassin_backstab'&&e.targetId==='adjacent');
    expect(delayed?.time).toBeGreaterThan(opening!.time+.13);
    expect(run.sim.player.statuses.stealth).toBeGreaterThan(1);
  }finally{run.cleanup();}
});

it('advances three Guardian fissures downrange and hits a target well past shield contact',()=>{
  const run=play('guardian',[['far',680,440]]);
  try{
    run.tap('KeyP');run.step(65);
    const pulses=run.events.filter(e=>e.type==='zone'&&e.moveId==='guardian_fault'&&e.phase==='pulse'&&e.kind==='rupture');
    expect(pulses.map(e=>e.x)).toEqual([414,528,642]);
    expect(run.events.some(e=>e.type==='hit'&&e.moveId==='guardian_fault'&&e.targetId==='far')).toBe(true);
  }finally{run.cleanup();}
});

it('continues beyond the Priest impact with two timed ground settlements',()=>{
  const run=play('priest',[['distant',655,440]]);
  try{
    run.tap('KeyU');run.step(85);
    const walls=run.events.filter(e=>e.type==='zone'&&e.moveId==='priest_quake'&&e.phase==='pulse');
    expect(walls.map(e=>e.x)).toEqual([530,638]);
    expect(walls[1].time-walls[0].time).toBeGreaterThan(.11);
    expect(run.events.some(e=>e.type==='hit'&&e.moveId==='priest_quake'&&e.targetId==='distant')).toBe(true);
  }finally{run.cleanup();}
});

it('draws separated enemies toward the Elementalist well before its single stronger collapse',()=>{
  const run=play('elementalist',[['primary',595,440],['far',743,478]]);
  try{
    const {sim}=run,foe=sim.enemies[1],oldDistance=foe.x-sim.enemies[0].x;
    run.tap('KeyP');run.step(90);
    const pulses=run.events.filter(e=>e.type==='zone'&&e.moveId==='elementalist_well'&&e.phase==='pulse');
    expect(pulses.map(e=>e.kind)).toEqual(['vortex','vortex','vortex','vortex','burst']);
    expect(foe.x-sim.enemies[0].x).toBeLessThan(oldDistance*.65);
    const damage=run.events.filter(e=>e.type==='hit'&&e.moveId==='elementalist_well'&&e.targetId==='far');
    expect(damage.length).toBeGreaterThan(2);
    expect(damage.at(-1)?.amount).toBeGreaterThan(damage[0].amount!);
  }finally{run.cleanup();}
});

it('the Priest hammer connects point blank and within the melee lane without reaching behind or off lane',()=>{
  const run=play('priest',[
    ['close',338,440],['within-lane',386,482],['off-lane',386,501],['behind',240,440],
  ]);
  try{
    run.tap('KeyJ');run.step(38);
    const hits=run.events.filter(e=>e.type==='hit'&&e.moveId==='priest_normal_1'&&e.actorId==='player');
    expect(hits.map(e=>e.targetId).sort()).toEqual(['close','within-lane']);
    expect(hits.every(e=>e.z!==undefined&&e.z>=0&&e.z<105)).toBe(true);
  }finally{run.cleanup();}
});
