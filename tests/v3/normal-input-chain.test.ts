import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {professionLoadout,type ProfessionId} from '../../src/data/professions';
import {Campaign} from '../../src/domain/Campaign';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import type {ClassId,CombatEvent} from '../../src/shared/types';

type Job=ClassId|ProfessionId;
const cases:readonly {job:Job;chain:string[];magic?:true}[]=[
  {job:'swordsman',chain:['ground_1','ground_2','ground_3','ground_4','ground_5','ground_6']},
  {job:'mage',chain:['mage_spark','mage_twin','mage_orb'],magic:true},
  {job:'paladin',chain:['paladin_normal_1','paladin_normal_2','paladin_normal_3','paladin_normal_4','paladin_normal_5','paladin_normal_6']},
  {job:'assassin',chain:['assassin_normal_1','assassin_normal_2','assassin_normal_3','assassin_normal_4','assassin_normal_5']},
  {job:'guardian',chain:['guardian_normal_1','guardian_normal_2','guardian_normal_3','guardian_normal_4']},
  {job:'priest',chain:['priest_normal_1','priest_normal_2','priest_normal_3','priest_normal_4']},
  {job:'elementalist',chain:['elementalist_normal_1','elementalist_normal_2','elementalist_normal_3','elementalist_normal_4'],magic:true},
];

function session(job:Job,target=false){
  const classId=job==='mage'||job==='elementalist'?'mage':'swordsman';
  const base=Campaign.create(classId,'standard',null).getLoadout();
  const player=job==='swordsman'||job==='mage'?base:professionLoadout(base,job);
  const game=new CombatSystem({player,width:1600,difficulty:'standard',spawn:{x:400,y:447},
    enemies:target?[{id:'target',x:478,y:447,pack:0,definition:{...content.enemies.ashbone,speed:0,block:0,hp:10000,poise:10000,moves:[]}}]:[]});
  let frame=0;
  const window=new EventTarget() as Window;
  Object.defineProperty(window,'performance',{value:{now:()=>frame*1000/60}});
  const input=new InputController(window);
  const events:(CombatEvent&{frame:number})[]=[];
  const step=(frames=1)=>{
    for(let i=0;i<frames;i++,frame++){
      game.update(1/60,input.sample());
      for(const event of game.drainEvents())if(event.actorId==='player')events.push({...event,frame});
    }
  };
  const tap=(code:string)=>{input.setKey(code,true);input.setKey(code,false);};
  const starts=()=>events.filter(e=>e.type==='action'&&e.phase==='start');
  return {game,input,events,step,tap,starts,moves:()=>starts().map(e=>e.moveId),dispose:()=>{input.dispose();game.dispose();}};
}

it.each(cases)('$job walks and reverses through its chain, then restarts after a pause',({job,chain})=>{
  const run=session(job);
  try{
    run.input.setKey('KeyD',true);
    for(const [index] of [...chain,chain[0]].entries()){
      if(index){
        run.input.setKey(index%2?'KeyD':'KeyA',false);
        run.input.setKey(index%2?'KeyA':'KeyD',true);
      }
      run.tap('KeyJ');
      run.step(18);
    }
    expect(run.moves()).toEqual([...chain,chain[0]]);
    expect(run.starts().map(e=>e.dir)).toEqual([...chain,chain[0]].map((_,i)=>i%2?-1:1));
    const x=run.game.snapshot.player.x;
    run.step(50);
    expect(run.game.snapshot.player.x).not.toBe(x);
    run.tap('KeyJ');run.step();
    expect(run.game.snapshot.player.action).toMatchObject({id:chain[0],phase:'startup'});
  }finally{run.dispose();}
});

