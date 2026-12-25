// One prior real M6 profile. Exercise only game input and campaign accounting, not injected
// crit, damage, combo, cleared-room flags, or a switch exposed merely to make the test pass.
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {chosenBoons} from '../../src/data/vaultBoons';
import {delveSceneSeed} from '../../src/data/delves';
import {SAVE_KEY} from '../../src/save/storage';

const root='../../design/playtest/v6/M7/';
const read=(p:string)=>readFileSync(new URL(root+p,import.meta.url),'utf8');
const initial=read('earned/breaker.json');
const plans=JSON.parse(read('keybook/final.json')) as {sets:{set:string;offsets:{frames:number;edges:[number,string[]][]}[]}[]};
const rush=plans.sets.find(p=>p.set==='breaker')!.offsets[0];
// M8: 34/11 and 21/3; M9 fresh departures change target occupancy/HP.
// Counts below were observed independently from real hit/critical events (see M9 runtime receipt).
const known={bossrush:{room:'rush-2',combo:42,crits:4},dungeon:{room:'vault-2',combo:43,crits:10},endless:{room:'wave-2',combo:16,crits:2}} as const;
const disk=(raw:string)=>{const m=new Map([[SAVE_KEY,raw]]);return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};};
function make(c:Campaign){const r=c.state.run!,room=c.currentRoom()!;return new CombatSystem({...c.roomBattle(),roomTactic:c.currentRoomTactic(),player:c.getLoadout(),
 width:room.width??1280,difficulty:r.difficulty,boons:chosenBoons(r),autoExecute:c.state.settings.autoExecute,waves:room.waves,spawn:{x:176,y:445},seed:delveSceneSeed(r.delve!,r.room)});}
for(const mode of ['bossrush','dungeon','endless'] as const)it('counts real criticals in one combo from '+mode+' to next room and through a full save reload, with no old floor attacks',()=>{
 const store=disk(initial),c=Campaign.load(store)!;
 if(mode!=='bossrush'){expect(c.finishRun('retreat')).toBeTruthy();expect(c.returnTown()).toBe(true);expect(c.enterDelve(mode,'challenge')).toBe(true);}
 const s=make(c),held=new Set<string>(),target=new EventTarget(),edges=new Map(rush.edges);
 let f=0;Object.defineProperty(target,'performance',{value:{now:()=>f*1000/60}});const io=new InputController(target as Window);
 let keys:string[]=[],prior=0,paid=0;
 try{
 for(;f<4700&&!s.player.dead;f++){
  const p=s.player,enemy=s.enemies.filter(e=>!e.dead).sort((a,b)=>Math.hypot(a.x-p.x,1.4*(a.y-p.y))-Math.hypot(b.x-p.x,1.4*(b.y-p.y)))[0];
  if(!enemy)keys=[];else if(mode==='bossrush'&&f<rush.frames){if(edges.has(f))keys=edges.get(f)!;}
  else{keys=[];const dx=enemy.x-p.x,dy=enemy.y-p.y;
   if(Math.abs(dx)>120||Math.sign(dx)!==p.dir&&Math.abs(dx)>15)keys.push(dx>0?'KeyD':'KeyA');if(Math.abs(dy)>9)keys.push(dy>0?'KeyS':'KeyW');
   if(f%9===0)keys.push('KeyJ');if(f%51===4)keys.push(['KeyU','KeyI','KeyO','KeyP','Digit1','Digit3'][Math.floor(f/51)%6]);
   if(p.hp<p.maxHp*.4&&f%21===1)keys.push('KeyQ');}
  for(const k of [...held])if(!keys.includes(k)){io.setKey(k,false);held.delete(k);}for(const k of keys)if(!held.has(k)){io.setKey(k,true);held.add(k);}
  s.update(1/60,io.sample());const cp=s.checkpoint(),events=s.drainEvents();const fallen=events.filter(e=>e.targetId&&(e.type==='kill'||e.type==='action'&&e.kind==='formation-rout'&&e.phase==='flee'))
    .map(e=>({uid:e.targetId!,definitionId:s.enemies.find(a=>a.uid===e.targetId)?.definitionId,...(e.phase==='flee'?{fled:true as const}:{})}));
  if(fallen.length)c.recordKills(fallen,!!s.snapshot.field?.pendingBlast);
  // The last fall can leave a real delayed cinder. The shipping scene settles it
  // after the final live footprint is gone; do not grant an early door in this replay.
  if(c.state.run?.events.last_cinder_pending&&!s.snapshot.field?.pendingBlast)c.resolveLastBlast();
  if(!s.snapshot.complete){prior=cp.resonance?.critical??0;continue;}
  const to=c.currentRoom()!.exits.find(id=>c.doorOpen(id));expect(to).toBe(known[mode].room);
  const lastHit=events.filter(e=>e.type==='hit'&&e.actorId==='player'&&e.data?.crit&&!e.data.secondary).length;
  paid=Math.min(15,prior+lastHit);expect(paid).toBe(known[mode].crits);expect(cp.rhythm?.combo).toBe(known[mode].combo);expect(cp.rhythm!.remaining).toBeGreaterThan(0);
  expect(cp.resonance).toEqual({critical:paid,pending:[]});
  expect(c.enterRoom(to!,cp)).toBe(true);const transferred=c.checkpoint()!;
  expect(transferred.resonance).toEqual({critical:paid,pending:[]});expect(transferred.rhythm?.combo).toBe(cp.rhythm?.combo);
  const full=store.getItem(SAVE_KEY)!,fresh=Campaign.load(disk(full))!,cold=make(fresh);try{cold.restore(fresh.checkpoint()!);
   expect(cold.checkpoint().resonance).toEqual({critical:paid,pending:[]});expect(cold.snapshot.combo).toBe(cp.rhythm?.combo);
   expect(cold.drainEvents().filter(e=>e.moveId?.startsWith('set-'))).toEqual([]);
   const originalRoom=mode==='bossrush'?'rush-1':mode==='dungeon'?'vault-1':'wave-1';
   if(mode!=='endless'){
     expect(fresh.enterRoom(originalRoom,cold.checkpoint(),true)).toBe(true);
     const back=make(fresh);try{back.restore(fresh.checkpoint()!);expect(back.snapshot.combo).toBe(0);expect(back.checkpoint().resonance).toBeUndefined();}
     finally{back.dispose();}
   }else expect(fresh.enterRoom(originalRoom,cold.checkpoint(),true)).toBe(false);
  }finally{cold.dispose();}
  break;
 }
 expect(paid).toBeGreaterThan(0);
 }finally{s.dispose();io.dispose();}
});
