import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import type {ClassId,CombatEvent,ProfessionId} from '../../src/shared/types';

type Tap=[at:number,key:string,direction?:string];
function play(job:ClassId|ProfessionId,dx:number,dy:number,taps:Tap[],options:{strike?:boolean;rebindFan?:boolean}={}){
  const c=Campaign.create(job==='mage'||job==='elementalist'?'mage':'swordsman','standard',null);
  if(job!=='swordsman'&&job!=='mage')c.switchProfession(job);
  if(options.rebindFan)expect(c.bindProfessionSkill('assassin_fan',1)).toBe(true);
  const sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',seed:21,width:1540,spawn:{x:500,y:445},
    enemies:[{id:'t',definition:{...content.enemies.ashbone,hp:7400,poise:3000,speed:0,block:0,moves:[]},
      pack:0,x:500+dx,y:445+dy,authoredMoves:true}]});
  const input=new InputController(new EventTarget() as Window),p=sim.player,t=sim.enemies[0];
  const events:CombatEvent[]=[],contacts:{move?:string;x:number;y:number;z:number}[]=[];
  const hit=(move:string)=>contacts.filter(e=>e.move===move);
  const link=(kind:string)=>events.find(e=>e.type==='action'&&e.phase==='class-link'&&e.kind===kind);
  const releases=(move:string)=>events.filter(e=>e.type==='projectile'&&e.phase==='release'&&e.moveId===move);
  const zones=new Map<number,{move:string;y:number;x:number;endY?:number}>();
  try{
    for(let tick=0;tick<210;tick++){
      for(const [at,key,direction] of taps){
        if(at!==tick)continue;
        if(direction)input.setKey(direction,true);
        input.setKey(key,true);input.setKey(key,false);
        if(direction)input.setKey(direction,false);
      }
      if(options.strike&&tick===14)sim.hit(p,{attacker:t,move:'strike',amount:31,poise:5,dir:-1,element:'physical'});
      sim.update(1/60,input.sample());
      const batch=sim.drainEvents();
      events.push(...batch);
      for(const e of batch){
        if(e.type==='hit'&&e.actorId===p.uid&&e.targetId===t.uid&&!e.data?.secondary)
          contacts.push({move:e.moveId,x:t.x,y:t.y,z:t.z});
      }
      for(const z of sim.snapshot.zones)if(z.sourceMove&&!zones.has(z.id)){
        zones.set(z.id,{move:z.sourceMove,x:z.x,y:z.y,endY:z.targetY});
      }
    }
    return {hit,link,releases,events,fields:(move:string)=>[...zones.values()].filter(z=>z.move===move),
      x:p.x,y:p.y};
  }finally{input.dispose();sim.dispose();}
}

it('the sword hook can relaunch into a real airborne close cut while a neutral quake preserves the ground route',()=>{
  const chain=play('swordsman',232,0,[[0,'Digit1'],[44,'Digit2','KeyD'],[70,'Digit3']]);
  const plain=play('swordsman',232,0,[[0,'Digit1'],[44,'Digit2'],[70,'Digit3']]);
  expect(chain.link('hook-lift')?.targetId).toBe('t');
  expect(chain.hit('aux_wandering_edges')[0].z).toBeGreaterThan(20);
  expect(plain.hit('aux_wandering_edges')[0].z).toBe(0);
  expect(chain.hit('aux_heel_quake')).toHaveLength(1);
  expect(plain.link('hook-lift')).toBeUndefined();
});

it('a cast made before hook contact cannot claim a later catch',()=>{
  const run=play('swordsman',451,0,[[0,'Digit1'],[12,'Digit2','KeyD']]);
  expect(run.hit('aux_coal_hook')).toHaveLength(1);
  expect(run.link('hook-lift')).toBeUndefined();
});

it('the frost shell can focus five ordinary fan projectiles and lead an ice well',()=>{
  const narrow=play('mage',284,0,[[0,'Digit2'],[30,'Digit1','KeyD'],[72,'Digit3','KeyD']]);
  const wide=play('mage',284,0,[[0,'Digit2'],[30,'Digit1']]);
  for(const cast of [narrow,wide])expect(cast.releases('aux_brazier_fan')).toHaveLength(5);
  expect(narrow.link('frost-fan')).toBeDefined();
  expect(wide.link('frost-fan')).toBeUndefined();
  expect(narrow.hit('aux_brazier_fan')).toHaveLength(5);
  expect(wide.hit('aux_brazier_fan').length).toBeLessThan(5);
  expect(narrow.link('well-lead')?.targetId).toBe('t');
  expect(narrow.hit('aux_frost_sink').length).toBeGreaterThan(0);
});