it.each(cases)('$job accepts rapid release edges through whiff recovery and completes its real strikes',({job,chain})=>{
  const run=session(job);
  try{
    run.tap('KeyJ');run.step(2);
    run.tap('KeyJ');run.step(15);
    expect(run.moves()).toEqual(chain.slice(0,2));
    expect(run.starts()[0].frame).toBe(0);
    expect(run.starts()[1].frame).toBeLessThanOrEqual(11);
    for(let i=0;i<12;i++){run.tap('KeyJ');run.step(6);}
    run.step(35);
    expect(run.moves().slice(0,chain.length+1)).toEqual([...chain,chain[0]]);
    expect(run.events.filter(e=>e.type==='action'&&e.phase==='strike').map(e=>e.moveId)).toEqual(run.moves());
  }finally{run.dispose();}
});

it.each(cases)('$job uses one sprint opener per run and follows with its own normals',({job,chain,magic})=>{
  const run=session(job);
  try{
    run.tap('KeyD');run.step(6);run.input.setKey('KeyD',true);
    const sprint=job==='swordsman'?'sword_lunge':job+'_run_1';
    const opening=magic?[]:[sprint];
    for(const _ of [...opening,...chain]){run.tap('KeyJ');run.step(18);}
    expect(run.moves()).toEqual([...opening,...chain]);
    run.input.setKey('KeyD',false);run.step(45);
    run.tap('KeyA');run.step(6);run.input.setKey('KeyA',true);
    run.tap('KeyJ');run.step(26);
    expect(run.starts().at(-1)).toMatchObject({moveId:magic?chain[0]:sprint,dir:-1});
  }finally{run.dispose();}
});

it.each(cases)('$job charges only a held light and resolves its release even if J is repressed in the same sample',({job,chain,magic})=>{
  const run=session(job);
  try{
    run.input.setKey('KeyJ',true);run.step(64);
    const original=job==='mage'||job==='swordsman';
    const charge=original?(magic?'mage_charge':'sword_charge'):job+'_gather';
    const release=job==='elementalist'?'elementalist_prism':original?(magic?'mage_prism':'sword_heavy'):job+'_short_charge';
    expect(run.moves()).toEqual([chain[0],charge]);
    run.input.setKey('KeyJ',false);run.input.setKey('KeyJ',true);run.step();
    expect(run.moves()).toEqual([chain[0],charge,release]);
    run.input.setKey('KeyJ',false);run.step(75);
    expect(run.moves()).toEqual([chain[0],charge,release]);
  }finally{run.dispose();}
});

it('a held follow-up takes over a released tap buffered in the same startup',()=>{
  const run=session('swordsman');
  try{
    run.tap('KeyJ');run.step(5);
    run.tap('KeyJ');run.step();
    run.input.setKey('KeyJ',true);run.step(50);
    expect(run.moves()).toEqual(['ground_1','ground_2','sword_charge']);
    run.input.setKey('KeyJ',false);run.step();
    expect(run.moves().at(-1)).toBe('sword_heavy');
  }finally{run.dispose();}
});

it('the buffer survives a real hitstop and an independent reverse opener still works',()=>{
  const run=session('swordsman',true);
  try{
    run.tap('KeyJ');run.step(5);
    expect(run.events).toContainEqual(expect.objectContaining({type:'hit',moveId:'ground_1'}));
    expect(run.game.snapshot.hitstop).toBeGreaterThan(0);
    run.tap('KeyJ');run.step();
    expect(run.moves()).toEqual(['ground_1']);
    run.step(25);
    expect(run.moves()).toEqual(['ground_1','ground_2']);
    run.step(45);
    run.input.setKey('KeyA',true);run.tap('KeyJ');run.step();
    expect(run.starts().at(-1)).toMatchObject({moveId:'sword_pivot',dir:-1});
  }finally{run.dispose();}
});


it('a held sprint takes precedence over a recent double-direction command without spending that skill',()=>{
  const run=session('paladin');
  try{
    run.tap('KeyD');run.step(3);
    run.tap('KeyD');run.step(3);
    run.input.setKey('KeyD',true);
    run.tap('KeyJ');run.step(28);
    expect(run.moves()).toEqual(['paladin_run_1']);
    expect(run.game.player.cooldowns.paladin_flame).toBeUndefined();
    expect(run.events.some(e=>e.kind==='manual-command')).toBe(false);
  }finally{run.dispose();}
});

