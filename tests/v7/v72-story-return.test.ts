import {describe, expect, it} from 'vitest';
import {
  bossColdOpen, bossFinalBreath, npcStorySceneFor, pendingTownStoryScene, prologueOpeningScene,
  storyBreakFor, v7EpilogueCards, type CoreTownNpcId,
} from '../../src/data/v7Narrative';
import {pickDualTownBanter, pickTelemetryReaction, townMemoryFlags} from '../../src/data/v7LivingWorld';
import {Campaign} from '../../src/domain/Campaign';
import {runtime} from '../../src/game/Runtime';
import {freshState} from '../../src/domain/progression';

function memory() {
  const rows = new Map<string, string>();
  return {getItem: (key:string) => rows.get(key) ?? null, setItem: (key:string, value:string) => {rows.set(key,value);}};
}

function visit(c: Campaign, id: CoreTownNpcId) {
  const scene = npcStorySceneFor(id,c.state)!;
  expect(scene.beats).toHaveLength(4);
  for (const beat of scene.beats) expect(beat.text.length).toBeLessThanOrEqual(45);
  const previous = runtime.campaign;
  try {
    runtime.campaign = c;
    runtime.openStoryStage(scene);
    expect(runtime.paused).toBe(true);
    expect(c.hasSeenBeat(scene.id)).toBe(false);
    runtime.advanceStoryStage();
    runtime.skipStoryStage();
    expect(runtime.paused).toBe(false);
    expect(c.hasSeenBeat(scene.id)).toBe(true);
  } finally {
    runtime.campaign = previous;
    runtime.publish();
  }
  return scene;
}