it('an oath flag and a landed plunge steer the existing two blades onto an off-lane target',()=>{
  const guided=play('paladin',86,-48,[[0,'Digit3'],[35,'Digit1'],[84,'Digit2','KeyD']]);
  const plain=play('paladin',86,-48,[[35,'Digit1'],[84,'Digit2','KeyD']]);
  const [a,b]=plain.fields('paladin_cross');
  expect((a.y-b.y)*(a.endY!-b.endY!)).toBeLessThan(0);
  expect(plain.link('cross-brand')).toBeUndefined();
  expect(guided.link('cross-brand')?.targetId).toBe('t');
  expect(guided.hit('paladin_cross')).toHaveLength(2);
  expect(plain.hit('paladin_cross')).toHaveLength(1);
});

it('a true crossing turns a neutral fan back but respects a deliberate aim or an expired receipt',()=>{
  const turn=play('assassin',112,7,[[0,'Digit1'],[43,'Digit2']]);
  const onward=play('assassin',112,7,[[0,'Digit1'],[43,'Digit2','KeyD']]);
  const sidestep=play('assassin',112,7,[[0,'Digit1'],[43,'Digit2','KeyW']]);
  const late=play('assassin',112,7,[[0,'Digit1'],[156,'Digit2']]);
  expect(turn.link('turn-fan')?.dir).toBe(-1);
  expect(turn.hit('assassin_fan').length).toBeGreaterThan(0);
  for(const cast of [onward,sidestep,late]){
    expect(cast.releases('assassin_fan')[0].dir).toBe(1);
    expect(cast.hit('assassin_fan')).toHaveLength(0);
    expect(cast.link('turn-fan')).toBeUndefined();
  }
});

it('the return shot follows a rebound fan from the number row to a main key',()=>{
  const run=play('assassin',112,7,[[0,'Digit2'],[43,'KeyI']],{rebindFan:true});
  expect(run.hit('assassin_flurry').length).toBeGreaterThan(0);
  expect(run.releases('assassin_fan')).toHaveLength(5);
  expect(run.link('turn-fan')?.dir).toBe(-1);
});

it('the shield counter directs the disc outside its neutral aim lane and records the actual impact for the seal',()=>{
  const taps:Tap[]=[[0,'Digit1'],[36,'Digit2','KeyD'],[84,'Digit3','KeyD']];
  const caught=play('guardian',168,89,taps,{strike:true}),empty=play('guardian',168,89,[[36,'Digit2','KeyD'],[84,'Digit3','KeyD']]);
  expect(caught.link('counter-disc')?.targetId).toBe('t');
  expect(caught.hit('guardian_boomerang')).toHaveLength(2);
  expect(caught.hit('guardian_drop')).toHaveLength(1);
  expect(caught.fields('guardian_drop')[0].y).toBeCloseTo(caught.hit('guardian_boomerang')[0].y);
  expect(caught.link('shield-mark')).toBeDefined();
  expect(empty.hit('guardian_boomerang')).toHaveLength(0);
  expect(empty.link('counter-disc')).toBeUndefined();
  expect(empty.link('shield-mark')).toBeUndefined();
});

it('a paid fury pulls the edge of the pack into the existing five hammer beats',()=>{
  const fury=play('priest',102,-74,[[0,'Digit2'],[37,'Digit3']]),plain=play('priest',102,-74,[[37,'Digit3']]);
  const beats=fury.hit('priest_spin'),regular=plain.hit('priest_spin');
  expect(fury.link('fury-wheel')).toBeDefined();
  expect(plain.link('fury-wheel')).toBeUndefined();
  expect(beats).toHaveLength(5);expect(regular).toHaveLength(5);
  expect(beats[4].y-regular[4].y).toBeGreaterThan(25);
});

it('the frost lance gives a diagonal approach for a lightning reaction without changing a neutral blink',()=>{
  const arc=play('elementalist',215,65,[[0,'Digit2'],[41,'Digit3','KeyD']]);
  const straight=play('elementalist',215,65,[[0,'Digit2'],[41,'Digit3']]);
  expect(arc.link('frost-arc')?.targetId).toBe('t');
  expect(arc.y-straight.y).toBeGreaterThan(38);
  expect(arc.x).toBeLessThan(straight.x);
  expect(arc.hit('elementalist_blink')).toHaveLength(1);
  expect(arc.events.some(e=>e.kind==='shatter'&&e.phase==='burst')).toBe(true);
});
