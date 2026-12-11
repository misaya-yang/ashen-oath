import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {BINDINGS,type KeyboardControl} from '../../src/game/combat/bindings';
import {boundSkillKey,boundSkillKeys,mageRelayBindings} from '../../src/ui/progressionGuide';

const changed={keyboardFor:(control:KeyboardControl)=>({slot1:'KeyH',slot2:'Digit9'} as Partial<Record<KeyboardControl,string>>)[control]??BINDINGS[control][0]};
describe('出战手札、技能书和 HUD 的活键位',()=>{
 it('读实际装配与玩家设置，未重绑的槽保留原快捷键',()=>{
  const c=Campaign.newGame('mage','standard',null),book=c.currentBook();
  expect(boundSkillKeys(changed)).toEqual(['U','H','9','P','空格']);
  expect(mageRelayBindings(book,changed).map(s=>s.key)).toEqual(['H','9']);
  expect(c.equipSkill('rime_bolt',3)).toBe(true);
  expect(boundSkillKey(book,'rime_bolt',changed)).toBe('P');
  expect(boundSkillKey(book,'rime_step',changed)).toBe('H');
 });
 it('已学但卸下的招式不冒充某个槽',()=>{
  const c=Campaign.newGame('mage','standard',null),book=c.currentBook();
  expect(c.equipSkill(null,1)).toBe(true);
  expect(mageRelayBindings(book,changed)[0]).toMatchObject({id:'rime_bolt',learned:true,key:null});
 });
});
