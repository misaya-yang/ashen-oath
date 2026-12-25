import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {runtime} from '../../src/game/Runtime';
import {restoreCampaign} from '../../src/save/migrate';
import {Gear} from '../../src/ui/Gear';
import {BuildForge} from '../../src/ui/BuildForge';
import {SoulForge} from '../../src/ui/SoulForge';
import {Results} from '../../src/ui/Results';
import {Spoils} from '../../src/ui/Spoils';

const old=runtime.campaign;
afterEach(()=>{runtime.campaign=old;});
function home(){
 const c=Campaign.newGame('swordsman','standard',null);
 c.state.clears.rootcourt=1;
 c.state.runes=760;
 c.state.gear={storyUnified:true,version:1,equipped:{weapon:'blade',coat:'mail'},
  materials:{cores:4,dust:16,iron:3},
  items:[
   {id:'blade',slot:'weapon',rarity:'epic',setId:'hearth',roll:.5,level:2},
   {id:'spare',slot:'weapon',rarity:'mythic',setId:'astral',roll:.6,level:1},
   {id:'mail',slot:'coat',rarity:'epic',setId:'astral',roll:.7,level:1},
  ]};
 c.state.flags['forge.sand.comb']='6';
 c.state.flags['forge.sand.masque']='6';
 return c;
}
const bench=(campaign:Campaign,selected='blade')=>
 renderToStaticMarkup(createElement(SoulForge,{campaign,selected}));
const bag=(campaign:Campaign)=>renderToStaticMarkup(createElement(Gear,{
 campaign,gear:campaign.state.gear,editable:true,onEquip:()=>{},onUnequip:()=>{},
 onSalvage:()=>{},onEnhance:()=>{},onInscribe:()=>{},
}));

it('预览六地不会扣费，主魂随真实换装与读档启停，锁定的在身遗物仍可切换',()=>{
 const c=home(),prior=structuredClone(c.state);
 expect(bag(c)).toContain('data-soul-tab');
 const quote=bench(c);
 expect(quote.match(/data-soul="/g)).toHaveLength(6);
 expect(quote).toContain('蜂尾三针');
 expect(quote).toContain('普攻末击');
 expect(quote).not.toContain('data-soul-confirm');
 expect(c.state).toEqual(prior);
 expect(c.reforgeSoul('blade','comb')).toBe(true);
 expect(bag(c)).toContain('主魂生效 · 蜂尾三针');
 expect(c.saveOutfit('I')).toBe(true);
 const gear=c.state.gear!;
 const compare=renderToStaticMarkup(createElement(Spoils,{campaign:c,items:[gear.items.find(i=>i.id==='spare')!]}));
 expect(compare).toContain('主魂休眠 · 蜂尾三针');
 expect(c.equipRelic('spare')).toBe(true);
 expect(bench(c)).toContain('蜂尾三针休眠');
 expect(c.changeOutfit('I')).toBe(true);
 expect(c.reforgeSoul('mail','masque')).toBe(true);
 expect(c.toggleLockRelic('blade')).toBe(true);
 const loaded=new Campaign(restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!,null);
 const html=bench(loaded);
 expect(html).toContain('data-main-soul="masque"');
 expect(html).toMatch(/<button[^>]*data-soul-activate[^>]*>设为主魂/);
 expect(loaded.selectSoul('blade')).toBe(true);
 expect(bench(loaded)).toContain('data-main-soul="comb"');
 expect(loaded.state.runes).toBe(40);
 expect(renderToStaticMarkup(createElement(BuildForge,{campaign:loaded}))).toContain('主魂 · 蜂尾三针');
});

function clear(c:Campaign){
 expect(c.enterDungeon('frontier_cross_comb','challenge')).toBe(true);
 for(let i=0;i<8&&c.state.route==='dungeon';i++){
  const room=c.currentRoom()!;
  for(const spawn of c.spawns().sort((a,b)=>a.pack-b.pack))expect(c.recordKill(spawn.id)).toBe(true);
  if(room.chief)break;
  for(const item of room.objects??[])expect(c.inspectObject(item.id,item)).toBe(true);
  expect(c.enterRoom(room.exits.includes('risk')?'risk':room.exits[0])).toBe(true);
 }
 expect(c.state.result?.reason).toBe('victory');
}
function result(c:Campaign){
 runtime.campaign=c;
 return renderToStaticMarkup(createElement(Results,{view:{...runtime.getSnapshot(),campaign:c.state}}));
}

it('魂砂临近上限仅展示入账数额，翻牌与余温不能改写收据，满格重刷不再报喜',()=>{
 const c=home();
 c.state.flags['forge.sand.comb']='11';
 clear(c);
 expect(result(c)).toContain('data-soul-gain="0"');
 expect(c.returnTown()).toBe(true);
 clear(c);
 const view=result(c);
 expect(view).toContain('魂砂 +1');
 expect(view).toContain('data-soul-bank="12"');
 expect(view).toContain('data-quarry-open');
 expect(c.flipRewardCard(0)).toBeTruthy();
 expect(c.applyQuarry(c.state.run!.id,'blade',{kind:'base'})).toBe(true);
 const receipt=result(c);
 expect(receipt).toContain('魂砂 +1');
 expect(receipt).toContain('data-quarry-receipt');
 expect(c.returnTown()).toBe(true);
 clear(c);
 const full=result(c);
 expect(full).toContain('魂砂已满');
 expect(full).not.toContain('魂砂 +');
});
