import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {VisualReplayInput as InputController} from '../v6/support/visualReplay';
import {body} from '../../src/game/combat/collision';
import type {CombatEvent} from '../../src/shared/types';

// Official first-Q1 sword victory and paid Greyharbor save. Q2 accepted via
// the actual domain gate, original market spawns, normal fixed-step keys.
const raw=readFileSync(new URL('./fixtures/equip-growth-sword-greyharbor.raw.json',import.meta.url));
type Edge=readonly [number,string,boolean];
const follow=(time:number):Edge[]=>[[0,'KeyD',true],[20,'KeyD',false],[time,'KeyD',true],
 [time,'KeyR',true],[time,'KeyR',false],[time+19,'KeyD',false]];
function trial(tape:Edge[],cap=146){
  expect(createHash('sha256').update(raw).digest('hex')).toBe('b117679cfc921a95d14c76b5f59e26e5dddede283111b47bbc52cc45dbc53f95');
  const c=new Campaign(JSON.parse(raw.toString()),null);
  expect([c.state.classId,c.state.level,c.state.town,c.missionStatus('q1')]).toEqual(['swordsman',4,'greyharbor','complete']);
  expect(c.acceptQuest('q2')).toBe(true);expect(c.enterDungeon('belltower','standard')).toBe(true);
  const s=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()?.width||1280,spawn:{x:176,y:445},
    difficulty:'standard',seed:c.state.runCounter+17});
  const k=new InputController(new EventTarget() as Window),p=s.player,d=s.enemies.find(a=>a.definitionId==='bellpilgrim')!;
  expect(d.uid).toBe('market/mob0');
  let t=0;
  const hits:{t:number;time:number;id:string|null;phase:string|null;dir:number;lock:number|null;side:number[];bound:number;grounded:boolean;priorHp:number;postHp:number;old?:number;stagger:number}[]=[];
  const journal:CombatEvent[]=[];
  const hit=s.hit.bind(s);
  // Observe actual contact from ordinary simulation without changing any argument.
  s.hit=(e,h)=>{
    if(e!==d||h.move!=='ashen_step'||!h.bladeSweep||!h.point)return hit(e,h);
    const from=(x:number)=>(x-e.x)*e.dir;
    const row={t,time:s.snapshot.time,id:e.action?.id??null,phase:e.action?.phase??null,dir:e.dir,lock:e.action?.dir??null,
      side:[from(p.x),from(h.bladeSweep.contact.hand.x),from(h.point.x)],bound:body(e).x,grounded:e.z===0&&p.z===0,priorHp:e.hp,postHp:e.hp,old:e.action?.elapsed,stagger:e.stagger};
    const result=hit(e,h);row.postHp=e.hp;row.stagger=e.stagger;hits.push(row);return result;
  };
  for(t=0;t<cap;t++){
    for(const [at,key,on]of tape)if(at===t)k.setKey(key,on);
    s.update(1/60,k.sample());journal.push(...s.drainEvents());
  }
  const starts=journal.filter(a=>a.type==='action'&&a.actorId==='player'&&a.moveId==='ashen_step'&&a.phase==='start');
  const contacts=journal.filter(a=>a.type==='hit'&&a.actorId==='player'&&a.moveId==='ashen_step'&&a.targetId===d.uid);
  const health=p.hp;k.dispose();s.dispose();return {starts,contacts,hits,health,journal};
}
// Preserve all four geometry/guard outcomes. The live animation/action duration changed
// since V2, so record positions at collision, not the old keyframe numbers.
function live(walk:number,cast:number,depth=-12){const t=follow(cast);t[1]=[walk,'KeyD',false];if(depth)t.push([0,depth<0?'KeyW':'KeyS',true],[Math.abs(depth),depth<0?'KeyW':'KeyS',false]);return trial(t);}
it('真墓市同种付费掠火，盾相位与实际刀尖越过锁面才决定前后接触',()=>{
 const back=live(30,116),front=live(10,77),hb=back.hits[0],hf=front.hits[0];
 for(const [h,a]of [[hb,back],[hf,front]]as const){expect(a.starts).toHaveLength(1);expect(h).toMatchObject({id:'bellpilgrim-1',phase:'active',dir:-1,lock:-1,grounded:true,bound:26});}
 expect(hb.side.every(v=>v < -hb.bound)).toBe(true);expect(hf.side.every(v=>v > hf.bound)).toBe(true);
 expect(back.contacts[0]).toMatchObject({amount:31,data:{blocked:false,impact:'tap'}});expect(hb.priorHp-hb.postHp).toBe(31);expect(hb.stagger).toBeGreaterThan(.10);
 expect(front.contacts[0]).toMatchObject({amount:10,data:{blocked:true,impact:'guard'}});
});
it('背侧但对手还没锁到冲锋击发相位，旧挡10不改；反向与错纵深均不造碰撞',()=>{
 const wind=live(80,68),h=wind.hits[0];expect(h).toMatchObject({t:72,id:'bellpilgrim-1',phase:'startup',grounded:true});
 expect(h.side.every(v=>v < -h.bound)).toBe(true);expect(wind.contacts[0]).toMatchObject({amount:10,data:{impact:'guard',blocked:true}});
 const away=trial([[0,'KeyD',true],[20,'KeyD',false],[70,'KeyA',true],[70,'KeyR',true],[70,'KeyR',false],[71,'KeyA',false]]);
 const outside=trial([...follow(70),[0,'KeyW',true],[28,'KeyW',false]]);
 expect(away.starts[0]?.dir).toBe(-1);expect(away.contacts).toEqual([]);expect(outside.starts[0]?.dir).toBe(1);expect(outside.contacts).toEqual([]);
});
it('同一个实战盾手冲锋有效期，真正面仍用原盾挡',()=>{
 const a=live(10,77),h=a.hits[0];expect(h).toMatchObject({t:85,id:'bellpilgrim-1',phase:'active',dir:-1,lock:-1});
 expect(h.side.every(v=>v>h.bound)).toBe(true);expect(a.contacts[0]).toMatchObject({amount:10,heavy:false,data:{blocked:true,impact:'guard'}});
});
it('真近界姿态已经跨足，但护手和接触还在盾体中；不得假称背刺',()=>{
 const a=live(10,116),h=a.hits[0];expect(h).toMatchObject({t:133,id:'bellpilgrim-1',phase:'active',dir:-1,lock:-1,grounded:true,bound:26});
 expect(h.side[0]).toBeCloseTo(-30.27177,4);expect(h.side.slice(1).every(v=>v > -h.bound)).toBe(true);
 expect(a.contacts[0]).toMatchObject({amount:10,heavy:false,data:{blocked:true,impact:'guard'}});
});
