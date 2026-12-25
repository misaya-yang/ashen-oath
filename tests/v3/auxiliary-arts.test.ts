import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {professionLoadout} from '../../src/data/professions';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {CombatEvent,PlayerLoadout} from '../../src/shared/types';

function match(book:PlayerLoadout){
  const sim=new CombatSystem({player:book,width:1500,difficulty:'standard',spawn:{x:275,y:447},
    enemies:[{id:'target',definition:{...content.enemies.ashbone,hp:12000,poise:12000,speed:0,moves:[]},
      x:399,y:447,pack:0}]});
  const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
  const tick=(steps=1)=>{
    for(let i=0;i<steps;i++){
      sim.update(1/60,input.sample());
      events.push(...sim.drainEvents());
    }
  };
  const tap=(key:string)=>{input.setKey(key,true);input.setKey(key,false);tick();};
  const starts=()=>events.filter(e=>e.actorId==='player'&&e.type==='action'&&e.phase==='start').map(e=>e.moveId);
  return {sim,tick,tap,starts,dispose:()=>{input.dispose();sim.dispose();}};
}

it.each([
  ['paladin','swordsman','paladin_fall','paladin_cross','paladin_blessing'],
  ['assassin','swordsman','assassin_flurry','assassin_fan','assassin_cross'],
  ['guardian','swordsman','guardian_reflect','guardian_boomerang','guardian_drop'],
  ['priest','swordsman','priest_meteor','priest_rage','priest_spin'],
  ['elementalist','mage','elementalist_meteor','elementalist_lance','elementalist_blink'],
] as const)('%s directly casts the three non-equipped arts and pays their cooldown', (job,classId,...expected)=>{
  const campaign=Campaign.create(classId,'standard',null);
  const initial=professionLoadout(campaign.getLoadout(),job),run=match(initial);
  try{
    for(const [index,id] of expected.entries()){
      const cost=classId==='mage'?'mana':'stamina';
      const before=run.sim.snapshot.player[cost];
      run.tap('Digit'+(index+1));
      expect(run.sim.snapshot.player[cost]).toBeLessThan(before);
      expect(run.sim.snapshot.player.cooldowns[id]).toBeGreaterThanOrEqual(4.98);
      run.tick(100);
      run.tap('Digit'+(index+1));
      run.tick(10);
    }
    expect(run.starts()).toEqual(expected);
    expect(initial.equipped).toHaveLength(5);
  }finally{run.dispose();}
});

it.each([
  ['swordsman','aux_coal_hook','aux_heel_quake','aux_wandering_edges'],
  ['mage','aux_brazier_fan','aux_frost_shell','aux_frost_sink'],
] as const)('%s starts with different extra techniques alongside the 4+1 saved equipment', (classId,...expected)=>{
  const campaign=Campaign.create(classId,'standard',null),run=match(campaign.getLoadout());
  const saved=JSON.stringify(campaign.state);
  try{
    for(const index of expected.keys()){
      run.tap('Digit'+(index+1));run.tick(100);
    }
    expect(run.starts()).toEqual(expected);
    expect(run.sim.snapshot.player.hp).toBeGreaterThan(0);
    expect(JSON.stringify(campaign.state)).toBe(saved);
    expect(saved).not.toContain('aux_');
  }finally{run.dispose();}
});

it('replaces the short hook with the learned hook and avoids duplicate shortcuts on the main bar',()=>{
  const campaign=Campaign.create('swordsman','standard',null),run=match(campaign.getLoadout());
  try{
    expect(campaign.canLearn('ember_hook')).toBe(false);
    campaign.state.level=2;
    expect(campaign.learn('ember_hook')).toBe(true);
    expect(campaign.currentBook().equipped).not.toContain('ember_hook');
    run.sim.applyLoadout(campaign.getLoadout());
    run.tap('Digit1');run.tick(100);
    expect(run.starts()).toEqual(['ember_hook']);
    expect(campaign.equipSkill('ember_hook',0)).toBe(true);
    run.sim.applyLoadout(campaign.getLoadout());
    run.tap('Digit1');
    expect(run.starts()).toEqual(['ember_hook','cinder_slash']);
  }finally{run.dispose();}
});

it('casts a displaced profession art after equipping a different main slot',()=>{
  const campaign=Campaign.create('swordsman','standard',null);
  expect(campaign.switchProfession('paladin')).toBe(true);
  const run=match(campaign.getLoadout());
  try{
    expect(campaign.bindProfessionSkill('paladin_fall',0)).toBe(true);
    run.sim.applyLoadout(campaign.getLoadout());
    run.tap('Digit1');
    expect(run.starts()).toEqual(['paladin_rise']);
  }finally{run.dispose();}
});

it('preserves existing numeric remaps and routes touch triggers by their new slots',()=>{
  const localStorage={getItem:()=>JSON.stringify({light:'Digit1',slot0:'Digit2'})};
  const input=new InputController(Object.assign(new EventTarget(),{localStorage}) as unknown as Window);
  try{
    expect(input.keyboardFor('light')).toBe('Digit1');
    expect(input.keyboardFor('slot0')).toBe('Digit2');
    expect(input.keyboardFor('slot5')).toBe('Digit4');
    expect(input.keyboardFor('slot6')).toBe('Digit5');
    expect(input.keyboardFor('slot7')).toBe('Digit3');
    input.trigger('slot6');
    expect(input.sample().events).toEqual([{kind:'skill',x:0,y:0,slot:6}]);
    input.resetKeyboard();
    expect(input.keyboardFor('slot5')).toBe('Digit1');
  }finally{input.dispose();}
});

it('maps gamepad D-pad left and right and L3 to the same auxiliary slots',()=>{
  const buttons=Array.from({length:17},()=>({pressed:false,touched:false,value:0}));
  const pad={index:0,id:'Xbox',connected:true,mapping:'standard',axes:[0,0],buttons};
  const target=Object.assign(new EventTarget(),{navigator:{getGamepads:()=>[pad]}});
  const input=new InputController(target as unknown as Window);
  try{
    for(const [button,slot] of [[14,5],[15,6],[10,7]]){
      buttons[button].pressed=true;
      expect(input.sample().events?.map(e=>[e.kind,e.slot])).toEqual([['skill',slot]]);
      expect(input.sample().events).toBeUndefined();
      buttons[button].pressed=false;
      input.sample();
    }
  }finally{input.dispose();}
});