it('releasing the directional chord still casts when ready and falls back to the normal when it is cooling down',()=>{
  const run=session('paladin');
  try{
    const cast=()=>{run.tap('KeyD');run.step(3);run.tap('KeyD');run.tap('KeyJ');run.step(35);};
    cast();
    expect(run.moves()).toEqual(['paladin_flame']);
    expect(run.events.some(e=>e.kind==='manual-command'&&e.moveId==='paladin_flame')).toBe(true);
    expect(run.game.player.cooldowns.paladin_flame).toBeGreaterThan(2);
    const cooldown=run.game.player.cooldowns.paladin_flame;
    cast();
    expect(run.moves()).toEqual(['paladin_flame','paladin_normal_1']);
    expect(run.game.player.cooldowns.paladin_flame).toBeLessThan(cooldown);
  }finally{run.dispose();}
});

it('keeps the sprint edge when the player releases direction before the next rendered input sample',()=>{
  const run=session('paladin');
  try{
    run.tap('KeyD');run.step(3);
    run.tap('KeyD');run.step(3);
    run.input.setKey('KeyD',true);
    run.tap('KeyJ');
    run.input.setKey('KeyD',false);
    run.step(26);
    expect(run.moves()).toEqual(['paladin_run_1']);
  }finally{run.dispose();}
});

it.each(['paladin','assassin','guardian','priest'] as const)('%s uses the real weapon for an airborne J',job=>{
  const run=session(job,true);
  try{
    run.tap('Space');run.step(1);
    expect(run.game.player.z).toBeGreaterThan(0);
    run.tap('KeyJ');run.step(25);
    expect(run.moves()).toContain(job+'_air_1');
    const strike=run.events.find(e=>e.moveId===job+'_air_1'&&e.phase==='strike');
    expect(strike).toMatchObject({actorClass:job,element:job==='guardian'||job==='priest'?'physical':'sword'});
    expect(strike?.z).toBeGreaterThan(0);
    expect(run.events.some(e=>e.moveId==='air_1')).toBe(false);
  }finally{run.dispose();}
});

it.each(['priest','guardian','swordsman'] as const)('%s keeps exactly one early J behind its physically committed final wind-up',job=>{
  const c=cases.find(x=>x.job===job)!;
  const run=session(job);
  try{
    for(let i=0;i<c.chain.length-1;i++){run.tap('KeyJ');run.step(18);}
    run.tap('KeyJ');run.step();
    expect(run.moves().at(-1)).toBe(c.chain.at(-1));
    run.tap('KeyJ');run.step(2);run.tap('KeyJ');run.step(35);
    expect(run.moves()).toEqual([...c.chain,c.chain[0]]);
    expect(run.events.filter(e=>e.phase==='strike').map(e=>e.moveId)).toEqual(run.moves());
    const heavy=run.events.find(e=>e.phase==='strike'&&e.moveId===c.chain.at(-1))!;
    expect(run.starts().at(-1)!.frame).toBeGreaterThan(heavy.frame);
  } finally{run.dispose();}
});

it.each(['mage','elementalist'] as const)('%s links a fresh J after its real projectile contact without cutting the release',job=>{
  const run=session(job,true),chain=cases.find(x=>x.job===job)!.chain;
  try{
    run.tap('KeyJ');run.step(2);
    run.tap('KeyJ');run.step(19);
    const hit=run.events.find(e=>e.type==='hit'&&e.moveId===chain[0])!;
    const release=run.events.find(e=>e.type==='projectile'&&e.phase==='release'&&e.moveId===chain[0])!;
    expect(release).toBeDefined();
    expect(hit).toBeDefined();
    expect(run.moves()).toEqual(chain.slice(0,2));
    expect(run.starts()[1].frame).toBeGreaterThan(release.frame);
    expect(run.events.filter(e=>e.type==='projectile'&&e.phase==='release'&&e.moveId===chain[0])).toHaveLength(1);
  }finally{run.dispose();}
});
