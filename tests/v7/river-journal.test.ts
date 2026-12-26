import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {runtime} from '../../src/game/Runtime';
import {ChronicleJournal} from '../../src/ui/ChronicleJournal';

afterEach(()=>{
 runtime.campaign=null;
 runtime.setScreen('title');
});
it('shows the main handover beside the pinned side trip and ignores stale completed pins',()=>{
 const c=Campaign.newGame('swordsman','standard',null);
 runtime.campaign=c;
 runtime.attachScene('Town',()=>{});
 runtime.setScreen('play');
 expect(c.acceptQuest('q1','keeper')).toBe(true);
 expect(c.enterDungeon('rootcourt')).toBe(true);
 for(const dest of ['kiln','chief',null]){
  for(const foe of c.spawns())expect(c.recordKill(foe.id)).toBe(true);
  if(dest)expect(c.enterRoom(dest)).toBe(true);
 }
 expect(c.returnTown()).toBe(true);
 const point=c.currentTown().peoplePositions.keeper;
 c.setTownPosition(point.x,point.y);
 expect(c.reportQuest('q1','keeper')).toBe(true);
 const render=()=>{
  runtime.publish();
  return renderToStaticMarkup(createElement(ChronicleJournal,{view:runtime.getSnapshot()}));
 };
 c.state.trackedQuest='q1';
 const recovered=render();
 expect(recovered).not.toContain('已完成 · 正在追踪');
 expect(recovered).toContain('data-next-desk="q2"');
 const desk=c.currentTown().peoplePositions['board']??c.currentTown().board;
 c.setTownPosition(desk.x,desk.y);
 expect(c.acceptQuest('bridge_keys','board')).toBe(true);
 expect(c.trackQuest('bridge_keys')).toBe(true);
 const side=render();
 expect(side).toContain('data-next-desk="q2"');
 expect(side).toContain('data-next-map="sevenbridge"');
 expect(c.state.trackedQuest).toBe('bridge_keys');
});
