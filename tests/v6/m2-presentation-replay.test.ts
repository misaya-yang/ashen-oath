import type Phaser from 'phaser';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {describe,expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {SAVE_KEY} from '../../src/save/storage';
import {InputController} from '../../src/game/combat/bindings';
import {chosenBoons} from '../../src/data/vaultBoons';
import {forecasts} from '../../src/game/vfx/warningForecast';
import {contains} from '../../src/game/vfx/forecastFootprint';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {ActorView} from '../../src/game/animation/ActorView';
import {CombatEffects} from '../../src/game/vfx/CombatEffects';
import type {CombatEvent,VisualSettings} from '../../src/shared/types';

vi.mock('phaser',()=>({default:{TintModes:{MULTIPLY:0,FILL:1},BlendModes:{NORMAL:0,ADD:1},WEBGL:2,Renderer:{WebGL:{RenderNodes:{BatchHandlerQuadSingle:class{},RenderNode:class{}}}}}}));

const raw=readFileSync(new URL('../v2/fixtures/vestry-first-mage-double-cut.raw.json',import.meta.url),'utf8');
const modes={full:{effects:true,reducedFlash:false,reducedShake:false,damageNumbers:true,muted:true},
 quiet:{effects:false,reducedFlash:true,reducedShake:true,damageNumbers:true,muted:true},
 hidden:{effects:false,reducedFlash:true,reducedShake:true,damageNumbers:false,muted:true}} satisfies Record<string,VisualSettings>;
type Mode=keyof typeof modes|'none';
type Arm='stand'|'guard';
type ObjectRecord={depth:number;name:string;visible:boolean;draws:number;text:string;dead:boolean};

/** Record draw submissions only. The renderer, attack, collision, normal input, and
 * both old-save reads use production code. This does not simulate WebGL or prove pixel contrast. */
function recorder(){
 const objects:ObjectRecord[]=[];
 const node=(x=0,y=0,tex='',id:string|number=0,brush=false)=>{
  const r={depth:0,name:'',visible:true,draws:0,text:'',dead:false,x,y,scaleX:1,scaleY:1,rotation:0,
    originX:.5,originY:.5,alpha:1,flipX:false,texture:{key:tex},frame:{name:id,sourceIndex:0},
    commandBuffer:brush?[] as number[]:undefined};
  objects.push(r);
  const p=new Proxy(r,{get(o,key){
   if(key in o)return Reflect.get(o,key);
   if(['width','height','style'].includes(String(key)))return undefined;
   return(...args:unknown[])=>{
    if(key==='clear'){o.draws=0;if(o.commandBuffer)o.commandBuffer.length=0;}
    if(key==='setTexture'){o.texture.key=String(args[0]);o.frame.name=String(args[1]??0);}
    if(key==='setFrame')o.frame.name=String(args[0]);
    if(key==='setPosition'){o.x=Number(args[0]);o.y=Number(args[1]);}
    if(key==='setOrigin'){o.originX=Number(args[0]);o.originY=Number(args[1]??args[0]);}
    if(key==='setScale'){o.scaleX=Number(args[0]);o.scaleY=Number(args[1]??args[0]);}
    if(key==='setRotation')o.rotation=Number(args[0]);
    if(key==='setAlpha')o.alpha=Number(args[0]);
    if(key==='setFlipX')o.flipX=!!args[0];
    if(key==='setName')o.name=String(args[0]);
    if(key==='setDepth')o.depth=Number(args[0]);
    if(key==='setText')o.text=String(args[0]);
    if(key==='setVisible')o.visible=!!args[0];
    if(key==='destroy'){o.dead=true;o.visible=false;}
    if(/^(?:stroke|fill)(?:Path|Triangle|Circle|Ellipse|Points|Rect)$|^lineBetween$/.test(String(key))){o.draws++;o.commandBuffer?.push(1);}
    return p;
   };
  }});
  return p;
 };
 const scene={add:{graphics:()=>node(0,0,'',0,true),text:()=>node(),image:node,sprite:node,
  ellipse:()=>node(),rectangle:()=>node(),particles:()=>node()},textures:{exists:()=>false},
  registry:new Map([['ash:inCombat',true]]),game:{renderer:null},sys:{settings:{key:'Dungeon'},updateList:{remove(){}},game:{renderer:{type:1}}},
  cameras:{main:{worldView:{left:0,right:1280,top:0,bottom:720},zoom:1}}} as unknown as Phaser.Scene;
 return {objects,scene};
}
function play(arm:Arm,mode:Mode){
 const map=new Map([[SAVE_KEY,raw]]),writes:string[]=[];
 const store={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);writes.push(k);}};
 const c=Campaign.load(store)!;expect(c.currentRoom()?.key).toBe('vestry');expect(writes).toHaveLength(0);
 const sim=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()?.width||1280,
   difficulty:c.state.difficulty,seed:c.state.runCounter+17,spawn:{x:176,y:445}});
 sim.restore(c.checkpoint()!);
 const io=new InputController(new EventTarget() as Window),{scene,objects}=recorder();
 const fx=mode==='none'?undefined:new CombatEffects(scene,modes[mode]),events:(CombatEvent&{tick:number})[]=[];
 const views=new Map<string,ActorView>();
 const labels:{t:number;text:string}[]=[],warnFrames:number[]=[],poses:(string|number|boolean)[][]=[];
 const edges:Record<number,[string,boolean][]>={0:[['KeyD',true]],41:[['KeyD',false]]};
 if(arm==='guard')Object.assign(edges,{52:[['KeyW',true]],63:[['KeyW',false]],104:[['KeyS',true]],108:[['KeyS',false]],109:[['KeyK',true]],110:[['KeyK',false]],116:[['KeyJ',true]],117:[['KeyJ',false]]});
 try{
  for(let t=0;t<=152;t++){
   for(const [key,down] of edges[t]||[])io.setKey(key,down);
   sim.update(1/60,io.sample());
   const frame=sim.snapshot,batch=sim.drainEvents();
   const frozen=structuredClone(batch);
   if(fx){
    let covered=false,deep=false;
    for(const a of [frame.player,...frame.enemies]){
     const v=views.get(a.uid)??new ActorView(scene,a);views.set(a.uid,v);
     v.sync(a,1/60,frame.player,0,undefined,batch);
     if(a!==frame.player){covered ||= v.obscuresHero;deep ||= v.deeplyObscuresHero;}
    }
    views.get(frame.player.uid)?.revealHero(covered,deep);
    fx.consume(batch);fx.sync(frame,1/60);
   }
   expect(batch).toEqual(frozen);
   events.push(...batch.map(e=>({...e,tick:t})));
   poses.push([sim.player.x,sim.player.y,sim.player.z,sim.player.hp,sim.player.stamina,
     ...sim.enemies.flatMap(e=>[e.uid,e.x,e.y,e.hp,e.phase,e.dead]),
     ...frame.zones.flatMap(z=>[z.id,z.x,z.y,z.width,z.depth,z.active])]);
   if(objects.some(o=>o.name==='combat:ground-forecast'&&o.depth===4210&&o.visible&&o.draws&&!o.dead))warnFrames.push(t);
   for(const o of objects)if(o.name==='impact:damage-number'&&o.visible&&o.text&&!o.dead)labels.push({t,text:o.text});
  }
  const checkpoint=sim.checkpoint();
  expect(map.get(SAVE_KEY)).toBe(raw);expect(writes).toHaveLength(0);
  expect(c.saveCheckpoint(checkpoint)).toBe(true);
  expect(writes).toEqual([SAVE_KEY]);const durable=map.get(SAVE_KEY)!;
  expect(Campaign.load(store)!.checkpoint()).toEqual(checkpoint);
  expect(writes).toHaveLength(1);
  return {checkpoint,durable,events,poses,labels,warnFrames};
 }finally{io.dispose();sim.dispose();fx?.destroy();for(const v of views.values())v.destroy();}
}
describe('V6-M2 · presentation is not authority: old room, real draws, real keys',()=>{
 it.each(['stand','guard'] as const)('%s: full / quiet / hidden gives identical body solves, hit decisions and reloadable campaign bytes',arm=>{
  expect(createHash('sha256').update(raw).digest('hex')).toBe('69860e114198663d80272bd33065ee17b2d23a2d29b12dc4e3eb67c0e96a84f7');
  const clock=vi.spyOn(Date,'now').mockReturnValue(1700000000000);
  try{
   const ref=play(arm,'none'),settings=(['full','quiet','hidden'] as const).map(mode=>[mode,play(arm,mode)] as const);
   const strikes=ref.events.filter(e=>e.moveId==='bellsentinel-1'&&e.phase==='strike').map(e=>e.tick);
   // First hitstop delays the return swing by five wall-clock ticks only if the first swing connects.
   expect(strikes).toEqual(arm==='stand'?[94,117]:[94,112]);
   if(arm==='stand')expect(ref.events.filter(e=>e.type==='hit'&&e.targetId==='player').map(e=>[e.tick,e.amount])).toEqual([[94,23]]);
   else{
    expect(ref.events.filter(e=>e.type==='hit'&&e.targetId==='player')).toHaveLength(0);
    expect(ref.events.find(e=>e.type==='parry')).toMatchObject({tick:112});
    expect(ref.events.find(e=>e.type==='hit'&&e.targetId==='vestry/mob0')).toMatchObject({tick:136,amount:69,moveId:'mage_riposte'});
   }
   for(const [mode,p] of settings){
    expect(p.events).toEqual(ref.events);expect(p.poses).toEqual(ref.poses);
    expect(p.checkpoint).toEqual(ref.checkpoint);expect(p.durable).toBe(ref.durable);
    expect(p.warnFrames.some(t=>t<94)).toBe(true); // must actually draw before impact, even with all optional effects off
    // Native floating damage is outgoing-only: an incoming hit never prints a false enemy damage number.
    if(mode==='hidden'||arm==='stand')expect(p.labels).toHaveLength(0);
    else expect(p.labels.some(q=>q.t>=136&&q.text.includes('69'))).toBe(true);
   }
  }finally{clock.mockRestore();}
 });
});

