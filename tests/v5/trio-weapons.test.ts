import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {CombatEvent} from '../../src/shared/types';

function session(job:'assassin'|'priest'|'guardian',gap:number){
  const c=Campaign.create('swordsman','standard',null);
  c.switchProfession(job);
  const target={...content.enemies.ashbone,moves:[],speed:0,block:0,hp:30000,poise:30000};
  const sim=new CombatSystem({player:c.getLoadout(),seed:19,spawn:{x:460,y:445},width:1600,difficulty:'standard',
    enemies:[{id:'soldier',definition:target,x:460+gap,y:445,pack:0}]});
  const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
  const frames:{x:number;dir:number;gap:number;z:number;phase?:string;move?:string;time:number}[]=[];
  const tick=(ticks:number)=>{
    for(let n=0;n<ticks;n++){
      sim.update(1/60,input.sample());
      events.push(...sim.drainEvents());
      const {x,dir,action}=sim.player,e=sim.enemies[0];
      frames.push({x,dir,gap:e.x-x,z:e.z,phase:action?.phase,move:action?.id,time:sim.snapshot.time});
    }
  };
  function tap(key:string){input.setKey(key,true);tick(1);input.setKey(key,false);}
  return {sim,frames,events,tap,tick,input,close:()=>{input.dispose();sim.dispose();}};
}

it('the planted chain comes back for the enemy displaced by the first swing and still lifts him for the drop',()=>{
  const fight=session('priest',73);
  try{
    for(let i=0;i<4;i++){fight.tap('KeyJ');fight.tick(20);}
    expect(fight.frames.every(f=>f.x===460)).toBe(true);
    const hits=fight.events.filter(e=>e.type==='hit'&&e.actorId==='player');
    expect(hits.map(e=>e.moveId)).toEqual(['priest_normal_1','priest_normal_2','priest_normal_3','priest_normal_4']);
    expect(hits[1].targetX!-460).toBeGreaterThan(78);
    expect(hits[2].targetX!).toBeLessThan(hits[1].targetX!);
    expect(fight.frames.some(f=>f.z>0)).toBe(true);
  }finally{fight.close();}
});

it('second hammer cannot hook a target behind the priest or in the next lane',()=>{
  for(const [x,y] of [[398,445],[539,510],[617,445]]){
    const fight=session('priest',74);
    try{
      fight.tap('KeyJ');fight.tick(20);
      const foe=fight.sim.enemies[0];
      foe.x=x;foe.y=y;foe.vx=foe.vy=0;
      fight.tap('KeyJ');fight.tick(24);
      expect(fight.events.some(e=>e.moveId==='priest_normal_2'&&e.phase==='strike')).toBe(true);
      expect(fight.events.some(e=>e.moveId==='priest_normal_2'&&e.type==='hit')).toBe(false);
    }finally{fight.close();}
  }
});

it('pressing forward during a shield string holds the rim in front, even as the third hit lifts',()=>{
  const fight=session('guardian',69);
  try{
    fight.input.setKey('KeyD',true);
    for(let n=0;n<84;n++){
      if(n<62&&n%8===0)fight.tap('KeyJ');else fight.tick(1);
    }
    const hits=fight.events.filter(e=>e.type==='hit'&&!!e.shieldStroke);
    expect(hits.slice(0,4).map(e=>e.shieldStroke)).toEqual(['drive','brace','lift','drop']);
    const touching=fight.frames.filter(f=>f.phase==='active'&&f.move?.startsWith('guardian_normal_'));
    expect(touching.some(f=>f.z>0)).toBe(true);
    expect(Math.min(...touching.map(f=>f.gap))).toBeGreaterThan(48);
  }finally{fight.close();}
});

it('lotus closes the gap before its first cut and the body stays active through the last crossing hit',()=>{
  const fight=session('assassin',98);
  try{
    fight.tap('KeyO');fight.tick(90);
    const hits=fight.events.filter(e=>e.type==='hit'&&e.moveId==='assassin_lotus');
    expect(hits).toHaveLength(6);
    const approach=fight.frames.filter(f=>f.phase==='startup');
    expect(new Set(approach.map(f=>f.x)).size).toBeGreaterThan(3);
    expect(approach.at(-1)!.x).toBeGreaterThan(475);
    expect(Math.min(...approach.map(f=>f.gap))).toBeGreaterThan(46);
    const closing=fight.frames.find(f=>f.time>=hits[5].time);
    expect(closing).toMatchObject({phase:'active',move:'assassin_lotus'});
  }finally{fight.close();}
});

it('the opening hammer shock sends a close enemy away from the caster, not through his feet',()=>{
  const fight=session('priest',88);
  try{
    fight.tap('KeyU');fight.tick(43);
    const first=fight.events.find(e=>e.type==='hit'&&e.moveId==='priest_quake');
    expect(first?.dir).toBe(1);
    expect(fight.frames.at(-1)!.gap).toBeGreaterThan(50);
  }finally{fight.close();}
});

it('a rear strike keeps the blade facing the original enemy so neutral J can pick up the cut',()=>{
  const fight=session('assassin',155);
  try{
    fight.tap('KeyI');fight.tick(6);
    expect(fight.sim.player.x).toBeGreaterThan(fight.sim.enemies[0].x);
    expect(fight.sim.player.action?.dir).toBe(-1);
    fight.tick(10);fight.tap('KeyJ');fight.tick(28);
    const next=fight.events.find(e=>e.type==='hit'&&e.moveId==='assassin_normal_1');
    expect(next?.dir).toBe(-1);
  }finally{fight.close();}
});
