import {expect,it} from 'vitest';
import {chronicles} from '../../src/data/chronicles';
import {frontierScene} from '../../src/game/animation/frontierScenery';
import {Campaign} from '../../src/domain/Campaign';
import {restoreCampaign} from '../../src/save/migrate';
import {gearFromRun} from '../../src/domain/gear';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {EMPTY_INPUT} from '../../src/shared/types';

function resume(c:Campaign){
 const s=restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!;
 expect(s.route).toBe('dungeon');
 return new Campaign(s,null);
}
function clear(c:Campaign){
 for(const enemy of c.spawns().sort((a,b)=>a.pack-b.pack)){
  expect(c.recordKill(enemy.id,enemy.definition.id)).toBe(true);
  expect(c.recordKill(enemy.id)).toBe(false);
 }
 const room=c.currentRoom()!;
 for(const item of room.objects??[]){
  expect(c.roomClear()).toBe(false);
  expect(c.inspectObject(item.id,item)).toBe(true);
 }
 const e=room.escort;
 if(e)for(let i=0;i<150&&!c.roomClear();i++)c.advanceEscort(.1,c.state.run!.escortX??e.start,e.y,false);
 expect(c.roomClear()).toBe(true);
}
for(const branch of ['road','risk']){
 it.each(chronicles)('$name '+branch+' 门后锁路、读档、守将与结算',site=>{
  let c=Campaign.newGame('mage','standard',null);
  for(let i=1;i<site.chapter;i++)c.state.quests['q'+i]='complete';
  expect(c.travelTown(site.town)).toBe(true);
  expect(c.enterDungeon(site.id)).toBe(false);
  c.state.clears[site.requiresClear]=1;
  expect(c.enterDungeon(site.id,'challenge')).toBe(true);
  const visited=new Set<string>();
  for(let n=0;n<9;n++){
   const room=c.currentRoom()!;
   expect(frontierScene(room.sceneId)?.sky).toBeTruthy();
   visited.add(room.key);
   if(room.chief)break;
   expect(c.finishRun('victory')).toBeNull();
   clear(c);
   const target=room.exits.length>1?branch:room.exits[0];
   expect(c.enterRoom(target)).toBe(true);
   if(target===branch){
     clear(c);
     expect(c.enterRoom(room.key,undefined,true)).toBe(true);
     c=resume(c);
     expect(c.enterRoom(branch==='risk'?'road':'risk')).toBe(false);
     expect(c.enterRoom(branch)).toBe(true);
   }
   c=resume(c);
  }
  expect(visited.size).toBe(7);
  expect(c.spawns().length).toBe(branch==='road'?3:1);
  const duel=new CombatSystem({...c.roomBattle(),player:c.getLoadout(),width:1610,difficulty:"challenge",spawn:{x:310,y:444}});
  const chief=duel.enemies.find(f=>f.boss)!;
  let attacks=0;
  for(let f=0;f<360;f++){
   duel.update(1/60,EMPTY_INPUT);
   attacks+=duel.drainEvents().filter(e=>e.actorId===chief.uid&&e.phase==='strike').length;
  }
  expect(attacks).toBeGreaterThan(0);duel.dispose();
  clear(c);
  const r=c.finishRun('victory')!;
  const items=gearFromRun(c.state.gear,r.runId);
  expect(items).toHaveLength(1);
  expect(items[0].setId).toBe(site.set);
  if(branch==='risk')expect(items[0].slot).toBe(site.preferred);
  c.finishRun('victory');
  expect(c.state.clears[site.id]).toBe(1);
 });
}
