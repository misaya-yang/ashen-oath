import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {CombatEvent,ProfessionId} from '../../src/shared/types';

interface Setup {
  dx:number;dy?:number;depth?:number;lesson?:number;
  step?:(sim:CombatSystem,tick:number,input:InputController)=>void;
}

function cast(job:ProfessionId,key:string,{dx,dy=0,depth=0,lesson,step}:Setup){
  const c=Campaign.newGame(job==='elementalist'?'mage':'swordsman','standard',null);
  c.switchProfession(job);
  if(lesson){
    c.state.level=30;
    const id=job+'_lesson_'+lesson;
    expect(c.learnProfessionSkill(id)).toBe(true);
    expect(c.bindProfessionSkill(id,0)).toBe(true);
  }
  const sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',width:1574,seed:7,
    spawn:{x:400,y:445},enemies:[{id:'body',x:400+dx,y:445+dy,pack:0,authoredMoves:true,
      definition:{...content.enemies.ashbone,hp:9000,poise:5000,block:0,speed:0,moves:[]}}]});
  const input=new InputController(new EventTarget() as Window);
  const events:CombatEvent[]=[],frames:{x:number;z:number;echo?:number;hits:CombatEvent[];pulses:CombatEvent[]}[]=[];
  try{
    if(depth)input.setKey(depth>0?'KeyS':'KeyW',true);
    input.setKey(key,true);input.setKey(key,false);
    if(depth)input.setKey(depth>0?'KeyS':'KeyW',false);
    for(let i=0;i<155;i++){
      step?.(sim,i,input);
      sim.update(1/60,input.sample());
      const batch=sim.drainEvents();
      events.push(...batch);
      frames.push({x:sim.player.x,z:sim.player.z,echo:sim.snapshot.zones.find(z=>z.kind==='echo')?.x,
        hits:batch.filter(e=>e.type==='hit'&&e.targetId==='body'),
        pulses:batch.filter(e=>e.type==='zone'&&e.phase==='pulse')});
    }
    return {events,frames,hits:frames.flatMap(f=>f.hits)};
  }finally{sim.dispose();input.dispose();}
}

it.each([
  ['priest',undefined],['priest',21],['paladin',22],['assassin',32],['guardian',30]
] as const)('%s leap %s lands before the first strike and never slides after impact',(job,lesson)=>{
  const {frames,events}=cast(job,lesson?'KeyU':'Digit1',{dx:310,lesson});
  const impact=frames.findIndex(f=>f.hits.length>0);
  expect(impact).toBeGreaterThan(0);
  expect(Math.max(...frames.slice(0,impact).map(f=>f.z))).toBeGreaterThan(100);
  expect(frames[impact].x).toBeGreaterThan(610);
  expect(frames[impact].z).toBe(0);
  expect(events.filter(e=>e.actorId==='player'&&e.type==='land')).toHaveLength(1);
  expect(frames.at(-1)!.x).toBeCloseTo(frames[impact].x);
});

it('lets the Guardian plant a shield at a distance without launching the fighter',()=>{
  const {frames,hits}=cast('guardian','Digit3',{dx:310});
  expect(hits[0]?.moveId).toBe('guardian_drop');
  expect(frames.every(f=>f.z===0&&Math.abs(f.x-400)<1)).toBe(true);
});

it('a dodge cancels a body slam in flight and leaves an already-deployed shield intact',()=>{
  const evade={dx:310,step:(_sim:CombatSystem,tick:number,input:InputController)=>{
    if(tick===27){input.setKey('ShiftLeft',true);input.setKey('ShiftLeft',false);}
  }};
  const hammer=cast('priest','Digit1',evade),shield=cast('guardian','Digit3',evade);
  expect(hammer.frames[26].z).toBeGreaterThan(100);
  expect(hammer.hits).toHaveLength(0);
  expect(shield.frames.at(-1)!.x).toBeGreaterThan(520);
  expect(shield.hits[0]?.moveId).toBe('guardian_drop');
});

it('lands all three falling stars before the damage-over-time ticks',()=>{
  const {frames}=cast('elementalist','Digit1',{dx:310});
  const impacts=frames.filter(f=>f.pulses.some(e=>e.kind==='meteor'));
  expect(impacts).toHaveLength(3);
  for(const f of impacts)expect(f.hits.some(e=>e.moveId==='elementalist_meteor')).toBe(true);
});