describe('V7.2 · 灯下回访', () => {
  it('hands over the scorched tag before the well, persists an assist, then pays it off in the ending', () => {
    const store = memory();
    const c = Campaign.newGame('mage','standard',store);
    c.state.defeated.push('rootwarden','bellsaint');
    c.resolveV7Oath('act1_lamp','shelter');
    c.resolveV7Oath('act2_bell','private_copies');
    expect(storyBreakFor('tidalwidow',c.state)).toBeUndefined();
    expect(bossColdOpen('tidalwidow',c.state)?.beats[0].text).toContain('抄本');
    visit(c,'wanderer');
    const reloaded = Campaign.load(store)!;
    expect(reloaded.npcBondStage('wanderer')).toBe(2);
    expect(storyBreakFor('tidalwidow',reloaded.state)).toBe('mia_name');
    expect(bossColdOpen('tidalwidow',reloaded.state)!.beats.some(b=>b.text.includes('木牌'))).toBe(true);
    expect(npcStorySceneFor('wanderer',reloaded.state)).toBeNull();
    reloaded.markBeatSeen('story-break:mia_name');
    expect(storyBreakFor('tidalwidow',reloaded.state)).toBeUndefined();
    reloaded.state.defeated.push('tidalwidow');
    reloaded.resolveV7Oath('act3_name','burn_deed');
    visit(reloaded,'wanderer');
    expect(reloaded.npcBondStage('wanderer')).toBe(4);
    expect(v7EpilogueCards(reloaded.state).find(card=>card.portraitId==='wanderer')?.text).toContain('两张麦饼');
  });

  it('matches the forge story to first-encounter assistance, including no bell for the blade route', () => {
    const s = freshState();
    expect(storyBreakFor('sunbeast',s)).toBeUndefined();
    s.v7Oaths = {act4_anvil:'old_ring_edge'};
    expect(storyBreakFor('sunbeast',s)).toBeUndefined();
    expect(bossColdOpen('sunbeast',s)?.beats.some(b=>b.text.includes('索恩没来'))).toBe(true);
    s.v7Oaths.act4_anvil='forge_axles';
    expect(storyBreakFor('sunbeast',s)).toBe('sola_bell');
    s.seenBeats=['story-break:sola_bell'];
    expect(storyBreakFor('sunbeast',s)).toBeUndefined();
    s.seenBeats=[];
    s.defeated=['sunbeast'];
    expect(storyBreakFor('sunbeast',s)).toBeUndefined();
  });

  it('allows the two bonds for shared dawn without gift grinding or replaying the same handover', () => {
    const store=memory();
    const c=Campaign.newGame('swordsman','standard',store);
    c.state.defeated.push('rootwarden','bellsaint','tidalwidow','frostking','sunbeast');
    c.state.flags.seventhLampHome=true;
    c.state.flags.bellRollFiled=true;
    c.resolveV7Oath('act1_lamp','open_road');
    c.resolveV7Oath('act2_bell','post_names');
    c.resolveV7Oath('act3_name','keep_well');
    c.resolveV7Oath('act4_anvil','forge_axles');
    expect(c.npcBondStage('xiaohe')).toBe(3);
    const funds=c.state.runes;
    const scene=visit(c,'xiaohe');
    const rev=c.state.revision;
    c.markBeatSeen(scene.id);
    expect(c.state.revision).toBe(rev);
    expect(c.state.runes).toBe(funds);
    expect(c.sharedDawnStatus().bondCount).toBe(1);
    expect(bossFinalBreath('ringless',c.state)?.beats[2].text).toContain('小禾');
    visit(c,'mentor');
    const cold=Campaign.load(store)!;
    expect(cold.sharedDawnStatus().bondCount).toBe(2);
    expect(pendingTownStoryScene(cold.state)?.beats.at(-1)?.choices?.find(ch=>ch.tag==='隐藏')?.lockedReason).toBeUndefined();
    expect(cold.resolveV7Oath('act5_truth','shared_dawn_spark')).toBe(true);
    expect(cold.canUnlockSharedDawn()).toBe(true);
    visit(cold,'smith');
    visit(cold,'keeper');
    cold.state.affinity={smith:3};
    expect(cold.carryWord('smith')).toBe(true);
    expect(cold.getLoadout().npcBlessing).toBe('smith');
    cold.state.town='frostwatch';
    cold.state.affinity['frostwatch/smith']=4;
    expect(cold.carryWord('smith')).toBe(true);
    expect(cold.getLoadout().npcBlessing).toBeUndefined();
    expect(pickTelemetryReaction(cold.state,'smith')?.lines.join('')).toContain('索恩寄来');
  });

  it('keeps private names off the tower and waits for the story before talking about its consequences', () => {
    const c=Campaign.newGame('swordsman','standard',null);
    expect(pickDualTownBanter('greyharbor',c.state)?.turns[0].text).not.toContain('第十三响');
    c.state.flags.bellRollFiled=true;
    c.resolveV7Oath('act2_bell','private_copies');
    expect(townMemoryFlags('greyharbor',c.state).bellPosted).toBe(false);
    expect(pickDualTownBanter('greyharbor',c.state)?.turns[0].text).toContain('抄本');
    c.state.town='greyharbor';
    expect(pickTelemetryReaction(c.state,'mentor')?.lines.join('')).toContain('巡哨');
    expect(pickTelemetryReaction(c.state,'mentor')?.id).not.toBe('tel:oath:mentor:act2_bell:private_copies');
  });

  it('keeps Xiaohe out of court until the player rescues her and never promises a missing lantern', () => {
    const s=freshState();
    s.defeated=['rootwarden'];
    const before=pendingTownStoryScene(s)!;
    expect(before.beats.some(beat=>beat.speakerId==='xiaohe')).toBe(false);
    expect(before.beats.some(beat=>beat.text.includes('藏灯树洞'))).toBe(true);
    expect(bossFinalBreath('rootwarden',s)?.beats.at(-1)?.text).toContain('树洞');
    s.flags.prologueRescued=true;
    expect(pendingTownStoryScene(s)?.beats.some(beat=>beat.speakerId==='xiaohe')).toBe(true);
    expect(pendingTownStoryScene(s)?.beats.at(-1)?.text).toContain('找回');
    s.flags.seventhLampHome=true;
    expect(pendingTownStoryScene(s)?.beats.at(-1)?.text).not.toContain('找回');
  });

  it('links each verdict to the next encounter while keeping each cutscene at most six short beats', () => {
    const c=Campaign.newGame('swordsman','standard',null);
    for (const [act,left,right,boss] of [
      ['act1_lamp','shelter','open_road','bellsaint'],
      ['act2_bell','private_copies','post_names','tidalwidow'],
      ['act3_name','keep_well','burn_deed','frostking'],
      ['act4_anvil','forge_axles','old_ring_edge','sunbeast'],
      ['act5_truth','stand_together','sever_hearth','ringless'],
    ] as const) {
      const encounters=[left,right].map(choice=>bossColdOpen(boss,{...c.state, v7Oaths:{[act]:choice}})!);
      expect(encounters[0].beats.map(b=>b.text)).not.toEqual(encounters[1].beats.map(b=>b.text));
      for (const scene of encounters) {
        expect(scene.beats.length).toBeLessThanOrEqual(6);
        for (const b of scene.beats) expect(b.text.length).toBeLessThanOrEqual(45);
      }
    }
  });

  it('lets each hero answer the cage and the finale in their own voice and credits the person speaking', () => {
    const lines=[],endings=[];
    for(const job of ['swordsman','mage','guardian','assassin','paladin','priest','elementalist'] as const) {
      const s=job==='swordsman'||job==='mage'?freshState(job):{...freshState(),profession:job};
      lines.push(prologueOpeningScene(s).beats.at(-1)?.text);
      endings.push(v7EpilogueCards(s).at(-1)?.text);
    }
    expect(new Set(lines).size).toBe(7);
    expect(new Set(endings).size).toBe(7);
    const state=freshState('mage');
    state.assistJob='guardian';
    expect(bossColdOpen('frostking',state)?.beats.find(b=>b.text.includes('磐岳'))?.speakerId).toBe('guardian');
  });
});
