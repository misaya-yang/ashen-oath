import {expect,it} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {restoreCampaign} from '../../src/save/migrate';
import {stanceTally} from '../../src/data/townLife';
import {crewPosition} from '../../src/domain/homecoming';
import {content} from '../../src/data/content';

it('a receipt must reach the right witness and the awarded bond cannot be taken twice after reload',()=>{
 const c=Campaign.create('swordsman','standard',null);
 c.state.townPosition={x:344,y:438};
 expect(c.deliverWord('q1','keeper')).toBe(false);
 c.state.clears.rootcourt=1;c.state.defeated=['rootwarden'];
 expect(c.deliverWord('q1','merchant')).toBe(false);
 expect(c.deliverWord('q1','keeper')).toBe(true);
 const v=new Campaign(restoreCampaign(c.state,null)!,null);
 expect(v.deliverWord('q1','keeper')).toBe(false);
 expect(v.state.affinity?.keeper).toBe(3);
 expect(v.carryWord('keeper')).toBe(true);
 expect(v.getLoadout().passives.letter_ward).toBe(4);
 v.state.inventory.forge_shard=1;
 expect(v.giftNpc('smith','forge_shard')).toBe(true);
 expect(v.carryWord('smith')).toBe(true);
 const after=v.getLoadout().passives;
 expect(after.letter_ward).toBeUndefined();expect(after.letter_impact).toBe(10);
});
it('the dock merchant cannot borrow the inland merchant’s friends or price list',()=>{
 const c=Campaign.create('mage','standard',null);
 c.state.flags.merchantFriend=true;c.state.inventory.forge_shard=3;
 const friend=c.price('ember_vial');
 c.state.quests.q1='complete';expect(c.travelTown('greyharbor')).toBe(true);
 expect(c.price('ember_vial')).toBeGreaterThan(friend);
 expect(c.giftNpc('keeper','forge_shard')).toBe(false);
 for(let n=0;n<2;n++)expect(c.giftNpc('merchant','forge_shard')).toBe(true);
 expect(c.price('ember_vial')).toBe(friend);
 expect(c.state.affinity?.merchant).toBeUndefined();
 expect(c.state.affinity?.['greyharbor/merchant']).toBe(12);
});
it('taking a position in the first three conversations preserves opposing outcomes and records only one answer',()=>{
 for(const [choices,expectMercy] of [[['oil','copies','return'],3],[['cloth','publish','copy'],0]] as const){
  const c=Campaign.create('mage','standard',null);c.state.defeated=['rootwarden','bellsaint'];
  for(const [i,choice] of choices.entries()){
   const chapter=content.chronicles[i].id;
   expect(c.resolveChronicle(chapter,choice)).toBe(true);
   expect(c.resolveChronicle(chapter,choice)).toBe(false);
  }
  expect(stanceTally(c.state.flags)).toMatchObject({mercy:expectMercy,sever:3-expectMercy});
 }
});
it('a returning chapter visitor and the vault dispatch remain actionable at the same post',()=>{
 const c=Campaign.create('mage','standard',null);
 c.state.clears.rootcourt=1;c.state.quests.q1='complete';c.state.defeated=['rootwarden'];
 c.state.vaultPatrolClears=1;c.state.townPosition={...crewPosition};
 expect(c.dispatchCrew('vault')).toBe(true);
 expect(c.dispatchCrew('q1')).toBe(true);
 expect(c.dispatchCrew('vault')).toBe(false);
});