it('crosses two distinct guard-piercing blades and keeps the learned needle a single stab',()=>{
  const {hits,events}=cast('assassin','Digit3',{dx:184});
  expect(hits.map(h=>h.moveId)).toEqual(['assassin_cross','assassin_cross']);
  expect(hits[0].time).toBeLessThan(hits[1].time);
  const blades=events.filter(e=>e.type==='projectile'&&e.moveId==='assassin_cross'&&e.phase==='release');
  expect(blades).toHaveLength(2);
  expect((blades[0].y!-blades[1].y!)*(blades[0].targetY!-blades[1].targetY!)).toBeLessThan(0);
  expect(cast('assassin','KeyU',{lesson:3,dx:65}).hits.map(e=>e.moveId)).toEqual(['assassin_lesson_3']);
});

it.each([-1,1])('locks the depth of the crossing cut on the pressed key edge (%s)',depth=>{
  const target={dx:195,dy:42*depth};
  expect(cast('assassin','Digit3',target).hits).toHaveLength(0);
  expect(cast('assassin','Digit3',{...target,depth}).hits).toHaveLength(2);
});

it.each([[undefined,390,4],[21,350,2],[21,479,2],[29,262,6]] as const)(
  'echo %s pursues during windup at %i, then connects %i times',(lesson,dx,count)=>{
    const {frames,hits}=cast('assassin',lesson?'KeyU':'KeyP',{dx,lesson});
    const first=frames.findIndex(f=>f.hits.length>0);
    const chase=frames.slice(0,first).flatMap(f=>f.echo===undefined?[]:[f.echo]);
    expect(chase.at(-1)!-chase[0]).toBeGreaterThan(50);
    expect(hits).toHaveLength(count);
    expect(frames[first].x).toBeCloseTo(400);
  });

it('does not teleport an echo to an enemy beyond acquisition range',()=>{
  expect(cast('assassin','KeyU',{dx:540,lesson:21}).hits).toHaveLength(0);
});

it('lets the cold spin finish its third beat without replacing the six-cut lotus',()=>{
  const cold=cast('assassin','KeyU',{dx:110,lesson:6}),lotus=cast('assassin','KeyO',{dx:110});
  expect(cold.hits).toHaveLength(3);
  expect(cold.hits.every(e=>e.element==='frost')).toBe(true);
  expect(lotus.hits).toHaveLength(6);
  expect(lotus.hits.at(-1)!.amount!).toBeGreaterThan(lotus.hits[0].amount!);
  expect(cast('priest','Digit3',{dx:100}).hits).toHaveLength(5);
});

it.each([65,170])('intercepts a fighter at %i before the fire pillar catches them',dx=>{
  const {hits,frames}=cast('paladin','KeyU',{dx,lesson:32});
  const first=frames.find(f=>f.hits.length)!;
  expect(first.x).toBeLessThan(400+dx);
  expect(hits.map(e=>e.moveId)).toEqual(['paladin_lesson_32','paladin_lesson_32']);
  expect(hits[1].time).toBeGreaterThan(hits[0].time);
  expect(frames.find(f=>f.pulses.some(e=>e.kind==='pillar'))!.hits).toContain(hits[1]);
});

it.each([['guardian',undefined],['paladin',30]] as const)(
  '%s ward requires one solid impact, never accumulated chip damage',(job,lesson)=>{
    function guard(impacts:number[]){
      const receipts:number[]=[];
      const {hits}=cast(job,lesson?'KeyU':'KeyI',{dx:92,lesson,step:(sim,tick)=>{
        const fraction=impacts[(tick-24)/20];
        if(!fraction)return;
        const p=sim.player,before=p.statuses.ward;
        sim.hit(p,{attacker:sim.enemies[0],move:'strike',amount:p.maxHp*fraction,element:'physical',dir:-1,poise:12});
        receipts.push((before-p.statuses.ward)/p.maxHp);
      }});
      return {hits,receipts};
    }
    const chip=guard([.05,.05,.05]);
    expect(Math.max(...chip.receipts)).toBeLessThan(.07);
    expect(chip.receipts.reduce((a,b)=>a+b)).toBeGreaterThan(.07);
    expect(chip.hits).toHaveLength(0);
    const strong=guard([.14,.14]);
    expect(strong.receipts[0]).toBeGreaterThan(.07);
    expect(strong.hits).toHaveLength(1);
  });
