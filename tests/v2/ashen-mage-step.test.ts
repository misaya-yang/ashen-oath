import {describe,expect,it} from 'vitest';
import {content} from '../../src/data/content';
import {currentLoadout,freshState} from '../../src/domain/progression';
import {frostStepLanding,mageClip,samplePaintedMage} from '../../src/game/animation/mageRig';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {RecordedInput as InputController} from '../v6/support/replayClock';
import type {CombatEvent,EnemySpawn} from '../../src/shared/types';

const dt=1/60;
function keyboard(sim:CombatSystem){
  const input=new InputController(new EventTarget() as Window);
  return {set:(code:string,down:boolean)=>input.setKey(code,down),tap(...codes:string[]){
    for(const c of codes)input.setKey(c,true);
    for(const c of codes.slice().reverse())input.setKey(c,false);
  },step(){sim.update(dt,input.sample());return sim.drainEvents();},dispose(){sim.dispose();input.dispose();}};
}
const practice=(id:string,x:number,y:number):EnemySpawn=>({id,x,y,pack:0,
  definition:{...content.enemies.ashbone,speed:0,moves:[],block:0,hp:650,poise:999}});
const pSkill=content.skills.rime_step;

describe('折镜步 F：动作与定向换道是同一步',()=>{
  
  
  it('空中折镜按真实离地高度画，不能假装踩到冰地面或把玩家拉回地面',()=>{
    const sim=new CombatSystem({player:currentLoadout(freshState('mage')),width:1420,difficulty:'standard',seed:23,
      enemies:[practice('far',950,490)],spawn:{x:530,y:445}});
    const input=keyboard(sim);
    try{
      input.tap('Space');for(let i=0;i<11;i++)input.step();
      input.tap('KeyD','KeyP');let frame:CombatEvent|undefined;
      for(let i=0;i<8&&!frame;i++)frame=input.step().find(e=>e.moveId==='rime_step'&&e.phase==='blink');
      expect(frame).toBeDefined();
      expect(frame!.z).toBeGreaterThan(50);
      expect(frame!.data?.targetZ).toBe(frame!.z);
      expect(frame!.targetX!-frame!.x!).toBeCloseTo(pSkill.distance!,7);
      const p=sim.player,pose=samplePaintedMage(p,mageClip(p),0);
      expect(pose).toMatchObject({sheet:{id:'jump'},index:1,physicalZ:true});
      expect(p.z).toBeCloseTo(frame!.z!,8);
    }finally{input.dispose();}
  });
});

