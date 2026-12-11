import {expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {Campaign} from '../../src/domain/Campaign';
import {applyGear,equipGear,inscribeGear,normalizeGear,salvageGear,unequipGear,type GearState} from '../../src/domain/gear';
import {currentLoadout,freshState} from '../../src/domain/progression';
import type {RelicOath} from '../../src/data/gearConfig';
import {PROFESSIONS} from '../../src/data/professions';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {SAVE_KEY,type SaveStorage} from '../../src/save/storage';
import {EMPTY_INPUT,type PlayerLoadout} from '../../src/shared/types';

const bag=(level=1):GearState=>({version:1,items:[
  {id:'first',slot:'weapon',rarity:'uncommon',level,roll:.57},
  {id:'other',slot:'boots',rarity:'rare',setId:'vigil',level:4,roll:.3},
  {id:'spare',slot:'weapon',rarity:'common',level:0,roll:.5}],
  equipped:{weapon:'first',boots:'other'},materials:{iron:20,dust:9,cores:1}});
const book=(kind:RelicOath|null,level=1)=>{
  const g=bag(level);return applyGear(currentLoadout(freshState()),kind?inscribeGear(g,'first',kind)!:g);
};
function battle(load:PlayerLoadout,{x=461,block=0,hp=2000,n=1}:{x?:number;block?:number;hp?:number;n?:number}={}){
  return new CombatSystem({player:load,width:1280,difficulty:'standard',spawn:{x:400,y:447},seed:41,
    enemies:Array.from({length:n},(_,i)=>({id:'foe'+i,x:x+i*4,y:447+i,pack:0,
      definition:{...content.enemies.ashbone,hp,poise:1e4,speed:0,block,moves:[]}}))});
}

it('allows exactly one removable inscription; valid dormant bindings survive reload, invalid ones never surface',()=>{
  const starter=bag(0),base=bag(1),original=structuredClone(base);
  expect(inscribeGear(starter,'first','weave')).toBeNull();
  expect(inscribeGear(base,'missing','siphon')).toBeNull();
  expect(inscribeGear(equipGear(base,'spare')!,'first','siphon')).toBeNull();
  const bound=inscribeGear(base,'first','siphon')!,moved=inscribeGear(bound,'other','weave')!;
  expect(inscribeGear(bound,'first','siphon')).toBeNull();
  expect(inscribeGear(moved,'first',null)).toBeNull();
  expect(inscribeGear(moved,'other',null)).toEqual(base);
  expect(base).toEqual(original);
  const dormant=unequipGear(bound,'weapon')!;
  expect(dormant.oath).toEqual(bound.oath);
  expect(normalizeGear(JSON.parse(JSON.stringify(dormant)))).toEqual(dormant);
  expect(equipGear(dormant,'first')).toEqual(bound);
  expect(salvageGear(dormant,'first')!.oath).toBeUndefined();
  expect(normalizeGear({...starter,oath:{id:'first',kind:'siphon'}})).toEqual(starter);
  for(const bad of [{id:'missing',kind:'siphon'},{id:'first',kind:'constructor'},['siphon'],1]){
    expect(normalizeGear({...base,oath:bad})).toEqual(base);
  }
});

it('applies a cost to the final equipped pool, scales only at +1/4/7 and preserves campaign/profession bonuses',()=>{
  for(const level of [1,3,4,6,7,10]){
    const pct=level>=7?9:level>=4?7:5,refund=level>=7?14:level>=4?11:8;
    for(const role of ['swordsman','mage',...Object.keys(PROFESSIONS)]){
      const st=freshState(role==='mage'?'mage':'swordsman');st.level=6;
      const c=new Campaign(st,null);
      if(role in PROFESSIONS)c.switchProfession(role as keyof typeof PROFESSIONS);
      st.inventory.traveler_ring=1;st.equipment.charm='traveler_ring';st.gear=bag(level);
      const original=currentLoadout(st);
      for(const kind of ['siphon','weave'] as const){
        const next=currentLoadout({...st,gear:inscribeGear(st.gear,'first',kind)!});
        expect(next.stats.attack).toBe(original.stats.attack);
        expect(next.stats.maxHp).toBe(kind==='siphon'?Math.floor(original.stats.maxHp*.88):original.stats.maxHp);
        expect(next.stats.maxStamina).toBe(kind==='weave'?Math.floor(original.stats.maxStamina*.85):original.stats.maxStamina);
        expect(next.passives.relicOathSiphon).toBe(kind==='siphon'?pct/100:undefined);
        expect(next.passives.relicOathWeave).toBe(kind==='weave'?refund:undefined);
      }
    }
  }
});

function swing({block=0,n=1,hp=2000,opening=10,far=false}:{block?:number;n?:number;hp?:number;opening?:number;far?:boolean}={}){
  const battleSim=battle(book('siphon'),{block,n,hp,x:far?1100:461});
  try{
    const cp=battleSim.checkpoint();cp.player.hp=opening;battleSim.restore(cp);
    battleSim.update(1/60,{...EMPTY_INPUT,light:true,lightPressed:true});
    for(let t=0;t<44;t++)battleSim.update(1/60,EMPTY_INPUT);
    const hit=battleSim.drainEvents().filter(e=>e.type==='hit'&&e.actorId==='player');
    return {hit,hp:battleSim.player.hp,max:battleSim.player.maxHp};
  }finally{battleSim.dispose();}
}

it('single primary swing heals only once across three real bodies, on actual HP lost, and never on guard/whiff/overheal',()=>{
  const clean=swing({n:3}),chip=swing({block:.9}),whiff=swing({far:true}),nearDeath=swing({hp:3}),max=book('siphon').stats.maxHp;
  expect(new Set(clean.hit.map(h=>h.targetId)).size).toBe(3);
  expect(clean.hp).toBeCloseTo(10+clean.hit[0].amount!*.05,8);
  expect(chip.hit.length).toBeGreaterThan(0);expect(chip.hit[0].data?.blocked).toBe(true);expect(chip.hp).toBe(10);
  expect(whiff.hit).toHaveLength(0);expect(whiff.hp).toBe(10);
  expect(nearDeath.hit[0].amount).toBe(3);expect(nearDeath.hp).toBeCloseTo(10.15,8);
  expect(swing({opening:max-.1}).hp).toBe(max);
});

it('burn ticks from an actual learned fireball cannot re-trigger its primary life return',()=>{
  const st=freshState('mage'),base=bag(1);
  st.gear=inscribeGear(base,'first','siphon')!;const load=currentLoadout(st);
  const g=battle(load,{x:548}),input=new InputController(new EventTarget() as Window);
  try{
    const cp=g.checkpoint();cp.player.hp=8;g.restore(cp);
    const fire=load.equipped.indexOf('cinder_bolt');expect(fire).toBeGreaterThanOrEqual(0);
    const key=['KeyU','KeyI','KeyO','KeyP'][fire];input.setKey(key,true);input.setKey(key,false);
    for(let i=0;i<190;i++)g.update(1/60,input.sample());
    const hits=g.drainEvents().filter(e=>e.type==='hit'&&e.actorId==='player'&&e.moveId==='cinder_bolt');
    expect(hits.some(e=>e.data?.secondary)).toBe(true);
    const direct=hits.find(e=>!e.data?.secondary);expect(direct).toBeDefined();
    expect(g.player.hp).toBeCloseTo(8+direct!.amount!*.05,8);
  }finally{input.dispose();g.dispose();}
});

function confirmThenCancel(weave:boolean,block=0){
  const load=book(weave?'weave':null),g=battle(load,{block});
  const input=new InputController(new EventTarget() as Window);
  try{
    const checkpoint=g.checkpoint();checkpoint.player.stamina=48;g.restore(checkpoint);
    const tap=(key:string)=>{input.setKey(key,true);input.setKey(key,false);};
    let hit=-1;
    for(let tick=0;tick<108;tick++){
      if(!tick)tap('KeyJ');if(hit>=0&&tick===hit+1)tap('KeyU');
      const before=g.player.stamina;
      g.update(1/60,input.sample());
      const events=g.drainEvents();
      if(events.some(e=>e.type==='hit'&&e.moveId==='ground_1'))hit=tick;
      if(events.some(e=>e.type==='action'&&e.moveId===load.equipped[0]&&e.phase==='start')){
        expect(events.some(e=>e.phase==='cancel'&&e.moveId==='ground_1')).toBe(true);
        return g.player.stamina-before;
      }
    }
    throw new Error('Normal-to-skill cancel never occurred');
  }finally{input.dispose();g.dispose();}
}

it('only an unblocked hit-confirm canceled by real inputs earns the weave refund',()=>{
  expect(confirmThenCancel(true)-confirmThenCancel(false)).toBeCloseTo(8,8);
  expect(confirmThenCancel(true,.9)-confirmThenCancel(false,.9)).toBeCloseTo(0,8);
});

it('enforces town-only inscriptions, preserves injured checkpoint HP and prevents free refills by changing oaths',()=>{
  const saved=new Map<string,string>(),storage:SaveStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>{saved.set(k,v);}};
  let c=Campaign.create('swordsman','standard',storage);
  c.state.gear=bag();c.save();
  expect(c.inscribeRelic('first','siphon')).toBe(true);
  expect(c.enterDelve('endless')).toBe(true);
  expect(c.inscribeRelic('first','weave')).toBe(false);expect(c.removeRelic('weapon')).toBe(false);
  const sim=battle(c.getLoadout());
  try{
    const cp=sim.checkpoint();cp.player.hp=1;cp.player.stamina=7;c.saveCheckpoint(cp);
    const recorded=saved.get(SAVE_KEY);
    c=Campaign.load(storage)!;
    expect(saved.get(SAVE_KEY)).toBe(recorded);
    expect(c.state.gear?.oath).toEqual({id:'first',kind:'siphon'});
    sim.restore(c.checkpoint()!);expect(sim.player.hp).toBe(1);expect(sim.player.stamina).toBe(7);
    expect(c.finishRun('retreat')).toBeTruthy();expect(c.returnTown()).toBe(true);
    expect(c.inscribeRelic('first','weave')).toBe(true);sim.applyLoadout(c.getLoadout());
    expect(sim.player.hp).toBe(1);expect(sim.player.stamina).toBe(7);
    expect(c.removeRelic('weapon')).toBe(true);sim.applyLoadout(c.getLoadout());
    expect(sim.player.hp).toBe(1);expect(sim.player.stamina).toBe(7);
    expect(c.getLoadout().passives.relicOathWeave).toBeUndefined();
  }finally{sim.dispose();}
});
