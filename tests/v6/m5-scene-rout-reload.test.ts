import {afterEach,expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {SAVE_KEY} from '../../src/save/storage';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {Dungeon} from '../../src/game/scenes/Scenes';
import {runtime} from '../../src/game/Runtime';

// Stop only at the first world-paint call AFTER the real Dungeon has created
// its CombatSystem and restored the persistent checkpoint. No real browser,
// fake combat clock, replacement damage or hand-authored rout bit is involved.
const marker=vi.hoisted(()=>new Error('reached world painting after live combat restore'));
vi.mock('phaser',()=>({default:{Scene:class{},Renderer:{WebGL:{RenderNodes:{RenderNode:class{},BatchHandlerQuadSingle:class{}}}},Loader:{File:class{}},WEBGL:2,BlendModes:{NORMAL:0,ADD:1},TintModes:{MULTIPLY:0,FILL:1}}}));
vi.mock('../../src/game/animation',async(original)=>({...await original<typeof import('../../src/game/animation')>(),
 registerClips:()=>{},Backdrop:class{constructor(){throw marker;}}}));
vi.mock('../../src/game/scenes/pressureMarks',()=>({FieldMarks:class{}}));
vi.mock('../../src/game/vfx/CombatCues',()=>({CombatCues:class{}}));
afterEach(()=>{runtime.campaign=null;runtime.combat=null;vi.restoreAllMocks();});

it('Dungeon.create cold-loads the native spent officer and carries the remaining rout to the real reserves, not six seconds or zero',()=>{
 const m=new Map<string,string>(),store={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};
 const c=Campaign.newGame('swordsman','standard',store);expect(c.enterDungeon('frontier_night00','standard')).toBe(true);
 const sim=new CombatSystem({player:c.getLoadout(),seed:c.state.runCounter+17,difficulty:'standard',width:c.currentRoom()!.width??1280,
  waves:c.currentRoom()!.waves,...c.roomBattle()});
 const input=new InputController(new EventTarget() as Window),held=new Set<string>(),observed:string[]=[];let savedLeft=0,paid:unknown;
 try{
  for(let f=0;f<1600;f++){
   const p=sim.player,a=sim.enemies.find(e=>e.routRole==='core'&&!e.dead),keys=new Set<string>();
   if(a){const dx=a.x-p.x,dy=a.y-p.y;if(Math.abs(dx)>52||Math.abs(dx)>8&&Math.sign(dx)!==p.dir)keys.add(dx<0?'KeyA':'KeyD');
    if(Math.abs(dy)>7)keys.add(dy<0?'KeyW':'KeyS');if(Math.abs(dx)<108&&Math.abs(dy)<28&&f%18<3)keys.add('KeyJ');}
   for(const k of held)if(!keys.has(k)){input.setKey(k,false);held.delete(k);}for(const k of keys)if(!held.has(k)){input.setKey(k,true);held.add(k);}
   sim.update(1/60,input.sample());const ev=sim.drainEvents();runtime.campaign=c;runtime.combat=sim;runtime.handleCombat(ev,1/60,0);
   observed.push(...ev.filter(e=>e.kind==='formation-rout'&&e.phase==='break').map(e=>e.targetId!));
   const cp=sim.checkpoint();
   if(cp.rout&&cp.rout.remaining<5.20&&cp.rout.remaining>4.78){savedLeft=cp.rout.remaining;
    c.saveCheckpoint(cp);paid=structuredClone(c.state.run!.earned);break;}
  }
  expect(observed).toEqual(['post0/mob0']);expect(savedLeft).toBeGreaterThan(4.78);
  const raw=m.get(SAVE_KEY),again=Campaign.load(store)!;expect(raw).toBeTruthy();expect(again.spawns().some(q=>q.id===observed[0])).toBe(false);
  const spy=vi.spyOn(CombatSystem.prototype,'restore'),logged=vi.spyOn(console,'error').mockImplementation(()=>{});
  vi.spyOn(runtime,'transferFailure').mockImplementation(()=>{});
  runtime.campaign=again;
  const scene=Object.assign(new Dungeon(),{sys:{settings:{key:'Dungeon'}}});scene.create();
  expect(logged.mock.calls).toHaveLength(1);expect(logged.mock.calls[0][2]).toBe(marker);
  expect(spy).toHaveBeenCalledTimes(1);
  const restored=spy.mock.instances[0] as CombatSystem;
  try{expect(restored.checkpoint().rout?.source).toBe(observed[0]);expect(restored.checkpoint().rout?.remaining).toBeCloseTo(savedLeft,8);
   const reserve=restored.enemies.find(e=>e.routRole==='reserve'&&!e.dead)!;expect(reserve.statuses.routed).toBeCloseTo(savedLeft,8);
   expect(restored.drainEvents().some(e=>e.kind==='formation-rout')).toBe(false);
   expect(again.state.run!.earned).toEqual(paid);expect(m.get(SAVE_KEY)).toBe(raw);
  }finally{restored.dispose();}
 }finally{sim.dispose();input.dispose();}
});
