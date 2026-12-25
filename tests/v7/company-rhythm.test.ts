import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {vaultEnemy} from '../../src/data/vaultEnemies';
import {deployElitePatrols} from '../../src/data/elitePatrols';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent,type Difficulty,type EnemySpawn} from '../../src/shared/types';

const town=readFileSync(new URL('../../design/playtest/v6/M7/earned/astral-town.json',import.meta.url),'utf8');
function firstWave(yieldLane:boolean){
  const run=Campaign.load({getItem:()=>town,setItem:()=>undefined})!;
  expect(run.enterDelve('endless','standard')).toBe(true);
  const sim=new CombatSystem({player:run.getLoadout(),enemies:run.spawns(),seed:7,difficulty:'standard',
    width:run.currentRoom()!.width!,waves:true});
  const starts:CombatEvent[]=[],hits:CombatEvent[]=[];
  try{
    for(let tick=0;tick<900;tick++){
      sim.update(1/60,yieldLane?{...EMPTY_INPUT,y:Math.floor(tick/50)%2?1:-1}:EMPTY_INPUT);
      for(const e of sim.drainEvents()){
        if(e.phase==='windup'&&e.actorId!=='player')starts.push(e);
        if(e.type==='hit'&&e.targetId==='player')hits.push(e);
      }
    }
    return {starts,hits};
  }finally{sim.dispose();}
}

describe('A live company spends its existing attack slots across weapon roles',()=>{
  it('the front rank and backline both get a beat, idle play is punished and lane changes work',()=>{
    const idle=firstWave(false),moving=firstWave(true);
    const moves=idle.starts.map(e=>e.moveId);
    expect(moves).toEqual(expect.arrayContaining(['vault-hound-strike','vault-marauder-strike',
      'vault-marksman-strike','vault-acolyte-strike']));
    expect(moves.filter(m=>m==='vault-hound-strike').length).toBeLessThan(moves.length/2);
    expect(idle.hits.length).toBeGreaterThan(8);
    expect(moving.hits.length).toBeLessThan(idle.hits.length*.7);
    expect(idle.starts.slice(1).every((e,i)=>e.time-idle.starts[i].time>.29)).toBe(true);
  });

  it('a charging patrol turns back to bite, with a fresh warning and an unlocked dodge window between moves',()=>{
    const enemies:EnemySpawn[]=[{id:'vault-1/reserve0-0',pack:0,x:590,y:445,
      definition:{...vaultEnemy('hound',{speed:1,damage:1,hp:2}),xp:0,reward:0,individualFootwork:true}}];
    deployElitePatrols(enemies,42,'standard',1);
    const sim=new CombatSystem({player:Campaign.newGame('swordsman','standard',null).getLoadout(),
      enemies,difficulty:'standard',spawn:{x:328,y:445},width:1280,seed:7});
    try{
      const signals:CombatEvent[]=[];
      let step=false;
      for(let i=0;i<175;i++){
        sim.update(1/60,step?{...EMPTY_INPUT,y:1}:EMPTY_INPUT);
        for(const e of sim.drainEvents()){
          if(e.phase==='windup'){
            signals.push(e);
            if(e.moveId==='patrol-bite'){
              expect(sim.player.stagger).toBe(0);
              step=true;
            }
          }
          if(e.type==='hit'&&e.targetId==='player')signals.push(e);
        }
      }
      expect(signals.map(e=>[e.type,e.moveId])).toEqual([
        ['action','patrol-bound'],['hit','patrol-bound'],['action','patrol-bite'],
      ]);
    }finally{sim.dispose();}
  });
});

function guardPair(difficulty:Difficulty='standard',formation=true,guard:'sentinel'|'marauder'='marauder'){
  const enemies:EnemySpawn[]=(['acolyte',guard] as const).map((role,index)=>({
    id:index?'guard':'captain',x:index?405:525,y:index?426:445,pack:0,authoredMoves:true,
    definition:{...vaultEnemy(role,{speed:1,damage:1,hp:2},index?undefined:['snare_chain','echo']),
      individualFootwork:formation?true:undefined},
  }));
  const sim=new CombatSystem({player:Campaign.newGame('swordsman',difficulty,null).getLoadout(),
    enemies,difficulty,spawn:{x:328,y:445},width:1280,seed:7});
  const events:CombatEvent[]=[];
  function run(frames:number,strike=false){
    for(let frame=0;frame<frames;frame++){
      sim.update(1/60,strike&&frame===0?{...EMPTY_INPUT,light:true,lightPressed:true}:EMPTY_INPUT);
      events.push(...sim.drainEvents());
    }
  }
  const [chief,body]=sim.enemies;
  return {sim,chief,body,events,run};
}

describe('The linked escort protects one announced cast and creates a counter opening',()=>{
  it('a real light strike on the escort interrupts the untouched caster before release',()=>{
    const {sim,chief,body,events,run}=guardPair();
    try{
      run(20);
      expect(body.companyCue).toMatchObject({beat:'cover',owner:chief.uid});
      expect(chief.action?.phase).toBe('startup');
      expect(sim.snapshot.zones.some(z=>z.owner===chief.uid&&z.kind==='tell-slam')).toBe(true);
      run(15,true);
      expect(events.some(e=>e.type==='hit'&&e.targetId===body.uid)).toBe(true);
      expect(events.filter(e=>e.kind==='escort-break')).toHaveLength(1);
      expect(chief.hp).toBe(chief.maxHp);
      expect(chief.action).toBeNull();
      expect(chief.statuses.opening).toBeGreaterThan(.55);
      expect(body.companyCue).toBeUndefined();
      run(40);
      expect(sim.snapshot.zones.some(z=>z.owner===chief.uid)).toBe(false);
      expect(events.some(e=>e.type==='hit'&&e.actorId===chief.uid)).toBe(false);
    }finally{sim.dispose();}
  });
  it('a held shield resists the same tap, and the shot releases on the marked footprint',()=>{
    const {sim,chief,body,events,run}=guardPair('standard',true,'sentinel');
    try{
      run(20);
      expect(body.companyCue?.owner).toBe(chief.uid);
      run(60,true);
      expect(events.some(e=>e.type==='hit'&&e.targetId===body.uid&&e.data?.blocked)).toBe(true);
      expect(events.some(e=>e.kind==='escort-break')).toBe(false);
      expect(events.some(e=>e.type==='hit'&&e.actorId===chief.uid&&e.targetId==='player')).toBe(true);
      expect(body.companyCue).toBeUndefined();
    }finally{sim.dispose();}
  });
  it.each([['standard',false],['explore',true]] as const)('preserves independent attacks for %s with company=%s',(difficulty,formation)=>{
    const {sim,events,run}=guardPair(difficulty,formation);
    try{
      run(90);
      expect(events.some(e=>e.phase==='windup')).toBe(true);
      expect(events.some(e=>e.kind==='escort-link')).toBe(false);
    }finally{sim.dispose();}
  });
});