/** Contrasting actionable read: the canonical hound marshal's first ritual circle,
 * not an artificially spawned zone. Press K from the centre, or step clear using
 * W/S while that *same* circle is still counting down. Test the impact, not a tooltip. */
it('first marrow hound pounce: 180ms teeth mean leave this disk, not time K (inside/outside in both directions)',()=>{
 const data=readFileSync(new URL('../../design/playtest/v6/M2/marshal-save.json',import.meta.url),'utf8');
 expect(createHash('sha256').update(data).digest('hex')).toBe('5da339b4ed7b878efb578264cd709c7d3665c54059f546c461e37f528d04009e');
 for(const strategy of ['stand','guard','up','down'] as const){
  const store={getItem:(k:string)=>k===SAVE_KEY?data:null,setItem:()=>{throw Error('viewing a v2 save must not write');}};
  const c=Campaign.load(store)!,r=c.state.run!,room=c.currentRoom()!,b=c.roomBattle();
  expect([r.dungeon,r.room,b.enemies.length]).toEqual(['frontier_night07','chief',3]);
  const sim=new CombatSystem({roomTactic:c.currentRoomTactic(),autoExecute:c.state.settings.autoExecute,player:c.getLoadout(),boons:chosenBoons(r),
   enemies:b.enemies,width:room.width||1280,difficulty:r.difficulty||c.state.difficulty,spawn:{x:176,y:445},
   training:false,waves:room.waves,seed:c.state.runCounter+17,wavePacks:b.wavePacks,announceOpeningPack:b.announceOpeningPack});
  const cp=c.checkpoint();if(cp)sim.restore(cp);
  const io=new InputController(new EventTarget() as Window),marks:{t:number;cue:string;due:number;inside:boolean}[]=[],events:(CombatEvent&{t:number})[]=[];
  let zone:number|undefined,pulse=-1,guardBeforeImpact=0;
  try{for(let t=0;t<=70;t++){
   io.setKey('KeyK',strategy==='guard'&&t===62);
   io.setKey('KeyW',strategy==='up'&&t>=20&&t<62);io.setKey('KeyS',strategy==='down'&&t>=20&&t<62);
   sim.update(1/60,io.sample());const f=sim.snapshot;
   events.push(...sim.drainEvents().map(e=>({...e,t})));
   const z=zone!==undefined?f.zones.find(x=>x.id===zone):f.zones.find(x=>x.kind==='ritual-circle'&&x.sourceMove==='frontier_night07-edict');
   if(z){
    zone ??= z.id;
    if(z.active&&pulse<0)pulse=t;
    const painted=forecasts(f).find(v=>v.id==='zone:'+zone);
    if(painted)marks.push({t,cue:painted.cue,due:painted.due,inside:contains(painted.shape.edge,f.player)});
   }
   if(t===65)guardBeforeImpact=f.player.statuses.guard||0;
  }
  expect(zone).toBe(2);expect(pulse).toBe(66);
  expect(marks[0]).toMatchObject({t:16,cue:'prepare',due:.82,inside:true});
  const urgent=marks.filter(v=>v.cue==='danger');
  expect([urgent[0]?.t,urgent.at(-1)?.t]).toEqual([55,65]);expect(marks.some(v=>v.cue==='parry')).toBe(false);
  expect(urgent[0].due).toBeCloseTo(.17);expect(urgent.every(v=>v.inside===(strategy==='stand'||strategy==='guard'))).toBe(true);
  const hp=events.filter(e=>e.type==='hit'&&e.moveId==='frontier_night07-edict'&&e.targetId==='player');
  if(strategy==='guard'||strategy==='stand')expect(hp.map(e=>[e.t,e.amount])).toEqual([[66,38]]);else expect(hp).toHaveLength(0);
  if(strategy==='guard'){expect(guardBeforeImpact).toBeGreaterThan(1/60);expect(events.find(e=>e.type==='action'&&e.moveId==='mage_ward'&&e.phase==='start')?.t).toBe(62);}
  expect(events.some(e=>e.type==='parry')).toBe(false);
  }finally{sim.dispose();io.dispose();}
 }
});

