import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {professionLoadout} from '../../src/data/professions';
import {combatRouteGuide,routeGuideKeys} from '../../src/ui/combatRouteGuide';
import {InputController} from '../../src/game/combat/bindings';

it('the six playable class routes show the buttons that are actually bound',()=>{
 const mage=Campaign.create('mage','standard',null).getLoadout();
 expect(routeGuideKeys(combatRouteGuide.mage,mage).map(s=>s.key)).toEqual(['J','A','D','3']);
 const base=Campaign.create('swordsman','standard',null).getLoadout();
 for(const [job,keys] of [['paladin',['U','I']],['assassin',['I','Shift']],['guardian',['I','A','D','U']],
  ['priest',['I','A','D','U']],['elementalist',['I','O']]] as const){
   expect(routeGuideKeys(combatRouteGuide[job],professionLoadout(base,job)).map(s=>s.key)).toEqual(keys);
 }
});

it('a remapped follow-up shows its new key, not the printed default',()=>{
 const base=Campaign.create('swordsman','standard',null).getLoadout();
 const input=new InputController(new EventTarget() as Window);
 try{
  expect(input.setKeyboard('slot1','KeyY',false)).toBe(true);
  expect(routeGuideKeys(combatRouteGuide.paladin,professionLoadout(base,'paladin'),input).map(s=>s.key)).toEqual(['U','Y']);
 }finally{input.dispose();}
});
