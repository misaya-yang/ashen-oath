import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {executionTarget} from '../../src/game/combat/execution';
import {enemyBodyTell,enemyGroundCue} from '../../src/game/vfx/enemyTellPresentation';
import type {CombatEvent,EnemyDefinition} from '../../src/shared/types';

function duel(kind:'grunt'|'elite'='grunt',danger=false,breakable=false){
  const base=content.enemies.ashbone, move={...base.moves[0],windup:.55,unparryable:danger?true as const:undefined};
  const definition:EnemyDefinition={...base,moves:breakable?[]:[move],tier:kind,elite:kind==='elite',
    hp:360,poise:breakable?1:300,speed:0};
  const game=new CombatSystem({player:Campaign.create('swordsman','standard',null).getLoadout(),width:1280,
    difficulty:'standard',spawn:{x:400,y:445},enemies:[{id:'foe',x:467,y:445,definition,pack:0}]});
  const input=new InputController(new EventTarget() as Window),foe=game.enemies[0];
  const events:CombatEvent[]=[];
  const run=(ticks=1)=>{for(let n=0;n<ticks;n++){game.update(1/60,input.sample());events.push(...game.drainEvents());}};
  const tap=(key:string)=>{input.setKey(key,true);input.setKey(key,false);};
  const windup=(left:number)=>{
    for(let i=0;i<120;i++){
      const attack=foe.action;
      if(attack?.phase==='startup'&&attack.startup-attack.elapsed<=left)return;
      run();
    }
    throw new Error('The hostile attack did not reach its windup beat');
  };
  return {game,foe,events,run,tap,windup,close:()=>{game.dispose();input.dispose();}};
}

it('a correctly timed public parry earns one brief counter, without an execution prompt or a slowed second phase',()=>{
  const d=duel();
  try{
    const hp=d.game.player.hp;
    d.windup(.11);
    d.tap('KeyK');
    for(let i=0;i<20&&!d.events.some(e=>e.type==='parry');i++)d.run();
    expect(d.game.player.hp).toBe(hp);
    expect(d.events.filter(e=>e.type==='parry')).toHaveLength(1);
    expect(executionTarget(d.game.player,d.game.enemies)).toBeUndefined();
    d.tap('KeyJ');d.run(25);
    const counter=d.events.find(e=>e.type==='hit'&&e.moveId==='riposte');
    expect(counter?.data?.feel).toBe('light');
    expect(counter?.amount).toBeGreaterThan(25);
    expect(d.events.some(e=>e.moveId==='boss_execute')).toBe(false);
  }finally{d.close();}
});

it('red dangerous preparation is a short body cue with an audio receipt, no default floor marker, and can be dodged but not parried',()=>{
  for(const defense of ['KeyK','ShiftLeft']){
    const d=duel('grunt',true);
    try{
      const hp=d.game.player.hp;
      d.windup(.151);
      const zone=d.game.snapshot.zones.find(z=>z.kind==='tell-melee')!;
      expect(enemyGroundCue(zone,d.foe)).toBe('none');
      expect(enemyGroundCue(zone,d.foe,true)).toBe('outline');
      expect(enemyBodyTell(d.foe,undefined)?.color).toBe(0xff4839);
      d.windup(.038);
      d.tap(defense);d.run(14);
      expect(d.events.some(e=>e.type==='sound'&&e.kind==='enemy-danger')).toBe(true);
      expect(d.events.some(e=>e.type==='parry')).toBe(false);
      if(defense==='ShiftLeft'){
        expect(d.game.player.hp).toBe(hp);
        expect(d.events.some(e=>e.phase==='evade')).toBe(true);
      }else expect(d.game.player.hp).toBeLessThan(hp);
    }finally{d.close();}
  }
});

it('a real empty poise bar allows near-range execution on an elite, while an ordinary stagger leaves J as an ordinary strike',()=>{
  for(const kind of ['grunt','elite'] as const){
    const d=duel(kind,false,true);
    try{
      d.tap('KeyJ');
      for(let i=0;i<35&&!d.events.some(e=>e.type==='hit');i++)d.run();
      expect(d.events.some(e=>e.type==='hit')).toBe(true);
      expect(executionTarget(d.game.player,d.game.enemies)?.uid).toBe(kind==='elite'?'foe':undefined);
      if(kind==='elite'){
        expect(d.foe.poise).toBe(0);
        expect(d.foe.pose).toBe('knockdown');
      }
      for(let n=0;n<52;n++){
        if(n%6===0)d.tap(kind==='elite'?'KeyE':'KeyJ');
        d.run();
      }
      const execution=d.events.find(e=>e.type==='hit'&&e.moveId==='boss_execute');
      if(kind==='elite')expect(execution?.data?.feel).toBe('break');
      else {
        expect(execution).toBeUndefined();
        expect(d.events.some(e=>e.moveId==='riposte')).toBe(false);
      }
    }finally{d.close();}
  }
});
