import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {restoreCampaign} from '../../src/save/migrate';
import {nightHunts} from '../../src/data/nightHunts';
import {gearFromRun} from '../../src/domain/gear';
import {frontierScene} from '../../src/game/animation/frontierScenery';
import {delveDungeon,deployDelve,newDelve,readDelve} from '../../src/data/delves';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT} from '../../src/shared/types';

function resume(c:Campaign){
 const game=new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
 expect(game.currentRoom()?.key).toBe(c.currentRoom()?.key);
 expect(game.spawns().map(e=>e.id)).toEqual(c.spawns().map(e=>e.id));
 return game;
}
function clear(c:Campaign){
 for(const e of c.spawns().sort((a,b)=>a.pack-b.pack)){
   expect(c.recordKill(e.id,e.definition.id)).toBe(true);
 }
 for(const obj of c.currentRoom()!.objects??[]){
   expect(c.inspectObject(obj.id,obj)).toBe(true);
 }
 expect(c.roomClear()).toBe(true);
}
it.each([0,1,2,3,4,5])('第 %i 军逐席解锁，拔旗改变关底编队，猎印只领一次',army=>{
 let c=Campaign.newGame('swordsman','standard',null);
 const group=nightHunts.filter(h=>h.army===army);
 for(let i=1;i<group[0].chapter;i++)c.state.quests['q'+i]='complete';
 c.state.clears[group[0].parent]=1;
 expect(c.travelTown(group[0].town)).toBe(true);
 expect(group.filter(h=>c.canEnter(h.id))).toHaveLength(3);
 expect(c.enterDungeon(group.at(-1)!.id)).toBe(false);
 for(const h of group){
  for(let visit=0;visit<=1;visit++){
   const ward=!visit&&h.deep,previous=c.state.huntSeals??0;
   expect(c.enterDungeon(h.id,'challenge')).toBe(true);
   for(let i=0;i<10&&!c.currentRoom()?.chief;i++){
    const r=c.currentRoom()!;
    expect(frontierScene(r.sceneId)?.sky).toBeTruthy();
    clear(c);
    expect(c.enterRoom(ward&&r.exits.includes('ward')?'ward':r.exits[0])).toBe(true);
    if(r.key==='ward')c=resume(c);
   }
   c=resume(c);
   expect(c.spawns().map(e=>e.definition.id)).toContain(h.id);
   expect(c.spawns().length).toBe(h.deep&&!ward?3:1);
   clear(c);
   const result=c.finishRun('victory')!;
   expect(result.reason).toBe('victory');
   const spoils=gearFromRun(c.state.gear,result.runId);
   expect(spoils).toHaveLength(1);
   if(ward)expect(spoils[0].slot).toBe(h.preferred);
   expect(c.state.huntSeals).toBe(previous+(visit?0:h.rank===7?3:1));
   expect(c.returnTown()).toBe(true);
  }
 }
 expect(c.state.huntSeals).toBe(10);
});

it('无尽随机首领可重现，整轮无重复，旧合约保留旧池，上下侧卫没有报酬',()=>{
 const rounds:number[][]=[];
 for(const serial of [1,2]){
  const start=newDelve('endless',serial);
  if(start.mode!=='endless')throw Error('mode');
  const seen=new Set<string>(),order:number[]=[];
  for(let wave=5;wave<=285;wave+=5){
   const run={...start,wave},d=delveDungeon(run,'sanctuary');
   const back=readDelve(JSON.parse(JSON.stringify(run)))!;
   const restored=delveDungeon(back,'sanctuary');
   const list=deployDelve(back,restored,restored.rooms[0],[],{difficulty:'challenge',level:20});
   expect(list[0].definition.id).toBe(d.boss);
   expect(list[0].definition.boss).toBe(true);
   expect(seen.has(list[0].definition.id)).toBe(false);
   seen.add(list[0].definition.id);order.push(list[0].definition.hp);
   for(const reserve of list.slice(1)){
     expect(reserve.definition.reward).toBe(0);
     expect(reserve.definition.xp).toBe(0);
   }
   expect(list.length).toBe(wave<15?1:wave<25?2:3);
   const legacy=readDelve({...run,gauntlet:undefined})!;
   expect(delveDungeon(legacy,'sanctuary').boss).toMatch(/^vault-/);
  }
  expect(seen.size).toBe(57);rounds.push(order);
 }
 expect(rounds[0]).not.toEqual(rounds[1]);
});

it('迟滞才落火印，火印不跟随玩家，离开后能让亲自追进来的首领反噬',()=>{
 const trip=newDelve('endless',24);
 if(trip.mode!=='endless')throw Error('mode');
 const run={...trip,wave:20},d=delveDungeon(run,'sanctuary');
 const [leader]=deployDelve(run,d,d.rooms[0],[],{difficulty:'challenge',level:20});
 function play(mode:'stand'|'lure'|'run'){
   const c=Campaign.newGame('mage','challenge',null);c.state.level=20;
   // Exclude weapon damage to isolate the floor hazard. No field or
   // combat flags are injected, including after a checkpoint restore.
   const def={...leader.definition,moves:[],graph:undefined,speed:0};
   const sim=new CombatSystem({player:c.getLoadout(),width:1650,difficulty:'challenge',spawn:{x:651,y:445},
     enemies:[{...leader,definition:def,x:740,y:446}]});
   const initial=sim.checkpoint();sim.restore(initial);
   const x=new Set<number>();let warned=false;
   for(let n=0;n<134;n++){
     const sigil=sim.snapshot.field?.marks.find(m=>m.kind==='pyre');
     if(sigil){warned=true;x.add(sigil.x);}
     sim.update(1/60,{...EMPTY_INPUT,x:mode==='run'||mode==='lure'&&warned?-1:0});
   }
   const harm=sim.player.maxHp-sim.player.hp,reflected=sim.enemies[0].maxHp-sim.enemies[0].hp;
   const seal=sim.player.statuses.ashSeal??0;
   sim.dispose();return {harm,reflected,seal,x:[...x]};
 }
 const stand=play('stand'),lure=play('lure'),runAway=play('run');
 expect(stand.harm).toBeGreaterThan(0);expect(stand.seal).toBeGreaterThan(5);
 expect(lure.x).toEqual(stand.x);expect(lure.x).toHaveLength(1);
 expect(lure.reflected).toBeGreaterThan(0);expect(lure.harm).toBe(0);
 expect(runAway.x).toEqual([]);expect(runAway.harm).toBe(0);
});
