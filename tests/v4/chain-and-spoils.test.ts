import {afterEach,expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {PROLOGUE_CAGE_ID} from '../../src/data/prologue';
import {Campaign} from '../../src/domain/Campaign';
import {gearFromRun} from '../../src/domain/gear';
import {runtime} from '../../src/game/Runtime';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import type {CombatEvent} from '../../src/shared/types';

const cleanup:Array<()=>void>=[];
afterEach(()=>{for(const close of cleanup.splice(0))close();});
function duel(distance=102,job?:'guardian'|'paladin'|'priest'|'assassin'){
 const campaign=Campaign.newPrologueGame('swordsman','standard',null,job);
 const game=new CombatSystem({player:campaign.getLoadout(),width:1600,difficulty:'standard',seed:17,
  spawn:{x:490,y:445},enemies:[{id:'guard',pack:0,x:490+distance,y:445,
    definition:{...content.enemies.ashbone,hp:10000,poise:9000,moves:[],speed:0}}]});
 const keys=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
 cleanup.push(()=>{keys.dispose();game.dispose();});
 const frames:Array<{x:number;z:number;foeX:number;id?:string;events:CombatEvent[]}>=[];
 const tap=(key:string)=>{keys.setKey(key,true);keys.setKey(key,false);};
 function advance(steps=1){
  for(let i=0;i<steps;i++){
   game.update(1/60,keys.sample());
   const step=game.drainEvents();events.push(...step);
   frames.push({x:game.player.x,z:game.player.z,id:game.player.action?.id,foeX:game.enemies[0].x,events:step});
  }
 }
 return {game,events,frames,tap,advance};
}

it('carries a quick double tap across first contact, paying once and preserving the next link',()=>{
 const {tap,advance,game,events,frames}=duel();
 tap('KeyU');advance(5);tap('KeyU');
 for(let i=0;i<55&&!events.some(e=>e.phase==='recast');i++)advance();
 const stamina=game.player.stamina;
 tap('KeyI');advance(80);
 const starts=events.filter(e=>e.type==='action'&&e.phase==='start').map(e=>e.moveId);
 expect(starts).toEqual(['cinder_slash','cinder_slash_recast','sky_break']);
 expect(events.filter(e=>e.type==='hit'&&e.moveId==='cinder_slash_recast')).toHaveLength(1);
 const draws=frames.filter(f=>f.id==='cinder_slash_recast');
 expect(draws[0].x).toBeLessThan(draws.at(-1)!.x);
 expect(events.filter(e=>e.phase==='cancel'&&e.data?.softCancel).map(e=>e.moveId)).toEqual(['cinder_slash_recast']);
 const single=duel();single.tap('KeyU');single.advance(frames.length-80);
 expect(stamina).toBeCloseTo(single.game.player.stamina,5);
});

it('does not create a recast on a miss or block another ready skill behind it',()=>{
 const {tap,advance,events}=duel(550);
 tap('KeyU');advance(5);tap('KeyU');advance(2);tap('KeyI');advance(65);
 expect(events.filter(e=>e.phase==='start').map(e=>e.moveId)).toEqual(['cinder_slash','sky_break']);
 expect(events.some(e=>e.phase==='recast'||e.type==='hit')).toBe(false);
});
it('lets an intentional dodge supersede a buffered second tap',()=>{
 const {tap,advance,events}=duel();
 tap('KeyU');advance(5);tap('KeyU');advance(1);tap('ShiftLeft');advance(45);
 expect(events.some(e=>e.phase==='start'&&e.moveId==='dodge')).toBe(true);
 expect(events.some(e=>e.phase==='recast')).toBe(false);
});
it('sweeps back through a target once without warping it or firing the original dash again',()=>{
 const {tap,advance,events,frames}=duel(135);
 tap('KeyO');advance(5);tap('KeyO');advance(110);
 const pass=frames.filter(f=>f.id==='ashen_step_recast');
 expect(pass.length).toBeGreaterThan(5);
 expect(pass[0].x).toBeGreaterThan(pass[0].foeX);
 expect(pass.at(-1)!.x).toBeLessThan(pass.at(-1)!.foeX);
 const hits=events.filter(e=>e.moveId==='ashen_step_recast');
 expect(hits.filter(e=>e.type==='hit')).toHaveLength(1);
 expect(hits.some(e=>e.phase==='volley')).toBe(false);
 for(const [i,f] of frames.entries()){
  if(!i||f.id!=='ashen_step_recast')continue;
  expect(Math.abs(f.x-frames[i-1].x)).toBeLessThan(40);
  expect(Math.abs(f.foeX-frames[i-1].foeX)).toBeLessThan(25);
 }
});

for(const job of [undefined,'guardian','paladin','priest','assassin'] as const){
 it((job??'swordsman')+' strikes once on landing and preserves the assassin’s shadow follow-up',()=>{
  const {tap,advance,game,events,frames}=duel(82,job);
  const key=job?'KeyU':'KeyI';
  tap(key);
  for(let i=0;i<65&&!game.snapshot.followUp?.free;i++)advance();
  expect(game.snapshot.followUp?.free).toBe(true);
  tap(key);advance(115);
  const arc=frames.filter(f=>f.id?.endsWith('_recast'));
  expect(arc.some(f=>f.z>26)).toBe(true);
  const impact=arc.find(f=>f.events.some(e=>e.phase==='strike'&&e.moveId===f.id));
  expect(impact?.z).toBe(0);
  expect(impact?.events.some(e=>e.type==='land')).toBe(true);
  expect(impact?.events.some(e=>e.type==='hit'&&e.moveId===impact.id)).toBe(true);
  const hits=events.filter(e=>e.type==='hit'&&e.moveId?.endsWith('_recast'));
  expect(hits.filter(e=>!e.data?.secondary)).toHaveLength(1);
  expect(hits.filter(e=>e.data?.secondary)).toHaveLength(job==='assassin'?1:0);
  expect(game.player.action).toBeNull();
 });
}

function storage(){
 const entries=new Map<string,string>();
 return {getItem:(k:string)=>entries.get(k)??null,setItem:(k:string,v:string)=>{entries.set(k,v);}};
}
function clear(c:Campaign){
 for(const e of c.spawns())expect(c.recordKill(e.id,e.definition.id)).toBe(true);
}

it('requires rescue and a real cage opening before granting the prologue reward, including on reload',()=>{
 const store=storage(),c=Campaign.newPrologueGame('swordsman','standard',store);
 const prior=runtime.campaign;
 try{
  runtime.campaign=c;
  runtime.finishPrologue(true);
  expect(c.state.route).toBe('dungeon');
  expect(c.state.claims['prologue:reward']).toBeFalsy();
  clear(c);
  runtime.openPrologueDialogue();runtime.finishPrologue(true);
  expect(runtime.getSnapshot().prologueStep).toBeUndefined();
  expect(c.state.route).toBe('dungeon');
  expect(c.state.claims['prologue:reward']).toBeFalsy();
 }finally{runtime.campaign=prior;}
 expect(c.inspectObject(PROLOGUE_CAGE_ID,{x:928,y:452})).toBe(true);
 const saved=Campaign.load(store)!;
 expect(saved.prologueCageOpen()).toBe(true);
 expect(saved.completePrologueRescue(true)).toBe(true);
 const once=structuredClone(saved.state);
 saved.completePrologueRescue(true);
 expect(saved.state).toEqual(once);
 const skipped=Campaign.newPrologueGame('mage','standard',null);
 expect(skipped.completePrologueRescue(false)).toBe(true);
 expect(skipped.completePrologueRescue(true)).toBe(false);
 expect(skipped.state.flags.prologueRescued).toBeFalsy();
 expect(skipped.state.claims['prologue:reward']).toBeFalsy();
});

it('equips only this victory’s drops and undoes without refunding a card or duplicating loot',()=>{
 const store=storage(),c=Campaign.newVaultGame('swordsman','standard',store)!;
 for(let i=0;i<7;i++){
  const room=c.currentRoom()!;
  clear(c);
  for(const o of room.objects??[])if(!o.optional)expect(c.inspectObject(o.id,o)).toBe(true);
  if(!room.chief)expect(c.enterRoom(room.exits[0])).toBe(true);
 }
 expect(c.state.result?.reason).toBe('victory');
 const item=gearFromRun(c.state.gear,c.state.result!.runId)[0];
 expect(c.wearSpoil('unowned')).toBeUndefined();
 const old=c.state.gear!.equipped[item.slot],undo=c.wearSpoil(item.id)!;
 expect(c.state.gear!.equipped[item.slot]).toBe(item.id);
 expect(c.flipRewardCard(0)).toBeTruthy();
 const after=structuredClone(c.state.gear),runes=c.state.runes;
 expect(undo()).toBe(true);
 expect(c.state.gear!.equipped[item.slot]).toBe(old);
 expect(c.state.gear!.items).toEqual(after!.items);
 expect(c.state.gear!.materials).toEqual(after!.materials);
 expect(c.state.runes).toBe(runes);
 expect(c.flipRewardCard(0)).toBeNull();
 const reverse=c.wearSpoil(item.id)!;
 const saved=Campaign.load(store)!;
 expect(saved.retryRun('challenge')).toBe(true);
 expect(saved.state.gear!.equipped[item.slot]).toBe(item.id);
 expect(saved.wearSpoil(item.id)).toBeUndefined();
 expect(c.retryRun()).toBe(true);
 expect(reverse()).toBe(false);
});

it('brings back only the lamp after the prologue, preserving both the old rescue route and its gates',()=>{
 for(const rescue of [true,false]){
  const store=storage();
  const c=rescue?Campaign.newPrologueGame('swordsman','standard',store):Campaign.newGame('swordsman','standard',store);
  if(rescue){
   clear(c);
   expect(c.inspectObject(PROLOGUE_CAGE_ID,{x:928,y:452})).toBe(true);
   c.completePrologueRescue(true);
   expect(c.questText('q1')).toContain('窗灯');
   expect(c.questText('q1')).not.toContain('未归');
  }else expect(c.acceptQuest('q1','keeper')).toBe(true);
  expect(c.enterDungeon('rootcourt')).toBe(true);
  clear(c);expect(c.enterRoom('kiln')).toBe(true);
  clear(c);expect(c.enterRoom('hollow')).toBe(true);
  expect(c.currentRoom()?.escort?.name).toBe(rescue?'第七盏窗灯':'小禾');
  clear(c);
  expect(c.enterRoom('chief')).toBe(false);
  expect(c.inspectObject('seventh_lamp_rescue',{x:815,y:459})).toBe(true);
  expect(c.enterRoom('chief')).toBe(false);
  const restored=Campaign.load(store)!;
  for(let i=0;i<30;i++)restored.advanceEscort(.12,Math.min(1090,865+i*12),459,false);
  expect(restored.enterRoom('chief')).toBe(true);
  expect(restored.seventhLampHome()).toBe(false);
  clear(restored);
  expect(restored.seventhLampHome()).toBe(true);
  expect(restored.state.result?.reason).toBe('victory');
 }
});

it('leaves room for the staff after a two-way glide instead of firing beyond a stationary boss',()=>{
 const c=Campaign.newGame('mage','standard',null);
 c.state.level=25;c.currentBook().points=26;
 for(const [slot,id] of ['mage_adv_2','mage_adv_3'].entries()){
  expect(c.learn(id)).toBe(true);
  expect(c.equipSkill(id,slot)).toBe(true);
 }
 const game=new CombatSystem({player:c.getLoadout(),width:1600,difficulty:'standard',spawn:{x:630,y:445},
  enemies:[{id:'solid',pack:0,x:725,y:445,definition:{...content.enemies.ashbone,boss:true,hp:10000,poise:10000,moves:[],speed:0}}]});
 const keys=new InputController(new EventTarget() as Window),events:CombatEvent[]=[];
 cleanup.push(()=>{keys.dispose();game.dispose();});
 const step=(n:number)=>{for(let i=0;i<n;i++){
  game.update(1/60,keys.sample());events.push(...game.drainEvents());
 }};
 keys.setKey('KeyD',true);keys.setKey('KeyU',true);step(1);keys.setKey('KeyU',false);keys.setKey('KeyD',false);
 for(let i=0;i<30&&(game.player.action?.elapsed??0)<.17;i++)step(1);
 keys.setKey('KeyA',true);keys.setKey('KeyU',true);step(1);keys.setKey('KeyU',false);keys.setKey('KeyA',false);step(35);
 expect(events.filter(e=>e.phase==='start'&&e.moveId==='mage_adv_2')).toHaveLength(2);
 expect(game.enemies[0].x-game.player.x).toBeGreaterThan(65);
 keys.setKey('KeyD',true);keys.setKey('KeyI',true);step(1);keys.setKey('KeyD',false);step(46);keys.setKey('KeyI',false);step(14);
 expect(events.filter(e=>e.type==='hit'&&e.moveId==='mage_adv_3'&&e.targetId==='solid')).toHaveLength(1);
});
