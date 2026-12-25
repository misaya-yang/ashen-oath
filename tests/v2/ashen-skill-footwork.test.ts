import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {RecordedInput as InputController} from '../v6/support/replayClock';
import {footworkStrokes,frostSolePrint,SwordBrakePrint,type GroundPrint} from '../../src/game/vfx/skillFootwork';
import type {CombatEvent} from '../../src/shared/types';
import raw from './fixtures/first-rootcourt-path-entry.raw.json';

type Edge=[number,string,boolean];
const tap=(t:number,key:string):Edge[]=>[[t,key,true],[t,key,false]];
function play(job:'swordsman'|'mage',where:'Town'|'Dungeon',x:number,script:Edge[]){
 const c=where==='Dungeon'?new Campaign(structuredClone(raw) as unknown as ConstructorParameters<typeof Campaign>[0],null):
  Campaign.newGame(job,'standard',null);
 expect(c.state.classId).toBe(job);
 const sim=new CombatSystem({player:c.getLoadout(),enemies:where==='Dungeon'?c.spawns():[],
  width:c.currentRoom()?.width??1280,spawn:{x,y:445},seed:c.state.runCounter+17,difficulty:'standard'});
 if(where==='Dungeon'&&c.checkpoint())sim.restore(c.checkpoint()!);
 const input=new InputController(new EventTarget() as Window),rig=new SwordBrakePrint();
 const output:CombatEvent[]=[],steel:{p:GroundPrint;phase:string;elapsed:number}[]=[],frost:GroundPrint[]=[];
 try{
  for(let t=0;t<145;t++){
   for(const [at,key,on] of script)if(at===t)input.setKey(key,on);
   sim.update(1/60,input.sample());const f=sim.snapshot,es=sim.drainEvents();
   output.push(...es);
   const p=rig.sample(f.player,f.time);
   if(p)steel.push({p,phase:f.player.action!.phase,elapsed:f.player.action!.elapsed});
   expect(rig.sample(f.player,f.time)).toBeUndefined(); // duplicate frame/hitstop does not reprint
   for(const e of es){const v=frostSolePrint(e);if(v)frost.push(v);}
  }
  return {output,steel,frost};
 }finally{input.dispose();sim.dispose();}
}
const approach:Edge[]=[[0,'KeyD',true],[0,'KeyW',true],[18,'KeyD',false],[31,'KeyW',false]];


it('a real mage blink uses only its grounded destination, clamps the tiny wall plant and never puts a boot on the air',()=>{
 const clearly=play('mage','Town',340,tap(0,'KeyP'));
 const wall=play('mage','Town',1240,tap(0,'KeyP'));
 const air=play('mage','Town',340,[...tap(0,'Space'),...tap(7,'KeyP')]);
 for(const [trial,style] of [[clearly,'ice-sole'],[wall,'ice-wall']] as const){
  const e=trial.output.find(e=>e.phase==='blink'&&e.moveId==='rime_step')!;
  expect(trial.frost).toEqual([{x:e.targetX,y:e.targetY,time:e.time,style,dx:1,dy:0}]);
  expect(trial.output.filter(e=>e.type==='hit')).toEqual([]);
  const a=footworkStrokes(trial.frost[0],e.time+.035,true);
  expect(a.length).toBe(style==='ice-wall'?2:4);
  expect(a.every(v=>v.points.every(p=>Math.abs(p.x-e.targetX!)<32))).toBe(true);
  expect(footworkStrokes(trial.frost[0],e.time+.31,true)).toEqual([]);
 }
 const receipt=air.output.find(e=>e.phase==='blink'&&e.moveId==='rime_step')!;
 expect(receipt.z).toBeGreaterThan(15);expect(air.frost).toEqual([]);
 expect(frostSolePrint({...receipt,z:0,data:{...receipt.data,targetZ:NaN}})).toBeUndefined();
});
