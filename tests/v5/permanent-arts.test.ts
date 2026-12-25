import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {content} from '../../src/data/content';

const paths=['swordsman','mage','guardian','priest','assassin','paladin','elementalist'] as const;
const codes=['KeyY','KeyU','KeyI','KeyO','KeyP','KeyG','Digit1','Digit2','Digit3','Digit4'];
it.each(paths)('%s can issue ten different combat actions on arrival without buying ranks',role=>{
 const c=Campaign.newGame(role==='elementalist'||role==='mage'?'mage':'swordsman','standard',null);
 if(role!=='swordsman'&&role!=='mage')expect(c.switchProfession(role)).toBe(true);
 const before=structuredClone(c.state),started=new Set<string>();
 for(const code of codes){
  const sim=new CombatSystem({player:c.getLoadout(),width:1510,spawn:{x:372,y:446},seed:71,difficulty:'standard',
    enemies:[{id:'front',x:487,y:446,pack:0,authoredMoves:true,definition:{...content.enemies.ashbone,hp:12000,poise:500,block:0,speed:0,moves:[]}}]});
  const device=new InputController(new EventTarget() as Window);
  try{
   device.setKey(code,true);
   const events=[];
   for(let t=0;t<135;t++){
    if(t===3)device.setKey(code,false);
    sim.update(1/60,device.sample());events.push(...sim.drainEvents());
   }
   const cast=events.find(e=>e.type==='action'&&e.actorId==='player'&&e.phase==='start');
   expect(cast?.moveId,code).toBeTruthy();
   started.add(cast!.moveId!);
   if(code==='KeyY'||code==='KeyG'&&!c.state.profession){
    expect(events.some(e=>e.type==='hit'&&e.targetId==='front'&&e.moveId===cast?.moveId),code).toBe(true);
    expect(sim.player.cooldowns[cast!.moveId!]).toBeGreaterThan(0);
   }
  }finally{device.dispose();sim.dispose();}
 }
 expect(started.size).toBe(10);
 expect(c.state).toEqual(before);
});
