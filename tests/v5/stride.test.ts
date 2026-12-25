import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {skillVaultFrame} from '../../src/game/animation/skillVaultArt';
import {strideWeight,transferWeight} from '../../src/game/animation/stride';
import {EMPTY_INPUT} from '../../src/shared/types';

it.each(['priest','assassin','paladin','guardian','elementalist'] as const)('%s 换脚时重心连续，两侧支撑脚均回落地面',job=>{
 const cycle=Array.from({length:241},(_,index)=>strideWeight(job,index/240,1));
 const rising=cycle.filter((p,i)=>i&&i<240&&p.rise>cycle[i-1].rise&&p.rise>cycle[i+1].rise);
 expect(rising).toHaveLength(2);
 expect(Math.max(...cycle.map(p=>p.rise))).toBeLessThan(4);
 expect(Math.min(...cycle.map(p=>p.rise))).toBeCloseTo(0);
 for(let i=1;i<cycle.length;i++)expect(Math.abs(cycle[i].rise-cycle[i-1].rise)).toBeLessThan(.12);
});

it.each(['priest','assassin'] as const)('%s 普攻包含预备、发力、回收和换握动作，起手及命中接缝不跳角度',job=>{
 const c=Campaign.newGame('swordsman','standard',null);
 c.switchProfession(job);
 const sim=new CombatSystem({player:c.getLoadout(),width:1480,difficulty:'standard',enemies:[]});
 const poses=new Set<number>();
 try{
  for(let n=0;n<32;n++){
   sim.update(1/60,{...EMPTY_INPUT,lightPressed:n===0});
   const act=sim.player.action;
   if(!act)continue;
   poses.add(skillVaultFrame(sim.player)!.frame);
   const at=(t:number)=>transferWeight(t,act.startup,act.active,act.recovery,[-.08,.10,.06]);
   for(const edge of [act.startup,act.startup+act.active]){
    expect(at(edge-1e-6).turn).toBeCloseTo(at(edge+1e-6).turn,4);
    expect(at(edge-1e-6).press).toBeCloseTo(at(edge+1e-6).press,4);
   }
  }
  expect(poses.size).toBeGreaterThanOrEqual(5);
 }finally{sim.dispose();}
});