it('the real low hound never offers a gold guard on a bite that the current jump clears; the ground trace still has a window',()=>{
 const saved=readFileSync(new URL('../v2/fixtures/first-rootcourt-path-entry.raw.json',import.meta.url),'utf8');
 expect(createHash('sha256').update(saved).digest('hex')).toBe('c0809b826d9757da69ec00bc551e00dd2c3d1a855f1368a44c33b027aa9f5e26');
 for(const [jump,k,expectedTick,expectedParry] of [[0,0,284,null],[258,0,null,null],[253,0,292,null],[253,276,292,null],[253,280,null,292],[258,280,null,null]] as const){
  const c=Campaign.load({getItem:(k:string)=>k===SAVE_KEY?saved:null,setItem:()=>{throw Error('a replay does not write');}})!;
  expect(c.currentRoom()?.key).toBe('path');
  const sim=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()!.width||1280,
   difficulty:c.state.difficulty,seed:c.state.runCounter+17,spawn:{x:176,y:445}});sim.restore(c.checkpoint()!);
  const io=new InputController(new EventTarget() as Window),marks:{t:number;z:number;cue:string;inside:boolean}[]=[],
   hits:{tick:number;amount:number|undefined}[]=[],catches:number[]=[],activeFeet:number[]=[];
  try{for(let t=0;t<=300;t++){
   io.setKey('KeyD',t<80);io.setKey('Space',jump!==0&&t===jump);io.setKey('KeyK',k!==0&&t===k);
   sim.update(1/60,io.sample());const f=sim.snapshot;
   for(const e of sim.drainEvents())if(e.moveId==='thornhound-1'){
    if(e.type==='hit'&&e.actorId==='path/mob1'&&e.targetId==='player')hits.push({tick:t,amount:e.amount});
    if(e.type==='parry'&&e.targetId==='path/mob1')catches.push(t);
   }
   // The successful K removes the tell on contact. Sample the actual foot on
   // that tick too, or the successful catch incorrectly loses its final height.
   if(t>=284&&t<293)activeFeet.push(f.player.z);
   const z=f.zones.find(z=>z.owner==='path/mob1'&&z.sourceMove==='thornhound-1');
   if(!z)continue;
   const tell=forecasts(f).find(q=>q.id==='zone:'+z.id);
   if(tell&&t>=280&&t<284)marks.push({t,z:f.player.z,cue:tell.cue,inside:contains(tell.shape.edge,f.player)});
  }
  expect(hits).toEqual(expectedTick===null?[]:[{tick:expectedTick,amount:14}]);
  expect(catches).toEqual(expectedParry===null?[]:[expectedParry]);
  // Same appearing bite and same ground footprint, but feet clear the 76px collision ceiling.
  expect(marks.map(m=>m.t)).toEqual([280,281,282,283]);expect(marks.every(m=>m.inside)).toBe(true);
  if(jump===0)expect(marks.map(m=>m.cue)).toEqual(['parry','parry','parry','parry']);
  if(jump===258){expect(activeFeet).toHaveLength(9);expect(Math.min(...activeFeet)).toBeGreaterThan(76);expect(marks.filter(m=>m.cue==='parry')).toEqual([]);}
  if(jump===253){
   expect(activeFeet[0]).toBeGreaterThan(76);expect(activeFeet.at(-1)).toBeLessThan(76);
   if(k===0)expect(marks.some(m=>m.cue==='parry')).toBe(true); // K at f280 really can catch f292 while falling.
  }
  }finally{io.dispose();sim.dispose();}
 }
});
