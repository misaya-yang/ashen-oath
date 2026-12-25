import {realDoorReceipt} from '../v6/support/door-receipt';
import {expect,it} from 'vitest';
import {content,type BossDefinition} from '../../src/data/content';
import {pendingEdict} from '../../src/data/delveEdicts';
import {deployElitePatrols} from '../../src/data/elitePatrols';
import {vaultBoss,vaultEnemy,type VaultRole} from '../../src/data/vaultEnemies';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {restoreCampaign} from '../../src/save/migrate';
import {EMPTY_INPUT,type CombatEvent,type EnemySpawn,type InputFrame} from '../../src/shared/types';

const scale={hp:1,damage:1,speed:1};
const playerAt=(x:number,y:number)=>({
  player:Campaign.newGame('mage','standard',null).getLoadout(),spawn:{x,y},width:1500,
});
function chief(source:BossDefinition,move:string,x:number,y:number){
  // Isolate the graph lottery. Movement, startup, contact and recoil are real.
  const graph=source.graph!;
  const definition={...source,graph:{...graph,moves:graph.moves.filter(m=>m.id===move)}};
  return {id:'chief',pack:0,x,y,definition,chief:true};
}
function advance(sim:CombatSystem,ticks:number,input:(tick:number,events:CombatEvent[])=>Partial<InputFrame>=()=>({})){
  const events:CombatEvent[]=[];
  for(let i=0;i<ticks;i++){
    sim.update(1/60,{...EMPTY_INPUT,...input(i,events)});
    events.push(...sim.drainEvents());
  }
  return events;
}
it('a planted horizontal beam waits until the actual lane overlaps and can be side-stepped after the warning',()=>{
  for(const dodge of [false,true]){
    const sim=new CombatSystem({...playerAt(475,550),difficulty:'standard',seed:42,
      enemies:[chief(content.bosses.frostking,'frostking-2',915,338)]});
    try{
      const events=advance(sim,170,(_,all)=>({y:dodge&&all.some(e=>e.phase==='windup')?-1:0}));
      const tell=events.find(e=>e.phase==='windup')!,release=events.find(e=>e.phase==='strike')!;
      expect(tell.x).toBe(915);
      expect(tell.y).toBeGreaterThan(505);
      expect(release.time-tell.time).toBeGreaterThanOrEqual(.9-1e-6);
      expect(release.y).toBe(tell.y);
      expect(events.some(e=>e.type==='hit'&&e.targetId==='player')).toBe(!dodge);
    }finally{sim.dispose();}
  }
});
it('running straight into the projected slam takes damage, reversing at the same tell leaves the mark behind',()=>{
  const aim:number[]=[];
  for(const direction of [1,-1]){
    const sim=new CombatSystem({...playerAt(470,450),difficulty:'standard',seed:42,
      enemies:[chief(vaultBoss('vault-choirmaster',scale),'vault-choirmaster-signature',798,451)]});
    try{
      let atTell=0;
      const events=advance(sim,115,(_,all)=>{
        if(all.some(e=>e.phase==='windup')){atTell ||= sim.player.x;return {x:direction};}
        return {x:1};
      });
      const mark=events.find(e=>e.phase==='windup')!,strike=events.find(e=>e.phase==='strike')!;
      expect(mark.targetX!-atTell).toBeGreaterThan(85);
      expect(strike.targetX).toBe(mark.targetX);
      aim.push(strike.targetX!);
      expect(sim.player.hp<sim.player.maxHp).toBe(direction===1);
    }finally{sim.dispose();}
  }
  expect(aim[1]).toBe(aim[0]);
});
it('Herl can step between two marked axe swings but drops the queued attack after a clean escape',()=>{
  for(const escape of [false,true]){
    const sim=new CombatSystem({...playerAt(475,445),difficulty:'standard',seed:42,
      enemies:[chief(content.bosses.rootwarden,'chop_triple',597,448)]});
    try{
      const events=advance(sim,145,(i,all)=>{
        if(!all.some(e=>e.phase==='windup'))return {};
        return {x:escape?-1:0,y:i<36?1:0};
      });
      const tells=events.filter(e=>e.phase==='windup');
      expect(events.some(e=>e.type==='hit'&&e.moveId==='chop_triple')).toBe(false);
      if(escape){
        expect(tells).toHaveLength(1);
        expect(sim.player.hp).toBe(sim.player.maxHp);
      }else{
        const follow=tells[1];
        expect(follow.y!-tells[0].y!).toBeGreaterThan(18);
        expect(events.find(e=>e.type==='hit')).toMatchObject({targetId:'player',moveId:'chop_triple:return'});
      }
    }finally{sim.dispose();}
  }
});

