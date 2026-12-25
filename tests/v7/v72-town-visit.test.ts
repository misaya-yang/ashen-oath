import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,describe,expect,it} from 'vitest';
import {pendingTownStoryScene} from '../../src/data/v7Narrative';
import {Campaign} from '../../src/domain/Campaign';
import {resultVisit} from '../../src/domain/townVisit';
import {runtime} from '../../src/game/Runtime';
import {SAVE_KEY} from '../../src/save/storage';
import {Results} from '../../src/ui/Results';
import {ChronicleJournal} from '../../src/ui/ChronicleJournal';

function clear(c:Campaign) {
  for(const e of c.spawns()) expect(c.recordKill(e.id,e.definition.id)).toBe(true);
}
function finish(c:Campaign,...steps:string[]) {
  for(const step of steps) {
    clear(c);
    for(const obj of c.currentRoom()?.objects??[]) c.inspectObject(obj.id,obj);
    expect(c.enterRoom(step)).toBe(true);
  }
  clear(c);
  expect(c.state.route).toBe('results');
}
function fixture(name:string) {
  let raw=readFileSync(new URL('../v2/fixtures/'+name+'.raw.json',import.meta.url),'utf8');
  return Campaign.load({getItem:k=>k===SAVE_KEY?raw:null,setItem:(k,v)=>{if(k===SAVE_KEY)raw=v;}})!;
}
function onResults(c:Campaign) {
  const queue:string[]=[];
  runtime.campaign=c;
  runtime.attachScene('Results',s=>queue.push(s));
  runtime.setScreen('results');
  return queue;
}
afterEach(()=>{
  runtime.clearPanels();
  runtime.attachScene('Town',()=>{});
  runtime.campaign=null;
  runtime.setScreen('title');
});

