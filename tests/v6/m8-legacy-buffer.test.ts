// Relational regressions for v2 input-order receipts after FR3.4 changed cooldowns:
// compare identical real input tapes with the now-legal code, not the old cue's wall tick.
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {RecordedInput} from './support/replayClock';
const dt=1/60;
type Edge=readonly [number,string];
function run(edges:Edge[],opt:{cd?:number;slot?:boolean;guard?:number;hurt?:boolean;empty?:boolean}={}){
 const c=Campaign.create('mage','standard',null);if(opt.slot)expect(c.equipSkill(null,1)).toBe(true);
 const g=new CombatSystem({player:c.getLoadout(),width:1300,difficulty:'standard',seed:81,spawn:{x:350,y:437},
  enemies:opt.empty?[]:[{id:'target',x:468,y:437,pack:0,definition:{...content.enemies.ashbone,moves:[],speed:0,hp:4000,poise:4000}}]});
 const input=new RecordedInput(new EventTarget() as Window);g.player.cooldowns.rime_bolt=opt.cd??0;g.player.cooldowns.parry=opt.guard??0;
 if(opt.hurt)g.player.hp-=60;
 const trace=[];
 try{for(let n=0;n<145;n++){for(const [t,k]of edges)if(t===n){input.setKey(k,true);input.setKey(k,false);}
  g.update(dt,input.sample());const p=g.player;trace.push({n,events:g.drainEvents().map(({type,phase,actorId,targetId,moveId,amount})=>({type,phase,actorId,targetId,moveId,amount})),mp:p.mana,st:p.stamina,hp:p.hp,inv:p.invulnerable,
   x:p.x,y:p.y,cd:p.cooldowns.rime_bolt,action:p.action?.id,shots:g.snapshot.projectiles.map(v=>[v.owner,v.kind,v.x]),foe:g.enemies[0]?.hp});}
 }finally{input.dispose();g.dispose();}return trace;
}
type Trace=ReturnType<typeof run>;
const starts=(r:Trace)=>r.flatMap(f=>f.events.filter(e=>e.actorId==='player'&&e.type==='action'&&e.phase==='start').map(e=>[f.n,e.moveId]));
const hits=(r:Trace,id:string)=>r.flatMap(f=>f.events.filter(e=>e.moveId===id&&e.type==='hit'&&e.targetId==='target').map(e=>[f.n,e.amount]));
it('a live cooldown expiring inside the buffer pays once on readiness, not on press; too-early requests expire, never fire after',()=>{
 const cd=14.5*dt,early=run([[9,'KeyI']],{cd}),control=run([],{cd}),start=starts(early);
 expect(start).toHaveLength(1);expect(start[0][1]).toBe('rime_bolt');const n=start[0][0] as number;expect(n).toBeGreaterThan(9);expect(n).toBeLessThan(18);
 const just=run([[n,'KeyI']],{cd});expect(early).toEqual(just);expect(early[n-1].mp).toBe(control[n-1].mp);
 expect(control[n].mp-early[n].mp).toBeGreaterThan(6);expect(early[n].cd).toBeGreaterThan(3);
 expect(hits(early,'rime_bolt')).toHaveLength(1);expect(run([[0,'KeyI']],{cd})).toEqual(control);
 expect(run([[9,'KeyI'],[10,'KeyI'],[12,'KeyI']],{cd})).toEqual(just);
 const whiff=run([[9,'KeyI']],{cd,empty:true});expect(starts(whiff)).toEqual(start);expect(hits(whiff,'rime_bolt')).toEqual([]);
});
it('impossible or physically empty first slot yields to the independent, payable second spell in that same sample',()=>{
 for(const opt of [{cd:2.9},{slot:true}]){
  const ready=run([[6,'KeyO']],opt),both=run([[6,'KeyI'],[6,'KeyO']],opt),late=run([[6,'KeyI'],[7,'KeyO']],opt);
  expect(both).toEqual(ready);expect(starts(both)).toEqual([[6,'spark_chain']]);expect(hits(both,'spark_chain')).toHaveLength(1);
  expect(starts(late)).toEqual([[7,'spark_chain']]);expect(hits(late,'spark_chain')[0][0]).toBe(Number(hits(both,'spark_chain')[0][0])+1);
  expect(both[6].mp).toBeLessThan(both[5].mp);expect(late[6].mp).toBe(late[5].mp);
 }
});
it('a buffered spell cannot outrun a subsequent real dodge; an empty slot does not issue fake defense',()=>{
 const opt={cd:14.5*dt},evade=run([[9,'KeyI'],[11,'ShiftLeft']],opt),plain=run([[11,'ShiftLeft']],opt);
 expect(evade).toEqual(plain);expect(starts(evade)).toEqual([[11,'mage_blink']]);expect(evade[12].inv).toBeGreaterThan(0);
 expect(hits(evade,'rime_bolt')).toEqual([]);expect(run([[6,'KeyI']],{slot:true})).toEqual(run([],{slot:true}));
});
it('parry beyond its pending deadline cannot swallow a legal light; a timely guard really wins before light',()=>{
 const no=run([[3,'KeyJ']],{guard:1}),far=run([[3,'KeyK'],[3,'KeyJ']],{guard:1});expect(far).toEqual(no);
 expect(starts(no)).toEqual([[3,'mage_spark']]);expect(hits(no,'mage_spark')).toHaveLength(1);
 const close=run([[3,'KeyK'],[3,'KeyJ']],{guard:.11}),a=starts(close);
 expect(a[0]?.[0]).toBeGreaterThan(3);expect(a[0]?.[1]).toBe('mage_ward');expect(close[3].action).toBeUndefined();
});
