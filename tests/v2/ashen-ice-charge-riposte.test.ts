import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {VisualReplayInput as InputController} from '../v6/support/visualReplay';
import type {CombatEvent} from '../../src/shared/types';

// Exact generated QA save after the normal Q3 hand-in in MI7feutP. The test
// progresses with the official town, quest and dungeon methods, then drives
// only real key edges in the original three-enemy encounter.
const save=readFileSync(new URL('./fixtures/mi7-swordsman-post-q3.raw.json',import.meta.url));
const rng=(x:number)=>Math.round(x*1e5)/1e5;
const beast='trench/mob1',seer='trench/mob2';
type Arm={reply?:'w'|'s'|'e'|'j'|'hold';walk?:number;lean?:number;guard?:number;back?:number;away?:boolean;dry?:boolean};
function fight(q:Arm={}){
 expect(createHash('sha256').update(save).digest('hex')).toBe('32d6492b5da8943de47f83b3c25429d47892f8cfeb2f54e1a8a3ded4aa3ea2cc');
 const c=new Campaign(JSON.parse(save.toString()),null);
 expect([c.state.classId,c.state.level,c.state.town,c.missionStatus('q3')]).toEqual(['swordsman',10,'moonquay','complete']);
 expect(c.travelTown('frostwatch')).toBe(true);expect(c.acceptQuest('q4','standard')).toBe(true);
 expect(c.enterDungeon('bonepass','standard')).toBe(true);
 expect(c.currentRoom()?.key).toBe('trench');
 const sim=new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),width:c.currentRoom()!.width||1280,
   difficulty:c.state.difficulty,spawn:{x:176,y:445},seed:c.state.runCounter+17});
 if(c.checkpoint())sim.restore(c.checkpoint()!);
 const p=sim.player,io=new InputController(new EventTarget() as Window),tap=(key:string)=>{io.setKey(key,true);io.setKey(key,false);};
 const frames=[],log:{n:number;e:CombatEvent}[]=[],walk=q.walk??80,guard=q.guard??112,lean=q.lean??0,
  depth=q.reply==='w'?'KeyW':q.reply==='s'?'KeyS':null;
 let caught=-1,response=-1;
 try{for(let n=0;n<225;n++){
  if(n===0){io.setKey('KeyD',true);if(lean)io.setKey(lean<0?'KeyW':'KeyS',true);}
  if(n===walk)io.setKey('KeyD',false);if(lean&&n===Math.abs(lean))io.setKey(lean<0?'KeyW':'KeyS',false);
  if(n===guard){if(q.away)io.setKey('KeyA',true);tap('KeyL');if(q.away)io.setKey('KeyA',false);}
  if(caught>=0&&q.back){
   if(n===caught+5)io.setKey('KeyA',true);
   if(n===caught+5+q.back){io.setKey('KeyA',false);io.setKey('KeyD',true);}
   if(n===caught+6+q.back)io.setKey('KeyD',false);
  }
  if(caught>=0&&n===caught+(q.back?q.back+8:3)||q.dry&&n===122){
   response=n;if(depth)io.setKey(depth,true);
   if(q.reply==='hold')io.setKey('KeyJ',true);else tap(q.reply==='e'?'KeyE':'KeyJ');
   if(depth)io.setKey(depth,false);
  }
  if(response>=0&&n===response+16)io.setKey('KeyJ',false);
  sim.update(1/60,io.sample());const e=sim.drainEvents();log.push(...e.map(e=>({n,e})));if(e.some(e=>e.type==='parry'))caught=n;
  frames.push({foot:[p.x,p.y,p.z].map(rng),hp:p.hp,ifr:rng(p.invulnerable),riposte:rng(p.statuses.riposte||0),
   attack:p.action&&[p.action.id,p.action.phase,rng(p.action.elapsed)],
   foes:sim.enemies.map(v=>[v.uid,rng(v.x),rng(v.y),v.hp,v.action?.id,v.action?.phase]),e});
 }}finally{io.dispose();sim.dispose();}
 const parry=log.find(({e})=>e.type==='parry'),start=log.find(({n,e})=>n>=response&&response>=0&&e.actorId==='player'&&e.type==='action'&&e.phase==='start');
 const hits=log.filter(({n,e})=>n>=response&&response>=0&&e.type==='hit').map(({n,e})=>[n,e.moveId,e.targetId,e.amount]);
 return {parry,response,start,log,frames,hits};
}

it('same shoulder parry at 49.7 depth: W/S on J cannot teleport into a retired cross-step; the truthful first normal or separately paid launcher still hits',()=>{
 const reference=fight();for(const reply of ['w','s','j','hold','e'] as const){const a=fight({reply});
 expect(a.frames.slice(0,122)).toEqual(reference.frames.slice(0,122));
 expect(a.parry).toMatchObject({n:119,e:{moveId:'icecharger-0',targetId:beast}});
 expect(a.frames[121].foot).toEqual([526.66667,445,0]);expect(a.frames[121].foes[1].slice(0,4)).toEqual([beast,603.76629,395.2961,205]);
 expect(a.start).toMatchObject({n:130,e:{moveId:reply==='e'?'sky_break':'ground_1'}});
 expect(a.hits[0]).toEqual([146,reply==='e'?'sky_break':'ground_1',beast,reply==='e'?122:71]);
 expect(a.log.some(({e})=>e.moveId==='riposte')).toBe(false);}
});
it('real footwork before catching the charge gets a real pursuit counter; holding W/S on the attack edge cannot invent a second kind or refund the guard',()=>{
 for(const lean of [-21,-11]){const r=fight({lean,guard:118});for(const reply of ['w','s','hold'] as const){
 const a=fight({lean,guard:118,reply});expect(a.parry?.e.targetId).toBe(beast);
 expect(a.start?.e).toMatchObject(lean===-21?{moveId:'riposte',text:'趁隙反击'}:{moveId:'ground_1',text:'探锋'});expect(a.hits).toEqual(r.hits);
 expect(a.hits[0]).toEqual(lean===-21?[154,'riposte',beast,111]:[152,'ground_1',beast,71]);expect(a.frames[a.hits[0][0] as number].foes[1][3]).toBe(lean===-21?94:134);
 }}
});
it('premature or backward guard never mints a counter; a real hit-confirmed guard still admits the ordinary near counter',()=>{
 for(const a of [fight({guard:100,reply:'w',dry:true}),fight({away:true,reply:'w',dry:true})]){
 expect(a.parry).toBeUndefined();expect(a.response).toBe(122);expect(a.log.some(({e})=>e.moveId==='riposte')).toBe(false);}
 const a=fight({lean:-21,guard:118});expect(a.parry?.e.targetId).toBe(beast);
 expect(a.start?.e.text).toBe('趁隙反击');expect(a.hits[0]).toEqual([154,'riposte',beast,111]);
});
