import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {content} from '../../src/data/content';
import {freshState} from '../../src/domain/progression';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {restoreCampaign} from '../../src/save/migrate';
import {SAVE_KEY} from '../../src/save/storage';
import {HUD} from '../../src/ui/HUD';
import {CombatHotbar} from '../../src/ui/CombatHotbar';
import {runtime} from '../../src/game/Runtime';
import {BossMechanic} from '../../src/ui/EncounterReadout';
import {bossSignal,fieldBossWarning} from '../../src/ui/bossReadout';
import {shortRitualCue} from '../../src/shared/battlePrompts';

function memory(){
 const data=new Map<string,string>();
 return {getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
}
it('clears three actual combat rooms, never counting waves, re-entry or reloads; the fourth room starts folded',()=>{
 const store=memory();let c=Campaign.create('swordsman','standard',store);
 const start=()=>{
  const town=c.currentTown(),hostId=content.quests.q1.host,host=town.peoplePositions[hostId];
  if(c.missionStatus('q1')==='available'){c.setTownPosition(host.x,host.y);expect(c.acceptQuest('q1',hostId)).toBe(true);}
  expect(c.enterDungeon('rootcourt')).toBe(true);
 };
 const clear=()=>{for(const e of c.spawns())expect(c.recordKill(e.id,e.definition.id)).toBe(true);};
 const visible=()=>{
  const sim=new CombatSystem({player:c.getLoadout(),width:1600,enemies:[],difficulty:'standard'});
  const prior=runtime.campaign;runtime.campaign=c;
  try{
   return renderToStaticMarkup(createElement(HUD,{view:{...runtime.getSnapshot(),screen:'play',scene:'Dungeon',focused:true,training:false,campaign:c.state,combat:sim.snapshot}})).includes('aria-expanded="true" aria-label="折叠键位');
  }finally{runtime.campaign=prior;sim.dispose();}
 };
 start();expect(visible()).toBe(true);
 const first=c.spawns()[0];expect(c.recordKill(first.id,first.definition.id)).toBe(true);expect(c.state.hudBattles).toBe(0);
 c=Campaign.load(store)!;clear();expect(c.state.hudBattles).toBe(1);
 expect(c.recordKill(first.id,first.definition.id)).toBe(false);
 expect(c.enterRoom('kiln')).toBe(true);expect(visible()).toBe(true);
 clear();expect(c.state.hudBattles).toBe(2);
 expect(c.enterRoom('path',undefined,true)).toBe(true);expect(c.spawns()).toHaveLength(0);
 expect(c.enterRoom('kiln')).toBe(true);expect(c.state.hudBattles).toBe(2);
 expect(c.enterRoom('chief')).toBe(true);expect(visible()).toBe(true);
 clear();expect(c.state.hudBattles).toBe(3);
 c=Campaign.load(store)!;expect(c.state.hudBattles).toBe(3);
 expect(c.returnTown()).toBe(true);start();expect(visible()).toBe(false);
 clear();expect(c.state.hudBattles).toBe(3);
});
it('loads v2 without the field, uses recorded clears as a lower bound, and never writes during the read',()=>{
 const state=freshState(),store=memory();delete state.hudBattles;
 state.clears.rootcourt=4;
 const bytes=JSON.stringify(state);store.setItem(SAVE_KEY,bytes);
 const saved=Campaign.load(store)!;expect(saved.state.hudBattles).toBe(3);expect(saved.state.classId).toBe('swordsman');
 expect(store.getItem(SAVE_KEY)).toBe(bytes);
 expect(restoreCampaign({...state,hudBattles:1},null)?.hudBattles).toBe(1);
});
it('keeps detailed signals for the manual but shows only the current short floor action and expiry',()=>{
 const sim=new CombatSystem({player:Campaign.create('swordsman','standard',null).getLoadout(),width:1420,difficulty:'standard',
  enemies:[{id:'chief/chief',x:810,y:445,pack:0,chief:true,definition:content.bosses.rootwarden}]});
 try{
  const warning=fieldBossWarning('chief/chief',[{kind:'sunder',owner:'chief/chief',x:500,y:445,rx:500,ry:34,progress:.65,live:false,element:'physical',guest:'双裂穿庭 · 走出裂地或跳过  1/2',beat:1,total:2}]);
  const signal=bossSignal(sim.enemies[0],{collapse:false,inRange:false,danger:warning,executeHint:'E 处决'});
  expect(signal.text).toContain('走出裂地或跳过');
  const html=renderToStaticMarkup(createElement(BossMechanic,{signal,bell:false,tide:false,seconds:0}));
  expect(html).toContain('跳过地裂');expect(html).not.toContain('走出裂地或跳过');expect(html).not.toContain('boss-window');
  expect(shortRitualCue('双翼合围 · 夺回青旗，或立即近击')).toBe('踩青旗破阵');
  const execute=bossSignal(sim.enemies[0],{collapse:true,inRange:true,executeHint:'点交互处决 · 压轴 +20%'});
  const open=renderToStaticMarkup(createElement(BossMechanic,{signal:execute,seconds:1.15,bell:false,tide:false}));
  expect(open).toContain('立即处决');expect(open).toContain('1.2');
 }finally{sim.dispose();}
});


it('exposes route and bag in the expedition touch drawer, but not on the practice or keyboard hotbar',()=>{
 const campaign=Campaign.create('swordsman','standard',null);
 const host=content.quests.q1.host,position=campaign.currentTown().peoplePositions[host];
 campaign.setTownPosition(position.x,position.y);
 expect(campaign.acceptQuest('q1',host)).toBe(true);
 expect(campaign.enterDungeon('rootcourt')).toBe(true);
 const sim=new CombatSystem({player:campaign.getLoadout(),width:1600,enemies:[],difficulty:'standard'});
 const previous=runtime.campaign;runtime.campaign=campaign;
 try{
  const view={...runtime.getSnapshot(),screen:'play' as const,scene:'Dungeon',focused:true,training:false,campaign:campaign.state,combat:sim.snapshot};
  const markup=(touch:boolean,training=false)=>renderToStaticMarkup(createElement(CombatHotbar,{
   view:{...view,training,scene:training?'Training':view.scene},touch,drawer:true,
  }));
  const expedition=markup(true),practice=markup(true,true),keyboard=markup(false);
  for(const name of ['远征路线','行囊']){
   const label='>'+name+'</button>';expect(expedition).toContain(label);expect(practice).not.toContain(label);expect(keyboard).not.toContain(label);
  }
 }finally{runtime.campaign=previous;sim.dispose();}
});
