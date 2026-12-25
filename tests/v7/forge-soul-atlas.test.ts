import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,expect,it} from 'vitest';
import {ASHEN_VOWS} from '../../src/data/v7Endgame';
import {Campaign} from '../../src/domain/Campaign';
import {runtime} from '../../src/game/Runtime';
import {WorldMap} from '../../src/ui/WorldMap';

const old=runtime.campaign;
afterEach(()=>{runtime.campaign=old;});

function map(c:Campaign,slug='comb'){
 const view={...runtime.getSnapshot(),campaign:c.state,mapFocus:'frontier_cross_'+slug};
 return renderToStaticMarkup(createElement(WorldMap,{view}));
}

it('在未开放的地区也能比较六项机制，预览不改城镇、装备或难度',()=>{
 const c=runtime.campaign=Campaign.newGame('mage','explore',null);
 const before=structuredClone(c.state);
 const html=map(c);
 expect(html).toContain('蜂尾三针');
 expect(html).toContain('普攻末击命中');
 expect(html.match(/data-soul-target=/g)).toHaveLength(5);
 expect(html).toContain('data-soul-target="pendulum" data-available="false"');
 expect(html).toContain('招架追击');
 expect(html).toContain('满命中');
 expect(html).toContain('精准闪避');
 expect(html).toContain('震起小怪');
 expect(html).toContain('背后斩返');
 expect(html.match(/id="enterDungeon"[^>]*>/)?.[0]).toContain('disabled');
 expect(c.state).toEqual(before);
});

it('蜂场连续首通、重刷、再锻之后，地图的本地缺额与实际余额同步',()=>{
 const c=runtime.campaign=Campaign.newGame('swordsman','standard',null);
 c.state.clears.rootcourt=1;
 expect(map(c)).toContain('首通后再战');
 for(let i=0;i<7;i++){
  expect(c.enterDungeon('frontier_cross_comb')).toBe(true);
  for(let n=0;n<8;n++){
   const room=c.currentRoom()!;
   for(const mob of c.spawns().sort((a,b)=>a.pack-b.pack))expect(c.recordKill(mob.id)).toBe(true);
   if(room.chief)break;
   for(const o of room.objects??[])expect(c.inspectObject(o.id,o)).toBe(true);
   expect(c.enterRoom(room.exits.includes('risk')?'risk':room.exits[0])).toBe(true);
  }
  expect(c.state.result?.reason).toBe('victory');
  expect(c.returnTown()).toBe(true);
  const html=map(c);
  expect(html).toContain('魂砂 '+i+' / 6');
  if(i<6)expect(html).toContain('还差 魂砂 '+(6-i));
  expect(html).toContain('本趟通关 +1');
 }
 expect(map(c)).toContain('材料已齐 · 回城可锻');
 expect(map(c,'whiteout')).toContain('还差 魂砂 6');
 const weapon=c.state.gear!.items.find(i=>i.slot==='weapon')!;
 expect(c.equipRelic(weapon.id)).toBe(true);
 expect(c.reforgeSoul(weapon.id,'comb')).toBe(true);
 expect(map(c)).toContain('还差 魂砂 6');
 expect(map(c)).toContain('生效中 · ');
});

it('切换标准与挑战后，高烬加招只在前三图标明，后三区提示当前招式的应对',()=>{
 const c=runtime.campaign=Campaign.newGame('swordsman','challenge',null);
 expect(map(c)).not.toContain('data-heat-warning');
 for(const seal of ASHEN_VOWS)c.setAshenVow(seal.id,seal.maxRank);
 expect(map(c)).toContain('20 烬 · 加招「盗蜜反蛰」');
 expect(map(c,'pendulum')).toContain('留在线内跳过铜索');
 expect(map(c,'keel')).toContain('追上移动青船心');
 for(const [slug,tell] of [['whiteout','冰下飞羽'],['sluice','烧尽钱纹'],['masque','穿镜夺影']]){
  expect(map(c,slug)).toContain('20 烬 · 提防「'+tell+'」');
  expect(map(c,slug)).not.toContain('首拍未破');
 }
 c.state.difficulty='standard';
 expect(map(c)).not.toContain('data-heat-warning');
});
