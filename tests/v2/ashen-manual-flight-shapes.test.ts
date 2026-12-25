import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {it,expect,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {VisualReplayInput as InputController} from '../v6/support/visualReplay';
import {CombatEffects} from '../../src/game/vfx/CombatEffects';
import type {CombatEvent,ProjectileViewState} from '../../src/shared/types';

vi.mock('phaser',()=>({default:{BlendModes:{NORMAL:0,ADD:1},WEBGL:2}}));
vi.mock('../../src/game/animation/ActorView',()=>({actorHand:()=>null}));

// Record the actual renderer commands without starting WebGL. The vector
// points belong to the live simulation object, not a predicted aim line.
function painter(){
 const calls:[string,number[]][]=[];
 const g=new Proxy({},{get:(_,prop)=>(...args:number[])=>{calls.push([String(prop),args]);return g;}});
 const sprites:string[]=[];
 const im=new Proxy({},{get:(_,prop)=>()=>{sprites.push(String(prop));return im;}});
 const o=Object.assign(Object.create(CombatEffects.prototype),{ink:g,trail:g,shots:new Map(),image:()=>im});
 return (shot:ProjectileViewState|undefined,effects=false,reduced=true)=>{
  calls.length=0;sprites.length=0;
  const live=new Set();o.settings={effects,reducedFlash:reduced};if(shot)o.drawShot(shot,live,0);
  const pick=(op:string)=>calls.filter(r=>r[0]===op).map(r=>r[1]);
  return {vertices:calls.filter(r=>['moveTo','lineTo'].includes(r[0])).map(r=>r[1]),
   sprite:[...sprites],live:[...live],fill:pick('fillPath').length,outline:pick('closePath').length,circles:pick('fillCircle')};
 };
}
type Game='sword'|'mage';
const tables={
 sword:{file:'first-sword-kiln-rise-retreat.raw.json',pin:'eadbc9641aa9d4816de9c9f3e0d57d4a1e517e6f44db35042dcb3a43b08e2a9e',
  skill:'reed_wave',kind:'wave',target:'kiln/mob1',amount:35,shift:34,move:48,at:56,dir:'KeyW',step:'KeyS',cast:'KeyF'},
 mage:{file:'first-mage-path-explicit-aim.raw.json',pin:'ed10f9e19f1249448a6132857b24f91812f1466218b9132fc8440019501fa364',
  skill:'cinder_bolt',kind:'bolt',target:'path/mob1',amount:38,shift:30,move:48,at:78,dir:'KeyS',step:'KeyW',cast:'KeyQ'}
} as const;
function run(which:Game,arm:'explicit'|'assisted'|'horizontal'){
 const a=tables[which],raw=readFileSync(new URL('./fixtures/'+a.file,import.meta.url));
 expect(createHash('sha256').update(raw).digest('hex')).toBe(a.pin);
 const c=new Campaign(JSON.parse(raw.toString()),null);
 const sim=new CombatSystem({player:c.getLoadout(),width:c.currentRoom()?.width||1280,enemies:c.spawns(),spawn:{x:176,y:445},difficulty:c.state.difficulty,seed:c.state.runCounter+17});
 sim.restore(c.checkpoint()!);
 const input=new InputController(new EventTarget() as Window),log:CombatEvent[]=[],shotRows:{t:number;shot?:ProjectileViewState;events:CombatEvent[]}[]=[];
 try{
  input.setKey('KeyD',true);input.setKey(a.step,true);
  for(let t=0;t<a.at+75;t++){
   if(t===a.shift)input.setKey(a.step,false);
   if(t===a.move)input.setKey('KeyD',false);
   if(t===a.at){
    if(arm==='horizontal')input.setKey('KeyD',true);
    if(arm!=='assisted')input.setKey(a.dir,true);
    input.setKey(a.cast,true); input.setKey(a.cast,false);
    if(arm==='assisted')input.setKey(a.dir,true);
    input.setKey(a.dir,false);if(arm==='horizontal')input.setKey('KeyD',false);
   }
   sim.update(1/60,input.sample());const es=sim.drainEvents();log.push(...es);
   const p=sim.snapshot.projectiles.find(p=>p.team==='player'&&p.kind===a.kind);
   shotRows.push({t,shot:p&&{...p},events:es});
  }
 }finally{sim.dispose();input.dispose();}
 return{a,shotRows,log};
}

it.each(['sword','mage'] as const)('首章 %s 直放与带横向不会误画为手动斜射',(which)=>{
 const render=painter();
 for(const arm of ['assisted','horizontal'] as const){
  const {shotRows}=run(which,arm),p=shotRows.find(x=>x.shot)?.shot;
  expect(p).toBeDefined();expect(p?.manualLane).toBeUndefined();
  const low=render(p),all=render(p,true);
  if(which==='mage'){
   expect(p?.starterFire).toBe('cinder');
   expect([low.fill,low.outline,all.fill,all.outline]).toEqual([2,2,2,2]);
   expect(low.vertices).toHaveLength(17);expect(all.vertices.slice(0,17)).toEqual(low.vertices);
   expect(low.circles).toEqual([]);expect(all.sprite).toEqual([]);
   // Bolts without the explicit art identity keep the existing compatibility
   // path. Neither colour nor the existence of a target invents Cinder art.
   const fallback={...p!,starterFire:undefined};
   const c=render(fallback),f=render(fallback,true);
   expect(c.circles).toHaveLength(2);expect(c.vertices).toEqual([]);
   expect([c.fill,c.outline]).toEqual([0,0]);expect(f.sprite).toContain('setPosition');
  }else{
   expect(low.fill).toBe(0);expect(low.outline).toBe(0);expect(all.sprite).toContain('setPosition');
   expect(low.vertices).toHaveLength(12);expect(low.circles).toEqual([]);
  }
 }
});
