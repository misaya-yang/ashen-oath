import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {freshState,currentLoadout} from '../../src/domain/progression';
import {CombatSystem} from '../../src/game/combat/CombatSystem';
import {runtime,type UiState} from '../../src/game/Runtime';
import type {ClassId} from '../../src/shared/types';
import {CombatHotbar} from '../../src/ui/CombatHotbar';

function game(klass:ClassId){
 const c=freshState(klass),active=c.books[c.classId].equipped;
 const moved=klass==='swordsman'?'sky_break':'spark_chain',other=klass==='swordsman'?'reed_wave':'cinder_bolt';
 const slot=active.indexOf(moved),swap=active[3];active[slot]=swap;active[3]=moved;
 const s=new CombatSystem({player:currentLoadout(c),width:1280,difficulty:'standard',enemies:[]});
 s.player.cooldowns[moved]=1.2;
 const view:UiState={...runtime.getSnapshot(),scene:'Dungeon',screen:'play',focused:true,campaign:c,combat:s.snapshot};
 function render(touch:boolean,props:Partial<UiState>={}){
  return renderToStaticMarkup(createElement(CombatHotbar,{view:{...view,...props},touch}));
 }
 return {s,active,view,moved,other,render};
}
const core=(markup:string)=>markup.match(/data-core-touch="(?:slot[0-4]|heal)"/g)?.length;
const button=(markup:string,id:string)=>markup.match(new RegExp('<button [^>]*data-combat-skill="'+id+'"[^>]*>[\\s\\S]*?</button>'))?.[0];
it.each([['swordsman','挑月式'],['mage','叩星电']] as const)
 ('%s 已装配的第 4 格按平台显示实际技能名、冷却与适用轴徽',(cls,name)=>{
 const {s,render,moved}=game(cls);
 try{
  const coarse=render(true),fine=render(false),paused=render(true,{panels:[{id:1,kind:'pause'}]}),town=render(true,{scene:'Town'});
  expect(core(coarse)).toBe(6);expect(fine).not.toContain('data-core-touch');
  for(const [touch,html] of [[true,coarse],[false,fine]] as const){
   const actual=button(html,moved)!;
   expect(actual).toContain('data-combat-slot="3"');expect(actual).toContain('aria-label="'+(touch?'':'P ')+name+'"');
   expect(actual).toContain('aria-description="冷却 1.2 秒；');
   expect(actual.includes('>↔</span>')).toBe(cls==='mage');expect(actual).not.toContain('>↕</span>');
   if(cls==='mage')expect(actual).toContain(touch?'再点本技能':'再按 P');
  }
  expect(coarse.includes('class="hotbar-lane-note"')).toBe(cls==='mage');
  for(const html of [fine,paused,town])expect(html).not.toContain('class="hotbar-lane-note"');
 }finally{s.dispose();}
});
it('换槽和卸下叩星电会实改键盘说明；手机只保留一个作战横幅',()=>{
 const {s,render,active}=game('mage');
 try{
  active[0]='spark_chain';active[3]=null;
  const key=button(render(false),'spark_chain')!;
  expect(key).toContain('aria-label="U 叩星电"');expect(key).toContain('再按 U：');
  expect(render(true).match(/class="hotbar-lane-note"/g)).toHaveLength(1);
  active[0]=null;expect(render(true)).not.toContain('hotbar-lane-note');expect(button(render(false),'spark_chain')).toBeUndefined();
 }finally{s.dispose();}
});
it.each([['swallow_blades','燕归匣'],['moon_thrust','踏星穿月']])('%s 保留装配名但绝不借用已退役的单方向/地面变招', (id,name)=>{
 const {s,active,render}=game('swordsman');
 try{
  active[1]=id;
  for(const touch of [true,false]){const actual=button(render(touch),id)!;
   expect(actual).toContain('aria-label="'+(touch?'':'I ')+name+'"');
   expect(actual).not.toMatch(/只打回程|去程不伤|仅按上出招|在地面只按住|slot-lane-mark/);
  }
  active[0]=id;active[1]=null;expect(button(render(false),id)).toContain('aria-label="U '+name+'"');
 }finally{s.dispose();}
});
