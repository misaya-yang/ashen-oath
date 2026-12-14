import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {InputController} from '../../src/game/combat/bindings';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {bossReadout} from '../../src/ui/bossReadout';
import type {ActorViewState,ClassId,CombatEvent} from '../../src/shared/types';

const STEP=1/60;
const tap=(input:InputController,key:string)=>{input.setKey(key,true);input.setKey(key,false);};

it('mage normals publish their actual fire, frost and lightning marks, then inject all three into the paid cast',()=>{
 const c=Campaign.create('mage','standard',null),input=new InputController(new EventTarget() as Window);
 const sim=new CombatSystem({player:c.getLoadout(),width:1280,difficulty:'standard',spawn:{x:285,y:445},enemies:[{
  id:'bone',definition:{...content.enemies.ashbone,hp:1800,speed:0,moves:[],poise:1000},x:445,y:445,pack:0,
 }]});
 const hits:string[]=[],marked:unknown[]=[];let next=0,castAt=-1,infusion,restored:unknown,interrupted=false;
 try{
  for(let tick=0;tick<360;tick++){
   if(tick===next&&hits.length<3)tap(input,'KeyJ');
   if(tick===castAt)tap(input,'KeyU');
   sim.update(STEP,input.sample());
   for(const e of sim.drainEvents()){
    const expected=['mage_spark','mage_twin','mage_orb'][hits.length];
    if(e.type==='hit'&&e.actorId==='player'&&e.targetId==='bone'&&e.moveId===expected&&!e.data?.secondary){
    hits.push(e.moveId!);marked.push([...sim.snapshot.mageMarks!]);
    if(hits.length<3)next=tick+1;else castAt=tick+1;
   }
   }
   if(castAt>=0&&tick>=castAt){
    infusion=sim.snapshot.mageInfusion;
    if(infusion){
     sim.hit(sim.player,{attacker:sim.enemies[0],move:'ashbone-0',dir:-1,element:'physical',amount:12,poise:0,knock:0});
     interrupted=sim.drainEvents().some(e=>e.type==='action'&&e.moveId==='cinder_bolt'&&e.phase==='interrupted');
     restored=[...sim.snapshot.mageMarks!];break;
    }
   }
  }
 }finally{input.dispose();sim.dispose();}
 expect(hits).toEqual(['mage_spark','mage_twin','mage_orb']);
 expect(marked).toEqual([['fire'],['fire','frost'],['fire','frost','lightning']]);
 expect(infusion).toMatchObject({moveId:'cinder_bolt',name:'灯芯火',marks:['fire','frost','lightning']});
 expect(interrupted).toBe(true);expect(restored).toEqual(['fire','frost','lightning']);
});

function bossExecution(who:ClassId){
 const c=Campaign.create(who,'standard',null),bossId='chief/chief';
 const sim=new CombatSystem({player:c.getLoadout(),width:1420,difficulty:'standard',seed:8,spawn:{x:445,y:445},enemies:[{
  id:bossId,definition:content.bosses.rootwarden,x:540,y:445,pack:0,chief:true,
 }]});
 const input=new InputController(new EventTarget() as Window),boss=sim.enemies[0],events:CombatEvent[]=[];
 try{
  sim.hit(boss,{attacker:sim.player,move:'sky_break',dir:1,element:who==='mage'?'lightning':'sword',amount:32,poise:300,heavy:true});
  events.push(...sim.drainEvents());
  for(let tick=0;tick<96;tick++){
   if(tick===17)tap(input,'KeyE');
   sim.update(STEP,input.sample());events.push(...sim.drainEvents());
  }
  const start=events.find(e=>e.type==='action'&&e.actorId==='player'&&e.moveId==='boss_execute'&&e.phase==='start');
  const strike=events.find(e=>e.type==='action'&&e.actorId==='player'&&e.moveId==='boss_execute'&&e.phase==='strike');
  const hit=events.find(e=>e.type==='hit'&&e.actorId==='player'&&e.moveId==='boss_execute'&&e.targetId===bossId);
  return {events,start,strike,hit,boss,player:sim.player};
 }finally{input.dispose();}
}
it('both classes use the same earned boss window but keep their own real execution presentation',()=>{
 for(const who of ['swordsman','mage'] as const){
  const run=bossExecution(who);
  expect(run.events.some(e=>e.type==='message'&&e.kind==='poise-break'&&e.targetId==='chief/chief')).toBe(true);
  expect(run.start?.text).toBe(who==='mage'?'星锁破誓':'破誓处决');
  // V4 restores poise on execution. The boss can step away before the 96-frame observation ends.
  expect(run.hit).toMatchObject({targetX:540,targetY:445});
  expect(run.strike).toMatchObject({kind:who==='mage'?'beam':'heavy',element:who==='mage'?'lightning':'sword',targetX:run.hit!.targetX,targetY:run.hit!.targetY});
  expect(run.hit).toMatchObject({element:who==='mage'?'lightning':'sword'});
  expect(run.hit?.data?.feel).toBe('break');expect(run.hit!.amount!).toBeGreaterThan(170);
  expect(run.boss.statuses.bossCollapse).toBe(0);
 }
});
it('boss readout names the actual transition and committed startup without hiding a real opening',()=>{
 const action={id:'chop_triple',name:'断木三连',kind:'combo',phase:'startup' as const,elapsed:.1,duration:1,startup:.5,active:.2,recovery:.3,dir:1 as const,hit:false,progress:.1};
 const base={phase:2,stagger:0,statuses:{},action} satisfies Partial<ActorViewState>&Pick<ActorViewState,'phase'|'stagger'|'statuses'>;
 expect(bossReadout({...base,statuses:{bossTransition:1}},'寄生王冠')).toBe('誓相更迭 · 寄生王冠');
 expect(bossReadout({...base,statuses:{bossTransition:1,opening:1}},'寄生王冠')).toBe('誓相更迭 · 寄生王冠');
 expect(bossReadout(base,'寄生王冠')).toBe('断木三连 · 起势');
 expect(bossReadout({...base,statuses:{opening:1}},'寄生王冠')).toBe('露出破绽 · 现在反击');
});
