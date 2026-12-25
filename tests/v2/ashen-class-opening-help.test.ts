/** Fresh standard careers, official Q1 route and normal InputController commands, then real Help SSR. */
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {InputController} from '../../src/game/combat/bindings';
import {runtime,type UiState} from '../../src/game/Runtime';
import type {ClassId,CombatEvent} from '../../src/shared/types';
import {Panels} from '../../src/ui/Panels';

const directions=['KeyW','KeyS','KeyD'] as const;
const labelledSword=['W + I','S + I','A / D + I','踏盾踢','突进重刺'];
function fresh(hero:ClassId,field:boolean){
 let raw:string|null=null;
 const disk={getItem:()=>raw,setItem:(_k:string,s:string)=>{raw=s;}};
 const c=Campaign.newGame(hero,'standard',disk);
 expect(c.state.classId).toBe(hero);expect(c.state.level).toBe(1);
 expect(c.state.townPosition).toEqual({x:282,y:445});
 if(field){
  expect(c.acceptQuest('q1','keeper')).toBe(true);
  expect(c.enterDungeon('rootcourt','standard')).toBe(true);
  expect(c.currentRoom()?.key).toBe('path');
 }
 runtime.campaign=c;return {c,raw:()=>raw};
}
function sim(c:Campaign){
 return new CombatSystem({player:c.getLoadout(),enemies:c.spawns(),difficulty:c.state.difficulty,
  seed:c.state.runCounter+17,width:c.currentRoom()?.width||1280,spawn:{x:176,y:445},training:false});
}
function presses(hero:ClassId,dir:string,button='KeyI',release=4){
 const {c}=fresh(hero,true),arena=sim(c),io=new InputController(new EventTarget() as Window);
 const events:CombatEvent[]=[];
 try{
  if(dir)io.setKey(dir,true);
  io.setKey(button,true);
  for(let n=0;n<52;n++){
   if(n===release){io.setKey(button,false);if(dir)io.setKey(dir,false);}
   arena.update(1/60,io.sample());events.push(...arena.drainEvents());
  }
 }finally{io.dispose();arena.dispose();}
 return events;
}
function render(c:Campaign,ask=true){
 const view:UiState={...runtime.getSnapshot(),campaign:c.state,combat:null,
  scene:c.state.route==='town'?'Town':'Dungeon',screen:'play',training:false,
  panels:[{id:1,kind:'pause'},...(ask?[{id:2,kind:'help' as const}]:[])]};
 return renderToStaticMarkup(createElement(Panels,{view}));
}
const moves=(x:CombatEvent[])=>x.filter(x=>x.type==='action'&&x.actorId==='player'&&x.phase==='start').map(x=>x.moveId);
afterEach(()=>{runtime.clearPanels();runtime.pause.clear();runtime.campaign=null;runtime.bindCombat(null);});

it('法师真实首房右键直接蓄光，纵深走位不偷换剑士技能；帮助只在玩家主动问时出现',()=>{
 for(const dir of directions)expect(moves(presses('mage',dir,'MouseHeavy',16))).toEqual(['mage_charge','mage_prism']);
 const {c,raw}=fresh('mage',true),before=raw(),help=render(c);
 for(const wrong of labelledSword)expect(help).not.toContain(wrong);
 expect(help).toContain('点按火、冰、雷三连法弹');expect(help).toContain('继续按住蓄光束，松手发射');
 expect(render(c,false)).not.toContain('点按火、冰、雷三连法弹');expect(raw()).toBe(before);
});
it('剑士真实首房方向加 J 的头刀相同，帮助正确区分点按、续按、双击横移和追跳',()=>{
 for(const dir of directions)expect(moves(presses('swordsman',dir,'KeyJ',4))).toEqual(['ground_1']);
 const {c,raw}=fresh('swordsman',true),before=raw(),help=render(c);
 for(const wrong of labelledSword)expect(help).not.toContain(wrong);
 expect(help).toContain('点按立即出刀');expect(help).toContain('奔跑中的踏云穿');expect(help).toContain('空中按住 J');expect(help).toContain('第四刀实际挑起后');
 expect(help).not.toContain('点按火、冰、雷三连法弹');expect(raw()).toBe(before);
});
it('凝霜针按当前装配键真实直射，不以 W/S 写成布栏变招；拆槽后帮助不声称不存在的技能',()=>{
 for(const dir of ['', 'KeyS']){
   const got=presses('mage',dir,'KeyI');
   expect(got.some(e=>e.type==='projectile'&&e.moveId==='rime_bolt'&&e.phase==='release')).toBe(true);
   expect(got.some(e=>e.kind==='ice-fence')).toBe(false);
 }
 const {c,raw}=fresh('mage',false),initial=render(c);expect(initial).toContain('I 凝霜针先留霜标');expect(initial).toContain('O 叩星电');
 expect(c.equipSkill('rime_bolt',3)).toBe(true);expect(c.equipSkill(null,2)).toBe(true);
 const before=raw(),swap=render(c);
 expect(swap).toMatch(/<kbd>P<\/kbd><span>凝霜针/);expect(swap).not.toContain('O 叩星电');
 expect(swap).not.toContain('W / S + I');expect(c.currentBook().equipped.slice(1,4)).toEqual(['rime_step',null,'rime_bolt']);
 expect(raw()).toBe(before);expect(c.equipSkill(null,3)).toBe(true);expect(render(c)).not.toMatch(/<kbd>P<\/kbd><span>凝霜针/);
});
