import {expect,it} from 'vitest';
import {districtFoes} from '../../src/data/districtRoster';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT,type CombatEvent,type InputFrame} from '../../src/shared/types';

function arena(id:keyof typeof districtFoes,x:number,enemyX:number){
 const player=Campaign.newGame('swordsman','standard',null).getLoadout();
 return new CombatSystem({player,difficulty:'standard',seed:111,width:1574,spawn:{x,y:445},
  enemies:[{id:'district/mob',definition:districtFoes[id],x:enemyX,y:445,pack:0,authoredMoves:true}]});
}
function frames(sim:CombatSystem,n:number,read:(i:number)=>Partial<InputFrame>=()=>({})){
 const events:CombatEvent[]=[];for(let i=0;i<n;i++){
  sim.update(1/60,{...EMPTY_INPUT,...read(i)});events.push(...sim.drainEvents());
 }return events;
}
it('背瓮炭鬼会在原地完成一次爆燃；退出承诺范围确实无伤且可清房',()=>{
 const s=arena('ember_pot',444,539);
 try {
  let left=220;while(left--&&!s.snapshot.zones.some(z=>z.detonation))frames(s,1);
  const cue=s.snapshot.zones.find(z=>z.detonation);expect(cue).toBeDefined();
  const ev=frames(s,165,i=>i<45?{x:-1}:{});
  expect(ev.filter(e=>e.kind==='detonation'&&e.phase==='burst')).toHaveLength(1);
  expect(ev.find(e=>e.phase==='burst'&&e.kind==='detonation')).toMatchObject({x:cue!.x,y:cue!.y,radius:94});
  expect(ev.some(e=>e.type==='hit'&&e.targetId==='player')).toBe(false);
  expect(ev.filter(e=>e.type==='clear')).toHaveLength(1);
 }finally{s.dispose();}
});
it('钉旗盾卒同一普通首剑：正面被盾格开，未及转向的背面完整受击',()=>{
 const front=arena('flag_buckler',444,526),rear=arena('flag_buckler',610,526);
 const slash={light:true,lightPressed:true};
 try{
  const a=frames(front,25,i=>i===0?slash:{}).find(e=>e.type==='hit'&&e.targetId==='district/mob');
  const b=frames(rear,25,i=>i===0?{x:-1}:i===1?{...slash,x:-1}:{}).find(e=>e.type==='hit'&&e.targetId==='district/mob');
  expect(a).toMatchObject({data:{blocked:true,impact:'guard'}});
  expect(b).toMatchObject({data:{blocked:false}});expect(b!.amount!).toBeGreaterThan(4*a!.amount!);
 }finally{front.dispose();rear.dispose();}
});
