import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {runtime} from '../../src/game/Runtime';
import {Results} from '../../src/ui/Results';
import {WorldMap} from '../../src/ui/WorldMap';

const comb='frontier_cross_comb',clock='frontier_cross_pendulum';
const old=runtime.campaign;
afterEach(()=>{
 runtime.campaign=old;
 runtime.clearPanels();
 runtime.attachScene('Title',()=>{});
 runtime.setScreen('title');
});

function map(c:Campaign,mapFocus:string){
 return renderToStaticMarkup(createElement(WorldMap,{view:{...runtime.getSnapshot(),campaign:c.state,mapFocus}}));
}
function receipt(c:Campaign){
 return renderToStaticMarkup(createElement(Results,{view:{...runtime.getSnapshot(),campaign:c.state}}));
}
function finish(c:Campaign,branch:'road'|'risk'){
 for(let i=0;i<8&&c.state.route==='dungeon';i++){
  const room=c.currentRoom()!;
  for(const s of c.spawns().sort((a,b)=>a.pack-b.pack))expect(c.recordKill(s.id,s.definition.id)).toBe(true);
  for(const obj of room.objects??[])expect(c.inspectObject(obj.id,obj)).toBe(true);
  if(room.escort)for(let t=0;t<180&&!c.roomClear();t++)c.advanceEscort(.1,c.state.run!.escortX??room.escort.start,room.escort.y,false);
  expect(c.roomClear()).toBe(true);
  if(room.chief)break;
  expect(c.enterRoom(room.exits.includes(branch)?branch:room.exits[0])).toBe(true);
 }
 expect(c.finishRun()?.reason).toBe('victory');
}

it('预览炉纹不消耗任务或炉印，锁定地区仍可读分支、难度与本职业掉落提示',()=>{
 const c=runtime.campaign=Campaign.newGame('mage','explore',null);
 const before=JSON.stringify(c.state),html=map(c,comb);
 expect(html).toContain('通关「缠根庭院」开启炉纹远征');
 expect(html.match(/id="enterDungeon"[^>]*>/)?.[0]).toContain('disabled');
 expect(html).toContain('探索不获炉印');
 expect(html).toContain('续火套装 · 稀有以上');
 expect(html).toContain('锁定武器');
 expect(html).toContain('上路 6 间 · 下路 6 间');
 expect(html).toMatch(/data-dungeon="frontier_cross_comb" aria-pressed="true" tabindex="0"/i);
 expect(html).toMatch(/data-dungeon="frontier_cross_pendulum" aria-pressed="false" tabindex="-1"/i);
 expect(html).toContain('data-dungeon="rootcourt"');
 expect(html).toContain('data-dungeon="frontier_wick"');
 expect(html).not.toContain('火里飞出最后一只蜂');
 expect(html).not.toContain('女儿隔着院墙');
 expect(JSON.stringify(c.state)).toBe(before);
});

it('炉纹结算只展示本次分歧与实得猎印，换区看图不切城、不重复收奖也不擅自开战',()=>{
 const c=runtime.campaign=Campaign.newGame('swordsman','challenge',null);
 c.state.quests.q1='complete';
 c.state.clears.rootcourt=1;
 c.state.clears.belltower=1;
 expect(c.enterDungeon(comb)).toBe(true);
 finish(c,'risk');
 const calls:string[]=[];
 runtime.attachScene('Results',id=>calls.push(id));
 runtime.setScreen('results');
 const output=receipt(c);
 expect(output).toContain('data-forge-outcome="risk"');
 expect(output).toContain('点亮续火炉印 · 猎印 +1');
 expect(output).toContain('火里飞出最后一只蜂');
 expect(output).not.toContain('女儿隔着院墙');
 expect(output).toContain('data-scout="'+clock+'"');
 const original=c.state.result;
 runtime.scoutFromResults('frontier_cross_keel');
 runtime.scoutFromResults('frontier_rope');
 expect(calls).toEqual([]);
 expect(c.state.result).toBe(original);
 runtime.scoutFromResults(clock);
 runtime.scoutFromResults(clock);
 expect(calls).toEqual(['WorldMap']);
 expect(c.state.route).toBe('town');
 expect(c.state.town).toBe('sanctuary');
 expect(c.state.run).toBeNull();
 expect(c.state.huntSeals).toBe(1);
 expect(c.state.clears[comb]).toBe(1);
 expect(runtime.getSnapshot().mapFocus).toBe(clock);
 runtime.attachScene('WorldMap',id=>calls.push(id));
 runtime.setScreen('map');
 const html=map(c,runtime.getSnapshot().mapFocus!);
 expect(html).toContain('逆摆钟楼');
 expect(html).toContain('镇祷套装 · 史诗以上');
 expect(html).toContain('锁定护符 · 猎印 +1');
 expect(html).toContain('上路 7 间 · 下路 7 间');
 expect(html).toMatch(/data-region="ashwood"[^>]*data-mark="true"/);
 expect(html.match(/id="enterDungeon"[^>]*>/)?.[0]).not.toContain('disabled');
});

it('同地二刷优先补缺，不把已持有的炉印描述为新奖励',()=>{
 const c=runtime.campaign=Campaign.newGame('mage','standard',null);
 c.state.clears.rootcourt=1;
 for(let i=0;i<2;i++){
  expect(c.enterDungeon(comb)).toBe(true);
  finish(c,'road');
  const html=receipt(c);
  expect(html).toContain('data-forge-outcome="road"');
  expect(html).toContain(i?'本地炉印已持有':'点亮续火炉印');
  expect(html).toContain('女儿隔着院墙');
  expect(html).not.toContain('猎印 +1');
  expect(c.returnTown()).toBe(true);
 }
 expect(map(c,comb)).toMatch(/续火 · 史诗以上 [2-5] \/ 5/);
});

it('主图首胜展现炉纹去向，保留剧情交付、翻牌和刻印入口，预览不会自动领取',()=>{
 const c=runtime.campaign=Campaign.newGame('swordsman','standard',null);
 expect(c.acceptQuest('q1','keeper')).toBe(true);
 expect(c.enterDungeon('rootcourt')).toBe(true);
 for(const room of ['kiln','chief']){
  for(const s of c.spawns())expect(c.recordKill(s.id,s.definition.id)).toBe(true);
  expect(c.enterRoom(room)).toBe(true);
 }
 for(const s of c.spawns())expect(c.recordKill(s.id,s.definition.id)).toBe(true);
 expect(c.finishRun()?.reason).toBe('victory');
 const before=JSON.stringify(c.state),output=receipt(c);
 expect(output).toContain('data-scout="'+comb+'"');
 expect(output).toContain('data-result-visit="keeper"');
 expect(output).toContain('data-flip-card="0"');
 expect(output).toContain('根誓刻印');
 expect(JSON.stringify(c.state)).toBe(before);
});