describe('V7.2 · 回城去向',()=>{
  it('opens the actual desk only after a first-return oath, without filing or accepting for the player',()=>{
    const c=Campaign.newGame('mage','standard',null);
    expect(c.acceptQuest('q1','keeper')).toBe(true);
    expect(c.enterDungeon('rootcourt')).toBe(true);
    finish(c,'kiln','chief');
    const run=c.state.result!.runId;
    const queue=onResults(c);
    runtime.visitFromResults(run+'-stale');
    expect(c.state.route).toBe('results');
    expect(queue).toEqual([]);
    runtime.visitFromResults(run);
    runtime.visitFromResults(run);
    expect(queue).toEqual(['Town']);
    runtime.attachScene('Town',()=>{});
    runtime.openStoryStage(pendingTownStoryScene(c.state)!,()=>runtime.completeTownArrival());
    runtime.skipStoryStage();
    const stage=runtime.getSnapshot().storyStage!;
    expect(runtime.getSnapshot().panels).toHaveLength(0);
    runtime.chooseStoryOption(stage.scene.beats[stage.step].choices![1]);
    expect(runtime.getSnapshot().panels.at(-1)).toMatchObject({kind:'dialogue',subject:'keeper'});
    runtime.closePanel();
    runtime.completeTownArrival();
    expect(runtime.getSnapshot().panels).toHaveLength(0);
    expect(c.missionStatus('q1')).toBe('ready');
    expect(c.reportQuest('q1','keeper')).toBe(true);
    expect(c.reportQuest('q1','keeper')).toBe(false);
    expect(c.missionStatus('q2')).toBe('available');
  });

  it('warns about the missable original and preserves normal return and retry paths',()=>{
    const c=fixture('first-bell-for-delivery-focus');
    onResults(c);
    const markup=renderToStaticMarkup(createElement(Results,{view:runtime.getSnapshot()}));
    expect(markup).toContain('data-result-visit="scribe"');
    expect(markup).toContain('交付前可再走墓市下门取原页');
    expect(markup).toContain('id="returnTown"');
    expect(markup).toContain('id="retryDungeon"');
    runtime.returnTown();
    runtime.attachScene('Town',()=>{});
    runtime.completeTownArrival();
    expect(runtime.getSnapshot().panels).toHaveLength(0);
    expect(c.missionStatus('q2')).toBe('ready');
  });

  it('meets the local smith for an actual side quest even if the expedition started in another town',()=>{
    const c=fixture('ctq-mage-post-q4');
    const smith=c.currentTown().peoplePositions.smith;
    c.setTownPosition(smith.x,smith.y);
    expect(c.acceptQuest('gate_axle','smith')).toBe(true);
    expect(c.travelTown('sanctuary')).toBe(true);
    expect(c.enterDungeon('axleworks')).toBe(true);
    finish(c,'quench','chief');
    expect(resultVisit(c)).toMatchObject({id:'smith',town:'frostwatch'});
    onResults(c);
    runtime.visitFromResults(c.state.result!.runId);
    runtime.attachScene('Town',()=>{});
    runtime.completeTownArrival();
    expect(c.state.town).toBe('frostwatch');
    expect(c.missionStatus('gate_axle')).toBe('ready');
    expect(c.reportQuest('gate_axle','smith')).toBe(true);
    expect(c.reportQuest('gate_axle','smith')).toBe(false);
  });

  it('finds the next unlocked commission in another town after a real turn-in without forcing acceptance',()=>{
    const c=Campaign.newGame('swordsman','standard',null);
    expect(c.acceptQuest('q1','keeper')).toBe(true);
    expect(c.enterDungeon('rootcourt')).toBe(true);
    finish(c,'kiln','chief');
    expect(c.returnTown()).toBe(true);
    expect(c.reportQuest('q1','keeper')).toBe(true);
    const queue:string[]=[];
    runtime.campaign=c;
    runtime.attachScene('Town',k=>queue.push(k));
    runtime.setScreen('play');
    runtime.openPanel('journal');
    const markup=renderToStaticMarkup(createElement(ChronicleJournal,{view:runtime.getSnapshot()}));
    expect(markup).toContain('data-next-desk="q2"');
    expect(markup).not.toContain('王冠之下，坐着上一轮的你');
    runtime.visitFromJournal({quest:'q5'});
    expect(queue).toHaveLength(0);
    runtime.visitFromJournal({quest:'q2'});
    expect(queue).toEqual(['Town']);
    runtime.attachScene('Town',()=>{});
    runtime.completeTownArrival();
    expect(runtime.getSnapshot().panels.at(-1)?.subject).toBe('scribe');
    expect(c.missionStatus('q2')).toBe('available');
    expect(c.acceptQuest('q2','scribe')).toBe(true);
  });

  it('guides from the journal to the right resident, with no early bond completion',()=>{
    const c=fixture('ctq-mage-post-q4');
    c.state.v7Oaths={...c.state.v7Oaths,act2_bell:'post_names'};
    const queue:string[]=[],stops:string[]=[];
    runtime.campaign=c;
    runtime.attachScene('Town',k=>queue.push(k));
    runtime.setScreen('play');
    runtime.visitFromJournal({bond:'mentor'});
    expect(queue).toHaveLength(0);
    runtime.openPanel('journal');
    runtime.visitFromJournal({bond:'mentor'});
    expect(queue).toEqual(['Town']);
    expect(c.state.town).toBe('sanctuary');
    runtime.attachScene('Town',()=>{},{
      checkpoint:()=>{},interact:()=>{},lightGuideRoute:id=>{stops.push(id);return true;},
    });
    runtime.completeTownArrival();
    expect(runtime.getSnapshot().panels.at(-1)?.subject).toBe('mentor');
    expect(c.hasSeenBeat('bond_mentor_4')).toBe(false);
    runtime.closePanel();
    c.setTownPosition(175,455);
    runtime.openPanel('journal');
    runtime.visitFromJournal({bond:'mentor'});
    expect(stops).toEqual(['mentor']);
    expect(runtime.getSnapshot().panels).toHaveLength(0);
    expect(c.hasSeenBeat('bond_mentor_4')).toBe(false);
  });
});