function patrol(role:VaultRole,distance:number){
  const reserve:EnemySpawn={id:'wave-2/reserve0-0',x:450+distance,y:444,pack:0,wave:true,
    definition:{...vaultEnemy(role,scale),xp:0,reward:0}};
  deployElitePatrols([reserve],2,'challenge',1);
  return new CombatSystem({...playerAt(450,444),difficulty:'challenge',seed:7,waves:true,enemies:[reserve]});
}
it.each([
  ['marauder',281,'patrol-hook','patrol-sickle'],
  ['sentinel',173,'patrol-quake','patrol-shut'],
  ['hound',281,'patrol-bound','patrol-bite'],
  ['marksman',64,'patrol-flare','patrol-flight'],
  ['acolyte',281,'patrol-ray','patrol-fall'],
] as const)('%s patrol changes attacks as the engagement distance changes', (role,distance,first,second)=>{
  const sim=patrol(role,distance);
  try{
    const events=advance(sim,299);
    const contacts=events.filter(e=>e.type==='hit'&&e.targetId==='player'&&e.moveId?.startsWith('patrol-'));
    expect(contacts.slice(0,2).map(e=>e.moveId)).toEqual([first,second]);
    for(const hit of contacts){
      const tell=events.find(e=>e.phase==='windup'&&e.moveId===hit.moveId)!;
      expect(hit.time-tell.time).toBeGreaterThan(.39);
    }
  }finally{sim.dispose();}
});
it('the second hooked blade can really hit, with time for the victim to walk off its lane',()=>{
  for(const leave of [false,true]){
    const sim=patrol('marauder',64);
    try{
      const events=advance(sim,102,(_,all)=>({y:leave&&all.some(e=>e.type==='hit')?1:0}));
      const cuts=events.filter(e=>e.type==='hit'&&e.moveId==='patrol-sickle');
      expect(cuts).toHaveLength(leave?1:2);
      if(!leave)expect(cuts[1].time-cuts[0].time).toBeGreaterThan(.55);
    }finally{sim.dispose();}
  }
});
it('the defeated reserve stays dead across reload, pays no loot and cannot replace the next contract carrier',()=>{
  let c=Campaign.newGame('swordsman','challenge',null);
  expect(c.enterDelve('endless')).toBe(true);
  const clear=()=>c.recordKills(c.spawns().map(s=>({uid:s.id,definitionId:s.definition.id})));
  clear();expect(c.enterRoom('wave-2',realDoorReceipt(c))).toBe(true);
  const veteran=c.spawns().find(s=>s.definition.elite)!;
  expect(veteran.id).toContain('/reserve');
  const before=structuredClone(c.state.run!.earned);
  expect(c.recordKill(veteran.id,veteran.definition.id)).toBe(true);
  const survivors=c.spawns().map(s=>s.id);
  c=new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
  expect(c.spawns().map(s=>s.id)).toEqual(survivors);
  expect(c.spawns().some(s=>s.definition.elite)).toBe(false);
  expect(c.recordKill(veteran.id)).toBe(false);
  expect(c.state.run!.earned).toEqual(before);
  clear();expect(c.enterRoom('wave-3',realDoorReceipt(c))).toBe(true);
  const bearers=c.spawns().filter(s=>s.definition.elite);
  expect(bearers).toHaveLength(1);
  expect(c.recordKill(bearers[0].id)).toBe(true);
  expect(pendingEdict(c.state.run!)).toBe('strike');
});
