import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {chosenBoons,boonOffers,type VaultBoon} from '../../src/data/vaultBoons';
import {vaultStorage,type SaveStorage} from '../../src/save/storage';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import type {CombatEvent,ProfessionId} from '../../src/shared/types';

it('each room pays once per beat, offers one choice only when clear and preserves both journeys independently',()=>{
  const saved=new Map<string,string>();let writes=0;
  const store:SaveStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>{writes++;saved.set(k,v);}};
  const story=Campaign.create('swordsman','challenge',store);
  const original=JSON.stringify(story.state);
  const storage=vaultStorage(store);
  expect(Campaign.load(storage)).toBeNull();
  let c=Campaign.create('mage','standard',storage);
  expect(c.enterDelve('dungeon')).toBe(true);
  const picked:VaultBoon[]=[];
  for(let n=1;n<=6;n++){
    const room=c.currentRoom()!,run=c.state.run!;
    expect(c.chooseBoon(boonOffers(run)[0])).toBe(false);
    const group=c.spawns().map(s=>({uid:s.id,definitionId:s.definition.id}));
    if(group.length){
      const before=writes;
      expect(c.recordKills([...group,...group])).toBe(group.length);
      expect(writes-before).toBe(1);
      expect(c.recordKills(group)).toBe(0);
      expect(writes-before).toBe(1);
    }
    for(const obj of room.objects??[])expect(c.inspectObject(obj.id,obj)).toBe(true);
    if([1,3,5].includes(n)){
      const choices=boonOffers(run);
      expect(new Set(choices).size).toBe(3);
      expect(choices.some(id=>picked.includes(id))).toBe(false);
      expect(c.chooseBoon(choices[0])).toBe(true);
      expect(c.chooseBoon(choices[1])).toBe(false);
      picked.push(choices[0]);
    }else expect(boonOffers(run)).toEqual([]);
    expect(c.enterRoom(room.exits[0])).toBe(true);
    c=Campaign.load(storage)!;
    expect(chosenBoons(c.state.run)).toEqual(picked);
  }
  expect(c.currentRoom()?.chief).toBe(true);expect(picked).toHaveLength(3);
  expect(c.finishRun('retreat')?.reason).toBe('retreat');
  expect(c.retryRun()).toBe(true);expect(chosenBoons(c.state.run)).toEqual([]);
  expect(saved.get('ashen_oath_v2')).toBe(original);
  expect(Campaign.load(store)?.state.route).toBe('town');
});

function fight(boons:VaultBoon[],job:ProfessionId,positions:number[],attack=false,weak=false){
  const campaign=Campaign.create('swordsman','standard',null);
  campaign.switchProfession(job);
  const input=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
  const sim=new CombatSystem({player:campaign.getLoadout(),boons,width:1400,difficulty:'standard',
    spawn:{x:400,y:445},enemies:positions.map((x,i)=>({id:'opponent'+i,x,y:445,pack:0,
      definition:{...content.enemies.ashbone,hp:weak&&!i?1:3400,poise:1000,speed:0,
        moves:attack?[{...content.enemies.ashbone.moves[0],windup:.56}]:[]}}))});
  const step=(n=1)=>{for(let i=0;i<n;i++){
    sim.update(1/60,input.sample());events.push(...sim.drainEvents());
  }};
  const tap=(code:string)=>{input.setKey(code,true);input.setKey(code,false);step();};
  const bursts=(id:string)=>events.filter(e=>e.type==='zone'&&e.moveId==='boon-'+id);
  const contacts=(id:string)=>events.filter(e=>e.type==='hit'&&e.moveId==='boon-'+id);
  return {sim,events,step,tap,bursts,contacts,done:()=>{input.dispose();sim.dispose();}};
}

it('cold dodge erupts at takeoff, slows the enemy left behind and respects cooldown',()=>{
  const f=fight(['rime'],'guardian',[461,810]);
  try{
    f.tap('ShiftLeft');f.step(9);
    expect(f.sim.player.x).toBeGreaterThan(420);
    expect(f.bursts('rime').map(e=>[e.x,e.y])).toEqual([[400,445]]);
    expect(f.sim.enemies[0].statuses.slow).toBeGreaterThan(0);
    expect(f.sim.enemies[1].hp).toBe(3400);
    f.step(40);f.tap('ShiftLeft');f.step(10);
    expect(f.events.filter(e=>e.phase==='start'&&e.kind==='defense')).toHaveLength(2);
    expect(f.bursts('rime')).toHaveLength(1);
  }finally{f.done();}
});

it('skill pulls a neighboring enemy, a kill can explode once, and neither can chain itself',()=>{
  const f=fight(['tide','cinder'],'paladin',[459,606,940],false,true);
  try{
    f.tap('KeyU');f.step(35);
    expect(f.bursts('tide')).toHaveLength(1);expect(f.bursts('cinder')).toHaveLength(1);
    expect(f.sim.enemies[0].dead).toBe(true);
    expect(f.sim.enemies[1].x).toBeLessThan(560);
    expect(f.contacts('cinder').some(e=>e.targetId==='opponent1')).toBe(true);
    expect(f.sim.enemies[2].hp).toBe(3400);
    expect(f.contacts('tide').every(e=>e.data?.secondary)).toBe(true);
  }finally{f.done();}
});

it('six primary contacts call lightning, a committed heavy calls the meteor, passive hits do not trigger a second storm',()=>{
  const f=fight(['storm','star'],'elementalist',[500,510,520,530,540,550]);
  try{
    f.tap('KeyG');f.step(145);
    const hits=f.events.filter(e=>e.type==='hit'&&!e.data?.secondary);
    expect(hits.length).toBeGreaterThanOrEqual(6);
    expect(f.bursts('storm')).toHaveLength(1);
    expect(f.bursts('storm')[0].id).toBeGreaterThan(hits[5].id);
    expect(f.contacts('storm').length).toBeGreaterThan(1);
    expect(f.bursts('star')).toHaveLength(1);
    expect(f.contacts('star').some(e=>(e.amount??0)>0)).toBe(true);
  }finally{f.done();}
});

it('a missed guard gets no boon, a parry actually returns resources and launches the attacker',()=>{
  const f=fight(['ward'],'guardian',[467],true);
  try{
    for(let n=0;n<150;n++){
      const a=f.sim.enemies[0].action;
      if(a?.phase==='startup'&&a.startup-a.elapsed<.12)break;
      f.step();
    }
    expect(f.bursts('ward')).toHaveLength(0);f.tap('KeyK');
    for(let n=0;n<25&&!f.bursts('ward').length;n++)f.step();
    expect(f.events.filter(e=>e.type==='parry')).toHaveLength(1);
    expect(f.bursts('ward')).toHaveLength(1);expect(f.contacts('ward')).toHaveLength(1);
    expect(f.sim.enemies[0].vz).toBeGreaterThan(0);
    expect(f.sim.player.stamina).toBe(f.sim.player.maxStamina);
  }finally{f.done();}
});
