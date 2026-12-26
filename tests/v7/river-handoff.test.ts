import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {riverBrief} from '../../src/domain/riverWatch';
import {content} from '../../src/data/content';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {resultRoutes} from '../../src/ui/resultRoutes';
import {riverBellPoint} from '../../src/game/scenes/riverBell';

function clear(c:Campaign){
  for(const a of c.spawns().sort((a,b)=>a.pack-b.pack))expect(c.recordKill(a.id)).toBe(true);
}
function start(){
  const memory=new Map<string,string>();
  const disk={getItem:(id:string)=>memory.get(id)??null,setItem:(id:string,text:string)=>{memory.set(id,text);}};
  const c=Campaign.newGame('swordsman','standard',disk);
  expect(c.acceptQuest('q1','keeper')).toBe(true);
  expect(c.enterDungeon('rootcourt')).toBe(true);
  clear(c);expect(c.enterRoom('kiln')).toBe(true);clear(c);
  expect(c.answerRiver(0,'answer')).toBe(true);
  expect(c.enterRiverRescue(0)).toBe(true);
  return {c,disk};
}
function escort(c:Campaign){
  const room=c.currentRoom()!,first=room.objects![0],last=room.objects![1];
  expect(c.riverObjective()?.target).toBe(first.id);
  expect(c.inspectObject(first.id,first)).toBe(true);
  clear(c);
  expect(c.riverObjective()?.target).toBeUndefined();
  expect(c.inspectObject(last.id,last)).toBe(false);
  for(let i=0;i<90&&!c.currentEscortDone();i++)c.advanceEscort(.1,c.currentEscortX()!,445,false);
  expect(c.riverObjective()?.target).toBe(last.id);
  expect(c.inspectObject(last.id,last)).toBe(true);
  expect(c.riverObjective()?.target).toBeUndefined();
}
describe('渡铃现场与主线交接',()=>{
  it('第一步前就有接应位置，遇敌停步和读档不会放行终点',()=>{
    const {c,disk}=start();
    const [bell,plank]=c.currentRoom()!.objects!;
    expect(c.inspectObject(bell.id,bell)).toBe(true);
    expect(c.advanceEscort(.1,490,445,true)).toBe(false);
    const loaded=Campaign.load(disk)!;
    expect(loaded.currentEscortX()).toBeGreaterThan(0);
    expect(loaded.riverObjective()?.target).toBeUndefined();
    expect(loaded.inspectObject(plank.id,plank)).toBe(false);
    const loss=loaded.finishRun('death')!;
    expect(resultRoutes(loaded,loss).retry.detail).toContain('重新清场');
    expect(loaded.state.inventory.ferry_token).toBeUndefined();
    expect(riverBrief(loaded.state,'belltower')?.prior?.location).toBe('废弃炭窑');
  });
  it('回到真铃旁，离出口尚有距离，旧主线与已送达的奖励分开结算',()=>{
    const {c,disk}=start();
    escort(c);expect(c.enterRoom('river-1-landing')).toBe(true);escort(c);
    const sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',width:1340,enemies:[],spawn:{x:1200,y:450}});
    try{expect(c.enterRoom('kiln',sim.checkpoint())).toBe(true);}finally{sim.dispose();}
    const loaded=Campaign.load(disk)!,width=loaded.currentRoom()!.width??1280;
    const landing=loaded.state.run!.checkpoint!.player;
    expect(Math.abs(landing.x-riverBellPoint('rootcourt',width).x)).toBeLessThan(115);
    expect(width-103-landing.x).toBeGreaterThan(116);
    expect(loaded.state.run!.path).toEqual(['path','kiln']);
    expect(loaded.doorOpen('chief')).toBe(true);
    expect(loaded.state.quests.q1).toBe('active');
    expect(loaded.state.inventory.ferry_token).toBe(1);
    expect(riverBrief(loaded.state,'rootcourt')).toBeUndefined();
    const loss=loaded.finishRun('death')!;
    expect(resultRoutes(loaded,loss).retry.detail).toContain('信物仍在');
    expect(loaded.retryRun()).toBe(true);clear(loaded);expect(loaded.enterRoom('kiln')).toBe(true);clear(loaded);
    expect(loaded.enterRiverRescue(0)).toBe(false);
    expect(loaded.state.inventory.ferry_token).toBe(1);
    expect(loaded.state.run!.earned.drops.ferry_token).toBeUndefined();
  });
  it('绳索只扫同线，炉火按纵深距离命中，远处和无效操作没有收益',()=>{
    for(const prop of ['vent','cable'] as const){
      const c=Campaign.newGame('swordsman','standard',null);
      const sim=new CombatSystem({player:c.getLoadout(),difficulty:'standard',width:1340,spawn:{x:510,y:400},
        enemies:[[608,400],[519,490],[756,400],[874,492]].map(([x,y],i)=>({id:'g'+i,definition:content.enemies.ashbone,pack:0,x,y}))});
      try{
        const hp=()=>sim.enemies.map(e=>e.hp);
        const before=hp();
        expect(sim.releaseRig(prop,999,400)).toBe(false);
        expect(sim.releaseRig(prop,NaN,400)).toBe(false);
        expect(hp()).toEqual(before);
        expect(sim.releaseRig(prop,510,400)).toBe(true);
        expect(hp().map((v,i)=>v<before[i])).toEqual(prop==='vent'?[true,true,false,false]:[true,false,true,false]);
        expect(sim.drainEvents().filter(e=>e.type==='hit')).toHaveLength(2);
      }finally{sim.dispose();}
    }
  });
});
