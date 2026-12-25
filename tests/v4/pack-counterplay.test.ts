import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {vaultEnemy,type VaultRole} from '../../src/data/vaultEnemies';
import {districtFoes} from '../../src/data/districtRoster';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent,type EnemyDefinition,type InputFrame} from '../../src/shared/types';

const foe=(role:VaultRole)=>vaultEnemy(role,{hp:1,damage:1,speed:1});
const sentinel={...foe('sentinel'),speed:0,moves:[]};
type Unit=[definition:EnemyDefinition,x:number,y?:number];
function fight(...units:Unit[]){
  const c=Campaign.newGame('swordsman','standard',null);
  return new CombatSystem({width:1574,seed:111,player:c.getLoadout(),difficulty:'standard',spawn:{x:444,y:445},
    enemies:units.map(([definition,x,y=445],i)=>({id:'pack/'+i,x,y,pack:0,definition,authoredMoves:true}))});
}
function step(sim:CombatSystem,input:Partial<InputFrame>={}){
  sim.update(1/60,{...EMPTY_INPUT,...input});
  return sim.drainEvents();
}
function until(sim:CombatSystem,stop:(e:CombatEvent)=>boolean,limit:number,input:Partial<InputFrame>={}){
  const events:CombatEvent[]=[];
  for(let i=0;i<limit;i++){
    const frame=step(sim,input);events.push(...frame);
    if(frame.some(stop))break;
  }
  return events;
}

describe('阵形和借火',()=>{
  it.each([-1,1])('弩手不再往斜挡弩线的盾后挤，遮挡侧 %i',side=>{
    const sim=fight([foe('marksman'),740,445+side*30],[sentinel,635,445+side*35]);
    try{
      const shot=until(sim,e=>e.type==='projectile',180),tell=shot.find(e=>e.phase==='windup');
      const arrow=shot.find(e=>e.type==='projectile');
      expect(arrow?.actorId).toBe('pack/0');
      expect((arrow!.y!-445)*side).toBeLessThan(22);
      expect(arrow!.time-tell!.time).toBeGreaterThan(.4);
      expect(until(sim,e=>e.type==='hit',80,{y:side}).some(e=>e.targetId==='player'&&e.type==='hit')).toBe(false);
    }finally{sim.dispose();}
  });
  it('同侧三人只让一个绕背，队友占据另一侧后有人守正面',()=>{
    const sim=fight([foe('marauder'),569],[foe('marauder'),666,402],[foe('marauder'),707,495]);
    try{
      let peak=0,split=0;
      for(let i=0;i<270;i++){
        step(sim);
        const sides=sim.enemies.map(a=>a.x-sim.player.x);
        if(Math.min(...sides)<-24&&Math.max(...sides)>24)split++;
        peak=Math.max(peak,sim.enemies.filter(a=>a.aiState==='绕向侧翼').length);
      }
      expect(peak).toBe(1);
      expect(split).toBeGreaterThan(24);
    }finally{sim.dispose();}
  });
  it('点燃后撤出，借陶瓮撬开盾；同一把剑正面命中，不送伤害或额外击杀',()=>{
    const sim=fight([districtFoes.ember_pot,546,410],[sentinel,522]);
    try{
      const shield=sim.enemies[1],hp=shield.hp;
      until(sim,e=>e.phase==='windup',60);
      for(let i=0;i<17;i++)step(sim,{y:1});
      const fired=until(sim,e=>e.phase==='burst',100);
      expect(sim.player.hp).toBe(sim.player.maxHp);
      expect(fired.filter(e=>e.type==='kill').map(e=>e.targetId)).toEqual(['pack/0']);
      expect(shield.hp).toBe(hp);
      expect(shield.pose).toBe('hurt');
      expect(shield.stagger).toBeGreaterThan(.55);
      for(let i=0;i<17;i++)step(sim,{y:-1});
      const events=step(sim,{light:true,lightPressed:true});
      events.push(...until(sim,e=>e.type==='hit',28));
      expect(events.find(e=>e.type==='hit'&&e.targetId===shield.uid)?.data).toMatchObject({opening:true,blocked:false});
      expect(shield.hp).toBeLessThan(hp);
    }finally{sim.dispose();}
  });
  it('爆瓮只影响圈内普通敌人，出圈的玩家和圈外小怪、精英不受波及',()=>{
    const sim=fight([foe('bombardier'),535],[sentinel,575],[sentinel,535,539],[{...sentinel,tier:'elite',elite:true},620]);
    try{
      const hp=sim.player.hp;
      until(sim,e=>e.phase==='windup',60);
      const events=until(sim,e=>e.phase==='burst',100,{x:-1});
      expect(events.filter(e=>e.phase==='burst')).toHaveLength(1);
      expect(sim.player.hp).toBe(hp);
      expect(sim.enemies.slice(1).map(e=>e.stagger>0)).toEqual([true,false,false]);
      for(let i=0;i<90;i++)step(sim);
      expect(sim.enemies[1].stagger).toBe(0);
      expect(sim.enemies[1].statuses.opening).toBe(0);
    }finally{sim.dispose();}
  });
});
