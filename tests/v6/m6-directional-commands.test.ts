import {readFileSync} from 'node:fs';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {creditXP,xpNeeded} from '../../src/domain/progression';
import {content} from '../../src/data/content';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {SAVE_KEY} from '../../src/save/storage';
import type {CombatEvent} from '../../src/shared/types';

type Job='mage'|'paladin'|'guardian'|'elementalist'|'swordsman';
const disposers:(()=>void)[]=[];
afterEach(()=>{for(const fn of disposers.splice(0))fn();vi.clearAllTimers();vi.useRealTimers();vi.unstubAllGlobals();});

function controls(){
 let ms=0;
 const target=new EventTarget() as Window;
 Object.defineProperty(target,'performance',{value:{now:()=>ms}});
 const input=new InputController(target);
 function key(code:string,down:boolean){
  const e=Object.assign(new Event(down?'keydown':'keyup',{cancelable:true}),{code,repeat:false});target.dispatchEvent(e);
 }
 disposers.push(()=>input.dispose());
 return {input,key,tap:(code:string)=>{key(code,true);key(code,false);},age:(delta:number)=>{ms+=delta;}};
}
function fight(job:Job,x=575,weave?:boolean){
 const c=Campaign.newGame(job==='elementalist'||job==='mage'?'mage':'swordsman','standard',null);
 if(job==='swordsman'){
  expect(c.learn('swordsman_adv_1')).toBe(true);expect(c.equipSkill('swordsman_adv_1',0)).toBe(true);
 }else if(job==='mage'){expect(c.equipSkill('spark_chain',0)).toBe(true);}
 else expect(c.switchProfession(job)).toBe(true);
 if(weave!==undefined){
  while(c.state.level<3)creditXP(c.state,xpNeeded(c.state.level)-c.state.xp);
  const [lead,finish]=c.getLoadout().equipped;
  if(weave)expect(c.configureArtWeave({lead:lead!,finish:finish!,style:'breath'})).toBe(true);
 }
 const book=c.getLoadout(),sim=new CombatSystem({player:book,seed:91,spawn:{x:500,y:445},width:1400,difficulty:'standard',
  enemies:[{id:'foe',definition:{...content.enemies.ashbone,hp:20000,poise:20000,speed:0,moves:[],block:0},x,y:445,pack:0}]});
 const keys=controls(),events:CombatEvent[]=[];
 disposers.push(()=>sim.dispose());
 function tick(n=1){for(let i=0;i<n;i++){keys.age(1000/60);sim.update(1/60,keys.input.sample());events.push(...sim.drainEvents());}}
 const chord=()=>{keys.tap('KeyW');keys.age(30);keys.tap('KeyW');};
 return {...keys,sim,events,tick,chord,id:book.equipped[0]!,p:sim.player};
}
const receipts=(r:ReturnType<typeof fight>)=>r.events.filter(x=>x.kind==='manual-command');

