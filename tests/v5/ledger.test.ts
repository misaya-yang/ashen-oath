import {it,expect} from 'vitest';
import {Campaign} from '../../src/domain/Campaign';
import {restoreCampaign} from '../../src/save/migrate';
import {rollFlipCards} from '../../src/domain/flipRewards';
import {creditXP} from '../../src/domain/progression';

function reload(c:Campaign){
 const saved=JSON.parse(JSON.stringify(c.state));
 return new Campaign(restoreCampaign(saved,null)!,null);
}
it('redeeming a discounted currency item cannot print cash, other purchases still receive the benefit',()=>{
 const c=Campaign.create('swordsman','standard',null);
 c.state.runes=500;
 const ordinary=c.price('ember_vial');
 c.state.flags.merchantFriend=true;
 expect(c.price('ember_vial')).toBeLessThan(ordinary);
 for(let i=0;i<6;i++){
  expect(c.buy('rune_shard')).toBe(true);expect(c.useItem('rune_shard')).toBe(true);
 }
 expect(c.state.runes).toBe(500);expect(c.state.inventory.rune_shard).toBe(0);
});
it('temporary awakening leaves with the ambush, gifted moves have no refundable first rank',()=>{
 for(const id of ['mage','swordsman'] as const){
  let c=Campaign.newPrologueGame(id,'standard',null);
  const ult=c.currentBook().equipped[4]!,skill=c.currentBook().equipped[id==='mage'?0:3]!;
  expect(ult).toBeTruthy();expect(c.canLearn(ult)).toBe(false);
  c=reload(c);expect(c.completePrologueRescue(false)).toBe(true);
  expect(c.getLoadout().equipped[4]).toBeNull();expect(c.getLoadout().skills[ult]).toBeUndefined();
  expect(c.bookResetRefund()).toBe(0);expect(c.learn(skill)).toBe(true);
  expect(c.bookResetRefund()).toBe(1);
  c=reload(c);expect(c.resetBook()).toBe(true);
  expect(c.currentBook().points).toBe(2);expect(c.currentBook().skills[skill]).toBe(1);
  expect(c.bookResetRefund()).toBe(0);
 }
});
it('starter actions do not borrow from the following three levels',()=>{
 for(const job of ['paladin','guardian','priest','assassin','elementalist'] as const){
  const c=reload(Campaign.newVaultGame(job==='elementalist'?'mage':'swordsman','standard',null,job)!);
  expect(c.professionSp()).toBe(2);
  creditXP(c.state,100);expect(c.professionSp()).toBe(3);
  const art=c.state.professionBars![job]![2];
  expect(c.learnProfessionSkill(art)).toBe(true);expect(c.professionSp()).toBe(2);
 }
});
it('discovery has one use, cannot bypass the material balance or unlock more recipes on reload',()=>{
 const c=Campaign.create('mage','standard',null);
 c.state.codexShards=36;
 expect(c.craftMythicFromCodex('coat','storm_arc','gale')).toBe(false);
 c.state.level=30;
 expect(c.craftMythicFromCodex('coat','storm_arc','gale')).toBe(true);
 const r=reload(c);
 expect(r.craftMythicFromCodex('boots','titan_grip','gale')).toBe(false);
 expect(r.craftMythicFromCodex('boots','storm_arc','gale')).toBe(true);
 expect(r.state.codexShards).toBe(12);
});
it('six bosses have bounded payouts and the strength of the original entry after saving',()=>{
 let c=Campaign.create('mage','challenge',null);
 c.state.ending='sever';c.state.level=30;
 expect(c.enterDelve('bossrush','challenge')).toBe(true);
 for(let i=0;i<6;i++){
  const enemy=c.spawns()[0];
  expect(enemy.definition.hp).toBeGreaterThan(6000);
  c=reload(c);expect(c.spawns()[0].definition.hp).toBe(enemy.definition.hp);
  expect(c.recordKills([{uid:enemy.id,definitionId:enemy.definition.id}])).toBe(1);
  expect(c.recordKills([{uid:enemy.id,definitionId:enemy.definition.id}])).toBe(0);
  if(i<5)expect(c.enterRoom('rush-'+(i+2))).toBe(true);
 }
 expect(c.state.runes).toBe(1440);expect(c.state.result?.reason).toBe('victory');
});
it('an unplayed modifier cannot promote a story card to gold',()=>{
 const c=Campaign.create('mage','standard',null);
 c.state.delveModifiers=['iron_husk','blood_edge','haste_oath'];
 const id=Array.from({length:100},(_,i)=>'run-'+i).find(id=>!rollFlipCards(id,'A',0).some(a=>a.gold)&&rollFlipCards(id,'A',3).some(a=>a.gold))!;
 const bonus=rollFlipCards(id,'A',3).find(a=>a.gold)!;
 c.state.route='results';c.state.result={runId:id,reason:'victory',grade:'A',dungeon:'rootcourt'} as NonNullable<typeof c.state.result>;
 expect(c.flipRewardCard(bonus.index)!.card.gold).toBe(false);
});
