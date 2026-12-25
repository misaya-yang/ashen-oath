import {describe,expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {restoreCampaign} from '../../src/save/migrate';
import {applyGear} from '../../src/domain/gear';

describe('independent 4+1 profession bars on ashen_oath_v2',()=>{
  it('moves a learned art, swaps two bindings, then restores each profession and both original books',()=>{
    const c=Campaign.create('swordsman','challenge',null);
    const oldBooks=structuredClone(c.state.books);
    expect(c.switchProfession('guardian')).toBe(true);
    expect(c.bindProfessionSkill('guardian_boomerang',0)).toBe(true);
    expect(c.bindProfessionSkill('guardian_ram',1)).toBe(true);
    expect(c.bindProfessionSkill('guardian_awakening',2)).toBe(false);
    expect(c.bindProfessionSkill('guardian_crush',4)).toBe(false);
    expect(c.switchProfession('elementalist')).toBe(true);
    expect(c.bindProfessionSkill('elementalist_blink',3)).toBe(true);
    const state=restoreCampaign(JSON.parse(JSON.stringify(c.state)),null)!;
    const restored=new Campaign(state,null);
    expect(restored.getLoadout().equipped).toEqual(['elementalist_orb','elementalist_spike','elementalist_thunder','elementalist_blink','elementalist_awakening']);
    expect(restored.switchProfession('guardian')).toBe(true);
    expect(restored.getLoadout().equipped).toEqual(['guardian_boomerang','guardian_ram','guardian_wall','guardian_fault','guardian_awakening']);
    expect(restored.switchClass('mage')).toBe(true);
    expect(restored.state.books).toEqual(oldBooks);
    expect(restored.getLoadout().profession).toBeUndefined();
  });
  it('rejects a mismatched profession and malformed, cross-class or duplicate saved slots',()=>{
    const c=Campaign.create('swordsman','standard',null);
    const bad={...c.state,profession:'elementalist',professionBars:{
      guardian:['guardian_ram','guardian_ram','guardian_wall','guardian_fault','guardian_awakening'],
      paladin:['paladin_rise','guardian_ram','paladin_fall','paladin_charge','paladin_awakening'],
      priest:[],constructor:['x']}};
    const clean=restoreCampaign(bad,null)!;
    expect(clean.profession).toBeUndefined();
    expect(clean.professionBars).toBeUndefined();
    expect(clean.books).toEqual(c.state.books);
  });
  it('keeps defense earned before an unrelated relic is equipped',()=>{
    const c=Campaign.create('swordsman','standard',null);
    c.switchProfession('guardian');
    const load=c.getLoadout();
    load.stats.defense=.59;
    const upgraded=applyGear(load,{version:1,items:[{id:'ring',slot:'boots',level:0,rarity:'rare',roll:.4}],
      equipped:{boots:'ring'},materials:{iron:0,dust:0,cores:0}});
    expect(upgraded.stats.defense).toBe(.59);
    expect(upgraded.stats.speed).toBeGreaterThan(load.stats.speed);
  });
});