describe('M6 released-direction input and actual cast accounting',()=>{
 it.each(['paladin','elementalist'] as const)('%s discounts a single paid cast, measured on the same committed tick as U, not from the UI text',job=>{
  const a=fight(job),b=fight(job),key=job==='elementalist'?'mana':'stamina';
  const spend=(r:typeof a,manual:boolean)=>{
   const before=r.p[key];if(manual)r.chord();else r.age(30);
   r.key(manual?'KeyJ':'KeyU',true);r.tick();r.key(manual?'KeyJ':'KeyU',false);
   const cost=before-r.p[key],cd=r.p.cooldowns[r.id];r.tick(80);
   const hits=r.events.filter(e=>e.type==='hit'&&e.moveId===r.id&&e.targetId==='foe').map(e=>e.amount!);
   return {cost,cd,hits};
  };
  const direct=spend(a,false),command=spend(b,true);
  expect(direct.cost).toBeGreaterThan(5);expect(direct.cd).toBeGreaterThan(2);
  expect(command.cost).toBeCloseTo(direct.cost*.65,10);expect(command.cd).toBeCloseTo(direct.cd*.80,10);
  expect(receipts(a)).toHaveLength(0);expect(receipts(b)).toHaveLength(1);
  expect(receipts(b)[0].data).toMatchObject({resource:key,cooldown:command.cd});
  expect(receipts(b)[0].data?.paid).toBeCloseTo(command.cost,10);
  expect(direct.hits.length).toBeGreaterThan(0);expect(command.hits).toHaveLength(direct.hits.length);
  direct.hits.forEach((amount,i)=>expect(Math.abs(command.hits[i]-amount*1.08)).toBeLessThanOrEqual(1.1));
 });
 it('accepts the exact discounted mana budget; one cent less falls back to J without shortfall, cooldown or a second payment',()=>{
  const ref=fight('elementalist');const full=ref.p.mana;ref.tap('KeyU');ref.tick();
  const cost=(full-ref.p.mana)*.65;expect(cost).toBeGreaterThan(3);
  for(const difference of [0,-.01]){
   const r=fight('elementalist',900);r.p.mana=cost+difference;r.p.statuses.manaDelay=2;r.chord();r.tap('KeyJ');r.tick();
   expect(r.events.filter(e=>e.phase==='start'&&e.actorId==='player').map(e=>e.moveId)).toEqual([difference?'elementalist_normal_1':r.id]);
   if(difference){expect(r.p.mana).toBe(cost+difference);expect(r.p.cooldowns[r.id]??0).toBe(0);expect(receipts(r)).toHaveLength(0);}
   else{expect(r.p.mana).toBe(0);expect(r.p.cooldowns[r.id]).toBeGreaterThan(0);expect(receipts(r)).toHaveLength(1);}
  }
 });
 it('accepts a decimal amount restored from a checkpoint, including the 12-mana spell at exactly 7.80',()=>{
  const a=fight('mage',930);expect(a.id).toBe('spark_chain');
  // Checkpoint pools are doubles already; the holder is not given free regen on the payment tick.
  a.p.mana=7.80;a.p.statuses.manaDelay=2;
  a.sim.restore(a.sim.checkpoint());a.p.statuses.manaDelay=2;expect(a.p.mana).toBe(7.80);
  a.chord();a.tap('KeyJ');a.tick();
  expect(receipts(a)).toHaveLength(1);expect(receipts(a)[0].data?.paid).toBe(7.80);
  expect(a.p.mana).toBe(0);expect(a.p.cooldowns.spark_chain).toBeGreaterThan(1);
 });
 it('cancelled/overlapping directions and a held depth key do not replace a J with a spell; W/S still move with commands off',()=>{
  const r=fight('paladin',950);
  r.chord();r.key('KeyS',true);r.tap('KeyJ');r.tick(22);r.key('KeyS',false);r.tick(28);
  expect(receipts(r)).toHaveLength(0);expect(r.p.cooldowns[r.id]??0).toBe(0);
  expect(r.p.y).toBeGreaterThan(450);
  r.key('KeyW',true);r.key('KeyS',true);r.key('KeyW',false);r.key('KeyS',false);r.tap('KeyJ');r.tick(32);
  expect(receipts(r)).toHaveLength(0);
  r.input.setDirectionalCommands(false);r.sim.setDirectionalCommands(false);
  const y=r.p.y;r.key('KeyW',true);r.tick(16);r.key('KeyW',false);expect(r.p.y).toBeLessThan(y-20);
  const near=r.p.y;r.key('KeyS',true);r.tick(16);r.key('KeyS',false);expect(r.p.y).toBeGreaterThan(near+20);
  r.chord();r.tap('KeyJ');r.tick(35);expect(receipts(r)).toHaveLength(0);expect(r.p.cooldowns[r.id]??0).toBe(0);
  r.tap('KeyU');r.tick();expect(r.p.cooldowns[r.id]).toBeGreaterThan(3);
 });
 it('does not combine a tap entered before an option change with a later tap, or award an already captured but unpaid chord',()=>{
  const r=fight('paladin');
  r.tap('KeyW');r.input.setDirectionalCommands(false);r.key('KeyS',true);r.input.setDirectionalCommands(true);expect(r.input.sample().y).toBe(1);r.key('KeyS',false);
  r.tap('KeyW');r.tap('KeyJ');expect(r.input.sample().events?.at(-1)?.manualDirections).toBeUndefined();
  r.chord();r.tap('KeyJ');r.input.setDirectionalCommands(false);
  expect(r.input.sample().events?.at(-1)).toMatchObject({kind:'light'});r.input.setDirectionalCommands(true);
  r.chord();r.tap('KeyJ');r.sim.update(.001,r.input.sample());expect(r.p.cooldowns[r.id]??0).toBe(0);
  r.sim.setDirectionalCommands(false);r.tick(10);
  expect(r.events.filter(e=>e.phase==='start'&&e.actorId==='player').map(e=>e.moveId)).toEqual(['paladin_normal_1']);
  expect(receipts(r)).toHaveLength(0);expect(r.p.cooldowns[r.id]??0).toBe(0);
 });
 it('keeps 440 ms for legacy players, supports shorter/longer windows at their exact boundaries, and discards long-held lane inputs',()=>{
  for(const [ms,edge] of [[undefined,440],[300,300],[600,600],[10,300],[9000,600]] as const){
   for(const late of [0,.1]){
    const k=controls();k.input.setDirectionalCommands(true,ms);k.tap('KeyW');k.age(edge/2);k.tap('KeyW');k.age(edge/2+late);k.tap('KeyJ');
    expect(k.input.sample().events?.at(-1)?.manualDirections).toEqual(late?undefined:['up','up']);
   }
  }
  const k=controls();k.key('KeyW',true);k.age(156);k.key('KeyW',false);k.tap('KeyW');k.tap('KeyJ');
  expect(k.input.sample().events?.at(-1)?.manualDirections).toBeUndefined();
 });
 it.each([false,true])('two sources for the same skill in one sample commit only one cost and preserve the actual accepted input (manual first %s)',manualFirst=>{
  const a=fight('elementalist',930);const init=a.p.mana;a.chord();a.tap(manualFirst?'KeyJ':'KeyU');a.tap(manualFirst?'KeyU':'KeyJ');a.tick();
  const cost=init-a.p.mana,cd=a.p.cooldowns[a.id];expect(cost).toBe(manualFirst?6.5:10);
  a.tick(8);expect(a.p.mana).toBe(init-cost);
  expect(a.p.cooldowns[a.id]).toBeLessThan(cd);expect(receipts(a)).toHaveLength(manualFirst?1:0);
  expect(a.events.filter(e=>e.actorId==='player'&&e.phase==='start'&&e.moveId===a.id)).toHaveLength(1);
 });
 it('an in-flight shield and a just-spent skill refuse the command without charging again, starting a wrong cast or preventing an ordinary attack',()=>{
  const r=fight('guardian',940);r.tap('KeyD');r.tap('KeyS');r.tap('KeyJ');r.tick();
  const paid=r.events.find(e=>e.kind==='manual-command'&&e.moveId==='guardian_boomerang');expect(paid).toBeDefined();
  r.tick(31);expect(r.p.statuses.shieldAway).toBeGreaterThan(0);
  r.chord();r.tap('KeyJ');r.tick(15);
  expect(r.p.cooldowns.guardian_crush??0).toBe(0);expect(receipts(r)).toHaveLength(1);
  expect(r.events.some(e=>e.actorId==='player'&&e.phase==='start'&&e.moveId?.startsWith('guardian_normal'))).toBe(true);
  const a=fight('elementalist',960);a.chord();a.tap('KeyJ');a.tick(35);
  const cd=a.p.cooldowns[a.id];a.chord();a.tap('KeyJ');a.tick(16);
  expect(a.p.cooldowns[a.id]).toBeLessThan(cd);expect(receipts(a)).toHaveLength(1);
  expect(a.events.filter(e=>e.phase==='start'&&e.actorId==='player').map(e=>e.moveId)).toEqual([a.id,'elementalist_normal_1']);
 });
 it('J owns the charged cast through release without double-billing on hit; changing settings cannot revoke a committed strike',()=>{
  function run(manual:boolean,holding:number){
   const r=fight('swordsman',675),initial=r.p.stamina;
   if(manual)r.chord();const key=manual?'KeyJ':'KeyU';r.key(key,true);r.tick();
   const cost=initial-r.p.stamina,cd=r.p.cooldowns[r.id];r.sim.setDirectionalCommands(false);r.input.setDirectionalCommands(false);
   r.tick(holding);r.key(key,false);r.tick(60);
   const strikes=r.events.filter(e=>e.moveId===r.id&&e.kind==='hold-release'&&e.phase==='strike');
   const hits=r.events.filter(e=>e.type==='hit'&&e.moveId===r.id&&e.targetId==='foe');
   expect(strikes).toHaveLength(1);expect(hits.length).toBeGreaterThan(0);
   expect(r.events.filter(e=>e.kind==='manual-command')).toHaveLength(manual?1:0);
   expect(r.events.some(e=>e.moveId==='sword_charge')).toBe(false);
   return {cost,cd,full:strikes[0].data?.full,hits:hits.map(e=>e.amount!)};
  }
  for(const hold of [6,45]){
   const direct=run(false,hold),manual=run(true,hold);
   expect(manual.cost).toBeCloseTo(direct.cost*.65,10);expect(manual.cd).toBeCloseTo(direct.cd*.8,8);
   expect(direct.full).toBe(hold===45);expect(manual.full).toBe(direct.full);
   expect(manual.hits).toHaveLength(direct.hits.length);
   direct.hits.forEach((v,i)=>expect(Math.abs(manual.hits[i]-v*1.08)).toBeLessThanOrEqual(1.1));
  }
 });
 it('a rhythm pair refunds half the real discounted finisher cost, not half the advertised full price or a second cast',()=>{
  const plain=fight('elementalist',1050,false),woven=fight('elementalist',1050,true),ordinary=fight('elementalist',1050,false);
  for(const r of [plain,woven,ordinary]){r.tap('KeyU');r.tick(54);r.p.statuses.manaDelay=2;}
  const before=ordinary.p.mana;ordinary.tap('KeyI');ordinary.tick();
  const base=before-ordinary.p.mana;
  for(const r of [plain,woven]){r.tap('KeyD');r.age(30);r.tap('KeyD');r.tap('KeyJ');r.tick();}
  const paid=Number(receipts(woven)[0]?.data?.paid);
  expect(paid).toBeCloseTo(base*.65,10);expect(receipts(woven)).toHaveLength(1);
  expect(plain.events.some(e=>e.kind==='art-weave')).toBe(false);
  const refunds=woven.events.filter(e=>e.kind==='art-weave');expect(refunds).toHaveLength(1);
  expect(refunds[0].amount).toBe(Math.floor(paid/2));
  expect(woven.p.mana-plain.p.mana).toBeCloseTo(Math.floor(paid/2),10);
  expect(Math.floor(paid/2)).toBeLessThan(Math.floor(base/2));
 });
 it('does not give the next unrelated normal attack the manual damage bonus',()=>{
  function combo(command:boolean){
   const r=fight('elementalist',590);if(command)r.chord();r.tap(command?'KeyJ':'KeyU');r.tick(80);
   const start=r.events.length;r.tap('KeyJ');r.tick(70);
   const events=r.events.slice(start),normal=events.find(e=>e.type==='action'&&e.phase==='start'&&e.actorId==='player');
   expect(normal?.moveId).toBe('elementalist_normal_1');
   const hits=events.filter(e=>e.type==='hit'&&e.moveId===normal!.moveId&&e.targetId==='foe').map(e=>e.amount);
   expect(hits.length).toBeGreaterThan(0);return hits;
  }
  expect(combo(true)).toEqual(combo(false));
 });
 it('controls remain usable after a cold legacy read; toggling the saved preference reaches a real newly bound combat and preserves the other settings',async()=>{
  const original=readFileSync(new URL('../v2/fixtures/ctq-mage-post-q4.raw.json',import.meta.url),'utf8');
  const data=new Map([[SAVE_KEY,original]]),store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};
  vi.stubGlobal('localStorage',store);vi.useFakeTimers();vi.resetModules();
  const {runtime}=await import('../../src/game/Runtime');const r=fight('elementalist',950);
  runtime.input=r.input;const route=(k:string)=>runtime.attachScene(k,route);
  runtime.attachScene('Title',route);runtime.setScreen('title');runtime.continue(false,0);expect(data.get(SAVE_KEY)).toBe(original);
  const saved=runtime.campaign!;expect(saved.state.settings.directionCommands).toBeUndefined();
  const old=structuredClone(saved.state.settings);
  saved.setSettings({directionCommands:false,commandWindowMs:300});
  const read=Campaign.load(store)!;expect(read.state.settings).toEqual({...old,directionCommands:false,commandWindowMs:300});
  runtime.bindCombat(r.sim);
  r.chord();r.tap('KeyJ');r.tick(30);expect(receipts(r)).toHaveLength(0);expect(r.p.cooldowns[r.id]??0).toBe(0);
  runtime.bindCombat(null);runtime.input=null;
  saved.setSettings({directionCommands:true,commandWindowMs:750});
  expect(Campaign.load(store)!.state.settings).toEqual({...old,directionCommands:true,commandWindowMs:600});
 });
});
